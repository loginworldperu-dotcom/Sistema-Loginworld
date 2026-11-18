const crypto = require("node:crypto");
const { promisify } = require("node:util");

const scrypt = promisify(crypto.scrypt);
const PREFIJO = "scrypt";
const LONGITUD_CLAVE = 64;

function passwordEstaProtegido(valor = "") {
  return String(valor).startsWith(`${PREFIJO}$`);
}

async function protegerPassword(password) {
  const texto = String(password || "");

  if (texto.length < 8) {
    throw new Error("La contraseña debe tener al menos 8 caracteres.");
  }

  return protegerPasswordExistente(texto);
}

async function protegerPasswordExistente(password) {
  const texto = String(password || "");
  if (!texto) throw new Error("La contraseña no puede estar vacía.");
  if (passwordEstaProtegido(texto)) return texto;

  const salt = crypto.randomBytes(16).toString("hex");
  const clave = await scrypt(texto, salt, LONGITUD_CLAVE);
  return `${PREFIJO}$${salt}$${Buffer.from(clave).toString("hex")}`;
}

async function verificarPassword(password, passwordGuardado) {
  const guardado = String(passwordGuardado || "");

  // Compatibilidad temporal: al iniciar sesión correctamente una cuenta
  // histórica se migrará automáticamente al formato cifrado.
  if (!passwordEstaProtegido(guardado)) {
    return guardado === String(password || "");
  }

  const [, salt, hashHex] = guardado.split("$");
  if (!salt || !hashHex) return false;

  const esperado = Buffer.from(hashHex, "hex");
  const calculado = Buffer.from(
    await scrypt(String(password || ""), salt, esperado.length)
  );

  return esperado.length === calculado.length &&
    crypto.timingSafeEqual(esperado, calculado);
}

module.exports = {
  passwordEstaProtegido,
  protegerPassword,
  protegerPasswordExistente,
  verificarPassword,
};
