let express = require('express');
let { ErrorApi } = require('./util');
let { verificar } = require('./tokens');
let { controladorAuth } = require('./controllers/authController');

function requiereSesion(secreto) {
  return (req, res, next) => {
    let [esquema, token] = (req.headers.authorization || '').split(' ');
    if (esquema !== 'Bearer' || !token) throw new ErrorApi(401, 'Token ausente, inválido o vencido');
    let datos = verificar(token, secreto, 'access');
    req.usuario = { id: Number(datos.sub), rol: datos.rol };
    next();
  };
}

let requiereRol = (rol) => (req, res, next) => {
  if (req.usuario.rol !== rol) throw new ErrorApi(403, 'Sin permiso para esta operación');
  next();
};

function rutasAuth(db, secreto) {
  let router = express.Router();
  let controlador = controladorAuth(db, secreto);

  router.post('/token', controlador.iniciarSesion);
  router.post('/token/refresh', controlador.renovar);

  return router;
}

module.exports = { rutasAuth, requiereSesion, requiereRol };
