import type { CustomPipeConnection, PlantAsset } from '../types/scada';

export interface PlantValidationIssue {
  id: string;
  severity: 'warn' | 'error';
  title: string;
  detail: string;
  assetIds: string[];
}

export function getEffectiveFootprint(a: PlantAsset): [number, number] {
  const quarterTurns = Math.abs(Math.round((a.rotationY ?? 0) / (Math.PI / 2))) % 2;
  return quarterTurns === 1 ? [a.size[2], a.size[0]] : [a.size[0], a.size[2]];
}

export function validatePlantLayout(
  assets: PlantAsset[],
  customPipes: CustomPipeConnection[],
  isDemo: boolean
): { issues: PlantValidationIssue[]; overlappingIds: Set<string> } {
  const issues: PlantValidationIssue[] = [];
  const overlappingIds = new Set<string>();

  // 1) Physical footprint overlap check
  for (let i = 0; i < assets.length; i++) {
    for (let j = i + 1; j < assets.length; j++) {
      const a = assets[i];
      const b = assets[j];
      const [aw, ad] = getEffectiveFootprint(a);
      const [bw, bd] = getEffectiveFootprint(b);
      const margin = 0.2; // 20cm clearance tolerance
      const dx = Math.abs(a.pos[0] - b.pos[0]);
      const dz = Math.abs(a.pos[2] - b.pos[2]);
      if (dx < (aw + bw) / 2 - margin && dz < (ad + bd) / 2 - margin) {
        overlappingIds.add(a.id);
        overlappingIds.add(b.id);
        issues.push({
          id: `overlap-${a.id}-${b.id}`,
          severity: 'warn',
          title: `Solapamiento físico: ${a.id} y ${b.id}`,
          detail: 'Separa o gira uno de los equipos para dejar pasillo de mantenimiento.',
          assetIds: [a.id, b.id]
        });
      }
    }
  }

  // 2) Thermodynamic piping coherence checks
  for (const pipe of customPipes) {
    const from = assets.find((a) => a.id === pipe.fromId);
    const to = assets.find((a) => a.id === pipe.toId);
    if (!from || !to) continue;
    const types = [from.type, to.type];

    if (pipe.kind === 'liquid' && types.includes('compressor')) {
      const comp = from.type === 'compressor' ? from : to;
      if (comp.catalogPreset !== 'glycol_skid') {
        issues.push({
          id: `pipe-slug-${pipe.id}`,
          severity: 'error',
          title: `Riesgo golpe de líquido (${from.id} ↔ ${to.id})`,
          detail: 'No conectes línea de líquido directa a un compresor sin separador de aspiración intermedio.',
          assetIds: [from.id, to.id]
        });
      }
    }

    if (pipe.kind === 'hot' && (types.includes('chamber') || types.includes('tunnel'))) {
      issues.push({
        id: `pipe-hot-cam-${pipe.id}`,
        severity: 'warn',
        title: `Gas caliente hacia cámara (${from.id} → ${to.id})`,
        detail: 'Solo válido si es derivación de desescarche por gas caliente; la descarga principal debe ir al condensador.',
        assetIds: [from.id, to.id]
      });
    }

    if (pipe.kind === 'suction' && types.includes('condenser')) {
      issues.push({
        id: `pipe-suc-cond-${pipe.id}`,
        severity: 'error',
        title: `Aspiración conectada a condensador (${from.id} ↔ ${to.id})`,
        detail: 'La aspiración proviene de cámaras o separador hacia compresores; al condensador entra descarga alta.',
        assetIds: [from.id, to.id]
      });
    }
  }

  // 3) Basic refrigeration cycle completeness for custom plants
  if (!isDemo && assets.length > 0) {
    const hasColdLoad = assets.some((a) => a.type === 'chamber' || a.type === 'tunnel');
    const hasComp = assets.some((a) => a.type === 'compressor');
    const hasMainComp = assets.some((a) => a.type === 'compressor' && a.catalogPreset !== 'glycol_skid');
    const hasCond = assets.some((a) => a.type === 'condenser');

    if (hasColdLoad && !hasComp) {
      issues.push({
        id: 'cycle-no-comp',
        severity: 'warn',
        title: 'Falta unidad de compresión o bombeo',
        detail: 'Tienes cámaras/túneles sin ningún compresor ni skid de glicol en sala de máquinas.',
        assetIds: []
      });
    }
    if (hasMainComp && !hasCond) {
      issues.push({
        id: 'cycle-no-cond',
        severity: 'warn',
        title: 'Falta rechazo de calor (Condensador / Gas Cooler)',
        detail: 'Añade un Condensador Evaporativo o Gas Cooler CO₂ para cerrar el ciclo de alta presión.',
        assetIds: []
      });
    }
  }

  return { issues, overlappingIds };
}
