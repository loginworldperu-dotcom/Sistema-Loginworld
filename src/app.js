require("dotenv").config(); // 1. Primero cargamos variables de entorno

const express = require("express");
const path = require("path");
const mongoose = require("mongoose");
const routes = require("./Routes/index"); // 1.2 Después importamos rutas que dependen de env

const app = express();

// 2. SEGURIDAD Y OPTIMIZACIÓN
app.disable('x-powered-by'); // Oculta que usas Express para evitar ataques // Oculta la tecnología al hacker

// 3. Conexión a DB
// La conexión se inicia desde server.js antes de abrir el puerto HTTP.
// Así el sistema no acepta solicitudes mientras MongoDB no esté disponible.
let promesaConexion = null;

async function conectarBaseDatos() {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (!process.env.MONGO_URI) {
        throw new Error("No se encontró MONGO_URI en el archivo .env");
    }

    if (!promesaConexion) {
        promesaConexion = mongoose.connect(process.env.MONGO_URI, {
            serverSelectionTimeoutMS: 15000,
            connectTimeoutMS: 15000
        })
            .then(() => {
                console.log("✅ Conectado a MongoDB Atlas");
                return mongoose.connection;
            })
            .catch((error) => {
                promesaConexion = null;
                throw error;
            });
    }

    return promesaConexion;
}

// 4. Middlewares de transformación (Parsing)
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 5. ARCHIVOS ESTÁTICOS (Logo, CSS, JS del navegador)
// Se pone antes de las rutas para que el CSS cargue al instante
app.use(express.static(path.join(__dirname, "../public")));

// 6. RUTAS DE DATOS (API)
// Usamos el prefijo /api para separar los datos de la interfaz
app.use("/api", routes);


/*const User = require("./models/userModel");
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
}); */

// 7. RUTA DE ENTRADA PRINCIPAL (SPA)
// Cualquier persona que entre a la raíz verá el sistema de inmediato
app.get("/", (req, res) => {
    res.sendFile(path.join(__dirname, "../public/index.html"));
});


// 8. REDIRECCIÓN DE SEGURIDAD (404)
// Si el usuario escribe una ruta que no existe, lo mandamos al inicio
app.get("/*path", (req, res) => {
    res.redirect("/");
});


app.conectarBaseDatos = conectarBaseDatos;

module.exports = app;
