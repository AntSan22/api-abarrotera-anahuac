let express = require('express');
let { requiereRol } = require('../auth');
let { controladorCatalogo } = require('../controllers/catalogoController');

function rutasCatalogo(db) {
  let router = express.Router();
  let controlador = controladorCatalogo(db);

  router.get('/categorias', controlador.categorias);
  router.get('/productos', controlador.listar);
  router.get('/productos/:id', controlador.obtener);
  router.post('/productos', requiereRol('gerencia'), controlador.crear);
  router.put('/productos/:id', requiereRol('gerencia'), controlador.actualizar);
  router.delete('/productos/:id', requiereRol('gerencia'), controlador.eliminar);

  return router;
}

module.exports = { rutasCatalogo };
