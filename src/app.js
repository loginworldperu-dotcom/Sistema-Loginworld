require("dotenv").config(); // 1. Primero cargamos variables de entorno

const express = require("express");
const path = require("path");
const mongoose = require("mongoose");
const routes = require("./Routes/index"); // 1.2 Después importamos rutas que dependen de env

const app = express();

// 2. SEGURIDAD Y OPTIMIZACIÓN
app.disable('x-powered-by'); // Oculta que usas Express para evitar ataques // Oculta la tecnología al hacker

// 3. Conexión a DB
mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log("✅ Conectado a MongoDB Atlas"))
    .catch((err) => console.error("❌ Error de conexión:", err));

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


module.exports = app;