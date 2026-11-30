import type { AlarmThresholds, PlantAsset, PlcTagBinding } from '../types/scada';

/**
 * Computes saturated temperature (°C) from gauge pressure (bar g)
 * using accurate Antoine correlation for NH3 (R-717) and empirical curve for CO2 (R-744).
 */
export function saturationTempC(barGauge: number, refrigerant: string): string {
  const pAbs = Math.max(0.2, barGauge + 1.01325);
  const isCo2 = refrigerant.toUpperCase().includes('CO₂') || refrigerant.toUpperCase().includes('CO2') || refrigerant.includes('744');

  if (isCo2) {
    if (pAbs >= 73.77) return 'Transcrítico';
    // Antoine fit for CO2 (-50 °C to +30 °C, P in bar abs)
    const A = 4.67417;
    const B = 855.352;
    const C = 271.2;
    const tC = B / (A - Math.log10(pAbs)) - C;
    return `${tC.toFixed(1)} °C`;
  }

  // Antoine fit for NH3 / R-717 (-45 °C to +55 °C, P in bar abs)
  const A = 4.4854;
  const B = 926.132;
  const C = 240.17;
  const tC = B / (A - Math.log10(pAbs)) - C;
  return `${tC.toFixed(1)} °C`;
}

export function getDefaultAlarmLimits(a: PlantAsset): AlarmThresholds {
  if (a.alarmLimits) return a.alarmLimits;
  if (a.type === 'compressor') {
    return { highHigh: 15.5, high: 14.2, low: 1.0, lowLow: 0.5 };
  }
  if (a.type === 'vessel') {
    return { highHigh: 85, high: 75, low: 25, lowLow: 15 };
  }
  if (a.type === 'condenser') {
    return { highHigh: 38, high: 34, low: 18, lowLow: 12 };
  }
  return {
    highHigh: Number((a.setpoint + 6).toFixed(1)),
    high: Number((a.setpoint + 3).toFixed(1)),
    low: Number((a.setpoint - 3).toFixed(1)),
    lowLow: Number((a.setpoint - 6).toFixed(1))
  };
}

export function getDefaultPlcBinding(a: PlantAsset): PlcTagBinding {
  if (a.plcBinding) return a.plcBinding;
  const metric =
    a.type === 'compressor'
      ? 'VFD_Speed_Pct'
      : a.type === 'vessel'
        ? 'Level_Pct'
        : a.type === 'condenser'
          ? 'Outlet_Temp_C'
          : 'Room_Temp_C';
  return {
    protocol: 'OPC-UA',
    nodeId: `ns=2;s=Plant.${a.id.replace('-', '_')}.${metric}`,
    pollMs: 1000
  };
}

export function getAlarmUnit(a: PlantAsset): string {
  if (a.type === 'compressor') return 'bar';
  if (a.type === 'vessel') return '%';
  return '°C';
}
