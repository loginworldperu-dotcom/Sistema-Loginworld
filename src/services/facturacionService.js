const redondearMoneda = (valor) =>
  Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100;

const redondearDetraccion = (valor) =>
  Math.round(Number(valor || 0));

const unidades = [
  "CERO",
  "UNO",
  "DOS",
  "TRES",
  "CUATRO",
  "CINCO",
  "SEIS",
  "SIETE",
  "OCHO",
  "NUEVE",
];

const especiales = {
  10: "DIEZ",
  11: "ONCE",
  12: "DOCE",
  13: "TRECE",
  14: "CATORCE",
  15: "QUINCE",
  16: "DIECISEIS",
  17: "DIECISIETE",
  18: "DIECIOCHO",
  19: "DIECINUEVE",
  20: "VEINTE",
  21: "VEINTIUNO",
  22: "VEINTIDOS",
  23: "VEINTITRES",
  24: "VEINTICUATRO",
  25: "VEINTICINCO",
  26: "VEINTISEIS",
  27: "VEINTISIETE",
  28: "VEINTIOCHO",
  29: "VEINTINUEVE",
};

const decenas = {
  3: "TREINTA",
  4: "CUARENTA",
  5: "CINCUENTA",
  6: "SESENTA",
  7: "SETENTA",
  8: "OCHENTA",
  9: "NOVENTA",
};

const centenas = {
  1: "CIENTO",
  2: "DOSCIENTOS",
  3: "TRESCIENTOS",
  4: "CUATROCIENTOS",
  5: "QUINIENTOS",
  6: "SEISCIENTOS",
  7: "SETECIENTOS",
  8: "OCHOCIENTOS",
  9: "NOVECIENTOS",
};

function numeroMenorMilEnLetras(numero) {
  const valor = Math.trunc(Number(numero || 0));
  if (valor === 0) return "";
  if (valor < 10) return unidades[valor];
  if (especiales[valor]) return especiales[valor];
  if (valor < 100) {
    const decena = Math.trunc(valor / 10);
    const unidad = valor % 10;
    return unidad
      ? `${decenas[decena]} Y ${unidades[unidad]}`
      : decenas[decena];
  }
  if (valor === 100) return "CIEN";

  const centena = Math.trunc(valor / 100);
  const resto = valor % 100;
  return resto
    ? `${centenas[centena]} ${numeroMenorMilEnLetras(resto)}`
    : centenas[centena];
}

function enteroEnLetras(numero) {
  const valor = Math.trunc(Math.abs(Number(numero || 0)));
  if (valor === 0) return "CERO";
  if (valor < 1000) return numeroMenorMilEnLetras(valor);
  if (valor < 1_000_000) {
    const miles = Math.trunc(valor / 1000);
    const resto = valor % 1000;
    const prefijo = miles === 1
      ? "MIL"
      : `${enteroEnLetras(miles)} MIL`;
    return resto ? `${prefijo} ${enteroEnLetras(resto)}` : prefijo;
  }
  if (valor < 1_000_000_000) {
    const millones = Math.trunc(valor / 1_000_000);
    const resto = valor % 1_000_000;
    const prefijo = millones === 1
      ? "UN MILLON"
      : `${enteroEnLetras(millones)} MILLONES`;
    return resto ? `${prefijo} ${enteroEnLetras(resto)}` : prefijo;
  }
  return String(valor);
}

function montoEnLetras(valor, moneda = "SOLES") {
  const monto = redondearMoneda(valor);
  const entero = Math.trunc(monto);
  const centimos = Math.round((monto - entero) * 100);
  const parteEntera = enteroEnLetras(entero)
    .replace(/\bUNO (?=MIL|MILLON|MILLONES)/g, "UN ")
    .replace(/\bUNO$/g, "UN");

  return `${parteEntera} Y ${String(centimos).padStart(2, "0")}/100 ${moneda}`;
}

function calcularTotales(subtotal, igvPorcentaje = 18) {
  const valorVenta = redondearMoneda(Math.max(0, Number(subtotal || 0)));
  const porcentaje = Math.max(0, Number(igvPorcentaje || 0));
  const igv = redondearMoneda(valorVenta * porcentaje / 100);
  const total = redondearMoneda(valorVenta + igv);

  return {
    subtotal: valorVenta,
    igv_porcentaje: porcentaje,
    igv,
    total,
    monto_letras: montoEnLetras(total),
  };
}

function calcularDetraccion({
  total,
  valorReferencial = 0,
  porcentaje = 4,
  aplica,
}) {
  const importeOperacion = redondearMoneda(Math.max(0, Number(total || 0)));
  const referencia = redondearMoneda(
    Math.max(0, Number(valorReferencial || 0))
  );
  // El código 027 corresponde al servicio de transporte de carga terrestre,
  // cuya tasa vigente de detracción es fija de 4%.
  const tasa = 4;
  const corresponde = typeof aplica === "boolean"
    ? aplica
    : Math.max(importeOperacion, referencia) > 400;
  const base = corresponde
    ? Math.max(importeOperacion, referencia)
    : 0;

  return {
    aplica: corresponde,
    codigo_bien_servicio: "027",
    descripcion_bien_servicio: "Servicio de transporte de carga",
    medio_pago: "001",
    descripcion_medio_pago: "Deposito en cuenta",
    porcentaje: tasa,
    importe_operacion: importeOperacion,
    valor_referencial: referencia,
    base_calculo: redondearMoneda(base),
    monto: corresponde
      ? redondearDetraccion(base * tasa / 100)
      : 0,
  };
}

function fechaVencimiento(fechaEmision, diasCredito) {
  const fecha = new Date(fechaEmision);
  fecha.setUTCHours(12, 0, 0, 0);
  fecha.setUTCDate(fecha.getUTCDate() + Math.max(0, Number(diasCredito || 0)));
  return fecha;
}

module.exports = {
  calcularDetraccion,
  calcularTotales,
  fechaVencimiento,
  montoEnLetras,
  redondearMoneda,
};
