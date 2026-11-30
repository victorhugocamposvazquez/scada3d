import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Box,
  Copy,
  Download,
  Eye,
  EyeOff,
  GitBranch,
  Info,
  MoreHorizontal,
  Move,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  X
} from 'lucide-react';
import { PIPES_3D } from '../data/defaultPlant';
import { getGuideForAsset } from '../data/engineeringKnowledge';
import { PlantScene3D } from '../scene/PlantScene3D';
import { usePlantStore } from '../store/usePlantStore';
import type { AssetType, PipeKind, PlantAsset } from '../types/scada';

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
  { kind: 'hot', label: 'Descarga', color: '#ef4444' },
  { kind: 'liquid', label: 'Líquido', color: '#eab308' },
  { kind: 'cold', label: 'Frío / Glicol', color: '#06b6d4' }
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

  const [desktopShow3D, setDesktopShow3D] = useState(true);
  const [mobileView, setMobileView] = useState<'2d' | '3d'>('2d');
  const [mobileCatalogOpen, setMobileCatalogOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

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

  const showToast = (msg: string) => setToast(msg);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);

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
    showToast(`Añadido ${id} (${wx} m, ${wz} m)`);
  };

  const handleAddFromCatalog = (kind: AssetType) => {
    setTool('move');
    setPipeSourceId(null);
    setMobileCatalogOpen(false);
    setMobileView('2d');
    const id = addAsset(kind);
    showToast(`Añadido ${id} al plano y a la escena 3D`);
  };

  const handleDuplicateSelected = () => {
    if (!selectedAsset) return;
    const nx = Math.min(WORLD_MAX_X - 2, selectedAsset.pos[0] + 2);
    const nz = Math.min(WORLD_MAX_Z - 2, selectedAsset.pos[2] + 1.5);
    const id = addAsset(selectedAsset.type, [nx, 0, nz]);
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

  const catalogList = (
    <div className="space-y-2">
      {CATALOG.map((item) => (
        <div
          key={item.kind}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData('application/scada-asset-kind', item.kind);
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
                handleAddFromCatalog(item.kind);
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
  );

  return (
    <div className="flex w-full h-full bg-[#090e17] text-slate-100 overflow-hidden">
      {/* Desktop Left Catalog (hidden on mobile -> uses bottom sheet drawer instead) */}
      <aside className="hidden lg:flex w-60 shrink-0 border-r border-slate-800 bg-[#0c121d] flex-col overflow-hidden">
        <div className="px-3 py-2.5 border-b border-slate-800">
          <div className="text-xs font-semibold tracking-wide text-sky-300 uppercase">
            Catálogo
          </div>
          <div className="text-[11px] text-slate-400">
            Arrastra al plano o pulsa + Añadir
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2.5">{catalogList}</div>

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

            {activeProject.isDemo && (
              <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full bg-slate-800/90 border border-slate-700 text-[10.5px] text-slate-300">
                Plantilla Demo
              </span>
            )}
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

            {/* Overflow Menu for secondary file/reset actions */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setMoreMenuOpen((o) => !o)}
                className="p-1.5 rounded-lg border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
                title="Más acciones (Exportar, Importar, Vaciar)"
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

        {/* Pipe Circuit Sub-bar (only visible in Tuberías mode) */}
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
            onClick={() => setSelectedPipeId(null)}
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
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              className="w-full h-full select-none touch-none"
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
                CUBIERTA CONDENSADORES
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
                ZONA CÁMARAS Y TÚNEL
              </text>

              {/* Base Demo Pipes Preview (subtle schematic so 2D matches 3D on demo plant) */}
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

              {/* Custom Constructor Pipes (tap once to select, then delete via badge) */}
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

              {/* Plant Assets */}
              {assets.map((a) => {
                const [cx, cy] = worldToSvg(a.pos[0], a.pos[2]);
                const rw = Math.max(54, a.size[0] * pxPerMeterX);
                const rh = Math.max(40, a.size[2] * pxPerMeterZ);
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
                      fillOpacity={0.93}
                      stroke={isPipeSrc ? '#fbbf24' : isSel ? '#38bdf8' : color}
                      strokeWidth={isSel || isPipeSrc ? 3 : 1.5}
                    />
                    <rect width={rw} height={5} rx={2} fill={color} opacity={0.95} />
                    <text x={8} y={22} fill="#f8fafc" fontSize="13" fontWeight="700">
                      {a.id}
                    </text>
                    <text x={8} y={36} fill="#94a3b8" fontSize="10">
                      {a.pos[0].toFixed(1)}m, {a.pos[2].toFixed(1)}m
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Live 3D View (Split pane on desktop, full viewport on mobile when toggled) */}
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
              <input
                type="text"
                value={selectedAsset.name}
                onChange={(e) => updateAssetLayout(selectedAsset.id, { name: e.target.value })}
                className="px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-100 text-xs w-36 sm:w-48 min-w-0"
              />
              <div className="hidden sm:flex items-center gap-1.5">
                <label className="flex items-center gap-1 text-slate-400">
                  X
                  <input
                    type="number"
                    step={0.5}
                    value={selectedAsset.pos[0]}
                    onChange={(e) =>
                      updateAssetLayout(selectedAsset.id, {
                        pos: [Number(e.target.value), selectedAsset.pos[1], selectedAsset.pos[2]]
                      })
                    }
                    className="w-14 px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100 font-mono text-xs"
                  />
                </label>
                <label className="flex items-center gap-1 text-slate-400">
                  Z
                  <input
                    type="number"
                    step={0.5}
                    value={selectedAsset.pos[2]}
                    onChange={(e) =>
                      updateAssetLayout(selectedAsset.id, {
                        pos: [selectedAsset.pos[0], selectedAsset.pos[1], Number(e.target.value)]
                      })
                    }
                    className="w-14 px-1.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-100 font-mono text-xs"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleDuplicateSelected}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-700 text-slate-300 hover:text-white"
                title="Duplicar equipo"
              >
                <Copy className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Duplicar</span>
              </button>
              <button
                type="button"
                onClick={() => setEngineeringGuideKey(getGuideForAsset(selectedAsset.id, selectedAsset.type).key)}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-slate-700 text-slate-300 hover:text-sky-300"
                title="Abrir ficha de ingeniería y visor 3D"
              >
                <Info className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Ficha</span>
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
                <span className="hidden sm:inline">Eliminar</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile Bottom Sheet Catalog Drawer */}
      {mobileCatalogOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end"
          onClick={() => setMobileCatalogOpen(false)}
        >
          <div
            className="w-full max-h-[78vh] rounded-t-2xl border-t border-sky-500/30 bg-[#0c121d] flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
              <div>
                <div className="text-sm font-bold text-white">Añadir equipo</div>
                <div className="text-[11px] text-slate-400">
                  Toca + Añadir o consulta la ficha ⓘ en 3D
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
            <div className="flex-1 overflow-y-auto p-3">{catalogList}</div>
          </div>
        </div>
      )}
    </div>
  );
}
