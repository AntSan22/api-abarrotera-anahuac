let jwt = require('jsonwebtoken');
let bcrypt = require('bcryptjs');
let express = require('express');
let { ErrorApi } = require('./util');

function firmar(usuario, secreto) {
  let datos = { sub: String(usuario.id), rol: usuario.rol };
  return {
    access: jwt.sign({ ...datos, tipo: 'access' }, secreto, { expiresIn: '15m' }),
    refresh: jwt.sign({ ...datos, tipo: 'refresh' }, secreto, { expiresIn: '7d' })
  };
}

function verificar(token, secreto, tipo) {
  try {
    let datos = jwt.verify(token, secreto, { algorithms: ['HS256'] });
    if (datos.tipo === tipo) return datos;
  } catch {
    throw new ErrorApi(401, 'Token ausente, inválido o vencido');
  }
  throw new ErrorApi(401, 'Token ausente, inválido o vencido');
}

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

  router.post('/token', (req, res) => {
    let { usuario, password } = req.body || {};
    let fila = typeof usuario === 'string' ? db.prepare('SELECT * FROM usuarios WHERE usuario = ?').get(usuario) : null;
    if (!fila || typeof password !== 'string' || !bcrypt.compareSync(password, fila.clave)) {
      throw new ErrorApi(401, 'Usuario o contraseña incorrectos');
    }
    res.json(firmar(fila, secreto));
  });

  router.post('/token/refresh', (req, res) => {
    let datos = verificar((req.body || {}).refresh, secreto, 'refresh');
    res.json({ access: firmar({ id: datos.sub, rol: datos.rol }, secreto).access });
  });

  return router;
}

module.exports = { rutasAuth, requiereSesion, requiereRol };
