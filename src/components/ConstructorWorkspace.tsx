import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  GitBranch,
  Info,
  Maximize2,
  MoreHorizontal,
  Move,
  Plus,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
  ZoomIn,
  ZoomOut
} from 'lucide-react';
import { PIPES_3D } from '../data/defaultPlant';
import { getGuideForAsset } from '../data/engineeringKnowledge';
import { PlantScene3D } from '../scene/PlantScene3D';
import { usePlantStore } from '../store/usePlantStore';
import type { AssetType, PipeKind, PlantAsset } from '../types/scada';
import { getEffectiveFootprint, validatePlantLayout } from '../utils/plantValidator';

interface CatalogItem {
  id: string;
  kind: AssetType;
  preset?: string;
  group: 'machines' | 'condensers' | 'chambers';
  title: string;
  subtitle: string;
  dims: string;
  badge: string;
  color: string;
  guideKey: string;
}

const CATALOG: CatalogItem[] = [
  {
    id: 'comp-nh3',
    kind: 'compressor',
    group: 'machines',
    title: 'Compresor Tornillo NH₃',
    subtitle: 'Mycom N200VLD · VFD',
    dims: '3.4 × 1.8 m',
    badge: 'GLB CAD',
    color: '#38bdf8',
    guideKey: 'compressor_nh3'
  },
  {
    id: 'glycol-skid',
    kind: 'compressor',
    preset: 'glycol_skid',
    group: 'machines',
    title: 'Central / Skid Glicol',
    subtitle: 'Doble bomba + inercia -6 °C',
    dims: '3.0 × 1.6 m',
    badge: 'GLICOL',
    color: '#06b6d4',
    guideKey: 'compressor_nh3'
  },
  {
    id: 'vessel-sep',
    kind: 'vessel',
    group: 'machines',
    title: 'Separador / Botella ASME',
    subtitle: 'ASME VIII Div.1 · Bombas NH₃',
    dims: '2.2 × 3.8 m',
    badge: 'ASME 3D',
    color: '#60a5fa',
    guideKey: 'vessel_sep'
  },
  {
    id: 'plate-hx',
    kind: 'vessel',
    preset: 'plate_hx',
    group: 'machines',
    title: 'Intercambiador Placas',
    subtitle: 'Cascada NH₃ / CO₂ · 4 bridas',
    dims: '1.8 × 2.2 m',
    badge: 'CASCADA',
    color: '#818cf8',
    guideKey: 'studio_plate_hx'
  },
  {
    id: 'cond-evap',
    kind: 'condenser',
    group: 'condensers',
    title: 'Condensador Evaporativo',
    subtitle: 'BAC VXC · Toberas Venturi',
    dims: '3.8 × 2.5 m',
    badge: 'NH₃',
    color: '#f59e0b',
    guideKey: 'condenser_evap'
  },
  {
    id: 'gas-cooler',
    kind: 'condenser',
    preset: 'gas_cooler_co2',
    group: 'condensers',
    title: 'Gas Cooler CO₂',
    subtitle: 'V-Bank seco 120 bar · EC',
    dims: '3.8 × 2.5 m',
    badge: 'CO₂',
    color: '#fb923c',
    guideKey: 'studio_gas_cooler'
  },
  {
    id: 'cam-freeze',
    kind: 'chamber',
    group: 'chambers',
    title: 'Cámara Congelado (-22 °C)',
    subtitle: 'Panel PIR 180 mm · Evap CAD',
    dims: '4.8 × 4.4 m',
    badge: 'GLB CAD',
    color: '#22d3ee',
    guideKey: 'chamber_cold'
  },
  {
    id: 'cam-chill',
    kind: 'chamber',
    preset: 'chiller_room',
    group: 'chambers',
    title: 'Cámara Conservación (+2 °C)',
    subtitle: 'Producto fresco · PIR 100 mm',
    dims: '4.8 × 4.4 m',
    badge: 'MT +2°C',
    color: '#34d399',
    guideKey: 'chamber_cold'
  },
  {
    id: 'tunnel-blast',
    kind: 'tunnel',
    group: 'chambers',
    title: 'Túnel Congelación (-38 °C)',
    subtitle: 'Blast Freezer · 3x Evap CAD',
    dims: '10.4 × 3.4 m',
    badge: 'GLB CAD',
    color: '#a78bfa',
    guideKey: 'tunnel_blast'
  },
  {
    id: 'loading-dock',
    kind: 'chamber',
    preset: 'loading_dock',
    group: 'chambers',
    title: 'Muelle / Antecámara (+4 °C)',
    subtitle: 'Zona expedición isoterma',
    dims: '6.0 × 3.6 m',
    badge: 'MUELLE',
    color: '#2dd4bf',
    guideKey: 'chamber_cold'
  }
];

const PIPE_KINDS: { kind: PipeKind; label: string; color: string }[] = [
  { kind: 'suction', label: 'Aspiración', color: '#3b82f6' },
  { kind: 'hot', label: 'Descarga', color: '#ef4444' },
  { kind: 'liquid', label: 'Líquido', color: '#eab308' },
  { kind: 'cold', label: 'Frío / Glicol', color: '#06b6d4' }
];

const REFRIGERANT_OPTIONS = [
  'NH₃ (R-717)',
  'CO₂ (R-744)',
  'NH₃ / CO₂ Cascada',
  'Propilenglicol 35%',
  'NH₃ Bombeado',
  'R-449A'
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
  if (a.catalogPreset === 'glycol_skid') return '#06b6d4';
  if (a.catalogPreset === 'plate_hx') return '#818cf8';
  if (a.catalogPreset === 'gas_cooler_co2') return '#fb923c';
  if (a.catalogPreset === 'chiller_room') return '#34d399';
  if (a.catalogPreset === 'loading_dock') return '#2dd4bf';
  if (a.type === 'compressor') return '#38bdf8';
  if (a.type === 'vessel') return '#60a5fa';
  if (a.type === 'condenser') return '#f59e0b';
  if (a.type === 'tunnel') return '#a78bfa';
  return '#22d3ee';
}

function pipeKindColor(kind: PipeKind): string {
  return PIPE_KINDS.find((k) => k.kind === kind)?.color ?? '#38bdf8';
}

export function ConstructorWorkspace() {
  const projects = usePlantStore((s) => s.projects);
  const activeProjectId = usePlantStore((s) => s.activeProjectId);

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

  const [tool, setTool] = useState<'move' | 'pipe'>('move');
  const [pipeKind, setPipeKind] = useState<PipeKind>('suction');
  const [pipeSourceId, setPipeSourceId] = useState<string | null>(null);
  const [selectedPipeId, setSelectedPipeId] = useState<string | null>(null);
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'machines' | 'condensers' | 'chambers'>('all');

  const [desktopShow3D, setDesktopShow3D] = useState(true);
  const [mobileView, setMobileView] = useState<'2d' | '3d'>('2d');
  const [mobileCatalogOpen, setMobileCatalogOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [validationOpen, setValidationOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // 2D Floorplan Zoom & Pan viewBox state
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState<[number, number]>([0, 0]);

  const svgRef = useRef<SVGSVGElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const draggingRef = useRef<{ id: string; offsetX: number; offsetZ: number } | null>(null);
  const panningRef = useRef<{ startX: number; startY: number; origPan: [number, number] } | null>(null);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedId) ?? assets[0] ?? null,
    [assets, selectedId]
  );

  const validation = useMemo(
    () => validatePlantLayout(assets, customPipes, Boolean(activeProject?.isDemo)),
    [assets, customPipes, activeProject?.isDemo]
  );

  const filteredCatalog = useMemo(
    () => (catalogFilter === 'all' ? CATALOG : CATALOG.filter((c) => c.group === catalogFilter)),
    [catalogFilter]
  );

  const showToast = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

  const vbW = SVG_W / zoom;
  const vbH = SVG_H / zoom;
  const vbX = (SVG_W - vbW) / 2 + pan[0];
  const vbY = (SVG_H - vbH) / 2 + pan[1];

  const clientToSvg = (clientX: number, clientY: number): [number, number] => {
    const svg = svgRef.current;
    if (!svg) return [SVG_W / 2, SVG_H / 2];
    const rect = svg.getBoundingClientRect();
    const sx = vbX + ((clientX - rect.left) / rect.width) * vbW;
    const sy = vbY + ((clientY - rect.top) / rect.height) * vbH;
    return [sx, sy];
  };

  const handleSvgWheel = (e: React.WheelEvent<SVGSVGElement>) => {
    e.preventDefault();
    const rawDelta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
    const factor = Math.exp(-rawDelta * 0.0022);
    setZoom((z) => Math.max(0.75, Math.min(2.6, Number((z * factor).toFixed(3)))));
  };

  const handleBgPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    setSelectedPipeId(null);
    panningRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origPan: pan
    };
  };

  const handleAssetPointerDown = (e: React.PointerEvent, a: PlantAsset) => {
    e.stopPropagation();
    setSelectedPipeId(null);

    if (tool === 'pipe') {
      if (!pipeSourceId) {
        setPipeSourceId(a.id);
        selectAsset(a.id, false, false);
        showToast(`Origen: ${a.id} → toca el equipo destino`);
      } else if (pipeSourceId === a.id) {
        setPipeSourceId(null);
      } else {
        addCustomPipe(pipeSourceId, a.id, pipeKind);
        showToast(`Tubería conectada: ${pipeSourceId} → ${a.id}`);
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
    if (draggingRef.current) {
      const { id, offsetX, offsetZ } = draggingRef.current;
      const [sx, sy] = clientToSvg(e.clientX, e.clientY);
      const [wx, wz] = svgToWorld(sx, sy);
      const nx = Math.max(WORLD_MIN_X + 1.5, Math.min(WORLD_MAX_X - 1.5, Math.round((wx + offsetX) * 2) / 2));
      const nz = Math.max(WORLD_MIN_Z + 1.5, Math.min(WORLD_MAX_Z - 1.5, Math.round((wz + offsetZ) * 2) / 2));
      const cur = assets.find((a) => a.id === id);
      if (cur && (cur.pos[0] !== nx || cur.pos[2] !== nz)) {
        updateAssetLayout(id, { pos: [nx, cur.pos[1], nz] });
      }
      return;
    }
    if (panningRef.current && svgRef.current) {
      const rect = svgRef.current.getBoundingClientRect();
      const dx = ((e.clientX - panningRef.current.startX) / rect.width) * vbW;
      const dy = ((e.clientY - panningRef.current.startY) / rect.height) * vbH;
      setPan([
        Math.max(-420, Math.min(420, panningRef.current.origPan[0] - dx)),
        Math.max(-320, Math.min(320, panningRef.current.origPan[1] - dy))
      ]);
    }
  };

  const handleSvgPointerUp = () => {
    draggingRef.current = null;
    panningRef.current = null;
  };

  const handleDropFromCatalog = (e: React.DragEvent) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('application/scada-asset');
    if (!raw) return;
    try {
      const { kind, preset } = JSON.parse(raw) as { kind: AssetType; preset?: string };
      const [sx, sy] = clientToSvg(e.clientX, e.clientY);
      const [wx, wz] = svgToWorld(sx, sy);
      setTool('move');
      setPipeSourceId(null);
      const id = addAsset(kind, [wx, 0, wz], preset);
      showToast(`Añadido ${id} (${wx} m, ${wz} m)`);
    } catch {
      // ignore malformed drop
    }
  };

  const handleAddFromCatalog = (item: CatalogItem) => {
    setTool('move');
    setPipeSourceId(null);
    setMobileCatalogOpen(false);
    setMobileView('2d');
    const id = addAsset(item.kind, undefined, item.preset);
    showToast(`Añadido ${id} al plano y a la escena 3D`);
  };

  const handleRotateSelected = () => {
    if (!selectedAsset) return;
    const nextRot = ((selectedAsset.rotationY ?? 0) + Math.PI / 2) % (Math.PI * 2);
    updateAssetLayout(selectedAsset.id, { rotationY: nextRot });
    const deg = Math.round((nextRot * 180) / Math.PI) % 360;
    showToast(`${selectedAsset.id} rotado a ${deg}°`);
  };

  const handleDuplicateSelected = () => {
    if (!selectedAsset) return;
    const nx = Math.min(WORLD_MAX_X - 2, selectedAsset.pos[0] + 2);
    const nz = Math.min(WORLD_MAX_Z - 2, selectedAsset.pos[2] + 1.5);
    const id = addAsset(selectedAsset.type, [nx, 0, nz], selectedAsset.catalogPreset);
    showToast(`Duplicado como ${id}`);
  };

  const handleExportJson = () => {
    setMoreMenuOpen(false);
    const payload = JSON.stringify({ project: activeProject, assets, customPipes }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Instalación exportada a JSON');
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMoreMenuOpen(false);
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importPlantJson(String(reader.result ?? ''));
      showToast(res.ok ? 'Instalación importada' : `Error: ${res.error}`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const pxPerMeterX = SVG_W / (WORLD_MAX_X - WORLD_MIN_X);
  const pxPerMeterZ = SVG_H / (WORLD_MAX_Z - WORLD_MIN_Z);

  const catalogContent = (
    <div className="flex flex-col h-full min-h-0">
      {/* Category Filter Pills */}
      <div className="px-2.5 pt-2 pb-1.5 flex flex-wrap items-center gap-1 shrink-0">
        {(
          [
            ['all', 'Todos'],
            ['machines', 'Máquinas'],
            ['condensers', 'Condens.'],
            ['chambers', 'Cámaras']
          ] as const
        ).map(([id, lbl]) => (
          <button
            key={id}
            type="button"
            onClick={() => setCatalogFilter(id)}
            className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium whitespace-nowrap border transition focus:outline-none focus-visible:ring-1 focus-visible:ring-indigo-400/70 ${
              catalogFilter === id
                ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:text-slate-200'
            }`}
          >
            {lbl}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
        {filteredCatalog.map((item) => (
          <div
            key={item.id}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(
                'application/scada-asset',
                JSON.stringify({ kind: item.kind, preset: item.preset })
              );
            }}
            className="rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 hover:border-sky-500/50 transition cursor-grab active:cursor-grabbing"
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
                  handleAddFromCatalog(item);
                }}
                className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 text-sky-200 border border-sky-400/40 text-[11px] font-semibold"
              >
                <Plus className="w-3 h-3" />
                Añadir
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const selectedDeg = Math.round(((selectedAsset?.rotationY ?? 0) * 180) / Math.PI) % 360;
  const issueCount = validation.issues.length;
  const hasErrors = validation.issues.some((i) => i.severity === 'error');

  return (
    <div className="flex w-full h-full bg-[#090e17] text-slate-100 overflow-hidden">
      {/* Desktop Left Catalog */}
      <aside className="hidden lg:flex w-64 shrink-0 border-r border-slate-800 bg-[#0c121d] flex-col overflow-hidden">
        <div className="px-3 py-2.5 border-b border-slate-800">
          <div className="text-xs font-semibold tracking-wide text-sky-300 uppercase">
            Catálogo Frío Industrial
          </div>
          <div className="text-[11px] text-slate-400">
            10 bloques · Arrastra o pulsa + Añadir
          </div>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">{catalogContent}</div>

        <div className="px-3 py-2 border-t border-slate-800 text-[11px] text-slate-400 flex items-center justify-between">
          <span>
            <strong className="text-slate-200 font-mono">{assets.length}</strong> equipos
          </span>
          <span>
            <strong className="text-slate-200 font-mono">{customPipes.length}</strong> tuberías
          </span>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0 min-h-0">
        {/* Single Clean Top Toolbar */}
        <div className="shrink-0 h-11 px-2.5 sm:px-3 border-b border-slate-800 bg-[#0b101a] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            {/* Mobile Add Equipment Button */}
            <button
              type="button"
              onClick={() => setMobileCatalogOpen(true)}
              className="lg:hidden flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              Equipo
            </button>

            {/* Tool Segmented Switch: Mover | Tuberías */}
            <div className="flex items-center bg-slate-900 p-0.5 rounded-lg border border-slate-700/70">
              <button
                type="button"
                onClick={() => {
                  setTool('move');
                  setPipeSourceId(null);
                  setMobileView('2d');
                }}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  tool === 'move'
                    ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <Move className="w-3.5 h-3.5" />
                <span>Mover</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setTool('pipe');
                  setPipeSourceId(null);
                  setMobileView('2d');
                }}
                className={`flex items-center gap-1 px-2 sm:px-2.5 py-1 rounded-md text-xs font-medium transition ${
                  tool === 'pipe'
                    ? 'bg-amber-500/25 text-amber-200 border border-amber-400/40'
                    : 'text-slate-400 hover:text-slate-200 border border-transparent'
                }`}
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>Tuberías</span>
              </button>
            </div>

            {/* Smart Engineering Validation Pill */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setValidationOpen((v) => !v)}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition ${
                  issueCount === 0
                    ? 'bg-emerald-950/40 border-emerald-500/35 text-emerald-300'
                    : hasErrors
                      ? 'bg-red-950/60 border-red-500/50 text-red-200'
                      : 'bg-amber-950/50 border-amber-500/50 text-amber-200'
                }`}
                title="Validación técnica de diseño y circuitos"
              >
                {issueCount === 0 ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Válido</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="w-3.5 h-3.5" />
                    <span>{issueCount}</span>
                  </>
                )}
              </button>

              {validationOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setValidationOpen(false)}
                  />
                  <div className="absolute left-0 mt-1.5 w-72 sm:w-80 rounded-xl border border-slate-700 bg-[#0e1624] shadow-2xl p-3 z-40 text-xs space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                      <span className="font-bold text-white">Validación Técnica</span>
                      <button
                        type="button"
                        onClick={() => setValidationOpen(false)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    {issueCount === 0 ? (
                      <div className="text-emerald-300 text-[11px] py-1">
                        Sin solapamientos ni anomalías termodinámicas detectadas.
                      </div>
                    ) : (
                      <div className="max-h-60 overflow-y-auto space-y-1.5">
                        {validation.issues.map((iss) => (
                          <button
                            key={iss.id}
                            type="button"
                            onClick={() => {
                              if (iss.assetIds[0]) selectAsset(iss.assetIds[0], false, false);
                              setValidationOpen(false);
                            }}
                            className={`w-full text-left rounded-lg border p-2 transition ${
                              iss.severity === 'error'
                                ? 'border-red-500/40 bg-red-950/30 hover:bg-red-950/50'
                                : 'border-amber-500/40 bg-amber-950/25 hover:bg-amber-950/40'
                            }`}
                          >
                            <div
                              className={`font-semibold text-[11.5px] ${
                                iss.severity === 'error' ? 'text-red-200' : 'text-amber-200'
                              }`}
                            >
                              {iss.title}
                            </div>
                            <div className="text-[10.5px] text-slate-300 mt-0.5 leading-snug">
                              {iss.detail}
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Mobile 2D / 3D Switch */}
            <button
              type="button"
              onClick={() => setMobileView((v) => (v === '2d' ? '3d' : '2d'))}
              className={`lg:hidden flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-semibold ${
                mobileView === '3d'
                  ? 'bg-sky-500/25 border-sky-400/50 text-sky-200'
                  : 'border-slate-700 text-slate-200 bg-slate-900'
              }`}
            >
              <Box className="w-3.5 h-3.5" />
              {mobileView === '3d' ? 'Plano 2D' : 'Ver 3D'}
            </button>

            {/* Desktop Split 3D Toggle */}
            <button
              type="button"
              onClick={() => setDesktopShow3D((v) => !v)}
              className={`hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium ${
                desktopShow3D
                  ? 'bg-sky-500/20 border-sky-400/50 text-sky-200'
                  : 'border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              {desktopShow3D ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              Vista 3D
            </button>

            {/* Overflow Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((o) => !o)}
                className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
                title="Más acciones"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>

              {moreMenuOpen && (
                <>
                  <div
                    className="fixed inset-0 z-30"
                    onClick={() => setMoreMenuOpen(false)}
                  />
                  <div className="absolute right-0 mt-1.5 w-48 rounded-xl border border-slate-700 bg-[#0e1624] shadow-2xl p-1.5 z-40 text-xs space-y-0.5">
                    <button
                      type="button"
                      onClick={handleExportJson}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-200 hover:bg-slate-800 text-left"
                    >
                      <Download className="w-3.5 h-3.5 text-sky-400" />
                      Exportar JSON
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-slate-200 hover:bg-slate-800 text-left"
                    >
                      <Upload className="w-3.5 h-3.5 text-sky-400" />
                      Importar JSON
                    </button>
                    <div className="my-1 border-t border-slate-800" />
                    <button
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        resetPlantToDefault();
                        showToast(
                          activeProject.isDemo
                            ? 'Planta demo restaurada'
                            : 'Instalación vaciada'
                        );
                      }}
                      className="w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-amber-300 hover:bg-amber-950/40 text-left"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      {activeProject.isDemo ? 'Restaurar demo' : 'Vaciar instalación'}
                    </button>
                  </div>
                </>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".json"
                onChange={handleImportJson}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* Pipe Circuit Sub-bar */}
        {tool === 'pipe' && (
          <div className="shrink-0 px-3 py-1.5 border-b border-amber-500/30 bg-amber-950/25 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-1">
              {PIPE_KINDS.map((pk) => (
                <button
                  key={pk.kind}
                  type="button"
                  onClick={() => setPipeKind(pk.kind)}
                  className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                    pipeKind === pk.kind
                      ? 'bg-slate-900 text-white border-amber-400/70'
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
                ? `Origen: ${pipeSourceId} → Toca destino`
                : 'Toca equipo origen → destino'}
            </span>
          </div>
        )}

        {/* Canvas + Live 3D Split Area */}
        <div className="relative flex-1 flex min-h-0 overflow-hidden">
          {/* Non-shifting Floating Toast */}
          {toast && (
            <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-30 px-3 py-1.5 rounded-full bg-slate-950/90 border border-sky-400/40 text-[11px] font-medium text-sky-200 shadow-xl backdrop-blur-md">
              {toast}
            </div>
          )}

          {/* 2D Floorplan Canvas */}
          <div
            className={`relative flex-1 min-w-0 min-h-0 overflow-hidden bg-[#070b12] ${
              mobileView === '3d' ? 'hidden lg:block' : 'block'
            }`}
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDropFromCatalog}
          >
            {assets.length === 0 && (
              <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center p-5">
                <div className="rounded-2xl border border-dashed border-sky-500/40 bg-slate-950/85 px-5 py-5 text-center max-w-sm backdrop-blur-sm">
                  <Box className="w-8 h-8 text-sky-400 mx-auto mb-2" />
                  <div className="text-sm font-semibold text-white">
                    {activeProject.name}
                  </div>
                  <div className="text-xs text-slate-400 mt-1">
                    Añade tu primer equipo desde{' '}
                    <strong className="text-sky-300">+ Equipo</strong> (o arrastra desde el catálogo) para verlo al instante en 2D y 3D.
                  </div>
                </div>
              </div>
            )}

            <svg
              ref={svgRef}
              viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
              className="w-full h-full select-none touch-none"
              onWheel={handleSvgWheel}
              onPointerDown={handleBgPointerDown}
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
              <text x={56} y={46} fill="#fbbf24" fontSize="12" fontWeight="600" opacity={0.7}>
                CUBIERTA CONDENSADORES / GAS COOLERS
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
              <text x={56} y={252} fill="#38bdf8" fontSize="12" fontWeight="600" opacity={0.7}>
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
              <text x={596} y={252} fill="#22d3ee" fontSize="12" fontWeight="600" opacity={0.7}>
                ZONA CÁMARAS, TÚNELES Y MUELLES
              </text>

              {/* Base Demo Pipes Preview */}
              {activeProject.isDemo &&
                PIPES_3D.map((p) => {
                  const d = p.points
                    .map(([x, , z], idx) => {
                      const [sx, sy] = worldToSvg(x, z);
                      return `${idx === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`;
                    })
                    .join(' ');
                  return (
                    <path
                      key={p.id}
                      d={d}
                      fill="none"
                      stroke={pipeKindColor(p.kind)}
                      strokeWidth={2.5}
                      strokeDasharray="6 5"
                      opacity={0.35}
                    />
                  );
                })}

              {/* Custom Constructor Pipes */}
              {customPipes.map((cp) => {
                const from = assets.find((a) => a.id === cp.fromId);
                const to = assets.find((a) => a.id === cp.toId);
                if (!from || !to) return null;
                const [x1, y1] = worldToSvg(from.pos[0], from.pos[2]);
                const [x2, y2] = worldToSvg(to.pos[0], to.pos[2]);
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                const color = pipeKindColor(cp.kind);
                const isPipeSel = selectedPipeId === cp.id;
                return (
                  <g
                    key={cp.id}
                    className="cursor-pointer"
                    onPointerDown={(e) => e.stopPropagation()}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPipeId(isPipeSel ? null : cp.id);
                    }}
                  >
                    <path
                      d={`M ${x1} ${y1} L ${mx} ${y1} L ${mx} ${y2} L ${x2} ${y2}`}
                      fill="none"
                      stroke={color}
                      strokeWidth={isPipeSel ? 6 : 4}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={isPipeSel ? 1 : 0.85}
                    />
                    {isPipeSel && (
                      <g
                        onClick={(e) => {
                          e.stopPropagation();
                          removeCustomPipe(cp.id);
                          setSelectedPipeId(null);
                          showToast('Tubería eliminada');
                        }}
                      >
                        <circle cx={mx} cy={my} r={12} fill="#991b1b" stroke="#fecaca" strokeWidth={2} />
                        <text
                          x={mx}
                          y={my + 4}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="13"
                          fontWeight="700"
                        >
                          ×
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}

              {/* Plant Assets (respecting rotationY footprint + overlap highlight) */}
              {assets.map((a) => {
                const [cx, cy] = worldToSvg(a.pos[0], a.pos[2]);
                const [effW, effD] = getEffectiveFootprint(a);
                const rw = Math.max(58, effW * pxPerMeterX);
                const rh = Math.max(42, effD * pxPerMeterZ);
                const isSel = a.id === selectedId;
                const isPipeSrc = a.id === pipeSourceId;
                const isOverlap = validation.overlappingIds.has(a.id);
                const color = assetBadgeColor(a);
                const deg = Math.round(((a.rotationY ?? 0) * 180) / Math.PI) % 360;

                return (
                  <g
                    key={a.id}
                    transform={`translate(${cx - rw / 2}, ${cy - rh / 2})`}
                    onPointerDown={(e) => handleAssetPointerDown(e, a)}
                    className={tool === 'pipe' ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}
                  >
                    {isOverlap && (
                      <rect
                        x={-4}
                        y={-4}
                        width={rw + 8}
                        height={rh + 8}
                        rx={11}
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth={2}
                        strokeDasharray="5 3"
                      />
                    )}
                    <rect
                      width={rw}
                      height={rh}
                      rx={8}
                      fill="#0f172a"
                      fillOpacity={0.94}
                      stroke={isPipeSrc ? '#fbbf24' : isSel ? '#38bdf8' : color}
                      strokeWidth={isSel || isPipeSrc ? 3 : 1.5}
                    />
                    <rect width={rw} height={5} rx={2} fill={color} opacity={0.95} />
                    <text x={8} y={21} fill="#f8fafc" fontSize="12.5" fontWeight="700">
                      {a.id}
                    </text>
                    <text x={8} y={35} fill="#94a3b8" fontSize="9.5">
                      {effW.toFixed(1)}×{effD.toFixed(1)}m{deg !== 0 ? ` · ${deg}°` : ''}
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Floating Floorplan Zoom Controls */}
            <div className="absolute bottom-2.5 right-2.5 z-20 flex items-center gap-1 rounded-xl border border-slate-700/70 bg-slate-950/85 p-1 text-[11px] text-slate-200 backdrop-blur-md shadow-lg">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, Number((z * 0.85).toFixed(2))))}
                className="p-1 rounded hover:bg-slate-800"
                title="Alejar plano"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[10.5px] px-1 text-slate-300">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.6, Number((z * 1.18).toFixed(2))))}
                className="p-1 rounded hover:bg-slate-800"
                title="Acercar plano"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setPan([0, 0]);
                }}
                className="p-1 rounded hover:bg-slate-800 text-sky-300"
                title="Ajustar vista"
              >
                <Maximize2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Live 3D View */}
          {(desktopShow3D || mobileView === '3d') && (
            <div
              className={`${
                mobileView === '3d'
                  ? 'flex w-full'
                  : desktopShow3D
                    ? 'hidden lg:flex w-[42%] max-w-[480px] border-l border-slate-800'
                    : 'hidden'
              } shrink-0 bg-[#080d16] flex-col min-h-0`}
            >
              <div className="px-3 py-1.5 border-b border-slate-800 flex items-center justify-between text-[11px] text-slate-400">
                <span className="font-semibold text-sky-300">Planta 3D en vivo</span>
                <span>Arrastra para rotar · Doble clic acerca</span>
              </div>
              <div className="flex-1 min-h-0">
                <PlantScene3D hideHud />
              </div>
            </div>
          )}
        </div>

        {/* Clean Bottom Bar for Selected Asset */}
        {selectedAsset && (
          <div className="shrink-0 px-2.5 sm:px-3 py-2 border-t border-slate-800 bg-[#0c121d] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-mono font-bold text-sky-300 shrink-0">{selectedAsset.id}</span>
              <span className="text-slate-200 font-medium truncate max-w-[140px] sm:max-w-[220px]">
                {selectedAsset.name}
              </span>
              <span className="hidden md:inline text-[10.5px] font-mono text-slate-400">
                ({selectedAsset.pos[0]}m, {selectedAsset.pos[2]}m · {selectedDeg}°)
              </span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleRotateSelected}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-700 bg-slate-900 text-slate-200 hover:border-sky-400/50 hover:text-sky-200"
                title="Rotar 90° en 2D y 3D"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>90°</span>
              </button>
              <button
                type="button"
                onClick={() => setConfigOpen(true)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-200 hover:bg-sky-500/25 font-medium"
                title="Configurar refrigerante, consigna y dimensiones"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Config</span>
              </button>
              <button
                type="button"
                onClick={handleDuplicateSelected}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-700 text-slate-300 hover:text-white"
                title="Duplicar equipo"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEngineeringGuideKey(getGuideForAsset(selectedAsset.id, selectedAsset.type).key)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-700 text-slate-300 hover:text-sky-300"
                title="Abrir ficha de ingeniería y visor 3D"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  removeAsset(selectedAsset.id);
                  showToast(`Eliminado ${selectedAsset.id}`);
                }}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-red-500/40 bg-red-950/40 text-red-300 hover:bg-red-900/50"
                title="Eliminar equipo"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Equipment Technical Config Modal (Setpoint, Refrigerant, Size, Rotation) */}
      {configOpen && selectedAsset && (
        <div
          className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setConfigOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-sky-500/30 bg-[#0d1422] p-4 shadow-2xl space-y-3 text-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-sky-400" />
                <span className="font-bold text-white text-sm">
                  Configurar {selectedAsset.id}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <label className="block">
              <span className="text-slate-300 font-medium">Nombre del equipo</span>
              <input
                type="text"
                value={selectedAsset.name}
                onChange={(e) => updateAssetLayout(selectedAsset.id, { name: e.target.value })}
                className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
              />
            </label>

            <label className="block">
              <span className="text-slate-300 font-medium">Refrigerante / Fluido</span>
              <select
                value={selectedAsset.refrigerant}
                onChange={(e) => updateAssetLayout(selectedAsset.id, { refrigerant: e.target.value })}
                className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-3 py-1.5 text-white"
              >
                {REFRIGERANT_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            {(selectedAsset.type === 'chamber' || selectedAsset.type === 'tunnel') && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-slate-300 font-medium">Consigna de temperatura (°C)</span>
                  <span className="font-mono font-bold text-sky-300">
                    {selectedAsset.setpoint.toFixed(1)} °C
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[-38, -22, 0, 2, 4].map((sp) => (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => updateAssetLayout(selectedAsset.id, { setpoint: sp })}
                      className={`flex-1 py-1 rounded-lg border font-mono text-[11px] ${
                        Math.round(selectedAsset.setpoint) === sp
                          ? 'bg-sky-500/25 border-sky-400/60 text-sky-200 font-bold'
                          : 'border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {sp > 0 ? `+${sp}°` : `${sp}°`}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <label className="block">
                    <span className="text-slate-400">Ancho X (m)</span>
                    <input
                      type="number"
                      min={2.5}
                      max={14}
                      step={0.5}
                      value={selectedAsset.size[0]}
                      onChange={(e) =>
                        updateAssetLayout(selectedAsset.id, {
                          size: [Math.max(2.5, Number(e.target.value)), selectedAsset.size[1], selectedAsset.size[2]]
                        })
                      }
                      className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-white font-mono"
                    />
                  </label>
                  <label className="block">
                    <span className="text-slate-400">Fondo Z (m)</span>
                    <input
                      type="number"
                      min={2.5}
                      max={10}
                      step={0.5}
                      value={selectedAsset.size[2]}
                      onChange={(e) =>
                        updateAssetLayout(selectedAsset.id, {
                          size: [selectedAsset.size[0], selectedAsset.size[1], Math.max(2.5, Number(e.target.value))]
                        })
                      }
                      className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-white font-mono"
                    />
                  </label>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="text-slate-400">Posición X (m)</span>
                <input
                  type="number"
                  step={0.5}
                  value={selectedAsset.pos[0]}
                  onChange={(e) =>
                    updateAssetLayout(selectedAsset.id, {
                      pos: [Number(e.target.value), selectedAsset.pos[1], selectedAsset.pos[2]]
                    })
                  }
                  className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-white font-mono"
                />
              </label>
              <label className="block">
                <span className="text-slate-400">Posición Z (m)</span>
                <input
                  type="number"
                  step={0.5}
                  value={selectedAsset.pos[2]}
                  onChange={(e) =>
                    updateAssetLayout(selectedAsset.id, {
                      pos: [selectedAsset.pos[0], selectedAsset.pos[1], Number(e.target.value)]
                    })
                  }
                  className="mt-1 w-full rounded-lg bg-slate-900 border border-slate-700 px-2.5 py-1 text-white font-mono"
                />
              </label>
            </div>

            <div>
              <span className="text-slate-300 font-medium block mb-1">Orientación 2D / 3D</span>
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 90, 180, 270].map((deg) => (
                  <button
                    key={deg}
                    type="button"
                    onClick={() =>
                      updateAssetLayout(selectedAsset.id, { rotationY: (deg * Math.PI) / 180 })
                    }
                    className={`py-1 rounded-lg border font-mono ${
                      selectedDeg === deg
                        ? 'bg-sky-500/25 border-sky-400/60 text-sky-200 font-bold'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                    }`}
                  >
                    {deg}°
                  </button>
                ))}
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="px-4 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Sheet Catalog Drawer */}
      {mobileCatalogOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end"
          onClick={() => setMobileCatalogOpen(false)}
        >
          <div
            className="w-full max-h-[80vh] rounded-t-2xl border-t border-sky-500/30 bg-[#0c121d] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-white">Añadir equipo</div>
                <div className="text-[11px] text-slate-400">
                  10 bloques frigoríficos · Consulta ⓘ en 3D
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileCatalogOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white bg-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">{catalogContent}</div>
          </div>
        </div>
      )}
    </div>
  );
}
