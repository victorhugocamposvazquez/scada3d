import { Html } from '@react-three/drei';
import type { PlantAsset } from '../types/scada';

function compactReadout(a: PlantAsset): string {
  if (a.type === 'compressor') {
    return a.running ? `${Math.round(a.vfd)}% · ${a.dischargeBar.toFixed(1)}b` : 'OFF';
  }
  if (a.type === 'vessel') {
    return `${Math.round(a.levelPct)}%`;
  }
  if (a.type === 'condenser') {
    return `${a.outletTemp.toFixed(0)}°C`;
  }
  return `${a.temp.toFixed(1)}°C`;
}

// Staggered vertical offsets prevent pins from piling on top of each other in overview camera
const PIN_Y_EXTRA: Record<string, number> = {
  'COMP-01': 0.45,
  'COMP-02': 0.95,
  'COMP-03': 1.45,
  'SEP-01': 0.35,
  'REC-01': 0.85,
  'COND-01': 0.4,
  'COND-02': 0.4,
  'CAM-01': 0.35,
  'CAM-02': 0.35,
  'TUN-01': 1.05
};

export function FloatingPins3D({
  assets,
  selectedId,
  onSelect,
  onFocus
}: {
  assets: PlantAsset[];
  selectedId: string;
  onSelect: (id: string) => void;
  onFocus?: (id: string) => void;
}) {
  return (
    <>
      {assets.map((a) => {
        const isSel = a.id === selectedId;
        const isLoto = a.controlMode === 'loto';
        const isManual = a.controlMode === 'manual';

        const dotClass = isLoto
          ? 'bg-fuchsia-400 shadow-[0_0_6px_#e879f9]'
          : a.status === 'error'
            ? 'bg-red-500 shadow-[0_0_6px_#ef4444]'
            : a.status === 'warn' || isManual
              ? 'bg-amber-400 shadow-[0_0_6px_#f59e0b]'
              : 'bg-emerald-400';

        const pillClass = isSel
          ? 'border-sky-400 bg-[#08192b]/95 text-white ring-1 ring-sky-400/50 scale-105'
          : isLoto
            ? 'border-fuchsia-400/80 bg-fuchsia-950/90 text-fuchsia-100'
            : a.status === 'error'
              ? 'border-red-500/80 bg-red-950/90 text-red-100'
              : a.status === 'warn'
                ? 'border-amber-400/80 bg-amber-950/88 text-amber-100'
                : 'border-slate-500/35 bg-[#0c1320]/82 text-slate-100 hover:border-sky-400/70';

        const yOff = a.pos[1] + a.size[1] + (PIN_Y_EXTRA[a.id] ?? 0.5);

        return (
          <Html
            key={a.id}
            position={[a.pos[0], yOff, a.pos[2]]}
            center
            zIndexRange={[20, 0]}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(a.id);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                onFocus?.(a.id);
              }}
              className={`pointer-events-auto flex items-center gap-1.5 px-2 py-0.5 rounded-md border backdrop-blur-md shadow-lg transition-all duration-150 select-none whitespace-nowrap ${pillClass}`}
            >
              <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
              <span className="text-[10px] font-semibold tracking-wide text-slate-300">{a.id}</span>
              {isLoto && (
                <span className="px-1 py-0.2 rounded bg-fuchsia-500/30 border border-fuchsia-400/60 text-[9px] font-bold text-fuchsia-200 tracking-wider">
                  LOTO
                </span>
              )}
              {isManual && (
                <span className="px-1 py-0.2 rounded bg-amber-500/25 border border-amber-400/60 text-[9px] font-bold text-amber-200 tracking-wider">
                  MAN
                </span>
              )}
              <span className="font-mono text-[10.5px] font-semibold text-white">
                {isLoto ? 'BLOQ' : compactReadout(a)}
              </span>
            </button>
          </Html>
        );
      })}
    </>
  );
}
