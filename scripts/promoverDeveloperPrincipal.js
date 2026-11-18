require("dotenv").config();

const mongoose = require("mongoose");
const User = require("../src/models/userModel");

async function ejecutar() {
  if (!process.env.MONGO_URI) {
    throw new Error("No se encontró MONGO_URI en el archivo .env.");
  }

  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 15000,
    connectTimeoutMS: 15000,
  });

  const usuario = await User.findOneAndUpdate(
    { email: "admin@empresa.com" },
    { $set: { nombre: "Jean Paul", rol: "DEVELOPER", activo: true } },
    { returnDocument: "after", runValidators: true }
  );

  if (!usuario) {
    throw new Error("No existe el usuario admin@empresa.com.");
  }

  console.log(`Usuario actualizado: ${usuario.nombre} · ${usuario.email} · ${usuario.rol}`);
}

ejecutar()
  .catch((error) => {
    console.error(`No se pudo promover la cuenta principal: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect().catch(() => {});
  });
