import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { resolveGlbConfig } from '../../data/assetRegistry';
import { usePlantStore } from '../../store/usePlantStore';
import type { CondenserAsset, Lens3D } from '../../types/scada';
import { AssetModelLoader } from '../AssetModelLoader';
import { getIndustrialTextures } from '../textures';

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
    asset.status === 'error' ? '#ef4444' : asset.status === 'warn' ? '#f59e0b' : '#38bdf8';

  const [sx, , sz] = asset.size;

  const proceduralAssembly = (
    <group>
      {/* Sump Basin Base */}
      <mesh position={[0, 0.36, 0]} castShadow receiveShadow>
        <boxGeometry args={[sx, 0.72, sz]} />
        <meshStandardMaterial color="#27313d" metalness={0.78} roughness={0.36} />
      </mesh>

      {/* Main Galvanized / Brushed Stainless Casing */}
      <mesh position={[0, 1.64, 0]} castShadow receiveShadow>
        <boxGeometry args={[sx - 0.08, 1.88, sz - 0.08]} />
        <meshStandardMaterial
          color={bodyColor}
          map={tex.steelMap}
          bumpMap={tex.steelBump}
          bumpScale={0.015}
          metalness={0.86}
          roughness={0.24}
        />
      </mesh>

      {/* Inspection Access Door + Handle */}
      <mesh position={[sx * 0.32, 1.65, sz / 2 - 0.01]} castShadow>
        <boxGeometry args={[0.64, 0.88, 0.05]} />
        <meshStandardMaterial color="#dfe7ef" metalness={0.88} roughness={0.24} />
      </mesh>
      <mesh position={[sx * 0.32 - 0.22, 1.65, sz / 2 + 0.03]}>
        <boxGeometry args={[0.04, 0.22, 0.04]} />
        <meshStandardMaterial color="#1f2937" metalness={0.84} roughness={0.3} />
      </mesh>

      {/* Air Intake Louver Slats */}
      {[0, 1, 2, 3].map((l) => (
        <mesh key={l} position={[-0.36, 0.88 + l * 0.21, sz / 2 - 0.01]}>
          <boxGeometry args={[sx - 1.24, 0.065, 0.08]} />
          <meshStandardMaterial color="#1f2937" metalness={0.82} roughness={0.34} />
        </mesh>
      ))}

      {/* External Water Recirculation Pump + Bolted Flange + Vertical Spray Header Riser */}
      <mesh position={[-sx / 2 - 0.22, 0.36, 0.4]} rotation={[0, 0, Math.PI / 2]} castShadow>
        <cylinderGeometry args={[0.18, 0.18, 0.42, 18]} />
        <meshStandardMaterial color="#1a5699" metalness={0.5} roughness={0.32} />
      </mesh>
      <mesh position={[-sx / 2 - 0.14, 1.38, 0.4]} castShadow>
        <cylinderGeometry args={[0.058, 0.058, 2.02, 14]} />
        <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
      </mesh>

      {/* Dual Shrouded Axial Fan Cowls + Spinning 5-Blade Rotors + Wire Guard Rings */}
      {[-0.92, 0.92].map((ox, idx) => (
        <group key={ox} position={[ox, 2.78, 0]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.78, 0.82, 0.48, 26]} />
            <meshStandardMaterial color="#27313d" metalness={0.82} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.06, 0]}>
            <cylinderGeometry args={[0.68, 0.68, 0.4, 22]} />
            <meshStandardMaterial color="#0b0f17" metalness={0.3} roughness={0.8} />
          </mesh>
          {/* Protective Concentric Wire Fan Guard Rings */}
          {[0.28, 0.48, 0.66].map((gr) => (
            <mesh key={gr} position={[0, 0.27, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <torusGeometry args={[gr, 0.012, 8, 28]} />
              <meshStandardMaterial color="#cbd5e1" metalness={0.9} roughness={0.22} />
            </mesh>
          ))}
          <group ref={idx === 0 ? fan1Ref : fan2Ref} position={[0, 0.19, 0]}>
            <mesh>
              <cylinderGeometry args={[0.15, 0.15, 0.12, 16]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.18} />
            </mesh>
            {[0, 1, 2, 3, 4].map((b) => (
              <mesh key={b} rotation={[0.2, b * ((Math.PI * 2) / 5), 0]}>
                <boxGeometry args={[1.24, 0.028, 0.13]} />
                <meshStandardMaterial color="#d5dde6" metalness={0.88} roughness={0.22} />
              </mesh>
            ))}
          </group>
        </group>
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
      {(isSelected || isHovered || asset.status !== 'ok') && (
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
      <AssetModelLoader config={glbConfig} targetSize={asset.size} fallback={proceduralAssembly} />
    </group>
  );
}
