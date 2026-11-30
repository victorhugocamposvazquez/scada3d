import { useState } from 'react';
import {
  Box,
  Check,
  FolderPlus,
  Hammer,
  MapPin,
  Trash2,
  X
} from 'lucide-react';
import { usePlantStore } from '../store/usePlantStore';
import type { CoolingSystemType } from '../types/scada';

const SYSTEM_TYPES: CoolingSystemType[] = [
  'NH₃ / CO₂ Cascada',
  'NH₃ Bombeado',
  'CO₂ Transcrítico',
  'Glicol / Salmuera'
];

export function ProjectsModal({
  open,
  onClose
}: {
  open: boolean;
  onClose: () => void;
}) {
  const projects = usePlantStore((s) => s.projects);
  const activeProjectId = usePlantStore((s) => s.activeProjectId);
  const switchProject = usePlantStore((s) => s.switchProject);
  const createProject = usePlantStore((s) => s.createProject);
  const deleteProject = usePlantStore((s) => s.deleteProject);
  const setViewMode = usePlantStore((s) => s.setViewMode);

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [client, setClient] = useState('');
  const [location, setLocation] = useState('');
  const [systemType, setSystemType] = useState<CoolingSystemType>('NH₃ / CO₂ Cascada');
  const [empty, setEmpty] = useState(true);

  if (!open) return null;

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    createProject({
      name: name || 'Nueva Planta Industrial',
      client: client || 'Cliente Industrial',
      location: location || 'Sin ubicación',
      systemType,
      empty
    });
    setName('');
    setClient('');
    setLocation('');
    setCreating(false);
    setViewMode('constructor');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[86vh] rounded-2xl border border-sky-500/30 bg-[#0b111d] shadow-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-3 bg-[#0e1626]">
          <div className="flex items-center gap-3">
            <img
              src="/brand/centiox-icon.png"
              alt="Centiox"
              className="w-9 h-9 rounded-xl shadow-md ring-1 ring-indigo-400/40 shrink-0 select-none"
            />
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Mis Instalaciones Frigoríficas
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Elige una planta existente o crea una nueva instalación en Centiox para diseñarla en 2D y 3D
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {!creating && (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                Nueva Instalación
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Inline New Project Form */}
          {creating && (
            <form
              onSubmit={handleCreate}
              className="rounded-xl border border-emerald-500/40 bg-emerald-950/15 p-4 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-300 uppercase tracking-wider">
                  Crear nueva instalación
                </span>
                <button
                  type="button"
                  onClick={() => setCreating(false)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancelar
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <label className="block sm:col-span-2">
                  <span className="text-slate-300 font-medium">Nombre de la instalación</span>
                  <input
                    type="text"
                    required
                    placeholder="Ej. Plataforma Logística Valencia"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Cliente</span>
                  <input
                    type="text"
                    placeholder="Ej. FríoLevante S.A."
                    value={client}
                    onChange={(e) => setClient(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Ubicación</span>
                  <input
                    type="text"
                    placeholder="Ej. Valencia, ES"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                  />
                </label>
                <label className="block sm:col-span-2">
                  <span className="text-slate-300 font-medium">Sistema frigorífico</span>
                  <select
                    value={systemType}
                    onChange={(e) => setSystemType(e.target.value as CoolingSystemType)}
                    className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                  >
                    {SYSTEM_TYPES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={empty}
                  onChange={(e) => setEmpty(e.target.checked)}
                />
                <span>Empezar con nave vacía (sin equipos ni tuberías de ejemplo)</span>
              </label>

              <div className="flex justify-end pt-1">
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
                >
                  Crear y abrir en Constructor →
                </button>
              </div>
            </form>
          )}

          {/* Project Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {projects.map((p) => {
              const active = p.id === activeProjectId;
              return (
                <div
                  key={p.id}
                  className={`rounded-xl border p-3.5 transition ${
                    active
                      ? 'border-sky-400/70 bg-sky-950/25 shadow-lg'
                      : 'border-slate-800 bg-slate-900/60 hover:border-slate-600'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        {active && <Check className="w-3.5 h-3.5 text-sky-400 shrink-0" />}
                        <span className="text-sm font-bold text-white truncate">{p.name}</span>
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5 flex items-center gap-1 truncate">
                        <MapPin className="w-3 h-3 shrink-0 text-slate-500" />
                        {p.client} · {p.location}
                      </div>
                    </div>
                    {projects.length > 1 && !p.isDemo && (
                      <button
                        type="button"
                        onClick={() => deleteProject(p.id)}
                        className="p-1 rounded text-slate-500 hover:text-red-400"
                        title="Eliminar instalación"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-sky-300 font-medium">
                      {p.systemType}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">
                      {p.assets.length} equipos · {p.customPipes.length} tuberías
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        switchProject(p.id);
                        setViewMode('3d');
                        onClose();
                      }}
                      className="flex-1 flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-medium"
                    >
                      <Box className="w-3.5 h-3.5 text-sky-400" />
                      Ver 3D
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        switchProject(p.id);
                        setViewMode('constructor');
                        onClose();
                      }}
                      className="flex-1 flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/40 text-sky-200 text-xs font-semibold"
                    >
                      <Hammer className="w-3.5 h-3.5" />
                      Constructor
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
