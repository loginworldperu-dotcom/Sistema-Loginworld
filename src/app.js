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
            .then(async () => {
                // Actualiza el índice histórico de solicitantes para admitir
                // varios registros sin DNI, manteniendo DNI único por cliente.
                const Solicitante = require("./models/solicitanteModel");
                await Solicitante.syncIndexes();
                // Facturas y guías pasan a índices únicos parciales por
                // preliquidación/operación para admitir documentos manuales.
                for (const modelo of ["facturaModel", "guiaRemisionModel", "documentoSunatModel"]) {
                    try {
                        await require(`./models/${modelo}`).syncIndexes();
                    } catch (error) {
                        console.warn(`No se pudieron sincronizar los índices de ${modelo}:`, error.message);
                    }
                }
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
app.use('/api/pagos-proveedores/cuentas/:id/pagos', express.json({ limit: '8mb' }));
app.use('/api/pagos-proveedores/cuentas/:id/pagos', (error, _req, res, next) => {
    if (error.type === 'entity.too.large') return res.status(413).json({ mensaje: 'El sustento debe pesar como máximo 5 MB.' });
    if (error.type === 'entity.parse.failed') return res.status(400).json({ mensaje: 'Los datos del pago no son válidos.' });
    return next(error);
});
app.use("/api/facturas/:id/cobros", express.json({ limit: "8mb" }));
app.use("/api/facturas/:id/cobros", (error, _req, res, next) => {
    if (error.type === "entity.too.large") return res.status(413).json({ mensaje: "El sustento debe pesar como máximo 5 MB." });
    if (error.type === "entity.parse.failed") return res.status(400).json({ mensaje: "Los datos del cobro no son válidos." });
    return next(error);
});
// Guías y facturas emitidas en SUNAT: PDF (5 MB) + XML (2 MB) en base64.
app.use("/api/servicios/:id/documentos-sunat", express.json({ limit: "12mb" }));
app.use("/api/servicios/:id/documentos-sunat", (error, _req, res, next) => {
    if (error.type === "entity.too.large") return res.status(413).json({ mensaje: "El PDF debe pesar como máximo 5 MB y el XML 2 MB." });
    if (error.type === "entity.parse.failed") return res.status(400).json({ mensaje: "Los datos del documento no son válidos." });
    return next(error);
});
// Cargos y evidencia del expediente: un archivo de hasta 10 MB por solicitud, en base64.
app.use("/api/servicios/:id/archivos", express.json({ limit: "15mb" }));
app.use("/api/servicios/:id/archivos", (error, _req, res, next) => {
    if (error.type === "entity.too.large") return res.status(413).json({ mensaje: "Cada archivo debe pesar como máximo 10 MB." });
    if (error.type === "entity.parse.failed") return res.status(400).json({ mensaje: "Los datos del archivo no son válidos." });
    return next(error);
});
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 5. ARCHIVOS ESTÁTICOS (Logo, CSS, JS del navegador)
// Se pone antes de las rutas para que el CSS cargue al instante
app.use(express.static(path.join(__dirname, "../public")));

// 6. RUTAS DE DATOS (API)
// Usamos el prefijo /api para separar los datos de la interfaz
// INICIO PROVISIONAL: retirar este bloque y la carpeta /provisional al desinstalar.
if (require('node:fs').existsSync(path.join(__dirname, '../provisional/index.js'))) {
    require('../provisional')(app);
}
// FIN PROVISIONAL
app.use("/api", routes);

// Cloud Run y los monitores externos pueden comprobar que la aplicación y
// MongoDB están disponibles sin acceder a información del negocio.
app.get("/healthz", (_req, res) => {
    const baseDatosLista = mongoose.connection.readyState === 1;
    res.status(baseDatosLista ? 200 : 503).json({
        estado: baseDatosLista ? "ok" : "no_disponible"
    });
});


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
