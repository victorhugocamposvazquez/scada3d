// Cliente de las tres lecturas de Centiox Core. Solo lee: no hay ninguna
// función que escriba. No toca el estado del Visor; devuelve lo que llega con
// el instante local en que llegó, para calcular después su antigüedad.

// Con extensión para que las pruebas corran con `node --test` sin compilar.
import { RUTAS } from './contrato.ts';
import type { RespuestaAutomatizacion, RespuestaInstalaciones, RespuestaTelemetria } from './contrato';
import type { Instantanea } from './frescura';

/** Fallo al leer de Centiox, con una frase que diga qué pasa. */
export class ErrorCentiox extends Error {
  /** Código HTTP, o 0 si no hubo respuesta. */
  estado: number;
  constructor(estado: number, mensaje: string) {
    super(mensaje);
    this.name = 'ErrorCentiox';
    this.estado = estado;
  }
}

/** true si hay que llevar a la persona a la pantalla de entrada de Core. */
export const sinSesion = (e: unknown): boolean => e instanceof ErrorCentiox && e.estado === 401;

export interface OpcionesCliente {
  /** Dirección base de Centiox. Vacía: el mismo origen desde el que se sirve el Visor. */
  base?: string;
  /** Para pruebas: sustituto de `fetch`. */
  pedir?: typeof fetch;
  /** Para pruebas: reloj local que solo avanza, en ms. */
  reloj?: () => number;
}

/**
 * La dirección base por defecto: el mismo origen, salvo que en desarrollo se
 * compile con VITE_CENTIOX_URL.
 */
export function baseDeCentiox(): string {
  const entorno = (import.meta as { env?: Record<string, string | undefined> }).env;
  return entorno?.VITE_CENTIOX_URL ?? '';
}

const esObjeto = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const esFrescura = (v: unknown) => esObjeto(v) && typeof v.calladaMs === 'number' && typeof v.viejaMs === 'number';

// Comprobaciones mínimas de forma: lo justo para no pintar una respuesta que
// no es del contrato (una página de error, otra versión de Core).
const FORMA = {
  instalaciones: (d: unknown) => esObjeto(d) && typeof d.ahora === 'number' && esFrescura(d.frescura) && Array.isArray(d.instalaciones),
  telemetria: (d: unknown) =>
    esObjeto(d) &&
    typeof d.ahora === 'number' &&
    esFrescura(d.frescura) &&
    esObjeto(d.instalacion) &&
    Array.isArray(d.variables) &&
    Array.isArray(d.servicios) &&
    Array.isArray(d.compresores),
  automatizacion: (d: unknown) => esObjeto(d) && typeof d.ahora === 'number' && esObjeto(d.nivel) && Array.isArray(d.planes)
};

export interface ClienteCentiox {
  instalaciones(senal?: AbortSignal): Promise<Instantanea<RespuestaInstalaciones>>;
  telemetria(id: string, senal?: AbortSignal): Promise<Instantanea<RespuestaTelemetria>>;
  automatizacion(id: string, senal?: AbortSignal): Promise<Instantanea<RespuestaAutomatizacion>>;
}

export function crearCliente(opciones: OpcionesCliente = {}): ClienteCentiox {
  const base = (opciones.base ?? baseDeCentiox()).replace(/\/+$/, '');
  const pedir = opciones.pedir ?? ((...a: Parameters<typeof fetch>) => fetch(...a));
  const reloj = opciones.reloj ?? (() => performance.now());

  async function leer<T>(ruta: string, forma: (d: unknown) => boolean, senal?: AbortSignal): Promise<Instantanea<T>> {
    let respuesta: Response;
    try {
      respuesta = await pedir(base + ruta, {
        credentials: 'include',
        cache: 'no-store',
        headers: { accept: 'application/json' },
        signal: senal
      });
    } catch (e) {
      // Una petición cancelada a propósito no es un fallo de Centiox.
      if (e instanceof DOMException && e.name === 'AbortError') throw e;
      throw new ErrorCentiox(0, 'No se llega a Centiox. Comprueba la conexión.');
    }
    if (respuesta.status === 401) throw new ErrorCentiox(401, 'No hay sesión iniciada en Centiox.');
    if (respuesta.status === 403 || respuesta.status === 404) throw new ErrorCentiox(respuesta.status, 'Esa instalación no existe o no tienes permiso para verla.');
    if (!respuesta.ok) throw new ErrorCentiox(respuesta.status, `Centiox ha contestado con un error (${respuesta.status}).`);
    const datos: unknown = await respuesta.json().catch(() => undefined);
    if (!forma(datos)) throw new ErrorCentiox(respuesta.status, 'Centiox ha contestado algo que no es del contrato del Visor.');
    return { datos: datos as T, recibido: reloj() };
  }

  return {
    instalaciones: (senal) => leer(RUTAS.instalaciones, FORMA.instalaciones, senal),
    telemetria: (id, senal) => leer(RUTAS.telemetria(id), FORMA.telemetria, senal),
    automatizacion: (id, senal) => leer(RUTAS.automatizacion(id), FORMA.automatizacion, senal)
  };
}
