import { useMemo } from 'react';
import { resolveGlbConfig } from '../../data/assetRegistry';
import { usePlantStore } from '../../store/usePlantStore';
import type { Lens3D, VesselAsset } from '../../types/scada';
import { AssetModelLoader } from '../AssetModelLoader';
import { getIndustrialTextures } from '../textures';
import { BoltedFlange, createAsmeVesselGeometry, DialPressureGauge } from './cadPrimitives';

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
  const drumGeo = useMemo(() => createAsmeVesselGeometry(0.88, 2.24, 0.38, 36), []);
  const domeGeo = useMemo(() => createAsmeVesselGeometry(0.34, 0.72, 0.36, 26), []);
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
    asset.controlMode === 'loto'
      ? '#e879f9'
      : asset.status === 'error'
        ? '#ef4444'
        : asset.status === 'warn' || asset.controlMode === 'manual'
          ? '#f59e0b'
          : '#38bdf8';

  const needleAngle = -1.1 + Math.min(1, Math.max(0, asset.pressureBar / 16)) * 2.2;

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

      {/* Main Brushed Stainless ASME Horizontal Pressure Drum (LatheGeometry torispherical heads!) */}
      <group position={[0, 1.54, 0]}>
        <mesh geometry={drumGeo} rotation={[Math.PI / 2, 0, 0]} castShadow receiveShadow>
          <meshStandardMaterial
            color={vesselColor}
            map={tex.steelMap}
            bumpMap={tex.steelBump}
            bumpScale={0.015}
            metalness={0.82}
            roughness={0.23}
          />
        </mesh>

        {/* Polished Reinforcing Girth Bands */}
        {[-0.78, 0, 0.78].map((gz) => (
          <mesh key={gz} position={[0, 0, gz]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.905, 0.905, 0.055, 36]} />
            <meshStandardMaterial color="#eef4fa" metalness={0.94} roughness={0.14} />
          </mesh>
        ))}

        {/* Bolted 12-Bolt Side ASME Manway Hatch Cover */}
        <mesh position={[0, 0, 1.52]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.3, 0.3, 0.18, 22]} />
          <meshStandardMaterial color="#1f2937" metalness={0.84} roughness={0.28} />
        </mesh>
        <BoltedFlange
          position={[0, 0, 1.62]}
          rotation={[Math.PI / 2, 0, 0]}
          radius={0.35}
          thickness={0.05}
          boltCount={12}
          color="#334155"
        />

        {/* Top Suction Dome + 3-Way Valve + Dual Safety Relief Valve Tree */}
        <group position={[0, 1.0, -0.55]}>
          <mesh geometry={domeGeo} castShadow>
            <meshStandardMaterial
              color={vesselColor}
              map={tex.steelMap}
              metalness={0.82}
              roughness={0.23}
            />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <cylinderGeometry args={[0.048, 0.048, 0.36, 12]} />
            <meshStandardMaterial color="#1f2937" metalness={0.85} roughness={0.28} />
          </mesh>
          <BoltedFlange position={[0, 0.52, 0]} radius={0.13} thickness={0.035} boltCount={6} />
          {[-0.18, 0.18].map((rx) => (
            <mesh key={rx} position={[rx, 0.8, 0]}>
              <cylinderGeometry args={[0.058, 0.058, 0.24, 12]} />
              <meshStandardMaterial color="#dc2626" metalness={0.62} roughness={0.28} />
            </mesh>
          ))}
        </group>

        {/* Illuminated Magnetic Sight-Glass Level Column + Analog Pressure Gauge */}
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
        <DialPressureGauge
          position={[0.96, 0.94, 0.36]}
          rotation={[0, Math.PI / 2, 0]}
          needleAngle={needleAngle}
        />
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
              <cylinderGeometry args={[0.2, 0.2, 0.66, 22]} />
              <meshStandardMaterial color="#1a5699" metalness={0.5} roughness={0.32} />
            </mesh>
            <BoltedFlange
              position={[0.42, 0.38, 0]}
              rotation={[0, 0, Math.PI / 2]}
              radius={0.19}
              thickness={0.045}
              boltCount={8}
              color="#cbd5e1"
            />
          </group>
        ))}
    </group>
  );

  const isPlateHx = asset.catalogPreset === 'plate_hx';

  const plateHxAssembly = (
    <group>
      {/* Heavy Steel Mounting Base */}
      <mesh position={[0, 0.12, 0]} castShadow receiveShadow>
        <boxGeometry args={[1.65, 0.24, 2.2]} />
        <meshStandardMaterial color="#334155" metalness={0.84} roughness={0.32} />
      </mesh>
      {/* Front & Back Heavy Clamping Frame Plates (Industrial Blue) */}
      {[-0.65, 0.65].map((fz) => (
        <mesh key={fz} position={[0, 1.15, fz]} castShadow>
          <boxGeometry args={[1.15, 1.85, 0.16]} />
          <meshStandardMaterial color="#1d4ed8" metalness={0.55} roughness={0.3} />
        </mesh>
      ))}
      {/* Corrugated Stainless Plate Pack */}
      {Array.from({ length: 14 }).map((_, i) => (
        <mesh key={i} position={[0, 1.15, -0.52 + i * 0.08]} castShadow>
          <boxGeometry args={[1.04, 1.72, 0.035]} />
          <meshStandardMaterial color="#dce6f0" metalness={0.92} roughness={0.2} />
        </mesh>
      ))}
      {/* Tie-Bolt Threaded Rods */}
      {[
        [-0.5, 0.5],
        [0.5, 0.5],
        [-0.5, 1.8],
        [0.5, 1.8]
      ].map(([bx, by], i) => (
        <mesh key={i} position={[bx, by, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.032, 0.032, 1.7, 10]} />
          <meshStandardMaterial color="#94a3b8" metalness={0.9} roughness={0.22} />
        </mesh>
      ))}
      {/* 4 Flanged Cascade Ports (NH3 & CO2) */}
      {[
        [-0.28, 1.62, 0.82],
        [0.28, 1.62, 0.82],
        [-0.28, 0.68, 0.82],
        [0.28, 0.68, 0.82]
      ].map(([px, py, pz], i) => (
        <mesh key={i} position={[px, py, pz]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.085, 0.085, 0.24, 16]} />
          <meshStandardMaterial color={i < 2 ? '#e2e8f0' : '#38bdf8'} metalness={0.86} roughness={0.22} />
        </mesh>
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
        <mesh position={[0, 0.025, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.65, 1.74, 36]} />
          <meshStandardMaterial color={ringColor} emissive={ringColor} emissiveIntensity={1.8} toneMapped={false} />
        </mesh>
      )}
      {isPlateHx ? (
        plateHxAssembly
      ) : (
        <AssetModelLoader config={glbConfig} targetSize={asset.size} fallback={proceduralAssembly} />
      )}
    </group>
  );
}
