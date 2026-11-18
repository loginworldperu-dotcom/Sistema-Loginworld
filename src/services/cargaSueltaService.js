const TIPOS_CARGA_SUELTA = new Set([
  "PALETA",
  "CAJA",
  "IBC",
  "BIGBAG",
  "RESMAS",
  "ROLLOS",
  "BOBINAS",
  "BOLSAS",
  "OTRO",
]);

const UNIDADES_DIMENSION = new Set(["CM", "M"]);
const UNIDADES_PESO = new Set(["KG", "TM"]);

function texto(valor = "") {
  return String(valor || "").trim().toUpperCase();
}

function numeroOpcional(valor) {
  if (valor === "" || valor === null || valor === undefined) return null;

  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

function redondear(valor, decimales = 6) {
  const factor = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
}

function normalizarItemCargaSuelta(item = {}, indice = 0) {
  const numeroFila = indice + 1;
  const tipo = texto(item.tipo);
  const tipoOtro = texto(item.tipo_otro);
  const cantidad = Number(item.cantidad);
  const pesoUnitario = numeroOpcional(item.peso_unitario);
  const unidadPeso = texto(item.unidad_peso);
  const unidadDimensiones = texto(item.unidad_dimensiones) || "CM";
  const largo = numeroOpcional(item.largo);
  const ancho = numeroOpcional(item.ancho);
  const alto = numeroOpcional(item.alto);

  if (!TIPOS_CARGA_SUELTA.has(tipo)) {
    throw new Error(`Seleccione un tipo válido en la fila ${numeroFila} de carga suelta.`);
  }

  if (tipo === "OTRO" && !tipoOtro) {
    throw new Error(`Especifique el tipo de carga en la fila ${numeroFila}.`);
  }

  if (!Number.isInteger(cantidad) || cantidad < 1) {
    throw new Error(`La cantidad de la fila ${numeroFila} debe ser un número entero mayor que cero.`);
  }

  if (pesoUnitario === null || pesoUnitario <= 0) {
    throw new Error(`Ingrese un peso por bulto válido en la fila ${numeroFila}.`);
  }

  if (!UNIDADES_PESO.has(unidadPeso)) {
    throw new Error(`Seleccione KG o TM como unidad de peso en la fila ${numeroFila}.`);
  }

  const dimensiones = [largo, ancho, alto];
  const tieneAlgunaDimension = dimensiones.some((valor) => valor !== null);
  const tieneDimensionesCompletas = dimensiones.every(
    (valor) => valor !== null && valor > 0
  );

  if (tieneAlgunaDimension && !tieneDimensionesCompletas) {
    throw new Error(
      `Complete largo, ancho y alto con valores mayores que cero en la fila ${numeroFila}, o deje las tres medidas vacías.`
    );
  }

  if (tieneDimensionesCompletas && !UNIDADES_DIMENSION.has(unidadDimensiones)) {
    throw new Error(`Seleccione CM o M como unidad de dimensiones en la fila ${numeroFila}.`);
  }

  const divisor = unidadDimensiones === "CM" ? 1_000_000 : 1;
  const volumenUnitarioSinRedondear = tieneDimensionesCompletas
    ? (largo * ancho * alto) / divisor
    : null;
  const volumenUnitario = volumenUnitarioSinRedondear === null
    ? null
    : redondear(volumenUnitarioSinRedondear);
  const volumenTotal = volumenUnitario === null
    ? null
    : redondear(volumenUnitarioSinRedondear * cantidad);
  const pesoTotalKg = redondear(
    pesoUnitario * cantidad * (unidadPeso === "TM" ? 1000 : 1),
    3
  );

  return {
    tipo,
    tipo_otro: tipo === "OTRO" ? tipoOtro : "",
    cantidad,
    peso_unitario: pesoUnitario,
    unidad_peso: unidadPeso,
    peso_total_kg: pesoTotalKg,
    unidad_dimensiones: unidadDimensiones,
    largo: tieneDimensionesCompletas ? largo : null,
    ancho: tieneDimensionesCompletas ? ancho : null,
    alto: tieneDimensionesCompletas ? alto : null,
    volumen_unitario_m3: volumenUnitario,
    volumen_total_m3: volumenTotal,
  };
}

function resumenMedidas(detalle) {
  return detalle
    .filter((item) => item.volumen_total_m3 !== null)
    .map(
      (item) =>
        `${item.cantidad} x ${item.largo} x ${item.ancho} x ${item.alto} ${item.unidad_dimensiones}`
    )
    .join("; ");
}

function normalizarServicioCargaSuelta(servicio = {}) {
  const normalizado = { ...servicio };

  if (texto(normalizado.tipo_carga) !== "CARGA_SUELTA") {
    return {
      ...normalizado,
      tipo_carga_suelta: "",
      tipo_carga_otro: "",
      cantidad: 1,
      peso: 0,
      unidad_medida: "",
      medidas: "",
      detalle_carga_suelta: [],
      volumen_total_m3: null,
      volumen_completo: false,
    };
  }

  // Las cotizaciones históricas pueden no tener todavía el nuevo detalle.
  // Solo normalizamos cuando el cliente envía explícitamente el arreglo.
  if (!Array.isArray(normalizado.detalle_carga_suelta)) {
    return normalizado;
  }

  if (!normalizado.detalle_carga_suelta.length) {
    throw new Error("Agregue al menos una fila de carga suelta.");
  }

  const detalle = normalizado.detalle_carga_suelta.map(normalizarItemCargaSuelta);
  const tipos = new Set(detalle.map((item) => item.tipo));
  const volumenesCalculados = detalle.filter(
    (item) => item.volumen_total_m3 !== null
  );
  const volumenTotal = volumenesCalculados.length
    ? redondear(
        volumenesCalculados.reduce(
          (total, item) => total + item.volumen_total_m3,
          0
        )
      )
    : null;
  const pesoTotalKg = redondear(
    detalle.reduce((total, item) => total + item.peso_total_kg, 0),
    3
  );
  const unSoloTipo = tipos.size === 1 ? detalle[0].tipo : "OTRO";

  return {
    ...normalizado,
    tipo_carga_suelta: unSoloTipo,
    tipo_carga_otro:
      unSoloTipo === "OTRO"
        ? tipos.size === 1
          ? detalle[0].tipo_otro
          : "CARGA MIXTA"
        : "",
    cantidad: detalle.reduce((total, item) => total + item.cantidad, 0),
    peso: pesoTotalKg,
    unidad_medida: "KG",
    medidas: resumenMedidas(detalle),
    detalle_carga_suelta: detalle,
    volumen_total_m3: volumenTotal,
    volumen_completo: volumenesCalculados.length === detalle.length,
  };
}

module.exports = {
  normalizarItemCargaSuelta,
  normalizarServicioCargaSuelta,
};
