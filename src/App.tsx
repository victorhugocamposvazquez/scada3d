import { useEffect } from 'react';
import {
  AlertOctagon,
  Compass,
  Eye,
  Flame,
  Moon,
  Scissors,
  Sun,
  Tag,
  Wind,
  Zap
} from 'lucide-react';
import { CommandPalette } from './components/CommandPalette';
import { ConstructorWorkspace } from './components/ConstructorWorkspace';
import { EngineeringInfoModal } from './components/EngineeringInfoModal';
import { InspectorPanel } from './components/InspectorPanel';
import { MobileBottomSheet } from './components/MobileBottomSheet';
import { TopBar } from './components/TopBar';
import { CAMERA_PRESETS } from './data/defaultPlant';
import { OptimizationWorkspace } from './optimization/OptimizationWorkspace';
import { PlantScene3D } from './scene/PlantScene3D';
import { usePlantStore } from './store/usePlantStore';
import { Scada2DCanvas } from './synoptic/Scada2DCanvas';
import type { CameraPresetId, Lens3D } from './types/scada';

export default function App() {
  const viewMode = usePlantStore((s) => s.viewMode);
  const lens3d = usePlantStore((s) => s.lens3d);
  const setLens3d = usePlantStore((s) => s.setLens3d);
  const cinemaNight = usePlantStore((s) => s.cinemaNight);
  const toggleLighting = usePlantStore((s) => s.toggleLighting);
  const cutaway = usePlantStore((s) => s.cutaway);
  const toggleCutaway = usePlantStore((s) => s.toggleCutaway);
  const showPins3d = usePlantStore((s) => s.showPins3d);
  const togglePins3d = usePlantStore((s) => s.togglePins3d);
  const tourActive = usePlantStore((s) => s.tourActive);
  const toggleTour = usePlantStore((s) => s.toggleTour);
  const activePreset = usePlantStore((s) => s.activePreset);
  const setCameraPreset = usePlantStore((s) => s.setCameraPreset);

  const engineeringGuideKey = usePlantStore((s) => s.engineeringGuideKey);
  const setEngineeringGuideKey = usePlantStore((s) => s.setEngineeringGuideKey);

  const cop = usePlantStore((s) => s.cop);
  const totalKw = usePlantStore((s) => s.totalKw);
  const nh3Ppm = usePlantStore((s) => s.nh3Ppm);
  const highPressureBar = usePlantStore((s) => s.highPressureBar);
  const assets = usePlantStore((s) => s.assets);
  const applyScenario = usePlantStore((s) => s.applyScenario);
  const tickSimulation = usePlantStore((s) => s.tickSimulation);

  // Real-time thermodynamic simulation loop (2 Hz UI telemetry updates)
  useEffect(() => {
    const id = window.setInterval(() => tickSimulation(0.5), 500);
    return () => window.clearInterval(id);
  }, [tickSimulation]);

  const openDoorChamber = assets.find(
    (a): a is Extract<typeof a, { type: 'chamber' | 'tunnel' }> =>
      (a.type === 'chamber' || a.type === 'tunnel') && a.doorOpen
  );
  const warnCondenser = assets.find((a) => a.type === 'condenser' && a.status !== 'ok');
  const activeBanner =
    nh3Ppm > 15
      ? {
          sev: 'error' as const,
          title: `FUGA NH₃ DETECTADA (${nh3Ppm.toFixed(0)} ppm)`,
          desc: 'Compresor enclavado por seguridad · Extracción de emergencia activa'
        }
      : openDoorChamber
        ? {
            sev: 'warn' as const,
            title: `PUERTA ABIERTA · ${openDoorChamber.id}`,
            desc: `Infiltración térmica activa (${openDoorChamber.temp.toFixed(1)} °C · Consigna ${openDoorChamber.setpoint.toFixed(1)} °C)`
          }
        : highPressureBar > 14.5
          ? {
              sev: 'warn' as const,
              title: `ALTA PRESIÓN CONDENSACIÓN (${highPressureBar.toFixed(1)} bar)`,
              desc: `Posible ensuciamiento o falta de ventilación en ${warnCondenser?.id ?? 'condensación'}`
            }
          : null;

  const lenses: { id: Lens3D; label: string; icon: typeof Eye }[] = [
    { id: 'realistic', label: 'Real', icon: Eye },
    { id: 'thermal', label: 'Térmico', icon: Flame },
    { id: 'flow', label: 'Flujo', icon: Wind }
  ];

  return (
    <div className="w-full h-full flex flex-col bg-[#080c13] text-slate-100 overflow-hidden select-none">
      <TopBar />

      <main className="relative flex-1 flex min-h-0 overflow-hidden">
        {/* Main Plant Viewport (3D Real / SCADA 2D / Hybrid Split) */}
        <div className="relative flex-1 flex flex-col lg:flex-row min-w-0 min-h-0 overflow-hidden">
          {/* Active Alarm Floating Banner */}
          {activeBanner && (
            <div
              className={`absolute top-2.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2.5 px-3.5 py-2 rounded-xl border backdrop-blur-md shadow-2xl max-w-[94%] ${
                activeBanner.sev === 'error'
                  ? 'bg-red-950/90 border-red-500/70 text-red-100'
                  : 'bg-amber-950/90 border-amber-400/60 text-amber-100'
              }`}
            >
              <AlertOctagon className="w-4 h-4 shrink-0 animate-pulse" />
              <div className="text-xs leading-tight min-w-0">
                <div className="font-bold truncate">{activeBanner.title}</div>
                <div className="text-[11px] opacity-85 truncate">{activeBanner.desc}</div>
              </div>
              <button
                type="button"
                onClick={() => applyScenario('optimal')}
                className="shrink-0 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-semibold"
              >
                Normalizar
              </button>
            </div>
          )}

          {/* CONSTRUCTOR (2D <-> 3D PLANT BUILDER) */}
          {viewMode === 'constructor' && (
            <section className="relative w-full h-full min-w-0 min-h-0 overflow-hidden">
              <ConstructorWorkspace />
            </section>
          )}

          {/* OPTIMIZATION SUBMODULE (CENTIOX AHORRO TWO-BODY THERMAL & TARIFF ENGINE) */}
          {viewMode === 'optimization' && (
            <section className="relative w-full h-full min-w-0 min-h-0 overflow-hidden">
              <OptimizationWorkspace />
            </section>
          )}

          {/* 3D DIGITAL TWIN VIEWPORT */}
          {(viewMode === '3d' || viewMode === 'hybrid') && (
            <section
              className={`relative min-w-0 min-h-0 overflow-hidden ${
                viewMode === 'hybrid'
                  ? 'h-1/2 lg:h-full lg:w-1/2 border-b lg:border-b-0 lg:border-r border-slate-700/60'
                  : 'w-full h-full'
              }`}
            >
              <PlantScene3D />

              {/* Top-Left 3D Lens & Scene Controls */}
              <div className="absolute top-2.5 left-2.5 right-2.5 z-20 flex flex-wrap items-center justify-between gap-1.5 pointer-events-none">
                <div className="flex items-center gap-1 p-1 rounded-xl glass-chip pointer-events-auto">
                  {lenses.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setLens3d(id)}
                      className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors ${
                        lens3d === id
                          ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                          : 'text-slate-400 hover:text-slate-100 border border-transparent'
                      }`}
                    >
                      <Icon className="w-3 h-3" />
                      <span>{label}</span>
                    </button>
                  ))}
                  <div className="w-px h-4 bg-slate-700 mx-0.5" />
                  <button
                    type="button"
                    onClick={toggleLighting}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium text-slate-300 hover:text-white"
                    title="Alternar iluminación Noche / Día"
                  >
                    {cinemaNight ? <Moon className="w-3 h-3 text-sky-300" /> : <Sun className="w-3 h-3 text-amber-300" />}
                    <span className="hidden sm:inline">{cinemaNight ? 'Noche' : 'Día'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={toggleCutaway}
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium ${
                      cutaway ? 'text-sky-300' : 'text-slate-400'
                    }`}
                    title="Mostrar interior de cámaras en corte"
                  >
                    <Scissors className="w-3 h-3" />
                    <span className="hidden sm:inline">{cutaway ? 'Corte' : 'Cerrado'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={togglePins3d}
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-medium ${
                      showPins3d ? 'text-sky-300' : 'text-slate-400'
                    }`}
                    title="Mostrar/ocultar etiquetas 3D"
                  >
                    <Tag className="w-3 h-3" />
                    <span className="hidden sm:inline">Tags</span>
                  </button>
                </div>

                {/* Live Plant Telemetry Pill (COP · kW · NH3) right over the operational 3D viewport */}
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl glass-chip font-mono text-[11px] text-slate-200 pointer-events-auto shadow-lg">
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span className="text-slate-400">COP</span>
                    <strong className={cop > 0 ? 'text-emerald-400' : 'text-slate-400'}>
                      {cop > 0 ? cop.toFixed(2) : '—'}
                    </strong>
                  </span>
                  <span className="h-3 w-px bg-slate-700" />
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    <Zap className="w-3 h-3 text-sky-400" />
                    <strong>{totalKw.toFixed(0)} kW</strong>
                  </span>
                  <span className="h-3 w-px bg-slate-700" />
                  <span
                    className={`whitespace-nowrap ${
                      nh3Ppm > 15 ? 'text-red-300 font-bold animate-pulse' : 'text-slate-300'
                    }`}
                  >
                    NH₃ <strong>{nh3Ppm.toFixed(0)} ppm</strong>
                  </span>
                </div>
              </div>

              {/* Bottom Camera Preset Dock */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 max-w-[96%] overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-1 p-1 rounded-xl glass-chip">
                  {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setCameraPreset(preset)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-colors ${
                        activePreset === preset && !tourActive
                          ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40'
                          : 'text-slate-400 hover:text-slate-100 border border-transparent'
                      }`}
                    >
                      {CAMERA_PRESETS[preset].label}
                    </button>
                  ))}
                  <div className="w-px h-4 bg-slate-700 mx-0.5" />
                  <button
                    type="button"
                    onClick={toggleTour}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap ${
                      tourActive
                        ? 'bg-sky-500 text-slate-950 font-semibold'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    <Compass className="w-3 h-3" />
                    <span>Tour</span>
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* NEXT-GEN INTERACTIVE 2D/2.5D SCADA SYNOPTIC VIEWPORT */}
          {(viewMode === '2d' || viewMode === 'hybrid') && (
            <section
              className={`relative min-w-0 min-h-0 overflow-hidden ${
                viewMode === 'hybrid' ? 'h-1/2 lg:h-full lg:w-1/2' : 'w-full h-full'
              }`}
            >
              <Scada2DCanvas />
              {viewMode === '2d' && (
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl glass-chip font-mono text-[11px] text-slate-200 absolute top-2.5 right-2.5 z-20 shadow-lg pointer-events-none">
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                    <span className="text-slate-400">COP</span>
                    <strong className={cop > 0 ? 'text-emerald-400' : 'text-slate-400'}>
                      {cop > 0 ? cop.toFixed(2) : '—'}
                    </strong>
                  </span>
                  <span className="h-3 w-px bg-slate-700" />
                  <span className="flex items-center gap-1 whitespace-nowrap">
                    <Zap className="w-3 h-3 text-sky-400" />
                    <strong>{totalKw.toFixed(0)} kW</strong>
                  </span>
                  <span className="h-3 w-px bg-slate-700" />
                  <span
                    className={`whitespace-nowrap ${
                      nh3Ppm > 15 ? 'text-red-300 font-bold animate-pulse' : 'text-slate-300'
                    }`}
                  >
                    NH₃ <strong>{nh3Ppm.toFixed(0)} ppm</strong>
                  </span>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Desktop Right Inspector / Mobile Non-Blocking 60vh Drawer (hidden in Constructor & Optimizador) */}
        {viewMode !== 'constructor' && viewMode !== 'optimization' && <InspectorPanel />}
      </main>

      {/* Mobile Floating 2-Stage Bottom Sheet (hidden in Constructor & Optimizador) */}
      {viewMode !== 'constructor' && viewMode !== 'optimization' && <MobileBottomSheet />}

      {/* ⌘K Command Palette */}
      <CommandPalette />

      {/* Contextual Refrigeration Engineering Knowledge Modal (ⓘ) */}
      <EngineeringInfoModal
        guideKey={engineeringGuideKey}
        onSelectGuide={setEngineeringGuideKey}
        onClose={() => setEngineeringGuideKey(null)}
      />
    </div>
  );
}
