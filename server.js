// server.js
const dns = require('node:dns');
dns.setDefaultResultOrder('ipv4first'); // <--- ESTA ES LA CLAVE

const app = require("./src/app");
const PORT = 3000;

app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 Sistema en http://localhost:${PORT}/login`);
});
