let express = require('express');
let { ErrorApi, pesos } = require('../util');

function rutasReportes(db) {
  let router = express.Router();

  router.get('/ventas', (req, res) => {
    let { desde = '2000-01-01', hasta = '2999-12-31' } = req.query;
    if (![desde, hasta].every((f) => /^\d{4}-\d{2}-\d{2}$/.test(f))) {
      throw new ErrorApi(400, 'Datos inválidos', ['las fechas usan el formato AAAA-MM-DD']);
    }
    let filas = db.prepare(`SELECT p.id AS producto_id, p.nombre, SUM(d.cantidad) AS unidades,
      SUM(d.cantidad * d.precio_unitario) AS importe
      FROM partidas d JOIN pedidos o ON o.id = d.pedido_id JOIN productos p ON p.id = d.producto_id
      WHERE o.estado <> 'cancelado' AND substr(o.creado, 1, 10) BETWEEN ? AND ?
      GROUP BY p.id ORDER BY importe DESC`).all(desde, hasta);
    res.json({
      desde,
      hasta,
      productos: filas.map((f) => ({ ...f, importe: pesos(f.importe) })),
      total: pesos(filas.reduce((suma, f) => suma + f.importe, 0))
    });
  });

  router.get('/existencias', (req, res) => {
    res.json(db.prepare('SELECT id, nombre, existencias FROM productos WHERE activo = 1 AND existencias <= 10 ORDER BY existencias').all());
  });

  return router;
}

module.exports = { rutasReportes };
