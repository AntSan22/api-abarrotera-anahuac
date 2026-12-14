let crypto = require('node:crypto');
let { abrir } = require('./db');
let { crearApp } = require('./app');

let secreto = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
let puerto = process.env.PORT || 3000;
let db = abrir(process.env.DB_ARCHIVO || 'abarrotera.db');

crearApp(db, secreto).listen(puerto, (error) => {
  if (error) {
    console.error(`No se pudo abrir el puerto ${puerto}: ${error.message}`);
    process.exit(1);
  }
  console.log(`Servicio en http://localhost:${puerto}/docs`);
});
