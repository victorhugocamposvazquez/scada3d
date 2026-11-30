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
  Search,
  Shield,
  Sparkles,
  Wrench,
  Zap
} from 'lucide-react';
import { usePlantStore } from '../store/usePlantStore';
import type { ScenarioId, ViewMode } from '../types/scada';
import { ProjectsModal } from './ProjectsModal';

const SCENARIOS: { id: ScenarioId; label: string; desc: string }[] = [
  { id: 'optimal', label: 'Operación Nominal IA', desc: 'COP 4.18 · Presión flotante estable' },
  { id: 'door_open', label: 'Puerta Abierta CAM-01', desc: 'Infiltración térmica + niebla' },
  { id: 'high_head', label: 'Alta Presión Condensación', desc: '15.8 bar · Ensuciamiento COND-01' },
  { id: 'nh3_leak', label: 'Fuga NH₃ Sala Máquinas', desc: 'Alarma crítica 38 ppm + enclavamiento' }
];

export function TopBar() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [projectsOpen, setProjectsOpen] = useState(false);

  const projects = usePlantStore((s) => s.projects);
  const activeProjectId = usePlantStore((s) => s.activeProjectId);
  const activeProject = projects.find((p) => p.id === activeProjectId) ?? projects[0];

  const viewMode = usePlantStore((s) => s.viewMode);
  const setViewMode = usePlantStore((s) => s.setViewMode);
  const cop = usePlantStore((s) => s.cop);
  const totalKw = usePlantStore((s) => s.totalKw);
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

  const allModes: { id: ViewMode; label: string; icon: typeof Box }[] = [
    { id: '3d', label: '3D Real', icon: Box },
    { id: '2d', label: 'SCADA 2D', icon: Layers },
    { id: 'hybrid', label: 'Híbrido', icon: Columns2 },
    { id: 'optimization', label: 'Optimizador', icon: Sparkles },
    { id: 'constructor', label: 'Constructor', icon: Hammer }
  ];
  const modes = userRole === 'operator' ? allModes.filter((m) => m.id !== 'constructor') : allModes;

  return (
    <>
      <header className="relative z-40 h-12 shrink-0 flex items-center justify-between gap-2 px-2.5 sm:px-4 glass-panel border-x-0 border-t-0">
      {/* Brand + Global Active Installation Pill */}
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          onClick={() => setViewMode('3d')}
          className="flex items-center gap-2 shrink-0 rounded-lg focus:outline-none hover:opacity-90 transition"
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
            className="hidden sm:block h-[19px] w-auto object-contain select-none"
          />
        </button>

        <div className="hidden sm:block h-5 w-px bg-slate-700/70 mx-0.5 shrink-0" />

        <button
          type="button"
          onClick={() => setProjectsOpen(true)}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-slate-700/70 hover:border-sky-400/50 text-xs font-medium text-slate-100 max-w-[160px] sm:max-w-[220px] transition"
          title="Cambiar o crear instalación frigorífica"
        >
          <Building2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
          <span className="truncate">{activeProject?.name ?? 'Instalación'}</span>
          <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* View Mode Switcher (3D Real / SCADA 2D / Híbrido / Constructor) */}
      <div className="flex items-center bg-slate-900/90 p-0.5 rounded-lg border border-slate-700/60">
        {modes.map(({ id, label, icon: Icon }) => {
          const active = viewMode === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setViewMode(id)}
              className={`flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md text-[11px] sm:text-xs font-medium transition-all ${
                active
                  ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40 shadow-sm'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span className={id === 'hybrid' ? 'hidden sm:inline' : ''}>{label}</span>
            </button>
          );
        })}
      </div>

      {/* Right Role Switch + KPI Pills & Actions */}
      <div className="flex items-center gap-1.5 sm:gap-2">
        {/* Operación vs Ingeniería Role Toggle */}
        <button
          type="button"
          onClick={() => setUserRole(userRole === 'engineering' ? 'operator' : 'engineering')}
          className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold transition ${
            userRole === 'operator'
              ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'
              : 'bg-sky-500/15 border-sky-400/40 text-sky-200'
          }`}
          title={
            userRole === 'operator'
              ? 'Modo Operación (sala de control sin herramientas de edición) — clic para pasar a Ingeniería'
              : 'Modo Ingeniería (Constructor, tags PLC y umbrales) — clic para pasar a Operación'
          }
        >
          {userRole === 'operator' ? (
            <>
              <Shield className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Operación</span>
            </>
          ) : (
            <>
              <Wrench className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Ingeniería</span>
            </>
          )}
        </button>

        <div className="hidden xl:flex items-center gap-1.5 font-mono text-xs">
          <span className="px-2.5 py-1 rounded-full glass-chip text-slate-200">
            COP <strong className="text-emerald-400">{cop.toFixed(2)}</strong>
          </span>
          <span className="px-2.5 py-1 rounded-full glass-chip text-slate-200 flex items-center gap-1">
            <Zap className="w-3 h-3 text-sky-400" />
            {totalKw.toFixed(0)} kW
          </span>
          <span
            className={`px-2.5 py-1 rounded-full glass-chip ${
              nh3Ppm > 15
                ? 'border-red-500/70 text-red-300 bg-red-950/60 animate-pulse'
                : 'text-slate-200'
            }`}
          >
            NH₃ <strong>{nh3Ppm.toFixed(0)} ppm</strong>
          </span>
        </div>

        {/* Scenario Simulator Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            className={`flex items-center gap-1 px-2 py-1 rounded-lg border text-xs font-medium transition-colors ${
              scenario !== 'optimal'
                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                : 'glass-chip text-slate-200 hover:border-sky-400/50'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Simular</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>

          {menuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setMenuOpen(false)} />
              <div className="absolute right-0 mt-1.5 w-64 rounded-xl glass-panel shadow-2xl p-1.5 z-50">
                <div className="px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Escenarios de Planta
                </div>
                {SCENARIOS.map((sc) => (
                  <button
                    key={sc.id}
                    type="button"
                    onClick={() => {
                      applyScenario(sc.id);
                      setMenuOpen(false);
                    }}
                    className={`w-full text-left px-2.5 py-2 rounded-lg transition-colors ${
                      scenario === sc.id ? 'bg-sky-500/20 text-sky-200' : 'hover:bg-slate-800/80 text-slate-200'
                    }`}
                  >
                    <div className="text-xs font-medium">{sc.label}</div>
                    <div className="text-[11px] text-slate-400">{sc.desc}</div>
                  </button>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Engineering Knowledge Catalog (including Studio preview blocks) */}
        <button
          type="button"
          onClick={() => usePlantStore.getState().setEngineeringGuideKey('studio_gas_cooler')}
          title="Guía de Ingeniería y Catálogo Studio (ⓘ)"
          className="hidden md:flex items-center gap-1 px-2 py-1 rounded-lg glass-chip text-xs text-sky-300 hover:text-sky-100 hover:border-sky-400/50"
        >
          <BookOpen className="w-3.5 h-3.5" />
          <span>Guía ⓘ</span>
        </button>

        {/* Command Palette Trigger */}
        <button
          type="button"
          onClick={() => setCmdOpen(true)}
          title="Buscar equipo o comando (⌘K)"
          className="hidden sm:flex items-center gap-1 px-2 py-1 rounded-lg glass-chip text-xs text-slate-300 hover:text-white hover:border-sky-400/50"
        >
          <Search className="w-3.5 h-3.5" />
          <kbd className="text-[10px] text-slate-400 font-mono">⌘K</kbd>
        </button>

        {/* Alarm Bell */}
        <button
          type="button"
          onClick={() => {
            setActiveTab('alarms');
            if (window.innerWidth < 1024) setMobileDrawerOpen(true);
          }}
          className="relative p-1.5 rounded-lg glass-chip text-slate-300 hover:text-white"
          title="Registro de alarmas ISA-18.2"
        >
          <Bell className="w-4 h-4" />
          {unackCount > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-500 text-[10px] font-bold text-white flex items-center justify-center">
              {unackCount}
            </span>
          )}
        </button>

        {/* Mobile Equipos / Panel Drawer Toggle (hidden in standalone Constructor / Optimizador) */}
        {viewMode !== 'constructor' && viewMode !== 'optimization' && (
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(!mobileDrawerOpen)}
            className="lg:hidden flex items-center gap-1 px-2 py-1 rounded-lg bg-sky-500/20 border border-sky-400/40 text-sky-200 text-xs font-medium"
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
