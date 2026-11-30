import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { resolveGlbConfig } from '../../data/assetRegistry';
import { usePlantStore } from '../../store/usePlantStore';
import type { CondenserAsset, Lens3D } from '../../types/scada';
import { AssetModelLoader } from '../AssetModelLoader';
import { getIndustrialTextures } from '../textures';
import { BoltedFlange, DialPressureGauge } from './cadPrimitives';

/**
 * Generates a realistic swept industrial axial fan blade (Evapco / Ziehl-Abegg style)
 * lying along +X from root (x = hubRadius) to tip (x = tipRadius) with chord in Y,
 * extruded thin in Z with smooth bevels, then rotated flat into the XZ rotor plane.
 */
function createAirfoilBladeGeometry(hubRadius: number, tipRadius: number): THREE.ExtrudeGeometry {
  const span = tipRadius - hubRadius;
  const shape = new THREE.Shape();
  // Root leading edge -> curved swept leading edge -> rounded tip -> curved trailing edge -> root
  shape.moveTo(hubRadius - 0.02, -0.055);
  shape.bezierCurveTo(
    hubRadius + span * 0.32, -0.085,
    hubRadius + span * 0.72, -0.135,
    tipRadius - 0.03, -0.105
  );
  shape.quadraticCurveTo(tipRadius + 0.015, -0.01, tipRadius - 0.02, 0.095);
  shape.bezierCurveTo(
    hubRadius + span * 0.68, 0.135,
    hubRadius + span * 0.30, 0.095,
    hubRadius - 0.02, 0.045
  );
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.016,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.006,
    bevelSegments: 2,
    curveSegments: 16
  });
  // Center thickness around Z=0, then rotate into XZ plane (span +X, chord Z, thickness Y)
  geo.translate(0, 0, -0.008);
  geo.rotateX(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function AxialFanStack({
  position,
  rotorRef,
  bladeGeo,
  outerTopR = 0.78,
  outerBotR = 0.82,
  height = 0.44,
  hubRadius = 0.17,
  barrelColor = '#334155',
  lipColor = '#64748b'
}: {
  position: [number, number, number];
  rotorRef: React.RefObject<THREE.Group>;
  bladeGeo: THREE.ExtrudeGeometry;
  outerTopR?: number;
  outerBotR?: number;
  height?: number;
  hubRadius?: number;
  barrelColor?: string;
  lipColor?: string;
}) {
  const innerR = outerTopR - 0.04;
  const halfH = height / 2;

  return (
    <group position={position}>
      {/* Base mounting collar */}
      <mesh position={[0, -halfH + 0.025, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[outerBotR + 0.015, 0.028, 10, 36]} />
        <meshStandardMaterial color="#475569" metalness={0.84} roughness={0.32} />
      </mesh>

      {/* Open-ended hollow Venturi outer barrel (openEnded = true -> ZERO top cap Z-fighting!) */}
      <mesh castShadow receiveShadow>
        <cylinderGeometry args={[outerTopR, outerBotR, height, 40, 1, true]} />
        <meshStandardMaterial
          color={barrelColor}
          metalness={0.84}
          roughness={0.28}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Open-ended inner dark throat liner */}
      <mesh>
        <cylinderGeometry args={[innerR, innerR + 0.02, height - 0.02, 36, 1, true]} />
        <meshStandardMaterial
          color="#0f172a"
          metalness={0.45}
          roughness={0.75}
          side={THREE.BackSide}
        />
      </mesh>

      {/* Deep recessed dark plenum floor well below the rotor */}
      <mesh position={[0, -halfH + 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[innerR + 0.01, 32]} />
        <meshStandardMaterial color="#070b12" metalness={0.2} roughness={0.95} />
      </mesh>

      {/* Rolled sheet-metal bellmouth discharge lip (hollow torus, no flat cap) */}
      <mesh position={[0, halfH, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[outerTopR, 0.03, 14, 40]} />
        <meshStandardMaterial color={lipColor} metalness={0.88} roughness={0.22} />
      </mesh>

      {/* Submerged electric fan drive motor housing beneath the hub */}
      <mesh position={[0, -0.07, 0]}>
        <cylinderGeometry args={[hubRadius * 0.88, hubRadius * 0.94, 0.22, 20]} />
        <meshStandardMaterial color="#1e293b" metalness={0.78} roughness={0.38} />
      </mesh>

      {/* Precision 5-Blade Swept Airfoil Axial Rotor (spinning inside the open throat) */}
      <group ref={rotorRef} position={[0, 0.05, 0]}>
        {/* Machined aluminum hub */}
        <mesh castShadow>
          <cylinderGeometry args={[hubRadius, hubRadius * 1.04, 0.09, 24]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.88} roughness={0.24} />
        </mesh>
        {/* Aerodynamic center spinner nose-cone */}
        <mesh position={[0, 0.06, 0]}>
          <cylinderGeometry args={[hubRadius * 0.55, hubRadius * 0.96, 0.04, 24]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
        </mesh>
        {/* 5 individually pitched airfoil blades (pitched cleanly around their radial X axis) */}
        {[0, 1, 2, 3, 4].map((b) => (
          <group key={b} rotation={[0, b * ((Math.PI * 2) / 5), 0]}>
            <mesh geometry={bladeGeo} rotation={[0.42, 0, 0]} castShadow>
              <meshStandardMaterial color="#64748b" metalness={0.76} roughness={0.28} />
            </mesh>
          </group>
        ))}
      </group>

      {/* Industrial Concentric Wire Fan Safety Guard Grille (cleanly above the rim) */}
      <group position={[0, halfH + 0.025, 0]}>
        {[0.28, 0.54, 0.78].map((frac, ri) => (
          <mesh key={`ring-${ri}`} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[innerR * frac, 0.008, 8, 36]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.32} />
          </mesh>
        ))}
        {[0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4].map((ang, si) => (
          <mesh key={`rib-${si}`} rotation={[0, ang, 0]}>
            <boxGeometry args={[innerR * 2, 0.012, 0.012]} />
            <meshStandardMaterial color="#475569" metalness={0.85} roughness={0.32} />
          </mesh>
        ))}
        <mesh>
          <cylinderGeometry args={[0.075, 0.075, 0.018, 16]} />
          <meshStandardMaterial color="#334155" metalness={0.85} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

export function EvapCondenser({
  asset,
  lens,
  isSelected,
  isHovered,
  onSelect,
  onHover
}: {
  asset: CondenserAsset;
  lens: Lens3D;
  isSelected: boolean;
  isHovered: boolean;
  onSelect: () => void;
  onHover: (v: boolean) => void;
}) {
  const tex = useMemo(() => getIndustrialTextures(), []);
  const glbOverrides = usePlantStore((s) => s.glbOverrides);
  const glbConfig = resolveGlbConfig(asset.id, asset.type, glbOverrides);

  const fan1Ref = useRef<THREE.Group>(null);
  const fan2Ref = useRef<THREE.Group>(null);
  const mistRef = useRef<THREE.Group>(null);
  const evapBladeGeo = useMemo(() => createAirfoilBladeGeometry(0.16, 0.70), []);
  const gcBladeGeo = useMemo(() => createAirfoilBladeGeometry(0.14, 0.63), []);

  const mistTex = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 4, 64, 64, 60);
    gr.addColorStop(0, 'rgba(224, 242, 254, 0.42)');
    gr.addColorStop(0.45, 'rgba(203, 224, 245, 0.16)');
    gr.addColorStop(1, 'rgba(203, 224, 245, 0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.needsUpdate = true;
    return t;
  }, []);

  useFrame((state, delta) => {
    const speed = asset.running ? (asset.fanVfd / 100) * 11.5 : 0;
    if (fan1Ref.current) fan1Ref.current.rotation.y += delta * speed;
    if (fan2Ref.current) fan2Ref.current.rotation.y += delta * speed;
    if (mistRef.current && asset.running && asset.fanVfd > 20) {
      const t = state.clock.elapsedTime;
      mistRef.current.children.forEach((child, idx) => {
        const ph = (t * 0.45 + idx * 0.27) % 1;
        child.position.y = 3.15 + ph * 1.9;
        child.scale.setScalar(1.15 + ph * 1.45);
        const mat = (child as THREE.Sprite).material;
        mat.opacity = Math.sin(ph * Math.PI) * 0.36;
      });
    }
  });

  const bodyColor =
    lens === 'thermal'
      ? asset.outletTemp > 35
        ? '#ef4444'
        : '#f59e0b'
      : lens === 'flow'
        ? '#334155'
        : '#c2ccd6';

  const ringColor =
    asset.controlMode === 'loto'
      ? '#e879f9'
      : asset.status === 'error'
        ? '#ef4444'
        : asset.status === 'warn' || asset.controlMode === 'manual'
          ? '#f59e0b'
          : '#38bdf8';

  const [sx, , sz] = asset.size;

  const proceduralAssembly = (
    <group>
      {/* Heavy Galvanized Sump Basin + Structural Corner Pilasters */}
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <boxGeometry args={[sx, 0.72, sz]} />
        <meshStandardMaterial color="#334155" metalness={0.82} roughness={0.34} />
      </mesh>
      <mesh position={[0, 0.74, 0]}>
        <boxGeometry args={[sx + 0.05, 0.05, sz + 0.05]} />
        <meshStandardMaterial color="#475569" metalness={0.86} roughness={0.28} />
      </mesh>

      {/* Main Galvanized / Brushed Stainless Casing */}
      <mesh position={[0, 1.66, 0]} castShadow receiveShadow>
        <boxGeometry args={[sx - 0.1, 1.84, sz - 0.1]} />
        <meshStandardMaterial
          color={bodyColor}
          map={tex.steelMap}
          bumpMap={tex.steelBump}
          bumpScale={0.015}
          metalness={0.86}
          roughness={0.24}
        />
      </mesh>

      {/* Galvanized Corner Pilasters + Top Perimeter Cornice */}
      {[
        [-sx / 2 + 0.05, -sz / 2 + 0.05],
        [sx / 2 - 0.05, -sz / 2 + 0.05],
        [sx / 2 - 0.05, sz / 2 - 0.05],
        [-sx / 2 + 0.05, sz / 2 - 0.05]
      ].map(([px, pz], idx) => (
        <mesh key={`pil-${idx}`} position={[px, 1.66, pz]} castShadow>
          <boxGeometry args={[0.1, 1.88, 0.1]} />
          <meshStandardMaterial color="#475569" metalness={0.86} roughness={0.28} />
        </mesh>
      ))}
      <mesh position={[0, 2.58, 0]} castShadow>
        <boxGeometry args={[sx + 0.04, 0.08, sz + 0.04]} />
        <meshStandardMaterial color="#475569" metalness={0.88} roughness={0.26} />
      </mesh>

      {/* Bolted Inspection Access Door + Hinges + Latch Handle */}
      <mesh position={[sx * 0.31, 1.62, sz / 2 - 0.02]} castShadow>
        <boxGeometry args={[0.68, 0.94, 0.05]} />
        <meshStandardMaterial color="#d8e1ea" metalness={0.88} roughness={0.24} />
      </mesh>
      <mesh position={[sx * 0.31 - 0.24, 1.62, sz / 2 + 0.02]}>
        <boxGeometry args={[0.04, 0.2, 0.04]} />
        <meshStandardMaterial color="#1e293b" metalness={0.84} roughness={0.3} />
      </mesh>

      {/* Recessed Air Intake Plenum + Angled Stainless Louver Blades */}
      <mesh position={[-0.36, 1.18, sz / 2 - 0.03]}>
        <boxGeometry args={[sx - 1.18, 0.86, 0.06]} />
        <meshStandardMaterial color="#0f172a" roughness={0.85} metalness={0.2} />
      </mesh>
      {[0, 1, 2, 3, 4].map((l) => (
        <mesh key={l} position={[-0.36, 0.84 + l * 0.17, sz / 2 - 0.01]} rotation={[0.42, 0, 0]}>
          <boxGeometry args={[sx - 1.24, 0.022, 0.09]} />
          <meshStandardMaterial color="#64748b" metalness={0.86} roughness={0.26} />
        </mesh>
      ))}

      {/* External Water Recirculation Pump + Bolted Riser + NH3 Coil Headers */}
      <mesh position={[-sx / 2 - 0.22, 0.36, 0.42]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.17, 0.17, 0.42, 18]} />
        <meshStandardMaterial color="#1a5699" metalness={0.55} roughness={0.32} />
      </mesh>
      <mesh position={[-sx / 2 - 0.14, 1.38, 0.42]} castShadow>
        <cylinderGeometry args={[0.055, 0.055, 2.02, 14]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
      </mesh>
      <BoltedFlange position={[-sx / 2 - 0.14, 0.62, 0.42]} rotation={[Math.PI / 2, 0, 0]} radius={0.095} />
      <BoltedFlange position={[-sx / 2 - 0.14, 2.15, 0.42]} rotation={[Math.PI / 2, 0, 0]} radius={0.095} />

      {/* NH3 Coil Inlet/Outlet Side Stubs + Gauge */}
      <mesh position={[-sx / 2 - 0.12, 1.85, -0.32]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.075, 0.075, 0.26, 14]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.2} />
      </mesh>
      <BoltedFlange position={[-sx / 2 - 0.24, 1.85, -0.32]} rotation={[0, Math.PI / 2, 0]} radius={0.12} />
      <DialPressureGauge position={[-sx / 2 - 0.1, 2.05, -0.32]} rotation={[0, -Math.PI / 2, 0]} scale={0.85} />

      {/* Dual Galvanized Open-Ended Venturi Fan Stacks + 5-Blade Swept Airfoil Rotors + Wire Guard */}
      {[-0.92, 0.92].map((ox, idx) => (
        <AxialFanStack
          key={ox}
          position={[ox, 2.78, 0]}
          rotorRef={idx === 0 ? fan1Ref : fan2Ref}
          bladeGeo={evapBladeGeo}
          outerTopR={0.78}
          outerBotR={0.82}
          height={0.44}
          hubRadius={0.17}
          barrelColor="#334155"
          lipColor="#64748b"
        />
      ))}

      {/* Soft Feathered Evaporative Vapor Mist Plumes (no sphere bubbles!) */}
      {asset.running && asset.fanVfd > 20 && (
        <group ref={mistRef}>
          {[-0.92, -0.78, 0.92, 0.78].map((mx, i) => (
            <sprite key={i} position={[mx, 3.3, i % 2 === 0 ? -0.1 : 0.1]} scale={[1.4, 1.4, 1]}>
              <spriteMaterial map={mistTex} transparent opacity={0.25} depthWrite={false} />
            </sprite>
          ))}
        </group>
      )}
    </group>
  );

  const isGasCooler = asset.catalogPreset === 'gas_cooler_co2';

  const gasCoolerAssembly = (
    <group>
      {/* Galvanized Steel Skid Legs */}
      {[-sx / 2 + 0.25, sx / 2 - 0.25].map((lx) =>
        [-sz / 2 + 0.2, sz / 2 - 0.2].map((lz) => (
          <mesh key={`${lx}-${lz}`} position={[lx, 0.45, lz]} castShadow>
            <boxGeometry args={[0.14, 0.9, 0.14]} />
            <meshStandardMaterial color="#475569" metalness={0.86} roughness={0.28} />
          </mesh>
        ))
      )}
      {/* Lower Deck & Upper Fan Frame */}
      <mesh position={[0, 0.92, 0]} castShadow receiveShadow>
        <boxGeometry args={[sx, 0.1, sz]} />
        <meshStandardMaterial color="#334155" metalness={0.84} roughness={0.3} />
      </mesh>
      <mesh position={[0, 2.22, 0]} castShadow>
        <boxGeometry args={[sx, 0.14, sz]} />
        <meshStandardMaterial color="#cbd5e1" metalness={0.86} roughness={0.24} />
      </mesh>
      {/* V-Bank Micro-Channel Fin Coils (Left & Right slanted banks) */}
      <mesh position={[0, 1.56, -sz * 0.24]} rotation={[0.38, 0, 0]} castShadow>
        <boxGeometry args={[sx - 0.2, 1.38, 0.14]} />
        <meshStandardMaterial color="#94a3b8" map={tex.steelMap} metalness={0.88} roughness={0.26} />
      </mesh>
      <mesh position={[0, 1.56, sz * 0.24]} rotation={[-0.38, 0, 0]} castShadow>
        <boxGeometry args={[sx - 0.2, 1.38, 0.14]} />
        <meshStandardMaterial color="#94a3b8" map={tex.steelMap} metalness={0.88} roughness={0.26} />
      </mesh>
      {/* High-Pressure Stainless CO2 Headers */}
      {[-0.2, 0.2].map((hz) => (
        <mesh key={hz} position={[-sx / 2 - 0.1, 1.45, hz]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.06, 0.06, 0.42, 14]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
        </mesh>
      ))}
      {/* Twin Low-Profile Open-Ended EC Axial Fan Stacks + Swept Airfoil Rotors */}
      {[-0.92, 0.92].map((ox, idx) => (
        <AxialFanStack
          key={ox}
          position={[ox, 2.42, 0]}
          rotorRef={idx === 0 ? fan1Ref : fan2Ref}
          bladeGeo={gcBladeGeo}
          outerTopR={0.71}
          outerBotR={0.75}
          height={0.30}
          hubRadius={0.14}
          barrelColor="#1e293b"
          lipColor="#475569"
        />
      ))}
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
      {(isSelected || isHovered || asset.status !== 'ok' || asset.controlMode === 'loto' || asset.controlMode === 'manual') && (
        <mesh position={[0, 0.02, 0]}>
          <boxGeometry args={[sx + 0.3, 0.03, sz + 0.3]} />
          <meshStandardMaterial
            color={ringColor}
            emissive={ringColor}
            emissiveIntensity={1.6}
            wireframe
            toneMapped={false}
          />
        </mesh>
      )}
      {isGasCooler ? (
        gasCoolerAssembly
      ) : (
        <AssetModelLoader config={glbConfig} targetSize={asset.size} fallback={proceduralAssembly} />
      )}
    </group>
  );
}
