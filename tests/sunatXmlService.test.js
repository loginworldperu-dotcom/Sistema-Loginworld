const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const forge = require("node-forge");

const {
  firmarXml,
  generarFacturaXml,
  generarGreTransportistaXml,
} = require("../src/services/sunatXmlService");
const {
  comprimirXml,
  consultarGre,
  enviarFactura,
  enviarGre,
  leerCdr,
} = require("../src/services/sunatSubmissionService");

const config = {
  modo: "beta",
  emisor: {
    ruc: "20613059548",
    razonSocial: "LOGISTC WORLD INTERNATIONAL S.A.C.",
    nombreComercial: "LOGINWORLD SAC",
    direccion: "AV. PRUEBA 123",
    ubigeo: "150135",
    codigoLocal: "0000",
    cuentaDetraccion: "00074278027",
  },
  sol: { usuario: "MODDATOS", clave: "moddatos" },
  factura: { endpoint: "https://sunat.test/factura", serie: "F001" },
  gre: {
    clientId: "cliente-prueba",
    clientSecret: "secreto-prueba",
    tokenEndpoint: "https://sunat.test/token/{client_id}",
    apiBase: "https://sunat.test/gre",
    serieTransportista: "V001",
  },
};

function facturaEjemplo() {
  return {
    numero: "F001-00000001",
    emisor: {
      ruc: config.emisor.ruc,
      razon_social: config.emisor.razonSocial,
      nombre_comercial: config.emisor.nombreComercial,
      direccion_fiscal: config.emisor.direccion,
      cuenta_detraccion: config.emisor.cuentaDetraccion,
    },
    cliente: {
      ruc: "20100047218",
      razon_social: "CLIENTE DE PRUEBA S.A.",
      direccion_fiscal: "LIMA",
    },
    comprobante: {
      fecha_emision: new Date("2026-09-22T15:30:00.000Z"),
      fecha_vencimiento: new Date("2026-10-22T15:30:00.000Z"),
      moneda: "PEN",
      forma_pago: "CREDITO",
    },
    servicio: {
      cantidad: 1,
      unidad_medida: "UNIDAD",
      descripcion: "SERVICIO DE TRANSPORTE DE CARGA",
      valor_unitario: 1000,
    },
    referencias: {
      guia_remision_remitente: "T001-1",
      guia_remision_transportista: "V001-1",
      registro_mtc: "MTC123",
      punto_partida_ubigeo: "070101",
      punto_partida_direccion: "AV. PRUEBA 100, CALLAO",
      punto_llegada_ubigeo: "150135",
      punto_llegada_direccion: "AV. PRUEBA 200, LIMA",
    },
    totales: {
      subtotal: 1000,
      igv_porcentaje: 18,
      igv: 180,
      total: 1180,
      monto_letras: "MIL CIENTO OCHENTA Y 00/100 SOLES",
    },
    detraccion: {
      aplica: true,
      codigo_bien_servicio: "027",
      medio_pago: "001",
      porcentaje: 4,
      monto: 47,
      valor_referencial: 1000,
      valor_referencial_servicio: 1000,
      valor_referencial_carga_efectiva: 1000,
      valor_referencial_carga_util_nominal: 700,
      detalle_viaje: "CALLAO A SAN MARTIN DE PORRES",
    },
  };
}

function guiaEjemplo() {
  return {
    transportista: {
      numero: "V001-00000001",
      fecha_emision: new Date("2026-09-22T15:30:00.000Z"),
      fecha_inicio_traslado: new Date("2026-09-23T13:00:00.000Z"),
      punto_partida: "CALLAO",
      punto_partida_ubigeo: "070101",
      punto_partida_codigo_local: "0000",
      punto_llegada: "SAN MARTIN DE PORRES",
      punto_llegada_ubigeo: "150135",
      punto_llegada_codigo_local: "0000",
      emisor: { ruc: config.emisor.ruc, razon_social: config.emisor.razonSocial },
      remitente: { ruc: "20100047218", razon_social: "REMITENTE S.A." },
      destinatario: { ruc: "20100047218", razon_social: "DESTINATARIO S.A." },
      guia_remitente_numero: "T001-1",
      carga: { descripcion: "CARGA GENERAL", cantidad: 1, unidad_medida: "UNIDAD", peso_bruto: 1200 },
      vehiculo: { placa_principal: "ABC123", registro_mtc: "MTC123" },
      conductor: { nombre: "JUAN PEREZ", nombres: "JUAN", apellidos: "PEREZ", documento: "12345678", licencia: "Q12345678" },
      traslado: { pagador_flete: "REMITENTE" },
    },
  };
}

function crearCdr(codigo = "0", nota = "", referencia = "F001-00000001") {
  const xml = `<?xml version="1.0"?><ApplicationResponse xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"><cac:DocumentResponse><cac:Response><cbc:ReferenceID>${referencia}</cbc:ReferenceID><cbc:ResponseCode>${codigo}</cbc:ResponseCode><cbc:Description>Documento aceptado</cbc:Description>${nota ? `<cbc:Note>${nota}</cbc:Note>` : ""}</cac:Response></cac:DocumentResponse></ApplicationResponse>`;
  return comprimirXml("R-respuesta.xml", xml);
}

function firmarConCertificadoTemporal(xml) {
  const pares = forge.pki.rsa.generateKeyPair(1024);
  const certificado = forge.pki.createCertificate();
  certificado.publicKey = pares.publicKey;
  certificado.serialNumber = "01";
  certificado.validity.notBefore = new Date("2026-01-01T00:00:00Z");
  certificado.validity.notAfter = new Date("2027-01-01T00:00:00Z");
  const atributos = [{ name: "commonName", value: "20613059548 PRUEBA" }];
  certificado.setSubject(atributos);
  certificado.setIssuer(atributos);
  certificado.sign(pares.privateKey, forge.md.sha256.create());
  const p12 = forge.pkcs12.toPkcs12Asn1(pares.privateKey, [certificado], "clave", { algorithm: "3des" });
  const ruta = path.join(os.tmpdir(), `sunat-test-${process.pid}-${Date.now()}.pfx`);
  fs.writeFileSync(ruta, Buffer.from(forge.asn1.toDer(p12).getBytes(), "binary"));
  try {
    return firmarXml(xml, { ...config, certificado: { ruta, clave: "clave" } });
  } finally {
    fs.rmSync(ruta, { force: true });
  }
}

test("genera XML UBL 2.1 para factura y GRE Transportista", () => {
  const factura = generarFacturaXml(facturaEjemplo(), config);
  const guia = generarGreTransportistaXml(guiaEjemplo(), config);

  assert.match(factura, /<cbc:UBLVersionID>2\.1<\/cbc:UBLVersionID>/);
  assert.match(factura, /<cbc:InvoiceTypeCode[^>]*>01<\/cbc:InvoiceTypeCode>/);
  assert.match(factura, /<cbc:ID>F001-00000001<\/cbc:ID>/);
  assert.match(factura, /<cbc:ProfileID[^>]*>1004<\/cbc:ProfileID>/);
  assert.match(factura, /<cbc:ID>Detraccion<\/cbc:ID>/);
  assert.match(factura, /<cbc:PaymentMeansID>027<\/cbc:PaymentMeansID>/);
  assert.match(factura, /<cbc:ID>01<\/cbc:ID>[\s\S]*?<cbc:Amount currencyID="PEN">1000\.00<\/cbc:Amount>/);
  assert.match(factura, /<cbc:IssueTime>10:30:00<\/cbc:IssueTime>/);
  assert.doesNotMatch(factura, /<cbc:NameCode[^>]*>3006<\/cbc:NameCode>/);
  assert.match(guia, /<cbc:DespatchAdviceTypeCode[^>]*>31<\/cbc:DespatchAdviceTypeCode>/);
  assert.match(guia, /<cbc:ID[^>]*>070101<\/cbc:ID>/);
  assert.match(guia, /<cbc:LicensePlateID>ABC123<\/cbc:LicensePlateID>/);
  assert.match(guia, /<cbc:IssueTime>10:30:00<\/cbc:IssueTime>/);
  const guiaConTercero = guiaEjemplo();
  guiaConTercero.transportista.traslado.pagador_flete = "TERCERO";
  guiaConTercero.transportista.pagador = { ruc: "20100047218", razon_social: "TERCERO S.A." };
  const xmlPagadorTercero = generarGreTransportistaXml(guiaConTercero, config);
  assert.ok(xmlPagadorTercero.indexOf("</cac:DeliveryCustomerParty>") < xmlPagadorTercero.indexOf("<cac:OriginatorCustomerParty>"));
});

test("ubica los datos de transporte de la detracción dentro del ítem de factura", () => {
  const factura = facturaEjemplo();
  const xml = generarFacturaXml(factura, config);
  const posicionEntrega = xml.indexOf("<cac:Delivery>");
  const posicionPago = xml.indexOf("<cac:PaymentMeans>");
  const posicionLinea = xml.indexOf("<cac:InvoiceLine>");
  const posicionImpuestoLinea = xml.indexOf("<cac:TaxTotal>", posicionLinea);
  const posicionItem = xml.indexOf("<cac:Item>", posicionLinea);

  assert.ok(posicionPago >= 0);
  assert.ok(posicionLinea > posicionPago);
  assert.ok(posicionEntrega > posicionLinea);
  assert.ok(posicionImpuestoLinea > posicionEntrega);
  assert.ok(posicionItem > posicionImpuestoLinea);
  assert.match(xml, /InvoiceTypeCode listID="1004"[^>]+listName="Tipo de Documento"[^>]+catalogo01/);
  assert.match(xml, /DocumentTypeCode listAgencyName="PE:SUNAT" listName="Tipo de Documento"/);
  assert.match(xml, /PriceTypeCode listName="Tipo de Precio"/);
  const bloqueEntrega = xml.slice(posicionEntrega, xml.indexOf("</cac:Delivery>") + "</cac:Delivery>".length);
  assert.ok(bloqueEntrega.indexOf("<cac:DeliveryLocation>") < bloqueEntrega.indexOf("<cac:Despatch>"));
  assert.ok(bloqueEntrega.indexOf("<cac:Despatch>") < bloqueEntrega.indexOf("<cac:DeliveryTerms>"));
  assert.equal(
    xml.slice(posicionLinea, xml.indexOf("</cac:InvoiceLine>")).includes("<cac:Delivery>"),
    true
  );
});

test("rechaza ubigeos de seis dígitos que no existen en el catálogo", () => {
  const guia = guiaEjemplo();
  guia.transportista.punto_llegada_ubigeo = "999999";
  assert.throws(
    () => generarGreTransportistaXml(guia, config),
    /ubigeo de llegada/
  );

  const factura = facturaEjemplo();
  factura.referencias.punto_partida_ubigeo = "999999";
  assert.throws(
    () => generarFacturaXml(factura, config),
    /ubigeo válido del punto de origen/
  );
});

test("rechaza detracción con tasa o monto que no corresponde a la base legal", () => {
  const factura = facturaEjemplo();
  factura.detraccion.porcentaje = 5;
  assert.throws(() => generarFacturaXml(factura, config), /tasa de detracción de 4%/);

  const montoIncorrecto = facturaEjemplo();
  montoIncorrecto.detraccion.monto = 40;
  assert.throws(() => generarFacturaXml(montoIncorrecto, config), /monto de detracción igual al 4%/);
});

test("firma el XML dentro de UBLExtensions con certificado X509", () => {
  const pares = forge.pki.rsa.generateKeyPair(1024);
  const certificado = forge.pki.createCertificate();
  certificado.publicKey = pares.publicKey;
  certificado.serialNumber = "01";
  certificado.validity.notBefore = new Date("2026-01-01T00:00:00Z");
  certificado.validity.notAfter = new Date("2027-01-01T00:00:00Z");
  const atributos = [{ name: "commonName", value: "20613059548 PRUEBA" }];
  certificado.setSubject(atributos);
  certificado.setIssuer(atributos);
  certificado.sign(pares.privateKey, forge.md.sha256.create());
  const p12 = forge.pkcs12.toPkcs12Asn1(pares.privateKey, [certificado], "clave", { algorithm: "3des" });
  const ruta = path.join(os.tmpdir(), `sunat-test-${process.pid}.pfx`);
  fs.writeFileSync(ruta, Buffer.from(forge.asn1.toDer(p12).getBytes(), "binary"));

  try {
    const firmado = firmarXml(
      generarFacturaXml(facturaEjemplo(), config),
      { ...config, certificado: { ruta, clave: "clave" } }
    );
    assert.match(firmado, /<Signature[^>]*Id="signatureKG"/);
    assert.match(firmado, /<X509Certificate>/);
    assert.match(firmado, /<Reference URI=""/);
    assert.doesNotMatch(firmado, /<Invoice[^>]*\sId="_\d+"/);
  } finally {
    fs.rmSync(ruta, { force: true });
  }
});

test("interpreta CDR aceptada y aceptada con observación", () => {
  assert.equal(leerCdr(crearCdr()).estado, "ACEPTADA");
  const observada = leerCdr(crearCdr("0", "Revise el dato informado"));
  assert.equal(observada.estado, "OBSERVADA");
  assert.deepEqual(observada.observaciones, ["Revise el dato informado"]);
});

test("envía factura SOAP y conserva XML, hash y CDR", async () => {
  const cdr = crearCdr();
  const resultado = await enviarFactura({
    xml: firmarConCertificadoTemporal(generarFacturaXml(facturaEjemplo(), config)),
    numero: "F001-00000001",
    config,
    fetchImpl: async (_url, opciones) => {
      assert.match(opciones.body, /<ser:sendBill>/);
      assert.match(opciones.body, /20613059548MODDATOS/);
      return {
        ok: true,
        status: 200,
        text: async () => `<soap:Envelope><soap:Body><sendBillResponse><applicationResponse>${cdr.toString("base64")}</applicationResponse></sendBillResponse></soap:Body></soap:Envelope>`,
      };
    },
  });
  assert.equal(resultado.estado, "ACEPTADA");
  assert.equal(resultado.hashXml.length, 64);
  assert.ok(resultado.xmlBase64.length > 100);
  assert.ok(resultado.cdrZipBase64.length > 100);
});

test("envía GRE, obtiene ticket y luego procesa su CDR", async () => {
  const cdr = crearCdr("0", "", "V001-00000001");
  const configProduccion = { ...config, modo: "produccion", sol: { usuario: "USUARIO", clave: "clave" } };
  const llamadas = [];
  const fetchImpl = async (url, opciones = {}) => {
    llamadas.push(String(url));
    if (String(url).includes("/token/")) {
      return { ok: true, status: 200, text: async () => JSON.stringify({ access_token: "token", expires_in: 3600 }) };
    }
    if (opciones.method === "POST") {
      const cuerpo = JSON.parse(opciones.body);
      assert.match(String(url), /\/20613059548-31-V001-00000001$/);
      assert.doesNotMatch(String(url), /\.zip$/);
      assert.match(cuerpo.archivo.nomArchivo, /-31-V001-00000001\.zip$/);
      return { ok: true, status: 202, text: async () => JSON.stringify({ numTicket: "12345" }) };
    }
    return { ok: true, status: 200, text: async () => JSON.stringify({ codRespuesta: "0", arcCdr: cdr.toString("base64") }) };
  };

  const envio = await enviarGre({
    xml: firmarConCertificadoTemporal(generarGreTransportistaXml(guiaEjemplo(), config)),
    numero: "V001-00000001",
    config: configProduccion,
    fetchImpl,
  });
  assert.equal(envio.ticket, "12345");
  const estado = await consultarGre({ ticket: envio.ticket, numero: "V001-00000001", config: configProduccion, fetchImpl });
  assert.equal(estado.estado, "ACEPTADA");
  assert.equal(llamadas.filter((url) => url.includes("/token/")).length, 1);
});

test("bloquea la GRE REST en modo beta antes de llamar a SUNAT", async () => {
  let llamadas = 0;
  await assert.rejects(
    enviarGre({
      xml: "<DespatchAdvice />",
      numero: "V001-00000001",
      config,
      fetchImpl: async () => { llamadas += 1; throw new Error("No debe invocarse la red"); },
    }),
    { codigo: "SUNAT_GRE_SIN_BETA", status: 409 }
  );
  assert.equal(llamadas, 0);
});

test("bloquea una factura sin firma antes de llamar a SUNAT", async () => {
  let llamadas = 0;
  await assert.rejects(
    enviarFactura({
      xml: "<Invoice />",
      numero: "F001-00000001",
      config,
      fetchImpl: async () => { llamadas += 1; throw new Error("No debe invocarse la red"); },
    }),
    { codigo: "SUNAT_XML_NO_FIRMADO", status: 400 }
  );
  assert.equal(llamadas, 0);
});
