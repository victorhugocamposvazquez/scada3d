import type { AlarmEvent, CameraPresetId, PipeRoute3D, PlantAsset } from '../types/scada';

export const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; position: [number, number, number]; target: [number, number, number] }
> = {
  overview: {
    label: 'Planta',
    position: [-10.8, 6.2, 13.8],
    target: [0.4, 1.5, 0.2]
  },
  engine: {
    label: 'Máquinas',
    position: [-2.2, 2.35, 6.9],
    target: [-6.8, 1.35, 0.4]
  },
  chambers: {
    label: 'Cámaras',
    position: [1.4, 3.6, 11.4],
    target: [5.4, 1.65, 3.4]
  },
  condensers: {
    label: 'Condens.',
    position: [10.4, 5.2, 2.8],
    target: [4.8, 1.85, -4.8]
  },
  walkthrough: {
    label: 'Recorrido',
    position: [-1.4, 1.75, 8.2],
    target: [-3.8, 1.45, -1.2]
  }
};

export function createInitialAssets(): PlantAsset[] {
  return [
    {
      id: 'COMP-01',
      tag: 'K-101',
      name: 'Compresor Tornillo NH₃ Alta #1',
      zone: 'Sala de Máquinas',
      subsystem: 'compressors',
      type: 'compressor',
      model: 'Mycom N200VLD · VFD 160 kW',
      refrigerant: 'R-717 (NH₃)',
      status: 'ok',
      pos: [-7.8, 0, 3.2],
      size: [3.2, 2.2, 1.7],
      running: true,
      vfd: 72,
      powerKw: 74.2,
      suctionBar: 1.85,
      dischargeBar: 11.4,
      dischargeTemp: 76.5,
      oilTemp: 48.2,
      hours: 14820,
      history: [71, 72, 73, 72, 74, 73, 72, 72, 74, 73, 72, 72]
    },
    {
      id: 'COMP-02',
      tag: 'K-102',
      name: 'Compresor Tornillo NH₃ Alta #2',
      zone: 'Sala de Máquinas',
      subsystem: 'compressors',
      type: 'compressor',
      model: 'Mycom N200VLD · VFD 160 kW',
      refrigerant: 'R-717 (NH₃)',
      status: 'ok',
      pos: [-7.8, 0, -0.1],
      size: [3.2, 2.2, 1.7],
      running: true,
      vfd: 64,
      powerKw: 65.8,
      suctionBar: 1.85,
      dischargeBar: 11.4,
      dischargeTemp: 74.1,
      oilTemp: 46.8,
      hours: 13210,
      history: [63, 64, 65, 64, 64, 63, 65, 64, 64, 63, 64, 64]
    },
    {
      id: 'COMP-03',
      tag: 'K-103',
      name: 'Booster Baja Temperatura CO₂',
      zone: 'Sala de Máquinas',
      subsystem: 'compressors',
      type: 'compressor',
      model: 'GEA Grasso FX-P · VFD 90 kW',
      refrigerant: 'R-744 (CO₂)',
      status: 'ok',
      pos: [-7.8, 0, -3.4],
      size: [3.2, 2.2, 1.7],
      running: true,
      vfd: 58,
      powerKw: 41.5,
      suctionBar: 1.12,
      dischargeBar: 4.8,
      dischargeTemp: 62.4,
      oilTemp: 43.5,
      hours: 9640,
      history: [55, 57, 58, 58, 59, 57, 58, 58, 57, 58, 58, 58]
    },
    {
      id: 'SEP-01',
      tag: 'V-201',
      name: 'Separador de Aspiración BT (-32°C)',
      zone: 'Sala de Máquinas',
      subsystem: 'vessels',
      type: 'vessel',
      model: 'ASME VIII · 4 500 L Inox 316L',
      refrigerant: 'R-717 (NH₃)',
      status: 'ok',
      pos: [-3.4, 0, 2.2],
      size: [2.0, 3.2, 3.2],
      levelPct: 64,
      pressureBar: 1.85,
      temp: -29.4,
      pumpRunning: true,
      history: [62, 63, 64, 65, 64, 63, 64, 64, 65, 64, 64, 64]
    },
    {
      id: 'REC-01',
      tag: 'V-202',
      name: 'Recipiente de Líquido Alta Presión',
      zone: 'Sala de Máquinas',
      subsystem: 'vessels',
      type: 'vessel',
      model: 'ASME VIII · 6 000 L',
      refrigerant: 'R-717 (NH₃)',
      status: 'ok',
      pos: [-3.4, 0, -2.5],
      size: [2.0, 3.2, 3.2],
      levelPct: 52,
      pressureBar: 11.4,
      temp: 29.2,
      history: [51, 52, 52, 53, 52, 51, 52, 52, 52, 53, 52, 52]
    },
    {
      id: 'COND-01',
      tag: 'EC-301',
      name: 'Condensador Evaporativo #1',
      zone: 'Pasarela Exterior',
      subsystem: 'condensers',
      type: 'condenser',
      model: 'Evapco ATC-E · 1 450 kW',
      refrigerant: 'R-717 / Agua',
      status: 'ok',
      pos: [2.4, 0.44, -5.0],
      size: [4.2, 3.1, 2.5],
      running: true,
      fanVfd: 66,
      outletTemp: 28.9,
      approachK: 4.1,
      foulingPct: 8,
      sprayPumpOn: true,
      history: [28.6, 28.8, 28.9, 29.0, 28.8, 28.9, 28.9, 29.0, 28.9, 28.8, 28.9, 28.9]
    },
    {
      id: 'COND-02',
      tag: 'EC-302',
      name: 'Condensador Evaporativo #2',
      zone: 'Pasarela Exterior',
      subsystem: 'condensers',
      type: 'condenser',
      model: 'Evapco ATC-E · 1 450 kW',
      refrigerant: 'R-717 / Agua',
      status: 'ok',
      pos: [7.4, 0.44, -5.0],
      size: [4.2, 3.1, 2.5],
      running: true,
      fanVfd: 62,
      outletTemp: 29.2,
      approachK: 4.3,
      foulingPct: 6,
      sprayPumpOn: true,
      history: [29.0, 29.1, 29.2, 29.3, 29.2, 29.1, 29.2, 29.2, 29.1, 29.2, 29.2, 29.2]
    },
    {
      id: 'CAM-01',
      tag: 'CR-401',
      name: 'Cámara Congelados #1 (-22°C)',
      zone: 'Zona Cámaras',
      subsystem: 'chambers',
      type: 'chamber',
      model: 'Panel PIR 180 mm · 2× Güntner',
      refrigerant: 'R-717 Bombeado',
      status: 'ok',
      pos: [2.8, 0, 3.8],
      size: [4.6, 3.6, 4.4],
      temp: -21.8,
      setpoint: -22.0,
      humidity: 81,
      doorOpen: false,
      defrost: false,
      evapFansPct: 80,
      history: [-22.0, -21.9, -21.9, -21.8, -21.8, -21.9, -21.8, -21.7, -21.8, -21.8, -21.8, -21.8]
    },
    {
      id: 'CAM-02',
      tag: 'CR-402',
      name: 'Cámara Producto Terminado #2 (-18°C)',
      zone: 'Zona Cámaras',
      subsystem: 'chambers',
      type: 'chamber',
      model: 'Panel PIR 150 mm · 2× Güntner',
      refrigerant: 'R-717 Bombeado',
      status: 'ok',
      pos: [8.0, 0, 3.8],
      size: [4.6, 3.6, 4.4],
      temp: -18.1,
      setpoint: -18.0,
      humidity: 84,
      doorOpen: false,
      defrost: false,
      evapFansPct: 75,
      history: [-18.2, -18.1, -18.1, -18.0, -18.1, -18.1, -18.2, -18.1, -18.1, -18.0, -18.1, -18.1]
    },
    {
      id: 'TUN-01',
      tag: 'TF-403',
      name: 'Túnel de Congelación Rápida (-38°C)',
      zone: 'Zona Cámaras',
      subsystem: 'chambers',
      type: 'tunnel',
      model: 'Blast Freezer CO₂ · 45 t/día',
      refrigerant: 'R-744 (CO₂)',
      status: 'ok',
      pos: [5.4, 0, -0.3],
      size: [9.6, 3.2, 2.5],
      temp: -37.6,
      setpoint: -38.0,
      humidity: 76,
      doorOpen: false,
      defrost: false,
      evapFansPct: 92,
      history: [-37.9, -37.8, -37.7, -37.6, -37.7, -37.6, -37.5, -37.6, -37.6, -37.7, -37.6, -37.6]
    }
  ];
}

export const PIPES_3D: PipeRoute3D[] = [
  {
    id: 'hot-1',
    kind: 'hot',
    speed: 1.5,
    radius: 0.12,
    points: [
      [-7.8, 1.15, 3.2],
      [-7.8, 3.65, 3.2],
      [-7.8, 3.65, -6.55],
      [2.4, 3.65, -6.55],
      [2.4, 2.3, -6.55],
      [2.4, 2.3, -6.1]
    ]
  },
  {
    id: 'hot-2',
    kind: 'hot',
    speed: 1.4,
    radius: 0.12,
    points: [
      [-7.8, 1.15, -0.1],
      [-7.8, 3.35, -0.1],
      [-7.8, 3.35, -6.85],
      [7.4, 3.35, -6.85],
      [7.4, 2.3, -6.85],
      [7.4, 2.3, -6.1]
    ]
  },
  {
    id: 'liq-1',
    kind: 'liquid',
    speed: 1.0,
    radius: 0.105,
    points: [
      [2.4, 1.3, -3.7],
      [2.4, 1.3, -2.5],
      [-2.5, 1.3, -2.5]
    ]
  },
  {
    id: 'liq-2',
    kind: 'liquid',
    speed: 1.0,
    radius: 0.105,
    points: [
      [7.4, 1.3, -3.7],
      [7.4, 1.3, -2.5],
      [2.4, 1.3, -2.5]
    ]
  },
  {
    id: 'liq-3',
    kind: 'liquid',
    speed: 0.9,
    radius: 0.095,
    points: [
      [-3.4, 1.55, -0.8],
      [-3.4, 1.55, 0.8]
    ]
  },
  {
    id: 'cold-1',
    kind: 'cold',
    speed: 1.25,
    radius: 0.13,
    points: [
      [-2.4, 0.72, 2.5],
      [-0.4, 0.72, 2.5],
      [-0.4, 3.58, 2.5],
      [2.8, 3.58, 2.5],
      [8.0, 3.58, 2.5]
    ]
  },
  {
    id: 'cold-co2',
    kind: 'cold',
    speed: 1.4,
    radius: 0.115,
    points: [
      [-7.8, 1.15, -3.4],
      [-7.8, 2.2, -3.4],
      [-0.9, 2.2, -3.4],
      [-0.9, 2.88, -0.2],
      [0.8, 2.88, -0.2]
    ]
  },
  {
    id: 'suc-main',
    kind: 'suction',
    speed: 1.15,
    radius: 0.16,
    points: [
      [8.0, 4.02, 2.0],
      [2.8, 4.02, 2.0],
      [-3.4, 4.02, 2.0],
      [-3.4, 2.98, 2.5]
    ]
  },
  {
    id: 'suc-c1',
    kind: 'suction',
    speed: 1.2,
    radius: 0.145,
    points: [
      [-3.4, 2.98, 2.5],
      [-6.85, 2.98, 2.5],
      [-6.85, 2.98, 3.2],
      [-6.85, 1.05, 3.2]
    ]
  },
  {
    id: 'suc-c2',
    kind: 'suction',
    speed: 1.0,
    radius: 0.145,
    points: [
      [-6.0, 2.98, 2.5],
      [-6.0, 2.98, -0.1],
      [-6.85, 2.98, -0.1],
      [-6.85, 1.05, -0.1]
    ]
  }
];

export const INITIAL_EVENTS: AlarmEvent[] = [
  {
    id: 'evt-1',
    timestamp: '08:12:04',
    severity: 'info',
    assetId: 'COMP-01',
    message: 'Optimización IA activa: presión de condensación flotante en 11.4 bar (COP 4.18).',
    ack: true
  },
  {
    id: 'evt-2',
    timestamp: '08:40:19',
    severity: 'info',
    assetId: 'CAM-02',
    message: 'Desescarche por gas caliente completado con éxito. Ventiladores al 75%.',
    ack: true
  }
];
