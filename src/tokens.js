let jwt = require('jsonwebtoken');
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

module.exports = { firmar, verificar };
