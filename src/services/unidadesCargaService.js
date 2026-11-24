// Normaliza los contenedores (carga en contenedor) y las unidades de
// transporte/vehículos (carga suelta) que puede tener una cotización, y las
// asignaciones de proveedor por contenedor o vehículo de una operación.

const TAMANOS_CONTENEDOR = new Set(["20_FT", "40_FT"]);
const MODELOS_CONTENEDOR = new Set([
  "DRY_STANDARD",
  "HIGH_CUBE",
  "OPEN_TOP",
  "FLAT_RACK",
  "REFRIGERADO",
]);

const ETIQUETAS_TAMANO = { "20_FT": "20 FT", "40_FT": "40 FT" };
const ETIQUETAS_MODELO = {
  DRY_STANDARD: "Dry Standard",
  HIGH_CUBE: "High Cube",
  OPEN_TOP: "Open Top",
  FLAT_RACK: "Flat Rack",
  REFRIGERADO: "Refrigerado",
};

const MAX_UNIDADES = 200;

function texto(valor = "") {
  return String(valor ?? "").trim();
}

function mayuscula(valor = "") {
  return texto(valor).toUpperCase();
}

function cantidadEntera(valor, etiqueta) {
  const numero = Number(valor === "" || valor === undefined || valor === null ? 1 : valor);
  if (!Number.isInteger(numero) || numero < 1) {
    throw new Error(`${etiqueta}: la cantidad debe ser un número entero mayor que cero.`);
  }
  return numero;
}

function normalizarContenedores(lista = []) {
  if (!Array.isArray(lista) || !lista.length) {
    throw new Error("Agregue al menos un contenedor.");
  }

  return lista.map((item = {}, indice) => {
    const etiqueta = `Contenedor ${indice + 1}`;
    const tamano = mayuscula(item.tamano);
    const modelo = mayuscula(item.modelo);

    if (!TAMANOS_CONTENEDOR.has(tamano)) {
      throw new Error(`${etiqueta}: seleccione el tamaño del contenedor.`);
    }
    if (!MODELOS_CONTENEDOR.has(modelo)) {
      throw new Error(`${etiqueta}: seleccione el modelo del contenedor.`);
    }

    return {
      tamano,
      modelo,
      cantidad: cantidadEntera(item.cantidad, etiqueta),
    };
  });
}

function normalizarUnidadesCarga(lista = []) {
  if (!Array.isArray(lista) || !lista.length) {
    throw new Error("Agregue al menos una unidad de carga (vehículo).");
  }

  return lista.map((item = {}, indice) => ({
    tipo_unidad: mayuscula(item.tipo_unidad).slice(0, 80),
    cantidad: cantidadEntera(item.cantidad, `Unidad de carga ${indice + 1}`),
  }));
}

function sumarCantidades(lista = []) {
  return lista.reduce((total, item) => total + Number(item.cantidad || 0), 0);
}

function verificarLimite(total) {
  if (total > MAX_UNIDADES) {
    throw new Error(`Solo se admiten hasta ${MAX_UNIDADES} contenedores o unidades por cotización.`);
  }
}

// Se aplica después de normalizar el detalle de carga suelta.
function normalizarServicioUnidades(servicio = {}) {
  const normalizado = { ...servicio };
  const tipoCarga = mayuscula(normalizado.tipo_carga);

  if (tipoCarga === "CONTENEDOR") {
    let contenedores;

    if (Array.isArray(normalizado.contenedores) && normalizado.contenedores.length) {
      contenedores = normalizarContenedores(normalizado.contenedores);
    } else if (normalizado.tamano_contenedor || normalizado.modelo_contenedor) {
      // Cotizaciones anteriores registraban un solo contenedor.
      contenedores = normalizarContenedores([
        {
          tamano: normalizado.tamano_contenedor,
          modelo: normalizado.modelo_contenedor,
          cantidad: 1,
        },
      ]);
    } else {
      // Sin contenedores registrados (histórico incompleto): se conserva.
      return normalizado;
    }

    const total = sumarCantidades(contenedores);
    verificarLimite(total);

    return {
      ...normalizado,
      contenedores,
      unidades_carga: [],
      tamano_contenedor: contenedores[0].tamano,
      modelo_contenedor: contenedores[0].modelo,
      total_unidades: total,
    };
  }

  if (tipoCarga === "CARGA_SUELTA") {
    const base = {
      ...normalizado,
      contenedores: [],
      tamano_contenedor: "",
      modelo_contenedor: "",
    };

    // Las cotizaciones anteriores no tenían unidades: equivalen a un vehículo.
    if (!Array.isArray(normalizado.unidades_carga) || !normalizado.unidades_carga.length) {
      return {
        ...base,
        unidades_carga: [{ tipo_unidad: "", cantidad: 1 }],
        total_unidades: 1,
      };
    }

    const unidades = normalizarUnidadesCarga(normalizado.unidades_carga);
    const total = sumarCantidades(unidades);
    verificarLimite(total);

    return {
      ...base,
      unidades_carga: unidades,
      total_unidades: total,
    };
  }

  return normalizado;
}

function descripcionContenedor(contenedor = {}) {
  return [
    ETIQUETAS_TAMANO[contenedor.tamano] || contenedor.tamano,
    ETIQUETAS_MODELO[contenedor.modelo] || contenedor.modelo,
  ]
    .filter(Boolean)
    .join(" · ");
}

// Convierte las filas cotizadas (con cantidad) en una fila por contenedor o
// vehículo, que es la unidad a la que Operaciones asigna un proveedor.
function unidadesIndividualesDesdeServicio(servicio = {}) {
  const tipoCarga = mayuscula(servicio.tipo_carga);
  const resultado = [];

  if (tipoCarga === "CONTENEDOR") {
    let contenedores = Array.isArray(servicio.contenedores) ? servicio.contenedores : [];
    if (!contenedores.length && (servicio.tamano_contenedor || servicio.modelo_contenedor)) {
      contenedores = [
        { tamano: servicio.tamano_contenedor, modelo: servicio.modelo_contenedor, cantidad: 1 },
      ];
    }
    if (!contenedores.length) contenedores = [{ cantidad: 1 }];

    contenedores.forEach((contenedor) => {
      for (let i = 0; i < Math.max(1, Number(contenedor.cantidad || 1)); i += 1) {
        resultado.push({
          tipo: "CONTENEDOR",
          descripcion: descripcionContenedor(contenedor),
        });
      }
    });
  } else if (tipoCarga === "CARGA_SUELTA") {
    let unidades = Array.isArray(servicio.unidades_carga) ? servicio.unidades_carga : [];
    if (!unidades.length) unidades = [{ tipo_unidad: "", cantidad: 1 }];

    unidades.forEach((unidad) => {
      for (let i = 0; i < Math.max(1, Number(unidad.cantidad || 1)); i += 1) {
        resultado.push({
          tipo: "VEHICULO",
          descripcion: texto(unidad.tipo_unidad),
        });
      }
    });
  }

  return resultado.slice(0, MAX_UNIDADES).map((item, indice) => ({
    ...item,
    referencia: `${item.tipo === "CONTENEDOR" ? "Contenedor" : "Unidad"} ${indice + 1}`,
  }));
}

function idTexto(valor) {
  return texto(valor?._id || valor);
}

// Normaliza las asignaciones enviadas por el formulario de Operaciones.
// `proveedores` es un mapa id -> Entidad ya validada como PROVEEDOR.
function normalizarAsignacionesUnidades(lista, { proveedorPrincipal, proveedores = new Map() } = {}) {
  if (!Array.isArray(lista)) return null;
  if (lista.length > MAX_UNIDADES) {
    throw new Error(`Solo se admiten hasta ${MAX_UNIDADES} asignaciones por operación.`);
  }

  return lista.map((item = {}, indice) => {
    const tipo = mayuscula(item.tipo) === "VEHICULO" ? "VEHICULO" : "CONTENEDOR";
    const proveedorId = idTexto(item.proveedor) || idTexto(proveedorPrincipal);
    const proveedor = proveedores.get(proveedorId);

    if (!proveedorId || !proveedor) {
      throw new Error(`Seleccione un proveedor válido para la fila ${indice + 1} de contenedores/unidades.`);
    }

    const costoTexto = item.costo === "" || item.costo === null || item.costo === undefined ? 0 : item.costo;
    const costo = Number(costoTexto);
    if (!Number.isFinite(costo) || costo < 0) {
      throw new Error(`El costo de la fila ${indice + 1} de contenedores/unidades debe ser un número no negativo.`);
    }

    return {
      tipo,
      costo: Math.round((costo + Number.EPSILON) * 100) / 100,
      referencia:
        texto(item.referencia).slice(0, 80) ||
        `${tipo === "CONTENEDOR" ? "Contenedor" : "Unidad"} ${indice + 1}`,
      descripcion: texto(item.descripcion).slice(0, 120),
      contenedor_numero: tipo === "CONTENEDOR" ? mayuscula(item.contenedor_numero).slice(0, 20) : "",
      proveedor: proveedorId,
      proveedor_nombre: proveedor.razon_social || "",
      proveedor_ruc: proveedor.documento || "",
      placa: mayuscula(item.placa).slice(0, 15),
      conductor_nombre: texto(item.conductor_nombre).slice(0, 150),
    };
  });
}

function idsProveedoresAsignaciones(lista) {
  if (!Array.isArray(lista)) return [];
  return [...new Set(lista.map((item) => idTexto(item?.proveedor)).filter(Boolean))];
}

module.exports = {
  MAX_UNIDADES,
  normalizarContenedores,
  normalizarUnidadesCarga,
  normalizarServicioUnidades,
  unidadesIndividualesDesdeServicio,
  normalizarAsignacionesUnidades,
  idsProveedoresAsignaciones,
  descripcionContenedor,
};
