const test = require("node:test");
const assert = require("node:assert/strict");

const {
  construirFacturaManual,
  construirGuiaManual,
} = require("../src/services/documentoManualService");
const {
  mapearFacturaNubefact,
  mapearGreTransportistaNubefact,
} = require("../src/services/nubefactMapperService");

const EMISOR = {
  ruc: "20613059548",
  razon_social: "LOGISTC WORLD INTERNATIONAL S.A.C.",
  direccion: "URB. VILLA GENOVA MZA. C LOTE. 18 - SAN MARTIN DE PORRES - LIMA",
};

function entradaFactura(extra = {}) {
  return {
    cliente: {
      ruc: "20100312736",
      razon_social: "Mercantil S.A.",
      direccion_fiscal: "Jr. Santorin 243 - Surco",
    },
    fecha_emision: "2026-11-30",
    forma_pago: "CREDITO",
    dias_credito: 30,
    servicio: {
      cantidad: 2,
      unidad_medida: "SERVICIO",
      descripcion: "Traslado de contenedor  Callao - Ate",
      valor_unitario: 500,
    },
    referencias: {
      numero_orden_servicio: "lwd0001",
      guia_remision_remitente: "eg07-4517",
    },
    detraccion: { aplica: false },
    ...extra,
  };
}

test("factura manual calcula totales, crédito y normaliza textos", () => {
  const datos = construirFacturaManual(entradaFactura());
  assert.equal(datos.totales.subtotal, 1000);
  assert.equal(datos.totales.igv, 180);
  assert.equal(datos.totales.total, 1180);
  assert.equal(datos.comprobante.forma_pago, "CREDITO");
  assert.equal(datos.comprobante.dias_credito, 30);
  assert.equal(datos.comprobante.fecha_vencimiento.toISOString().slice(0, 10), "2026-12-30");
  assert.equal(datos.servicio.descripcion, "TRASLADO DE CONTENEDOR CALLAO - ATE");
  assert.equal(datos.referencias.guia_remision_remitente, "EG07-4517");
  assert.equal(datos.cliente.razon_social, "MERCANTIL S.A.");
  assert.equal(datos.detraccion.aplica, false);
});

test("factura manual rechaza datos incompletos con la lista de faltantes", () => {
  assert.throws(
    () => construirFacturaManual({ cliente: { ruc: "123" }, servicio: {} }),
    (error) => error.status === 400 &&
      error.faltantes.some((f) => f.includes("RUC del cliente")) &&
      error.faltantes.some((f) => f.includes("valor unitario"))
  );
});

test("factura manual con detracción exige ruta con ubigeos", () => {
  assert.throws(
    () => construirFacturaManual(entradaFactura({ detraccion: { aplica: true } })),
    (error) => error.faltantes.some((f) => f.includes("ubigeo de partida")) &&
      error.faltantes.some((f) => f.includes("carga útil nominal"))
  );

  const datos = construirFacturaManual(entradaFactura({
    referencias: {
      punto_partida_direccion: "Av. Néstor Gambetta 123",
      punto_partida_ubigeo: "070101",
      punto_llegada_direccion: "Av. Nicolás Ayllón 456",
      punto_llegada_ubigeo: "150103",
    },
    detraccion: {
      aplica: true,
      valor_referencial_carga_efectiva: 900,
      valor_referencial_carga_util_nominal: 1500,
    },
  }));
  assert.equal(datos.detraccion.aplica, true);
  assert.equal(datos.detraccion.valor_referencial_servicio, 1500);
  assert.equal(datos.detraccion.valor_referencial_carga_efectiva, 900);
  assert.equal(datos.detraccion.base_calculo, 1500);
  assert.equal(datos.detraccion.monto, 60);
});

test("la factura manual con detracción genera un XML SUNAT válido", () => {
  const { generarFacturaXml } = require("../src/services/sunatXmlService");
  const datos = construirFacturaManual(entradaFactura({
    referencias: {
      punto_partida_direccion: "Av. Néstor Gambetta 123",
      punto_partida_ubigeo: "070101",
      punto_llegada_direccion: "Av. Nicolás Ayllón 456",
      punto_llegada_ubigeo: "150103",
    },
    detraccion: {
      aplica: true,
      valor_referencial_carga_efectiva: 900,
      valor_referencial_carga_util_nominal: 1500,
    },
  }));
  const config = {
    modo: "beta",
    emisor: {
      ruc: EMISOR.ruc,
      razonSocial: EMISOR.razon_social,
      nombreComercial: "LOGIN WORLD",
      direccion: "URB. VILLA GENOVA MZA. C LOTE. 18",
      ubigeo: "150135",
      codigoLocal: "0000",
      departamento: "LIMA",
      provincia: "LIMA",
      distrito: "SAN MARTIN DE PORRES",
      cuentaDetraccion: "00074278027",
    },
  };
  const xml = generarFacturaXml({
    numero: "F001-0010",
    emisor: { ...EMISOR, direccion_fiscal: config.emisor.direccion, cuenta_detraccion: "00074278027" },
    ...datos,
  }, config);
  assert.match(xml, /<cbc:ID>F001-0010<\/cbc:ID>/);
  assert.match(xml, /Detraccion/);
});

test("la factura manual es aceptada por el mapeo de Nubefact", () => {
  const datos = construirFacturaManual(entradaFactura({
    servicio: { cantidad: 3, valor_unitario: 33.333, descripcion: "Servicio de estiba" },
  }));
  const payload = mapearFacturaNubefact({
    numero: "F001-0010",
    emisor: { ...EMISOR, direccion_fiscal: EMISOR.direccion },
    ...datos,
  });
  assert.equal(payload.serie, "F001");
  assert.equal(payload.cliente_numero_de_documento, "20100312736");
  assert.equal(payload.items.length, 1);
});

function entradaGuia(extra = {}) {
  return {
    fecha_emision: "2026-11-30T08:00",
    fecha_inicio_traslado: "2026-11-30",
    motivo_traslado: "IMPORTACION",
    remitente: { ruc: "20100312736", razon_social: "Mercantil S.A.", direccion: "Jr. Santorin 243" },
    destinatario: { ruc: "20100312736", razon_social: "Mercantil S.A.", direccion: "Av. Industrial 1" },
    punto_partida: "Terminal DP World Callao",
    punto_partida_ubigeo: "070101",
    punto_llegada: "Almacén Ate",
    punto_llegada_ubigeo: "150103",
    carga: { descripcion: "Contenedor 40HC", cantidad: 1, peso_bruto: 18500.4567, contenedor_numero: "mrsu7451168" },
    traslado: { pagador_flete: "remitente" },
    vehiculo: { placa_principal: "abc-123", registro_mtc: "15M-2201" },
    conductor: { nombres: "Juan", apellidos: "Pérez Soto", documento: "45678912", licencia: "q45678912" },
    ...extra,
  };
}

test("GRE manual normaliza placas, licencia, peso y conserva ruta", () => {
  const datos = construirGuiaManual(entradaGuia(), { emisor: EMISOR });
  const grt = datos.transportista;
  assert.equal(grt.vehiculo.placa_principal, "ABC123");
  assert.equal(grt.vehiculo.registro_mtc, "15M2201");
  assert.equal(grt.conductor.licencia, "Q45678912");
  assert.equal(grt.conductor.nombre, "JUAN PÉREZ SOTO");
  assert.equal(grt.carga.peso_bruto, 18500.457);
  assert.equal(grt.carga.contenedor_numero, "MRSU7451168");
  assert.equal(grt.traslado.pagador_flete, "REMITENTE");
  assert.equal(grt.emisor.ruc, EMISOR.ruc);
  assert.equal(datos.remitente.numero, "");
});

test("GRE manual acepta fechas de traslado opcionales y rechaza datos faltantes", () => {
  const sinFechas = construirGuiaManual(
    entradaGuia({ fecha_inicio_traslado: "", fecha_entrega_transportista: "" }),
    { emisor: EMISOR }
  );
  assert.equal(sinFechas.transportista.fecha_inicio_traslado, null);
  const payload = mapearGreTransportistaNubefact({
    origen: "MANUAL",
    remitente: sinFechas.remitente,
    transportista: { ...sinFechas.transportista, numero: "V001-0002" },
  });
  assert.equal(payload.fecha_de_inicio_de_traslado, payload.fecha_de_emision);
  assert.equal(payload.fecha_de_entrega_al_transportista, payload.fecha_de_emision);
  assert.doesNotThrow(() => construirGuiaManual(entradaGuia({ fecha_inicio_traslado: "2026-11-29" }), { emisor: EMISOR }));
  assert.throws(
    () => construirGuiaManual({}, { emisor: EMISOR }),
    (error) => error.status === 400 && error.faltantes.length > 8
  );
});

test("GRE manual exige tercero pagador cuando corresponde", () => {
  assert.throws(
    () => construirGuiaManual(entradaGuia({ traslado: { pagador_flete: "TERCERO" } }), { emisor: EMISOR }),
    (error) => error.faltantes.some((f) => f.includes("tercero pagador"))
  );
});

test("la GRE manual es aceptada por el mapeo de Nubefact", () => {
  const datos = construirGuiaManual(entradaGuia({ guia_remitente_numero: "EG07-4517" }), { emisor: EMISOR });
  const payload = mapearGreTransportistaNubefact({
    origen: "MANUAL",
    remitente: datos.remitente,
    transportista: { ...datos.transportista, numero: "V001-0001" },
  });
  assert.equal(payload.serie, "V001");
  assert.equal(payload.transportista_placa_numero, "ABC123");
  assert.equal(payload.sunat_envio_indicador, "01");
  assert.ok(payload.documento_relacionado);
});

test("los modelos admiten documentos manuales sin operación y la exigen en los de servicio", () => {
  const mongoose = require("mongoose");
  const Factura = require("../src/models/facturaModel");
  const GuiaRemision = require("../src/models/guiaRemisionModel");
  const usuario = new mongoose.Types.ObjectId();

  const facturaManual = new Factura({
    numero: "F001-0001",
    origen: "MANUAL",
    responsable: usuario,
    comprobante: { fecha_emision: new Date() },
  });
  assert.equal(facturaManual.validateSync(), undefined);

  const facturaServicio = new Factura({
    numero: "F001-0002",
    responsable: usuario,
    comprobante: { fecha_emision: new Date() },
  });
  const errores = facturaServicio.validateSync()?.errors || {};
  assert.ok(errores.preliquidacion && errores.operacion && errores.cotizacion);

  const guiaManual = new GuiaRemision({
    origen: "MANUAL",
    remitente: { registrado_por: usuario },
  });
  assert.equal(guiaManual.validateSync(), undefined);
  assert.ok(new GuiaRemision({ remitente: { registrado_por: usuario } }).validateSync()?.errors?.operacion);

  const indices = Factura.schema.indexes().map(([campos, opciones]) => ({ campos, opciones }));
  const indicePreliquidacion = indices.find(({ campos }) => campos.preliquidacion === 1);
  assert.equal(indicePreliquidacion.opciones.unique, true);
  assert.ok(indicePreliquidacion.opciones.partialFilterExpression);
});

test("la API emite y consulta facturas y GRE históricas en Nubefact sin duplicar el correlativo", {
  skip: !process.env.LOGINWORLD_TEST_MONGO_URI,
}, async (t) => {
  const uri = process.env.LOGINWORLD_TEST_MONGO_URI;
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:\d+\/loginworld_test_historial(?:\?|$)/);
  const { once } = require("node:events");
  const mongoose = require("mongoose");
  const Factura = require("../src/models/facturaModel");
  const GuiaRemision = require("../src/models/guiaRemisionModel");
  const Correlativo = require("../src/models/correlativoModel");
  const User = require("../src/models/userModel");
  const { filtroFacturaFiscalProduccion } = require("../src/services/facturaFiscalService");
  const { emitirToken } = require("../src/services/authService");

  const rutaNubefact = "https://api.nubefact.com/api/v1/cuenta-ficticia";
  Object.assign(process.env, {
    MONGO_URI: uri,
    AUTH_TOKEN_SECRET: "secreto-aislado-para-pruebas-de-integracion-nubefact",
    NUBEFACT_MODO: "demo",
    NUBEFACT_API_URL: rutaNubefact,
    NUBEFACT_API_TOKEN: "token-aislado-para-pruebas-de-integracion-nubefact",
    EMISION_FISCAL_PROVEEDOR: "sunat",
    NUBEFACT_FACTURA_SERIE: "F123",
    NUBEFACT_GRE_TRANSPORTISTA_SERIE: "V123",
    NUBEFACT_FACTURA_CORRELATIVO_INICIAL: "50",
    NUBEFACT_GRE_TRANSPORTISTA_CORRELATIVO_INICIAL: "60",
  });

  await mongoose.connect(uri);
  t.after(() => mongoose.disconnect());
  await Promise.all([Factura, GuiaRemision, Correlativo, User].map((modelo) => modelo.init()));
  const usuario = await User.create({ email: "nubefact-admin@test.invalid", pass: "Temporal-local", rol: "ADMIN", nombre: "Admin Nubefact" });
  const factura = await Factura.create({
    ...construirFacturaManual(entradaFactura()),
    origen: "MANUAL", responsable: usuario._id, numero: "F999-0060", estado: "SIMULADA",
    sunat: { modo: "produccion" },
  });
  const datosGuia = construirGuiaManual(entradaGuia(), { emisor: EMISOR });
  const guia = await GuiaRemision.create({
    origen: "MANUAL",
    remitente: { ...datosGuia.remitente, registrado_por: usuario._id },
    transportista: { ...datosGuia.transportista, numero: "V999-0060", estado: "SIMULADA", emitido_por: usuario._id },
  });

  const fetchLocal = global.fetch;
  const urlPdf = "https://archivos.test/documento.pdf";
  const llamadas = [];
  let respuestaPendiente = false;
  t.mock.method(global, "fetch", async (url, opciones) => {
    assert.equal(url, rutaNubefact);
    const cuerpo = JSON.parse(opciones.body);
    llamadas.push(cuerpo);
    if (cuerpo.operacion.startsWith("generar_")) {
      return Response.json({ aceptada_por_sunat: false, enlace_del_pdf: urlPdf });
    }
    if (respuestaPendiente) return Response.json({ aceptada_por_sunat: false });
    return Response.json({
      aceptada_por_sunat: true, sunat_responsecode: "0",
      xml_zip_base64: Buffer.from("zip xml de prueba").toString("base64"),
      cdr_zip_base64: Buffer.from("zip cdr de prueba").toString("base64"),
    });
  });
  const servidor = require("../src/app").listen(0, "127.0.0.1");
  await once(servidor, "listening");
  t.after(() => {
    servidor.closeAllConnections();
    return new Promise((resolve) => servidor.close(resolve));
  });
  const base = `http://127.0.0.1:${servidor.address().port}/api`;
  const pedir = (ruta, method = "GET") => fetchLocal(base + ruta, {
    method, redirect: "manual", headers: { Authorization: `Bearer ${emitirToken(usuario)}` },
  });

  assert.equal((await (await pedir("/nubefact/configuracion")).json()).lista, true);
  for (const [ruta, tipo, serie, numero] of [
    [`/facturas/${factura._id}/nubefact`, "factura", "F123", 51],
    [`/guias-remision/${guia._id}/nubefact`, "guia-transportista", "V123", 61],
  ]) {
    const envios = await Promise.all([pedir(`${ruta}/enviar`, "POST"), pedir(`${ruta}/enviar`, "POST")]);
    const resultados = await Promise.all(envios.map(async (r) => ({ status: r.status, datos: await r.json() })));
    assert.deepEqual(resultados.map((r) => r.status).sort(), [202, 409], JSON.stringify(resultados));
    assert.deepEqual(llamadas.filter((c) => c.operacion.startsWith("generar_") && c.serie === serie).map((c) => c.numero), [numero]);
    const contador = await Correlativo.findById(`${tipo}-nubefact-demo-${serie.toLowerCase()}`);
    assert.equal(contador.valor, numero);

    const consultar = async () => (await (await pedir(`${ruta}/estado`)).json()).estado;
    assert.equal(await consultar(), "ACEPTADA");
    respuestaPendiente = true;
    assert.equal(await consultar(), "ACEPTADA");
    respuestaPendiente = false;

    const pdf = await pedir(`${ruta}/pdf`);
    assert.equal(pdf.status, 302);
    assert.equal(pdf.headers.get("location"), urlPdf);
    for (const tipoArchivo of ["xml", "cdr"]) {
      const archivo = await pedir(`${ruta}/${tipoArchivo}`);
      assert.equal(archivo.status, 200);
      assert.match(archivo.headers.get("content-disposition"), new RegExp(serie));
      assert.equal(await archivo.text(), `zip ${tipoArchivo} de prueba`);
    }
  }
  assert.equal(await Factura.countDocuments(filtroFacturaFiscalProduccion({ _id: factura._id })), 0);
});

test("registra una GRE por traslado y permite gestionar ambos orígenes en Nubefact producción", {
  skip: !process.env.LOGINWORLD_TEST_MONGO_URI,
}, async (t) => {
  const uri = process.env.LOGINWORLD_TEST_MONGO_URI;
  assert.match(uri, /^mongodb:\/\/127\.0\.0\.1:\d+\/loginworld_test_historial(?:\?|$)/);
  const { once } = require("node:events");
  const mongoose = require("mongoose");
  const Guia = require("../src/models/guiaRemisionModel");
  const Correlativo = require("../src/models/correlativoModel");
  const Cotizacion = require("../src/models/cotizacionModel");
  const Operacion = require("../src/models/operacionModel");
  const Entidad = require("../src/models/entidadModel");
  const User = require("../src/models/userModel");
  const { emitirToken } = require("../src/services/authService");
  const rutaProveedor = "https://api.nubefact.com/api/v1/guias-prueba-local";
  Object.assign(process.env, {
    MONGO_URI: uri,
    AUTH_TOKEN_SECRET: "secreto-local-para-pruebas-de-creacion-gre",
    EMISION_FISCAL_PROVEEDOR: "nubefact",
    NUBEFACT_MODO: "produccion",
    NUBEFACT_API_URL: rutaProveedor,
    NUBEFACT_API_TOKEN: "token-ficticio-para-pruebas-locales-de-guias",
    NUBEFACT_GRE_TRANSPORTISTA_SERIE: "V234",
    NUBEFACT_GRE_TRANSPORTISTA_CORRELATIVO_INICIAL: "100",
    FACTURA_EMISOR_RUC: EMISOR.ruc,
  });
  await mongoose.connect(uri, { dbName: "loginworld_test_guias_duplicidad" });
  t.after(() => mongoose.disconnect());
  await Promise.all([Guia, Correlativo, Cotizacion, Operacion, Entidad, User].map((modelo) => modelo.init()));
  const usuario = await User.create({
    email: "guias-admin@test.invalid", pass: "Temporal-local", rol: "ADMIN", nombre: "Admin Guías",
  });
  const datos = entradaGuia({ guia_remitente_numero: "T001-0011" });
  const cliente = await Entidad.create({
    documento: datos.remitente.ruc,
    razon_social: datos.remitente.razon_social,
    direccion_fiscal: datos.remitente.direccion,
    tipo: ["CLIENTE", "PROVEEDOR"],
  });
  const cotizacion = await Cotizacion.create({
    numero_cotizacion: "COT-GUIAS-TEST", numero_orden_servicio: "LWD1234",
    vendedor: usuario._id, cliente: cliente._id, estado: "ACEPTADA", servicio: { tipo_carga: "CARGA_SUELTA" },
  });
  const operacion = await Operacion.create({
    cotizacion: cotizacion._id,
    proveedor: cliente._id,
    responsable: usuario._id,
    unidad: { placa: datos.vehiculo.placa_principal, mtc_registro: datos.vehiculo.registro_mtc },
    conductor: { ...datos.conductor, nombre: "Juan Pérez Soto" },
  });
  const fetchLocal = global.fetch;
  const llamada = [];
  const enlacePdf = "https://archivos.test/guia.pdf";
  t.mock.method(global, "fetch", async (url, opciones) => {
    assert.equal(url, rutaProveedor);
    const payload = JSON.parse(opciones.body);
    llamada.push(payload);
    assert.equal(payload.serie, "V234");
    if (payload.operacion === "generar_guia") {
      if (payload.numero === 102) return Response.json({ sunat_soap_error: "Sin conexión" });
      return Response.json({ aceptada_por_sunat: false, enlace_del_pdf: enlacePdf });
    }
    assert.equal(payload.operacion, "consultar_guia");
    if (payload.numero === 102) {
      return Response.json({
        aceptada_por_sunat: false,
        sunat_soap_error: '[{"numError"=>"3433", "desError"=>"La GRE remitente no existe"}]',
      });
    }
    return Response.json({
      aceptada_por_sunat: true,
      sunat_responsecode: "0",
      xml_zip_base64: Buffer.from("xml de prueba").toString("base64"),
      cdr_zip_base64: Buffer.from("cdr de prueba").toString("base64"),
    });
  });
  const servidor = require("../src/app").listen(0, "127.0.0.1");
  await once(servidor, "listening");
  t.after(() => {
    servidor.closeAllConnections();
    return new Promise((resolve) => servidor.close(resolve));
  });
  const base = `http://127.0.0.1:${servidor.address().port}/api`;
  const pedir = (ruta, method = "GET", datos) => fetchLocal(base + ruta, {
    method,
    redirect: "manual",
    headers: { Authorization: `Bearer ${emitirToken(usuario)}`, "Content-Type": "application/json" },
    body: datos && JSON.stringify(datos),
  });
  const pedirGuia = async (ruta, method, entrada) => {
    const respuesta = await pedir(`/guias-remision${ruta}`, method, entrada);
    return { ...await respuesta.json(), codigoHttp: respuesta.status };
  };

  const manuales = await Promise.all([
    pedirGuia("/manual", "POST", datos),
    pedirGuia("/manual", "POST", datos),
  ]);
  assert.deepEqual(manuales.map(({ codigoHttp }) => codigoHttp).sort(), [200, 201], JSON.stringify(manuales));
  const manual = manuales[0].guia;
  assert.equal(manual._id, manuales[1].guia._id);
  assert.equal(manual.transportista.numero, "V234-0101");
  const reintento = await pedirGuia("/manual", "POST", { ...datos, observaciones: "Texto diferente" });
  assert.equal(reintento.codigoHttp, 200);
  assert.equal(reintento.guia._id, manual._id);

  const registrarRemitente = (numero, emisor) => pedirGuia("/remitente", "POST", {
    ...datos, numero, remitente: emisor, operacion: operacion.id,
  });
  const desdeOperacion = () => pedirGuia("/transportista", "POST", {
    operacion: operacion.id, fecha_inicio_traslado: datos.fecha_inicio_traslado, pagador_flete: "REMITENTE",
  });
  const registroOriginal = await registrarRemitente("T001-11");
  assert.equal(registroOriginal.codigoHttp, 201);
  assert.equal(registroOriginal.guia.remitente.emisor.ruc, cliente.documento);
  const duplicada = await desdeOperacion();
  assert.equal(duplicada.codigoHttp, 409, duplicada.mensaje);
  assert.equal(duplicada.guia_registrada, manual._id);
  assert.equal((await registrarRemitente("T001-12")).codigoHttp, 200);
  const servicios = await Promise.all([desdeOperacion(), desdeOperacion()]);
  assert.deepEqual(servicios.map(({ codigoHttp }) => codigoHttp).sort(), [200, 201], JSON.stringify(servicios));
  const servicio = servicios[0].guia;
  assert.equal(servicio._id, servicios[1].guia._id);
  assert.equal(servicio.transportista.numero, "V234-0102");
  const desdeManual = await pedirGuia("/manual", "POST", { ...datos, guia_remitente_numero: "T001-12" });
  assert.equal(desdeManual.codigoHttp, 200);
  assert.equal(desdeManual.guia._id, servicio._id);
  assert.equal((await Operacion.findById(operacion.id)).documentos.gr_transportista_logistc_world, "V234-0102");
  assert.equal((await Correlativo.findById("guia-transportista-nubefact-produccion-v234")).valor, 102);

  const config = await (await pedir("/nubefact/configuracion")).json();
  assert.equal(config.lista, true);
  assert.equal(config.modo, "produccion");

  const servicioNubefact = `/${servicio._id}/nubefact`;
  const envioFallido = await pedirGuia(`${servicioNubefact}/enviar`, "POST");
  assert.equal(envioFallido.estado, "ERROR");
  assert.equal((await registrarRemitente("T001-13")).codigoHttp, 409);

  const rechazo = await pedirGuia(`${servicioNubefact}/estado`);
  assert.equal(rechazo.estado, "RECHAZADA");
  assert.equal(rechazo.codigo, "3433");
  assert.equal((await pedirGuia(`${servicioNubefact}/enviar`, "POST")).codigoHttp, 409);
  const agencia = {
    ruc: "20602554849",
    razon_social: "AUSTRAL LOGISTIC S.A.C.",
    direccion: "Jr. Agencia de Prueba 123, Callao",
  };
  assert.equal((await registrarRemitente("T001-13", { ...agencia, ruc: "20602554840" })).codigoHttp, 400);
  assert.equal((await registrarRemitente("T001-13", { ...agencia, razon_social: " " })).codigoHttp, 400);
  const correccion = await registrarRemitente("T001-13", agencia);
  assert.equal(correccion.codigoHttp, 200, correccion.mensaje);
  assert.equal(correccion.guia.remitente.numero, "T001-13");
  assert.deepEqual(correccion.guia.remitente.emisor, agencia);
  assert.equal(correccion.guia.transportista.remitente.ruc, cliente.documento);
  assert.equal(correccion.guia.transportista.guia_remitente_numero, "T001-12");
  assert.equal(correccion.guia.transportista.estado, "RECHAZADA");
  assert.equal((await Operacion.findById(operacion.id)).documentos.gr_remitente, "T001-13");
  const reemplazo = await desdeOperacion();
  assert.equal(reemplazo.codigoHttp, 201, reemplazo.mensaje);
  assert.equal(reemplazo.guia.transportista.numero, "V234-0103");
  assert.equal(reemplazo.guia.transportista.guia_remitente_numero, "T001-13");
  assert.deepEqual(reemplazo.guia.transportista.remitente, agencia);
  assert.equal(reemplazo.guia.transportista.estado, "BORRADOR");
  assert.equal(reemplazo.guia.transportista.historial[0].numero, "V234-0102");
  assert.equal(reemplazo.guia.transportista.historial[0].remitente.ruc, cliente.documento);
  assert.equal(reemplazo.guia.transportista.historial[0].guia_remitente_numero, "T001-12");
  assert.equal(reemplazo.guia.transportista.historial[0].nubefact.codigo, "3433");
  const agenciaActualizada = { ...agencia, direccion: "Jr. Agencia de Prueba 456, Callao" };
  const actualizacionBorrador = await registrarRemitente("T001-13", agenciaActualizada);
  assert.equal(actualizacionBorrador.codigoHttp, 200, actualizacionBorrador.mensaje);
  assert.deepEqual(actualizacionBorrador.guia.transportista.remitente, agenciaActualizada);
  const edicionAnterior = await registrarRemitente("T001-13");
  assert.equal(edicionAnterior.codigoHttp, 200, edicionAnterior.mensaje);
  assert.deepEqual(edicionAnterior.guia.remitente.emisor, agenciaActualizada);
  assert.equal((await Cotizacion.findById(cotizacion.id)).cliente.toString(), cliente.id);
  for (const guia of [manual, servicio]) {
    const ruta = `/${guia._id}/nubefact`;
    const envio = await pedirGuia(`${ruta}/enviar`, "POST");
    assert.equal(envio.codigoHttp, 202, envio.mensaje);
    assert.equal(envio.modo, "produccion");
    const consulta = await pedirGuia(`${ruta}/estado`);
    assert.equal(consulta.codigoHttp, 200, consulta.mensaje);
    assert.equal(consulta.estado, "ACEPTADA");
    assert.equal((await pedir(`/guias-remision${ruta}/pdf`)).headers.get("location"), enlacePdf);
    for (const tipo of ["xml", "cdr"]) {
      const archivo = await pedir(`/guias-remision${ruta}/${tipo}`);
      assert.equal(archivo.status, 200);
      assert.equal(await archivo.text(), `${tipo} de prueba`);
    }
  }
  assert.deepEqual(llamada.filter(({ operacion }) => operacion === "generar_guia").map(({ numero }) => numero), [102, 101, 103]);
  const envioCorregido = llamada.find(({ operacion, numero }) => operacion === "generar_guia" && numero === 103);
  assert.equal(envioCorregido.cliente_numero_de_documento, agencia.ruc);
  assert.equal(envioCorregido.cliente_denominacion, agencia.razon_social);
  assert.equal(envioCorregido.cliente_direccion, agenciaActualizada.direccion);
  assert.equal(envioCorregido.destinatario_documento_numero, datos.destinatario.ruc);
  assert.deepEqual(envioCorregido.documento_relacionado, [{ tipo: "09", serie: "T001", numero: 13 }]);
  assert.equal((await registrarRemitente("T001-14")).codigoHttp, 409);
  const repetidaDespuesDelEnvio = await pedirGuia("/manual", "POST", datos);
  assert.equal(repetidaDespuesDelEnvio.codigoHttp, 200);
  assert.equal(repetidaDespuesDelEnvio.guia._id, manual._id);

  const entradaHistorica = { ...datos, guia_remitente_numero: "T001-30" };
  const datosHistoricos = construirGuiaManual(entradaHistorica, { emisor: EMISOR });
  const historica = await Guia.create({
    ...datosHistoricos,
    origen: "MANUAL",
    remitente: { ...datosHistoricos.remitente, registrado_por: usuario._id },
    transportista: { ...datosHistoricos.transportista, numero: "V999-0010" },
  });
  const repetidaHistorica = await pedirGuia("/manual", "POST", entradaHistorica);
  assert.equal(repetidaHistorica.codigoHttp, 200);
  assert.equal(repetidaHistorica.guia._id, historica.id);
  assert.equal(await Guia.countDocuments({ "transportista.numero": { $ne: "" } }), 3);
  assert.equal((await Correlativo.findById("guia-transportista-nubefact-produccion-v234")).valor, 103);
});
