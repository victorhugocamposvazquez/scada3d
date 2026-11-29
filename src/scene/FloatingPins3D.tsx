import { Html } from '@react-three/drei';
import type { PlantAsset } from '../types/scada';

function primaryReadout(a: PlantAsset): string {
  if (a.type === 'compressor') {
    return a.running ? `${Math.round(a.vfd)}% · ${a.dischargeBar.toFixed(1)} bar` : 'PARADO';
  }
  if (a.type === 'vessel') {
    return `${Math.round(a.levelPct)}%`;
  }
  if (a.type === 'condenser') {
    return `${a.outletTemp.toFixed(1)}°C · ${Math.round(a.fanVfd)}%`;
  }
  return `${a.temp.toFixed(1)}°C`;
}

export function FloatingPins3D({
  assets,
  selectedId,
  onSelect
}: {
  assets: PlantAsset[];
  selectedId: string;
  onSelect: (id: string) => void;
}) {
  return (
    <>
      {assets.map((a) => {
        const isSel = a.id === selectedId;
        const dotClass =
          a.status === 'error'
            ? 'bg-red-500 shadow-[0_0_8px_#ef4444]'
            : a.status === 'warn'
              ? 'bg-amber-400 shadow-[0_0_8px_#f59e0b]'
              : 'bg-emerald-400 shadow-[0_0_8px_#34d399]';

        const borderClass = isSel
          ? 'border-sky-400 ring-1 ring-sky-400/50 bg-[#071525]/92'
          : a.status === 'error'
            ? 'border-red-500/80 bg-red-950/85'
            : a.status === 'warn'
              ? 'border-amber-400/75 bg-amber-950/80'
              : 'border-slate-400/25 bg-[#0b121e]/82 hover:border-sky-400/60';

        return (
          <Html
            key={a.id}
            position={[a.pos[0], a.pos[1] + a.size[1] + 0.65, a.pos[2]]}
            center
            distanceFactor={19}
            zIndexRange={[20, 0]}
          >
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(a.id);
              }}
              className={`pointer-events-auto flex flex-col items-start px-2.5 py-1 rounded-lg border backdrop-blur-md shadow-xl transition-all duration-150 select-none whitespace-nowrap ${borderClass}`}
            >
              <span className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-slate-300 uppercase">
                <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
                {a.id}
              </span>
              <span className="font-mono text-xs font-semibold text-white leading-tight mt-0.5">
                {primaryReadout(a)}
              </span>
            </button>
          </Html>
        );
      })}
    </>
  );
}
