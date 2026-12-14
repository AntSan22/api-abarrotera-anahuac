let express = require('express');
let swagger = require('swagger-ui-express');
let { rutasAuth, requiereSesion, requiereRol } = require('./auth');
let { rutasCatalogo } = require('./routes/catalogo');
let { rutasCarrito } = require('./routes/carrito');
let { rutasPedidos } = require('./routes/pedidos');
let { rutasReportes } = require('./routes/reportes');
let documento = require('./openapi');
let { ErrorApi } = require('./util');

function crearApp(db, secreto) {
  let app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '20kb' }));

  app.get('/', (req, res) => res.redirect('/docs/'));
  app.get('/health', (req, res) => res.json({ estado: 'ok' }));
  app.use('/docs', swagger.serve, swagger.setup(documento));

  app.use('/api/v1/auth', rutasAuth(db, secreto));
  let sesion = requiereSesion(secreto);
  app.use('/api/v1/carrito', sesion, requiereRol('cliente'), rutasCarrito(db));
  app.use('/api/v1/pedidos', sesion, rutasPedidos(db));
  app.use('/api/v1/reportes', sesion, requiereRol('gerencia'), rutasReportes(db));
  app.use('/api/v1', sesion, rutasCatalogo(db));

  app.use((req, res) => res.status(404).json({ error: 'Recurso inexistente' }));
  app.use((error, req, res, next) => {
    if (error instanceof ErrorApi) {
      return res.status(error.estado).json({ error: error.message, ...(error.detalles && { detalles: error.detalles }) });
    }
    if (error.type === 'entity.parse.failed') return res.status(400).json({ error: 'El cuerpo no es un JSON válido' });
    if (error.type === 'entity.too.large') return res.status(413).json({ error: 'El cuerpo es demasiado grande' });
    console.error(error);
    res.status(500).json({ error: 'Error interno del servidor' });
  });

  return app;
}

module.exports = { crearApp };
