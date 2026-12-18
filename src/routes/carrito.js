let express = require('express');
let { controladorCarrito } = require('../controllers/carritoController');

function rutasCarrito(db) {
  let router = express.Router();
  let controlador = controladorCarrito(db);

  router.get('/', controlador.ver);
  router.post('/productos', controlador.agregar);
  router.put('/productos/:id', controlador.cambiar);
  router.delete('/productos/:id', controlador.quitar);

  return router;
}

module.exports = { rutasCarrito };
