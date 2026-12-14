let cuerpo = (ejemplo) => ({ required: true, content: { 'application/json': { schema: { type: 'object' }, example: ejemplo } } });
let parametro = (nombre, donde = 'path', tipo = 'integer') => ({ name: nombre, in: donde, required: donde === 'path', schema: { type: tipo } });

function operacion(etiqueta, resumen, extra = {}) {
  return { tags: [etiqueta], summary: resumen, responses: { 200: { description: 'Respuesta JSON' } }, ...extra };
}

let producto = { categoria_id: 1, nombre: 'Azúcar estándar', marca: 'La Cosecha', presentacion: 'Bolsa 2 kg', precio: 54.5, existencias: 80 };

module.exports = {
  openapi: '3.0.3',
  info: { title: 'API Abarrotera Anáhuac', version: '1.0.0', description: 'Servicio web REST para la gestión de pedidos móviles.' },
  components: { securitySchemes: { token: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  security: [{ token: [] }],
  paths: {
    '/api/v1/auth/token': { post: operacion('Autenticación', 'Obtener tokens', { security: [], requestBody: cuerpo({ usuario: 'tienda_lupita', password: 'Cliente123' }) }) },
    '/api/v1/auth/token/refresh': { post: operacion('Autenticación', 'Renovar el token de acceso', { security: [], requestBody: cuerpo({ refresh: '' }) }) },
    '/api/v1/categorias': { get: operacion('Catálogo', 'Listar categorías') },
    '/api/v1/productos': {
      get: operacion('Catálogo', 'Consultar productos', { parameters: [parametro('categoria', 'query'), parametro('buscar', 'query', 'string'), parametro('pagina', 'query')] }),
      post: operacion('Catálogo', 'Crear producto (gerencia)', { requestBody: cuerpo(producto) })
    },
    '/api/v1/productos/{id}': {
      get: operacion('Catálogo', 'Detalle de producto', { parameters: [parametro('id')] }),
      put: operacion('Catálogo', 'Actualizar producto (gerencia)', { parameters: [parametro('id')], requestBody: cuerpo(producto) }),
      delete: operacion('Catálogo', 'Dar de baja producto (gerencia)', { parameters: [parametro('id')] })
    },
    '/api/v1/carrito': { get: operacion('Carrito', 'Ver carrito') },
    '/api/v1/carrito/productos': { post: operacion('Carrito', 'Agregar producto', { requestBody: cuerpo({ producto_id: 230, cantidad: 12 }) }) },
    '/api/v1/carrito/productos/{id}': {
      put: operacion('Carrito', 'Cambiar cantidad', { parameters: [parametro('id')], requestBody: cuerpo({ cantidad: 10 }) }),
      delete: operacion('Carrito', 'Quitar producto', { parameters: [parametro('id')] })
    },
    '/api/v1/pedidos': {
      get: operacion('Pedidos', 'Historial de pedidos'),
      post: operacion('Pedidos', 'Confirmar pedido', { parameters: [parametro('Idempotency-Key', 'header', 'string')], requestBody: cuerpo({ direccion_entrega_id: 12, comentarios: 'Entregar antes de las 10:00' }) })
    },
    '/api/v1/pedidos/{id}': {
      get: operacion('Pedidos', 'Consultar pedido', { parameters: [parametro('id')] }),
      put: operacion('Pedidos', 'Modificar pedido', { parameters: [parametro('id')], requestBody: cuerpo({ partidas: [{ producto_id: 230, cantidad: 6 }] }) }),
      delete: operacion('Pedidos', 'Cancelar pedido', { parameters: [parametro('id')] })
    },
    '/api/v1/pedidos/{id}/surtir': { patch: operacion('Pedidos', 'Marcar como surtido (gerencia)', { parameters: [parametro('id')] }) },
    '/api/v1/reportes/ventas': { get: operacion('Reportes', 'Ventas por periodo (gerencia)', { parameters: [parametro('desde', 'query', 'string'), parametro('hasta', 'query', 'string')] }) },
    '/api/v1/reportes/existencias': { get: operacion('Reportes', 'Existencias bajas (gerencia)') }
  }
};
