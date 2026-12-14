let { test, before, after } = require('node:test');
let assert = require('node:assert');
let { abrir } = require('../src/db');
let { crearApp } = require('../src/app');

let servidor, base, cliente, gerencia, pedidoId, nuevoId;

async function pedir(metodo, ruta, { token, cuerpo, crudo, cabeceras = {} } = {}) {
  let respuesta = await fetch(base + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }), ...cabeceras },
    body: crudo ?? (cuerpo && JSON.stringify(cuerpo))
  });
  let texto = await respuesta.text();
  return { estado: respuesta.status, datos: texto ? JSON.parse(texto) : null };
}

before(async () => {
  servidor = crearApp(abrir(':memory:'), 'secreto-de-prueba').listen(0);
  await new Promise((listo) => servidor.once('listening', listo));
  base = `http://127.0.0.1:${servidor.address().port}/api/v1`;
  cliente = (await pedir('POST', '/auth/token', { cuerpo: { usuario: 'tienda_lupita', password: 'Cliente123' } })).datos;
  gerencia = (await pedir('POST', '/auth/token', { cuerpo: { usuario: 'gerencia', password: 'Gerencia123' } })).datos;
});

after(() => servidor.close());

test('rechaza credenciales incorrectas y peticiones sin token', async () => {
  assert.equal((await pedir('POST', '/auth/token', { cuerpo: { usuario: 'gerencia', password: 'x' } })).estado, 401);
  assert.equal((await pedir('GET', '/productos')).estado, 401);
  assert.equal((await pedir('GET', '/productos', { token: cliente.refresh })).estado, 401);
  assert.equal((await pedir('POST', '/auth/token/refresh', { cuerpo: { refresh: cliente.refresh } })).estado, 200);
});

test('CRUD de productos con control de rol', async () => {
  let cuerpo = { categoria_id: 1, nombre: 'Azúcar', marca: 'La Cosecha', presentacion: 'Bolsa 2 kg', precio: 54.5, existencias: 80 };
  assert.equal((await pedir('POST', '/productos', { token: cliente.access, cuerpo })).estado, 403);
  let alta = await pedir('POST', '/productos', { token: gerencia.access, cuerpo });
  assert.equal(alta.estado, 201);
  nuevoId = alta.datos.id;
  assert.equal((await pedir('GET', `/productos/${nuevoId}`, { token: cliente.access })).datos.precio, 54.5);
  let cambio = await pedir('PUT', `/productos/${nuevoId}`, { token: gerencia.access, cuerpo: { ...cuerpo, precio: 52 } });
  assert.equal(cambio.datos.precio, 52);
  assert.equal((await pedir('DELETE', `/productos/${nuevoId}`, { token: gerencia.access })).estado, 204);
  assert.equal((await pedir('GET', `/productos/${nuevoId}`, { token: cliente.access })).estado, 404);
});

test('busca productos por nombre o marca', async () => {
  let t = cliente.access;
  let porMarca = await pedir('GET', '/productos?buscar=del valle', { token: t });
  assert.deepEqual(porMarca.datos.resultados.map((p) => p.id), [231, 232]);
  assert.equal(porMarca.datos.total_paginas, 1);
  assert.equal((await pedir('GET', '/productos?buscar=leche', { token: t })).datos.resultados[0].id, 610);
  let comodin = await pedir('GET', '/productos?buscar=%25', { token: t });
  assert.equal(comodin.datos.total, 0);
  assert.equal(comodin.datos.total_paginas, 0);
});

test('valida los datos de entrada', async () => {
  let malo = await pedir('POST', '/productos', { token: gerencia.access, cuerpo: { nombre: '' } });
  assert.equal(malo.estado, 400);
  assert.ok(malo.datos.detalles.length >= 3);
  assert.equal((await pedir('POST', '/carrito/productos', { token: cliente.access, crudo: '{mal' })).estado, 400);
  assert.equal((await pedir('POST', '/carrito/productos', { token: cliente.access, cuerpo: { producto_id: 232, cantidad: 99 } })).estado, 400);
});

test('CRUD del carrito', async () => {
  let t = cliente.access;
  assert.equal((await pedir('POST', '/carrito/productos', { token: t, cuerpo: { producto_id: 230, cantidad: 12 } })).estado, 201);
  await pedir('POST', '/carrito/productos', { token: t, cuerpo: { producto_id: 517, cantidad: 6 } });
  await pedir('POST', '/carrito/productos', { token: t, cuerpo: { producto_id: 720, cantidad: 1 } });
  assert.equal((await pedir('PUT', '/carrito/productos/720', { token: t, cuerpo: { cantidad: 2 } })).estado, 200);
  assert.equal((await pedir('DELETE', '/carrito/productos/720', { token: t })).estado, 204);
  assert.equal((await pedir('GET', '/carrito', { token: t })).datos.subtotal, 1141.8);
});

test('confirma el pedido una sola vez y descuenta existencias', async () => {
  let opciones = { token: cliente.access, cuerpo: { direccion_entrega_id: 12 }, cabeceras: { 'Idempotency-Key': 'abc-123' } };
  let primero = await pedir('POST', '/pedidos', opciones);
  assert.equal(primero.estado, 201);
  assert.equal(primero.datos.total, 1141.8);
  pedidoId = primero.datos.id;
  let repetido = await pedir('POST', '/pedidos', opciones);
  assert.equal(repetido.estado, 200);
  assert.equal(repetido.datos.id, pedidoId);
  assert.equal((await pedir('GET', '/productos/230', { token: cliente.access })).datos.existencias, 108);
});

test('modifica el pedido y revierte si no hay existencias', async () => {
  let ruta = `/pedidos/${pedidoId}`;
  let exceso = await pedir('PUT', ruta, { token: cliente.access, cuerpo: { partidas: [{ producto_id: 230, cantidad: 500 }] } });
  assert.equal(exceso.estado, 409);
  assert.equal((await pedir('GET', '/productos/230', { token: cliente.access })).datos.existencias, 108);
  let cambio = await pedir('PUT', ruta, { token: cliente.access, cuerpo: { partidas: [{ producto_id: 230, cantidad: 6 }] } });
  assert.equal(cambio.datos.total, 233.4);
  assert.equal((await pedir('GET', '/productos/517', { token: cliente.access })).datos.existencias, 40);
});

test('reportes solo para gerencia', async () => {
  assert.equal((await pedir('GET', '/reportes/ventas', { token: cliente.access })).estado, 403);
  assert.equal((await pedir('GET', '/reportes/ventas', { token: gerencia.access })).datos.total, 233.4);
  assert.equal((await pedir('GET', '/reportes/existencias', { token: gerencia.access })).datos[0].id, 232);
});

test('cancela el pedido, libera existencias y protege el pedido surtido', async () => {
  let t = cliente.access;
  assert.equal((await pedir('DELETE', `/pedidos/${pedidoId}`, { token: t })).estado, 204);
  assert.equal((await pedir('GET', '/productos/230', { token: t })).datos.existencias, 120);
  assert.equal((await pedir('DELETE', `/pedidos/${pedidoId}`, { token: t })).estado, 409);
  await pedir('POST', '/carrito/productos', { token: t, cuerpo: { producto_id: 231, cantidad: 1 } });
  let otro = (await pedir('POST', '/pedidos', { token: t, cuerpo: { direccion_entrega_id: 12 } })).datos;
  assert.equal((await pedir('PATCH', `/pedidos/${otro.id}/surtir`, { token: gerencia.access })).estado, 200);
  assert.equal((await pedir('PUT', `/pedidos/${otro.id}`, { token: t, cuerpo: { partidas: [{ producto_id: 231, cantidad: 2 }] } })).estado, 409);
});
