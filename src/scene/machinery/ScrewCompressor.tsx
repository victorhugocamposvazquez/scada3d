import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { resolveGlbConfig } from '../../data/assetRegistry';
import { usePlantStore } from '../../store/usePlantStore';
import type { CompressorAsset, Lens3D } from '../../types/scada';
import { AssetModelLoader } from '../AssetModelLoader';
import { getIndustrialTextures } from '../textures';

function tempToThermalHex(t: number): string {
  const n = Math.max(0, Math.min(1, (t + 40) / 135));
  const c = new THREE.Color();
  c.setHSL((1 - n) * 0.66, 0.92, 0.48);
  return `#${c.getHexString()}`;
}

export function ScrewCompressor({
  asset,
  lens,
  isSelected,
  isHovered,
  nh3Leak,
  onSelect,
  onHover
}: {
  asset: CompressorAsset;
  lens: Lens3D;
  isSelected: boolean;
  isHovered: boolean;
  nh3Leak: boolean;
  onSelect: () => void;
  onHover: (v: boolean) => void;
}) {
  const tex = useMemo(() => getIndustrialTextures(), []);
  const glbOverrides = usePlantStore((s) => s.glbOverrides);
  const glbConfig = resolveGlbConfig(asset.id, asset.type, glbOverrides);

  const motorGroupRef = useRef<THREE.Group>(null);
  const leakGroupRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (motorGroupRef.current) {
      motorGroupRef.current.position.y = asset.running ? Math.sin(t * 42 + asset.pos[2]) * 0.005 : 0;
    }
    if (beaconMatRef.current) {
      if (asset.status === 'error') {
        beaconMatRef.current.emissiveIntensity = 1.2 + Math.sin(t * 10) * 1.1;
      } else if (asset.status === 'warn') {
        beaconMatRef.current.emissiveIntensity = 1.5;
      } else {
        beaconMatRef.current.emissiveIntensity = asset.running ? 1.8 : 0.2;
      }
    }
    if (leakGroupRef.current && nh3Leak) {
      leakGroupRef.current.rotation.y = t * 0.85;
    }
  });

  const motorBaseColor =
    lens === 'thermal'
      ? tempToThermalHex(asset.dischargeTemp)
      : lens === 'flow'
        ? '#26303d'
        : asset.id === 'COMP-03'
          ? '#164e63'
          : '#123e6b';

  const stainlessColor =
    lens === 'thermal' ? tempToThermalHex(asset.oilTemp + 15) : lens === 'flow' ? '#3a4656' : '#dce4ec';

  const beaconColor =
    asset.status === 'error'
      ? '#ef4444'
      : asset.status === 'warn'
        ? '#f59e0b'
        : asset.running
          ? '#22c55e'
          : '#475569';

  const ringColor =
    asset.status === 'error' ? '#ef4444' : asset.status === 'warn' ? '#f59e0b' : '#38bdf8';

  const proceduralAssembly = (
    <group>
      {/* Poured Concrete Plinth */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.48, 0.16, 1.94]} />
        <meshStandardMaterial
          color="#6b7280"
          map={tex.concreteMap}
          bumpMap={tex.concreteBump}
          bumpScale={0.02}
          roughness={0.86}
          metalness={0.06}
        />
      </mesh>

      {/* Heavy Deep-Blue Structural I-Beam Skid Base (matches concept render!) */}
      <mesh position={[0, 0.25, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.22, 0.18, 1.66]} />
        <meshStandardMaterial color={motorBaseColor} metalness={0.72} roughness={0.34} />
      </mesh>
      <mesh position={[0, 0.25, 0.84]} castShadow>
        <boxGeometry args={[3.22, 0.04, 0.08]} />
        <meshStandardMaterial color="#0f2942" metalness={0.82} roughness={0.28} />
      </mesh>
      <mesh position={[0, 0.25, -0.84]} castShadow>
        <boxGeometry args={[3.22, 0.04, 0.08]} />
        <meshStandardMaterial color="#0f2942" metalness={0.82} roughness={0.28} />
      </mesh>

      {/* Vibrating Motor + Screw Block Sub-Assembly */}
      <group ref={motorGroupRef}>
        {/* Cast-Iron Main Electric Motor Stator Barrel */}
        <mesh position={[-0.72, 0.9, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.5, 0.5, 1.34, 28]} />
          <meshStandardMaterial color={motorBaseColor} metalness={0.68} roughness={0.34} />
        </mesh>

        {/* Real 3D Radial Cooling Fin Rings around Motor Stator */}
        {Array.from({ length: 11 }).map((_, idx) => (
          <mesh
            key={idx}
            position={[-1.24 + idx * 0.105, 0.9, 0]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.545, 0.545, 0.032, 24]} />
            <meshStandardMaterial color={motorBaseColor} metalness={0.74} roughness={0.32} />
          </mesh>
        ))}

        {/* Rear Fan Cowl + Motor Terminal Box + Stainless Lifting Eyebolt */}
        <mesh position={[-1.4, 0.9, 0]} scale={[0.42, 1, 1]} castShadow>
          <sphereGeometry args={[0.51, 20, 16]} />
          <meshStandardMaterial color="#182230" metalness={0.78} roughness={0.32} />
        </mesh>
        <mesh position={[-0.7, 1.46, 0.18]} castShadow>
          <boxGeometry args={[0.34, 0.26, 0.28]} />
          <meshStandardMaterial color={motorBaseColor} metalness={0.7} roughness={0.35} />
        </mesh>
        <mesh position={[-0.7, 1.56, -0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.08, 0.02, 10, 18]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
        </mesh>

        {/* Yellow Shaft Coupling Guard */}
        <mesh position={[0.1, 0.86, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.25, 0.25, 0.34, 20]} />
          <meshStandardMaterial color="#d49a1a" metalness={0.42} roughness={0.38} />
        </mesh>

        {/* Heavy Twin-Screw Compressor Casing + Bolted Flanges + Inclined Suction Strainer */}
        <mesh position={[0.56, 0.88, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.43, 0.43, 0.82, 24]} />
          <meshStandardMaterial color={motorBaseColor} metalness={0.78} roughness={0.28} />
        </mesh>
        <mesh position={[0.56, 1.32, 0]} castShadow>
          <cylinderGeometry args={[0.22, 0.26, 0.28, 18]} />
          <meshStandardMaterial color="#1f2937" metalness={0.84} roughness={0.28} />
        </mesh>
        <mesh position={[0.56, 1.47, 0]} castShadow>
          <cylinderGeometry args={[0.28, 0.28, 0.06, 20]} />
          <meshStandardMaterial color="#d5dde6" metalness={0.92} roughness={0.18} />
        </mesh>
        <mesh position={[0.7, 1.24, 0.36]} rotation={[0.4, 0, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 0.46, 16]} />
          <meshStandardMaterial color="#273240" metalness={0.82} roughness={0.3} />
        </mesh>
      </group>

      {/* Twin Vertical Spin-On Oil Filter Cartridges */}
      {[-0.22, 0.04].map((ox) => (
        <mesh key={ox} position={[ox, 0.58, 0.6]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.38, 16]} />
          <meshStandardMaterial color="#b91c1c" metalness={0.45} roughness={0.3} />
        </mesh>
      ))}

      {/* Brushed Stainless ASME Oil Separator Drum + Dished Heads + Sight Glass + Pressure Gauge */}
      <group position={[0.02, 1.72, -0.14]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.35, 0.35, 1.74, 28]} />
          <meshStandardMaterial
            color={stainlessColor}
            map={tex.steelMap}
            bumpMap={tex.steelBump}
            bumpScale={0.014}
            metalness={0.92}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[-0.87, 0, 0]} castShadow>
          <sphereGeometry args={[0.35, 22, 16]} />
          <meshStandardMaterial
            color={stainlessColor}
            map={tex.steelMap}
            metalness={0.92}
            roughness={0.2}
          />
        </mesh>
        <mesh position={[0.87, 0, 0]} castShadow>
          <sphereGeometry args={[0.35, 22, 16]} />
          <meshStandardMaterial
            color={stainlessColor}
            map={tex.steelMap}
            metalness={0.92}
            roughness={0.2}
          />
        </mesh>
        {/* Sight glass port */}
        <mesh position={[0, -0.02, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.04, 16]} />
          <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.22} />
        </mesh>
        {/* Pedestal Dial Pressure Gauge */}
        <mesh position={[0.42, 0.44, 0]}>
          <cylinderGeometry args={[0.018, 0.018, 0.24, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
        </mesh>
        <mesh position={[0.42, 0.58, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.04, 18]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.22} metalness={0.2} />
        </mesh>
      </group>

      {/* Separator Support Stanchions + Bronze Shell-and-Tube Oil Cooler */}
      {[-0.46, 0.54].map((sx) => (
        <mesh key={sx} position={[sx, 1.12, -0.14]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 1.04, 12]} />
          <meshStandardMaterial color="#1f2937" metalness={0.82} roughness={0.34} />
        </mesh>
      ))}
      <group position={[-0.08, 0.72, -0.62]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 1.16, 20]} />
          <meshStandardMaterial
            color="#a16c44"
            map={tex.steelMap}
            metalness={0.88}
            roughness={0.24}
          />
        </mesh>
        {[-0.6, 0.6].map((fx) => (
          <mesh key={fx} position={[fx, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.21, 0.21, 0.06, 18]} />
            <meshStandardMaterial color="#1f2937" metalness={0.85} roughness={0.28} />
          </mesh>
        ))}
      </group>

      {/* Brushed Stainless PLC Control Cabinet with Glowing Baked HMI + Status Beacon Tower */}
      <group position={[1.28, 0.98, 0.48]}>
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.44, 1.28, 0.54]} />
          <meshStandardMaterial
            color="#e2e8f0"
            map={tex.plcMap}
            emissive="#ffffff"
            emissiveMap={tex.plcEmissive}
            emissiveIntensity={1.65}
            metalness={0.72}
            roughness={0.28}
            toneMapped={false}
          />
        </mesh>
        <mesh position={[0, 0.74, 0]}>
          <cylinderGeometry args={[0.025, 0.025, 0.24, 10]} />
          <meshStandardMaterial color="#1f2937" metalness={0.82} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.92, 0]}>
          <cylinderGeometry args={[0.068, 0.068, 0.18, 16]} />
          <meshStandardMaterial
            ref={beaconMatRef}
            color={beaconColor}
            emissive={beaconColor}
            emissiveIntensity={1.8}
            roughness={0.18}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );

  return (
    <group
      position={asset.pos}
      onClick={(e) => {
        e.stopPropagation();
        onSelect();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        onHover(true);
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        onHover(false);
        document.body.style.cursor = 'auto';
      }}
    >
      {/* Glowing Floor Footprint Ring when Selected / Hovered / Alarm */}
      {(isSelected || isHovered || asset.status !== 'ok') && (
        <group position={[0, 0.025, 0]}>
          <mesh position={[0, 0, -1.1]}>
            <boxGeometry args={[3.78, 0.02, 0.04]} />
            <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={1.8} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 1.1]}>
            <boxGeometry args={[3.78, 0.02, 0.04]} />
            <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={1.8} toneMapped={false} />
          </mesh>
          <mesh position={[-1.88, 0, 0]}>
            <boxGeometry args={[0.04, 0.02, 2.24]} />
            <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={1.8} toneMapped={false} />
          </mesh>
          <mesh position={[1.88, 0, 0]}>
            <boxGeometry args={[0.04, 0.02, 2.24]} />
            <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={1.8} toneMapped={false} />
          </mesh>
        </group>
      )}

      <AssetModelLoader config={glbConfig} targetSize={asset.size} fallback={proceduralAssembly} />

      {/* NH3 Leak Animated Volumetric Plume on COMP-01 */}
      {nh3Leak && asset.id === 'COMP-01' && (
        <group ref={leakGroupRef} position={[0, 1.8, 0]}>
          {[0, 1, 2, 3, 4, 5].map((i) => {
            const ang = (i / 6) * Math.PI * 2;
            const r = 0.65 + (i % 3) * 0.4;
            return (
              <mesh key={i} position={[Math.cos(ang) * r, (i % 3) * 0.35, Math.sin(ang) * r]}>
                <sphereGeometry args={[0.45, 14, 12]} />
                <meshStandardMaterial
                  color="#ef4444"
                  emissive="#dc2626"
                  emissiveIntensity={1.5}
                  transparent
                  opacity={0.32}
                  depthWrite={false}
                  toneMapped={false}
                />
              </mesh>
            );
          })}
        </group>
      )}
    </group>
  );
}
