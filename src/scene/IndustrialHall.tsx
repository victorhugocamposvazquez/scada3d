import { useMemo } from 'react';
import { MeshReflectorMaterial } from '@react-three/drei';
import * as THREE from 'three';
import { getIndustrialTextures } from './textures';

function MullionedWindow({
  position,
  cinemaNight
}: {
  position: [number, number, number];
  cinemaNight: boolean;
}) {
  return (
    <group position={position}>
      {/* Recessed Dark Steel Window Frame */}
      <mesh>
        <boxGeometry args={[5.36, 1.16, 0.12]} />
        <meshStandardMaterial color="#18202c" metalness={0.78} roughness={0.36} />
      </mesh>
      {/* Realistic Dusk / Daylight Frosted Industrial Glass Pane */}
      <mesh position={[0, 0, 0.04]}>
        <planeGeometry args={[5.16, 0.98]} />
        <meshStandardMaterial
          color={cinemaNight ? '#263a54' : '#dbeafe'}
          emissive={cinemaNight ? '#1e3a5f' : '#bae6fd'}
          emissiveIntensity={cinemaNight ? 0.55 : 0.95}
          roughness={0.22}
          metalness={0.15}
        />
      </mesh>
      {/* Vertical & Horizontal Structural Aluminum Mullions */}
      {[-1.72, 0, 1.72].map((mx) => (
        <mesh key={mx} position={[mx, 0, 0.06]}>
          <boxGeometry args={[0.06, 1.02, 0.06]} />
          <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.32} />
        </mesh>
      ))}
      <mesh position={[0, 0, 0.06]}>
        <boxGeometry args={[5.2, 0.05, 0.06]} />
        <meshStandardMaterial color="#1e293b" metalness={0.82} roughness={0.32} />
      </mesh>
    </group>
  );
}

export function IndustrialHall({ cinemaNight }: { cinemaNight: boolean }) {
  const tex = useMemo(() => getIndustrialTextures(), []);

  const wallColor = cinemaNight ? '#444e5c' : '#b8c0ca';
  const claddingColor = cinemaNight ? '#2e3744' : '#cbd3dd';
  const gunmetal = '#252d38';
  const safetyOchre = '#d49a1a';

  return (
    <group>
      {/* REAL-TIME SATIN-POLISHED EPOXY CONCRETE FLOOR (zero depthScale distortion!) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[86, 86]} />
        <MeshReflectorMaterial
          blur={[420, 140]}
          resolution={512}
          mixBlur={0.96}
          mixStrength={cinemaNight ? 1.15 : 0.45}
          mixContrast={1.06}
          depthScale={0}
          mirror={cinemaNight ? 0.42 : 0.22}
          color={cinemaNight ? '#2b313b' : '#aeb6c0'}
          metalness={cinemaNight ? 0.28 : 0.14}
          roughness={cinemaNight ? 0.48 : 0.62}
          map={tex.floorMap}
          roughnessMap={tex.floorRoughness}
          bumpMap={tex.floorBump}
          bumpScale={0.012}
        />
      </mesh>

      {/* Engine Room Concrete Pad & Safety Zone Border Line */}
      <mesh position={[-1.22, 0.009, 0.2]} receiveShadow>
        <boxGeometry args={[0.12, 0.01, 13.4]} />
        <meshStandardMaterial color={safetyOchre} roughness={0.5} metalness={0.12} />
      </mesh>

      {/* Back Industrial Wall (Poured Concrete Dado + Ribbed Steel Cladding) */}
      <mesh position={[0.2, 1.35, -7.65]} castShadow receiveShadow>
        <boxGeometry args={[24.2, 2.7, 0.32]} />
        <meshStandardMaterial
          color={wallColor}
          map={tex.concreteMap}
          bumpMap={tex.concreteBump}
          bumpScale={0.025}
          roughness={0.86}
          metalness={0.05}
        />
      </mesh>
      <mesh position={[0.2, 4.45, -7.65]} castShadow receiveShadow>
        <boxGeometry args={[24.2, 3.5, 0.24]} />
        <meshStandardMaterial
          color={claddingColor}
          map={tex.panelMap}
          bumpMap={tex.panelBump}
          bumpScale={0.02}
          roughness={0.48}
          metalness={0.48}
        />
      </mesh>

      {/* Full-Height Left Industrial Wall (Concrete Dado + Upper Steel Cladding + Safety Station) */}
      <mesh position={[-11.65, 1.35, -0.4]} castShadow receiveShadow>
        <boxGeometry args={[0.32, 2.7, 14.8]} />
        <meshStandardMaterial
          color={wallColor}
          map={tex.concreteMap}
          bumpMap={tex.concreteBump}
          bumpScale={0.025}
          roughness={0.86}
          metalness={0.05}
        />
      </mesh>
      <mesh position={[-11.65, 4.45, -0.4]} castShadow receiveShadow>
        <boxGeometry args={[0.24, 3.5, 14.8]} />
        <meshStandardMaterial
          color={claddingColor}
          map={tex.panelMap}
          bumpMap={tex.panelBump}
          bumpScale={0.02}
          roughness={0.48}
          metalness={0.48}
        />
      </mesh>

      {/* Wall-Mounted NH3 Emergency Eyewash & Safety Shower */}
      <group position={[-11.4, 0, 5.2]}>
        <mesh position={[0.02, 1.65, 0]}>
          <boxGeometry args={[0.08, 0.44, 0.34]} />
          <meshStandardMaterial color="#15803d" roughness={0.42} metalness={0.15} />
        </mesh>
        <mesh position={[0.08, 1.15, 0]} castShadow>
          <cylinderGeometry args={[0.032, 0.032, 2.28, 12]} />
          <meshStandardMaterial color={safetyOchre} roughness={0.38} metalness={0.4} />
        </mesh>
      </group>

      {/* Realistic Mullioned Clerestory Industrial Windows */}
      {[-7.4, 0.4, 7.8].map((wx) => (
        <MullionedWindow key={wx} position={[wx, 4.85, -7.52]} cinemaNight={cinemaNight} />
      ))}

      {/* Smart Architectural Roof Decking (FrontSide facing down: visible from eye-level, automatically transparent from aerial view!) */}
      <mesh position={[0.2, 6.26, -0.4]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[24.4, 15.2]} />
        <meshStandardMaterial
          color={cinemaNight ? '#1e2632' : '#94a3b8'}
          map={tex.panelMap}
          roughness={0.62}
          metalness={0.45}
          side={THREE.FrontSide}
        />
      </mesh>

      {/* Steel Portal I-Beam Columns, Overhead Trusses & Clean High-Bay LED Linear Fixtures (NO 90s fake cones!) */}
      {[-11.35, -3.5, 4.2, 11.4].map((bx) => (
        <group key={bx}>
          {/* Concrete Column Plinth + Steel H-Beam */}
          <mesh position={[bx, 0.25, -7.42]} castShadow receiveShadow>
            <boxGeometry args={[0.42, 0.5, 0.42]} />
            <meshStandardMaterial color="#586270" map={tex.concreteMap} roughness={0.85} />
          </mesh>
          <mesh position={[bx, 3.1, -7.42]} castShadow>
            <boxGeometry args={[0.28, 6.2, 0.28]} />
            <meshStandardMaterial color={gunmetal} metalness={0.78} roughness={0.36} />
          </mesh>
          <mesh position={[bx, 6.1, -0.6]} castShadow>
            <boxGeometry args={[0.18, 0.26, 13.8]} />
            <meshStandardMaterial color={gunmetal} metalness={0.78} roughness={0.36} />
          </mesh>

          {/* Clean Suspended Industrial Linear High-Bay LED Luminaires */}
          {[-3.4, 2.2].map((lz) => (
            <group key={lz} position={[bx, 5.88, lz]}>
              <mesh>
                <boxGeometry args={[0.36, 0.08, 1.55]} />
                <meshStandardMaterial color="#18202b" metalness={0.78} roughness={0.35} />
              </mesh>
              <mesh position={[0, -0.048, 0]}>
                <boxGeometry args={[0.24, 0.026, 1.42]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#e8f4ff"
                  emissiveIntensity={cinemaNight ? 1.85 : 1.15}
                  toneMapped={false}
                />
              </mesh>
            </group>
          ))}
        </group>
      ))}

      {/* Back Header Beam + Overhead Galvanized Cable Tray */}
      <mesh position={[0.1, 6.12, -7.42]} castShadow>
        <boxGeometry args={[23.2, 0.24, 0.24]} />
        <meshStandardMaterial color={gunmetal} metalness={0.78} roughness={0.36} />
      </mesh>
      <mesh position={[-5.6, 4.35, -0.5]} castShadow>
        <boxGeometry args={[0.4, 0.06, 11.8]} />
        <meshStandardMaterial color="#8c96a4" metalness={0.82} roughness={0.32} />
      </mesh>

      {/* Condenser Galvanized Mezzanine Platform + Safety Handrails + Side Access Ladder */}
      <group position={[4.9, 0, -5.0]}>
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[10.8, 0.44, 3.6]} />
          <meshStandardMaterial
            color="#3d4756"
            map={tex.steelMap}
            bumpMap={tex.steelBump}
            bumpScale={0.015}
            metalness={0.76}
            roughness={0.38}
          />
        </mesh>
        {[-5.1, -3.05, -1.0, 1.05, 3.1, 5.15].map((rx) => (
          <mesh key={rx} position={[rx, 0.92, 1.74]} castShadow>
            <cylinderGeometry args={[0.032, 0.032, 1.0, 10]} />
            <meshStandardMaterial color={safetyOchre} metalness={0.35} roughness={0.4} />
          </mesh>
        ))}
        <mesh position={[0, 1.4, 1.74]} castShadow>
          <boxGeometry args={[10.4, 0.04, 0.04]} />
          <meshStandardMaterial color={safetyOchre} metalness={0.35} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.95, 1.74]} castShadow>
          <boxGeometry args={[10.4, 0.035, 0.035]} />
          <meshStandardMaterial color={safetyOchre} metalness={0.35} roughness={0.4} />
        </mesh>
        <mesh position={[0, 0.5, 1.74]} castShadow>
          <boxGeometry args={[10.4, 0.1, 0.025]} />
          <meshStandardMaterial color={safetyOchre} metalness={0.35} roughness={0.4} />
        </mesh>

        {/* Side Access Ladder */}
        {[-0.4, 0.1].map((lz) => (
          <mesh key={lz} position={[-5.42, 0.78, lz + 0.9]} castShadow>
            <cylinderGeometry args={[0.024, 0.024, 1.56, 8]} />
            <meshStandardMaterial color={safetyOchre} metalness={0.38} roughness={0.4} />
          </mesh>
        ))}
        {[0.25, 0.53, 0.81, 1.09, 1.37].map((ly) => (
          <mesh key={ly} position={[-5.42, ly, 0.75]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 0.5, 8]} />
            <meshStandardMaterial color={safetyOchre} metalness={0.38} roughness={0.4} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
