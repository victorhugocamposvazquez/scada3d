import type { PlantAsset } from '../types/scada';
import { getDefaultPlcBinding } from '../utils/refrigerationMath';

export type AutomationLevelId = 0 | 1 | 2 | 3 | 4;

export interface AutomationLevelMeta {
  level: AutomationLevelId;
  name: string;
  shortDesc: string;
  does: string;
  neverDoes: string;
  badgeColor: string;
}

export const AUTOMATION_PRINCIPLES = [
  {
    title: 'Solo consignas acotadas',
    desc: 'El optimizador ajusta temperaturas y presiones objetivo dentro de límites cerrados. Nunca toca seguridades, válvulas críticas ni enclavamientos.'
  },
  {
    title: 'Vuelta segura al PLC',
    desc: 'Si se corta la red, la pasarela o se activa LOTO/MAN, el autómata vuelve automáticamente a la consigna fija del frigorista.'
  },
  {
    title: 'Doble llave + prueba medida',
    desc: 'Escribir en un PLC real exige llave en panel + permiso físico en la pasarela en planta, con caducidad de 2 min por orden.'
  }
] as const;

export const AUTOMATION_LEVELS: AutomationLevelMeta[] = [
  {
    level: 0,
    name: 'Nivel 0 · Mirar',
    shortDesc: 'Solo lectura OPC-UA (Modo Sombra). Recopila histórico real y construye línea base.',
    does: 'Lee variables de la pasarela Go, verifica saturación NH₃/CO₂ y guarda histórico sin proponer ni escribir.',
    neverDoes: 'No escribe en el autómata ni envía avisos de consigna.',
    badgeColor: '#94a3b8'
  },
  {
    level: 1,
    name: 'Nivel 1 · Avisar',
    shortDesc: 'Detecta desviaciones reales (puerta abierta, approach alto, sobreconsumo) sobre la base propia.',
    does: 'Compara el rendimiento actual contra el histórico de cada equipo y alerta al técnico.',
    neverDoes: 'No propone ni modifica ninguna consigna.',
    badgeColor: '#38bdf8'
  },
  {
    level: 2,
    name: 'Nivel 2 · Proponer',
    shortDesc: 'Calcula consignas óptimas Punta/Llana/Valle y el operador las aprueba con 1 clic.',
    does: 'Simula la inercia térmica (aire + género) y muestra el ahorro en €/día antes de aplicar.',
    neverDoes: 'Nunca escribe automáticamente sin aprobación humana.',
    badgeColor: '#f59e0b'
  },
  {
    level: 3,
    name: 'Nivel 3 · Aplicar con aviso',
    shortDesc: 'Programa cambios de consigna por tramo tarifario avisando antes con ventana de cancelación.',
    does: 'Envía consignas acotadas mediante doble llave con vuelta automática al valor original si hay incidencia.',
    neverDoes: 'No actúa sobre equipos en MAN o LOTO ni supera techos de producto.',
    badgeColor: '#a78bfa'
  },
  {
    level: 4,
    name: 'Nivel 4 · Automático',
    shortDesc: 'Lazo cerrado supervisado continuo dentro de la envolvente de seguridad del PLC.',
    does: 'Optimiza consignas de cámaras, condensación flotante y reparto VFD en continuo; baja de nivel solo si detecta anomalía.',
    neverDoes: 'Nunca sube de nivel solo ni anula seguridades del PLC.',
    badgeColor: '#34d399'
  }
];

/**
 * Exact telemetry reading contract spoken by Gradiox Go OPC-UA Gateway (pasarela-opcua).
 * Matches `LecturaOpc = { v: string; t: number; x: boolean | number | string | null; c?: string }`
 */
export interface GatewayOpcReading {
  v: string;
  t: number;
  x: boolean | number | string | null;
  c?: string;
}

export function buildGatewaySnapshot(assets: PlantAsset[]): {
  protocolo: number;
  generado: string;
  lecturas: GatewayOpcReading[];
} {
  const now = Date.now();
  const lecturas: GatewayOpcReading[] = assets.map((a) => {
    const binding = getDefaultPlcBinding(a);
    const val =
      a.type === 'compressor'
        ? Number(a.vfd.toFixed(1))
        : a.type === 'vessel'
          ? Number(a.levelPct.toFixed(1))
          : a.type === 'condenser'
            ? Number(a.outletTemp.toFixed(1))
            : Number(a.temp.toFixed(1));
    return {
      v: binding.nodeId,
      t: now,
      x: val,
      c: a.controlMode === 'loto' ? 'LOTO' : a.status !== 'ok' ? a.status.toUpperCase() : undefined
    };
  });
  return {
    protocolo: 1,
    generado: new Date(now).toISOString(),
    lecturas
  };
}
