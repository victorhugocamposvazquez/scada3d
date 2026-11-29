import { Suspense, useMemo } from 'react';
import { Canvas } from '@react-three/fiber';
import { Environment, Lightformer, OrbitControls } from '@react-three/drei';
import { AsmeVessel } from '../scene/machinery/AsmeVessel';
import { ColdRoom } from '../scene/machinery/ColdRoom';
import { EvapCondenser } from '../scene/machinery/EvapCondenser';
import { ScrewCompressor } from '../scene/machinery/ScrewCompressor';
import type {
  AssetType,
  ChamberAsset,
  CompressorAsset,
  CondenserAsset,
  VesselAsset
} from '../types/scada';

function buildPreviewAsset(kind: AssetType): CompressorAsset | VesselAsset | CondenserAsset | ChamberAsset {
  const base = {
    id: 'PREVIEW',
    tag: 'PREVIEW',
    name: 'Preview',
    zone: 'Preview',
    status: 'ok' as const,
    pos: [0, 0, 0] as [number, number, number],
    history: [0]
  };
  if (kind === 'compressor') {
    return {
      ...base,
      subsystem: 'compressors',
      type: 'compressor',
      model: 'Mycom N200VLD',
      refrigerant: 'NH₃',
      size: [3.4, 1.8, 1.8],
      running: true,
      vfd: 68,
      powerKw: 65,
      suctionBar: 1.85,
      dischargeBar: 11.4,
      dischargeTemp: 74,
      oilTemp: 49,
      hours: 100
    };
  }
  if (kind === 'vessel') {
    return {
      ...base,
      subsystem: 'vessels',
      type: 'vessel',
      model: 'ASME VIII',
      refrigerant: 'NH₃',
      size: [2.2, 2.2, 3.8],
      levelPct: 58,
      pressureBar: 1.85,
      temp: -18,
      pumpRunning: true
    };
  }
  if (kind === 'condenser') {
    return {
      ...base,
      subsystem: 'condensers',
      type: 'condenser',
      model: 'BAC VXC',
      refrigerant: 'NH₃',
      size: [3.8, 3.1, 2.5],
      running: true,
      fanVfd: 75,
      outletTemp: 30,
      approachK: 4.5,
      foulingPct: 5,
      sprayPumpOn: true
    };
  }
  if (kind === 'tunnel') {
    return {
      ...base,
      subsystem: 'chambers',
      type: 'tunnel',
      model: 'Blast Freezer',
      refrigerant: 'CO₂',
      size: [10.4, 3.2, 3.4],
      temp: -38,
      setpoint: -38,
      humidity: 80,
      doorOpen: false,
      defrost: false,
      evapFansPct: 90
    };
  }
  return {
    ...base,
    subsystem: 'chambers',
    type: 'chamber',
    model: 'Panel PIR',
    refrigerant: 'NH₃',
    size: [4.8, 3.1, 4.4],
    temp: -22,
    setpoint: -22,
    humidity: 85,
    doorOpen: false,
    defrost: false,
    evapFansPct: 85
  };
}

export function AssetPreview3D({
  kind,
  heightClass = 'h-48'
}: {
  kind: AssetType;
  heightClass?: string;
}) {
  const asset = useMemo(() => buildPreviewAsset(kind), [kind]);
  const camPos: [number, number, number] =
    kind === 'tunnel' ? [9.5, 5.2, 10.5] : kind === 'chamber' ? [6.2, 3.8, 6.8] : [4.4, 2.6, 4.8];

  const noop = () => {};

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-slate-700/70 bg-[#070b12]`}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: camPos, fov: 36, near: 0.1, far: 80 }}
        gl={{ antialias: true }}
      >
        <color attach="background" args={['#090f19']} />
        <ambientLight intensity={0.55} />
        <directionalLight position={[6, 9, 6]} intensity={1.8} />
        <directionalLight position={[-6, 4, -5]} intensity={0.7} color="#7dd3fc" />

        <Environment resolution={128} frames={1} environmentIntensity={0.85}>
          <Lightformer form="rect" intensity={2.4} color="#f0f7ff" scale={[12, 3, 1]} position={[0, 8, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <Lightformer form="rect" intensity={1.4} color="#bae6fd" scale={[8, 4, 1]} position={[-6, 3, 4]} rotation={[0, Math.PI / 4, 0]} />
        </Environment>

        <Suspense fallback={null}>
          <group position={[0, -0.75, 0]}>
            {asset.type === 'compressor' && (
              <ScrewCompressor
                asset={asset}
                lens="realistic"
                isSelected={false}
                isHovered={false}
                nh3Leak={false}
                onSelect={noop}
                onHover={noop}
              />
            )}
            {asset.type === 'vessel' && (
              <AsmeVessel
                asset={asset}
                lens="realistic"
                isSelected={false}
                isHovered={false}
                onSelect={noop}
                onHover={noop}
              />
            )}
            {asset.type === 'condenser' && (
              <EvapCondenser
                asset={asset}
                lens="realistic"
                isSelected={false}
                isHovered={false}
                onSelect={noop}
                onHover={noop}
              />
            )}
            {(asset.type === 'chamber' || asset.type === 'tunnel') && (
              <ColdRoom
                asset={asset}
                lens="realistic"
                cutaway
                cinemaNight
                isSelected={false}
                isHovered={false}
                onSelect={noop}
                onHover={noop}
              />
            )}
          </group>
        </Suspense>

        <OrbitControls enablePan={false} autoRotate autoRotateSpeed={1.3} minDistance={2.4} maxDistance={18} />
      </Canvas>
      <div className="pointer-events-none absolute bottom-1.5 right-2 rounded bg-slate-950/75 px-1.5 py-0.5 text-[10px] text-slate-400">
        Vista 3D · Arrastra para rotar
      </div>
    </div>
  );
}
