let { DatabaseSync } = require('node:sqlite');
let bcrypt = require('bcryptjs');

let esquema = `
CREATE TABLE IF NOT EXISTS usuarios (
  id INTEGER PRIMARY KEY,
  usuario TEXT NOT NULL UNIQUE,
  clave TEXT NOT NULL,
  rol TEXT NOT NULL CHECK (rol IN ('cliente', 'gerencia'))
);
CREATE TABLE IF NOT EXISTS direcciones (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  texto TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS categorias (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE
);
CREATE TABLE IF NOT EXISTS productos (
  id INTEGER PRIMARY KEY,
  categoria_id INTEGER NOT NULL REFERENCES categorias(id),
  nombre TEXT NOT NULL,
  marca TEXT NOT NULL,
  presentacion TEXT NOT NULL,
  precio INTEGER NOT NULL CHECK (precio > 0),
  existencias INTEGER NOT NULL CHECK (existencias >= 0),
  activo INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS carrito (
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  PRIMARY KEY (usuario_id, producto_id)
);
CREATE TABLE IF NOT EXISTS pedidos (
  id INTEGER PRIMARY KEY,
  usuario_id INTEGER NOT NULL REFERENCES usuarios(id),
  direccion_id INTEGER NOT NULL REFERENCES direcciones(id),
  comentarios TEXT NOT NULL DEFAULT '',
  estado TEXT NOT NULL DEFAULT 'confirmado' CHECK (estado IN ('confirmado', 'surtido', 'cancelado')),
  total INTEGER NOT NULL,
  creado TEXT NOT NULL,
  idempotencia TEXT,
  UNIQUE (usuario_id, idempotencia)
);
CREATE TABLE IF NOT EXISTS partidas (
  pedido_id INTEGER NOT NULL REFERENCES pedidos(id),
  producto_id INTEGER NOT NULL REFERENCES productos(id),
  cantidad INTEGER NOT NULL CHECK (cantidad > 0),
  precio_unitario INTEGER NOT NULL,
  PRIMARY KEY (pedido_id, producto_id)
);`;

function sembrar(db) {
  if (db.prepare('SELECT COUNT(*) AS n FROM usuarios').get().n > 0) return;
  let usuario = db.prepare('INSERT INTO usuarios (id, usuario, clave, rol) VALUES (?, ?, ?, ?)');
  usuario.run(1, 'tienda_lupita', bcrypt.hashSync(process.env.CLAVE_CLIENTE || 'Cliente123', 10), 'cliente');
  usuario.run(2, 'gerencia', bcrypt.hashSync(process.env.CLAVE_GERENCIA || 'Gerencia123', 10), 'gerencia');
  db.prepare('INSERT INTO direcciones (id, usuario_id, texto) VALUES (?, ?, ?)')
    .run(12, 1, 'Av. Ribera de San Cosme 40, Ciudad de México');
  let categoria = db.prepare('INSERT INTO categorias (id, nombre) VALUES (?, ?)');
  ['Abarrotes secos', 'Limpieza', 'Lácteos', 'Bebidas'].forEach((nombre, i) => categoria.run(i + 1, nombre));
  let producto = db.prepare(`INSERT INTO productos
    (id, categoria_id, nombre, marca, presentacion, precio, existencias) VALUES (?, ?, ?, ?, ?, ?, ?)`);
  producto.run(230, 1, 'Aceite vegetal', 'La Cosecha', 'Botella 850 ml', 3890, 120);
  producto.run(231, 1, 'Arroz super extra', 'Del Valle Alto', 'Bolsa 1 kg', 2450, 200);
  producto.run(232, 1, 'Frijol negro', 'Del Valle Alto', 'Bolsa 1 kg', 3600, 8);
  producto.run(517, 2, 'Detergente en polvo', 'Blancura', 'Bolsa 5 kg', 11250, 40);
  producto.run(610, 3, 'Leche entera', 'Granja Norte', 'Caja con 12 piezas de 1 L', 28800, 25);
  producto.run(720, 4, 'Refresco de cola', 'Burbuja', 'Paquete con 12 piezas de 600 ml', 16800, 60);
}

function abrir(archivo) {
  let db = new DatabaseSync(archivo);
  db.exec('PRAGMA foreign_keys = ON');
  db.exec(esquema);
  sembrar(db);
  return db;
}

function transaccion(db, trabajo) {
  db.exec('BEGIN IMMEDIATE');
  try {
    let resultado = trabajo();
    db.exec('COMMIT');
    return resultado;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

module.exports = { abrir, transaccion };
