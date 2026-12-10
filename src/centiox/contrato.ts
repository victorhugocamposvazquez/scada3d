// Contrato de lectura entre el Visor y Centiox Core (repositorio gradiox-app).
// Son las tres lecturas del documento «Centiox · Contrato de lectura del Visor».
// Aquí solo hay tipos: Core es quien define los datos, y este archivo los copia
// tal cual. Si el contrato cambia, se cambia primero el documento y luego esto.
//
// Las rutas son propuesta: Core todavía no las sirve.

/** Rutas de las tres lecturas, relativas a la dirección base de Centiox. */
export const RUTAS = {
  instalaciones: '/api/visor/instalaciones',
  telemetria: (id: string) => `/api/visor/instalaciones/${encodeURIComponent(id)}`,
  automatizacion: (id: string) => `/api/visor/instalaciones/${encodeURIComponent(id)}/automatizacion`
} as const;

/** Cada cuánto pregunta el Visor, igual que la app del cliente. */
export const CADA_MS = 15_000;

// ── Lectura 1: instalaciones y capacidades ──────────────────────────────────

/** Umbrales de antigüedad. Los manda Core para que solo haya una copia. */
export interface Frescura {
  /** Pasado este tiempo sin entregas, la pasarela se da por callada. */
  calladaMs: number;
  /** Un valor más viejo que esto ya no dice cómo está el equipo. */
  viejaMs: number;
}

export interface Escribible {
  /** Nombre de la variable, el mismo que en la lista de lectura. */
  n: string;
  /** Si es un sí/no; si no, es un número. */
  sino: boolean;
  min?: number;
  max?: number;
}

/**
 * Lo que Core permite en una instalación. Es informativo: quien impide una
 * escritura es Core y la pasarela, no el Visor. No hay capacidad de maniobra
 * de máquina (marcha, paro, modo, frecuencia).
 */
export interface Capacidades {
  lectura: true;
  /** true solo con las dos llaves: órdenes activadas en ops y permitidas en el programa de la planta. */
  consignas: boolean;
  /** Variables que Core admite cambiar, con sus límites. Vacía si `consignas` es false. */
  escribibles: Escribible[];
}

export interface InstalacionVisor {
  /** Id de la conexión en Core. */
  id: string;
  nombre: string;
  cliente: { id: string; nombre: string } | null;
  ubicacion: { id: string; nombre: string };
  /** La pasarela está en modo demostración: los valores no son de una planta. */
  simulada: boolean;
  /** Entregó hace menos de `calladaMs`, según el reloj de Core al contestar. */
  conectada: boolean;
  /** Última entrega de la pasarela, en ms. */
  entrega: number | null;
  capacidades: Capacidades;
}

export interface RespuestaInstalaciones {
  /** Reloj de Core, en ms. */
  ahora: number;
  frescura: Frescura;
  instalaciones: InstalacionVisor[];
}

// ── Lectura 2: telemetría ───────────────────────────────────────────────────

export type ValorVariable = boolean | number | string | null;

export interface VariableVisor {
  /** Nombre en el autómata, p. ej. «Datos_C6_1_REAL.TT9». Es la clave para enlazar equipos. */
  n: string;
  /** Grupo con el que se enseña: cámara, compresor… */
  g?: string;
  /** Qué es, en claro. */
  d?: string;
  /** Unidad. Se enseña como llega: el Visor no convierte. */
  u?: string;
  tipo?: string;
  /** Último valor; null si no hay. */
  x: ValorVariable;
  /** Cuándo se leyó, en ms. */
  t: number | null;
  /** Aviso de calidad del programa de la planta, si lo hay. */
  c?: string;
}

// Los tres tipos siguientes son los de `src/vivo/modelo.ts` de Core. El estado
// y el motivo de cada cámara los calcula Core; el Visor no los recalcula.

export type Estado = 'correcto' | 'aviso' | 'error' | 'sindatos';
export type Rumbo = 'sube' | 'baja' | 'estable';

export interface Evaporador {
  nombre: string;
  enfriando: boolean | null;
  averia: boolean;
}

export interface ServicioVivo {
  pasarela: string;
  clave: string;
  nombre: string;
  clase: 'camara' | 'tunel';
  /** Variable de la temperatura. */
  variable: string;
  temp: number | null;
  consigna: number | null;
  /** Alarmas que ya tiene puestas el autómata. */
  muyAlta: number | null;
  muyBaja: number | null;
  humedad: number | null;
  enfriando: boolean | null;
  desescarche: boolean | null;
  averia: boolean;
  /** false si la cámara está parada. */
  enMarcha: boolean | null;
  evaporadores: Evaporador[];
  estado: Estado;
  motivo: string;
  rumbo: Rumbo;
  /** Temperatura de la última hora en puntos espaciados por igual. */
  curva: number[];
  /** Instante de la última temperatura. */
  ultima: number | null;
}

export interface CompresorVivo {
  nombre: string;
  marcha: boolean | null;
  bloqueado: boolean;
}

export interface RespuestaTelemetria {
  ahora: number;
  frescura: Frescura;
  instalacion: InstalacionVisor;
  variables: VariableVisor[];
  servicios: ServicioVivo[];
  compresores: CompresorVivo[];
}

// ── Lectura 3: estado de automatización ─────────────────────────────────────

export interface PlanVisor {
  /** «tarifa», «condensacion»… */
  id: string;
  nombre: string;
  /** Hoy «vigila» o «ajusta». El Visor admite valores que no conoce. */
  clase: string;
  rotuloClase: string;
  /** Hoy «simulado» o «pendiente». El Visor admite valores que no conoce. */
  estado: string;
  rotuloEstado: string;
  /** Qué hace, en una frase. */
  que: string;
}

export interface RespuestaAutomatizacion {
  ahora: number;
  /** true si los números salen de simulación. */
  simulado: boolean;
  nivel: { numero: 0 | 1 | 2 | 3 | 4; nombre: string; frase: string };
  planes: PlanVisor[];
}
