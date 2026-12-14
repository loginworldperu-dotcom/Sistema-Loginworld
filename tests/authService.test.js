const test = require("node:test");
const assert = require("node:assert/strict");

const {
  passwordEstaProtegido,
  protegerPassword,
  protegerPasswordExistente,
  verificarPassword,
} = require("../src/services/passwordService");
const {
  PERMISOS,
  emitirToken,
  permisosParaRol,
  tienePermiso,
  verificarToken,
} = require("../src/services/authService");

test("protege y verifica contraseñas sin guardar el texto original", async () => {
  const hash = await protegerPassword("ClaveTemporal-2026");

  assert.equal(passwordEstaProtegido(hash), true);
  assert.equal(hash.includes("ClaveTemporal-2026"), false);
  assert.equal(await verificarPassword("ClaveTemporal-2026", hash), true);
  assert.equal(await verificarPassword("incorrecta", hash), false);
});

test("migra contraseñas históricas cortas sin permitirlas en cuentas nuevas", async () => {
  await assert.rejects(protegerPassword("ops123"), /8 caracteres/);
  const hash = await protegerPasswordExistente("ops123");
  assert.equal(passwordEstaProtegido(hash), true);
  assert.equal(await verificarPassword("ops123", hash), true);
});

test("emite y verifica un token de sesión firmado", () => {
  const token = emitirToken({ _id: "usuario-123" });
  const contenido = verificarToken(token);

  assert.equal(contenido.sub, "usuario-123");
  assert.ok(contenido.exp > contenido.iat);
  assert.throws(() => verificarToken(`${token}alterado`), /Token inválido/);
});

test("separa permisos comerciales, operativos y administrativos", () => {
  assert.equal(
    tienePermiso("VENDEDOR", PERMISOS.COTIZACIONES_GESTIONAR),
    true
  );
  assert.equal(
    tienePermiso("VENDEDOR", PERMISOS.OPERACIONES_GESTIONAR),
    false
  );
  assert.equal(
    tienePermiso("JEFE_OPERACIONES", PERMISOS.GUIAS_GESTIONAR),
    true
  );
  assert.equal(
    tienePermiso("JEFE_OPERACIONES", PERMISOS.FACTURACION_VER),
    false
  );
  assert.equal(tienePermiso("OPERACIONES", PERMISOS.PRELIQUIDACIONES_VER), false);
  assert.equal(tienePermiso("OPERACIONES", PERMISOS.PRELIQUIDACIONES_GESTIONAR), false);
  assert.equal(tienePermiso("OPERACIONES", PERMISOS.PRELIQUIDACIONES_APROBAR), false);
  assert.equal(tienePermiso("OPERACIONES", PERMISOS.PRELIQUIDACIONES_REABRIR), false);
  assert.equal(tienePermiso("JEFE_OPERACIONES", PERMISOS.PRELIQUIDACIONES_VER), false);
  assert.equal(tienePermiso("JEFE_OPERACIONES", PERMISOS.PRELIQUIDACIONES_GESTIONAR), false);
  assert.equal(tienePermiso("JEFE_OPERACIONES", PERMISOS.PRELIQUIDACIONES_APROBAR), false);
  assert.equal(tienePermiso("JEFE_OPERACIONES", PERMISOS.PRELIQUIDACIONES_REABRIR), false);
  assert.equal(tienePermiso("ADMIN", PERMISOS.USUARIOS_GESTIONAR), true);
  assert.equal(tienePermiso("ADMIN", PERMISOS.HERRAMIENTAS_DEVELOPER), false);
  for (const permiso of Object.values(PERMISOS)) {
    assert.equal(tienePermiso("DEVELOPER", permiso), true);
  }
});

test("El menú oculta cobranzas, pagos y todo BI para Finanzas y los conserva para administración", () => {
  const vm = require("node:vm");
  const codigo = require("node:fs").readFileSync(
    require.resolve("../public/js/00-core-validation.js"), "utf8"
  );
  for (const rol of ["FINANZAS", "ADMIN", "DEVELOPER"]) {
    const contexto = vm.createContext({
      document: { addEventListener() {} },
      usuario: { rol, permisos: permisosParaRol(rol) },
    });
    vm.runInContext(codigo, contexto);
    vm.runInContext("usuarioActual = usuario", contexto);
    for (const modulo of ["cobros", "bot-cobranza", "pagos-proveedores", "bi", "resumen-financiero", "reportes-credito"]) {
      assert.equal(contexto.puedeVerModulo(modulo), rol !== "FINANZAS", `${rol} / ${modulo}`);
    }
    for (const modulo of ["inicio", "servicios", "preliquidacion", "finanzas"]) {
      assert.equal(contexto.puedeVerModulo(modulo), true, `${rol} / ${modulo}`);
    }
  }
});

test("FINANZAS conserva inicio, servicios, preliquidación y facturación", () => {
  const permitidos = [
    PERMISOS.INICIO_VER,
    PERMISOS.SERVICIOS_VER,
    PERMISOS.PRELIQUIDACIONES_VER,
    PERMISOS.PRELIQUIDACIONES_GESTIONAR,
    PERMISOS.PRELIQUIDACIONES_APROBAR,
    PERMISOS.PRELIQUIDACIONES_REABRIR,
    PERMISOS.FACTURACION_VER,
    PERMISOS.FACTURACION_GESTIONAR,
  ];
  const bloqueados = [
    PERMISOS.BOT_COBRANZA_VER,
    PERMISOS.BOT_COBRANZA_GESTIONAR,
    PERMISOS.COBROS_VER,
    PERMISOS.COBROS_GESTIONAR,
    PERMISOS.COBROS_REVERTIR,
    PERMISOS.PAGOS_PROVEEDORES_VER,
    PERMISOS.PAGOS_PROVEEDORES_GESTIONAR,
    PERMISOS.PAGOS_PROVEEDORES_ANULAR,
    PERMISOS.COTIZACIONES_VER,
    PERMISOS.OPERACIONES_VER,
    PERMISOS.GUIAS_VER,
    PERMISOS.ENTIDADES_VER,
    PERMISOS.BI_VER,
    PERMISOS.RESUMEN_FINANCIERO_VER,
    PERMISOS.USUARIOS_GESTIONAR,
  ];

  for (const permiso of permitidos) {
    assert.equal(tienePermiso("FINANZAS", permiso), true, permiso);
  }
  for (const permiso of bloqueados) {
    assert.equal(tienePermiso("FINANZAS", permiso), false, permiso);
  }
});
