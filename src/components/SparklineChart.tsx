export function SparklineChart({
  data,
  color = '#38bdf8',
  height = 56,
  unit = ''
}: {
  data: number[];
  color?: string;
  height?: number;
  unit?: string;
}) {
  if (data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = Math.max(0.01, max - min);
  const w = 240;
  const h = height;
  const padY = 6;

  const points = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = h - padY - ((v - min) / span) * (h - padY * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${points.join(' L ')}`;
  const areaPath = `${linePath} L ${w},${h} L 0,${h} Z`;
  const last = data[data.length - 1];
  const lastY = h - padY - ((last - min) / span) * (h - padY * 2);
  const gradId = `spark-${color.replace(/[^a-z0-9]/gi, '')}`;

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full overflow-visible" style={{ height }}>
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path d={linePath} fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={w} cy={lastY} r="3.4" fill={color} />
      </svg>
      <div className="flex justify-between text-[10px] font-mono text-slate-400 mt-0.5">
        <span>
          Min {min.toFixed(1)}
          {unit}
        </span>
        <span className="text-slate-200 font-semibold">
          Actual {last.toFixed(1)}
          {unit}
        </span>
        <span>
          Máx {max.toFixed(1)}
          {unit}
        </span>
      </div>
    </div>
  );
}
