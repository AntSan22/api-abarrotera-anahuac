let bcrypt = require('bcryptjs');
let { ErrorApi } = require('../util');
let { firmar, verificar } = require('../tokens');

function controladorAuth(db, secreto) {
  let iniciarSesion = (req, res) => {
    let { usuario, password } = req.body || {};
    let fila = typeof usuario === 'string' ? db.prepare('SELECT * FROM usuarios WHERE usuario = ?').get(usuario) : null;
    if (!fila || typeof password !== 'string' || !bcrypt.compareSync(password, fila.clave)) {
      throw new ErrorApi(401, 'Usuario o contraseña incorrectos');
    }
    res.json(firmar(fila, secreto));
  };

  let renovar = (req, res) => {
    let datos = verificar((req.body || {}).refresh, secreto, 'refresh');
    res.json({ access: firmar({ id: datos.sub, rol: datos.rol }, secreto).access });
  };

  return { iniciarSesion, renovar };
}

module.exports = { controladorAuth };
