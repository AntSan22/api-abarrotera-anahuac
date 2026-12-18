let express = require('express');
let { controladorReportes } = require('../controllers/reportesController');

function rutasReportes(db) {
  let router = express.Router();
  let controlador = controladorReportes(db);

  router.get('/ventas', controlador.ventas);
  router.get('/existencias', controlador.existencias);

  return router;
}

module.exports = { rutasReportes };
