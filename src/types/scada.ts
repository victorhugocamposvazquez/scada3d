export type AssetType = 'compressor' | 'vessel' | 'condenser' | 'chamber' | 'tunnel';

export type SubsystemKey = 'chambers' | 'compressors' | 'condensers' | 'vessels';

export type AssetStatus = 'ok' | 'warn' | 'error';

export type ViewMode = '3d' | '2d' | 'hybrid' | 'constructor' | 'optimization';

export type UserRole = 'operator' | 'engineering';

export type ControlMode = 'auto' | 'manual' | 'loto';

export interface AlarmThresholds {
  highHigh?: number;
  high?: number;
  low?: number;
  lowLow?: number;
}

export interface PlcTagBinding {
  protocol: 'OPC-UA' | 'Modbus TCP';
  nodeId: string;
  pollMs?: number;
}

export type Lens3D = 'realistic' | 'thermal' | 'flow';

export type CameraPresetId = 'overview' | 'engine' | 'chambers' | 'condensers' | 'walkthrough';

export type ScenarioId = 'optimal' | 'door_open' | 'high_head' | 'nh3_leak';

export interface BaseAsset {
  id: string;
  tag: string;
  name: string;
  zone: string;
  subsystem: SubsystemKey;
  type: AssetType;
  model: string;
  refrigerant: string;
  status: AssetStatus;
  controlMode?: ControlMode;
  alarmLimits?: AlarmThresholds;
  plcBinding?: PlcTagBinding;
  pos: [number, number, number];
  size: [number, number, number];
  rotationY?: number;
  catalogPreset?: string;
  history: number[];
}

export interface CompressorAsset extends BaseAsset {
  type: 'compressor';
  running: boolean;
  vfd: number; // % (0..100)
  powerKw: number;
  suctionBar: number;
  dischargeBar: number;
  dischargeTemp: number;
  oilTemp: number;
  hours: number;
}

export interface VesselAsset extends BaseAsset {
  type: 'vessel';
  levelPct: number;
  pressureBar: number;
  temp: number;
  pumpRunning?: boolean;
}

export interface CondenserAsset extends BaseAsset {
  type: 'condenser';
  running: boolean;
  fanVfd: number; // %
  outletTemp: number;
  approachK: number;
  foulingPct: number;
  sprayPumpOn: boolean;
}

export interface ChamberAsset extends BaseAsset {
  type: 'chamber' | 'tunnel';
  temp: number;
  setpoint: number;
  humidity: number;
  doorOpen: boolean;
  defrost: boolean;
  evapFansPct: number;
}

export type PlantAsset = CompressorAsset | VesselAsset | CondenserAsset | ChamberAsset;

export type PipeKind = 'hot' | 'liquid' | 'cold' | 'suction';

export interface PipeRoute3D {
  id: string;
  kind: PipeKind;
  speed: number;
  radius: number;
  points: [number, number, number][];
}

export interface CustomPipeConnection {
  id: string;
  fromId: string;
  toId: string;
  kind: PipeKind;
}

export interface AlarmEvent {
  id: string;
  timestamp: string;
  severity: 'info' | 'warn' | 'error';
  assetId: string;
  message: string;
  ack: boolean;
}

export interface GlbModelConfig {
  url: string;
  scale?: number;
  offset?: [number, number, number];
  rotation?: [number, number, number];
  fileName?: string;
}

export interface CameraTargetState {
  position: [number, number, number];
  target: [number, number, number];
  nonce: number;
}

export type CoolingSystemType =
  | 'NH₃ / CO₂ Cascada'
  | 'NH₃ Bombeado'
  | 'CO₂ Transcrítico'
  | 'Glicol / Salmuera';

export interface PlantProject {
  id: string;
  name: string;
  client: string;
  location: string;
  systemType: CoolingSystemType;
  isDemo?: boolean;
  assets: PlantAsset[];
  customPipes: CustomPipeConnection[];
  updatedAt: string;
}
