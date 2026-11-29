import type { AssetType, GlbModelConfig } from '../types/scada';

/**
 * Registro central de modelos .glb para sustituir equipos procedurales por CAD reales.
 *
 * Para usar modelos CAD propios en producción:
 * 1. Copia tu archivo .glb optimizado en /public/models/ (ej. /public/models/comp-screw.glb)
 * 2. Asigna aquí la ruta por tipo de activo o por ID específico (ej. 'COMP-01').
 * 3. El componente <AssetModelLoader> lo cargará automáticamente con sombras PBR, HDRI y reflejos.
 */
export const DEFAULT_GLB_BY_TYPE: Partial<Record<AssetType, GlbModelConfig>> = {
  compressor: { url: '/models/comp-screw.glb', scale: 1.18, rotation: [-Math.PI / 2, 0, 0] }
  // vessel:     { url: '/models/vessel-asme.glb', scale: 1.05, rotation: [0, Math.PI / 2, 0] },
  // condenser:  { url: '/models/condenser-evap.glb', scale: 1, offset: [0, 0, 0] },
};

export const DEFAULT_GLB_BY_ASSET_ID: Record<string, GlbModelConfig> = {
  // 'COMP-01': { url: '/models/mycom-n200.glb', scale: 1, offset: [0, 0, 0] },
};

export function resolveGlbConfig(
  assetId: string,
  assetType: AssetType,
  runtimeOverrides: Record<string, GlbModelConfig>
): GlbModelConfig | null {
  return (
    runtimeOverrides[assetId] ??
    DEFAULT_GLB_BY_ASSET_ID[assetId] ??
    DEFAULT_GLB_BY_TYPE[assetType] ??
    null
  );
}
