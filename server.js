// server.js
const dns = require('node:dns');
dns.setDefaultResultOrder('ipv4first'); // <--- ESTA ES LA CLAVE

const app = require("./src/app");
const PORT = Number(process.env.PORT) || 3000;
const REINTENTO_CONEXION_MS = 5000;

async function iniciarServidor() {
    try {
        await app.conectarBaseDatos();
        require("./src/services/botCobranzaService").iniciarProgramador();

        app.listen(PORT, "0.0.0.0", () => {
            console.log(`🚀 Sistema en http://localhost:${PORT}/login`);
        });
    } catch (error) {
        console.error(
            "❌ MongoDB Atlas no está disponible:",
            error.message
        );
        console.log(
            `🔄 Reintentando la conexión en ${REINTENTO_CONEXION_MS / 1000} segundos...`
        );

        setTimeout(iniciarServidor, REINTENTO_CONEXION_MS);
    }
}

iniciarServidor();
