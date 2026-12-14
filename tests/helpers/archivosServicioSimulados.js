// Base de datos simulada en memoria para probar la API de cargos y evidencia
// sin MongoDB. Usa los modelos reales para validar y ejecutar sus reglas
// (hooks de guardado), y reemplaza solo las consultas.
const mongoose = require("mongoose");
const User = require("../../src/models/userModel");
const Cotizacion = require("../../src/models/cotizacionModel");
const ArchivoServicio = require("../../src/models/archivoServicioModel");

class ConsultaSimulada {
  constructor(resolver) {
    this.resolver = resolver;
    this.opciones = { select: "", populate: false, lean: false };
  }
  select(valor) { this.opciones.select = String(valor || ""); return this; }
  populate() { this.opciones.populate = true; return this; }
  sort() { return this; }
  session() { return this; }
  lean() { this.opciones.lean = true; return this; }
  then(ok, error) { return Promise.resolve().then(() => this.resolver(this.opciones)).then(ok, error); }
}

const id = (valor) => String(valor?._id ?? valor);

function coincide(registro, filtro = {}) {
  return Object.entries(filtro).every(([campo, condicion]) => {
    const valor = registro[campo];
    if (condicion && typeof condicion === "object" && "$ne" in condicion) return valor !== condicion.$ne;
    return id(valor) === id(condicion);
  });
}

function instalarBaseSimulada(t) {
  const usuarios = new Map();
  const cotizaciones = new Map();
  const archivos = new Map();
  let reloj = Date.now();

  const conUsuario = (registro, populate) => {
    if (!populate) return registro;
    const u = usuarios.get(id(registro.registrado_por));
    return { ...registro, registrado_por: u ? { _id: u._id, nombre: u.nombre, email: u.email } : registro.registrado_por };
  };
  const sinArchivo = ({ archivo, ...resto }) => resto;

  t.mock.method(User, "findById", (valor) => {
    const u = usuarios.get(id(valor));
    return Promise.resolve(u ? { ...u } : null);
  });

  t.mock.method(Cotizacion, "findOne", (filtro) => new ConsultaSimulada(() => {
    const c = [...cotizaciones.values()].find(registro => coincide(registro, filtro));
    return c ? { ...c } : null;
  }));

  t.mock.method(ArchivoServicio, "create", async (datos) => {
    const doc = new ArchivoServicio(datos);
    await doc.validate();
    const ahora = new Date(++reloj);
    const registro = { ...doc.toObject(), createdAt: ahora, updatedAt: ahora };
    archivos.set(id(registro._id), registro);
    return ArchivoServicio.hydrate(registro);
  });

  t.mock.method(ArchivoServicio, "find", (filtro) => new ConsultaSimulada(({ populate }) =>
    [...archivos.values()].filter(r => coincide(r, filtro)).map(r => conUsuario(sinArchivo(r), populate))));

  t.mock.method(ArchivoServicio, "aggregate", async ([{ $match }]) => {
    const bytes = [...archivos.values()]
      .filter(r => r.categoria === $match.categoria && r.retirado !== true)
      .reduce((total, r) => total + r.tamano, 0);
    return bytes ? [{ _id: null, bytes }] : [];
  });

  t.mock.method(ArchivoServicio, "findById", (valor) => new ConsultaSimulada(({ select, populate, lean }) => {
    const guardado = archivos.get(id(valor));
    if (!guardado) return null;
    const visible = select.includes("+archivo") ? { ...guardado } : sinArchivo(guardado);
    if (lean) return conUsuario(visible, populate);
    // Igual que una consulta real: el binario no seleccionado queda fuera de la validación.
    const doc = ArchivoServicio.hydrate(visible, select.includes("+archivo") ? undefined : { archivo: 0 });
    doc.save = async function () {
      await ArchivoServicio.schema.s.hooks.execPre("save", this, [{}]);
      await this.validate();
      archivos.set(id(this._id), { ...guardado, ...sinArchivo(this.toObject()), updatedAt: new Date(++reloj) });
      return this;
    };
    return doc;
  }));

  return {
    usuario(rol) {
      const _id = new mongoose.Types.ObjectId();
      const u = { _id, rol, nombre: `${rol} de prueba`, email: `${rol.toLowerCase()}-${_id}@test.invalid`, activo: true };
      usuarios.set(id(_id), u);
      return u;
    },
    cotizacion(datos = {}) {
      const c = { _id: new mongoose.Types.ObjectId(), archivada: false, eliminada: false, ...datos };
      cotizaciones.set(id(c._id), c);
      return c;
    },
    archivos,
    cotizaciones,
    usuarios,
  };
}

module.exports = { instalarBaseSimulada, ConsultaSimulada };
