let express = require('express');
let { requiereRol } = require('../auth');
let { ErrorApi, pesos, centavos, entero, idRuta } = require('../util');

let publico = (p) => ({
  id: p.id,
  categoria_id: p.categoria_id,
  nombre: p.nombre,
  marca: p.marca,
  presentacion: p.presentacion,
  precio: pesos(p.precio),
  existencias: p.existencias
});

function validar(cuerpo) {
  let errores = [];
  for (let campo of ['nombre', 'marca', 'presentacion']) {
    if (typeof cuerpo[campo] !== 'string' || !cuerpo[campo].trim()) errores.push(`${campo} es obligatorio`);
  }
  if (typeof cuerpo.precio !== 'number' || !(cuerpo.precio >= 0.01)) errores.push('precio debe ser un número mayor a 0');
  if (!Number.isInteger(cuerpo.existencias) || cuerpo.existencias < 0) errores.push('existencias debe ser un entero mayor o igual a 0');
  if (!Number.isInteger(cuerpo.categoria_id)) errores.push('categoria_id es obligatorio');
  if (errores.length) throw new ErrorApi(400, 'Datos inválidos', errores);
}

function rutasCatalogo(db) {
  let router = express.Router();
  let buscar = (id) => {
    let fila = db.prepare('SELECT * FROM productos WHERE id = ? AND activo = 1').get(id);
    if (!fila) throw new ErrorApi(404, 'Producto inexistente');
    return fila;
  };
  let valores = (c) => {
    validar(c);
    if (!db.prepare('SELECT 1 FROM categorias WHERE id = ?').get(c.categoria_id)) {
      throw new ErrorApi(400, 'Datos inválidos', ['categoria_id no existe']);
    }
    return [c.categoria_id, c.nombre.trim(), c.marca.trim(), c.presentacion.trim(), centavos(c.precio), c.existencias];
  };

  router.get('/categorias', (req, res) => {
    res.json(db.prepare('SELECT id, nombre FROM categorias ORDER BY id').all());
  });

  router.get('/productos', (req, res) => {
    let condiciones = ['activo = 1'];
    let parametros = [];
    if (req.query.categoria) {
      condiciones.push('categoria_id = ?');
      parametros.push(entero(Number(req.query.categoria), 'categoria'));
    }
    if (req.query.buscar) {
      let texto = String(req.query.buscar).trim().replace(/[\\%_]/g, (c) => '\\' + c);
      condiciones.push("(nombre LIKE ? ESCAPE '\\' OR marca LIKE ? ESCAPE '\\')");
      parametros.push(`%${texto}%`, `%${texto}%`);
    }
    let pagina = req.query.pagina ? entero(Number(req.query.pagina), 'pagina') : 1;
    let donde = condiciones.join(' AND ');
    let total = db.prepare(`SELECT COUNT(*) AS n FROM productos WHERE ${donde}`).get(...parametros).n;
    let filas = db.prepare(`SELECT * FROM productos WHERE ${donde} ORDER BY id LIMIT 10 OFFSET ?`)
      .all(...parametros, (pagina - 1) * 10);
    res.json({ total, pagina, total_paginas: Math.ceil(total / 10), resultados: filas.map(publico) });
  });

  router.get('/productos/:id', (req, res) => {
    res.json(publico(buscar(idRuta(req.params.id))));
  });

  router.post('/productos', requiereRol('gerencia'), (req, res) => {
    let { lastInsertRowid } = db.prepare(`INSERT INTO productos
      (categoria_id, nombre, marca, presentacion, precio, existencias) VALUES (?, ?, ?, ?, ?, ?)`)
      .run(...valores(req.body || {}));
    let id = Number(lastInsertRowid);
    res.status(201).location(`/api/v1/productos/${id}`).json(publico(buscar(id)));
  });

  router.put('/productos/:id', requiereRol('gerencia'), (req, res) => {
    let id = idRuta(req.params.id);
    buscar(id);
    db.prepare(`UPDATE productos SET categoria_id = ?, nombre = ?, marca = ?, presentacion = ?,
      precio = ?, existencias = ? WHERE id = ?`).run(...valores(req.body || {}), id);
    res.json(publico(buscar(id)));
  });

  router.delete('/productos/:id', requiereRol('gerencia'), (req, res) => {
    let id = idRuta(req.params.id);
    buscar(id);
    db.prepare('UPDATE productos SET activo = 0 WHERE id = ?').run(id);
    db.prepare('DELETE FROM carrito WHERE producto_id = ?').run(id);
    res.status(204).end();
  });

  return router;
}

module.exports = { rutasCatalogo };
