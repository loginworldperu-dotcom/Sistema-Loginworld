const test = require("node:test");
const assert = require("node:assert/strict");
const { PassThrough } = require("node:stream");

const {
  calcularDetraccion,
  calcularTotales,
  montoEnLetras,
} = require("../src/services/facturacionService");
const { generarFacturaPdf } = require("../src/services/facturaPdfService");

function facturaEjemplo() {
  const totales = calcularTotales(980, 18);
  return {
    numero: "SIM-E001-000001",
    emisor: {
      ruc: "20613059548",
      razon_social: "LOGISTC WORLD INTERNATIONAL S.A.C.",
      direccion_fiscal: "URB. VILLA GENOVA MZA. C LOTE. 18 - SAN MARTIN DE PORRES - LIMA",
      cuenta_detraccion: "00074278027",
    },
    cliente: {
      ruc: "20100312736",
      razon_social: "MERCANTIL S.A.",
      direccion_fiscal: "JR. SANTORIN 243 - SANTIAGO DE SURCO - LIMA",
    },
    comprobante: {
      fecha_emision: new Date("2026-08-28T12:00:00.000Z"),
      forma_pago: "CONTADO",
      dias_credito: 0,
      observacion: "Documento de prueba automatizada.",
    },
    servicio: {
      cantidad: 1,
      unidad_medida: "UNIDAD",
      descripcion:
        "TRASLADO DE CARGA IMO // RUTA: CALLAO - OQUENDO // CONTENEDOR: MRSU7451168 // ORDEN: LWD017777",
      valor_unitario: 980,
    },
    referencias: {
      numero_orden_servicio: "LWD017777",
      guia_remision_remitente: "EG07-4517",
      guia_remision_transportista: "EG03-188",
      contenedor_numero: "MRSU7451168",
    },
    totales,
    detraccion: {
      ...calcularDetraccion({
        total: totales.total,
        valorReferencial: 1175,
        porcentaje: 4,
        aplica: true,
      }),
    },
  };
}

test("calcula subtotal, IGV y total con dos decimales", () => {
  assert.deepEqual(calcularTotales(980, 18), {
    subtotal: 980,
    igv_porcentaje: 18,
    igv: 176.4,
    total: 1156.4,
    monto_letras: "MIL CIENTO CINCUENTA Y SEIS Y 40/100 SOLES",
  });
});

test("calcula la detraccion sobre el mayor importe y redondea a unidad", () => {
  const detraccion = calcularDetraccion({
    total: 1156.4,
    valorReferencial: 1175,
    porcentaje: 4,
    aplica: true,
  });

  assert.equal(detraccion.base_calculo, 1175);
  assert.equal(detraccion.monto, 47);
  assert.equal(detraccion.codigo_bien_servicio, "027");
});

test("convierte el total a letras", () => {
  assert.equal(
    montoEnLetras(5310),
    "CINCO MIL TRESCIENTOS DIEZ Y 00/100 SOLES"
  );
});

test("genera un PDF valido de una sola factura simulada", async () => {
  const salida = new PassThrough();
  const fragmentos = [];
  salida.on("data", (fragmento) => fragmentos.push(fragmento));

  const terminado = new Promise((resolve, reject) => {
    salida.on("finish", resolve);
    salida.on("error", reject);
  });

  generarFacturaPdf(facturaEjemplo(), salida);
  await terminado;

  const pdf = Buffer.concat(fragmentos);
  assert.equal(pdf.subarray(0, 5).toString(), "%PDF-");
  assert.ok(pdf.length > 5000);
});
