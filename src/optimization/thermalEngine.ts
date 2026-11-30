import type { ChamberAsset } from '../types/scada';

export type TariffPeriod = 'punta' | 'llana' | 'valle';
export const TARIFF_PERIODS: TariffPeriod[] = ['valle', 'llana', 'punta'];

export const PERIOD_LABELS: Record<TariffPeriod, string> = {
  valle: 'Valle',
  llana: 'Llana',
  punta: 'Punta'
};

export interface ElectricityTariff {
  /** 24 hourly periods for a working day (0..23) */
  hours: TariffPeriod[];
  /** €/kWh per period */
  price: Record<TariffPeriod, number>;
  /** True while using default Spanish industrial reference prices */
  isDefault: boolean;
}

const defaultPeriodForHour = (h: number): TariffPeriod =>
  h < 8 ? 'valle' : (h >= 10 && h < 14) || (h >= 18 && h < 22) ? 'punta' : 'llana';

export const DEFAULT_TARIFF: ElectricityTariff = {
  hours: Array.from({ length: 24 }, (_, h) => defaultPeriodForHour(h)),
  price: { valle: 0.09, llana: 0.13, punta: 0.19 },
  isDefault: true
};

export type PeriodSetpoints = Record<TariffPeriod, number>;

export interface ChamberThermalSpec {
  volumeM3: number;
  panelMm: number;
  productKg: number;
  productHeatKjKgK: number;
  coolingKw: number;
  ambientC: number;
  differentialC: number;
  ceilingC: number;
  floorC: number;
  baseSetpoints: PeriodSetpoints;
}

export interface SimulatedDay {
  kwh: Record<TariffPeriod, number>;
  kwhDay: number;
  eurosDay: number;
  duty: Record<TariffPeriod, number>;
  airMax: number;
  airMin: number;
  productMax: number;
  productMin: number;
  productAvg: number;
  curve: { hour: number; air: number; product: number; duty: number; period: TariffPeriod }[];
}

export interface OptimizationProposal {
  chamberId: string;
  chamberName: string;
  spec: ChamberThermalSpec;
  current: SimulatedDay;
  best: { setpoints: PeriodSetpoints; day: SimulatedDay } | null;
  reason?: 'already-optimal' | 'no-margin' | 'no-data';
  eurosDaySaved: number;
  eurosYearSaved: number;
  kwhDayDelta: number;
  savingsPct: number;
  combinationsTested: number;
}

const WORKING_DAYS_YEAR = 250;
const PRODUCT_TIME_CONST_H = 6;
const AIR_KJ_M3K = 1.3;
const SKIN_KJ_M2K = 2.0;

function estimateCop(evapAirC: number, ambientC: number, efficiency = 0.46): number {
  const tEvapK = Math.max(210, evapAirC - 7 + 273.15);
  const tCondK = Math.max(tEvapK + 15, ambientC + 10 + 273.15);
  const carnot = tEvapK / (tCondK - tEvapK);
  return Math.max(1.15, Math.min(5.5, carnot * efficiency));
}

export function buildChamberSpecFromAsset(ch: ChamberAsset): ChamberThermalSpec {
  const [sx, sy, sz] = ch.size;
  // Scale architectural 3D footprint to realistic industrial chamber m³ (1 unit ≈ 2.2 m real hall scale)
  const volumeM3 = Math.max(60, Math.round(sx * sy * sz * 8.5));
  const isFrozen = ch.setpoint < -5;
  const isTunnel = ch.type === 'tunnel';
  const panelMm = isFrozen ? 180 : 100;
  const productKg = Math.round(volumeM3 * (isTunnel ? 95 : 140));
  const productHeatKjKgK = isFrozen ? 1.9 : 3.5;
  const coolingKw = Math.max(12, Math.round(volumeM3 * (isTunnel ? 0.14 : isFrozen ? 0.065 : 0.05)));

  const sp = ch.setpoint;
  return {
    volumeM3,
    panelMm,
    productKg,
    productHeatKjKgK,
    coolingKw,
    ambientC: 24,
    differentialC: 1.5,
    ceilingC: isTunnel ? sp + 2.5 : isFrozen ? sp + 3.0 : sp + 2.5,
    floorC: isTunnel ? sp - 3.5 : isFrozen ? sp - 4.0 : Math.max(-1.0, sp - 2.0),
    baseSetpoints: { valle: sp, llana: sp, punta: sp }
  };
}

/**
 * Two-body thermal balance simulation (air + palletized product core) over 3 days
 * to reach steady periodic operation under Spanish Punta/Llana/Valle tariff.
 */
export function simulateChamberDay(
  spec: ChamberThermalSpec,
  setpoints: PeriodSetpoints,
  tariff: ElectricityTariff,
  days = 3
): SimulatedDay {
  const surfaceM2 = 6 * Math.pow(spec.volumeM3, 2 / 3);
  const uWallW = (0.024 / (spec.panelMm / 1000)) * surfaceM2;
  const uaKwK = (uWallW * 1.25) / 1000; // includes door/infiltration allowance
  const fixedLoadKw = spec.coolingKw * 0.14; // fans, lights, daily goods turnover

  const cAir = (spec.volumeM3 * AIR_KJ_M3K + surfaceM2 * SKIN_KJ_M2K) / 3600; // kWh/°C
  const cProd = Math.max(0.05, (spec.productKg * spec.productHeatKjKgK) / 3600);
  const couplingKwK = cProd / PRODUCT_TIME_CONST_H;

  const dt = Math.min(1 / 60, (0.25 * cAir) / (couplingKwK + uaKwK + 1e-9));
  const stepsPerHour = Math.min(240, Math.ceil(1 / dt));
  const h = 1 / stepsPerHour;

  const avgStart = (setpoints.valle + setpoints.llana + setpoints.punta) / 3 - spec.differentialC / 2;
  let air = avgStart;
  let product = avgStart;
  let running = false;

  const zeroPeriods = (): Record<TariffPeriod, number> => ({ valle: 0, llana: 0, punta: 0 });
  let kwh = zeroPeriods();
  let runHours = zeroPeriods();
  const periodHours = zeroPeriods();
  let curve: SimulatedDay['curve'] = [];
  let airMax = -Infinity;
  let airMin = Infinity;
  let productMax = -Infinity;
  let productMin = Infinity;
  let productSum = 0;

  for (let d = 0; d < days; d++) {
    const isLast = d === days - 1;
    for (let hour = 0; hour < 24; hour++) {
      const p = tariff.hours[hour];
      const sp = setpoints[p];
      let dutyHour = 0;
      for (let i = 0; i < stepsPerHour; i++) {
        if (air >= sp) running = true;
        else if (air <= sp - spec.differentialC) running = false;

        const copVal = estimateCop(air, spec.ambientC);
        const cooling = running ? spec.coolingKw : 0;
        const heatIn = uaKwK * (spec.ambientC - air) + fixedLoadKw;
        const toProd = couplingKwK * (air - product);

        air += ((heatIn - cooling - toProd) / cAir) * h;
        product += (toProd / cProd) * h;

        if (running) dutyHour += h;
        if (isLast) {
          if (running) kwh[p] += (cooling / copVal) * h;
          if (air > airMax) airMax = air;
          if (air < airMin) airMin = air;
          if (product > productMax) productMax = product;
          if (product < productMin) productMin = product;
          productSum += product * h;
        }
      }
      if (isLast) {
        runHours[p] += dutyHour;
        periodHours[p] += 1;
        curve.push({
          hour,
          air: Number(air.toFixed(2)),
          product: Number(product.toFixed(2)),
          duty: Number(dutyHour.toFixed(2)),
          period: p
        });
      }
    }
    if (!isLast) {
      kwh = zeroPeriods();
      runHours = zeroPeriods();
      curve = [];
    }
  }

  const kwhDay = kwh.valle + kwh.llana + kwh.punta;
  const eurosDay = TARIFF_PERIODS.reduce((sum, p) => sum + kwh[p] * tariff.price[p], 0);
  const duty: Record<TariffPeriod, number> = {
    valle: runHours.valle / Math.max(1, periodHours.valle),
    llana: runHours.llana / Math.max(1, periodHours.llana),
    punta: runHours.punta / Math.max(1, periodHours.punta)
  };

  return {
    kwh,
    kwhDay,
    eurosDay,
    duty,
    airMax,
    airMin,
    productMax,
    productMin,
    productAvg: productSum / 24,
    curve
  };
}

const halfStep = (x: number) => Math.round(x * 2) / 2;

export function proposeChamberOptimization(
  ch: ChamberAsset,
  tariff: ElectricityTariff
): OptimizationProposal {
  const spec = buildChamberSpecFromAsset(ch);
  const current = simulateChamberDay(spec, spec.baseSetpoints, tariff);

  if (!(current.kwhDay > 0)) {
    return {
      chamberId: ch.id,
      chamberName: ch.name,
      spec,
      current,
      best: null,
      reason: 'no-data',
      eurosDaySaved: 0,
      eurosYearSaved: 0,
      kwhDayDelta: 0,
      savingsPct: 0,
      combinationsTested: 0
    };
  }

  const maxStep = 2.5;
  const ceilingMargin = 0.5;
  const maxDuty = Math.max(0.86, Math.max(current.duty.valle, current.duty.llana, current.duty.punta));

  const rangeFor = (base: number): number[] => {
    const lo = Math.max(halfStep(base - maxStep), Math.ceil((spec.floorC + spec.differentialC) * 2) / 2);
    const hi = Math.min(halfStep(base + maxStep), Math.floor((spec.ceilingC - ceilingMargin) * 2) / 2);
    const out: number[] = [];
    for (let x = lo; x <= hi + 1e-9; x += 0.5) out.push(Number(x.toFixed(1)));
    return out;
  };

  const rValle = rangeFor(spec.baseSetpoints.valle);
  const rLlana = rangeFor(spec.baseSetpoints.llana);
  const rPunta = rangeFor(spec.baseSetpoints.punta);

  let best: { setpoints: PeriodSetpoints; day: SimulatedDay } | null = null;
  let tested = 0;

  for (const v of rValle) {
    for (const l of rLlana) {
      if (l < v) continue; // valle <= llana
      for (const p of rPunta) {
        if (p < l) continue; // llana <= punta
        tested++;
        const sp: PeriodSetpoints = { valle: v, llana: l, punta: p };
        const sim = simulateChamberDay(spec, sp, tariff);
        const withinLimits =
          sim.airMax <= spec.ceilingC + 1e-6 &&
          sim.productMax <= spec.ceilingC + 1e-6 &&
          sim.airMin >= spec.floorC - 1e-6 &&
          sim.productAvg <= current.productAvg + 0.25 &&
          Math.max(sim.duty.valle, sim.duty.llana, sim.duty.punta) <= maxDuty + 1e-6;

        if (!withinLimits) continue;
        if (!best || sim.eurosDay < best.day.eurosDay) {
          best = { setpoints: sp, day: sim };
        }
      }
    }
  }

  if (!best || current.eurosDay - best.day.eurosDay < current.eurosDay * 0.015) {
    return {
      chamberId: ch.id,
      chamberName: ch.name,
      spec,
      current,
      best: null,
      reason: tested === 0 ? 'no-margin' : 'already-optimal',
      eurosDaySaved: 0,
      eurosYearSaved: 0,
      kwhDayDelta: 0,
      savingsPct: 0,
      combinationsTested: tested
    };
  }

  const eurosDaySaved = Math.max(0, current.eurosDay - best.day.eurosDay);
  const savingsPct = (eurosDaySaved / current.eurosDay) * 100;

  return {
    chamberId: ch.id,
    chamberName: ch.name,
    spec,
    current,
    best,
    eurosDaySaved,
    eurosYearSaved: eurosDaySaved * WORKING_DAYS_YEAR,
    kwhDayDelta: best.day.kwhDay - current.kwhDay,
    savingsPct,
    combinationsTested: tested
  };
}
