import { useRef, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  Box,
  CheckCheck,
  ChevronDown,
  ChevronRight,
  Cpu,
  Crosshair,
  Eye,
  Lock,
  Power,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { getGuideForAsset } from '../data/engineeringKnowledge';
import { usePlantStore, type InspectorTab } from '../store/usePlantStore';
import type {
  CameraPresetId,
  ChamberAsset,
  CompressorAsset,
  CondenserAsset,
  ControlMode,
  PlantAsset,
  SubsystemKey,
  VesselAsset
} from '../types/scada';
import {
  getAlarmUnit,
  getDefaultAlarmLimits,
  getDefaultPlcBinding,
  saturationTempC
} from '../utils/refrigerationMath';
import { DEFAULT_TARIFF, proposeChamberOptimization } from '../optimization/thermalEngine';
import { SparklineChart } from './SparklineChart';

const SUBSYSTEM_META: {
  key: SubsystemKey;
  label: string;
  camera: CameraPresetId;
  accent: string;
}[] = [
  { key: 'chambers', label: 'Cámaras y Túnel', camera: 'chambers', accent: 'text-sky-400' },
  { key: 'compressors', label: 'Sala de Compresores', camera: 'engine', accent: 'text-blue-400' },
  { key: 'condensers', label: 'Condensación Evaporativa', camera: 'condensers', accent: 'text-amber-400' },
  { key: 'vessels', label: 'Recipientes ASME', camera: 'engine', accent: 'text-cyan-400' }
];

function assetQuickSummary(a: PlantAsset): { primary: string; barPct: number; barColor: string } {
  if (a.type === 'compressor') {
    return {
      primary: a.running ? `${Math.round(a.vfd)}% · ${a.powerKw.toFixed(0)} kW` : 'PARADO',
      barPct: a.vfd,
      barColor: a.status === 'error' ? 'bg-red-500' : 'bg-sky-400'
    };
  }
  if (a.type === 'vessel') {
    return {
      primary: `${Math.round(a.levelPct)}% · ${a.pressureBar.toFixed(1)} bar`,
      barPct: a.levelPct,
      barColor: a.id === 'SEP-01' ? 'bg-cyan-400' : 'bg-amber-400'
    };
  }
  if (a.type === 'condenser') {
    return {
      primary: `${a.outletTemp.toFixed(1)}°C · ${Math.round(a.fanVfd)}%`,
      barPct: a.fanVfd,
      barColor: a.status === 'warn' ? 'bg-amber-400' : 'bg-emerald-400'
    };
  }
  const dev = Math.min(100, Math.max(8, 100 - Math.abs(a.temp - a.setpoint) * 14));
  return {
    primary: `${a.temp.toFixed(1)}°C / ${a.setpoint.toFixed(0)}°C`,
    barPct: dev,
    barColor: a.doorOpen ? 'bg-amber-400' : 'bg-sky-400'
  };
}

export function InspectorPanel() {
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const [pendingConfirm, setPendingConfirm] = useState<{ label: string; onConfirm: () => void } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const userRole = usePlantStore((s) => s.userRole);
  const activeTab = usePlantStore((s) => s.activeTab);
  const setActiveTab = usePlantStore((s) => s.setActiveTab);
  const subsystemFilter = usePlantStore((s) => s.subsystemFilter);
  const setSubsystemFilter = usePlantStore((s) => s.setSubsystemFilter);

  const assets = usePlantStore((s) => s.assets);
  const selectedId = usePlantStore((s) => s.selectedId);
  const selectAsset = usePlantStore((s) => s.selectAsset);
  const setCameraPreset = usePlantStore((s) => s.setCameraPreset);
  const focusAssetIn3D = usePlantStore((s) => s.focusAssetIn3D);

  const cop = usePlantStore((s) => s.cop);
  const totalKw = usePlantStore((s) => s.totalKw);
  const highPressureBar = usePlantStore((s) => s.highPressureBar);
  const copHistory = usePlantStore((s) => s.copHistory);
  const kwHistory = usePlantStore((s) => s.kwHistory);
  const events = usePlantStore((s) => s.events);
  const ackAllAlarms = usePlantStore((s) => s.ackAllAlarms);
  const applyAiOptimization = usePlantStore((s) => s.applyAiOptimization);

  const toggleCompressorRun = usePlantStore((s) => s.toggleCompressorRun);
  const setCompressorVfd = usePlantStore((s) => s.setCompressorVfd);
  const setChamberSetpoint = usePlantStore((s) => s.setChamberSetpoint);
  const toggleChamberDoor = usePlantStore((s) => s.toggleChamberDoor);
  const toggleChamberDefrost = usePlantStore((s) => s.toggleChamberDefrost);
  const setCondenserFan = usePlantStore((s) => s.setCondenserFan);
  const setAssetControlMode = usePlantStore((s) => s.setAssetControlMode);
  const setAssetScadaConfig = usePlantStore((s) => s.setAssetScadaConfig);

  const glbOverrides = usePlantStore((s) => s.glbOverrides);
  const setGlbOverride = usePlantStore((s) => s.setGlbOverride);

  const mobileDrawerOpen = usePlantStore((s) => s.mobileDrawerOpen);
  const setMobileDrawerOpen = usePlantStore((s) => s.setMobileDrawerOpen);

  const selectedAsset = assets.find((a) => a.id === selectedId) ?? assets[0];

  const handleGlbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedAsset) return;
    const url = URL.createObjectURL(file);
    setGlbOverride(selectedAsset.id, { url, fileName: file.name, scale: 1 });
    e.target.value = '';
  };

  const tabs: { id: InspectorTab; label: string; icon: typeof Box }[] = [
    { id: 'plant', label: 'Equipos', icon: Box },
    { id: 'asset', label: 'Ficha', icon: Activity },
    { id: 'ai', label: 'IA', icon: Sparkles },
    { id: 'alarms', label: 'Alarmas', icon: Bell }
  ];

  const visibleGroups = SUBSYSTEM_META.filter(
    (g) => subsystemFilter === 'all' || subsystemFilter === g.key
  );

  return (
    <aside
      className={`${
        mobileDrawerOpen
          ? 'fixed inset-x-2 bottom-2 h-[60vh] z-40 flex rounded-2xl shadow-2xl'
          : 'hidden'
      } lg:static lg:flex lg:w-[330px] lg:h-full lg:rounded-none lg:border-y-0 lg:border-r-0 shrink-0 flex-col glass-panel overflow-hidden`}
    >
      {/* Tabs Header */}
      <div className="flex items-center justify-between px-2.5 pt-2 pb-1.5 border-b border-slate-700/50 shrink-0 gap-1">
        <div className="flex items-center gap-1 flex-1">
          {tabs.map(({ id, label, icon: Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`flex-1 flex items-center justify-center gap-1 py-1.5 px-1.5 rounded-lg text-[11px] font-medium transition-all ${
                  active
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setMobileDrawerOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* TAB 1: SUBSYSTEM-GROUPED EQUIPMENT DIRECTORY */}
      {activeTab === 'plant' && (
        <div className="flex-1 overflow-y-auto p-3 space-y-3">
          {/* Category Filter Pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', 'Todos'],
                ['chambers', 'Cámaras'],
                ['compressors', 'Compresores'],
                ['condensers', 'Condensadores'],
                ['vessels', 'Recipientes']
              ] as const
            ).map(([k, lbl]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSubsystemFilter(k)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap border transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/70 ${
                  subsystemFilter === k
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-100 shadow-sm'
                    : 'bg-slate-900/75 border-slate-700/60 text-slate-400 hover:text-slate-200 hover:border-slate-600'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          {/* Collapsible Subsystem Groups */}
          {visibleGroups.map((group) => {
            const list = assets.filter((a) => a.subsystem === group.key);
            const isCollapsed = !!collapsedGroups[group.key];
            const warnCount = list.filter((a) => a.status !== 'ok').length;

            const kpiText = (() => {
              if (group.key === 'compressors') {
                const kw = list.reduce((s, a) => s + (a as CompressorAsset).powerKw, 0);
                return `${kw.toFixed(0)} kW`;
              }
              if (group.key === 'chambers') {
                const avg = list.reduce((s, a) => s + (a as ChamberAsset).temp, 0) / list.length;
                return `Media ${avg.toFixed(1)}°C`;
              }
              if (group.key === 'condensers') {
                return `${highPressureBar.toFixed(1)} bar`;
              }
              return `${list.length} ASME`;
            })();

            return (
              <div
                key={group.key}
                className="rounded-xl bg-slate-900/60 border border-slate-700/50 overflow-hidden"
              >
                <div className="flex items-center justify-between px-2.5 py-2 bg-slate-900/90">
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }))
                    }
                    className="flex items-center gap-1.5 text-left min-w-0"
                  >
                    {isCollapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    )}
                    <span className={`text-xs font-semibold truncate ${group.accent}`}>
                      {group.label}
                    </span>
                    {warnCount > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                        {warnCount}
                      </span>
                    )}
                  </button>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="font-mono text-[10px] text-slate-400">{kpiText}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCameraPreset(group.camera);
                        setMobileDrawerOpen(false);
                      }}
                      className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800 hover:bg-sky-500/20 text-[10px] text-slate-300 hover:text-sky-200 border border-slate-700/60"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Ver zona</span>
                    </button>
                  </div>
                </div>

                {!isCollapsed && (
                  <div className="divide-y divide-slate-800/70">
                    {list.map((a) => {
                      const info = assetQuickSummary(a);
                      const isSel = a.id === selectedId;
                      const dot =
                        a.status === 'error'
                          ? 'bg-red-500'
                          : a.status === 'warn'
                            ? 'bg-amber-400'
                            : 'bg-emerald-400';
                      return (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => selectAsset(a.id, true, window.innerWidth < 1024)}
                          className={`w-full text-left px-3 py-2 transition-colors ${
                            isSel ? 'bg-sky-500/15' : 'hover:bg-slate-800/50'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs font-semibold text-white">
                              <span className={`w-2 h-2 rounded-full ${dot}`} />
                              {a.id}
                              <span className="text-[10px] font-normal text-slate-400">
                                {a.tag}
                              </span>
                            </span>
                            <span className="font-mono text-[11px] font-semibold text-sky-300">
                              {info.primary}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-400 truncate mt-0.5">{a.name}</div>
                          <div className="h-1 w-full bg-slate-800 rounded-full overflow-hidden mt-1.5">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${info.barColor}`}
                              style={{ width: `${Math.max(4, Math.min(100, info.barPct))}%` }}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 2: SELECTED ASSET INSPECTOR + .GLB CAD LOADER */}
      {activeTab === 'asset' && selectedAsset && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3.5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-white">{selectedAsset.id}</h2>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
                  {selectedAsset.tag}
                </span>
              </div>
              <p className="text-xs text-slate-300 mt-0.5">{selectedAsset.name}</p>
              <p className="text-[11px] text-slate-400">
                {selectedAsset.model} · {selectedAsset.refrigerant}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  usePlantStore
                    .getState()
                    .setEngineeringGuideKey(getGuideForAsset(selectedAsset.id, selectedAsset.type).key)
                }
                className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800/90 hover:bg-sky-500/20 border border-slate-700 hover:border-sky-400/50 text-sky-300 text-[11px] font-semibold"
                title="Abrir ficha técnica e ingeniería del equipo"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>ⓘ</span>
              </button>
              <button
                type="button"
                onClick={() => focusAssetIn3D(selectedAsset.id)}
                className="p-2 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-300 hover:bg-sky-500/30"
                title="Enfocar equipo en 3D"
              >
                <Crosshair className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* HOA Control Mode Strip (AUTO / MAN / LOTO — synced in 3D & 2D) */}
          <div className="rounded-xl bg-slate-900/80 border border-slate-700/60 p-2.5 space-y-2">
            <div className="flex items-center justify-between text-[10.5px]">
              <span className="text-slate-400 font-semibold uppercase tracking-wider">
                Control HOA / Bloqueo
              </span>
              <span
                className={`font-mono font-bold ${
                  selectedAsset.controlMode === 'loto'
                    ? 'text-fuchsia-300'
                    : selectedAsset.controlMode === 'manual'
                      ? 'text-amber-300'
                      : 'text-emerald-300'
                }`}
              >
                {selectedAsset.controlMode === 'loto'
                  ? 'LOTO · BLOQUEADO'
                  : selectedAsset.controlMode === 'manual'
                    ? 'MANUAL'
                    : 'AUTO (PLC)'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  ['auto', 'AUTO', 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'],
                  ['manual', 'MAN', 'bg-amber-500/20 border-amber-400/50 text-amber-200'],
                  ['loto', 'LOTO', 'bg-fuchsia-500/25 border-fuchsia-400/60 text-fuchsia-200']
                ] as [ControlMode, string, string][]
              ).map(([mode, lbl, activeCls]) => {
                const curMode: ControlMode = selectedAsset.controlMode ?? 'auto';
                const isAct = curMode === mode;
                return (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => {
                      if (isAct) return;
                      if (mode === 'loto') {
                        setPendingConfirm({
                          label: `¿Bloquear ${selectedAsset.id} en LOTO (parada y enclavamiento de mantenimiento)?`,
                          onConfirm: () => setAssetControlMode(selectedAsset.id, 'loto')
                        });
                      } else {
                        setPendingConfirm(null);
                        setAssetControlMode(selectedAsset.id, mode);
                      }
                    }}
                    className={`flex items-center justify-center gap-1 py-1.5 rounded-lg border text-[11px] font-bold transition ${
                      isAct
                        ? activeCls
                        : 'border-slate-700 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {mode === 'loto' && <Lock className="w-3 h-3" />}
                    {lbl}
                  </button>
                );
              })}
            </div>

            {pendingConfirm && (
              <div className="rounded-lg border border-amber-400/60 bg-amber-950/50 p-2.5 space-y-2">
                <div className="flex items-start gap-1.5 text-[11px] text-amber-100 leading-snug">
                  <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>{pendingConfirm.label}</span>
                </div>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      pendingConfirm.onConfirm();
                      setPendingConfirm(null);
                    }}
                    className="flex-1 py-1 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold"
                  >
                    Confirmar maniobra
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingConfirm(null)}
                    className="px-2.5 py-1 rounded-md border border-slate-600 text-slate-300 text-[11px]"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Live Curve */}
          <div className="rounded-xl bg-slate-900/75 border border-slate-700/50 p-3">
            <div className="flex justify-between items-center mb-1.5">
              <span className="text-[11px] font-medium text-slate-300">
                {selectedAsset.type === 'compressor'
                  ? 'Curva de consumo eléctrico'
                  : selectedAsset.type === 'vessel'
                    ? 'Nivel de refrigerante líquido'
                    : 'Evolución térmica en vivo'}
              </span>
              <span className="text-[10px] font-mono text-emerald-400">LIVE · 2 Hz</span>
            </div>
            <SparklineChart
              data={selectedAsset.history}
              unit={
                selectedAsset.type === 'compressor'
                  ? ' kW'
                  : selectedAsset.type === 'vessel'
                    ? '%'
                    : '°C'
              }
            />
          </div>

          {/* Asset-Specific Telemetry & Controls */}
          {selectedAsset.type === 'compressor' && (() => {
            const c = selectedAsset as CompressorAsset;
            const isLoto = c.controlMode === 'loto';
            const tSatCond = saturationTempC(c.dischargeBar, c.refrigerant);
            const tSatSuc = saturationTempC(c.suctionBar, c.refrigerant);
            return (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
                    <div className="text-[10px] text-slate-400">Descarga · T. sat.</div>
                    <div className="font-mono text-sm font-bold text-white mt-0.5">
                      {c.dischargeBar.toFixed(2)} bar
                    </div>
                    <div className="font-mono text-[10px] text-amber-300/90">Sat: {tSatCond}</div>
                  </div>
                  <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
                    <div className="text-[10px] text-slate-400">Aspiración · T. sat.</div>
                    <div className="font-mono text-sm font-bold text-white mt-0.5">
                      {c.suctionBar.toFixed(2)} bar
                    </div>
                    <div className="font-mono text-[10px] text-sky-300/90">Sat: {tSatSuc}</div>
                  </div>
                  <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
                    <div className="text-[10px] text-slate-400">Temp. descarga</div>
                    <div className="font-mono text-sm font-bold text-amber-300 mt-0.5">
                      {c.dischargeTemp.toFixed(1)} °C
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
                    <div className="text-[10px] text-slate-400">Temp. aceite</div>
                    <div className="font-mono text-sm font-bold text-sky-300 mt-0.5">
                      {c.oilTemp.toFixed(1)} °C
                    </div>
                  </div>
                </div>

                <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-3 space-y-2.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Frecuencia VFD</span>
                    <span className="font-mono font-semibold text-sky-300">{Math.round(c.vfd)}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    disabled={isLoto}
                    value={Math.round(c.vfd)}
                    onChange={(e) => setCompressorVfd(c.id, Number(e.target.value))}
                    className="w-full scada-slider disabled:opacity-40"
                  />
                  <button
                    type="button"
                    disabled={isLoto}
                    onClick={() => {
                      if (c.running) {
                        setPendingConfirm({
                          label: `¿Ejecutar paro controlado en ${c.id}?`,
                          onConfirm: () => toggleCompressorRun(c.id)
                        });
                      } else {
                        toggleCompressorRun(c.id);
                      }
                    }}
                    className={`w-full flex items-center justify-center gap-2 py-2 rounded-xl text-xs font-semibold border transition-colors disabled:opacity-40 ${
                      c.running
                        ? 'bg-red-500/15 border-red-500/40 text-red-200 hover:bg-red-500/25'
                        : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200 hover:bg-emerald-500/25'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {isLoto
                      ? 'Enclavado por LOTO'
                      : c.running
                        ? 'Paro controlado de compresor'
                        : 'Arrancar compresor'}
                  </button>
                </div>
              </div>
            );
          })()}

          {(selectedAsset.type === 'chamber' || selectedAsset.type === 'tunnel') && (() => {
            const ch = selectedAsset as ChamberAsset;
            const isLoto = ch.controlMode === 'loto';
            return (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
                    <div className="text-[10px] text-slate-400">Temperatura actual</div>
                    <div className="font-mono text-base font-bold text-sky-300 mt-0.5">
                      {ch.temp.toFixed(1)} °C
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
                    <div className="text-[10px] text-slate-400">Humedad relativa</div>
                    <div className="font-mono text-base font-bold text-white mt-0.5">{ch.humidity} %</div>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-3 space-y-2.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Consigna de temperatura</span>
                    <span className="font-mono font-semibold text-sky-300">
                      {ch.setpoint.toFixed(1)} °C
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={5}
                    step={0.5}
                    value={ch.setpoint}
                    onChange={(e) => setChamberSetpoint(ch.id, Number(e.target.value))}
                    className="w-full scada-slider"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => toggleChamberDoor(ch.id)}
                      className={`py-2 rounded-xl text-xs font-medium border ${
                        ch.doorOpen
                          ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                          : 'bg-slate-800 border-slate-700 text-slate-200'
                      }`}
                    >
                      {ch.doorOpen ? 'Cerrar puerta' : 'Simular puerta'}
                    </button>
                    <button
                      type="button"
                      disabled={isLoto}
                      onClick={() => {
                        if (!ch.defrost) {
                          setPendingConfirm({
                            label: `¿Iniciar desescarche forzado en ${ch.id}?`,
                            onConfirm: () => toggleChamberDefrost(ch.id)
                          });
                        } else {
                          toggleChamberDefrost(ch.id);
                        }
                      }}
                      className={`py-2 rounded-xl text-xs font-medium border disabled:opacity-40 ${
                        ch.defrost
                          ? 'bg-orange-500/20 border-orange-400/50 text-orange-200'
                          : 'bg-slate-800 border-slate-700 text-slate-200'
                      }`}
                    >
                      {ch.defrost ? 'Fin desescarche' : 'Desescarche'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}

          {selectedAsset.type === 'condenser' && (() => {
            const cd = selectedAsset as CondenserAsset;
            return (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
                    <div className="text-[10px] text-slate-400">Temp. salida NH₃</div>
                    <div className="font-mono text-sm font-bold text-white mt-0.5">
                      {cd.outletTemp.toFixed(1)} °C
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
                    <div className="text-[10px] text-slate-400">Ensuciamiento haz</div>
                    <div className="font-mono text-sm font-bold text-amber-300 mt-0.5">
                      {cd.foulingPct} %
                    </div>
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-3 space-y-2">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">Ventiladores axiales</span>
                    <span className="font-mono text-sky-300 font-semibold">
                      {Math.round(cd.fanVfd)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round(cd.fanVfd)}
                    onChange={(e) => setCondenserFan(cd.id, Number(e.target.value))}
                    className="w-full scada-slider"
                  />
                </div>
              </div>
            );
          })()}

          {selectedAsset.type === 'vessel' && (() => {
            const v = selectedAsset as VesselAsset;
            const tSat = saturationTempC(v.pressureBar, v.refrigerant);
            return (
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
                  <div className="text-[10px] text-slate-400">Nivel líquido</div>
                  <div className="font-mono text-base font-bold text-cyan-300 mt-0.5">
                    {v.levelPct.toFixed(1)} %
                  </div>
                </div>
                <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
                  <div className="text-[10px] text-slate-400">Presión · T. sat.</div>
                  <div className="font-mono text-base font-bold text-white mt-0.5">
                    {v.pressureBar.toFixed(2)} bar
                  </div>
                  <div className="font-mono text-[10px] text-cyan-300/90">Sat: {tSat}</div>
                </div>
              </div>
            );
          })()}

          {/* INDUSTRIAL SCADA: ALARM LIMITS (HH/H/L/LL) & PLC TAG BINDING */}
          {(() => {
            const limits = getDefaultAlarmLimits(selectedAsset);
            const plc = getDefaultPlcBinding(selectedAsset);
            const unit = getAlarmUnit(selectedAsset);
            const editable = userRole === 'engineering';
            return (
              <div className="rounded-xl bg-slate-900/75 border border-slate-700/60 p-3 space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-200 flex items-center gap-1.5">
                    <Cpu className="w-3.5 h-3.5 text-sky-400" />
                    Umbrales Alarma & Tags PLC
                  </span>
                  <span className="text-[9.5px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                    {editable ? 'INGENIERÍA' : 'SOLO LECTURA'}
                  </span>
                </div>

                {/* HH / H / L / LL Grid */}
                <div className="grid grid-cols-4 gap-1.5 text-[10px]">
                  {(
                    [
                      ['highHigh', 'HH', 'text-red-300 border-red-500/40'],
                      ['high', 'H', 'text-amber-300 border-amber-500/40'],
                      ['low', 'L', 'text-sky-300 border-sky-500/40'],
                      ['lowLow', 'LL', 'text-indigo-300 border-indigo-500/40']
                    ] as const
                  ).map(([k, lbl, cls]) => (
                    <label
                      key={k}
                      className={`rounded-lg border bg-slate-950/70 p-1.5 flex flex-col gap-0.5 ${cls}`}
                    >
                      <span className="font-bold">
                        {lbl} ({unit})
                      </span>
                      {editable ? (
                        <input
                          type="number"
                          step={0.5}
                          value={limits[k] ?? 0}
                          onChange={(e) =>
                            setAssetScadaConfig(selectedAsset.id, {
                              alarmLimits: { ...limits, [k]: Number(e.target.value) }
                            })
                          }
                          className="w-full bg-transparent font-mono text-[11px] text-white outline-none"
                        />
                      ) : (
                        <span className="font-mono text-[11px] text-white">{limits[k]}</span>
                      )}
                    </label>
                  ))}
                </div>

                {/* PLC Protocol & Node / Register Address */}
                <div className="space-y-1.5 pt-1 border-t border-slate-800">
                  <div className="flex items-center justify-between gap-2 text-[10.5px]">
                    <span className="text-slate-400">Protocolo campo</span>
                    {editable ? (
                      <select
                        value={plc.protocol}
                        onChange={(e) =>
                          setAssetScadaConfig(selectedAsset.id, {
                            plcBinding: {
                              ...plc,
                              protocol: e.target.value as 'OPC-UA' | 'Modbus TCP',
                              nodeId:
                                e.target.value === 'Modbus TCP'
                                  ? `HR 40${String(selectedAsset.id.charCodeAt(0) % 90 + 10)}`
                                  : `ns=2;s=Plant.${selectedAsset.id.replace('-', '_')}.PV`
                            }
                          })
                        }
                        className="rounded bg-slate-950 border border-slate-700 px-1.5 py-0.5 text-[10.5px] text-sky-300 font-mono"
                      >
                        <option value="OPC-UA">OPC-UA</option>
                        <option value="Modbus TCP">Modbus TCP</option>
                      </select>
                    ) : (
                      <span className="font-mono text-sky-300 font-semibold">{plc.protocol}</span>
                    )}
                  </div>
                  {editable ? (
                    <input
                      type="text"
                      value={plc.nodeId}
                      onChange={(e) =>
                        setAssetScadaConfig(selectedAsset.id, {
                          plcBinding: { ...plc, nodeId: e.target.value }
                        })
                      }
                      className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2 py-1 font-mono text-[10.5px] text-emerald-300"
                    />
                  ) : (
                    <div className="rounded-lg bg-slate-950/80 border border-slate-800 px-2 py-1 font-mono text-[10px] text-emerald-300/90 truncate">
                      {plc.nodeId}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

          {/* PRODUCTION .GLB CAD MODEL INJECTOR & CALIBRATOR (Engineering Role Only) */}
          {userRole === 'engineering' && (
            <div className="rounded-xl bg-slate-900/75 border border-dashed border-slate-600/70 p-3 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-slate-200">Modelo CAD Blender (.glb)</span>
                <span className="text-[10px] font-mono text-sky-400">
                  {glbOverrides[selectedAsset.id] ? 'GLB ACTIVO' : 'Procedural PBR'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-snug">
                Carga un <code className="text-slate-300">.glb</code> (con o sin compresión Draco) para sustituir este equipo con HDRI y sombras reales.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".glb,.gltf"
                onChange={handleGlbUpload}
                className="hidden"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-2.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-xs font-medium"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{glbOverrides[selectedAsset.id] ? 'Cambiar .glb' : 'Cargar .glb'}</span>
                </button>
                {glbOverrides[selectedAsset.id] && (
                  <button
                    type="button"
                    onClick={() => setGlbOverride(selectedAsset.id, null)}
                    className="p-1.5 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 hover:bg-red-500/25"
                    title="Volver al modelo PBR por defecto"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {glbOverrides[selectedAsset.id] && (() => {
                const cfg = glbOverrides[selectedAsset.id];
                const rotDeg = Math.round(((cfg.rotation?.[1] ?? 0) * 180) / Math.PI);
                const sc = cfg.scale ?? 1;
                return (
                  <div className="pt-2 border-t border-slate-700/60 space-y-2">
                    <div className="text-[10px] font-mono text-emerald-300 truncate">
                      Archivo: {cfg.fileName ?? 'modelo.glb'}
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-300 mb-0.5">
                        <span>Escala</span>
                        <span className="font-mono text-sky-300">{sc.toFixed(2)}×</span>
                      </div>
                      <input
                        type="range"
                        min={0.3}
                        max={2.5}
                        step={0.05}
                        value={sc}
                        onChange={(e) =>
                          setGlbOverride(selectedAsset.id, { ...cfg, scale: Number(e.target.value) })
                        }
                        className="w-full scada-slider"
                      />
                    </div>
                    <div>
                      <div className="flex justify-between text-[11px] text-slate-300 mb-0.5">
                        <span>Rotación Y</span>
                        <span className="font-mono text-sky-300">{rotDeg}°</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={360}
                        step={15}
                        value={rotDeg}
                        onChange={(e) =>
                          setGlbOverride(selectedAsset.id, {
                            ...cfg,
                            rotation: [0, (Number(e.target.value) * Math.PI) / 180, 0]
                          })
                        }
                        className="w-full scada-slider"
                      />
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: REAL THERMAL & TARIFF OPTIMIZER SUMMARY */}
      {activeTab === 'ai' && (() => {
        const chambers = assets.filter(
          (a): a is ChamberAsset => a.type === 'chamber' || a.type === 'tunnel'
        );
        const proposals = chambers.map((ch) => proposeChamberOptimization(ch, DEFAULT_TARIFF));
        const yearEur = proposals.reduce((s, p) => s + p.eurosYearSaved, 0);
        const dayBefore = proposals.reduce((s, p) => s + p.current.eurosDay, 0);
        const daySaved = proposals.reduce((s, p) => s + p.eurosDaySaved, 0);
        const pct = dayBefore > 0 ? (daySaved / dayBefore) * 100 : 0;

        return (
          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-400/30 p-3 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Centiox Ahorro (Motor Térmico)
                </span>
                <span className="font-mono text-xs font-bold text-emerald-200">COP {cop.toFixed(2)}</span>
              </div>
              <p className="text-[11px] text-slate-300 leading-relaxed">
                Modelo físico real de 2 cuerpos (aire + género) con tarifa Punta/Llana/Valle sobre{' '}
                <strong className="text-white">{chambers.length}</strong> cámaras/túneles. Ahorro simulado (tarifa de partida):{' '}
                <strong className="text-emerald-300 font-mono">
                  {pct.toFixed(1)}% (~{yearEur.toFixed(0)} €/año)
                </strong>
                .
              </p>
              <div className="flex flex-col gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => usePlantStore.getState().setViewMode('optimization')}
                  className="w-full py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                >
                  Abrir Módulo Optimizador (Niveles 0–4) →
                </button>
                <button
                  type="button"
                  onClick={applyAiOptimization}
                  className="w-full py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-medium"
                >
                  Equilibrar VFD nominal de compresores
                </button>
              </div>
            </div>

          <div className="rounded-xl bg-slate-900/75 border border-slate-700/50 p-3">
            <div className="text-[11px] text-slate-300 mb-1">COP Global de Planta</div>
            <SparklineChart data={copHistory} color="#34d399" height={52} />
          </div>

          <div className="rounded-xl bg-slate-900/75 border border-slate-700/50 p-3">
            <div className="flex justify-between text-[11px] text-slate-300 mb-1">
              <span>Potencia Eléctrica Total</span>
              <span className="font-mono text-sky-300 font-semibold">{totalKw.toFixed(1)} kW</span>
            </div>
            <SparklineChart data={kwHistory} color="#38bdf8" height={52} unit=" kW" />
          </div>
        </div>
        );
      })()}

      {/* TAB 4: ISA-18.2 ALARM LOG */}
      {activeTab === 'alarms' && (
        <div className="flex-1 flex flex-col overflow-hidden p-3 space-y-2.5">
          <div className="flex items-center justify-between shrink-0">
            <span className="text-xs font-semibold text-slate-200">Registro ISA-18.2</span>
            <button
              type="button"
              onClick={ackAllAlarms}
              className="flex items-center gap-1 px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 border border-slate-700"
            >
              <CheckCheck className="w-3.5 h-3.5 text-emerald-400" />
              Reconocer todas
            </button>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2">
            {events.map((evt) => {
              const badge =
                evt.severity === 'error'
                  ? 'border-red-500/50 bg-red-950/40'
                  : evt.severity === 'warn'
                    ? 'border-amber-400/50 bg-amber-950/35'
                    : 'border-slate-700/60 bg-slate-900/70';
              return (
                <button
                  key={evt.id}
                  type="button"
                  onClick={() => selectAsset(evt.assetId, true, window.innerWidth < 1024)}
                  className={`w-full text-left rounded-xl p-2.5 border transition-colors ${badge} ${
                    evt.ack ? 'opacity-70' : ''
                  }`}
                >
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="font-bold text-white">{evt.assetId}</span>
                    <span className="text-slate-400">
                      {evt.timestamp} {evt.ack ? '· ACK' : '· NUEVA'}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-200 mt-1 leading-snug">{evt.message}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
