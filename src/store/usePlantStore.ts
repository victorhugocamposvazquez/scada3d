import { create } from 'zustand';
import { CAMERA_PRESETS, createInitialAssets, INITIAL_EVENTS } from '../data/defaultPlant';
import type {
  AlarmEvent,
  AlarmThresholds,
  AssetType,
  CameraPresetId,
  CameraTargetState,
  ChamberAsset,
  CompressorAsset,
  CondenserAsset,
  ControlMode,
  CoolingSystemType,
  CustomPipeConnection,
  GlbModelConfig,
  Lens3D,
  PipeKind,
  PlantAsset,
  PlantProject,
  PlcTagBinding,
  ScenarioId,
  SubsystemKey,
  UserRole,
  VesselAsset,
  ViewMode
} from '../types/scada';

export type InspectorTab = 'plant' | 'asset' | 'ai' | 'alarms';

interface PlantStoreState {
  projects: PlantProject[];
  activeProjectId: string;
  assets: PlantAsset[];
  customPipes: CustomPipeConnection[];
  events: AlarmEvent[];
  selectedId: string;
  hoveredId: string | null;

  userRole: UserRole;
  viewMode: ViewMode;
  lens3d: Lens3D;
  cinemaNight: boolean;
  cutaway: boolean;
  showPins3d: boolean;
  tourActive: boolean;

  pidShowTags: boolean;
  pidShowFlow: boolean;
  pidLight: boolean;
  pidLayer: 'realistic' | 'isa101' | 'thermal';
  engineeringGuideKey: string | null;

  activeTab: InspectorTab;
  subsystemFilter: 'all' | SubsystemKey;
  mobileSheetOpen: boolean;
  mobileSheetExpanded: boolean;
  mobileDrawerOpen: boolean;
  cmdOpen: boolean;

  scenario: ScenarioId;
  simTime: number;
  ambientTemp: number;
  nh3Ppm: number;
  cop: number;
  totalKw: number;
  highPressureBar: number;
  lowPressureBar: number;
  copHistory: number[];
  kwHistory: number[];

  cameraTarget: CameraTargetState;
  activePreset: CameraPresetId;

  // Runtime .glb overrides (loaded locally via Inspector dropzone or URL)
  glbOverrides: Record<string, GlbModelConfig>;

  // Actions
  selectAsset: (id: string, focus3d?: boolean, openMobileSheet?: boolean) => void;
  setHoveredId: (id: string | null) => void;
  setViewMode: (mode: ViewMode) => void;
  setLens3d: (lens: Lens3D) => void;
  toggleLighting: () => void;
  toggleCutaway: () => void;
  togglePins3d: () => void;
  toggleTour: () => void;
  togglePidTags: () => void;
  togglePidFlow: () => void;
  togglePidLight: () => void;
  setPidLayer: (layer: 'realistic' | 'isa101' | 'thermal') => void;
  setEngineeringGuideKey: (key: string | null) => void;
  setActiveTab: (tab: InspectorTab) => void;
  setSubsystemFilter: (f: 'all' | SubsystemKey) => void;
  setMobileSheet: (open: boolean, expanded?: boolean) => void;
  setMobileDrawerOpen: (open: boolean) => void;
  setCmdOpen: (open: boolean) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  focusAssetIn3D: (id: string) => void;

  // Controls
  toggleCompressorRun: (id: string) => void;
  setCompressorVfd: (id: string, vfd: number) => void;
  setChamberSetpoint: (id: string, sp: number) => void;
  toggleChamberDoor: (id: string) => void;
  toggleChamberDefrost: (id: string) => void;
  setCondenserFan: (id: string, fanVfd: number) => void;

  // Professional SCADA Role, HOA / LOTO, Alarm Limits & PLC Tag Binding
  setUserRole: (role: UserRole) => void;
  setAssetControlMode: (id: string, mode: ControlMode) => void;
  setAssetScadaConfig: (
    id: string,
    patch: { alarmLimits?: AlarmThresholds; plcBinding?: PlcTagBinding }
  ) => void;

  // Scenarios & AI
  applyScenario: (scenario: ScenarioId) => void;
  applyAiOptimization: () => void;
  ackAllAlarms: () => void;

  // GLB Runtime Override
  setGlbOverride: (assetId: string, config: GlbModelConfig | null) => void;

  // Constructor (2D <-> 3D Plant Builder)
  addAsset: (kind: AssetType, pos?: [number, number, number], preset?: string) => string;
  updateAssetLayout: (
    id: string,
    patch: {
      name?: string;
      zone?: string;
      pos?: [number, number, number];
      size?: [number, number, number];
      rotationY?: number;
      model?: string;
      refrigerant?: string;
      setpoint?: number;
    }
  ) => void;
  removeAsset: (id: string) => void;
  addCustomPipe: (fromId: string, toId: string, kind: PipeKind) => void;
  removeCustomPipe: (pipeId: string) => void;
  importPlantJson: (raw: string) => { ok: boolean; error?: string };
  resetPlantToDefault: () => void;

  // Multi-Installation / Project Management
  createProject: (meta: {
    name: string;
    client: string;
    location: string;
    systemType: CoolingSystemType;
    empty?: boolean;
  }) => string;
  switchProject: (projectId: string) => void;
  updateProjectMeta: (
    projectId: string,
    meta: Partial<Pick<PlantProject, 'name' | 'client' | 'location' | 'systemType'>>
  ) => void;
  deleteProject: (projectId: string) => void;

  // Simulation Tick (called at ~2Hz for React/UI + 60Hz animation uses simTime ref or store)
  tickSimulation: (dt: number) => void;
}

function nowStamp(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

const PROJECTS_STORAGE_KEY = 'scada3d_projects_v1';

function createDefaultDemoProject(): PlantProject {
  return {
    id: 'demo-nh3-co2',
    name: 'Planta Demo NH₃ / CO₂',
    client: 'Centiox Referencia',
    location: 'Nave Industrial Modelo',
    systemType: 'NH₃ / CO₂ Cascada',
    isDemo: true,
    assets: createInitialAssets(),
    customPipes: [],
    updatedAt: new Date().toISOString()
  };
}

function loadInitialProjects(): { projects: PlantProject[]; activeId: string } {
  const demo = createDefaultDemoProject();
  if (typeof window === 'undefined') return { projects: [demo], activeId: demo.id };
  try {
    const raw = window.localStorage.getItem(PROJECTS_STORAGE_KEY);
    if (!raw) return { projects: [demo], activeId: demo.id };
    const parsed = JSON.parse(raw) as { projects?: PlantProject[]; activeId?: string };
    if (!Array.isArray(parsed.projects) || parsed.projects.length === 0) {
      return { projects: [demo], activeId: demo.id };
    }
    const activeId = parsed.projects.some((p) => p.id === parsed.activeId)
      ? (parsed.activeId as string)
      : parsed.projects[0].id;
    return { projects: parsed.projects, activeId };
  } catch {
    return { projects: [demo], activeId: demo.id };
  }
}

function persistProjects(projects: PlantProject[], activeId: string) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify({ projects, activeId }));
  } catch {
    // ignore storage quota errors
  }
}

const INITIAL_PROJECTS_STATE = loadInitialProjects();
const INITIAL_ACTIVE_PROJECT =
  INITIAL_PROJECTS_STATE.projects.find((p) => p.id === INITIAL_PROJECTS_STATE.activeId) ??
  INITIAL_PROJECTS_STATE.projects[0];

let evtCounter = 10;

export const usePlantStore = create<PlantStoreState>((set, get) => ({
  projects: INITIAL_PROJECTS_STATE.projects,
  activeProjectId: INITIAL_ACTIVE_PROJECT.id,
  assets: INITIAL_ACTIVE_PROJECT.assets,
  customPipes: INITIAL_ACTIVE_PROJECT.customPipes,
  events: INITIAL_EVENTS,
  selectedId: INITIAL_ACTIVE_PROJECT.assets[0]?.id ?? '',
  hoveredId: null,

  userRole: 'engineering',
  viewMode: '3d',
  lens3d: 'realistic',
  cinemaNight: true,
  cutaway: true,
  showPins3d: true,
  tourActive: false,

  pidShowTags: true,
  pidShowFlow: true,
  pidLight: false,
  pidLayer: 'realistic',
  engineeringGuideKey: null,

  activeTab: 'asset',
  subsystemFilter: 'all',
  mobileSheetOpen: false,
  mobileSheetExpanded: false,
  mobileDrawerOpen: false,
  cmdOpen: false,

  scenario: 'optimal',
  simTime: 0,
  ambientTemp: 24.8,
  nh3Ppm: 0,
  cop: 4.18,
  totalKw: 184.2,
  highPressureBar: 11.4,
  lowPressureBar: 1.85,
  copHistory: [4.12, 4.15, 4.17, 4.16, 4.19, 4.18, 4.17, 4.18, 4.2, 4.18, 4.17, 4.18],
  kwHistory: [188, 186, 185, 184, 182, 184, 185, 184, 183, 184, 185, 184],

  cameraTarget: {
    position: CAMERA_PRESETS.overview.position,
    target: CAMERA_PRESETS.overview.target,
    nonce: 1
  },
  activePreset: 'overview',
  glbOverrides: {},

  selectAsset: (id, focus3d = false, openMobileSheet = true) => {
    const state = get();
    const asset = state.assets.find((a) => a.id === id);
    if (!asset) return;

    const patch: Partial<PlantStoreState> = {
      selectedId: id,
      activeTab: 'asset',
      mobileDrawerOpen: false
    };

    if (openMobileSheet) {
      patch.mobileSheetOpen = true;
    }

    if (focus3d) {
      const [ax, ay, az] = asset.pos;
      const dist = asset.type === 'chamber' || asset.type === 'tunnel' ? 7.6 : 4.8;
      patch.tourActive = false;
      patch.cameraTarget = {
        position: [ax + dist * 0.62, ay + dist * 0.44 + 1.1, az + dist * 0.72],
        target: [ax, ay + asset.size[1] * 0.48, az],
        nonce: state.cameraTarget.nonce + 1
      };
    }

    set(patch);
  },

  setHoveredId: (hoveredId) => set({ hoveredId }),
  setViewMode: (viewMode) => set({ viewMode }),
  setLens3d: (lens3d) => set({ lens3d }),
  toggleLighting: () => set((s) => ({ cinemaNight: !s.cinemaNight })),
  toggleCutaway: () => set((s) => ({ cutaway: !s.cutaway })),
  togglePins3d: () => set((s) => ({ showPins3d: !s.showPins3d })),
  toggleTour: () => set((s) => ({ tourActive: !s.tourActive })),
  togglePidTags: () => set((s) => ({ pidShowTags: !s.pidShowTags })),
  togglePidFlow: () => set((s) => ({ pidShowFlow: !s.pidShowFlow })),
  togglePidLight: () => set((s) => ({ pidLight: !s.pidLight })),
  setPidLayer: (pidLayer) => set({ pidLayer }),
  setEngineeringGuideKey: (engineeringGuideKey) => set({ engineeringGuideKey }),
  setActiveTab: (activeTab) => set({ activeTab }),
  setSubsystemFilter: (subsystemFilter) => set({ subsystemFilter }),

  setMobileSheet: (open, expanded) =>
    set((s) => ({
      mobileSheetOpen: open,
      mobileSheetExpanded: expanded !== undefined ? expanded : open ? s.mobileSheetExpanded : false,
      mobileDrawerOpen: open ? false : s.mobileDrawerOpen
    })),

  setMobileDrawerOpen: (open) =>
    set({
      mobileDrawerOpen: open,
      mobileSheetOpen: open ? false : get().mobileSheetOpen,
      activeTab: open ? 'plant' : get().activeTab
    }),

  setCmdOpen: (cmdOpen) => set({ cmdOpen }),

  setCameraPreset: (preset) => {
    const p = CAMERA_PRESETS[preset];
    set((s) => ({
      activePreset: preset,
      tourActive: false,
      cameraTarget: {
        position: p.position,
        target: p.target,
        nonce: s.cameraTarget.nonce + 1
      }
    }));
  },

  focusAssetIn3D: (id) => {
    get().selectAsset(id, true, false);
  },

  toggleCompressorRun: (id) =>
    set((s) => {
      const target = s.assets.find((a) => a.id === id && a.type === 'compressor') as CompressorAsset | undefined;
      if (!target || target.controlMode === 'loto') return s;
      const nextRunning = !target.running;
      const evt: AlarmEvent = {
        id: `EVT-${++evtCounter}`,
        timestamp: nowStamp(),
        severity: nextRunning ? 'info' : 'warn',
        assetId: id,
        message: nextRunning ? `Operador arrancó ${id}` : `Paro controlado ejecutado en ${id}`,
        ack: true
      };
      return {
        assets: s.assets.map((a) =>
          a.id === id && a.type === 'compressor'
            ? { ...a, running: nextRunning, vfd: nextRunning ? Math.max(45, a.vfd) : 0 }
            : a
        ),
        events: [evt, ...s.events].slice(0, 40)
      };
    }),

  setCompressorVfd: (id, vfd) =>
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id && a.type === 'compressor' && a.controlMode !== 'loto'
          ? { ...a, vfd, running: vfd > 0 }
          : a
      )
    })),

  setChamberSetpoint: (id, setpoint) =>
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id && (a.type === 'chamber' || a.type === 'tunnel')
          ? { ...a, setpoint }
          : a
      )
    })),

  toggleChamberDoor: (id) =>
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id && (a.type === 'chamber' || a.type === 'tunnel')
          ? { ...a, doorOpen: !a.doorOpen }
          : a
      )
    })),

  toggleChamberDefrost: (id) =>
    set((s) => {
      const target = s.assets.find((a) => a.id === id && (a.type === 'chamber' || a.type === 'tunnel')) as
        | ChamberAsset
        | undefined;
      if (!target || target.controlMode === 'loto') return s;
      const nextDef = !target.defrost;
      const evt: AlarmEvent = {
        id: `EVT-${++evtCounter}`,
        timestamp: nowStamp(),
        severity: 'info',
        assetId: id,
        message: nextDef ? `Desescarche forzado iniciado en ${id}` : `Desescarche finalizado en ${id}`,
        ack: true
      };
      return {
        assets: s.assets.map((a) =>
          a.id === id && (a.type === 'chamber' || a.type === 'tunnel')
            ? { ...a, defrost: nextDef }
            : a
        ),
        events: [evt, ...s.events].slice(0, 40)
      };
    }),

  setCondenserFan: (id, fanVfd) =>
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id && a.type === 'condenser' && a.controlMode !== 'loto'
          ? { ...a, fanVfd, running: fanVfd > 0 }
          : a
      )
    })),

  setUserRole: (role) =>
    set((s) => ({
      userRole: role,
      viewMode: role === 'operator' && s.viewMode === 'constructor' ? '3d' : s.viewMode
    })),

  setAssetControlMode: (id, mode) =>
    set((s) => {
      const nextAssets = s.assets.map((a) => {
        if (a.id !== id) return a;
        if (mode === 'loto') {
          if (a.type === 'compressor') return { ...a, controlMode: mode, running: false, vfd: 0 };
          if (a.type === 'condenser') return { ...a, controlMode: mode, running: false, fanVfd: 0 };
          if (a.type === 'chamber' || a.type === 'tunnel') return { ...a, controlMode: mode, evapFansPct: 0 };
          return { ...a, controlMode: mode, pumpRunning: false };
        }
        return { ...a, controlMode: mode };
      });
      const label =
        mode === 'loto'
          ? `LOTO ACTIVADO · ${id} bloqueado para mantenimiento`
          : mode === 'manual'
            ? `HOA · ${id} pasado a control MANUAL`
            : `HOA · ${id} devuelto a AUTOMÁTICO (PLC)`;
      const evt: AlarmEvent = {
        id: `EVT-${++evtCounter}`,
        timestamp: nowStamp(),
        severity: mode === 'loto' ? 'warn' : 'info',
        assetId: id,
        message: label,
        ack: true
      };
      const nextProjects = s.projects.map((p) =>
        p.id === s.activeProjectId ? { ...p, assets: nextAssets, updatedAt: new Date().toISOString() } : p
      );
      persistProjects(nextProjects, s.activeProjectId);
      return {
        assets: nextAssets,
        projects: nextProjects,
        events: [evt, ...s.events].slice(0, 40)
      };
    }),

  setAssetScadaConfig: (id, patch) =>
    set((s) => {
      const nextAssets = s.assets.map((a) => (a.id === id ? { ...a, ...patch } : a));
      const nextProjects = s.projects.map((p) =>
        p.id === s.activeProjectId ? { ...p, assets: nextAssets, updatedAt: new Date().toISOString() } : p
      );
      persistProjects(nextProjects, s.activeProjectId);
      return { assets: nextAssets, projects: nextProjects };
    }),

  applyScenario: (scenario) => {
    const state = get();
    const newEvents: AlarmEvent[] = [...state.events];
    const pushEvt = (severity: 'info' | 'warn' | 'error', assetId: string, message: string) => {
      evtCounter += 1;
      newEvents.unshift({
        id: `evt-${evtCounter}`,
        timestamp: nowStamp(),
        severity,
        assetId,
        message,
        ack: false
      });
    };

    const primaryChamber =
      state.assets.find((a) => a.id === 'CAM-01' && a.type === 'chamber') ??
      state.assets.find((a) => a.type === 'chamber' || a.type === 'tunnel');
    const primaryCondenser =
      state.assets.find((a) => a.id === 'COND-01' && a.type === 'condenser') ??
      state.assets.find((a) => a.type === 'condenser');
    const primaryComp =
      state.assets.find((a) => a.id === 'COMP-01' && a.type === 'compressor') ??
      state.assets.find((a) => a.type === 'compressor');
    const primaryVessel =
      state.assets.find((a) => a.id === 'SEP-01' && a.type === 'vessel') ??
      state.assets.find((a) => a.type === 'vessel');

    const nextAssets: PlantAsset[] = state.assets.map((a) => {
      if (scenario === 'optimal') {
        if (a.type === 'chamber' || a.type === 'tunnel') {
          return { ...a, doorOpen: false, defrost: false, status: 'ok' };
        }
        if (a.type === 'condenser') {
          return { ...a, foulingPct: 7, fanVfd: 64, running: true, status: 'ok' };
        }
        if (a.type === 'compressor') {
          return {
            ...a,
            running: true,
            vfd: a.id === 'COMP-01' ? 72 : a.id === 'COMP-02' ? 64 : 58,
            status: 'ok'
          };
        }
        return { ...a, status: 'ok' };
      }

      if (scenario === 'door_open') {
        if (primaryChamber && a.id === primaryChamber.id && (a.type === 'chamber' || a.type === 'tunnel')) {
          return { ...a, doorOpen: true, temp: Number((a.setpoint + 4.6).toFixed(1)), status: 'warn' };
        }
        if (primaryComp && a.id === primaryComp.id && a.type === 'compressor') {
          return { ...a, vfd: 94, running: true, status: 'ok' };
        }
        return a;
      }

      if (scenario === 'high_head') {
        if (primaryCondenser && a.id === primaryCondenser.id && a.type === 'condenser') {
          return { ...a, foulingPct: 48, fanVfd: 100, outletTemp: 39.2, status: 'warn' };
        }
        if (a.type === 'compressor' && a.id !== 'COMP-03') {
          return { ...a, dischargeBar: 15.8, dischargeTemp: 94.5, vfd: 92, status: 'warn' };
        }
        return a;
      }

      // nh3_leak
      if (primaryComp && a.id === primaryComp.id && a.type === 'compressor') {
        return { ...a, status: 'error', running: false, vfd: 0 };
      }
      if (primaryVessel && a.id === primaryVessel.id && a.type === 'vessel') {
        return { ...a, status: 'warn' };
      }
      return a;
    });

    if (scenario === 'optimal') {
      pushEvt('info', primaryComp?.id ?? 'PLANTA', 'Restaurado modo Operación Nominal. Parámetros estables.');
    } else if (scenario === 'door_open') {
      pushEvt(
        'warn',
        primaryChamber?.id ?? 'CAM-01',
        'Puerta corredera abierta > 4 min. Infiltración térmica detectada.'
      );
    } else if (scenario === 'high_head') {
      pushEvt(
        'warn',
        primaryCondenser?.id ?? 'COND-01',
        'Alta presión de condensación (15.8 bar). Posible ensuciamiento en haz tubular.'
      );
    } else if (scenario === 'nh3_leak') {
      pushEvt(
        'error',
        primaryComp?.id ?? 'COMP-01',
        'ALARMA CRÍTICA: Sensor NH₃ Sala de Máquinas en 38 ppm. Enclavamiento de paro y extracción.'
      );
    }

    const focusId =
      scenario === 'door_open'
        ? primaryChamber?.id ?? null
        : scenario === 'high_head'
          ? primaryCondenser?.id ?? null
          : scenario === 'nh3_leak'
            ? primaryComp?.id ?? null
            : null;

    set({
      scenario,
      assets: nextAssets,
      events: newEvents.slice(0, 30),
      nh3Ppm: scenario === 'nh3_leak' ? 38 : 0,
      highPressureBar: scenario === 'high_head' ? 15.8 : 11.4
    });

    if (focusId) {
      get().selectAsset(focusId, true, false);
    }
  },

  applyAiOptimization: () => {
    get().applyScenario('optimal');
    set((s) => ({
      assets: s.assets.map((a) =>
        a.type === 'compressor'
          ? { ...a, running: true, vfd: a.id === 'COMP-01' ? 68 : a.id === 'COMP-02' ? 62 : 55, status: 'ok' }
          : a
      ),
      cop: 4.34
    }));
  },

  ackAllAlarms: () =>
    set((s) => ({
      events: s.events.map((e) => ({ ...e, ack: true }))
    })),

  setGlbOverride: (assetId, config) =>
    set((s) => {
      const next = { ...s.glbOverrides };
      if (config) {
        next[assetId] = config;
      } else {
        const prev = next[assetId];
        if (prev?.url.startsWith('blob:')) URL.revokeObjectURL(prev.url);
        delete next[assetId];
      }
      return { glbOverrides: next };
    }),

  addAsset: (kind, pos, preset) => {
    const state = get();
    const prefixMap: Record<AssetType, string> = {
      compressor: preset === 'glycol_skid' ? 'GLI' : 'COMP',
      vessel: preset === 'plate_hx' ? 'HX' : 'SEP',
      condenser: preset === 'gas_cooler_co2' ? 'GC' : 'COND',
      chamber: preset === 'loading_dock' ? 'MUE' : 'CAM',
      tunnel: 'TUN'
    };
    const prefix = prefixMap[kind];
    let n = 1;
    while (state.assets.some((a) => a.id === `${prefix}-${String(n).padStart(2, '0')}`)) {
      n++;
    }
    const id = `${prefix}-${String(n).padStart(2, '0')}`;
    const offsetIdx = state.assets.length % 5;
    const defaultPos: [number, number, number] = pos ?? [
      Number((-6 + offsetIdx * 2.5).toFixed(1)),
      0,
      Number((kind === 'condenser' ? -6 : kind === 'chamber' || kind === 'tunnel' ? 4 : -1.5).toFixed(1))
    ];

    let created: PlantAsset;
    if (kind === 'compressor') {
      const isGlycol = preset === 'glycol_skid';
      created = {
        id,
        tag: id,
        name: isGlycol ? `Skid Glicol ${id}` : `Compresor Tornillo ${id}`,
        zone: 'Sala de Máquinas',
        subsystem: 'compressors',
        type: 'compressor',
        catalogPreset: preset,
        model: isGlycol ? 'Central Glicol Doble Bomba' : 'Mycom N200VLD',
        refrigerant: isGlycol ? 'Propilenglicol 35%' : 'NH₃ (R-717)',
        status: 'ok',
        pos: defaultPos,
        size: isGlycol ? [3.0, 1.6, 1.6] : [3.4, 1.8, 1.8],
        rotationY: 0,
        history: [62, 63, 62, 64, 63, 64, 65, 64, 63, 64, 64, 64],
        running: true,
        vfd: isGlycol ? 70 : 64,
        powerKw: isGlycol ? 22 : 68,
        suctionBar: isGlycol ? 2.4 : 1.85,
        dischargeBar: isGlycol ? 4.2 : 11.4,
        dischargeTemp: isGlycol ? -6 : 74,
        oilTemp: isGlycol ? 32 : 49,
        hours: 120
      };
    } else if (kind === 'vessel') {
      const isHx = preset === 'plate_hx';
      created = {
        id,
        tag: id,
        name: isHx ? `Intercambiador Placas ${id}` : `Separador / Recipiente ${id}`,
        zone: 'Sala de Máquinas',
        subsystem: 'vessels',
        type: 'vessel',
        catalogPreset: preset,
        model: isHx ? 'Alfa Laval Cascada NH₃/CO₂' : 'ASME VIII Div.1',
        refrigerant: isHx ? 'NH₃ / CO₂ Cascada' : 'NH₃ (R-717)',
        status: 'ok',
        pos: defaultPos,
        size: isHx ? [1.8, 2.0, 2.2] : [2.2, 2.2, 3.8],
        rotationY: 0,
        history: [56, 56, 57, 56, 56, 57, 56, 56, 56, 56, 56, 56],
        levelPct: isHx ? 72 : 56,
        pressureBar: isHx ? 28.4 : 1.85,
        temp: isHx ? -8.5 : -18.5,
        pumpRunning: true
      };
    } else if (kind === 'condenser') {
      const isGc = preset === 'gas_cooler_co2';
      created = {
        id,
        tag: id,
        name: isGc ? `Gas Cooler CO₂ ${id}` : `Condensador Evaporativo ${id}`,
        zone: 'Cubierta Condensadores',
        subsystem: 'condensers',
        type: 'condenser',
        catalogPreset: preset,
        model: isGc ? 'Güntner V-Shape CO₂ 120bar' : 'BAC VXC-480',
        refrigerant: isGc ? 'CO₂ (R-744)' : 'NH₃ (R-717)',
        status: 'ok',
        pos: defaultPos,
        size: [3.8, 2.8, 2.5],
        rotationY: 0,
        history: [29.8, 29.9, 30.0, 29.8, 29.9, 30.1, 30.0, 29.9, 30.0, 30.0, 29.9, 30.0],
        running: true,
        fanVfd: 72,
        outletTemp: isGc ? 32.5 : 30.0,
        approachK: isGc ? 3.2 : 4.5,
        foulingPct: 6,
        sprayPumpOn: !isGc
      };
    } else if (kind === 'tunnel') {
      created = {
        id,
        tag: id,
        name: `Túnel Congelación ${id}`,
        zone: 'Zona Cámaras',
        subsystem: 'chambers',
        type: 'tunnel',
        catalogPreset: preset,
        model: 'Blast Freezer -38°C',
        refrigerant: 'CO₂ / NH₃',
        status: 'ok',
        pos: defaultPos,
        size: [10.4, 3.2, 3.4],
        rotationY: 0,
        history: [-38.0, -37.9, -38.1, -38.0, -37.8, -38.0, -38.1, -38.0, -37.9, -38.0, -38.0, -38.0],
        temp: -38.0,
        setpoint: -38.0,
        humidity: 78,
        doorOpen: false,
        defrost: false,
        evapFansPct: 95
      };
    } else {
      const isChiller = preset === 'chiller_room';
      const isDock = preset === 'loading_dock';
      const sp = isDock ? 4.0 : isChiller ? 2.0 : -22.0;
      created = {
        id,
        tag: id,
        name: isDock
          ? `Muelle / Antecámara ${id}`
          : isChiller
            ? `Cámara Conservación ${id}`
            : `Cámara Congelado ${id}`,
        zone: 'Zona Cámaras',
        subsystem: 'chambers',
        type: 'chamber',
        catalogPreset: preset,
        model: isDock ? 'Muelle Isotermo +4°C' : isChiller ? 'Panel PIR 100mm' : 'Panel PIR 180mm',
        refrigerant: isDock || isChiller ? 'Glicol / CO₂ MT' : 'NH₃ Bombeado',
        status: 'ok',
        pos: defaultPos,
        size: isDock ? [6.0, 3.1, 3.6] : [4.8, 3.1, 4.4],
        rotationY: 0,
        history: Array(12).fill(sp),
        temp: sp,
        setpoint: sp,
        humidity: isChiller || isDock ? 72 : 86,
        doorOpen: false,
        defrost: false,
        evapFansPct: 85
      };
    }

    set((s) => {
      const nextAssets = [...s.assets, created];
      const nextProjects = s.projects.map((p) =>
        p.id === s.activeProjectId
          ? { ...p, assets: nextAssets, updatedAt: new Date().toISOString() }
          : p
      );
      persistProjects(nextProjects, s.activeProjectId);
      return {
        assets: nextAssets,
        projects: nextProjects,
        selectedId: id
      };
    });
    return id;
  },

  updateAssetLayout: (id, patch) =>
    set((s) => {
      const nextAssets = s.assets.map((a) => {
        if (a.id !== id) return a;
        const { setpoint, ...rest } = patch;
        if (setpoint !== undefined && (a.type === 'chamber' || a.type === 'tunnel')) {
          return { ...a, ...rest, setpoint, temp: setpoint };
        }
        return { ...a, ...rest };
      });
      const nextProjects = s.projects.map((p) =>
        p.id === s.activeProjectId
          ? { ...p, assets: nextAssets, updatedAt: new Date().toISOString() }
          : p
      );
      persistProjects(nextProjects, s.activeProjectId);
      return { assets: nextAssets, projects: nextProjects };
    }),

  removeAsset: (id) =>
    set((s) => {
      const nextAssets = s.assets.filter((a) => a.id !== id);
      const nextPipes = s.customPipes.filter((p) => p.fromId !== id && p.toId !== id);
      const nextSelected = s.selectedId === id ? (nextAssets[0]?.id ?? '') : s.selectedId;
      const nextProjects = s.projects.map((p) =>
        p.id === s.activeProjectId
          ? { ...p, assets: nextAssets, customPipes: nextPipes, updatedAt: new Date().toISOString() }
          : p
      );
      persistProjects(nextProjects, s.activeProjectId);
      return {
        assets: nextAssets,
        customPipes: nextPipes,
        projects: nextProjects,
        selectedId: nextSelected
      };
    }),

  addCustomPipe: (fromId, toId, kind) =>
    set((s) => {
      if (fromId === toId) return s;
      const exists = s.customPipes.some(
        (p) =>
          ((p.fromId === fromId && p.toId === toId) || (p.fromId === toId && p.toId === fromId)) &&
          p.kind === kind
      );
      if (exists) return s;
      const nextPipes = [
        ...s.customPipes,
        { id: `PIPE-${Date.now()}-${Math.floor(Math.random() * 999)}`, fromId, toId, kind }
      ];
      const nextProjects = s.projects.map((p) =>
        p.id === s.activeProjectId
          ? { ...p, customPipes: nextPipes, updatedAt: new Date().toISOString() }
          : p
      );
      persistProjects(nextProjects, s.activeProjectId);
      return { customPipes: nextPipes, projects: nextProjects };
    }),

  removeCustomPipe: (pipeId) =>
    set((s) => {
      const nextPipes = s.customPipes.filter((p) => p.id !== pipeId);
      const nextProjects = s.projects.map((p) =>
        p.id === s.activeProjectId
          ? { ...p, customPipes: nextPipes, updatedAt: new Date().toISOString() }
          : p
      );
      persistProjects(nextProjects, s.activeProjectId);
      return { customPipes: nextPipes, projects: nextProjects };
    }),

  importPlantJson: (raw) => {
    try {
      const parsed = JSON.parse(raw) as { assets?: PlantAsset[]; customPipes?: CustomPipeConnection[] };
      if (!Array.isArray(parsed.assets)) {
        return { ok: false, error: 'El JSON debe incluir un array "assets".' };
      }
      const nextAssets = parsed.assets;
      const nextPipes = Array.isArray(parsed.customPipes) ? parsed.customPipes : [];
      set((s) => {
        const nextProjects = s.projects.map((p) =>
          p.id === s.activeProjectId
            ? { ...p, assets: nextAssets, customPipes: nextPipes, updatedAt: new Date().toISOString() }
            : p
        );
        persistProjects(nextProjects, s.activeProjectId);
        return {
          assets: nextAssets,
          customPipes: nextPipes,
          projects: nextProjects,
          selectedId: nextAssets[0]?.id ?? ''
        };
      });
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : 'JSON inválido' };
    }
  },

  resetPlantToDefault: () => {
    const initial = createInitialAssets();
    set((s) => {
      const active = s.projects.find((p) => p.id === s.activeProjectId);
      const nextAssets = active?.isDemo ? initial : [];
      const nextProjects = s.projects.map((p) =>
        p.id === s.activeProjectId
          ? { ...p, assets: nextAssets, customPipes: [], updatedAt: new Date().toISOString() }
          : p
      );
      persistProjects(nextProjects, s.activeProjectId);
      return {
        assets: nextAssets,
        customPipes: [],
        projects: nextProjects,
        selectedId: nextAssets[0]?.id ?? '',
        scenario: 'optimal'
      };
    });
  },

  createProject: ({ name, client, location, systemType, empty = true }) => {
    const id = `proj-${Date.now()}`;
    const proj: PlantProject = {
      id,
      name: name.trim() || 'Nueva Instalación',
      client: client.trim() || 'Cliente Industrial',
      location: location.trim() || 'Sin ubicación',
      systemType,
      isDemo: !empty,
      assets: empty ? [] : createInitialAssets(),
      customPipes: [],
      updatedAt: new Date().toISOString()
    };
    set((s) => {
      const nextProjects = [...s.projects, proj];
      persistProjects(nextProjects, id);
      return {
        projects: nextProjects,
        activeProjectId: id,
        assets: proj.assets,
        customPipes: [],
        selectedId: proj.assets[0]?.id ?? '',
        scenario: 'optimal'
      };
    });
    return id;
  },

  switchProject: (projectId) =>
    set((s) => {
      const target = s.projects.find((p) => p.id === projectId);
      if (!target) return s;
      persistProjects(s.projects, target.id);
      return {
        activeProjectId: target.id,
        assets: target.assets,
        customPipes: target.customPipes,
        selectedId: target.assets[0]?.id ?? '',
        scenario: 'optimal'
      };
    }),

  updateProjectMeta: (projectId, meta) =>
    set((s) => {
      const nextProjects = s.projects.map((p) =>
        p.id === projectId ? { ...p, ...meta, updatedAt: new Date().toISOString() } : p
      );
      persistProjects(nextProjects, s.activeProjectId);
      return { projects: nextProjects };
    }),

  deleteProject: (projectId) =>
    set((s) => {
      if (s.projects.length <= 1) return s;
      const nextProjects = s.projects.filter((p) => p.id !== projectId);
      const nextActive =
        s.activeProjectId === projectId ? nextProjects[0] : s.projects.find((p) => p.id === s.activeProjectId) ?? nextProjects[0];
      persistProjects(nextProjects, nextActive.id);
      return {
        projects: nextProjects,
        activeProjectId: nextActive.id,
        assets: nextActive.assets,
        customPipes: nextActive.customPipes,
        selectedId: nextActive.assets[0]?.id ?? ''
      };
    }),

  tickSimulation: (dt) => {
    const s = get();
    const simTime = s.simTime + dt;
    const wave = Math.sin(simTime * 0.7);

    // 1) Condenser heat-rejection state drives condensing head pressure realistically
    const condensers = s.assets.filter((a): a is CondenserAsset => a.type === 'condenser');
    const avgFanPct =
      condensers.length > 0
        ? condensers.reduce((acc, cd) => acc + (cd.running ? cd.fanVfd : 0), 0) / condensers.length
        : 65;
    const avgFouling =
      condensers.length > 0
        ? condensers.reduce((acc, cd) => acc + cd.foulingPct, 0) / condensers.length
        : 7;

    const anyDoorOpen = s.assets.some(
      (a) => (a.type === 'chamber' || a.type === 'tunnel') && a.doorOpen
    );

    const baseHeadBar =
      11.4 +
      (64 - avgFanPct) * 0.048 + // dropping fan VFD raises head pressure realistically
      Math.max(0, avgFouling - 8) * 0.095 + // tube fouling raises condensing pressure
      (anyDoorOpen ? 0.9 : 0) +
      (s.scenario === 'high_head' ? 2.1 : 0);

    const targetHighBar = Math.max(9.2, Math.min(18.5, baseHeadBar + wave * 0.14));
    const highPressureBar = s.highPressureBar + (targetHighBar - s.highPressureBar) * Math.min(1, dt * 1.4);
    const lowPressureBar = 1.85 + Math.cos(simTime * 0.5) * 0.04;
    const nh3Ppm =
      s.scenario === 'nh3_leak' ? 36 + Math.sin(simTime * 2.2) * 4.5 : Math.max(0, s.nh3Ppm - dt * 10);

    const runningComps = s.assets.filter(
      (a): a is CompressorAsset => a.type === 'compressor' && a.running && a.vfd > 0
    );
    const hasCooling = runningComps.length > 0;

    // 2) Condensing penalty (~2.8% COP loss per °C above nominal 29 °C / ~11.4 bar)
    const headPenaltyRatio = 1 + Math.max(0, highPressureBar - 11.4) * 0.065;
    let totalKw = hasCooling ? 12.5 : 3.2; // auxiliaries & controls
    let coolingCapacityKw = 0;

    const nextAssets: PlantAsset[] = s.assets.map((a) => {
      if (a.type === 'compressor') {
        const c = a as CompressorAsset;
        const isCo2LowStage =
          c.id === 'COMP-03' ||
          c.refrigerant.includes('CO₂') ||
          c.refrigerant.includes('744');
        const baseMax = isCo2LowStage ? 74 : 110;
        const headMult = isCo2LowStage ? 1 : 1 + Math.max(0, highPressureBar - 11.4) * 0.052;
        const kw = c.running ? baseMax * (0.22 + 0.78 * (c.vfd / 100)) * headMult : 0.3;
        totalKw += kw;

        if (c.running) {
          // Authentic industrial screw COP at nominal (-24°C / +29°C) ≈ 4.15–4.35, drops with head pressure
          const nominalCompCop = isCo2LowStage ? 3.55 : 4.45;
          const vfdEff = 0.94 + Math.sin(Math.min(1, c.vfd / 100) * Math.PI) * 0.08;
          coolingCapacityKw += (kw / headPenaltyRatio) * nominalCompCop * vfdEff;
        }

        const dBar = isCo2LowStage ? 4.8 + wave * 0.08 : highPressureBar;
        const dTemp = c.running
          ? isCo2LowStage
            ? 58 + (c.vfd - 55) * 0.14
            : 72 + (dBar - 11.4) * 3.8 + (c.vfd - 60) * 0.14
          : 25;
        const oilTemp = c.running ? 46 + (c.vfd / 100) * 4.5 : 24;
        const nextStatus =
          s.scenario === 'nh3_leak' && c.status === 'error'
            ? 'error'
            : dBar > 14.5
              ? 'warn'
              : 'ok';
        return {
          ...c,
          powerKw: Number(kw.toFixed(1)),
          suctionBar: Number((isCo2LowStage ? 1.12 : lowPressureBar).toFixed(2)),
          dischargeBar: Number(dBar.toFixed(2)),
          dischargeTemp: Number(dTemp.toFixed(1)),
          oilTemp: Number(oilTemp.toFixed(1)),
          status: nextStatus,
          history: [...c.history.slice(1), Number(kw.toFixed(1))]
        };
      }

      if (a.type === 'condenser') {
        const cd = a as CondenserAsset;
        const fanKw = cd.running ? 10.5 * Math.pow(cd.fanVfd / 100, 2.3) : 0;
        totalKw += fanKw;
        const fanDelta = cd.running ? (60 - cd.fanVfd) * 0.065 : 8.5;
        const targetOut = s.ambientTemp + 3.6 + cd.foulingPct * 0.2 + fanDelta;
        const outletTemp = cd.outletTemp + (targetOut - cd.outletTemp) * Math.min(1, dt * 0.9);
        const status = cd.foulingPct > 30 || outletTemp > 36 || !cd.running ? 'warn' : 'ok';
        return {
          ...cd,
          outletTemp: Number(outletTemp.toFixed(1)),
          approachK: Number(Math.max(2.1, outletTemp - s.ambientTemp).toFixed(1)),
          status,
          history: [...cd.history.slice(1), Number(outletTemp.toFixed(1))]
        };
      }

      if (a.type === 'vessel') {
        const v = a as VesselAsset;
        const isSep = v.id.startsWith('SEP');
        const drift = Math.sin(simTime * 0.4 + (isSep ? 0 : 1.7)) * 1.1;
        const lvl = Math.max(15, Math.min(88, (isSep ? 64 : 52) + drift));
        const pBar = isSep ? lowPressureBar : highPressureBar;
        return {
          ...v,
          levelPct: Number(lvl.toFixed(1)),
          pressureBar: Number(pBar.toFixed(2)),
          status: s.scenario === 'nh3_leak' && isSep ? 'warn' : 'ok',
          history: [...v.history.slice(1), Number(lvl.toFixed(1))]
        };
      }

      const ch = a as ChamberAsset;
      const targetTemp = ch.doorOpen
        ? ch.setpoint + 7.2
        : ch.defrost
          ? ch.setpoint + 5.5
          : !hasCooling || ch.controlMode === 'loto'
            ? Math.min(14, ch.temp + 0.35) // gentle thermal drift warmer if plant is off / LOTO
            : ch.setpoint + Math.sin(simTime * 0.35 + ch.pos[0]) * 0.22;
      const temp = ch.temp + (targetTemp - ch.temp) * Math.min(1, dt * 0.28);
      const status = ch.doorOpen || temp > ch.setpoint + 2.5 ? 'warn' : 'ok';
      return {
        ...ch,
        temp: Number(temp.toFixed(1)),
        status,
        history: [...ch.history.slice(1), Number(temp.toFixed(1))]
      };
    });

    const rawCop = hasCooling ? coolingCapacityKw / Math.max(10, totalKw) : 0;
    const cop = hasCooling ? Math.max(1.8, Math.min(5.0, rawCop)) : 0;

    set({
      simTime,
      assets: nextAssets,
      highPressureBar: Number(highPressureBar.toFixed(2)),
      lowPressureBar: Number(lowPressureBar.toFixed(2)),
      nh3Ppm: Number(nh3Ppm.toFixed(1)),
      totalKw: Number(totalKw.toFixed(1)),
      cop: Number(cop.toFixed(2)),
      copHistory: [...s.copHistory.slice(1), Number(cop.toFixed(2))],
      kwHistory: [...s.kwHistory.slice(1), Number(totalKw.toFixed(1))]
    });
  }
}));
