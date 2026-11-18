const fs = require("node:fs");
const path = require("node:path");

const { generarFacturaPdf } = require("../src/services/facturaPdfService");
const {
  calcularDetraccion,
  calcularTotales,
} = require("../src/services/facturacionService");

const salidaDirectorio = path.join(__dirname, "../output/pdf");
const salidaArchivo = path.join(
  salidaDirectorio,
  "factura-simulada-loginworld-demo.pdf"
);

fs.mkdirSync(salidaDirectorio, { recursive: true });

const totales = calcularTotales(980, 18);
const factura = {
  numero: "SIM-E001-000001",
  emisor: {
    ruc: "20613059548",
    razon_social: "LOGISTC WORLD INTERNATIONAL S.A.C.",
    nombre_comercial: "LOGINWORLD SAC",
    direccion_fiscal:
      "URB. VILLA GENOVA MZA. C LOTE. 18 - SAN MARTIN DE PORRES - LIMA - LIMA",
    cuenta_detraccion: "00074278027",
  },
  cliente: {
    ruc: "20100312736",
    razon_social: "MERCANTIL S.A.",
    direccion_fiscal:
      "JR. SANTORIN 243 URB. EL VIVERO - SANTIAGO DE SURCO - LIMA",
  },
  comprobante: {
    fecha_emision: new Date("2026-08-28T12:00:00.000Z"),
    fecha_vencimiento: new Date("2026-08-28T12:00:00.000Z"),
    forma_pago: "CONTADO",
    dias_credito: 0,
    observacion: "Documento generado para validar el modulo de facturacion.",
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
    numero_cotizacion: "COT-20260828-DEMO01",
    tipo_servicio: "TRASLADO DE CARGA IMO",
    origen: "CALLAO",
    destino: "OQUENDO",
    contenedor_numero: "MRSU7451168",
    guia_remision_remitente: "EG07-4517",
    guia_remision_transportista: "EG03-188",
  },
  totales,
  detraccion: calcularDetraccion({
    total: totales.total,
    valorReferencial: 1175,
    porcentaje: 4,
    aplica: true,
  }),
};

const salida = fs.createWriteStream(salidaArchivo);
salida.on("finish", () => console.log(salidaArchivo));
salida.on("error", (error) => {
  console.error(error);
  process.exitCode = 1;
});

generarFacturaPdf(factura, salida);
