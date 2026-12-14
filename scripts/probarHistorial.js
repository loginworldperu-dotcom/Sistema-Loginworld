// Base efímera y aislada: este script nunca lee MONGO_URI ni carga .env.
const path = require("node:path");
const { spawn } = require("node:child_process");
process.env.MONGOMS_DOWNLOAD_DIR = path.join(__dirname, "..", ".cache", "mongodb-test");
const { MongoMemoryReplSet } = require("mongodb-memory-server");

async function main() {
  const replica = await MongoMemoryReplSet.create({ replSet: { count: 1 }, instanceOpts: [{ ip: "127.0.0.1" }] });
  try {
    // Los casos comparan KPIs globales antes/después: no deben cambiarse
    // desde otro archivo mientras se comprueba una transacción.
    // INICIO PROVISIONAL: la prueba desaparece al retirar la carpeta temporal.
    const pruebasProvisionales = require('node:fs').existsSync(path.join(__dirname, '../provisional/provisional.integration.test.js')) ? ['provisional/provisional.integration.test.js'] : [];
    // FIN PROVISIONAL
    const hijo = spawn(process.execPath, ["--test", "--test-concurrency=1", "tests/historial.integration.test.js", "tests/preliquidacionWorkflow.integration.test.js", "tests/cobro.integration.test.js", "tests/pagoProveedor.integration.test.js", "tests/resumenFinanciero.integration.test.js", "tests/documentoManualService.test.js", "tests/documentoSunat.integration.test.js", ...pruebasProvisionales], {
      cwd: path.join(__dirname, ".."), windowsHide: true, stdio: "inherit",
      env: { ...process.env, LOGINWORLD_TEST_MONGO_URI: replica.getUri("loginworld_test_historial") },
    });
    const codigo = await new Promise((resolve, reject) => { hijo.once("error", reject); hijo.once("exit", resolve); });
    process.exitCode = codigo ?? 1;
  } finally { await replica.stop(); }
}
main().catch(error => { console.error(error.message); process.exitCode = 1; });
