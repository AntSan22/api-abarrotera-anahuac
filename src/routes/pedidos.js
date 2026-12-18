let express = require('express');
let { requiereRol } = require('../auth');
let { controladorPedidos } = require('../controllers/pedidosController');

function rutasPedidos(db) {
  let router = express.Router();
  let controlador = controladorPedidos(db);

  router.post('/', controlador.crear);
  router.get('/', controlador.listar);
  router.get('/:id', controlador.obtener);
  router.put('/:id', controlador.modificar);
  router.patch('/:id/surtir', requiereRol('gerencia'), controlador.surtir);
  router.delete('/:id', controlador.cancelar);

  return router;
}

module.exports = { rutasPedidos };
