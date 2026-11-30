import { useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Box,
  Building2,
  ChevronDown,
  Columns2,
  Hammer,
  Layers,
  Menu,
  MoreHorizontal,
  Search,
  Shield,
  Sparkles,
  Wrench
} from 'lucide-react';
import { usePlantStore } from '../store/usePlantStore';
import type { ScenarioId, ViewMode } from '../types/scada';
import { ProjectsModal } from './ProjectsModal';

const SCENARIOS: { id: ScenarioId; label: string; desc: string }[] = [
  { id: 'optimal', label: 'Operación Nominal', desc: 'COP 4.18 · Presión flotante estable' },
  { id: 'door_open', label: 'Puerta Abierta CAM-01', desc: 'Infiltración térmica + niebla' },
  { id: 'high_head', label: 'Alta Presión Condensación', desc: '15.8 bar · Ensuciamiento COND-01' },
  { id: 'nh3_leak', label: 'Fuga NH₃ Sala Máquinas', desc: 'Alarma crítica 38 ppm + enclavamiento' }
];

export function TopBar() {
  const [toolsOpen, setToolsOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);

  const projects = usePlantStore((s) => s.projects);
  const activeProjectId = usePlantStore((s) => s.activeProjectId);
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const viewMode = usePlantStore((s) => s.viewMode);
  const setViewMode = usePlantStore((s) => s.setViewMode);
  const nh3Ppm = usePlantStore((s) => s.nh3Ppm);
  const events = usePlantStore((s) => s.events);
  const scenario = usePlantStore((s) => s.scenario);
  const applyScenario = usePlantStore((s) => s.applyScenario);
  const setCmdOpen = usePlantStore((s) => s.setCmdOpen);
  const userRole = usePlantStore((s) => s.userRole);
  const setUserRole = usePlantStore((s) => s.setUserRole);
  const setActiveTab = usePlantStore((s) => s.setActiveTab);
  const mobileDrawerOpen = usePlantStore((s) => s.mobileDrawerOpen);
  const setMobileDrawerOpen = usePlantStore((s) => s.setMobileDrawerOpen);

  const unackCount = events.filter((e) => !e.ack).length;

  const visorModes: { id: ViewMode; label: string; icon: typeof Box }[] = [
    { id: '3d', label: '3D', icon: Box },
    { id: '2d', label: '2D', icon: Layers },
    { id: 'hybrid', label: 'Híbrido', icon: Columns2 }
  ];

  const moduleModes: { id: ViewMode; label: string; icon: typeof Sparkles }[] = [
    { id: 'optimization', label: 'Ahorro', icon: Sparkles },
    ...(userRole === 'engineering'
      ? [{ id: 'constructor' as ViewMode, label: 'Constructor', icon: Hammer }]
      : [])
  ];

  const renderModeBtn = ({ id, label, icon: Icon }: { id: ViewMode; label: string; icon: typeof Box }) => {
    const active = viewMode === id;
    return (
      <button
        key={id}
        type="button"
        onClick={() => setViewMode(id)}
        className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-all ${
          active
            ? 'bg-sky-500/20 text-sky-100 border border-sky-400/45 shadow-sm'
            : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 border border-transparent'
        }`}
      >
        <Icon className="w-3.5 h-3.5 shrink-0" />
        <span className={id === 'hybrid' ? 'hidden md:inline' : ''}>{label}</span>
      </button>
    );
  };

  return (
    <>
      <header className="relative z-40 h-12 shrink-0 flex items-center justify-between gap-3 px-3 sm:px-4 glass-panel border-x-0 border-t-0">
        {/* LEFT: Official Brand Lockup + Active Plant Selector */}
        <div className="flex items-center gap-2.5 min-w-0 shrink">
          <button
            type="button"
            onClick={() => setViewMode('3d')}
            className="flex items-center gap-2 shrink-0 rounded-lg hover:opacity-90 transition"
            title="Centiox — Volver al Visor 3D"
          >
            <img
              src="/brand/centiox-icon.png"
              alt="Centiox"
              className="w-7 h-7 rounded-lg shadow-sm ring-1 ring-indigo-400/35 shrink-0 select-none"
            />
            <img
              src="/brand/centiox-logo-dark.png"
              alt="Centiox"
              className="hidden sm:block h-[18px] w-auto object-contain select-none"
            />
          </button>

          <div className="hidden sm:block h-4 w-px bg-slate-700/70 shrink-0" />

          <button
            type="button"
            onClick={() => setProjectsOpen(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/70 hover:border-indigo-400/50 text-xs font-medium text-slate-100 min-w-0 max-w-[140px] sm:max-w-[190px] xl:max-w-[230px] whitespace-nowrap transition"
            title="Cambiar o crear instalación frigorífica"
          >
            <Building2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate">{activeProject?.name ?? 'Instalación'}</span>
            <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
          </button>
        </div>

        {/* CENTER: Clean Segmented Workspace Switcher (Visor | Módulos) */}
        <nav
          aria-label="Espacios de trabajo Centiox"
          className="flex items-center gap-0.5 bg-slate-900/90 p-1 rounded-xl border border-slate-700/60 shrink-0"
        >
          {visorModes.map(renderModeBtn)}
          <div className="h-4 w-px bg-slate-700/80 mx-1 shrink-0" />
          {moduleModes.map(renderModeBtn)}
        </nav>

        {/* RIGHT: Focused Controls (Role, Search, Alarms, Tools Menu) */}
        <div className="flex items-center gap-1.5 shrink-0">
          {/* Critical NH3 Leak Emergency Pill (only appears during active leak!) */}
          {nh3Ppm > 15 && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('alarms');
                if (window.innerWidth < 1024) setMobileDrawerOpen(true);
              }}
              className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg bg-red-600/25 border border-red-500/70 text-red-200 text-[11px] font-mono font-bold whitespace-nowrap animate-pulse"
              title="Fuga activa de NH₃ — ver alarmas"
            >
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>NH₃ {nh3Ppm.toFixed(0)} ppm</span>
            </button>
          )}

          {/* Operación vs Ingeniería Role Toggle */}
          <button
            type="button"
            onClick={() => setUserRole(userRole === 'engineering' ? 'operator' : 'engineering')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-medium whitespace-nowrap transition ${
              userRole === 'operator'
                ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/20'
                : 'bg-indigo-500/15 border-indigo-400/40 text-indigo-200 hover:bg-indigo-500/25'
            }`}
            title={
              userRole === 'operator'
                ? 'Modo Operación (sala de control limpia sin Constructor) — clic para pasar a Ingeniería'
                : 'Modo Ingeniería (Constructor, tags PLC y umbrales) — clic para pasar a Operación'
            }
          >
            {userRole === 'operator' ? (
              <>
                <Shield className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Operación</span>
              </>
            ) : (
              <>
                <Wrench className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">Ingeniería</span>
              </>
            )}
          </button>

          {/* Command Palette Trigger */}
          <button
            type="button"
            onClick={() => setCmdOpen(true)}
            title="Buscar equipo o comando (⌘K)"
            className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg glass-chip text-xs text-slate-300 hover:text-white hover:border-slate-500 whitespace-nowrap"
          >
            <Search className="w-3.5 h-3.5 shrink-0" />
            <kbd className="hidden xl:inline text-[10px] text-slate-400 font-mono">⌘K</kbd>
          </button>

          {/* Alarm Bell */}
          <button
            type="button"
            onClick={() => {
              setActiveTab('alarms');
              if (window.innerWidth < 1024) setMobileDrawerOpen(true);
            }}
            className="relative p-1.5 rounded-lg glass-chip text-slate-300 hover:text-white hover:border-slate-500 shrink-0"
            title="Registro de alarmas ISA-18.2"
          >
            <Bell className="w-4 h-4" />
            {unackCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center">
                {unackCount}
              </span>
            )}
          </button>

          {/* Secondary Utilities Dropdown (Simulador Demo + Guía de Ingeniería) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setToolsOpen((o) => !o)}
              className={`relative flex items-center gap-1 px-2 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition ${
                scenario !== 'optimal'
                  ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                  : 'glass-chip text-slate-300 hover:text-white hover:border-slate-500'
              }`}
              title="Herramientas, Guía de Ingeniería y Simulador de escenarios"
            >
              <MoreHorizontal className="w-4 h-4 shrink-0" />
              {scenario !== 'optimal' && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
              )}
            </button>

            {toolsOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setToolsOpen(false)} />
                <div className="absolute right-0 mt-2 w-72 rounded-xl glass-panel shadow-2xl p-2 z-50 space-y-2 border border-slate-700/80">
                  {/* Section 1: Engineering Knowledge & Quick Actions */}
                  <div>
                    <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Utilidades Centiox
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        usePlantStore.getState().setEngineeringGuideKey('studio_gas_cooler');
                        setToolsOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-slate-200 hover:bg-slate-800/80 transition"
                    >
                      <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
                      <div>
                        <div className="text-xs font-medium">Guía de Ingeniería y Fichas 3D</div>
                        <div className="text-[11px] text-slate-400">Catálogo técnico y referencias</div>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCmdOpen(true);
                        setToolsOpen(false);
                      }}
                      className="sm:hidden w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-slate-200 hover:bg-slate-800/80 transition"
                    >
                      <Search className="w-4 h-4 text-slate-400 shrink-0" />
                      <div className="text-xs font-medium">Buscar equipo o comando</div>
                    </button>
                  </div>

                  <div className="border-t border-slate-800" />

                  {/* Section 2: Demo Scenario Simulator */}
                  <div>
                    <div className="px-2.5 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      <span>Simulador de Escenarios (Demo)</span>
                      {scenario !== 'optimal' && (
                        <span className="text-amber-300 font-mono normal-case">Fallo activo</span>
                      )}
                    </div>
                    <div className="space-y-0.5">
                      {SCENARIOS.map((sc) => (
                        <button
                          key={sc.id}
                          type="button"
                          onClick={() => {
                            applyScenario(sc.id);
                            setToolsOpen(false);
                          }}
                          className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors flex items-start gap-2 ${
                            scenario === sc.id
                              ? 'bg-sky-500/20 text-sky-100 border border-sky-400/30'
                              : 'hover:bg-slate-800/80 text-slate-200 border border-transparent'
                          }`}
                        >
                          <AlertTriangle
                            className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                              sc.id === 'optimal'
                                ? 'text-emerald-400'
                                : sc.id === 'nh3_leak'
                                  ? 'text-red-400'
                                  : 'text-amber-400'
                            }`}
                          />
                          <div>
                            <div className="text-xs font-medium">{sc.label}</div>
                            <div className="text-[11px] text-slate-400">{sc.desc}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Mobile Equipos / Panel Drawer Toggle (hidden in standalone Constructor / Optimizador) */}
          {viewMode !== 'constructor' && viewMode !== 'optimization' && (
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
              className="lg:hidden flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-medium whitespace-nowrap"
            >
              <Menu className="w-3.5 h-3.5" />
              <span>Equipos</span>
            </button>
          )}
        </div>
      </header>

      <ProjectsModal open={projectsOpen} onClose={() => setProjectsOpen(false)} />
    </>
  );
}
