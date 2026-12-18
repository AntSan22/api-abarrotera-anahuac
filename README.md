# API Abarrotera Anáhuac

Servicio web REST para la gestión de pedidos móviles, hecho con Node.js, Express y SQLite.

## Ejecutar

Requiere Node.js 22.13 o posterior.

```
npm install
npm start
```

Documentación interactiva: http://localhost:3000/docs

## Estructura

```
src/
  server.js       arranque del servicio
  app.js          configuración de Express y manejo de errores
  db.js           base de datos SQLite y datos de demostración
  auth.js         middleware de sesión y roles, rutas de autenticación
  tokens.js       firma y verificación de tokens JWT
  util.js         validaciones y utilidades
  routes/         definición de rutas y permisos por rol
  controllers/    lógica de cada recurso (catálogo, carrito, pedidos, reportes y autenticación)
```

Las rutas solo asocian cada método y URL con una función del controlador; las validaciones, las consultas y las respuestas viven en `src/controllers`.

## Pruebas

```
npm test
```

La colección `postman/abarrotera.postman_collection.json` se importa en Postman. La variable `base` apunta a `http://localhost:3000`.

## Usuarios de demostración

| Usuario | Contraseña | Rol |
|---|---|---|
| tienda_lupita | Cliente123 | cliente |
| gerencia | Gerencia123 | gerencia |

Son datos de prueba. Las contraseñas se pueden cambiar con las variables `CLAVE_CLIENTE` y `CLAVE_GERENCIA` antes de crear la base.


## Endpoints

Todas las rutas, excepto `/health`, `/docs` y `/api/v1/auth/*`, requieren el encabezado `Authorization: Bearer <access>`.

### Autenticación
| Método | Ruta | Descripción |
|---|---|---|
| POST | /api/v1/auth/token | Inicia sesión y devuelve `access` (15 min) y `refresh` (7 días) |
| POST | /api/v1/auth/token/refresh | Genera un nuevo `access` a partir del `refresh` |

### Catálogo
| Método | Ruta | Rol |
|---|---|---|
| GET | /api/v1/categorias | cualquiera |
| GET | /api/v1/productos | cualquiera |
| GET | /api/v1/productos/:id | cualquiera |
| POST | /api/v1/productos | gerencia |
| PUT | /api/v1/productos/:id | gerencia |
| DELETE | /api/v1/productos/:id | gerencia |

### Carrito (rol cliente)
| Método | Ruta | Descripción |
|---|---|---|
| GET | /api/v1/carrito | Consulta el carrito |
| POST | /api/v1/carrito/productos | Agrega un producto |
| PUT | /api/v1/carrito/productos/:id | Cambia la cantidad |
| DELETE | /api/v1/carrito/productos/:id | Quita el producto |

### Pedidos
| Método | Ruta | Descripción |
|---|---|---|
| POST | /api/v1/pedidos | Crea el pedido con el contenido del carrito. Acepta `Idempotency-Key` |
| GET | /api/v1/pedidos | Lista pedidos (el cliente ve los suyos, gerencia ve todos) |
| GET | /api/v1/pedidos/:id | Detalle del pedido |
| PUT | /api/v1/pedidos/:id | Reemplaza las partidas de un pedido confirmado |
| PATCH | /api/v1/pedidos/:id/surtir | Marca el pedido como surtido (gerencia) |
| DELETE | /api/v1/pedidos/:id | Cancela el pedido y devuelve existencias |

### Reportes (rol gerencia)
| Método | Ruta |
|---|---|
| GET | /api/v1/reportes/ventas |
| GET | /api/v1/reportes/existencias |

Los precios se manejan en centavos (por ejemplo, `3890` = $38.90).
