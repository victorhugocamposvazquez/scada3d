import { BookOpen, ChevronDown, ChevronUp, Crosshair, Power, X } from 'lucide-react';
import { getGuideForAsset } from '../data/engineeringKnowledge';
import { usePlantStore } from '../store/usePlantStore';
import type { ChamberAsset, CompressorAsset, CondenserAsset, VesselAsset } from '../types/scada';
import { SparklineChart } from './SparklineChart';

export function MobileBottomSheet() {
  const open = usePlantStore((s) => s.mobileSheetOpen);
  const expanded = usePlantStore((s) => s.mobileSheetExpanded);
  const setMobileSheet = usePlantStore((s) => s.setMobileSheet);
  const selectedId = usePlantStore((s) => s.selectedId);
  const assets = usePlantStore((s) => s.assets);
  const focusAssetIn3D = usePlantStore((s) => s.focusAssetIn3D);

  const toggleCompressorRun = usePlantStore((s) => s.toggleCompressorRun);
  const setCompressorVfd = usePlantStore((s) => s.setCompressorVfd);
  const setChamberSetpoint = usePlantStore((s) => s.setChamberSetpoint);
  const toggleChamberDoor = usePlantStore((s) => s.toggleChamberDoor);
  const toggleChamberDefrost = usePlantStore((s) => s.toggleChamberDefrost);
  const setCondenserFan = usePlantStore((s) => s.setCondenserFan);

  const asset = assets.find((a) => a.id === selectedId);
  if (!open || !asset) return null;

  const statusBadge =
    asset.status === 'error'
      ? 'bg-red-500/20 text-red-300 border-red-500/40'
      : asset.status === 'warn'
        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
        : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40';

  const statusText =
    asset.status === 'error'
      ? 'ALARMA'
      : asset.status === 'warn'
        ? 'AVISO'
        : asset.type === 'compressor' && !(asset as CompressorAsset).running
          ? 'PARADO'
          : 'EN MARCHA';

  const metrics: { label: string; value: string }[] = (() => {
    if (asset.type === 'compressor') {
      const c = asset as CompressorAsset;
      return [
        { label: 'Descarga', value: `${c.dischargeBar.toFixed(1)} bar` },
        { label: 'Potencia', value: `${c.powerKw.toFixed(0)} kW` },
        { label: 'Aceite', value: `${c.oilTemp.toFixed(0)} °C` },
        { label: 'VFD', value: `${Math.round(c.vfd)} %` }
      ];
    }
    if (asset.type === 'vessel') {
      const v = asset as VesselAsset;
      return [
        { label: 'Nivel', value: `${v.levelPct.toFixed(0)} %` },
        { label: 'Presión', value: `${v.pressureBar.toFixed(2)} bar` },
        { label: 'Temp.', value: `${v.temp.toFixed(1)} °C` },
        { label: 'Fluido', value: 'R-717' }
      ];
    }
    if (asset.type === 'condenser') {
      const cd = asset as CondenserAsset;
      return [
        { label: 'Salida', value: `${cd.outletTemp.toFixed(1)} °C` },
        { label: 'Ventilad.', value: `${Math.round(cd.fanVfd)} %` },
        { label: 'Approach', value: `${cd.approachK.toFixed(1)} K` },
        { label: 'Suciedad', value: `${cd.foulingPct} %` }
      ];
    }
    const ch = asset as ChamberAsset;
    return [
      { label: 'Temp.', value: `${ch.temp.toFixed(1)} °C` },
      { label: 'Consigna', value: `${ch.setpoint.toFixed(1)} °C` },
      { label: 'Humedad', value: `${ch.humidity} %` },
      { label: 'Puerta', value: ch.doorOpen ? 'ABIERTA' : 'Cerrada' }
    ];
  })();

  const chartUnit =
    asset.type === 'compressor' ? ' kW' : asset.type === 'vessel' ? '%' : '°C';

  return (
    <div
      className={`lg:hidden fixed inset-x-2 bottom-2 z-30 glass-panel rounded-2xl shadow-2xl flex flex-col transition-all duration-200 ${
        expanded ? 'max-h-[58vh]' : 'max-h-[32vh]'
      }`}
    >
      {/* Grab Handle + Header */}
      <div
        className="px-3.5 pt-2 pb-2 shrink-0 cursor-pointer"
        onClick={() => setMobileSheet(true, !expanded)}
      >
        <div className="w-10 h-1 rounded-full bg-slate-500/50 mx-auto mb-2" />
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-white truncate">{asset.id}</span>
              <span className={`px-2 py-0.5 text-[10px] font-semibold rounded-full border ${statusBadge}`}>
                {statusText}
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">{asset.name}</p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                usePlantStore
                  .getState()
                  .setEngineeringGuideKey(getGuideForAsset(asset.id, asset.type).key);
              }}
              className="p-1.5 rounded-lg bg-slate-800/80 text-sky-300 border border-slate-700/60"
              title="Guía técnica de ingeniería"
            >
              <BookOpen className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMobileSheet(true, !expanded);
              }}
              className="flex items-center gap-0.5 px-2 py-1 rounded-lg bg-slate-800/80 text-[11px] text-slate-200 border border-slate-700/60"
            >
              {expanded ? (
                <>
                  <ChevronDown className="w-3.5 h-3.5" />
                  <span>Menos</span>
                </>
              ) : (
                <>
                  <ChevronUp className="w-3.5 h-3.5" />
                  <span>Detalles</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMobileSheet(false);
              }}
              className="p-1 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="px-3.5 pb-3.5 overflow-y-auto space-y-3">
        {/* 4-Metric Compact Grid */}
        <div className="grid grid-cols-4 gap-1.5">
          {metrics.map((m) => (
            <div
              key={m.label}
              className="rounded-xl bg-slate-900/80 border border-slate-700/50 px-2 py-1.5 text-center"
            >
              <div className="text-[10px] text-slate-400 truncate">{m.label}</div>
              <div className="font-mono text-xs font-semibold text-white mt-0.5 truncate">{m.value}</div>
            </div>
          ))}
        </div>

        {expanded && (
          <>
            {/* Live Trend Sparkline */}
            <div className="rounded-xl bg-slate-900/70 border border-slate-700/50 p-2.5">
              <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-1">
                Tendencia en tiempo real
              </div>
              <SparklineChart data={asset.history} height={52} unit={chartUnit} />
            </div>

            {/* Interactive Asset Controls */}
            {asset.type === 'compressor' && (
              <div className="space-y-2.5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Consigna VFD</span>
                    <span className="font-mono text-sky-300 font-semibold">
                      {Math.round((asset as CompressorAsset).vfd)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((asset as CompressorAsset).vfd)}
                    onChange={(e) => setCompressorVfd(asset.id, Number(e.target.value))}
                    className="w-full scada-slider"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => toggleCompressorRun(asset.id)}
                    className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border ${
                      (asset as CompressorAsset).running
                        ? 'bg-red-500/15 border-red-500/40 text-red-200'
                        : 'bg-emerald-500/15 border-emerald-500/40 text-emerald-200'
                    }`}
                  >
                    <Power className="w-3.5 h-3.5" />
                    {(asset as CompressorAsset).running ? 'Parar' : 'Arrancar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => focusAssetIn3D(asset.id)}
                    className="flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold bg-sky-500/20 border border-sky-400/40 text-sky-200"
                  >
                    <Crosshair className="w-3.5 h-3.5" />
                    Centrar 3D
                  </button>
                </div>
              </div>
            )}

            {(asset.type === 'chamber' || asset.type === 'tunnel') && (
              <div className="space-y-2.5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Consigna Temperatura</span>
                    <span className="font-mono text-sky-300 font-semibold">
                      {(asset as ChamberAsset).setpoint.toFixed(1)} °C
                    </span>
                  </div>
                  <input
                    type="range"
                    min={-40}
                    max={5}
                    step={0.5}
                    value={(asset as ChamberAsset).setpoint}
                    onChange={(e) => setChamberSetpoint(asset.id, Number(e.target.value))}
                    className="w-full scada-slider"
                  />
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleChamberDoor(asset.id)}
                    className="py-1.5 rounded-xl text-[11px] font-medium bg-slate-800 border border-slate-700 text-slate-200"
                  >
                    {(asset as ChamberAsset).doorOpen ? 'Cerrar puerta' : 'Abrir puerta'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleChamberDefrost(asset.id)}
                    className="py-1.5 rounded-xl text-[11px] font-medium bg-slate-800 border border-slate-700 text-slate-200"
                  >
                    {(asset as ChamberAsset).defrost ? 'Fin desesc.' : 'Desescarche'}
                  </button>
                  <button
                    type="button"
                    onClick={() => focusAssetIn3D(asset.id)}
                    className="py-1.5 rounded-xl text-[11px] font-medium bg-sky-500/20 border border-sky-400/40 text-sky-200"
                  >
                    Centrar 3D
                  </button>
                </div>
              </div>
            )}

            {asset.type === 'condenser' && (
              <div className="space-y-2.5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="text-slate-300">Velocidad Ventiladores</span>
                    <span className="font-mono text-sky-300 font-semibold">
                      {Math.round((asset as CondenserAsset).fanVfd)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={Math.round((asset as CondenserAsset).fanVfd)}
                    onChange={(e) => setCondenserFan(asset.id, Number(e.target.value))}
                    className="w-full scada-slider"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => focusAssetIn3D(asset.id)}
                  className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold bg-sky-500/20 border border-sky-400/40 text-sky-200"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  Centrar 3D
                </button>
              </div>
            )}

            {asset.type === 'vessel' && (
              <button
                type="button"
                onClick={() => focusAssetIn3D(asset.id)}
                className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold bg-sky-500/20 border border-sky-400/40 text-sky-200"
              >
                <Crosshair className="w-3.5 h-3.5" />
                Centrar 3D
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
