// Reparto del costo de un servicio entre los proveedores de sus contenedores
// o vehículos. El costo base de cada proveedor es la suma de los montos
// registrados en Operaciones (sin IGV) para sus filas.

const redondear = (valor) =>
  Math.round((Number(valor || 0) + Number.EPSILON) * 100) / 100;
const idDe = (valor) => String(valor?._id || valor || "");

// Devuelve las filas por proveedor o null si Operaciones no registró costos.
function costosDesdeOperacion(operacion = {}) {
  const filas = Array.isArray(operacion.asignaciones_unidades)
    ? operacion.asignaciones_unidades
    : [];
  if (!filas.some((fila) => Number(fila.costo || 0) > 0)) return null;

  const principal = idDe(operacion.proveedor);
  const mapa = new Map();
  for (const fila of filas) {
    const id = idDe(fila.proveedor) || principal;
    if (!id) continue;
    const actual = mapa.get(id) || {
      referencia: id,
      documento: fila.proveedor_ruc || "",
      razon_social: fila.proveedor_nombre || "",
      unidades: 0,
      costo_base: 0,
    };
    actual.unidades += 1;
    actual.costo_base = redondear(actual.costo_base + Number(fila.costo || 0));
    mapa.set(id, actual);
  }

  // El proveedor principal va primero para que sea el destino por defecto.
  return [...mapa.values()].sort(
    (a, b) => Number(b.referencia === principal) - Number(a.referencia === principal)
  );
}

function sumaCostosBase(costos = []) {
  return redondear(costos.reduce((total, fila) => total + Number(fila.costo_base || 0), 0));
}

// Proveedor al que se imputa un ajuste: el indicado si está en la lista; si no,
// el principal o, en su defecto, el primero.
function destinoAjuste(ajuste, costos, principalId) {
  const ids = costos.map((fila) => idDe(fila.referencia));
  const pedido = idDe(ajuste?.proveedor_referencia);
  if (pedido && ids.includes(pedido)) return pedido;
  if (principalId && ids.includes(idDe(principalId))) return idDe(principalId);
  return ids[0] || "";
}

function calcularCostosProveedores(costos = [], ajustes = [], principalId = "") {
  const filas = costos.map((fila) => ({
    referencia: fila.referencia,
    documento: fila.documento || "",
    razon_social: fila.razon_social || "",
    unidades: Number(fila.unidades || 0),
    costo_base: redondear(fila.costo_base),
    cargos: 0,
    descuentos: 0,
    costo_final: 0,
  }));
  const porId = new Map(filas.map((fila) => [idDe(fila.referencia), fila]));

  for (const ajuste of ajustes) {
    if (!ajuste?.aplica_proveedor) continue;
    const fila = porId.get(destinoAjuste(ajuste, filas, principalId));
    if (!fila) continue;
    const importe = redondear(Number(ajuste.importe ?? Number(ajuste.cantidad || 0) * Number(ajuste.precio_unitario || 0)));
    if (ajuste.naturaleza === "DESCUENTO") fila.descuentos = redondear(fila.descuentos + importe);
    else fila.cargos = redondear(fila.cargos + importe);
  }

  for (const fila of filas) {
    fila.costo_final = redondear(Math.max(0, fila.costo_base + fila.cargos - fila.descuentos));
  }
  return filas;
}

module.exports = {
  costosDesdeOperacion,
  sumaCostosBase,
  destinoAjuste,
  calcularCostosProveedores,
};
