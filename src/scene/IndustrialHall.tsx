import { useMemo } from 'react';
import { MeshReflectorMaterial } from '@react-three/drei';
import { getIndustrialTextures } from './textures';

export function IndustrialHall({ cinemaNight }: { cinemaNight: boolean }) {
  const tex = useMemo(() => getIndustrialTextures(), []);

  const wallColor = cinemaNight ? '#353d49' : '#b7bec8';
  const claddingColor = cinemaNight ? '#2a323e' : '#cbd3dd';
  const gunmetal = '#252c36';
  const safetyOchre = '#d49a1a';

  return (
    <group>
      {/* REAL-TIME REFLECTIVE EPOXY CONCRETE FLOOR */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[68, 68]} />
        <MeshReflectorMaterial
          blur={[340, 110]}
          resolution={512}
          mixBlur={0.86}
          mixStrength={cinemaNight ? 1.85 : 0.72}
          mixContrast={1.08}
          depthScale={0.5}
          minDepthThreshold={0.4}
          maxDepthThreshold={1.4}
          mirror={cinemaNight ? 0.68 : 0.35}
          color={cinemaNight ? '#2b323d' : '#a8b0ba'}
          metalness={cinemaNight ? 0.42 : 0.18}
          roughness={cinemaNight ? 0.42 : 0.56}
          map={tex.floorMap}
          roughnessMap={tex.floorRoughness}
          bumpMap={tex.floorBump}
          bumpScale={0.015}
        />
      </mesh>

      {/* Engine Room Safety Zone Border Strip */}
      <mesh position={[-1.22, 0.012, 0.2]} receiveShadow>
        <boxGeometry args={[0.12, 0.014, 13.0]} />
        <meshStandardMaterial color={safetyOchre} roughness={0.45} metalness={0.15} />
      </mesh>

      {/* Back Concrete Dado Wall + Corrugated Upper Cladding */}
      <mesh position={[0.2, 1.35, -7.65]} castShadow receiveShadow>
        <boxGeometry args={[24.0, 2.7, 0.28]} />
        <meshStandardMaterial
          color={wallColor}
          map={tex.concreteMap}
          bumpMap={tex.concreteBump}
          bumpScale={0.03}
          roughness={0.86}
          metalness={0.06}
        />
      </mesh>
      <mesh position={[0.2, 4.45, -7.65]} castShadow receiveShadow>
        <boxGeometry args={[24.0, 3.5, 0.22]} />
        <meshStandardMaterial
          color={claddingColor}
          map={tex.panelMap}
          bumpMap={tex.panelBump}
          bumpScale={0.025}
          roughness={0.44}
          metalness={0.55}
        />
      </mesh>

      {/* Left Concrete Dado Wall + NH3 Safety Eyewash Station */}
      <mesh position={[-11.55, 1.35, -0.4]} castShadow receiveShadow>
        <boxGeometry args={[0.28, 2.7, 14.8]} />
        <meshStandardMaterial
          color={wallColor}
          map={tex.concreteMap}
          bumpMap={tex.concreteBump}
          bumpScale={0.03}
          roughness={0.86}
          metalness={0.06}
        />
      </mesh>
      <mesh position={[-11.34, 1.6, 5.2]}>
        <boxGeometry args={[0.12, 0.44, 0.34]} />
        <meshStandardMaterial
          color="#16a34a"
          emissive="#16a34a"
          emissiveIntensity={cinemaNight ? 0.5 : 0.15}
          roughness={0.35}
        />
      </mesh>
      <mesh position={[-11.28, 1.15, 5.2]} castShadow>
        <cylinderGeometry args={[0.035, 0.035, 2.25, 12]} />
        <meshStandardMaterial color={safetyOchre} roughness={0.35} metalness={0.45} />
      </mesh>

      {/* Clerestory Frosted Industrial Windows */}
      {[-7.4, 0.4, 7.8].map((wx) => (
        <mesh key={wx} position={[wx, 4.85, -7.51]}>
          <boxGeometry args={[5.2, 1.0, 0.05]} />
          <meshStandardMaterial
            color={cinemaNight ? '#6096cc' : '#eef6ff'}
            emissive={cinemaNight ? '#3b82f6' : '#e0f2fe'}
            emissiveIntensity={cinemaNight ? 0.85 : 1.4}
            roughness={0.18}
            toneMapped={false}
          />
        </mesh>
      ))}

      {/* Steel Portal Columns, Overhead Trusses & Glowing High-Bay LED Luminaires */}
      {[-11.2, -3.5, 4.2, 11.4].map((bx) => (
        <group key={bx}>
          <mesh position={[bx, 3.1, -7.42]} castShadow>
            <boxGeometry args={[0.26, 6.2, 0.26]} />
            <meshStandardMaterial color={gunmetal} metalness={0.82} roughness={0.34} />
          </mesh>
          <mesh position={[bx, 6.1, -1.0]} castShadow>
            <boxGeometry args={[0.16, 0.24, 13.0]} />
            <meshStandardMaterial color={gunmetal} metalness={0.82} roughness={0.34} />
          </mesh>

          {[-3.4, 2.2].map((lz) => (
            <group key={lz} position={[bx, 5.9, lz]}>
              <mesh>
                <boxGeometry args={[0.4, 0.08, 1.45]} />
                <meshStandardMaterial color="#181f29" metalness={0.8} roughness={0.35} />
              </mesh>
              <mesh position={[0, -0.055, 0]}>
                <boxGeometry args={[0.26, 0.03, 1.32]} />
                <meshStandardMaterial
                  color="#ffffff"
                  emissive="#e0f2fe"
                  emissiveIntensity={cinemaNight ? 2.6 : 1.3}
                  toneMapped={false}
                />
              </mesh>
              {/* Soft Volumetric Light Cone in Cinema Night Mode */}
              {cinemaNight && (
                <mesh position={[0, -2.5, 0]}>
                  <cylinderGeometry args={[0.24, 2.2, 4.9, 20, 1, true]} />
                  <meshBasicMaterial
                    color="#bae6fd"
                    transparent
                    opacity={0.032}
                    depthWrite={false}
                    side={2}
                  />
                </mesh>
              )}
            </group>
          ))}
        </group>
      ))}

      {/* Back Structural Header Beam + Overhead Cable Tray */}
      <mesh position={[0.1, 6.14, -7.42]} castShadow>
        <boxGeometry args={[23.2, 0.24, 0.24]} />
        <meshStandardMaterial color={gunmetal} metalness={0.82} roughness={0.34} />
      </mesh>
      <mesh position={[-5.6, 4.35, -0.5]} castShadow>
        <boxGeometry args={[0.38, 0.06, 11.6]} />
        <meshStandardMaterial color="#8c96a4" metalness={0.85} roughness={0.3} />
      </mesh>

      {/* Condenser Galvanized Mezzanine Platform + Safety Handrails + Cage Ladder */}
      <group position={[4.9, 0, -5.0]}>
        <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
          <boxGeometry args={[10.8, 0.44, 3.6]} />
          <meshStandardMaterial
            color="#36404e"
            map={tex.steelMap}
            bumpMap={tex.steelBump}
            bumpScale={0.015}
            metalness={0.78}
            roughness={0.38}
          />
        </mesh>
        {[-5.1, -3.05, -1.0, 1.05, 3.1, 5.15].map((rx) => (
          <mesh key={rx} position={[rx, 0.92, 1.74]} castShadow>
            <cylinderGeometry args={[0.032, 0.032, 1.0, 10]} />
            <meshStandardMaterial color={safetyOchre} metalness={0.38} roughness={0.38} />
          </mesh>
        ))}
        <mesh position={[0, 1.4, 1.74]} castShadow>
          <boxGeometry args={[10.4, 0.04, 0.04]} />
          <meshStandardMaterial color={safetyOchre} metalness={0.38} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.95, 1.74]} castShadow>
          <boxGeometry args={[10.4, 0.035, 0.035]} />
          <meshStandardMaterial color={safetyOchre} metalness={0.38} roughness={0.38} />
        </mesh>
        <mesh position={[0, 0.5, 1.74]} castShadow>
          <boxGeometry args={[10.4, 0.1, 0.025]} />
          <meshStandardMaterial color={safetyOchre} metalness={0.38} roughness={0.38} />
        </mesh>

        {/* Side Access Ladder */}
        {[-0.4, 0.1].map((lz) => (
          <mesh key={lz} position={[-5.42, 0.78, lz + 0.9]} castShadow>
            <cylinderGeometry args={[0.024, 0.024, 1.56, 8]} />
            <meshStandardMaterial color={safetyOchre} metalness={0.4} roughness={0.38} />
          </mesh>
        ))}
        {[0.25, 0.53, 0.81, 1.09, 1.37].map((ly) => (
          <mesh key={ly} position={[-5.42, ly, 0.75]} rotation={[Math.PI / 2, 0, 0]} castShadow>
            <cylinderGeometry args={[0.018, 0.018, 0.5, 8]} />
            <meshStandardMaterial color={safetyOchre} metalness={0.4} roughness={0.38} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
