import { useState } from 'react';
import { Activity, ChevronDown, ChevronUp } from 'lucide-react';
import { usePlantStore } from '../store/usePlantStore';
import type { ChamberAsset } from '../types/scada';

interface Channel {
  id: string;
  label: string;
  color: string;
  unit: string;
  min: number;
  max: number;
  data: number[];
}

export function Scada2DTrendStrip() {
  const [open, setOpen] = useState(true);
  const [hidden, setHidden] = useState<Record<string, boolean>>({});

  const kwHistory = usePlantStore((s) => s.kwHistory);
  const copHistory = usePlantStore((s) => s.copHistory);
  const highPressureBar = usePlantStore((s) => s.highPressureBar);
  const assets = usePlantStore((s) => s.assets);

  const cam01 = assets.find((a) => a.id === 'CAM-01') as ChamberAsset | undefined;
  const comp01 = assets.find((a) => a.id === 'COMP-01');

  const channels: Channel[] = [
    {
      id: 'kw',
      label: 'Potencia Planta',
      color: '#38bdf8',
      unit: ' kW',
      min: 80,
      max: 260,
      data: kwHistory
    },
    {
      id: 'cop',
      label: 'COP Global',
      color: '#34d399',
      unit: '',
      min: 2.0,
      max: 5.0,
      data: copHistory
    },
    {
      id: 'cam1',
      label: 'CAM-01 Temp',
      color: '#60a5fa',
      unit: '°C',
      min: -26,
      max: -10,
      data: cam01?.history ?? [-21.8, -21.8]
    },
    {
      id: 'hp',
      label: 'Presión Alta',
      color: '#f87171',
      unit: ' bar',
      min: 8,
      max: 18,
      data: (comp01?.history ?? [11.4]).map((_, i, arr) =>
        Number((highPressureBar + Math.sin(i * 0.6 + arr.length) * 0.18).toFixed(2))
      )
    }
  ];

  const w = 640;
  const h = 56;

  return (
    <div className="shrink-0 border-t border-slate-700/60 bg-[#080d16]/95 backdrop-blur-md">
      {/* Legend & Collapse Bar */}
      <div className="flex items-center justify-between gap-2 px-3 py-1.5">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          <span className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 shrink-0">
            <Activity className="w-3 h-3 text-sky-400" />
            Tendencias
          </span>
          {channels.map((ch) => {
            const isOff = !!hidden[ch.id];
            const last = ch.data[ch.data.length - 1] ?? 0;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => setHidden((prev) => ({ ...prev, [ch.id]: !prev[ch.id] }))}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded-md border text-[10.5px] whitespace-nowrap transition-opacity ${
                  isOff
                    ? 'opacity-40 border-slate-800 bg-slate-900/40 text-slate-500'
                    : 'border-slate-700/60 bg-slate-900/80 text-slate-200'
                }`}
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: ch.color }} />
                <span>{ch.label}</span>
                <strong className="font-mono text-white">
                  {last.toFixed(ch.id === 'kw' ? 0 : ch.id === 'cop' ? 2 : 1)}
                  {ch.unit}
                </strong>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="p-1 rounded-md text-slate-400 hover:text-white shrink-0"
          title={open ? 'Minimizar tendencias' : 'Expandir tendencias'}
        >
          {open ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
        </button>
      </div>

      {/* Multi-Curve Live Oscilloscope */}
      {open && (
        <div className="px-3 pb-2">
          <svg
            viewBox={`0 0 ${w} ${h}`}
            preserveAspectRatio="none"
            className="w-full h-14 rounded-lg bg-[#050911] border border-slate-800/80"
          >
            {/* Subtle horizontal reference gridlines */}
            {[0.25, 0.5, 0.75].map((f) => (
              <line
                key={f}
                x1={0}
                x2={w}
                y1={h * f}
                y2={h * f}
                stroke="rgba(148,163,184,0.10)"
                strokeWidth="1"
              />
            ))}

            {channels.map((ch) => {
              if (hidden[ch.id] || ch.data.length < 2) return null;
              const pts = ch.data
                .map((v, i) => {
                  const x = (i / (ch.data.length - 1)) * w;
                  const norm = Math.max(0.05, Math.min(0.95, (v - ch.min) / (ch.max - ch.min)));
                  const y = h - norm * h;
                  return `${x.toFixed(1)},${y.toFixed(1)}`;
                })
                .join(' ');
              return (
                <polyline
                  key={ch.id}
                  fill="none"
                  stroke={ch.color}
                  strokeWidth="2"
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={pts}
                />
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}
