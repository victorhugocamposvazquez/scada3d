import { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Cpu,
  Euro,
  Lock,
  Radio,
  ShieldCheck,
  Sliders,
  Zap
} from 'lucide-react';
import { usePlantStore } from '../store/usePlantStore';
import type { ChamberAsset } from '../types/scada';
import {
  AUTOMATION_LEVELS,
  AUTOMATION_PRINCIPLES,
  buildGatewaySnapshot,
  type AutomationLevelId
} from './automationLevels';
import {
  DEFAULT_TARIFF,
  PERIOD_LABELS,
  proposeChamberOptimization,
  TARIFF_PERIODS,
  type ElectricityTariff,
  type OptimizationProposal
} from './thermalEngine';

function Thermal24hChart({ proposal }: { proposal: OptimizationProposal }) {
  const sim = proposal.best?.day ?? proposal.current;
  const ceiling = proposal.spec.ceilingC;
  const floor = proposal.spec.floorC;
  const minT = Math.min(floor - 1, sim.airMin - 1, sim.productMin - 1);
  const maxT = Math.max(ceiling + 1, sim.airMax + 1, sim.productMax + 1);
  const span = Math.max(2, maxT - minT);

  const W = 600;
  const H = 220;
  const padL = 42;
  const padR = 14;
  const padT = 18;
  const padB = 26;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xFor = (h: number) => padL + (h / 23) * plotW;
  const yFor = (temp: number) => padT + ((maxT - temp) / span) * plotH;

  const airPath = sim.curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(pt.hour).toFixed(1)} ${yFor(pt.air).toFixed(1)}`)
    .join(' ');
  const prodPath = sim.curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(pt.hour).toFixed(1)} ${yFor(pt.product).toFixed(1)}`)
    .join(' ');
  const baseProdPath = proposal.current.curve
    .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${xFor(pt.hour).toFixed(1)} ${yFor(pt.product).toFixed(1)}`)
    .join(' ');

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto block select-none">
        {/* Hourly Tariff Period Bands */}
        {sim.curve.map((pt, idx) => {
          const bw = plotW / 24;
          const bx = padL + idx * bw;
          const fill =
            pt.period === 'punta'
              ? 'rgba(239, 68, 68, 0.12)'
              : pt.period === 'valle'
                ? 'rgba(16, 185, 129, 0.12)'
                : 'rgba(56, 189, 248, 0.06)';
          return <rect key={pt.hour} x={bx} y={padT} width={bw + 0.5} height={plotH} fill={fill} />;
        })}

        {/* Safety Ceiling Line */}
        <line
          x1={padL}
          y1={yFor(ceiling)}
          x2={W - padR}
          y2={yFor(ceiling)}
          stroke="#f59e0b"
          strokeWidth={1.2}
          strokeDasharray="5 4"
        />
        <text x={W - padR - 4} y={yFor(ceiling) - 4} textAnchor="end" fill="#fbbf24" fontSize="9.5">
          Techo producto {ceiling.toFixed(1)}°C
        </text>

        {/* Baseline Product Curve (subtle dashed) */}
        {proposal.best && (
          <path
            d={baseProdPath}
            fill="none"
            stroke="#64748b"
            strokeWidth={1.3}
            strokeDasharray="3 3"
          />
        )}

        {/* Air Temperature Curve */}
        <path d={airPath} fill="none" stroke="#38bdf8" strokeWidth={1.8} opacity={0.85} />

        {/* Product Core Temperature Curve */}
        <path d={prodPath} fill="none" stroke="#34d399" strokeWidth={2.4} />

        {/* Y Axis Labels */}
        {[maxT, (maxT + minT) / 2, minT].map((val, i) => (
          <text
            key={i}
            x={padL - 6}
            y={yFor(val) + 3}
            textAnchor="end"
            fill="#94a3b8"
            fontSize="9.5"
            fontFamily="ui-monospace, monospace"
          >
            {val.toFixed(1)}°
          </text>
        ))}

        {/* X Axis Hours */}
        {[0, 4, 8, 12, 16, 20, 23].map((hr) => (
          <text
            key={hr}
            x={xFor(hr)}
            y={H - 8}
            textAnchor="middle"
            fill="#94a3b8"
            fontSize="9.5"
            fontFamily="ui-monospace, monospace"
          >
            {String(hr).padStart(2, '0')}h
          </text>
        ))}
      </svg>

      {/* Legend */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 text-[10.5px] text-slate-400">
        <div className="flex flex-wrap items-center gap-3">
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-sky-400 inline-block" /> Aire cámara
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 bg-emerald-400 inline-block" /> Núcleo género
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-0.5 border-t border-dashed border-amber-400 inline-block" /> Techo seguridad
          </span>
        </div>
        <div className="flex items-center gap-2 text-[10px]">
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300">Valle</span>
          <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300">Llana</span>
          <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-300">Punta</span>
        </div>
      </div>
    </div>
  );
}

export function OptimizationWorkspace() {
  const assets = usePlantStore((s) => s.assets);
  const projects = usePlantStore((s) => s.projects);
  const activeProjectId = usePlantStore((s) => s.activeProjectId);
  const setChamberSetpoint = usePlantStore((s) => s.setChamberSetpoint);

  const [level, setLevel] = useState<AutomationLevelId>(2);
  const [tariff, setTariff] = useState<ElectricityTariff>(DEFAULT_TARIFF);
  const [selectedChamberId, setSelectedChamberId] = useState<string | null>(null);
  const [showGatewayJson, setShowGatewayJson] = useState(false);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];
  const chambers = useMemo(
    () => assets.filter((a): a is ChamberAsset => a.type === 'chamber' || a.type === 'tunnel'),
    [assets]
  );

  const proposals = useMemo(
    () => chambers.map((ch) => proposeChamberOptimization(ch, tariff)),
    [chambers, tariff]
  );

  const activeProposal =
    proposals.find((p) => p.chamberId === selectedChamberId) ?? proposals[0] ?? null;

  const totalYearSavings = useMemo(
    () => proposals.reduce((sum, p) => sum + p.eurosYearSaved, 0),
    [proposals]
  );
  const totalDayCostBefore = useMemo(
    () => proposals.reduce((sum, p) => sum + p.current.eurosDay, 0),
    [proposals]
  );
  const totalDaySaved = useMemo(
    () => proposals.reduce((sum, p) => sum + p.eurosDaySaved, 0),
    [proposals]
  );

  const activeLevelMeta = AUTOMATION_LEVELS.find((l) => l.level === level) ?? AUTOMATION_LEVELS[2];
  const gatewaySnapshot = useMemo(() => buildGatewaySnapshot(assets), [assets]);

  const updateTariffPrice = (period: 'valle' | 'llana' | 'punta', val: number) => {
    setTariff((prev) => ({
      ...prev,
      isDefault: false,
      price: { ...prev.price, [period]: Math.max(0.01, val) }
    }));
  };

  return (
    <div className="w-full h-full overflow-y-auto bg-[#080d16] text-slate-100 p-3 sm:p-5">
      <div className="max-w-6xl mx-auto space-y-4">
        {/* Top Module Header & Transparency Badge */}
        <div className="flex flex-wrap items-start justify-between gap-3 rounded-2xl border border-slate-800 bg-[#0d1422] p-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 pl-1 pr-2.5 py-0.5 rounded-full bg-indigo-500/15 border border-indigo-400/40 text-[11px] font-semibold text-indigo-200">
                <img
                  src="/brand/centiox-icon.png"
                  alt=""
                  className="w-4 h-4 rounded-full select-none"
                />
                Centiox Ahorro · Motor Térmico &amp; Tarifario
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-[10.5px] font-mono text-amber-200">
                {tariff.isDefault ? 'Simulado · Tarifa de partida' : 'Simulado · Tarifa personalizada'}
              </span>
            </div>
            <h1 className="text-base sm:text-lg font-bold text-white">
              {activeProject?.name ?? 'Instalación'} — Desplazamiento Térmico Punta / Llana / Valle
            </h1>
            <p className="text-xs text-slate-400 max-w-2xl">
              Cálculo físico de dos cuerpos (aire + género paletizado) sin caja negra: pre-enfría en horas baratas (Valle) y aprovecha la inercia del producto en Punta sin superar el techo térmico.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="rounded-xl bg-slate-900/90 border border-emerald-500/30 px-3.5 py-2 text-right">
              <div className="text-[10px] text-slate-400 uppercase tracking-wider">Ahorro estimado</div>
              <div className="font-mono text-lg font-bold text-emerald-300">
                {totalYearSavings.toFixed(0)} €/año
              </div>
              <div className="text-[10.5px] font-mono text-slate-400">
                {totalDayCostBefore > 0
                  ? `${((totalDaySaved / totalDayCostBefore) * 100).toFixed(1)}% · ${totalDaySaved.toFixed(2)} €/día`
                  : 'Sin cámaras'}
              </div>
            </div>
          </div>
        </div>

        {/* 5 Automation Levels Selector (Centiox 0..4 Policy) */}
        <div className="rounded-2xl border border-slate-800 bg-[#0c121e] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-white">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              Nivel de Automatización Supervisada (0 → 4)
            </div>
            <span className="text-[11px] text-slate-400">
              Solo consignas · Doble llave · Vuelta segura al PLC
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {AUTOMATION_LEVELS.map((lv) => {
              const active = lv.level === level;
              return (
                <button
                  key={lv.level}
                  type="button"
                  onClick={() => setLevel(lv.level)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    active
                      ? 'bg-sky-500/15 border-sky-400/60 shadow-sm'
                      : 'bg-slate-900/70 border-slate-800 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="text-[11px] font-bold"
                      style={{ color: active ? '#e0f2fe' : lv.badgeColor }}
                    >
                      {lv.name}
                    </span>
                    {active && <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                  </div>
                  <p className="text-[10.5px] text-slate-400 mt-1 line-clamp-2 leading-snug">
                    {lv.shortDesc}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1 text-[11px]">
            {AUTOMATION_PRINCIPLES.map((pr) => (
              <div
                key={pr.title}
                className="rounded-xl bg-slate-900/60 border border-slate-800/80 px-3 py-2"
              >
                <div className="font-semibold text-slate-200">{pr.title}</div>
                <div className="text-slate-400 mt-0.5 leading-snug">{pr.desc}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Editable Electricity Tariff Bar */}
        <div className="rounded-2xl border border-slate-800 bg-[#0c121e] p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-semibold text-slate-200">
            <Euro className="w-4 h-4 text-amber-400" />
            Tarifa eléctrica de la planta (€/kWh)
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {TARIFF_PERIODS.map((p) => (
              <label
                key={p}
                className="flex items-center gap-1.5 rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1"
              >
                <span
                  className={`font-semibold ${
                    p === 'valle'
                      ? 'text-emerald-300'
                      : p === 'punta'
                        ? 'text-red-300'
                        : 'text-sky-300'
                  }`}
                >
                  {PERIOD_LABELS[p]}
                </span>
                <input
                  type="number"
                  step={0.01}
                  min={0.01}
                  max={1}
                  value={tariff.price[p]}
                  onChange={(e) => updateTariffPrice(p, Number(e.target.value))}
                  className="w-14 bg-transparent font-mono text-white text-right outline-none"
                />
                <span className="text-slate-500 text-[10px]">€</span>
              </label>
            ))}
          </div>
        </div>

        {appliedBanner && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/40 px-3.5 py-2 text-xs text-emerald-200 flex items-center justify-between">
            <span>{appliedBanner}</span>
            <button
              type="button"
              onClick={() => setAppliedBanner(null)}
              className="text-emerald-400 hover:text-white text-[11px]"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Main 2-Column Optimization Cards + 24h Curve */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left: Chamber Optimization Proposals */}
          <div className="lg:col-span-5 space-y-2.5">
            <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider px-1 flex items-center justify-between">
              <span>Cámaras y Túneles ({chambers.length})</span>
              <span className="text-[10.5px] font-normal text-slate-400">
                Nivel activo: {activeLevelMeta.name}
              </span>
            </div>

            {proposals.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-700 bg-slate-900/40 p-6 text-center text-xs text-slate-400">
                No hay cámaras ni túneles en esta instalación. Añade una en <strong>Constructor</strong> para calcular su optimización tarifaria.
              </div>
            ) : (
              proposals.map((prop) => {
                const ch = chambers.find((c) => c.id === prop.chamberId)!;
                const isSel = activeProposal?.chamberId === prop.chamberId;
                const isLoto = ch.controlMode === 'loto';
                const canApply = level >= 2 && !isLoto && Boolean(prop.best);

                return (
                  <div
                    key={prop.chamberId}
                    onClick={() => setSelectedChamberId(prop.chamberId)}
                    className={`rounded-xl border p-3.5 cursor-pointer transition space-y-2.5 ${
                      isSel
                        ? 'border-sky-400/70 bg-sky-950/20 shadow-lg'
                        : 'border-slate-800 bg-[#0c121e] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-sky-300">
                            {prop.chamberId}
                          </span>
                          <span className="text-xs font-semibold text-white">
                            {prop.chamberName}
                          </span>
                          {isLoto && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded bg-fuchsia-500/25 text-fuchsia-200 text-[9.5px] font-bold">
                              <Lock className="w-2.5 h-2.5" /> LOTO
                            </span>
                          )}
                        </div>
                        <div className="text-[10.5px] text-slate-400 mt-0.5">
                          Vol. ~{prop.spec.volumeM3} m³ · Consigna actual:{' '}
                          <strong className="font-mono text-slate-200">
                            {ch.setpoint.toFixed(1)} °C
                          </strong>{' '}
                          · Techo: {prop.spec.ceilingC.toFixed(1)} °C
                        </div>
                      </div>

                      {prop.best ? (
                        <div className="text-right shrink-0">
                          <div className="font-mono text-sm font-bold text-emerald-300">
                            -{prop.savingsPct.toFixed(1)}%
                          </div>
                          <div className="font-mono text-[10px] text-slate-400">
                            {prop.eurosYearSaved.toFixed(0)} €/año
                          </div>
                        </div>
                      ) : (
                        <span className="text-[10.5px] px-2 py-0.5 rounded bg-slate-800 text-slate-300">
                          Ya óptima
                        </span>
                      )}
                    </div>

                    {prop.best && (
                      <div className="grid grid-cols-3 gap-1.5 text-center font-mono text-[11px]">
                        {TARIFF_PERIODS.map((p) => (
                          <div
                            key={p}
                            className="rounded-lg bg-slate-900/90 border border-slate-800 py-1.5 px-1"
                          >
                            <div className="text-[9.5px] text-slate-400 font-sans">
                              {PERIOD_LABELS[p]}
                            </div>
                            <div
                              className={`font-bold ${
                                p === 'valle'
                                  ? 'text-emerald-300'
                                  : p === 'punta'
                                    ? 'text-amber-300'
                                    : 'text-sky-300'
                              }`}
                            >
                              {prop.best!.setpoints[p].toFixed(1)} °C
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {prop.best && (
                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <span className="text-[10.5px] text-slate-400">
                          Género máx.:{' '}
                          <strong className="font-mono text-emerald-300">
                            {prop.best.day.productMax.toFixed(1)} °C
                          </strong>{' '}
                          ({prop.combinationsTested} comb.)
                        </span>
                        <button
                          type="button"
                          disabled={!canApply}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (!prop.best) return;
                            setChamberSetpoint(ch.id, prop.best.setpoints.valle);
                            setAppliedBanner(
                              `Consigna de pre-enfriamiento Valle (${prop.best.setpoints.valle.toFixed(1)} °C) aplicada en ${ch.id} — visible ahora en 3D y 2D.`
                            );
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold disabled:opacity-35"
                          title={
                            isLoto
                              ? 'Equipo bloqueado en LOTO'
                              : level < 2
                                ? 'Sube al menos a Nivel 2 (Proponer) para aplicar consignas'
                                : 'Aplicar consigna de tramo Valle a la cámara'
                          }
                        >
                          {isLoto
                            ? 'Bloqueado LOTO'
                            : level < 2
                              ? 'Solo lectura (Nivel 0–1)'
                              : 'Aplicar consigna Valle'}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Right: 24h Simulation Chart + Pasarela OPC-UA Go Bridge */}
          <div className="lg:col-span-7 space-y-4">
            {activeProposal && (
              <div className="rounded-2xl border border-slate-800 bg-[#0c121e] p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Activity className="w-4 h-4 text-sky-400" />
                      Simulación Térmica 24 h · {activeProposal.chamberId}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Coste actual {activeProposal.current.eurosDay.toFixed(2)} €/día → optimizado{' '}
                      <strong className="text-emerald-300 font-mono">
                        {(activeProposal.best?.day.eurosDay ?? activeProposal.current.eurosDay).toFixed(2)} €/día
                      </strong>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10.5px] font-mono px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-slate-300">
                    <Zap className="w-3 h-3 text-amber-400" />
                    {(activeProposal.best?.day.kwhDay ?? activeProposal.current.kwhDay).toFixed(0)} kWh/día
                  </span>
                </div>

                <Thermal24hChart proposal={activeProposal} />
              </div>
            )}

            {/* Centiox Go OPC-UA Gateway Compatibility Card */}
            <div className="rounded-2xl border border-slate-800 bg-[#0c121e] p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-emerald-400" />
                  <div>
                    <div className="text-xs font-bold text-white">
                      Centiox Gateway OPC-UA (<code className="text-sky-300">pasarela-opcua</code> en Go)
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Protocolo v1 · Lecturas{' '}
                      <code className="text-slate-300">{'{ v, t, x }'}</code> listas para Nivel 0 (Mirar) en planta real
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowGatewayJson((v) => !v)}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-700 bg-slate-900 text-[11px] text-slate-200 hover:border-sky-400/50"
                >
                  <Sliders className="w-3 h-3 text-sky-400" />
                  {showGatewayJson ? 'Ocultar payload' : 'Ver payload OPC-UA'}
                </button>
              </div>

              {showGatewayJson && (
                <pre className="rounded-xl bg-slate-950 border border-slate-800 p-3 text-[10.5px] font-mono text-emerald-300 overflow-x-auto max-h-52">
                  {JSON.stringify(gatewaySnapshot, null, 2)}
                </pre>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1 text-[10.5px] text-slate-400">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-900 border border-slate-800">
                  <Cpu className="w-3 h-3 text-sky-400" />
                  {gatewaySnapshot.lecturas.length} tags OPC-UA mapeados
                </span>
                <span>·</span>
                <span>Órdenes al PLC siempre protegidas por doble llave + caducidad 2 min</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
