import { useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { usePlantStore } from '../store/usePlantStore';

export function CommandPalette() {
  const open = usePlantStore((s) => s.cmdOpen);
  const setOpen = usePlantStore((s) => s.setCmdOpen);
  const assets = usePlantStore((s) => s.assets);
  const selectAsset = usePlantStore((s) => s.selectAsset);
  const setViewMode = usePlantStore((s) => s.setViewMode);
  const applyScenario = usePlantStore((s) => s.applyScenario);

  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!usePlantStore.getState().cmdOpen);
      } else if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [setOpen]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const items = [
    { label: 'Vista 3D Gemelo Digital PBR', sub: 'Motor Three.js + Reflejos', run: () => setViewMode('3d') },
    { label: 'Vista SCADA 2D Realista 2.5D', sub: 'Sinóptico industrial', run: () => setViewMode('2d') },
    { label: 'Vista Híbrida 3D + 2D', sub: 'Pantalla dividida', run: () => setViewMode('hybrid') },
    ...assets.map((a) => ({
      label: `${a.id} (${a.tag}) · ${a.name}`,
      sub: a.zone,
      run: () => selectAsset(a.id, true, window.innerWidth < 1024)
    })),
    { label: 'Simular Puerta Abierta CAM-01', sub: 'Escenario térmico', run: () => applyScenario('door_open') },
    { label: 'Simular Fuga NH₃ Sala Máquinas', sub: 'Alarma crítica 38 ppm', run: () => applyScenario('nh3_leak') },
    { label: 'Restaurar Operación Nominal IA', sub: 'COP 4.18', run: () => applyScenario('optimal') }
  ].filter((x) => !q || x.label.toLowerCase().includes(q) || x.sub.toLowerCase().includes(q));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-start justify-center pt-[12vh] px-3"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-2xl glass-panel shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-slate-700/60">
          <Search className="w-4 h-4 text-slate-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar equipo (COMP-01, CAM-01...), vista o escenario..."
            className="flex-1 bg-transparent text-sm text-white placeholder-slate-400 outline-none"
          />
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded-lg text-slate-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto p-1.5">
          {items.map((it, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                it.run();
                setQuery('');
                setOpen(false);
              }}
              className="w-full text-left px-3 py-2 rounded-xl hover:bg-sky-500/15 flex items-center justify-between gap-2 transition-colors"
            >
              <span className="text-xs font-medium text-slate-100 truncate">{it.label}</span>
              <span className="text-[11px] text-slate-400 shrink-0">{it.sub}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
