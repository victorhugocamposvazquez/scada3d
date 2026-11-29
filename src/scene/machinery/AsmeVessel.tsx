import { useMemo } from 'react';
import { resolveGlbConfig } from '../../data/assetRegistry';
import { usePlantStore } from '../../store/usePlantStore';
import type { Lens3D, VesselAsset } from '../../types/scada';
import { AssetModelLoader } from '../AssetModelLoader';
import { getIndustrialTextures } from '../textures';

export function AsmeVessel({
  asset,
  lens,
  isSelected,
  isHovered,
  onSelect,
  onHover
}: {
  asset: VesselAsset;
  lens: Lens3D;
  isSelected: boolean;
  isHovered: boolean;
  onSelect: () => void;
  onHover: (v: boolean) => void;
}) {
  const tex = useMemo(() => getIndustrialTextures(), []);
  const glbOverrides = usePlantStore((s) => s.glbOverrides);
  const glbConfig = resolveGlbConfig(asset.id, asset.type, glbOverrides);

  const isLow = asset.id === 'SEP-01';
  const vesselColor =
    lens === 'thermal'
      ? isLow
        ? '#0ea5e9'
        : '#f97316'
      : lens === 'flow'
        ? '#334155'
        : isLow
          ? '#d6dee7'
          : '#d0cac0';

  const liquidColor = isLow ? '#38bdf8' : '#f59e0b';
  const liquidHeight = Math.max(0.1, (asset.levelPct / 100) * 1.38);
  const ringColor =
    asset.status === 'error' ? '#ef4444' : asset.status === 'warn' ? '#f59e0b' : '#38bdf8';

  const proceduralAssembly = (
    <group>
      {/* Concrete Plinths & Steel Saddle Supports */}
      {[-1.02, 1.02].map((zo) => (
        <group key={zo} position={[0, 0, zo]}>
          <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.6, 0.24, 0.44]} />
            <meshStandardMaterial
              color="#6b7280"
              map={tex.concreteMap}
              bumpMap={tex.concreteBump}
              bumpScale={0.02}
              roughness={0.86}
            />
          </mesh>
          <mesh position={[0, 0.5, 0]} castShadow>
            <boxGeometry args={[1.42, 0.58, 0.2]} />
            <meshStandardMaterial color="#1f2937" metalness={0.82} roughness={0.34} />
          </mesh>
        </group>
      ))}

      {/* Main Brushed Stainless ASME Horizontal Pressure Drum */}
      <group position={[0, 1.54, 0]}>
        <mesh rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[0.88, 0.88, 2.34, 32]} />
          <meshStandardMaterial
            color={vesselColor}
            map={tex.steelMap}
            bumpMap={tex.steelBump}
            bumpScale={0.015}
            metalness={0.92}
            roughness={0.18}
          />
        </mesh>
        {/* Hemispherical Dished Heads */}
        {[-1.17, 1.17].map((ez) => (
          <mesh key={ez} position={[0, 0, ez]} scale={[1, 1, 0.64]} castShadow>
            <sphereGeometry args={[0.88, 24, 18]} />
            <meshStandardMaterial
              color={vesselColor}
              map={tex.steelMap}
              metalness={0.92}
              roughness={0.18}
            />
          </mesh>
        ))}
        {/* Polished Reinforcing Girth Bands */}
        {[-0.78, 0, 0.78].map((gz) => (
          <mesh key={gz} position={[0, 0, gz]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.905, 0.905, 0.055, 32]} />
            <meshStandardMaterial color="#eef4fa" metalness={0.96} roughness={0.12} />
          </mesh>
        ))}

        {/* Bolted Side ASME Manway Hatch Cover */}
        <mesh position={[0, 0, 1.66]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.34, 0.34, 0.14, 20]} />
          <meshStandardMaterial color="#1f2937" metalness={0.86} roughness={0.28} />
        </mesh>
        <mesh position={[0, 0, 1.74]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.29, 0.04, 10, 20]} />
          <meshStandardMaterial color="#e2e8f0" metalness={0.94} roughness={0.18} />
        </mesh>

        {/* Top Suction Dome + Dual Safety Relief Valve Tree (Y-manifold) */}
        <group position={[0, 1.0, -0.55]}>
          <mesh castShadow>
            <cylinderGeometry args={[0.34, 0.34, 0.86, 22]} />
            <meshStandardMaterial
              color={vesselColor}
              map={tex.steelMap}
              metalness={0.92}
              roughness={0.18}
            />
          </mesh>
          <mesh position={[0, 0.44, 0]} scale={[1, 0.65, 1]}>
            <sphereGeometry args={[0.34, 20, 14]} />
            <meshStandardMaterial color={vesselColor} metalness={0.92} roughness={0.18} />
          </mesh>
          <mesh position={[0, 0.72, 0]}>
            <cylinderGeometry args={[0.048, 0.048, 0.36, 12]} />
            <meshStandardMaterial color="#1f2937" metalness={0.85} roughness={0.28} />
          </mesh>
          {[-0.18, 0.18].map((rx) => (
            <mesh key={rx} position={[rx, 0.94, 0]}>
              <cylinderGeometry args={[0.058, 0.058, 0.24, 12]} />
              <meshStandardMaterial color="#dc2626" metalness={0.62} roughness={0.28} />
            </mesh>
          ))}
        </group>

        {/* Illuminated Magnetic Sight-Glass Level Column */}
        <mesh position={[0.94, 0, 0.36]} castShadow>
          <boxGeometry args={[0.14, 1.5, 0.16]} />
          <meshStandardMaterial color="#1f2937" metalness={0.84} roughness={0.28} />
        </mesh>
        <mesh position={[1.01, -0.69 + liquidHeight / 2, 0.36]}>
          <boxGeometry args={[0.06, liquidHeight, 0.1]} />
          <meshStandardMaterial
            color={liquidColor}
            emissive={liquidColor}
            emissiveIntensity={2.0}
            roughness={0.1}
            toneMapped={false}
          />
        </mesh>
      </group>

      {/* Twin Hermetic NH3 Liquid Recirculation Pumps under SEP-01 */}
      {isLow &&
        [-0.44, 0.44].map((pz) => (
          <group key={pz} position={[0.42, 0, pz]}>
            <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
              <boxGeometry args={[0.94, 0.18, 0.48]} />
              <meshStandardMaterial color="#6b7280" map={tex.concreteMap} roughness={0.85} />
            </mesh>
            <mesh position={[0.04, 0.38, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.2, 0.2, 0.66, 20]} />
              <meshStandardMaterial color="#123e6b" metalness={0.76} roughness={0.3} />
            </mesh>
            <mesh position={[0.44, 0.38, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.15, 0.15, 0.14, 16]} />
              <meshStandardMaterial color="#e2e8f0" metalness={0.92} roughness={0.2} />
            </mesh>
          </group>
        ))}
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
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.65, 1.74, 36]} />
          <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={1.8} toneMapped={false} />
        </mesh>
      )}
      <AssetModelLoader config={glbConfig} targetSize={asset.size} fallback={proceduralAssembly} />
    </group>
  );
}
