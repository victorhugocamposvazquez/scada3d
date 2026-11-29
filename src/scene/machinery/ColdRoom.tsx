import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { ChamberAsset, Lens3D } from '../../types/scada';
import { getIndustrialTextures } from '../textures';

function tempToColdHex(t: number): string {
  const n = Math.max(0, Math.min(1, (t + 40) / 50));
  const c = new THREE.Color();
  c.setHSL(0.58 - n * 0.45, 0.88, 0.45);
  return `#${c.getHexString()}`;
}

export function ColdRoom({
  asset,
  lens,
  cutaway,
  cinemaNight,
  isSelected,
  isHovered,
  onSelect,
  onHover
}: {
  asset: ChamberAsset;
  lens: Lens3D;
  cutaway: boolean;
  cinemaNight: boolean;
  isSelected: boolean;
  isHovered: boolean;
  onSelect: () => void;
  onHover: (v: boolean) => void;
}) {
  const tex = useMemo(() => getIndustrialTextures(), []);
  const doorRef = useRef<THREE.Group>(null);
  const mistRef = useRef<THREE.Group>(null);

  useFrame((state, delta) => {
    if (doorRef.current) {
      const targetX = asset.doorOpen ? 1.42 : 0;
      doorRef.current.position.x += (targetX - doorRef.current.position.x) * Math.min(1, delta * 5.5);
    }
    if (mistRef.current && asset.doorOpen) {
      const t = state.clock.elapsedTime;
      mistRef.current.children.forEach((child, idx) => {
        const ph = (t * 0.65 + idx * 0.2) % 1;
        child.position.z = asset.size[2] / 2 + 0.22 + ph * 1.65;
        child.position.y = 0.26 + Math.sin(ph * Math.PI) * 0.42;
        child.scale.setScalar(0.55 + ph * 0.7);
        const mat = (child as THREE.Mesh).material as THREE.MeshStandardMaterial;
        mat.opacity = (1 - ph) * 0.24;
      });
    }
  });

  const [sx, sy, sz] = asset.size;
  const isTunnel = asset.type === 'tunnel';

  const wallColor =
    lens === 'thermal'
      ? tempToColdHex(asset.temp)
      : lens === 'flow'
        ? '#2d3748'
        : isTunnel
          ? '#c5d2de'
          : '#dce4ec';

  const frameColor = isSelected ? '#38bdf8' : '#d8e0e8';
  const statusLightColor = asset.doorOpen ? '#f59e0b' : asset.defrost ? '#fb923c' : '#22c55e';
  const ringColor =
    asset.status === 'error' ? '#ef4444' : asset.status === 'warn' ? '#f59e0b' : '#38bdf8';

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
      {/* Cold Room Interior Insulated Floor */}
      <mesh position={[0, 0.04, 0]} receiveShadow>
        <boxGeometry args={[sx - 0.14, 0.08, sz - 0.14]} />
        <meshStandardMaterial
          color={lens === 'thermal' ? tempToColdHex(asset.temp) : cinemaNight ? '#334155' : '#94a3b8'}
          map={tex.floorMap}
          roughness={0.45}
          metalness={0.22}
        />
      </mesh>

      {/* Interior Cutaway: Pallet Racks + Individual Euro-Pallet Cartons + Detailed Ceiling Evaporators */}
      {cutaway && !isTunnel && (
        <group>
          {[-1.38, 1.38].map((rx) => (
            <group key={rx} position={[rx, 0, -0.5]}>
              {/* Heavy Blue Steel Racking Uprights */}
              {[-0.95, 0.95].map((rz) => (
                <group key={rz}>
                  <mesh position={[-0.45, 1.25, rz]} castShadow>
                    <boxGeometry args={[0.06, 2.42, 0.06]} />
                    <meshStandardMaterial color="#1d4ed8" metalness={0.62} roughness={0.38} />
                  </mesh>
                  <mesh position={[0.45, 1.25, rz]} castShadow>
                    <boxGeometry args={[0.06, 2.42, 0.06]} />
                    <meshStandardMaterial color="#1d4ed8" metalness={0.62} roughness={0.38} />
                  </mesh>
                </group>
              ))}
              {/* Orange Steel Crossbeams + Two Individual Euro-Pallets per Level */}
              {[0, 1].map((lv) => (
                <group key={lv} position={[0, lv * 1.14, 0]}>
                  {lv === 1 &&
                    [-0.45, 0.45].map((bx) => (
                      <mesh key={bx} position={[bx, 0.04, 0]}>
                        <boxGeometry args={[0.05, 0.07, 1.98]} />
                        <meshStandardMaterial color="#ea580c" roughness={0.45} metalness={0.4} />
                      </mesh>
                    ))}
                  {[-0.54, 0.54].map((pz, pIdx) => (
                    <group key={pIdx} position={[0, 0.11, pz]}>
                      {/* Wooden Euro-Pallet */}
                      <mesh castShadow>
                        <boxGeometry args={[0.92, 0.09, 0.96]} />
                        <meshStandardMaterial color="#855832" roughness={0.92} metalness={0.02} />
                      </mesh>
                      {/* Stacked Individual Cartons (2x2x2) */}
                      {[-0.21, 0.21].map((cx, ci) =>
                        [-0.22, 0.22].map((cz, cj) =>
                          [0.2, 0.52].map((cy, ck) => (
                            <mesh
                              key={`${ci}-${cj}-${ck}`}
                              position={[cx, cy, cz]}
                              castShadow
                              receiveShadow
                            >
                              <boxGeometry args={[0.39, 0.29, 0.41]} />
                              <meshStandardMaterial
                                color={
                                  lens === 'thermal'
                                    ? tempToColdHex(asset.temp + 1.5)
                                    : (ci + cj + ck) % 2 === 0
                                      ? '#c9ab88'
                                      : '#b99976'
                                }
                                roughness={0.78}
                                metalness={0.04}
                              />
                            </mesh>
                          ))
                        )
                      )}
                      {/* Translucent Stretch-Wrap Film Sleeve */}
                      <mesh position={[0, 0.36, 0]}>
                        <boxGeometry args={[0.85, 0.64, 0.89]} />
                        <meshStandardMaterial
                          color="#e2e8f0"
                          transparent
                          opacity={0.14}
                          roughness={0.18}
                          metalness={0.1}
                          depthWrite={false}
                        />
                      </mesh>
                    </group>
                  ))}
                </group>
              ))}
            </group>
          ))}

          {/* Dual Ceiling Güntner-Style Industrial Evaporators with Drip Pan & Wire Fan Guards */}
          {[-1.12, 1.12].map((ex) => (
            <group key={ex} position={[ex, sy - 0.68, -sz / 2 + 0.58]}>
              <mesh castShadow>
                <boxGeometry args={[1.52, 0.58, 0.62]} />
                <meshStandardMaterial
                  color={asset.defrost ? '#fb923c' : '#dce4ec'}
                  emissive={asset.defrost ? '#ea580c' : '#000000'}
                  emissiveIntensity={asset.defrost ? 1.0 : 0}
                  map={tex.steelMap}
                  metalness={0.82}
                  roughness={0.25}
                />
              </mesh>
              {/* Condensate Drain Pan */}
              <mesh position={[0, -0.31, 0]}>
                <boxGeometry args={[1.56, 0.04, 0.66]} />
                <meshStandardMaterial color="#94a3b8" metalness={0.85} roughness={0.28} />
              </mesh>
              {[-0.4, 0.4].map((fx) => (
                <group key={fx} position={[fx, 0, 0.32]}>
                  <mesh rotation={[Math.PI / 2, 0, 0]}>
                    <cylinderGeometry args={[0.21, 0.21, 0.05, 18]} />
                    <meshStandardMaterial color="#0f172a" metalness={0.6} roughness={0.5} />
                  </mesh>
                  {[0.1, 0.17].map((gr) => (
                    <mesh key={gr} position={[0, 0, 0.03]}>
                      <torusGeometry args={[gr, 0.008, 6, 20]} />
                      <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
                    </mesh>
                  ))}
                </group>
              ))}
            </group>
          ))}

          {/* Interior Cold-Room LED Strip */}
          <mesh position={[0, sy - 0.16, 0.3]}>
            <boxGeometry args={[2.2, 0.04, 0.14]} />
            <meshStandardMaterial
              color="#f0f9ff"
              emissive="#bae6fd"
              emissiveIntensity={cinemaNight ? 1.8 : 0.8}
              toneMapped={false}
            />
          </mesh>
        </group>
      )}

      {/* Blast Freezer Tunnel Interior */}
      {cutaway && isTunnel && (
        <group>
          {[-3.1, 0, 3.1].map((tx) => (
            <group key={tx} position={[tx, 0, 0]}>
              <mesh position={[0, 1.45, -0.72]} castShadow>
                <boxGeometry args={[2.25, 2.4, 0.62]} />
                <meshStandardMaterial
                  color={asset.defrost ? '#fb923c' : '#e2e8f0'}
                  map={tex.steelMap}
                  metalness={0.88}
                  roughness={0.2}
                />
              </mesh>
              <mesh position={[0, 0.94, 0.42]} castShadow>
                <boxGeometry args={[1.55, 1.52, 0.88]} />
                <meshStandardMaterial
                  color={lens === 'thermal' ? tempToColdHex(asset.temp + 2) : '#efeae2'}
                  map={tex.cargoMap}
                  roughness={0.5}
                />
              </mesh>
            </group>
          ))}
        </group>
      )}

      {/* Structural Brushed Stainless Perimeter Frame */}
      {[
        [-sx / 2, -sz / 2],
        [sx / 2, -sz / 2],
        [sx / 2, sz / 2],
        [-sx / 2, sz / 2]
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, sy / 2, cz]} castShadow>
          <boxGeometry args={[0.12, sy, 0.12]} />
          <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.22} />
        </mesh>
      ))}
      <mesh position={[0, sy, -sz / 2]}>
        <boxGeometry args={[sx, 0.12, 0.12]} />
        <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[0, sy, sz / 2]}>
        <boxGeometry args={[sx, 0.12, 0.12]} />
        <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[-sx / 2, sy, 0]}>
        <boxGeometry args={[0.12, 0.12, sz]} />
        <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.22} />
      </mesh>
      <mesh position={[sx / 2, sy, 0]}>
        <boxGeometry args={[0.12, 0.12, sz]} />
        <meshStandardMaterial color={frameColor} metalness={0.88} roughness={0.22} />
      </mesh>

      {/* Animated Heavy Insulated Sliding Cold-Room Door + Overhead Rail + Safety Bollards */}
      {!isTunnel && (
        <group>
          {/* Yellow Steel Forklift Protection Bollards flanking doorway */}
          {[-1.08, 1.08].map((bx) => (
            <mesh key={bx} position={[bx, 0.52, sz / 2 + 0.34]} castShadow>
              <cylinderGeometry args={[0.065, 0.065, 1.04, 14]} />
              <meshStandardMaterial color="#eab308" metalness={0.35} roughness={0.38} />
            </mesh>
          ))}
          <mesh position={[0, 0.14, sz / 2]}>
            <boxGeometry args={[sx, 0.28, 0.1]} />
            <meshStandardMaterial color="#b8c4d0" map={tex.steelMap} metalness={0.86} roughness={0.26} />
          </mesh>
          <mesh position={[0.68, 2.74, sz / 2 + 0.11]}>
            <boxGeometry args={[3.18, 0.08, 0.08]} />
            <meshStandardMaterial color="#1f2937" metalness={0.86} roughness={0.28} />
          </mesh>
          <mesh position={[0, 2.94, sz / 2 + 0.06]}>
            <boxGeometry args={[1.48, 0.055, 0.04]} />
            <meshStandardMaterial
              color={statusLightColor}
              emissive={statusLightColor}
              emissiveIntensity={2.0}
              toneMapped={false}
            />
          </mesh>

          <group ref={doorRef}>
            {/* Overhead Stainless Trolley Rollers */}
            {[-0.48, 0.48].map((rx) => (
              <mesh key={rx} position={[rx, 2.68, sz / 2 + 0.11]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.06, 0.06, 0.05, 14]} />
                <meshStandardMaterial color="#cbd5e1" metalness={0.92} roughness={0.2} />
              </mesh>
            ))}
            <mesh position={[0, 1.32, sz / 2 + 0.09]} castShadow receiveShadow>
              <boxGeometry args={[1.54, 2.58, 0.16]} />
              <meshStandardMaterial
                color={asset.doorOpen ? '#f59e0b' : '#e2e8f0'}
                map={tex.panelMap}
                bumpMap={tex.panelBump}
                bumpScale={0.02}
                metalness={0.65}
                roughness={0.26}
              />
            </mesh>
            <mesh position={[-0.54, 1.24, sz / 2 + 0.2]}>
              <boxGeometry args={[0.07, 0.5, 0.06]} />
              <meshStandardMaterial color="#1f2937" metalness={0.9} roughness={0.22} />
            </mesh>
          </group>

          {/* Cold Frost Mist Rolling Out Under Open Sliding Door */}
          {asset.doorOpen && (
            <group ref={mistRef}>
              {[-0.45, -0.2, 0.05, 0.3, 0.55].map((mx, i) => (
                <mesh key={i} position={[mx, 0.3, sz / 2 + 0.5]}>
                  <sphereGeometry args={[0.44, 12, 10]} />
                  <meshStandardMaterial
                    color="#e0f2fe"
                    transparent
                    opacity={0.2}
                    depthWrite={false}
                    roughness={0.95}
                  />
                </mesh>
              ))}
            </group>
          )}
        </group>
      )}

      {/* Translucent Architectural Cutaway Walls OR Solid Ribbed Sandwich Panel Enclosure */}
      <group>
        <mesh position={[0, sy / 2, -sz / 2]}>
          <boxGeometry args={[sx, sy, 0.06]} />
          <meshStandardMaterial
            color={wallColor}
            map={tex.panelMap}
            bumpMap={tex.panelBump}
            bumpScale={0.02}
            transparent={cutaway}
            opacity={cutaway ? 0.18 : 0.96}
            depthWrite={!cutaway}
            metalness={0.55}
            roughness={0.26}
          />
        </mesh>
        <mesh position={[0, sy / 2, sz / 2]}>
          <boxGeometry args={[sx, sy, 0.06]} />
          <meshStandardMaterial
            color={wallColor}
            map={tex.panelMap}
            transparent={cutaway}
            opacity={cutaway ? 0.12 : 0.96}
            depthWrite={!cutaway}
            metalness={0.55}
            roughness={0.26}
          />
        </mesh>
        <mesh position={[-sx / 2, sy / 2, 0]}>
          <boxGeometry args={[0.06, sy, sz]} />
          <meshStandardMaterial
            color={wallColor}
            map={tex.panelMap}
            transparent={cutaway}
            opacity={cutaway ? 0.16 : 0.96}
            depthWrite={!cutaway}
            metalness={0.55}
            roughness={0.26}
          />
        </mesh>
        <mesh position={[sx / 2, sy / 2, 0]}>
          <boxGeometry args={[0.06, sy, sz]} />
          <meshStandardMaterial
            color={wallColor}
            map={tex.panelMap}
            transparent={cutaway}
            opacity={cutaway ? 0.16 : 0.96}
            depthWrite={!cutaway}
            metalness={0.55}
            roughness={0.26}
          />
        </mesh>
        {!cutaway && (
          <mesh position={[0, sy, 0]}>
            <boxGeometry args={[sx, 0.08, sz]} />
            <meshStandardMaterial
              color={wallColor}
              map={tex.panelMap}
              metalness={0.55}
              roughness={0.28}
            />
          </mesh>
        )}
      </group>

      {/* Selection Floor Border */}
      {(isSelected || isHovered || asset.status !== 'ok') && (
        <group position={[0, 0.025, 0]}>
          <mesh position={[0, 0, sz / 2 + 0.25]}>
            <boxGeometry args={[sx + 0.5, 0.02, 0.04]} />
            <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={1.8} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, -sz / 2 - 0.25]}>
            <boxGeometry args={[sx + 0.5, 0.02, 0.04]} />
            <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={1.8} toneMapped={false} />
          </mesh>
        </group>
      )}
    </group>
  );
}
