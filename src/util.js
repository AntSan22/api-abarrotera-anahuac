class ErrorApi extends Error {
  constructor(estado, mensaje, detalles) {
    super(mensaje);
    this.estado = estado;
    this.detalles = detalles;
  }
}

let pesos = (centavos) => Math.round(centavos) / 100;
let centavos = (importe) => Math.round(importe * 100);

function entero(valor, campo, minimo = 1) {
  if (!Number.isInteger(valor) || valor < minimo) {
    throw new ErrorApi(400, 'Datos inválidos', [`${campo} debe ser un entero mayor o igual a ${minimo}`]);
  }
  return valor;
}

function idRuta(texto) {
  let id = Number(texto);
  if (!Number.isInteger(id) || id < 1) throw new ErrorApi(404, 'Recurso inexistente');
  return id;
}

module.exports = { ErrorApi, pesos, centavos, entero, idRuta };
