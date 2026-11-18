require("dotenv").config();

const crypto = require("node:crypto");
const mongoose = require("mongoose");
const User = require("../src/models/userModel");
const { verificarPassword } = require("../src/services/passwordService");

function crearPasswordTemporal() {
  const aleatorio = crypto.randomBytes(10).toString("base64url");
  return `Lw!${aleatorio}9a`;
}

function configuracionCuentas() {
  return [
    {
      nombre: process.env.DEVELOPER_NOMBRE || "Jean Paul",
      email: process.env.DEVELOPER_EMAIL || "admin@empresa.com",
      password: process.env.DEVELOPER_PASSWORD || crearPasswordTemporal(),
      rol: "DEVELOPER",
    },
    {
      nombre: process.env.JEFE_OPERACIONES_NOMBRE || "Jefe de Operaciones",
      email:
        process.env.JEFE_OPERACIONES_EMAIL ||
        "jefe.operaciones@empresa.com",
      password: process.env.JEFE_OPERACIONES_PASSWORD || crearPasswordTemporal(),
      rol: "JEFE_OPERACIONES",
    },
    {
      nombre: process.env.VENDEDOR_NOMBRE || "Vendedor",
      email: process.env.VENDEDOR_EMAIL || "vendedor@empresa.com",
      password: process.env.VENDEDOR_PASSWORD || crearPasswordTemporal(),
      rol: "VENDEDOR",
    },
  ];
}

async function crearOActualizarCuenta(datos, reiniciarExistentes) {
  const email = datos.email.trim().toLowerCase();
  let usuario = await User.findOne({ email }).select("+pass");
  const fueCreado = !usuario;

  if (!usuario) {
    usuario = new User({
      nombre: datos.nombre,
      email,
      pass: datos.password,
      rol: datos.rol,
      activo: true,
    });
  } else {
    usuario.nombre = datos.nombre;
    usuario.rol = datos.rol;
    usuario.activo = true;
    if (reiniciarExistentes) usuario.pass = datos.password;
  }

  await usuario.save();

  if (fueCreado || reiniciarExistentes) {
    const guardado = await User.findById(usuario._id).select("+pass");
    const passwordVerificado = await verificarPassword(
      datos.password,
      guardado?.pass
    );

    if (!passwordVerificado) {
      throw new Error(`No se pudo verificar la contraseña cifrada de ${email}.`);
    }
  }

  return {
    estado: fueCreado
      ? "CREADO"
      : reiniciarExistentes
        ? "ACTUALIZADO_CON_PASSWORD_NUEVO"
        : "YA_EXISTIA_PASSWORD_CONSERVADO",
    nombre: usuario.nombre,
    email: usuario.email,
    rol: usuario.rol,
    passwordTemporal:
      fueCreado || reiniciarExistentes ? datos.password : null,
  };
}

async function ejecutar() {
  if (!process.env.MONGO_URI) {
    throw new Error("No se encontró MONGO_URI en el archivo .env.");
  }

  const reiniciarExistentes = process.argv.includes("--reset-existing");
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
  });

  const resultados = [];
  for (const cuenta of configuracionCuentas()) {
    resultados.push(
      await crearOActualizarCuenta(cuenta, reiniciarExistentes)
    );
  }

  console.log("\nUsuarios de LoginWorld:");
  resultados.forEach((resultado) => {
    console.log(`\n${resultado.estado}`);
    console.log(`Nombre: ${resultado.nombre}`);
    console.log(`Correo: ${resultado.email}`);
    console.log(`Rol: ${resultado.rol}`);
    if (resultado.passwordTemporal) {
      console.log(`Contraseña temporal: ${resultado.passwordTemporal}`);
    }
  });
}

ejecutar()
  .catch((error) => {
    console.error(`No se pudieron crear los usuarios: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
