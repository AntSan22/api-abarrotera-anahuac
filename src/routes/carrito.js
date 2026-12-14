let express = require('express');
let { ErrorApi, pesos, entero, idRuta } = require('../util');

function rutasCarrito(db) {
  let router = express.Router();

  let ver = (usuarioId) => {
    let partidas = db.prepare(`SELECT c.producto_id, p.nombre, c.cantidad, p.precio
      FROM carrito c JOIN productos p ON p.id = c.producto_id WHERE c.usuario_id = ? ORDER BY c.producto_id`).all(usuarioId);
    return {
      partidas: partidas.map((x) => ({
        producto_id: x.producto_id,
        nombre: x.nombre,
        cantidad: x.cantidad,
        precio_unitario: pesos(x.precio)
      })),
      subtotal: pesos(partidas.reduce((suma, x) => suma + x.precio * x.cantidad, 0))
    };
  };

  let guardar = (usuarioId, productoId, cantidad) => {
    let producto = db.prepare('SELECT existencias FROM productos WHERE id = ? AND activo = 1').get(productoId);
    if (!producto) throw new ErrorApi(400, 'Datos inválidos', ['producto_id no existe']);
    if (cantidad > producto.existencias) {
      throw new ErrorApi(400, 'Datos inválidos', [`solo hay ${producto.existencias} unidades disponibles`]);
    }
    db.prepare(`INSERT INTO carrito (usuario_id, producto_id, cantidad) VALUES (?, ?, ?)
      ON CONFLICT (usuario_id, producto_id) DO UPDATE SET cantidad = excluded.cantidad`)
      .run(usuarioId, productoId, cantidad);
  };

  let enCarrito = (usuarioId, productoId) =>
    db.prepare('SELECT cantidad FROM carrito WHERE usuario_id = ? AND producto_id = ?').get(usuarioId, productoId);

  router.get('/', (req, res) => res.json(ver(req.usuario.id)));

  router.post('/productos', (req, res) => {
    let { producto_id, cantidad } = req.body || {};
    entero(producto_id, 'producto_id');
    entero(cantidad, 'cantidad');
    let previa = enCarrito(req.usuario.id, producto_id);
    guardar(req.usuario.id, producto_id, cantidad + (previa ? previa.cantidad : 0));
    res.status(201).json(ver(req.usuario.id));
  });

  router.put('/productos/:id', (req, res) => {
    let id = idRuta(req.params.id);
    if (!enCarrito(req.usuario.id, id)) throw new ErrorApi(404, 'El producto no está en el carrito');
    guardar(req.usuario.id, id, entero((req.body || {}).cantidad, 'cantidad'));
    res.json(ver(req.usuario.id));
  });

  router.delete('/productos/:id', (req, res) => {
    let id = idRuta(req.params.id);
    if (!enCarrito(req.usuario.id, id)) throw new ErrorApi(404, 'El producto no está en el carrito');
    db.prepare('DELETE FROM carrito WHERE usuario_id = ? AND producto_id = ?').run(req.usuario.id, id);
    res.status(204).end();
  });

  return router;
}

module.exports = { rutasCarrito };
