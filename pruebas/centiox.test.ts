// Pruebas de src/centiox/. No necesitan dependencias nuevas:
//   node --experimental-strip-types --test pruebas/*.test.ts
// Están fuera de src/ para que no entren en la compilación del Visor.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { crearCliente, ErrorCentiox, sinSesion } from '../src/centiox/cliente.ts';
import {
  ahoraDeCore,
  estadoDeInstalacion,
  estadoDeValor,
  porNombre,
  textoDeEstado,
  valorEnlazado
} from '../src/centiox/frescura.ts';

const MIN = 60_000;
const F = { calladaMs: 3 * MIN, viejaMs: 15 * MIN };
const AHORA = Date.UTC(2026, 11, 10, 10, 0, 0);
const planta = { simulada: false, entrega: AHORA - 20_000 };
const demo = { simulada: true, entrega: AHORA - 20_000 };

test('un valor reciente de una planta que entrega es «en vivo»', () => {
  assert.deepEqual(estadoDeValor(planta, AHORA - 30_000, AHORA, F), { etiqueta: 'en-vivo' });
});

test('el mismo valor con la pasarela en demostración es «simulado», nunca «en vivo»', () => {
  assert.deepEqual(estadoDeValor(demo, AHORA - 30_000, AHORA, F), { etiqueta: 'simulado' });
});

test('si la pasarela se calla, todo pasa a «sin datos» desde su última entrega', () => {
  const callada = { simulada: false, entrega: AHORA - 3 * MIN };
  assert.deepEqual(estadoDeValor(callada, AHORA - 3 * MIN, AHORA, F), { etiqueta: 'sin-datos', desde: callada.entrega });
  assert.deepEqual(estadoDeInstalacion(callada, AHORA, F), { etiqueta: 'sin-datos', desde: callada.entrega });
});

test('una pasarela en demostración que se calla también es «sin datos»', () => {
  const callada = { simulada: true, entrega: AHORA - 10 * MIN };
  assert.equal(estadoDeValor(callada, AHORA - 10 * MIN, AHORA, F).etiqueta, 'sin-datos');
});

test('una instalación que nunca ha entregado es «sin datos» sin hora', () => {
  assert.deepEqual(estadoDeInstalacion({ simulada: false, entrega: null }, AHORA, F), { etiqueta: 'sin-datos', desde: null });
});

test('un valor más viejo que viejaMs es «sin datos» aunque la pasarela entregue', () => {
  const t = AHORA - 15 * MIN - 1;
  assert.deepEqual(estadoDeValor(planta, t, AHORA, F), { etiqueta: 'sin-datos', desde: t });
  // Justo en el límite todavía vale.
  assert.equal(estadoDeValor(planta, AHORA - 15 * MIN, AHORA, F).etiqueta, 'en-vivo');
});

test('una variable sin valor es «sin datos» sin hora', () => {
  assert.deepEqual(estadoDeValor(planta, null, AHORA, F), { etiqueta: 'sin-datos', desde: null });
});

test('la hora de Core avanza con el reloj local y nunca retrocede', () => {
  assert.equal(ahoraDeCore(AHORA, 1_000, 16_000), AHORA + 15_000);
  assert.equal(ahoraDeCore(AHORA, 1_000, 500), AHORA);
});

test('si el Visor deja de recibir respuestas, el dato caduca solo', () => {
  // Última respuesta recibida con el reloj local en 1 000 ms; la pasarela entregó 20 s antes.
  const justoDespues = ahoraDeCore(AHORA, 1_000, 1_000 + 30_000);
  assert.equal(estadoDeInstalacion(planta, justoDespues, F).etiqueta, 'en-vivo');
  const tresMinutosSinRed = ahoraDeCore(AHORA, 1_000, 1_000 + 3 * MIN);
  assert.equal(estadoDeInstalacion(planta, tresMinutosSinRed, F).etiqueta, 'sin-datos');
});

test('el texto de «sin datos» lleva la hora peninsular', () => {
  const t = Date.UTC(2026, 11, 10, 9, 42, 0); // 10:42 en la península en diciembre
  assert.equal(textoDeEstado({ etiqueta: 'sin-datos', desde: t }), 'Sin datos desde las 10:42');
  assert.equal(textoDeEstado({ etiqueta: 'sin-datos', desde: null }), 'Sin datos');
  assert.equal(textoDeEstado({ etiqueta: 'en-vivo' }), 'EN VIVO');
  assert.equal(textoDeEstado({ etiqueta: 'simulado' }), 'SIMULADO');
});

test('un campo sin enlace o sin variable no enseña valor', () => {
  const vars = porNombre([{ n: 'Datos_C1_REAL.TT9', x: -21.4, t: AHORA - 30_000 }]);
  assert.deepEqual(valorEnlazado(vars, undefined, planta, AHORA, F), { x: null, estado: { etiqueta: 'sin-datos', desde: null } });
  assert.equal(valorEnlazado(vars, 'NoExiste.TT1', planta, AHORA, F).x, null);
});

test('un campo enlazado enseña su valor, y si es viejo lo conserva marcado «sin datos»', () => {
  const reciente = { n: 'Datos_C1_REAL.TT9', x: -21.4, t: AHORA - 30_000 };
  const viejo = { n: 'Datos_C2_REAL.TT9', x: -18.0, t: AHORA - 40 * MIN };
  const vars = porNombre([reciente, viejo]);
  const a = valorEnlazado(vars, reciente.n, planta, AHORA, F);
  assert.equal(a.x, -21.4);
  assert.equal(a.estado.etiqueta, 'en-vivo');
  const b = valorEnlazado(vars, viejo.n, planta, AHORA, F);
  assert.equal(b.x, -18.0);
  assert.deepEqual(b.estado, { etiqueta: 'sin-datos', desde: viejo.t });
});

test('una variable con x null no hereda su hora: es «sin datos» sin hora', () => {
  const vars = porNombre([{ n: 'Datos_C3_REAL.TT9', x: null, t: AHORA - 30_000, c: 'BadNodeIdUnknown' }]);
  assert.deepEqual(valorEnlazado(vars, 'Datos_C3_REAL.TT9', planta, AHORA, F).estado, { etiqueta: 'sin-datos', desde: null });
});

// ── Cliente ──────────────────────────────────────────────────────────────────

const instalacion = {
  id: 'nave-1',
  nombre: 'Nave 1',
  cliente: null,
  ubicacion: { id: 'nave-1', nombre: 'Nave 1' },
  simulada: true,
  conectada: true,
  entrega: AHORA - 20_000,
  capacidades: { lectura: true, consignas: false, escribibles: [] }
};
const respuesta = (cuerpo: unknown, status = 200) =>
  new Response(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } });

function clienteCon(responder: (url: string, init?: RequestInit) => Response | Promise<Response>, base = 'https://centiox.test/') {
  const llamadas: { url: string; init?: RequestInit }[] = [];
  const cliente = crearCliente({
    base,
    reloj: () => 5_000,
    pedir: (async (url: RequestInfo | URL, init?: RequestInit) => {
      llamadas.push({ url: String(url), init });
      return responder(String(url), init);
    }) as typeof fetch
  });
  return { cliente, llamadas };
}

test('pide las instalaciones con la sesión y devuelve cuándo llegaron', async () => {
  const cuerpo = { ahora: AHORA, frescura: F, instalaciones: [instalacion] };
  const { cliente, llamadas } = clienteCon(() => respuesta(cuerpo));
  const r = await cliente.instalaciones();
  assert.equal(llamadas[0].url, 'https://centiox.test/api/visor/instalaciones');
  assert.equal(llamadas[0].init?.credentials, 'include');
  assert.deepEqual(r, { datos: cuerpo, recibido: 5_000 });
});

test('la telemetría y la automatización llevan el id de la instalación, escapado', async () => {
  const { cliente, llamadas } = clienteCon((url) =>
    url.endsWith('/automatizacion')
      ? respuesta({ ahora: AHORA, simulado: true, nivel: { numero: 0, nombre: 'Mirar', frase: '' }, planes: [] })
      : respuesta({ ahora: AHORA, frescura: F, instalacion, variables: [], servicios: [], compresores: [] })
  );
  await cliente.telemetria('nave 1/a');
  await cliente.automatizacion('nave 1/a');
  assert.equal(llamadas[0].url, 'https://centiox.test/api/visor/instalaciones/nave%201%2Fa');
  assert.equal(llamadas[1].url, 'https://centiox.test/api/visor/instalaciones/nave%201%2Fa/automatizacion');
});

test('sin dirección base usa el mismo origen', async () => {
  const { cliente, llamadas } = clienteCon(() => respuesta({ ahora: AHORA, frescura: F, instalaciones: [] }), '');
  await cliente.instalaciones();
  assert.equal(llamadas[0].url, '/api/visor/instalaciones');
});

test('un 401 se reconoce como falta de sesión', async () => {
  const { cliente } = clienteCon(() => respuesta({ error: 'Sin sesión' }, 401));
  await assert.rejects(cliente.instalaciones(), (e) => sinSesion(e) && (e as ErrorCentiox).estado === 401);
});

test('un fallo de red se cuenta como «no se llega a Centiox»', async () => {
  const { cliente } = clienteCon(() => {
    throw new TypeError('fetch failed');
  });
  await assert.rejects(cliente.instalaciones(), (e) => e instanceof ErrorCentiox && e.estado === 0 && !sinSesion(e));
});

test('una respuesta que no es del contrato se rechaza en vez de pintarse', async () => {
  const pagina = clienteCon(() => respuesta('<html>Error</html>'));
  await assert.rejects(pagina.cliente.instalaciones(), ErrorCentiox);
  const sinFrescura = clienteCon(() => respuesta({ ahora: AHORA, instalaciones: [] }));
  await assert.rejects(sinFrescura.cliente.instalaciones(), ErrorCentiox);
  const sinVariables = clienteCon(() => respuesta({ ahora: AHORA, frescura: F, instalacion, servicios: [], compresores: [] }));
  await assert.rejects(sinVariables.cliente.telemetria('nave-1'), ErrorCentiox);
});

test('un error del servidor lleva su código', async () => {
  const { cliente } = clienteCon(() => respuesta({ error: 'No se ha podido leer' }, 503));
  await assert.rejects(cliente.instalaciones(), (e) => e instanceof ErrorCentiox && e.estado === 503);
});
