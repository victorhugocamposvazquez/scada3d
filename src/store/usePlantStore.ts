import { create } from 'zustand';
import { CAMERA_PRESETS, createInitialAssets, INITIAL_EVENTS } from '../data/defaultPlant';
import type {
  AlarmEvent,
  CameraPresetId,
  CameraTargetState,
  ChamberAsset,
  CompressorAsset,
  CondenserAsset,
  GlbModelConfig,
  Lens3D,
  PlantAsset,
  ScenarioId,
  SubsystemKey,
  VesselAsset,
  ViewMode
} from '../types/scada';

export type InspectorTab = 'plant' | 'asset' | 'ai' | 'alarms';

interface PlantStoreState {
  assets: PlantAsset[];
  events: AlarmEvent[];
  selectedId: string;
  hoveredId: string | null;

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

  // Scenarios & AI
  applyScenario: (scenario: ScenarioId) => void;
  applyAiOptimization: () => void;
  ackAllAlarms: () => void;

  // GLB Runtime Override
  setGlbOverride: (assetId: string, config: GlbModelConfig | null) => void;

  // Simulation Tick (called at ~2Hz for React/UI + 60Hz animation uses simTime ref or store)
  tickSimulation: (dt: number) => void;
}

function nowStamp(): string {
  const d = new Date();
  return d.toTimeString().slice(0, 8);
}

let evtCounter = 10;

export const usePlantStore = create<PlantStoreState>((set, get) => ({
  assets: createInitialAssets(),
  events: INITIAL_EVENTS,
  selectedId: 'COMP-01',
  hoveredId: null,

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
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id && a.type === 'compressor'
          ? { ...a, running: !a.running, vfd: !a.running ? Math.max(45, a.vfd) : 0 }
          : a
      )
    })),

  setCompressorVfd: (id, vfd) =>
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id && a.type === 'compressor'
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
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id && (a.type === 'chamber' || a.type === 'tunnel')
          ? { ...a, defrost: !a.defrost }
          : a
      )
    })),

  setCondenserFan: (id, fanVfd) =>
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id && a.type === 'condenser'
          ? { ...a, fanVfd, running: fanVfd > 0 }
          : a
      )
    })),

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

    const nextAssets: PlantAsset[] = state.assets.map((a) => {
      if (scenario === 'optimal') {
        if (a.type === 'chamber' || a.type === 'tunnel') {
          return { ...a, doorOpen: false, defrost: false, status: 'ok' };
        }
        if (a.type === 'condenser') {
          return { ...a, foulingPct: 7, fanVfd: 64, running: true, status: 'ok' };
        }
        if (a.type === 'compressor') {
          return { ...a, running: true, vfd: a.id === 'COMP-01' ? 72 : a.id === 'COMP-02' ? 64 : 58, status: 'ok' };
        }
        return { ...a, status: 'ok' };
      }

      if (scenario === 'door_open') {
        if (a.id === 'CAM-01' && a.type === 'chamber') {
          return { ...a, doorOpen: true, temp: -17.4, status: 'warn' };
        }
        if (a.id === 'COMP-01' && a.type === 'compressor') {
          return { ...a, vfd: 94, running: true, status: 'ok' };
        }
        return a;
      }

      if (scenario === 'high_head') {
        if (a.id === 'COND-01' && a.type === 'condenser') {
          return { ...a, foulingPct: 48, fanVfd: 100, outletTemp: 39.2, status: 'warn' };
        }
        if (a.type === 'compressor' && a.id !== 'COMP-03') {
          return { ...a, dischargeBar: 15.8, dischargeTemp: 94.5, vfd: 92, status: 'warn' };
        }
        return a;
      }

      // nh3_leak
      if (a.id === 'COMP-01' && a.type === 'compressor') {
        return { ...a, status: 'error', running: false, vfd: 0 };
      }
      if (a.id === 'SEP-01' && a.type === 'vessel') {
        return { ...a, status: 'warn' };
      }
      return a;
    });

    if (scenario === 'optimal') {
      pushEvt('info', 'COMP-01', 'Restaurado modo Operación Nominal IA. Parámetros estables.');
    } else if (scenario === 'door_open') {
      pushEvt('warn', 'CAM-01', 'Puerta corredera abierta > 4 min. Infiltración térmica detectada.');
    } else if (scenario === 'high_head') {
      pushEvt('warn', 'COND-01', 'Alta presión de condensación (15.8 bar). Posible ensuciamiento en haz tubular.');
    } else if (scenario === 'nh3_leak') {
      pushEvt('error', 'COMP-01', 'ALARMA CRÍTICA: Sensor NH₃ Sala de Máquinas en 38 ppm. Enclavamiento de paro y extracción.');
    }

    const focusId =
      scenario === 'door_open'
        ? 'CAM-01'
        : scenario === 'high_head'
          ? 'COND-01'
          : scenario === 'nh3_leak'
            ? 'COMP-01'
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

  tickSimulation: (dt) => {
    const s = get();
    const simTime = s.simTime + dt;
    const wave = Math.sin(simTime * 0.7);

    const targetHighBar =
      s.scenario === 'high_head'
        ? 15.8 + wave * 0.25
        : s.scenario === 'door_open'
          ? 12.6 + wave * 0.18
          : 11.4 + wave * 0.14;

    const highPressureBar = s.highPressureBar + (targetHighBar - s.highPressureBar) * Math.min(1, dt * 1.4);
    const lowPressureBar = 1.85 + Math.cos(simTime * 0.5) * 0.04;
    const nh3Ppm =
      s.scenario === 'nh3_leak' ? 36 + Math.sin(simTime * 2.2) * 4.5 : Math.max(0, s.nh3Ppm - dt * 10);

    let totalKw = 14.5; // auxiliaries & pumps

    const nextAssets: PlantAsset[] = s.assets.map((a) => {
      if (a.type === 'compressor') {
        const c = a as CompressorAsset;
        const baseMax = c.id === 'COMP-03' ? 76 : 112;
        const headPenalty = c.id === 'COMP-03' ? 1 : 1 + Math.max(0, highPressureBar - 11.4) * 0.048;
        const kw = c.running ? (baseMax * (0.24 + 0.76 * (c.vfd / 100))) * headPenalty : 0.4;
        totalKw += kw;
        const dBar = c.id === 'COMP-03' ? 4.8 + wave * 0.08 : highPressureBar;
        const dTemp = c.running ? (c.id === 'COMP-03' ? 61 : 72) + (dBar - 11) * 3.1 + (c.vfd - 60) * 0.14 : 26;
        const oilTemp = c.running ? 46 + (c.vfd / 100) * 4.5 : 25;
        const nextStatus =
          s.scenario === 'nh3_leak' && c.id === 'COMP-01'
            ? 'error'
            : dBar > 14.5
              ? 'warn'
              : 'ok';
        return {
          ...c,
          powerKw: Number(kw.toFixed(1)),
          suctionBar: Number((c.id === 'COMP-03' ? 1.12 : lowPressureBar).toFixed(2)),
          dischargeBar: Number(dBar.toFixed(2)),
          dischargeTemp: Number(dTemp.toFixed(1)),
          oilTemp: Number(oilTemp.toFixed(1)),
          status: nextStatus,
          history: [...c.history.slice(1), Number(kw.toFixed(1))]
        };
      }

      if (a.type === 'condenser') {
        const cd = a as CondenserAsset;
        const fanKw = cd.running ? 11 * Math.pow(cd.fanVfd / 100, 2.2) : 0;
        totalKw += fanKw;
        const targetOut = s.ambientTemp + 3.8 + cd.foulingPct * 0.22 - (cd.fanVfd - 60) * 0.035;
        const outletTemp = cd.outletTemp + (targetOut - cd.outletTemp) * Math.min(1, dt * 0.9);
        const status = cd.foulingPct > 30 || outletTemp > 36 ? 'warn' : 'ok';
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
        const drift = Math.sin(simTime * 0.4 + (v.id === 'SEP-01' ? 0 : 1.7)) * 1.1;
        const lvl = Math.max(15, Math.min(88, (v.id === 'SEP-01' ? 64 : 52) + drift));
        const pBar = v.id === 'SEP-01' ? lowPressureBar : highPressureBar;
        return {
          ...v,
          levelPct: Number(lvl.toFixed(1)),
          pressureBar: Number(pBar.toFixed(2)),
          status: s.scenario === 'nh3_leak' && v.id === 'SEP-01' ? 'warn' : 'ok',
          history: [...v.history.slice(1), Number(lvl.toFixed(1))]
        };
      }

      const ch = a as ChamberAsset;
      const targetTemp = ch.doorOpen
        ? ch.setpoint + 7.2
        : ch.defrost
          ? ch.setpoint + 5.5
          : ch.setpoint + Math.sin(simTime * 0.35 + ch.pos[0]) * 0.25;
      const temp = ch.temp + (targetTemp - ch.temp) * Math.min(1, dt * 0.25);
      const status = ch.doorOpen || temp > ch.setpoint + 2.5 ? 'warn' : 'ok';
      return {
        ...ch,
        temp: Number(temp.toFixed(1)),
        status,
        history: [...ch.history.slice(1), Number(temp.toFixed(1))]
      };
    });

    const coolingCapacityKw = 768 - (s.scenario === 'door_open' ? 25 : 0);
    const cop = Math.max(2.1, Math.min(5.2, coolingCapacityKw / Math.max(80, totalKw)));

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
