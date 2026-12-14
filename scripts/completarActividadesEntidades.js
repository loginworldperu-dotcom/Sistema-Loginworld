// Completa la actividad económica de las entidades registradas antes de que
// existiera ese campo, consultando ConsultadeRUC.pe.
//
// Uso:
//   node scripts/completarActividadesEntidades.js            -> solo lista (no consulta ni guarda)
//   node scripts/completarActividadesEntidades.js --aplicar  -> consulta y guarda
//   Agregue --todos para incluir clientes (por defecto: proveedores y subproveedores).
//
// Cada entidad consultada descuenta una consulta de la cuota de ConsultadeRUC.pe.
// La fecha de inicio de actividades no la entrega el proveedor y no se modifica.

require("dotenv").config();

const dns = require("node:dns");
dns.setDefaultResultOrder("ipv4first");

const mongoose = require("mongoose");
const Entidad = require("../src/models/entidadModel");
const { consultarRuc } = require("../src/services/sunatService");

// ConsultadeRUC.pe admite 60 consultas por minuto; se deja margen.
const PAUSA_ENTRE_CONSULTAS_MS = 1100;

const argumentos = new Set(process.argv.slice(2));
const aplicar = argumentos.has("--aplicar");
const incluirClientes = argumentos.has("--todos");

const esperar = (ms) => new Promise((resolver) => setTimeout(resolver, ms));

// Errores que afectarán a todas las consultas siguientes: se detiene para no
// gastar cuota inútilmente.
function esErrorGeneral(error) {
  return error.status === 503 || error.status === 500;
}

async function ejecutar() {
  if (!process.env.MONGO_URI) {
    throw new Error("No se encontró MONGO_URI en el archivo .env.");
  }

  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
  });

  const filtro = {
    $or: [
      { actividades_economicas: { $exists: false } },
      { actividades_economicas: null },
      { actividades_economicas: "" },
    ],
  };
  if (!incluirClientes) {
    filtro.tipo = { $in: ["PROVEEDOR", "SUBPROVEEDOR"] };
  }

  const pendientes = await Entidad.find(filtro)
    .select("documento razon_social tipo")
    .sort({ razon_social: 1 })
    .lean();

  console.log(
    `Entidades sin actividad económica (${incluirClientes ? "todas" : "proveedores y subproveedores"}): ${pendientes.length}`
  );

  if (!aplicar) {
    pendientes.forEach((entidad) =>
      console.log(`  · ${entidad.documento}  ${entidad.razon_social}  [${(entidad.tipo || []).join(", ")}]`)
    );
    console.log(
      `\nSimulación: no se consultó ni se guardó nada. Ejecute con --aplicar para completar (usará hasta ${pendientes.length} consultas).`
    );
    return;
  }

  const resumen = { actualizadas: 0, sinDato: 0, errores: 0 };

  for (const [indice, entidad] of pendientes.entries()) {
    if (indice > 0) await esperar(PAUSA_ENTRE_CONSULTAS_MS);
    const etiqueta = `${entidad.documento}  ${entidad.razon_social}`;

    try {
      const contribuyente = await consultarRuc(entidad.documento);
      const actividades = contribuyente.actividades_economicas;

      if (!actividades) {
        resumen.sinDato += 1;
        console.log(`  – ${etiqueta}: SUNAT no informa actividad económica.`);
        continue;
      }

      // Solo escribe si el campo sigue vacío (por si alguien lo llenó a mano
      // mientras corría el script).
      const resultado = await Entidad.updateOne(
        { _id: entidad._id, $or: filtro.$or },
        { $set: { actividades_economicas: actividades } }
      );

      if (resultado.modifiedCount) {
        resumen.actualizadas += 1;
        console.log(`  ✓ ${etiqueta}: ${actividades.replace(/\n/g, " | ")}`);
      } else {
        console.log(`  – ${etiqueta}: ya tenía actividad, no se modificó.`);
      }
    } catch (error) {
      resumen.errores += 1;
      console.log(`  ✗ ${etiqueta}: ${error.message}`);
      if (esErrorGeneral(error)) {
        console.log("Se detiene el proceso: el error afectaría a las siguientes consultas.");
        break;
      }
    }
  }

  console.log(
    `\nResumen: ${resumen.actualizadas} actualizadas, ${resumen.sinDato} sin dato en SUNAT, ${resumen.errores} con error.`
  );
}

ejecutar()
  .catch((error) => {
    console.error(`No se pudo completar la actividad económica: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
