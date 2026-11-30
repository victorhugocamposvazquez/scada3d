import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { resolveGlbConfig } from '../../data/assetRegistry';
import { usePlantStore } from '../../store/usePlantStore';
import type { CompressorAsset, Lens3D } from '../../types/scada';
import { AssetModelLoader } from '../AssetModelLoader';
import { getIndustrialTextures } from '../textures';
import { BoltedFlange, createAsmeVesselGeometry, DialPressureGauge } from './cadPrimitives';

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
  const oilSepGeo = useMemo(() => createAsmeVesselGeometry(0.35, 1.56, 0.36, 32), []);
  const glbOverrides = usePlantStore((s) => s.glbOverrides);
  const glbConfig = resolveGlbConfig(asset.id, asset.type, glbOverrides);

  const motorGroupRef = useRef<THREE.Group>(null);
  const leakGroupRef = useRef<THREE.Group>(null);
  const beaconMatRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (motorGroupRef.current) {
      motorGroupRef.current.position.y = asset.running ? Math.sin(t * 42 + asset.pos[2]) * 0.004 : 0;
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
        ? '#334155'
        : asset.id === 'COMP-03'
          ? '#0e7490'
          : '#1a5699';

  const stainlessColor =
    lens === 'thermal' ? tempToThermalHex(asset.oilTemp + 15) : lens === 'flow' ? '#475569' : '#e2e9f0';

  const beaconColor =
    asset.status === 'error'
      ? '#ef4444'
      : asset.status === 'warn'
        ? '#f59e0b'
        : asset.running
          ? '#22c55e'
          : '#475569';

  const ringColor =
    asset.controlMode === 'loto'
      ? '#e879f9'
      : asset.status === 'error'
        ? '#ef4444'
        : asset.status === 'warn' || asset.controlMode === 'manual'
          ? '#f59e0b'
          : '#38bdf8';

  const needleAngle = -1.2 + Math.min(1, Math.max(0, asset.dischargeBar / 18)) * 2.4;

  const proceduralAssembly = (
    <group>
      {/* Poured Concrete Plinth */}
      <mesh position={[0, 0.075, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.52, 0.15, 1.98]} />
        <meshStandardMaterial
          color="#6b7280"
          map={tex.concreteMap}
          bumpMap={tex.concreteBump}
          bumpScale={0.02}
          roughness={0.86}
          metalness={0.05}
        />
      </mesh>

      {/* Anti-Vibration Neoprene Mounts under Skid Corners */}
      {[
        [-1.42, -0.72],
        [-1.42, 0.72],
        [1.42, -0.72],
        [1.42, 0.72]
      ].map(([vx, vz], idx) => (
        <mesh key={idx} position={[vx, 0.17, vz]}>
          <cylinderGeometry args={[0.075, 0.09, 0.04, 12]} />
          <meshStandardMaterial color="#111827" roughness={0.9} metalness={0.1} />
        </mesh>
      ))}

      {/* Heavy Deep-Blue Structural I-Beam Skid Base */}
      <mesh position={[0, 0.27, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.24, 0.16, 1.66]} />
        <meshStandardMaterial color={motorBaseColor} metalness={0.44} roughness={0.34} />
      </mesh>
      {[-0.84, 0.84].map((sz) => (
        <mesh key={sz} position={[0, 0.27, sz]} castShadow>
          <boxGeometry args={[3.24, 0.045, 0.09]} />
          <meshStandardMaterial color="#133a66" metalness={0.55} roughness={0.3} />
        </mesh>
      ))}

      {/* Vibrating Motor + Twin-Screw Block Sub-Assembly */}
      <group ref={motorGroupRef}>
        {/* Cast-Iron Motor Mounting Feet */}
        {[-1.12, -0.34].map((fx) => (
          <mesh key={fx} position={[fx, 0.42, 0]} castShadow>
            <boxGeometry args={[0.24, 0.16, 0.92]} />
            <meshStandardMaterial color={motorBaseColor} metalness={0.45} roughness={0.36} />
          </mesh>
        ))}

        {/* Cast-Iron Main Electric Motor Stator Barrel */}
        <mesh position={[-0.72, 0.92, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.49, 0.49, 1.36, 30]} />
          <meshStandardMaterial color={motorBaseColor} metalness={0.42} roughness={0.35} />
        </mesh>

        {/* 13 Real 3D Radial Cooling Fin Rings */}
        {Array.from({ length: 13 }).map((_, idx) => (
          <mesh
            key={idx}
            position={[-1.28 + idx * 0.092, 0.92, 0]}
            rotation={[0, 0, Math.PI / 2]}
            castShadow
          >
            <cylinderGeometry args={[0.54, 0.54, 0.026, 26]} />
            <meshStandardMaterial color={motorBaseColor} metalness={0.48} roughness={0.32} />
          </mesh>
        ))}

        {/* Rear Fan Cowl + Perforated Intake Grille + Brushed Aluminum Nameplate */}
        <mesh position={[-1.42, 0.92, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.48, 0.51, 0.28, 26]} />
          <meshStandardMaterial color="#182230" metalness={0.72} roughness={0.34} />
        </mesh>
        <mesh position={[-1.57, 0.92, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.36, 0.36, 0.02, 20]} />
          <meshStandardMaterial color="#0b1018" metalness={0.4} roughness={0.75} />
        </mesh>
        <mesh position={[-0.72, 0.96, 0.545]}>
          <boxGeometry args={[0.28, 0.14, 0.015]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.9} roughness={0.25} />
        </mesh>

        {/* Motor Terminal Box + Cable Gland + Lifting Eyebolt */}
        <mesh position={[-0.7, 1.48, 0.18]} castShadow>
          <boxGeometry args={[0.34, 0.26, 0.28]} />
          <meshStandardMaterial color={motorBaseColor} metalness={0.5} roughness={0.35} />
        </mesh>
        <mesh position={[-0.7, 1.58, -0.14]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <torusGeometry args={[0.08, 0.02, 10, 18]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
        </mesh>

        {/* Yellow OSHA Shaft Coupling Guard */}
        <mesh position={[0.1, 0.88, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.25, 0.25, 0.34, 22]} />
          <meshStandardMaterial color="#d49a1a" metalness={0.42} roughness={0.38} />
        </mesh>

        {/* Heavy Twin-Screw Compressor Casing + Bolted Flanges + Suction Strainer */}
        <mesh position={[0.56, 0.9, 0]} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <cylinderGeometry args={[0.42, 0.42, 0.84, 26]} />
          <meshStandardMaterial color={motorBaseColor} metalness={0.58} roughness={0.3} />
        </mesh>
        <BoltedFlange
          position={[0.14, 0.9, 0]}
          rotation={[0, 0, Math.PI / 2]}
          radius={0.45}
          thickness={0.05}
          boltCount={10}
          color="#1e293b"
        />
        <BoltedFlange
          position={[0.98, 0.9, 0]}
          rotation={[0, 0, Math.PI / 2]}
          radius={0.45}
          thickness={0.05}
          boltCount={10}
          color="#1e293b"
        />
        <mesh position={[0.56, 1.34, 0]} castShadow>
          <cylinderGeometry args={[0.2, 0.25, 0.3, 20]} />
          <meshStandardMaterial color="#1f2937" metalness={0.82} roughness={0.28} />
        </mesh>
        <BoltedFlange position={[0.56, 1.5, 0]} radius={0.28} thickness={0.045} boltCount={8} />
        <mesh position={[0.7, 1.26, 0.36]} rotation={[0.4, 0, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, 0.46, 18]} />
          <meshStandardMaterial color="#273240" metalness={0.82} roughness={0.3} />
        </mesh>
      </group>

      {/* Twin Vertical Spin-On Oil Filter Cartridges + Manifold */}
      {[-0.22, 0.04].map((ox) => (
        <mesh key={ox} position={[ox, 0.6, 0.6]} castShadow>
          <cylinderGeometry args={[0.09, 0.09, 0.38, 18]} />
          <meshStandardMaterial color="#b91c1c" metalness={0.45} roughness={0.3} />
        </mesh>
      ))}

      {/* True Torispherical ASME Oil Separator Drum (LatheGeometry!) + Bolted Flanges + Dial Gauge */}
      <group position={[0.02, 1.74, -0.14]}>
        <mesh geometry={oilSepGeo} rotation={[0, 0, Math.PI / 2]} castShadow receiveShadow>
          <meshStandardMaterial
            color={stainlessColor}
            map={tex.steelMap}
            bumpMap={tex.steelBump}
            bumpScale={0.014}
            metalness={0.84}
            roughness={0.22}
          />
        </mesh>
        {/* Bolted Inspection Handhole Flange */}
        <BoltedFlange
          position={[-0.45, -0.02, 0.35]}
          rotation={[Math.PI / 2, 0, 0]}
          radius={0.14}
          thickness={0.035}
          boltCount={8}
        />
        {/* Sight glass port */}
        <mesh position={[0.1, -0.02, 0.35]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.085, 0.085, 0.04, 18]} />
          <meshStandardMaterial color="#1e293b" metalness={0.85} roughness={0.22} />
        </mesh>
        {/* Live Analog Dial Pressure Gauge */}
        <DialPressureGauge position={[0.44, 0.48, 0.02]} needleAngle={needleAngle} />
      </group>

      {/* Separator Support Stanchions + Bronze Shell-and-Tube Oil Cooler */}
      {[-0.46, 0.54].map((sx) => (
        <mesh key={sx} position={[sx, 1.14, -0.14]} castShadow>
          <cylinderGeometry args={[0.07, 0.07, 1.04, 12]} />
          <meshStandardMaterial color="#1f2937" metalness={0.82} roughness={0.34} />
        </mesh>
      ))}
      <group position={[-0.08, 0.74, -0.62]}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.16, 0.16, 1.16, 22]} />
          <meshStandardMaterial
            color="#a16c44"
            map={tex.steelMap}
            metalness={0.85}
            roughness={0.25}
          />
        </mesh>
        <BoltedFlange position={[-0.59, 0, 0]} rotation={[0, 0, Math.PI / 2]} radius={0.2} thickness={0.045} boltCount={8} />
        <BoltedFlange position={[0.59, 0, 0]} rotation={[0, 0, Math.PI / 2]} radius={0.2} thickness={0.045} boltCount={8} />
      </group>

      {/* Real 3D Brushed Stainless PLC Control Cabinet (recessed HMI + 3D E-Stop + 3D pilot lamps + louvers) */}
      <group position={[1.28, 1.0, 0.48]}>
        {/* Main Stainless Enclosure Body */}
        <mesh castShadow receiveShadow>
          <boxGeometry args={[0.44, 1.28, 0.54]} />
          <meshStandardMaterial
            color="#c6d0da"
            map={tex.steelMap}
            bumpMap={tex.steelBump}
            bumpScale={0.008}
            metalness={0.8}
            roughness={0.28}
          />
        </mesh>
        {/* Dark Gasket Door Seam on Front (+X) */}
        <mesh position={[0.222, 0, 0]}>
          <boxGeometry args={[0.006, 1.2, 0.48]} />
          <meshStandardMaterial color="#1e293b" roughness={0.6} metalness={0.3} />
        </mesh>
        {/* Recessed Aluminum HMI Bezel & Glass Screen on Front (+X) */}
        <mesh position={[0.226, 0.28, 0]}>
          <boxGeometry args={[0.016, 0.34, 0.36]} />
          <meshStandardMaterial color="#0f172a" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0.235, 0.28, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[0.31, 0.27]} />
          <meshStandardMaterial
            color="#061426"
            map={tex.plcMap}
            emissive="#ffffff"
            emissiveMap={tex.plcEmissive}
            emissiveIntensity={0.85}
            roughness={0.14}
            metalness={0.2}
          />
        </mesh>
        {/* 3D Pilot Lamps */}
        {[
          [-0.12, '#22c55e'],
          [-0.04, '#38bdf8'],
          [0.04, '#f59e0b']
        ].map(([lz, lcol], idx) => (
          <mesh key={idx} position={[0.228, 0.01, lz as number]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.018, 0.018, 0.018, 12]} />
            <meshStandardMaterial
              color={lcol as string}
              emissive={lcol as string}
              emissiveIntensity={1.2}
              toneMapped={false}
            />
          </mesh>
        ))}
        {/* 3D Red E-Stop Mushroom Button on Yellow Collar */}
        <mesh position={[0.226, 0.01, 0.14]}>
          <boxGeometry args={[0.012, 0.075, 0.075]} />
          <meshStandardMaterial color="#eab308" roughness={0.35} metalness={0.2} />
        </mesh>
        <mesh position={[0.24, 0.01, 0.14]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.024, 0.02, 0.024, 14]} />
          <meshStandardMaterial color="#dc2626" roughness={0.25} metalness={0.15} />
        </mesh>
        {/* 3D Cooling Louver Slats */}
        {[-0.22, -0.28, -0.34, -0.4, -0.46].map((ly) => (
          <mesh key={ly} position={[0.225, ly, 0.02]}>
            <boxGeometry args={[0.012, 0.022, 0.34]} />
            <meshStandardMaterial color="#1e293b" metalness={0.7} roughness={0.4} />
          </mesh>
        ))}

        {/* Status Beacon Tower */}
        <mesh position={[0, 0.74, 0]}>
          <cylinderGeometry args={[0.024, 0.024, 0.24, 10]} />
          <meshStandardMaterial color="#1f2937" metalness={0.82} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.92, 0]}>
          <cylinderGeometry args={[0.065, 0.065, 0.17, 16]} />
          <meshStandardMaterial
            ref={beaconMatRef}
            color={beaconColor}
            emissive={beaconColor}
            emissiveIntensity={1.6}
            roughness={0.18}
            toneMapped={false}
          />
        </mesh>
      </group>
    </group>
  );

  const isGlycolSkid = asset.catalogPreset === 'glycol_skid';

  const glycolSkidAssembly = (
    <group>
      {/* Heavy Galvanized Skid Frame */}
      <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
        <boxGeometry args={[2.9, 0.16, 1.5]} />
        <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.34} />
      </mesh>
      {/* Insulated Horizontal Glycol Buffer Tank */}
      <mesh position={[-0.25, 0.92, -0.25]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.42, 0.42, 1.95, 24]} />
        <meshStandardMaterial color="#0284c7" metalness={0.55} roughness={0.28} />
      </mesh>
      {/* Twin Centrifugal Glycol Circulation Pumps */}
      {[-0.55, 0.45].map((px) => (
        <group key={px} position={[px, 0.42, 0.36]}>
          <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.2, 0.2, 0.56, 18]} />
            <meshStandardMaterial color="#0e7490" metalness={0.62} roughness={0.3} />
          </mesh>
          <mesh position={[0.34, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.24, 0.24, 0.14, 18]} />
            <meshStandardMaterial color="#cbd5e1" metalness={0.88} roughness={0.24} />
          </mesh>
        </group>
      ))}
      {/* Stainless Control Cabinet */}
      <mesh position={[1.15, 0.9, 0]} castShadow>
        <boxGeometry args={[0.42, 1.35, 0.85]} />
        <meshStandardMaterial color="#d8e2ec" metalness={0.86} roughness={0.22} />
      </mesh>
    </group>
  );

  return (
    <group
      position={asset.pos}
      rotation={[0, asset.rotationY ?? 0, 0]}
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
      {(isSelected || isHovered || asset.status !== 'ok' || asset.controlMode === 'loto' || asset.controlMode === 'manual') && (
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

      {/* Poured Concrete Inertia Plinth (keeps GLB grounded just like procedural skid) */}
      <mesh position={[0, 0.065, 0]} castShadow receiveShadow>
        <boxGeometry args={[3.42, 0.13, 1.84]} />
        <meshStandardMaterial
          color="#6b7280"
          map={tex.concreteMap}
          bumpMap={tex.concreteBump}
          bumpScale={0.02}
          roughness={0.86}
          metalness={0.05}
        />
      </mesh>
      <group position={[0, 0.13, 0]}>
        {isGlycolSkid ? (
          glycolSkidAssembly
        ) : (
          <AssetModelLoader config={glbConfig} targetSize={asset.size} fallback={proceduralAssembly} />
        )}
      </group>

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
