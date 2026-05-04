const express = require("express");
const path = require("path");
const app = express();
const routes = require("./Routes/index");
const mongoose = require("mongoose");

require("dotenv").config(); // Carga las variables del .env

// CONEXIÓN A MONGO
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("✅ Conectado a MongoDB Atlas"))
    .catch((err) => console.error("❌ Error de conexión:", err));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "../public")));

app.use("/", routes);
// Ruta temporal de emergencia para crear usuarios
const User = require("./models/userModel");
app.get("/instalar", async (req, res) => {
    try {
        await User.deleteMany({}); // Limpiamos la base
        await User.create([
            { email: "admin@empresa.com", pass: "admin123", rol: "ADMIN" },
            { email: "ops@empresa.com", pass: "ops123", rol: "OPERACIONES" }
        ]);
        res.send("<h1>✅ Usuarios Instalados en la Nube</h1><a href='/login'>Ir al Login</a>");
    } catch (err) {
        res.send("❌ Error: " + err.message);
    }
});

// Esta ruta solo sirve para ENTREGAR el archivo, no para validar datos
app.get("/login", (req, res) => {
    res.sendFile(path.join(__dirname, "../public/index.html"));
});

module.exports = app;
