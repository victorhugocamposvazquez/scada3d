import { useMemo, useRef, useState } from 'react';
import {
  Box,
  Building2,
  Download,
  Eye,
  EyeOff,
  FolderPlus,
  GitBranch,
  Info,
  MapPin,
  Move,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { getGuideForAsset } from '../data/engineeringKnowledge';
import { PlantScene3D } from '../scene/PlantScene3D';
import { usePlantStore } from '../store/usePlantStore';
import type { AssetType, CoolingSystemType, PipeKind, PlantAsset } from '../types/scada';
import { AssetPreview3D } from './AssetPreview3D';

interface CatalogItem {
  kind: AssetType;
  title: string;
  subtitle: string;
  dims: string;
  badge: string;
  color: string;
  guideKey: string;
}

const CATALOG: CatalogItem[] = [
  {
    kind: 'compressor',
    title: 'Compresor Tornillo NH₃',
    subtitle: 'Mycom N200VLD · VFD',
    dims: '3.4 × 1.8 m',
    badge: 'GLB CAD',
    color: '#38bdf8',
    guideKey: 'compressor_nh3'
  },
  {
    kind: 'vessel',
    title: 'Separador / Recipiente',
    subtitle: 'ASME VIII Div.1 · Bombas NH₃',
    dims: '2.2 × 3.8 m',
    badge: 'ASME 3D',
    color: '#60a5fa',
    guideKey: 'vessel_separator'
  },
  {
    kind: 'condenser',
    title: 'Condensador Evaporativo',
    subtitle: 'BAC VXC · Ventiladores EC',
    dims: '3.8 × 2.5 m',
    badge: 'VENTURI',
    color: '#f59e0b',
    guideKey: 'condenser_evap'
  },
  {
    kind: 'chamber',
    title: 'Cámara Frigorífica',
    subtitle: 'Panel PIR · Evap CAD doble',
    dims: '4.8 × 4.4 m',
    badge: 'GLB CAD',
    color: '#22d3ee',
    guideKey: 'chamber_cold'
  },
  {
    kind: 'tunnel',
    title: 'Túnel Congelación',
    subtitle: 'Blast Freezer -38 °C · 3x Evap',
    dims: '10.4 × 3.4 m',
    badge: 'GLB CAD',
    color: '#a78bfa',
    guideKey: 'tunnel_blast'
  }
];

const PIPE_KINDS: { kind: PipeKind; label: string; color: string }[] = [
  { kind: 'suction', label: 'Aspiración', color: '#3b82f6' },
  { kind: 'hot', label: 'Descarga Alta', color: '#ef4444' },
  { kind: 'liquid', label: 'Líquido', color: '#eab308' },
  { kind: 'cold', label: 'Frío / Glicol', color: '#06b6d4' }
];

const SYSTEM_TYPES: CoolingSystemType[] = [
  'NH₃ / CO₂ Cascada',
  'NH₃ Bombeado',
  'CO₂ Transcrítico',
  'Glicol / Salmuera'
];

const WORLD_MIN_X = -14;
const WORLD_MAX_X = 14;
const WORLD_MIN_Z = -10;
const WORLD_MAX_Z = 10;
const SVG_W = 1120;
const SVG_H = 800;

function worldToSvg(x: number, z: number): [number, number] {
  const sx = ((x - WORLD_MIN_X) / (WORLD_MAX_X - WORLD_MIN_X)) * SVG_W;
  const sy = ((z - WORLD_MIN_Z) / (WORLD_MAX_Z - WORLD_MIN_Z)) * SVG_H;
  return [sx, sy];
}

function svgToWorld(sx: number, sy: number): [number, number] {
  const wx = WORLD_MIN_X + (sx / SVG_W) * (WORLD_MAX_X - WORLD_MIN_X);
  const wz = WORLD_MIN_Z + (sy / SVG_H) * (WORLD_MAX_Z - WORLD_MIN_Z);
  return [Math.round(wx * 2) / 2, Math.round(wz * 2) / 2];
}

function assetBadgeColor(a: PlantAsset): string {
  if (a.type === 'compressor') return '#38bdf8';
  if (a.type === 'vessel') return '#60a5fa';
  if (a.type === 'condenser') return '#f59e0b';
  if (a.type === 'tunnel') return '#a78bfa';
  return '#22d3ee';
}

export function ConstructorWorkspace() {
  const projects = usePlantStore((s) => s.projects);
  const activeProjectId = usePlantStore((s) => s.activeProjectId);
  const createProject = usePlantStore((s) => s.createProject);
  const switchProject = usePlantStore((s) => s.switchProject);
  const deleteProject = usePlantStore((s) => s.deleteProject);

  const assets = usePlantStore((s) => s.assets);
  const customPipes = usePlantStore((s) => s.customPipes);
  const selectedId = usePlantStore((s) => s.selectedId);
  const selectAsset = usePlantStore((s) => s.selectAsset);
  const addAsset = usePlantStore((s) => s.addAsset);
  const updateAssetLayout = usePlantStore((s) => s.updateAssetLayout);
  const removeAsset = usePlantStore((s) => s.removeAsset);
  const addCustomPipe = usePlantStore((s) => s.addCustomPipe);
  const removeCustomPipe = usePlantStore((s) => s.removeCustomPipe);
  const importPlantJson = usePlantStore((s) => s.importPlantJson);
  const resetPlantToDefault = usePlantStore((s) => s.resetPlantToDefault);
  const setEngineeringGuideKey = usePlantStore((s) => s.setEngineeringGuideKey);
  const setViewMode = usePlantStore((s) => s.setViewMode);

  const [tool, setTool] = useState<'move' | 'pipe'>('move');
  const [pipeKind, setPipeKind] = useState<PipeKind>('suction');
  const [pipeSourceId, setPipeSourceId] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [show3DPreview, setShow3DPreview] = useState(true);
  const [preview3DMode, setPreview3DMode] = useState<'plant' | 'asset'>('plant');
  const [newProjOpen, setNewProjOpen] = useState(false);

  const [projName, setProjName] = useState('');
  const [projClient, setProjClient] = useState('');
  const [projLocation, setProjLocation] = useState('');
  const [projSystem, setProjSystem] = useState<CoolingSystemType>('NH₃ / CO₂ Cascada');
  const [projEmpty, setProjEmpty] = useState(true);

  const svgRef = useRef<SVGSVGElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const draggingRef = useRef<{ id: string; offsetX: number; offsetZ: number } | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedId) ?? assets[0] ?? null,
    [assets, selectedId]
  );

  const clientToSvg = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [SVG_W / 2, SVG_H / 2];
    const rect = svg.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * SVG_W;
    const sy = ((clientY - rect.top) / rect.height) * SVG_H;
    return [sx, sy];
  };

  const handleAssetPointerDown = (e: React.PointerEvent, a: PlantAsset) => {
    e.stopPropagation();
    if (tool === 'pipe') {
      if (!pipeSourceId) {
        setPipeSourceId(a.id);
        selectAsset(a.id, false, false);
        setStatusMsg(`Origen: ${a.id} — ahora haz clic en el equipo destino`);
      } else if (pipeSourceId === a.id) {
        setPipeSourceId(null);
        setStatusMsg(null);
      } else {
        addCustomPipe(pipeSourceId, a.id, pipeKind);
        setStatusMsg(`Tubería ${pipeKind} conectada: ${pipeSourceId} → ${a.id}`);
        setPipeSourceId(null);
      }
      return;
    }

    selectAsset(a.id, false, false);
    const [sx, sy] = clientToSvg(e.clientX, e.clientY);
    const [wx, wz] = svgToWorld(sx, sy);
    draggingRef.current = {
      id: a.id,
      offsetX: a.pos[0] - wx,
      offsetZ: a.pos[2] - wz
    };
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
  };

  const handleSvgPointerMove = (e: React.PointerEvent) => {
    if (!draggingRef.current) return;
    const { id, offsetX, offsetZ } = draggingRef.current;
    const [sx, sy] = clientToSvg(e.clientX, e.clientY);
    const [wx, wz] = svgToWorld(sx, sy);
    const nx = Math.max(WORLD_MIN_X + 1.5, Math.min(WORLD_MAX_X - 1.5, Math.round((wx + offsetX) * 2) / 2));
    const nz = Math.max(WORLD_MIN_Z + 1.5, Math.min(WORLD_MAX_Z - 1.5, Math.round((wz + offsetZ) * 2) / 2));
    const cur = assets.find((a) => a.id === id);
    if (cur && (cur.pos[0] !== nx || cur.pos[2] !== nz)) {
      updateAssetLayout(id, { pos: [nx, cur.pos[1], nz] });
    }
  };

  const handleSvgPointerUp = () => {
    draggingRef.current = null;
  };

  const handleDropFromCatalog = (e: React.DragEvent) => {
    e.preventDefault();
    const kind = e.dataTransfer.getData('application/scada-asset-kind') as AssetType;
    if (!kind) return;
    const [sx, sy] = clientToSvg(e.clientX, e.clientY);
    const [wx, wz] = svgToWorld(sx, sy);
    setTool('move');
    setPipeSourceId(null);
    const id = addAsset(kind, [wx, 0, wz]);
    setStatusMsg(`Añadido ${id} en (${wx}m, ${wz}m)`);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify({ project: activeProject, assets, customPipes }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setStatusMsg('Instalación exportada a JSON');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importPlantJson(String(reader.result ?? ''));
      setStatusMsg(res.ok ? 'Instalación importada correctamente' : `Error: ${res.error}`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    createProject({
      name: projName || 'Nueva Planta Industrial',
      client: projClient || 'Cliente Industrial',
      location: projLocation || 'Sin ubicación',
      systemType: projSystem,
      empty: projEmpty
    });
    setProjName('');
    setProjClient('');
    setProjLocation('');
    setNewProjOpen(false);
    setTool('move');
    setPipeSourceId(null);
    setStatusMsg(
      projEmpty
        ? 'Nueva instalación vacía creada — añade o arrastra equipos desde el catálogo'
        : 'Nueva instalación creada con plantilla base'
    );
  };

  const pxPerMeterX = SVG_W / (WORLD_MAX_X - WORLD_MIN_X);
  const pxPerMeterZ = SVG_H / (WORLD_MAX_Z - WORLD_MIN_Z);

  return (
    <div className="flex w-full h-full bg-[#090e17] text-slate-100 overflow-hidden">
      {/* Left Engineering Catalog */}
      <aside className="w-64 shrink-0 border-r border-slate-800 bg-[#0c121d] flex flex-col overflow-hidden">
        <div className="px-3 py-2.5 border-b border-slate-800">
          <div className="text-xs font-semibold tracking-wide text-sky-300 uppercase">
            Catálogo Constructor
          </div>
          <div className="text-[11px] text-slate-400">
            Clic en + Añadir o arrastra al plano
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
          {CATALOG.map((item) => (
            <div
              key={item.kind}
              draggable
              onDragStart={(e) => {
                e.dataTransfer.setData('application/scada-asset-kind', item.kind);
              }}
              className="group rounded-xl border border-slate-800 bg-slate-900/70 p-2.5 hover:border-sky-500/50 transition cursor-grab active:cursor-grabbing"
            >
              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-xs font-semibold text-slate-100 truncate">
                      {item.title}
                    </span>
                  </div>
                  <div className="text-[10.5px] text-slate-400 mt-0.5 truncate">{item.subtitle}</div>
                </div>
                <button
                  type="button"
                  draggable={false}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setEngineeringGuideKey(item.guideKey);
                  }}
                  className="p-1 rounded-md text-slate-400 hover:text-sky-300 hover:bg-sky-500/10 shrink-0"
                  title="Ver ficha técnica y modelo 3D (ⓘ)"
                >
                  <Info className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                  {item.badge} · {item.dims}
                </span>
                <button
                  type="button"
                  draggable={false}
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => {
                    e.stopPropagation();
                    setTool('move');
                    setPipeSourceId(null);
                    const id = addAsset(item.kind);
                    setStatusMsg(`Añadido ${id} al plano y a la vista 3D`);
                  }}
                  className="flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/40 text-[11px] font-medium"
                >
                  <Plus className="w-3 h-3" />
                  Añadir
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="p-2.5 border-t border-slate-800 text-[11px] text-slate-400 space-y-1">
          <div className="flex justify-between">
            <span>Equipos en planta:</span>
            <strong className="text-slate-200 font-mono">{assets.length}</strong>
          </div>
          <div className="flex justify-between">
            <span>Tuberías conectadas:</span>
            <strong className="text-slate-200 font-mono">{customPipes.length}</strong>
          </div>
        </div>
      </aside>

      {/* Center Project Bar + Canvas + Live 3D Split */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Project / Installation Selector Bar */}
        <div className="shrink-0 px-3 py-1.5 border-b border-slate-800 bg-[#0d1422] flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <div className="flex items-center gap-1.5 text-xs text-slate-300">
              <Building2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <select
                value={activeProjectId}
                onChange={(e) => {
                  switchProject(e.target.value);
                  setTool('move');
                  setPipeSourceId(null);
                }}
                className="rounded-lg bg-slate-900 border border-slate-700 px-2 py-1 text-xs font-semibold text-white max-w-[230px]"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.assets.length} eq.)
                  </option>
                ))}
              </select>
            </div>

            <span className="hidden md:inline-flex items-center gap-1 text-[11px] text-slate-400">
              <MapPin className="w-3 h-3 text-slate-500" />
              {activeProject.client} · {activeProject.location} ·{' '}
              <strong className="text-sky-300 font-medium">{activeProject.systemType}</strong>
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setNewProjOpen(true)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/50 text-emerald-200 text-xs font-semibold"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              Nueva Instalación
            </button>
            {projects.length > 1 && !activeProject.isDemo && (
              <button
                type="button"
                onClick={() => deleteProject(activeProject.id)}
                className="p-1.5 rounded-lg border border-red-500/40 text-red-300 hover:bg-red-950/50"
                title="Eliminar esta instalación"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Guided 4-Step Flow Indicator */}
        <div className="shrink-0 px-3 py-1.5 border-b border-slate-800/80 bg-[#090f1a] flex flex-wrap items-center gap-2 text-[11px]">
          <button
            type="button"
            onClick={() => setNewProjOpen(true)}
            className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-800/90 text-slate-200 hover:text-white border border-slate-700"
          >
            <span className="w-4 h-4 rounded-full bg-sky-500/25 text-sky-300 font-bold flex items-center justify-center text-[10px]">
              1
            </span>
            Instalación
          </button>
          <span className="text-slate-600">→</span>
          <button
            type="button"
            onClick={() => {
              setTool('move');
              setPipeSourceId(null);
            }}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border ${
              tool === 'move'
                ? 'bg-sky-500/15 border-sky-400/50 text-sky-200 font-semibold'
                : 'bg-slate-800/70 border-slate-700 text-slate-300'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-sky-500/25 text-sky-300 font-bold flex items-center justify-center text-[10px]">
              2
            </span>
            Colocar equipos ({assets.length})
          </button>
          <span className="text-slate-600">→</span>
          <button
            type="button"
            onClick={() => {
              setTool('pipe');
              setPipeSourceId(null);
            }}
            className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full border ${
              tool === 'pipe'
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200 font-semibold'
                : 'bg-slate-800/70 border-slate-700 text-slate-300'
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-amber-500/25 text-amber-300 font-bold flex items-center justify-center text-[10px]">
              3
            </span>
            Conectar tuberías ({customPipes.length})
          </button>
          <span className="text-slate-600">→</span>
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/40 text-emerald-200 font-semibold"
          >
            <span className="w-4 h-4 rounded-full bg-emerald-500/30 text-emerald-200 font-bold flex items-center justify-center text-[10px]">
              4
            </span>
            Abrir SCADA 3D
          </button>
        </div>

        {/* Main Toolbar (never breaks or clips!) */}
        <div className="shrink-0 px-3 py-1.5 border-b border-slate-800 bg-[#0b101a] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setTool('move');
                setPipeSourceId(null);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                tool === 'move'
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              <Move className="w-3.5 h-3.5" />
              Mover / Editar
            </button>

            <button
              type="button"
              onClick={() => {
                const next = tool === 'pipe' ? 'move' : 'pipe';
                setTool(next);
                setPipeSourceId(null);
                setStatusMsg(
                  next === 'pipe'
                    ? 'Modo tubería: haz clic en equipo origen y luego en destino'
                    : null
                );
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium border ${
                tool === 'pipe'
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'border-slate-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" />
              Conectar Tubería
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setShow3DPreview((v) => !v)}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-medium ${
                show3DPreview
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              {show3DPreview ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              Vista 3D en vivo
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-700 text-[11px] text-slate-300 hover:text-white"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-700 text-[11px] text-slate-300 hover:text-white"
            >
              <Upload className="w-3.5 h-3.5" />
              Importar
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json"
              onChange={handleImportJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => {
                resetPlantToDefault();
                setStatusMsg(
                  activeProject.isDemo
                    ? 'Planta demo restaurada'
                    : 'Instalación vaciada'
                );
              }}
              className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-700 text-[11px] text-slate-300 hover:text-amber-300"
              title={activeProject.isDemo ? 'Restaurar planta demo' : 'Vaciar instalación'}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {activeProject.isDemo ? 'Reset' : 'Vaciar'}
            </button>
          </div>
        </div>

        {/* Dedicated Pipe Circuit Sub-bar (never shifts main toolbar!) */}
        {tool === 'pipe' && (
          <div className="shrink-0 px-3 py-1.5 border-b border-amber-500/30 bg-amber-950/25 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-semibold text-amber-200 mr-1">Circuito:</span>
              {PIPE_KINDS.map((pk) => (
                <button
                  key={pk.kind}
                  type="button"
                  onClick={() => setPipeKind(pk.kind)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                    pipeKind === pk.kind
                      ? 'bg-slate-900 text-white border-amber-400/60'
                      : 'border-slate-700/70 text-slate-300 hover:text-white'
                  }`}
                >
                  <span
                    className="inline-block w-2 h-2 rounded-full mr-1"
                    style={{ backgroundColor: pk.color }}
                  />
                  {pk.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-amber-200/90">
              {pipeSourceId
                ? `Origen: ${pipeSourceId} → Haz clic en el equipo destino`
                : '1) Clic en origen · 2) Clic en destino'}
            </span>
          </div>
        )}

        {/* Status Banner */}
        {statusMsg && (
          <div className="shrink-0 px-3 py-1 bg-sky-950/50 border-b border-sky-800/60 text-[11px] text-sky-200 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button
              type="button"
              onClick={() => setStatusMsg(null)}
              className="text-sky-400 hover:text-white text-[10px]"
            >
              Cerrar
            </button>
          </div>
        )}

        {/* Split Area: 2D Snapped Grid + Live 3D Preview */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {/* 2D Snapped Grid */}
          <div
            className="relative flex-1 min-w-0 min-h-0 overflow-hidden bg-[#070b12]"
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDropFromCatalog}
          >
            {assets.length === 0 && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-6">
                <div className="rounded-2xl border border-dashed border-sky-500/40 bg-slate-950/85 px-6 py-5 text-center max-w-md backdrop-blur-sm">
                  <Box className="w-8 h-8 text-sky-400 mx-auto mb-2" />
                  <div className="text-sm font-semibold text-white">
                    Instalación vacía: {activeProject.name}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Arrastra equipos desde el catálogo de la izquierda o pulsa{' '}
                    <strong className="text-sky-300">+ Añadir</strong> para construir tu planta en 2D y 3D al instante.
                  </div>
                </div>
              </div>
            )}

            <svg
              ref={svgRef}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-full select-none"
              onPointerMove={handleSvgPointerMove}
              onPointerUp={handleSvgPointerUp}
            >
              <defs>
                <pattern id="ctorGridMinor" width={pxPerMeterX} height={pxPerMeterZ} patternUnits="userSpaceOnUse">
                  <path
                    d={`M ${pxPerMeterX} 0 L 0 0 0 ${pxPerMeterZ}`}
                    fill="none"
                    stroke="#131c2e"
                    strokeWidth="1"
                  />
                </pattern>
                <pattern id="ctorGridMajor" width={pxPerMeterX * 2} height={pxPerMeterZ * 2} patternUnits="userSpaceOnUse">
                  <rect width={pxPerMeterX * 2} height={pxPerMeterZ * 2} fill="url(#ctorGridMinor)" />
                  <path
                    d={`M ${pxPerMeterX * 2} 0 L 0 0 0 ${pxPerMeterZ * 2}`}
                    fill="none"
                    stroke="#1e293b"
                    strokeWidth="1.2"
                  />
                </pattern>
              </defs>

              <rect width={SVG_W} height={SVG_H} fill="url(#ctorGridMajor)" />

              {/* Zone Guides */}
              <rect
                x={40}
                y={24}
                width={1040}
                height={190}
                rx={10}
                fill="#f59e0b"
                fillOpacity={0.04}
                stroke="#f59e0b"
                strokeOpacity={0.22}
                strokeDasharray="6 4"
              />
              <text x={56} y={46} fill="#fbbf24" fontSize="12" fontWeight="600" opacity={0.75}>
                CUBIERTA CONDENSADORES (Z &lt; -4 m)
              </text>

              <rect
                x={40}
                y={230}
                width={520}
                height={320}
                rx={10}
                fill="#38bdf8"
                fillOpacity={0.04}
                stroke="#38bdf8"
                strokeOpacity={0.22}
                strokeDasharray="6 4"
              />
              <text x={56} y={252} fill="#38bdf8" fontSize="12" fontWeight="600" opacity={0.75}>
                SALA DE MÁQUINAS
              </text>

              <rect
                x={580}
                y={230}
                width={500}
                height={540}
                rx={10}
                fill="#22d3ee"
                fillOpacity={0.04}
                stroke="#22d3ee"
                strokeOpacity={0.22}
                strokeDasharray="6 4"
              />
              <text x={596} y={252} fill="#22d3ee" fontSize="12" fontWeight="600" opacity={0.75}>
                ZONA CÁMARAS Y TÚNEL
              </text>

              {/* Custom Constructor Pipes */}
              {customPipes.map((cp) => {
                const from = assets.find((a) => a.id === cp.fromId);
                const to = assets.find((a) => a.id === cp.toId);
                if (!from || !to) return null;
                const [x1, y1] = worldToSvg(from.pos[0], from.pos[2]);
                const [x2, y2] = worldToSvg(to.pos[0], to.pos[2]);
                const mx = (x1 + x2) / 2;
                const color = PIPE_KINDS.find((k) => k.kind === cp.kind)?.color ?? '#38bdf8';
                return (
                  <g key={cp.id} className="cursor-pointer" onClick={() => removeCustomPipe(cp.id)}>
                    <path
                      d={`M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`}
                      fill="none"
                      stroke={color}
                      strokeWidth={4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={0.85}
                    />
                    <circle cx={mx} cy={(y1 + y2) / 2} r={8} fill="#0f172a" stroke={color} strokeWidth={2} />
                    <text
                      x={mx}
                      y={(y1 + y2) / 2 + 3.5}
                      textAnchor="middle"
                      fill="#f8fafc"
                      fontSize="10"
                      fontWeight="700"
                    >
                      ×
                    </text>
                  </g>
                );
              })}

              {/* Plant Assets */}
              {assets.map((a) => {
                const [cx, cy] = worldToSvg(a.pos[0], a.pos[2]);
                const rw = Math.max(46, a.size[0] * pxPerMeterX);
                const rh = Math.max(36, a.size[2] * pxPerMeterZ);
                const isSel = a.id === selectedId;
                const isPipeSrc = a.id === pipeSourceId;
                const color = assetBadgeColor(a);

                return (
                  <g
                    key={a.id}
                    transform={`translate(${cx - rw / 2}, ${cy - rh / 2})`}
                    onPointerDown={(e) => handleAssetPointerDown(e, a)}
                    className={tool === 'pipe' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}
                  >
                    <rect
                      width={rw}
                      height={rh}
                      rx={8}
                      fill="#0f172a"
                      fillOpacity={0.92}
                      stroke={isPipeSrc ? '#fbbf24' : isSel ? '#38bdf8' : color}
                      strokeWidth={isSel || isPipeSrc ? 2.8 : 1.5}
                    />
                    <rect width={rw} height={5} rx={2} fill={color} opacity={0.9} />
                    <text x={8} y={21} fill="#f8fafc" fontSize="12" fontWeight="700">
                      {a.id}
                    </text>
                    <text x={8} y={34} fill="#94a3b8" fontSize="9.5">
                      {a.pos[0].toFixed(1)}m, {a.pos[2].toFixed(1)}m
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Live 3D Preview Pane */}
          {show3DPreview && (
            <div className="hidden lg:flex w-[42%] max-w-[480px] shrink-0 border-l border-slate-800 bg-[#080d16] flex-col min-h-0">
              <div className="px-3 py-1.5 border-b border-slate-800 flex items-center justify-between gap-2 text-[11px]">
                <span className="font-semibold text-sky-300">Vista 3D en vivo</span>
                <div className="flex items-center gap-1 bg-slate-900 p-0.5 rounded-lg border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setPreview3DMode('plant')}
                    className={`px-2 py-0.5 rounded text-[10.5px] ${
                      preview3DMode === 'plant'
                        ? 'bg-sky-500/25 text-sky-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Planta 3D
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreview3DMode('asset')}
                    className={`px-2 py-0.5 rounded text-[10.5px] ${
                      preview3DMode === 'asset'
                        ? 'bg-sky-500/25 text-sky-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Equipo 3D
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-0 p-2">
                {preview3DMode === 'plant' ? (
                  <div className="w-full h-full rounded-xl overflow-hidden border border-slate-800">
                    <PlantScene3D hideHud />
                  </div>
                ) : selectedAsset ? (
                  <AssetPreview3D kind={selectedAsset.type} heightClass="h-full" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">
                    Selecciona o añade un equipo para verlo en 3D
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Bottom Selected Asset Layout Bar */}
        {selectedAsset && (
          <div className="shrink-0 px-3 py-2 border-t border-slate-800 bg-[#0c121d] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono font-bold text-sky-300">{selectedAsset.id}</span>
              <input
                type="text"
                value={selectedAsset.name}
                onChange={(e) => updateAssetLayout(selectedAsset.id, { name: e.target.value })}
                className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100 text-xs w-44"
              />
              <label className="flex items-center gap-1 text-slate-400">
                X:
                <input
                  type="number"
                  step={0.5}
                  value={selectedAsset.pos[0]}
                  onChange={(e) =>
                    updateAssetLayout(selectedAsset.id, {
                      pos: [Number(e.target.value), selectedAsset.pos[1], selectedAsset.pos[2]]
                    })
                  }
                  className="w-16 px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100 font-mono text-xs"
                />
              </label>
              <label className="flex items-center gap-1 text-slate-400">
                Z:
                <input
                  type="number"
                  step={0.5}
                  value={selectedAsset.pos[2]}
                  onChange={(e) =>
                    updateAssetLayout(selectedAsset.id, {
                      pos: [selectedAsset.pos[0], selectedAsset.pos[1], Number(e.target.value)]
                    })
                  }
                  className="w-16 px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100 font-mono text-xs"
                />
              </label>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setEngineeringGuideKey(getGuideForAsset(selectedAsset.id, selectedAsset.type).key)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-700 text-slate-300 hover:text-sky-300"
              >
                <Info className="w-3.5 h-3.5" />
                Ficha ⓘ
              </button>
              <button
                type="button"
                onClick={() => removeAsset(selectedAsset.id)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-red-500/40 bg-red-950/40 text-red-300 hover:bg-red-900/50"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Eliminar
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal: Nueva Instalación */}
      {newProjOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setNewProjOpen(false)}
        >
          <form
            onSubmit={handleCreateProject}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-sky-500/30 bg-[#0d1422] p-5 shadow-2xl space-y-3.5"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-emerald-400" />
                Nueva Instalación Frigorífica
              </h3>
              <button
                type="button"
                onClick={() => setNewProjOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2.5 text-xs">
              <label className="block">
                <span className="text-slate-300 font-medium">Nombre de la instalación</span>
                <input
                  type="text"
                  required
                  placeholder="Ej. Plataforma Logística Sur"
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                  className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="block">
                  <span className="text-slate-300 font-medium">Cliente</span>
                  <input
                    type="text"
                    placeholder="Ej. FríoLevante S.A."
                    value={projClient}
                    onChange={(e) => setProjClient(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                  />
                </label>
                <label className="block">
                  <span className="text-slate-300 font-medium">Ubicación</span>
                  <input
                    type="text"
                    placeholder="Ej. Murcia, ES"
                    value={projLocation}
                    onChange={(e) => setProjLocation(e.target.value)}
                    className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                  />
                </label>
              </div>

              <label className="block">
                <span className="text-slate-300 font-medium">Sistema frigorífico</span>
                <select
                  value={projSystem}
                  onChange={(e) => setProjSystem(e.target.value as CoolingSystemType)}
                  className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
                >
                  {SYSTEM_TYPES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-2 pt-1 text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={projEmpty}
                  onChange={(e) => setProjEmpty(e.target.checked)}
                  className="rounded border-slate-600"
                />
                <span>Empezar con nave vacía (sin equipos ni tuberías demo)</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setNewProjOpen(false)}
                className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold"
              >
                Crear Instalación
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
