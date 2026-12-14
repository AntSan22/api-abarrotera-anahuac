let express = require('express');
let { transaccion } = require('../db');
let { requiereRol } = require('../auth');
let { ErrorApi, pesos, entero, idRuta } = require('../util');

function rutasPedidos(db) {
  let router = express.Router();

  let presentar = (pedido) => ({
    id: pedido.id,
    estado: pedido.estado,
    direccion_entrega_id: pedido.direccion_id,
    comentarios: pedido.comentarios,
    partidas: db.prepare('SELECT producto_id, cantidad, precio_unitario FROM partidas WHERE pedido_id = ? ORDER BY producto_id')
      .all(pedido.id)
      .map((x) => ({ producto_id: x.producto_id, cantidad: x.cantidad, precio_unitario: pesos(x.precio_unitario) })),
    total: pesos(pedido.total),
    creado: pedido.creado
  });

  let buscar = (req) => {
    let pedido = db.prepare('SELECT * FROM pedidos WHERE id = ?').get(idRuta(req.params.id));
    if (!pedido || (req.usuario.rol !== 'gerencia' && pedido.usuario_id !== req.usuario.id)) {
      throw new ErrorApi(404, 'Pedido inexistente');
    }
    return pedido;
  };

  let modificable = (pedido) => {
    if (pedido.estado !== 'confirmado') throw new ErrorApi(409, `El pedido ya está ${pedido.estado}`);
  };

  let devolver = (pedidoId) => {
    db.prepare(`UPDATE productos SET existencias = existencias +
      (SELECT cantidad FROM partidas WHERE pedido_id = ? AND producto_id = productos.id)
      WHERE id IN (SELECT producto_id FROM partidas WHERE pedido_id = ?)`).run(pedidoId, pedidoId);
  };

  let reservar = (pedidoId, partidas) => {
    let total = 0;
    for (let { producto_id, cantidad } of partidas) {
      let producto = db.prepare('SELECT nombre, precio, existencias FROM productos WHERE id = ? AND activo = 1').get(producto_id);
      if (!producto) throw new ErrorApi(409, `El producto ${producto_id} ya no está disponible`);
      if (cantidad > producto.existencias) {
        throw new ErrorApi(409, 'Existencias insuficientes', [`${producto.nombre}: disponibles ${producto.existencias}`]);
      }
      db.prepare('UPDATE productos SET existencias = existencias - ? WHERE id = ?').run(cantidad, producto_id);
      db.prepare('INSERT INTO partidas (pedido_id, producto_id, cantidad, precio_unitario) VALUES (?, ?, ?, ?)')
        .run(pedidoId, producto_id, cantidad, producto.precio);
      total += producto.precio * cantidad;
    }
    db.prepare('UPDATE pedidos SET total = ? WHERE id = ?').run(total, pedidoId);
  };

  router.post('/', (req, res) => {
    let { direccion_entrega_id, comentarios = '' } = req.body || {};
    entero(direccion_entrega_id, 'direccion_entrega_id');
    if (typeof comentarios !== 'string') throw new ErrorApi(400, 'Datos inválidos', ['comentarios debe ser texto']);
    let llave = req.get('Idempotency-Key') || null;

    let resultado = transaccion(db, () => {
      if (llave) {
        let previo = db.prepare('SELECT * FROM pedidos WHERE usuario_id = ? AND idempotencia = ?').get(req.usuario.id, llave);
        if (previo) return { estado: 200, pedido: previo };
      }
      if (!db.prepare('SELECT 1 FROM direcciones WHERE id = ? AND usuario_id = ?').get(direccion_entrega_id, req.usuario.id)) {
        throw new ErrorApi(400, 'Datos inválidos', ['la dirección de entrega no existe']);
      }
      let partidas = db.prepare('SELECT producto_id, cantidad FROM carrito WHERE usuario_id = ?').all(req.usuario.id);
      if (!partidas.length) throw new ErrorApi(409, 'El carrito está vacío');
      let { lastInsertRowid } = db.prepare(`INSERT INTO pedidos
        (usuario_id, direccion_id, comentarios, total, creado, idempotencia) VALUES (?, ?, ?, 0, ?, ?)`)
        .run(req.usuario.id, direccion_entrega_id, comentarios, new Date().toISOString(), llave);
      reservar(Number(lastInsertRowid), partidas);
      db.prepare('DELETE FROM carrito WHERE usuario_id = ?').run(req.usuario.id);
      return { estado: 201, pedido: db.prepare('SELECT * FROM pedidos WHERE id = ?').get(lastInsertRowid) };
    });

    res.status(resultado.estado).location(`/api/v1/pedidos/${resultado.pedido.id}`).json(presentar(resultado.pedido));
  });

  router.get('/', (req, res) => {
    let filas = req.usuario.rol === 'gerencia'
      ? db.prepare('SELECT * FROM pedidos ORDER BY id').all()
      : db.prepare('SELECT * FROM pedidos WHERE usuario_id = ? ORDER BY id').all(req.usuario.id);
    res.json(filas.map(presentar));
  });

  router.get('/:id', (req, res) => res.json(presentar(buscar(req))));

  router.put('/:id', (req, res) => {
    let { partidas, comentarios } = req.body || {};
    if (!Array.isArray(partidas) || !partidas.length) {
      throw new ErrorApi(400, 'Datos inválidos', ['partidas debe ser una lista con al menos un elemento']);
    }
    for (let p of partidas) {
      entero(p?.producto_id, 'producto_id');
      entero(p?.cantidad, 'cantidad');
    }
    if (new Set(partidas.map((p) => p.producto_id)).size !== partidas.length) {
      throw new ErrorApi(400, 'Datos inválidos', ['hay productos repetidos']);
    }
    if (comentarios !== undefined && typeof comentarios !== 'string') {
      throw new ErrorApi(400, 'Datos inválidos', ['comentarios debe ser texto']);
    }
    let actualizado = transaccion(db, () => {
      let pedido = buscar(req);
      modificable(pedido);
      devolver(pedido.id);
      db.prepare('DELETE FROM partidas WHERE pedido_id = ?').run(pedido.id);
      reservar(pedido.id, partidas);
      db.prepare('UPDATE pedidos SET comentarios = ? WHERE id = ?').run(comentarios ?? pedido.comentarios, pedido.id);
      return db.prepare('SELECT * FROM pedidos WHERE id = ?').get(pedido.id);
    });
    res.json(presentar(actualizado));
  });

  router.patch('/:id/surtir', requiereRol('gerencia'), (req, res) => {
    let pedido = buscar(req);
    modificable(pedido);
    db.prepare("UPDATE pedidos SET estado = 'surtido' WHERE id = ?").run(pedido.id);
    res.json(presentar({ ...pedido, estado: 'surtido' }));
  });

  router.delete('/:id', (req, res) => {
    transaccion(db, () => {
      let pedido = buscar(req);
      modificable(pedido);
      devolver(pedido.id);
      db.prepare("UPDATE pedidos SET estado = 'cancelado' WHERE id = ?").run(pedido.id);
    });
    res.status(204).end();
  });

  return router;
}

module.exports = { rutasPedidos };
