// La regla de las etiquetas del Visor: nunca enseñar un dato simulado como
// real, y avisar siempre que un dato real se queda viejo. Funciones puras, con
// el reloj como parámetro, para poder probarlas sin navegador.

import type { Frescura, InstalacionVisor, VariableVisor } from './contrato';

export type Etiqueta = 'simulado' | 'en-vivo' | 'sin-datos';

export interface EstadoDato {
  etiqueta: Etiqueta;
  /** Solo con «sin-datos»: desde cuándo falta. null si nunca ha habido dato. */
  desde?: number | null;
}

/** Lo que llega de Core junto con el instante local en que llegó. */
export interface Instantanea<T> {
  datos: T;
  /** Lectura de un reloj local que solo avanza (performance.now()), en ms. */
  recibido: number;
}

/**
 * La hora de Core ahora mismo: la que dijo al contestar más lo que ha pasado
 * aquí desde entonces. No usa la hora del dispositivo, solo cuánto ha corrido
 * su reloj, así que un dispositivo con la hora mal puesta no falsea nada.
 * Si el Visor deja de recibir respuestas, este reloj sigue corriendo y los
 * datos acaban marcados «sin datos» por sí solos.
 */
export function ahoraDeCore(ahora: number, recibido: number, relojLocal: number): number {
  return ahora + Math.max(0, relojLocal - recibido);
}

/** Si la pasarela sigue entregando, vista desde la hora de Core. */
export function entregando(entrega: number | null, ahoraCore: number, f: Frescura): boolean {
  return entrega !== null && ahoraCore - entrega < f.calladaMs;
}

/**
 * Etiqueta de un valor de una instalación enlazada a Core.
 * - La pasarela no entrega: «sin datos» desde su última entrega.
 * - No hay valor, o es más viejo que `viejaMs`: «sin datos» desde ese valor.
 * - Si no: «simulado» cuando la pasarela está en demostración, «en vivo» si es una planta.
 * Una pasarela en demostración que se calla también pasa a «sin datos».
 */
export function estadoDeValor(
  instalacion: Pick<InstalacionVisor, 'simulada' | 'entrega'>,
  t: number | null,
  ahoraCore: number,
  f: Frescura
): EstadoDato {
  if (!entregando(instalacion.entrega, ahoraCore, f)) return { etiqueta: 'sin-datos', desde: instalacion.entrega };
  if (t === null || ahoraCore - t > f.viejaMs) return { etiqueta: 'sin-datos', desde: t };
  return { etiqueta: instalacion.simulada ? 'simulado' : 'en-vivo' };
}

/** Etiqueta de la instalación entera, sin mirar ningún valor concreto. */
export function estadoDeInstalacion(
  instalacion: Pick<InstalacionVisor, 'simulada' | 'entrega'>,
  ahoraCore: number,
  f: Frescura
): EstadoDato {
  if (!entregando(instalacion.entrega, ahoraCore, f)) return { etiqueta: 'sin-datos', desde: instalacion.entrega };
  return { etiqueta: instalacion.simulada ? 'simulado' : 'en-vivo' };
}

/** Un proyecto de demostración usa el motor local: siempre «simulado». */
export const ESTADO_DEMO: EstadoDato = { etiqueta: 'simulado' };

export const ROTULO: Record<Etiqueta, string> = {
  simulado: 'SIMULADO',
  'en-vivo': 'EN VIVO',
  'sin-datos': 'SIN DATOS'
};

const hora = (t: number) =>
  new Date(t).toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Madrid' });

/** El texto que acompaña a la etiqueta: «sin datos desde las 10:42». */
export function textoDeEstado(e: EstadoDato): string {
  if (e.etiqueta !== 'sin-datos') return ROTULO[e.etiqueta];
  return e.desde == null ? 'Sin datos' : `Sin datos desde las ${hora(e.desde)}`;
}

/** Las variables por su nombre en el autómata, para enlazar cada campo de un equipo. */
export function porNombre(variables: VariableVisor[]): Map<string, VariableVisor> {
  return new Map(variables.map((v) => [v.n, v]));
}

/**
 * El valor de un campo enlazado y su etiqueta.
 * - Sin enlace, sin variable o sin valor: `x` es null y el Visor pinta «—».
 * - Con valor viejo o con la pasarela callada: se devuelve el último valor con
 *   «sin datos» y su hora, para pintarlo en gris. Nunca se sustituye por uno simulado.
 */
export function valorEnlazado(
  variables: Map<string, VariableVisor>,
  n: string | undefined,
  instalacion: Pick<InstalacionVisor, 'simulada' | 'entrega'>,
  ahoraCore: number,
  f: Frescura
): { x: VariableVisor['x']; estado: EstadoDato; variable?: VariableVisor } {
  const variable = n ? variables.get(n) : undefined;
  if (!variable) return { x: null, estado: { etiqueta: 'sin-datos', desde: null } };
  const estado = estadoDeValor(instalacion, variable.x === null ? null : variable.t, ahoraCore, f);
  return { x: variable.x, estado, variable };
}
