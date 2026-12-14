# API Abarrotera Anáhuac

Servicio web REST para la gestión de pedidos móviles, hecho con Node.js, Express y SQLite.

## Ejecutar

Requiere Node.js 22.13 o posterior.

```
npm install
npm start
```

Documentación interactiva: http://localhost:3000/docs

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
