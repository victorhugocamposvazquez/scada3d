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

function buildPreviewAsset(
  kind: AssetType,
  catalogPreset?: string
): CompressorAsset | VesselAsset | CondenserAsset | ChamberAsset {
  const base = {
    id: 'PREVIEW',
    tag: 'PREVIEW',
    name: 'Preview',
    zone: 'Preview',
    status: 'ok' as const,
    pos: [0, 0, 0] as [number, number, number],
    catalogPreset,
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
  catalogPreset,
  heightClass = 'h-48'
}: {
  kind: AssetType;
  catalogPreset?: string;
  heightClass?: string;
}) {
  const asset = useMemo(() => buildPreviewAsset(kind, catalogPreset), [kind, catalogPreset]);
  const camPos: [number, number, number] =
    kind === 'tunnel'
      ? [11.2, 5.8, 12.2]
      : kind === 'chamber'
        ? [7.0, 4.2, 7.6]
        : kind === 'condenser'
          ? [5.6, 3.6, 6.2]
          : [5.0, 2.8, 5.4];

  const yOffset = kind === 'compressor' ? -0.55 : kind === 'vessel' ? -0.75 : -1.15;

  const noop = () => {};

  return (
    <div className={`relative w-full ${heightClass} rounded-xl overflow-hidden border border-slate-700/70 bg-[#0c1524]`}>
      <Canvas
        dpr={[1, 1.5]}
        camera={{ position: camPos, fov: 36, near: 0.1, far: 100 }}
        gl={{ antialias: true, toneMappingExposure: 1.18 }}
      >
        <color attach="background" args={['#0d1626']} />
        <hemisphereLight args={['#e0f2fe', '#334155', 1.25]} />
        <directionalLight position={[6, 10, 7]} intensity={2.2} color="#ffffff" />
        <directionalLight position={[-6, 5, -5]} intensity={1.1} color="#bae6fd" />
        <directionalLight position={[0, 3, 8]} intensity={0.95} color="#f8fafc" />

        <Environment resolution={256} frames={1} environmentIntensity={1.45}>
          <mesh scale={50}>
            <sphereGeometry args={[1, 16, 12]} />
            <meshBasicMaterial color="#1e293b" side={2} />
          </mesh>
          <Lightformer form="rect" intensity={3.2} color="#ffffff" scale={[16, 6, 1]} position={[0, 9, 0]} rotation={[Math.PI / 2, 0, 0]} />
          <Lightformer form="rect" intensity={2.2} color="#e0f2fe" scale={[12, 6, 1]} position={[-8, 3, 6]} rotation={[0, Math.PI / 4, 0]} />
          <Lightformer form="rect" intensity={1.8} color="#f1f5f9" scale={[12, 6, 1]} position={[8, 3, 5]} rotation={[0, -Math.PI / 4, 0]} />
          <Lightformer form="ring" intensity={1.2} color="#94a3b8" scale={[14, 14, 1]} position={[0, -4, 0]} rotation={[-Math.PI / 2, 0, 0]} />
        </Environment>

        <Suspense fallback={null}>
          <group position={[0, yOffset, 0]}>
            {/* Subtle Studio Floor Turntable Disc */}
            <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[kind === 'tunnel' ? 6.5 : 3.6, 48]} />
              <meshStandardMaterial color="#152033" roughness={0.65} metalness={0.25} />
            </mesh>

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

        <OrbitControls
          target={[0, 0.15, 0]}
          enablePan={false}
          autoRotate
          autoRotateSpeed={1.2}
          minDistance={2.8}
          maxDistance={20}
        />
      </Canvas>
      <div className="pointer-events-none absolute bottom-1.5 right-2 rounded bg-slate-950/75 px-1.5 py-0.5 text-[10px] text-slate-300">
        Vista 3D · Arrastra para rotar
      </div>
    </div>
  );
}
