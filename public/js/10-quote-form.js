// ================================================================
// FASE 1 - COTIZACIONES
// ================================================================


//Esta parte fue modificada//


function renderCotizaciones(area) {

  cambiarTitulo(
    "Registro de cotización"
  );


  /*
  -------------------------------------------------------------
  En lugar de generar nuevamente el formulario desde JavaScript,
  utilizamos el <template> que creamos en index.html.
  -------------------------------------------------------------
  */

  if (!templateCotizacionesHTML) {

    area.innerHTML = `

      <div class="phase-placeholder">

        <span class="eyebrow">
          FASE 1
        </span>

        <h1>
          Cotizaciones
        </h1>

        <p>

          No se encontró la plantilla

          <strong>
            template-cotizaciones
          </strong>

          en index.html.

        </p>

      </div>
    `;


    return;

  }


  area.innerHTML =
    templateCotizacionesHTML;


  /*
  -------------------------------------------------------------
  Una vez mostrado el HTML conectamos:

  - Guardar
  - Cliente
  - Limpiar
  - Actualizar
  - Cálculos
  -------------------------------------------------------------
  */

  conectarEventosCotizacion();
  cargarPagoProveedorCotizacion();


  /*
  -------------------------------------------------------------
  Consultamos los datos existentes en MongoDB
  -------------------------------------------------------------
  */

  cargarDatosCotizacion();
 /*
  -------------------------------------------------------------
  FECHA COTIZACIÓN
  -------------------------------------------------------------
  */

   establecerFechaEmisionCotizacion();


  /*
  -------------------------------------------------------------
  Inicializamos los cálculos visuales
  -------------------------------------------------------------
  */

  calcularVistaCotizacion();
 
  inicializarDetalleCargaSuelta();
  inicializarUnidadesCotizacion();
actualizarCamposTipoCarga();







}

const SUGERENCIAS_CARGA_SUELTA = {
  PALETA: {
    largo: 120,
    ancho: 80,
    alto: 100,
    ayuda: "Base EPAL 120 × 80 cm; altura cargada de referencia: 100 cm.",
  },
  CAJA: {
    largo: 60,
    ancho: 40,
    alto: 40,
    ayuda: "Caja logística de referencia: 60 × 40 × 40 cm.",
  },
  IBC: {
    largo: 120,
    ancho: 100,
    alto: 117.5,
    ayuda: "IBC de 1,000 L de referencia: 120 × 100 × 117.5 cm.",
  },
  BIGBAG: {
    largo: 90,
    ancho: 90,
    alto: 110,
    ayuda: "Big bag logístico de referencia: 90 × 90 × 110 cm.",
  },
  RESMAS: {
    largo: 29.7,
    ancho: 21,
    alto: 5,
    ayuda: "Resma A4 de referencia: 29.7 × 21 × 5 cm.",
  },
  ROLLOS: {
    largo: 100,
    ancho: 100,
    alto: 120,
    ayuda: "Envolvente de referencia para rollo: 100 × 100 × 120 cm.",
  },
  BOBINAS: {
    largo: 120,
    ancho: 120,
    alto: 100,
    ayuda: "Envolvente de referencia para bobina: 120 × 120 × 100 cm.",
  },
};

function numeroOpcionalCargaSuelta(campo) {
  const valor = campo?.value?.trim();
  if (!valor) return null;

  const numero = Number(valor);
  return Number.isFinite(numero) ? numero : null;
}

function redondearCargaSuelta(valor, decimales = 6) {
  const factor = 10 ** decimales;
  return Math.round((valor + Number.EPSILON) * factor) / factor;
}

function calcularVolumenCargaSuelta(datos) {
  const dimensiones = [datos.largo, datos.ancho, datos.alto];
  const completa = dimensiones.every(
    (dimension) => Number.isFinite(dimension) && dimension > 0
  );

  if (!completa) {
    return {
      volumen_unitario_m3: null,
      volumen_total_m3: null,
    };
  }

  const divisor = datos.unidad_dimensiones === "CM" ? 1_000_000 : 1;
  const volumenUnitarioSinRedondear =
    (datos.largo * datos.ancho * datos.alto) / divisor;
  const volumenUnitario = redondearCargaSuelta(volumenUnitarioSinRedondear);

  return {
    volumen_unitario_m3: volumenUnitario,
    volumen_total_m3: redondearCargaSuelta(
      volumenUnitarioSinRedondear * Number(datos.cantidad || 0)
    ),
  };
}

function datosDesdeFilaCargaSuelta(fila) {
  const datos = {
    tipo: fila.querySelector('[data-campo="tipo"]')?.value || "",
    tipo_otro:
      fila.querySelector('[data-campo="tipo_otro"]')?.value.trim() || "",
    cantidad: Number(
      fila.querySelector('[data-campo="cantidad"]')?.value || 0
    ),
    peso_unitario: numeroOpcionalCargaSuelta(
      fila.querySelector('[data-campo="peso_unitario"]')
    ),
    unidad_peso:
      fila.querySelector('[data-campo="unidad_peso"]')?.value || "",
    unidad_dimensiones:
      fila.querySelector('[data-campo="unidad_dimensiones"]')?.value || "CM",
    largo: numeroOpcionalCargaSuelta(
      fila.querySelector('[data-campo="largo"]')
    ),
    ancho: numeroOpcionalCargaSuelta(
      fila.querySelector('[data-campo="ancho"]')
    ),
    alto: numeroOpcionalCargaSuelta(
      fila.querySelector('[data-campo="alto"]')
    ),
  };

  const volumen = calcularVolumenCargaSuelta(datos);
  const pesoTotalKg =
    datos.peso_unitario !== null && datos.cantidad > 0
      ? redondearCargaSuelta(
          datos.peso_unitario *
            datos.cantidad *
            (datos.unidad_peso === "TM" ? 1000 : 1),
          3
        )
      : null;

  return {
    ...datos,
    peso_total_kg: pesoTotalKg,
    ...volumen,
  };
}

function actualizarCampoOtroCargaSuelta(fila) {
  const tipo = fila.querySelector('[data-campo="tipo"]')?.value || "";
  const grupoOtro = fila.querySelector('[data-grupo="tipo_otro"]');
  const inputOtro = fila.querySelector('[data-campo="tipo_otro"]');

  if (grupoOtro) grupoOtro.hidden = tipo !== "OTRO";
  if (inputOtro) {
    inputOtro.required = tipo === "OTRO";
    if (tipo !== "OTRO") inputOtro.value = "";
  }
}

function aplicarSugerenciaCargaSuelta(fila) {
  const tipo = fila.querySelector('[data-campo="tipo"]')?.value || "";
  const sugerencia = SUGERENCIAS_CARGA_SUELTA[tipo];
  const ayuda = fila.querySelector('[data-sugerencia-carga]');
  const puedeReemplazar =
    fila.dataset.medidasEditadas !== "true" ||
    ["largo", "ancho", "alto"].every(
      (campo) => !fila.querySelector(`[data-campo="${campo}"]`)?.value
    );

  if (ayuda) {
    ayuda.textContent = sugerencia
      ? puedeReemplazar
        ? `${sugerencia.ayuda} Confirme o edite las medidas reales.`
        : `${sugerencia.ayuda} Se conservaron las medidas que ya editó.`
      : "Ingrese las medidas reales o déjelas vacías para omitir el volumen.";
  }

  if (!sugerencia) {
    if (puedeReemplazar) {
      ["largo", "ancho", "alto"].forEach((campo) => {
        const input = fila.querySelector(`[data-campo="${campo}"]`);
        if (input) input.value = "";
      });
    }
    return;
  }

  if (!puedeReemplazar) return;

  const unidad = fila.querySelector('[data-campo="unidad_dimensiones"]');
  if (unidad) {
    unidad.value = "CM";
    unidad.dataset.unidadAnterior = "CM";
  }

  ["largo", "ancho", "alto"].forEach((campo) => {
    const input = fila.querySelector(`[data-campo="${campo}"]`);
    if (input) input.value = sugerencia[campo];
  });

  fila.dataset.medidasEditadas = "false";
}

function cambiarUnidadDimensionesCargaSuelta(fila, selector) {
  const anterior = selector.dataset.unidadAnterior || "CM";
  const nueva = selector.value;

  if (anterior === nueva) return;

  ["largo", "ancho", "alto"].forEach((campo) => {
    const input = fila.querySelector(`[data-campo="${campo}"]`);
    const valor = numeroOpcionalCargaSuelta(input);
    if (valor === null) return;

    const convertido = anterior === "CM" && nueva === "M"
      ? valor / 100
      : valor * 100;
    input.value = Number(convertido.toFixed(4));
  });

  selector.dataset.unidadAnterior = nueva;
}

function recalcularFilaCargaSuelta(fila) {
  const datos = datosDesdeFilaCargaSuelta(fila);
  const volumenUnitario = fila.querySelector('[data-salida="volumen_unitario"]');
  const volumenTotal = fila.querySelector('[data-salida="volumen_total"]');
  const pesoTotal = fila.querySelector('[data-salida="peso_total"]');

  if (volumenUnitario) {
    volumenUnitario.textContent = datos.volumen_unitario_m3 === null
      ? "—"
      : `${datos.volumen_unitario_m3.toFixed(3)} m³`;
  }

  if (volumenTotal) {
    volumenTotal.textContent = datos.volumen_total_m3 === null
      ? "—"
      : `${datos.volumen_total_m3.toFixed(3)} m³`;
  }

  if (pesoTotal) {
    pesoTotal.textContent = datos.peso_total_kg === null
      ? "—"
      : `${datos.peso_total_kg.toFixed(2)} kg`;
  }

  actualizarResumenVolumenCargaSuelta();
}

function actualizarNumeracionCargaSuelta() {
  const filas = [
    ...document.querySelectorAll("#cot_carga_suelta_items .carga-suelta-item"),
  ];

  filas.forEach((fila, indice) => {
    const numero = fila.querySelector("[data-numero-fila]");
    const eliminar = fila.querySelector('[data-accion="eliminar-carga"]');
    const tipoCarga = fila.querySelector('[data-campo="tipo"]');
    if (numero) numero.textContent = `Bulto ${indice + 1}`;
    if (tipoCarga) {
      tipoCarga.dataset.etiquetaValidacion = `Tipo de carga del bulto ${indice + 1}`;
    }
    if (eliminar) eliminar.disabled = filas.length === 1;
  });
}

function crearFilaCargaSuelta(datos = {}) {
  const contenedor = document.getElementById("cot_carga_suelta_items");
  if (!contenedor) return;

  const fila = document.createElement("article");
  fila.className = "carga-suelta-item";
  fila.dataset.medidasEditadas = "true";
  fila.innerHTML = `
    <header class="carga-suelta-item__header">
      <div>
        <strong data-numero-fila>Bulto</strong>
      </div>
      <button type="button" class="carga-suelta-item__remove" data-accion="eliminar-carga">
        Eliminar
      </button>
    </header>
    <div class="carga-suelta-grid carga-suelta-grid--datos">
      <label class="form-field">
        <span>Tipo de carga</span>
        <select data-campo="tipo" required>
          <option value="">Seleccione</option>
          <option value="PALETA">Paleta</option>
          <option value="CAJA">Caja</option>
          <option value="IBC">IBC</option>
          <option value="BIGBAG">Bigbag</option>
          <option value="RESMAS">Resmas</option>
          <option value="ROLLOS">Rollos</option>
          <option value="BOBINAS">Bobinas</option>
          <option value="BOLSAS">Bolsas</option>
          <option value="OTRO">Otro</option>
        </select>
      </label>
      <label class="form-field" data-grupo="tipo_otro" hidden>
        <span>Especificar tipo</span>
        <input type="text" data-campo="tipo_otro" placeholder="Ej. saco">
      </label>
      <label class="form-field">
        <span>Cantidad de bultos</span>
        <input type="number" data-campo="cantidad" min="1" step="1" value="1" required>
      </label>
      <label class="form-field">
        <span>Peso por bulto</span>
        <input type="number" data-campo="peso_unitario" min="0.01" step="0.01" placeholder="0.00" required>
      </label>
      <label class="form-field">
        <span>Unidad de peso</span>
        <select data-campo="unidad_peso">
          <option value="KG">KG</option>
          <option value="TM">TM</option>
        </select>
      </label>
      <div class="carga-suelta-metrica">
        <span>Peso total</span>
        <strong data-salida="peso_total">—</strong>
      </div>
    </div>
    <div class="carga-suelta-dimensiones">
      <div class="carga-suelta-dimensiones__intro">
        <div>
          <strong>Volumen logístico (opcional)</strong>
          <small data-sugerencia-carga>Seleccione un tipo para recibir una medida sugerida.</small>
        </div>
        <button type="button" class="carga-suelta-item__omit" data-accion="omitir-volumen">
          Omitir volumen
        </button>
      </div>
      <div class="carga-suelta-grid carga-suelta-grid--medidas">
        <label class="form-field">
          <span>Unidad</span>
          <select data-campo="unidad_dimensiones" data-unidad-anterior="CM">
            <option value="CM">Centímetros (cm)</option>
            <option value="M">Metros (m)</option>
          </select>
        </label>
        <label class="form-field">
          <span>Largo</span>
          <input type="number" data-campo="largo" min="0.0001" step="any" placeholder="Opcional">
        </label>
        <label class="form-field">
          <span>Ancho</span>
          <input type="number" data-campo="ancho" min="0.0001" step="any" placeholder="Opcional">
        </label>
        <label class="form-field">
          <span>Alto</span>
          <input type="number" data-campo="alto" min="0.0001" step="any" placeholder="Opcional">
        </label>
        <div class="carga-suelta-metrica">
          <span>Volumen por bulto</span>
          <strong data-salida="volumen_unitario">—</strong>
        </div>
        <div class="carga-suelta-metrica carga-suelta-metrica--total">
          <span>Volumen de la fila</span>
          <strong data-salida="volumen_total">—</strong>
        </div>
      </div>
    </div>
  `;

  contenedor.appendChild(fila);

  const valores = {
    tipo: datos.tipo || "",
    tipo_otro: datos.tipo_otro || "",
    cantidad: Number(datos.cantidad || 1),
    peso_unitario: datos.peso_unitario ?? "",
    unidad_peso: datos.unidad_peso || "KG",
    unidad_dimensiones: datos.unidad_dimensiones || "CM",
    largo: datos.largo ?? "",
    ancho: datos.ancho ?? "",
    alto: datos.alto ?? "",
  };

  Object.entries(valores).forEach(([campo, valor]) => {
    const control = fila.querySelector(`[data-campo="${campo}"]`);
    if (control) control.value = valor;
  });

  const selectorUnidad = fila.querySelector('[data-campo="unidad_dimensiones"]');
  if (selectorUnidad) selectorUnidad.dataset.unidadAnterior = valores.unidad_dimensiones;

  actualizarCampoOtroCargaSuelta(fila);
  const sugerencia = SUGERENCIAS_CARGA_SUELTA[valores.tipo];
  const ayuda = fila.querySelector("[data-sugerencia-carga]");
  if (ayuda && sugerencia) {
    ayuda.textContent = `${sugerencia.ayuda} Confirme o edite las medidas reales.`;
  }
  recalcularFilaCargaSuelta(fila);
  actualizarNumeracionCargaSuelta();
}

function inicializarDetalleCargaSuelta(detalle = [{}]) {
  const contenedor = document.getElementById("cot_carga_suelta_items");
  if (!contenedor) return;

  contenedor.innerHTML = "";
  const filas = Array.isArray(detalle) && detalle.length ? detalle : [{}];
  filas.forEach(crearFilaCargaSuelta);
  actualizarResumenVolumenCargaSuelta();
}

function detalleCargaSueltaDesdeCotizacion(servicio = {}) {
  if (
    Array.isArray(servicio.detalle_carga_suelta) &&
    servicio.detalle_carga_suelta.length
  ) {
    return servicio.detalle_carga_suelta;
  }

  if (servicio.tipo_carga !== "CARGA_SUELTA") return [{}];

  const cantidad = Math.max(1, Math.trunc(Number(servicio.cantidad || 1)));
  const pesoTotal = Number(servicio.peso || 0);
  const unidadPeso = ["KG", "TM"].includes(servicio.unidad_medida)
    ? servicio.unidad_medida
    : "KG";

  return [
    {
      tipo: servicio.tipo_carga_suelta || "",
      tipo_otro: servicio.tipo_carga_otro || "",
      cantidad,
      peso_unitario: pesoTotal > 0 ? pesoTotal / cantidad : "",
      unidad_peso: unidadPeso,
      unidad_dimensiones: "CM",
      largo: null,
      ancho: null,
      alto: null,
    },
  ];
}

function obtenerDetalleCargaSuelta() {
  return [
    ...document.querySelectorAll("#cot_carga_suelta_items .carga-suelta-item"),
  ].map(datosDesdeFilaCargaSuelta);
}

function actualizarResumenVolumenCargaSuelta() {
  const salida = document.getElementById("cot_volumen_total");
  const estado = document.getElementById("cot_volumen_estado");
  if (!salida || !estado) return;

  const detalle = obtenerDetalleCargaSuelta();
  const calculadas = detalle.filter((item) => item.volumen_total_m3 !== null);
  const total = redondearCargaSuelta(
    calculadas.reduce((suma, item) => suma + item.volumen_total_m3, 0)
  );

  if (!calculadas.length) {
    salida.textContent = "— m³";
    estado.textContent = "Opcional: complete largo, ancho y alto en una o más filas.";
    return;
  }

  salida.textContent = `${total.toFixed(3)} m³`;
  estado.textContent = calculadas.length === detalle.length
    ? `Incluye las ${detalle.length} fila(s) registradas.`
    : `Cálculo parcial: ${calculadas.length} de ${detalle.length} fila(s) tienen dimensiones.`;
}

function resumirDetalleCargaSuelta(detalle) {
  const calculadas = detalle.filter((item) => item.volumen_total_m3 !== null);
  const tipos = [...new Set(detalle.map((item) => item.tipo).filter(Boolean))];
  const tipoUnico = tipos.length === 1 ? tipos[0] : "OTRO";

  return {
    tipo_carga_suelta: tipoUnico,
    tipo_carga_otro:
      tipoUnico === "OTRO"
        ? tipos.length === 1
          ? detalle[0]?.tipo_otro || ""
          : "CARGA MIXTA"
        : "",
    cantidad: detalle.reduce((total, item) => total + Number(item.cantidad || 0), 0),
    peso: redondearCargaSuelta(
      detalle.reduce((total, item) => total + Number(item.peso_total_kg || 0), 0),
      3
    ),
    unidad_medida: "KG",
    medidas: calculadas
      .map(
        (item) =>
          `${item.cantidad} x ${item.largo} x ${item.ancho} x ${item.alto} ${item.unidad_dimensiones}`
      )
      .join("; "),
    volumen_total_m3: calculadas.length
      ? redondearCargaSuelta(
          calculadas.reduce((total, item) => total + item.volumen_total_m3, 0)
        )
      : null,
    volumen_completo: calculadas.length > 0 && calculadas.length === detalle.length,
  };
}

function validarDetalleCargaSuelta(detalle) {
  if (!detalle.length) return "Agregue al menos una fila de carga suelta.";

  for (let indice = 0; indice < detalle.length; indice += 1) {
    const item = detalle[indice];
    const fila = indice + 1;

    if (!item.tipo) return `Seleccione el tipo de carga en la fila ${fila}.`;
    if (item.tipo === "OTRO" && !item.tipo_otro) {
      return `Especifique el tipo de carga en la fila ${fila}.`;
    }
    if (!Number.isInteger(item.cantidad) || item.cantidad < 1) {
      return `La cantidad de la fila ${fila} debe ser un número entero mayor que cero.`;
    }
    if (item.peso_unitario === null || item.peso_unitario <= 0) {
      return `Ingrese un peso por bulto válido en la fila ${fila}.`;
    }
    if (!["KG", "TM"].includes(item.unidad_peso)) {
      return `Seleccione la unidad de peso en la fila ${fila}.`;
    }

    const dimensiones = [item.largo, item.ancho, item.alto];
    const tieneAlguna = dimensiones.some((dimension) => dimension !== null);
    const estanCompletas = dimensiones.every(
      (dimension) => dimension !== null && dimension > 0
    );
    if (tieneAlguna && !estanCompletas) {
      return `Complete largo, ancho y alto en la fila ${fila}, o use “Omitir volumen”.`;
    }
  }

  return "";
}

// ================================================================
// VARIOS CONTENEDORES / VARIAS UNIDADES DE CARGA (VEHÍCULOS)
// ================================================================

const OPCIONES_TAMANO_CONTENEDOR = [
  ["20_FT", "20 ft"],
  ["40_FT", "40 ft"],
];

const OPCIONES_MODELO_CONTENEDOR = [
  ["DRY_STANDARD", "Dry Standard"],
  ["HIGH_CUBE", "High Cube"],
  ["OPEN_TOP", "Open Top"],
  ["FLAT_RACK", "Flat Rack"],
  ["REFRIGERADO", "Refrigerado"],
];

function opcionesSelectUnidades(opciones, seleccionado, textoVacio) {
  return `<option value="">${esc(textoVacio)}</option>` +
    opciones
      .map(([valor, etiqueta]) =>
        `<option value="${esc(valor)}"${valor === seleccionado ? " selected" : ""}>${esc(etiqueta)}</option>`
      )
      .join("");
}

function crearFilaContenedor(datos = {}) {
  const lista = document.getElementById("cot_contenedores_items");
  if (!lista) return;

  const fila = document.createElement("article");
  fila.className = "unidad-carga-item";
  fila.dataset.tipoFila = "contenedor";
  fila.innerHTML = `
    <strong class="unidad-carga-item__numero" data-numero-fila>Contenedor</strong>
    <label class="form-field">
      <span>Tamaño</span>
      <select data-campo="tamano" required>
        ${opcionesSelectUnidades(OPCIONES_TAMANO_CONTENEDOR, datos.tamano || "", "Seleccione")}
      </select>
    </label>
    <label class="form-field">
      <span>Modelo</span>
      <select data-campo="modelo" required>
        ${opcionesSelectUnidades(OPCIONES_MODELO_CONTENEDOR, datos.modelo || "", "Seleccione")}
      </select>
    </label>
    <label class="form-field">
      <span>Cantidad</span>
      <input type="number" data-campo="cantidad" min="1" step="1" value="${esc(Number(datos.cantidad || 1))}" required>
    </label>
    <button type="button" class="carga-suelta-item__remove" data-accion="eliminar-unidad">Eliminar</button>
  `;

  lista.appendChild(fila);
  actualizarFilasUnidades();
}

function crearFilaUnidadCarga(datos = {}) {
  const lista = document.getElementById("cot_unidades_carga_items");
  if (!lista) return;

  const fila = document.createElement("article");
  fila.className = "unidad-carga-item";
  fila.dataset.tipoFila = "vehiculo";
  fila.innerHTML = `
    <strong class="unidad-carga-item__numero" data-numero-fila>Unidad</strong>
    <label class="form-field unidad-carga-item__tipo">
      <span>Tipo de unidad (opcional)</span>
      <input type="text" data-campo="tipo_unidad" list="cot_tipos_unidad_carga" maxlength="80" placeholder="Ej. Camión, furgón, plataforma">
    </label>
    <label class="form-field">
      <span>Cantidad de vehículos</span>
      <input type="number" data-campo="cantidad" min="1" step="1" value="${esc(Number(datos.cantidad || 1))}" required>
    </label>
    <button type="button" class="carga-suelta-item__remove" data-accion="eliminar-unidad">Eliminar</button>
  `;

  const tipo = fila.querySelector('[data-campo="tipo_unidad"]');
  if (tipo) tipo.value = datos.tipo_unidad || "";

  lista.appendChild(fila);
  actualizarFilasUnidades();
}

function filasUnidades(idLista) {
  return [
    ...document.querySelectorAll(`#${idLista} .unidad-carga-item`),
  ];
}

function cantidadFilaUnidad(fila) {
  const cantidad = Number(fila.querySelector('[data-campo="cantidad"]')?.value || 0);
  return Number.isInteger(cantidad) && cantidad > 0 ? cantidad : 0;
}

function actualizarFilasUnidades() {
  [
    ["cot_contenedores_items", "Contenedor", "cot_contenedores_total", ["contenedor", "contenedores"]],
    ["cot_unidades_carga_items", "Unidad", "cot_unidades_carga_total", ["unidad", "unidades"]],
  ].forEach(([idLista, prefijo, idTotal, [singular, plural]]) => {
    const filas = filasUnidades(idLista);
    filas.forEach((fila, indice) => {
      const numero = fila.querySelector("[data-numero-fila]");
      if (numero) numero.textContent = `${prefijo} ${indice + 1}`;
      const eliminar = fila.querySelector('[data-accion="eliminar-unidad"]');
      if (eliminar) eliminar.disabled = filas.length === 1;
      fila.querySelectorAll("select, input").forEach((campo) => {
        const etiqueta = campo.closest("label")?.querySelector("span")?.textContent || "";
        campo.dataset.etiquetaValidacion = `${etiqueta} (${prefijo.toLowerCase()} ${indice + 1})`;
      });
    });

    const total = filas.reduce((suma, fila) => suma + cantidadFilaUnidad(fila), 0);
    const salida = document.getElementById(idTotal);
    if (salida) salida.textContent = `Total: ${total} ${total === 1 ? singular : plural}`;
  });
}

function inicializarUnidadesCotizacion(servicio = {}) {
  const contenedores = document.getElementById("cot_contenedores_items");
  const unidades = document.getElementById("cot_unidades_carga_items");

  if (contenedores) {
    contenedores.innerHTML = "";
    contenedoresDesdeCotizacion(servicio).forEach(crearFilaContenedor);
  }

  if (unidades) {
    unidades.innerHTML = "";
    unidadesCargaDesdeCotizacion(servicio).forEach(crearFilaUnidadCarga);
  }

  actualizarFilasUnidades();
}

function contenedoresDesdeCotizacion(servicio = {}) {
  if (Array.isArray(servicio.contenedores) && servicio.contenedores.length) {
    return servicio.contenedores;
  }

  if (servicio.tamano_contenedor || servicio.modelo_contenedor) {
    return [{
      tamano: servicio.tamano_contenedor || "",
      modelo: servicio.modelo_contenedor || "",
      cantidad: 1,
    }];
  }

  return [{}];
}

function unidadesCargaDesdeCotizacion(servicio = {}) {
  return Array.isArray(servicio.unidades_carga) && servicio.unidades_carga.length
    ? servicio.unidades_carga
    : [{}];
}

function obtenerContenedoresCotizacion() {
  return filasUnidades("cot_contenedores_items").map((fila) => ({
    tamano: fila.querySelector('[data-campo="tamano"]')?.value || "",
    modelo: fila.querySelector('[data-campo="modelo"]')?.value || "",
    cantidad: Number(fila.querySelector('[data-campo="cantidad"]')?.value || 0),
  }));
}

function obtenerUnidadesCargaCotizacion() {
  return filasUnidades("cot_unidades_carga_items").map((fila) => ({
    tipo_unidad: fila.querySelector('[data-campo="tipo_unidad"]')?.value.trim() || "",
    cantidad: Number(fila.querySelector('[data-campo="cantidad"]')?.value || 0),
  }));
}

// Devuelve { mensaje, idLista, indice, campo } o null.
function validarUnidadesCotizacion(servicio = {}) {
  const cantidadValida = (valor) => Number.isInteger(valor) && valor > 0;

  if (servicio.tipo_carga === "CONTENEDOR") {
    const lista = servicio.contenedores || [];
    if (!lista.length) {
      return { mensaje: "Agregue al menos un contenedor.", idLista: "cot_contenedores_items", indice: 0, campo: "tamano" };
    }
    for (let i = 0; i < lista.length; i += 1) {
      const fila = lista[i];
      if (!fila.tamano) return { mensaje: `Seleccione el tamaño del contenedor ${i + 1}.`, idLista: "cot_contenedores_items", indice: i, campo: "tamano" };
      if (!fila.modelo) return { mensaje: `Seleccione el modelo del contenedor ${i + 1}.`, idLista: "cot_contenedores_items", indice: i, campo: "modelo" };
      if (!cantidadValida(fila.cantidad)) return { mensaje: `La cantidad del contenedor ${i + 1} debe ser un número entero mayor que cero.`, idLista: "cot_contenedores_items", indice: i, campo: "cantidad" };
    }
  }

  if (servicio.tipo_carga === "CARGA_SUELTA") {
    const lista = servicio.unidades_carga || [];
    if (!lista.length) {
      return { mensaje: "Agregue al menos una unidad de carga.", idLista: "cot_unidades_carga_items", indice: 0, campo: "cantidad" };
    }
    for (let i = 0; i < lista.length; i += 1) {
      if (!cantidadValida(lista[i].cantidad)) {
        return { mensaje: `La cantidad de la unidad ${i + 1} debe ser un número entero mayor que cero.`, idLista: "cot_unidades_carga_items", indice: i, campo: "cantidad" };
      }
    }
  }

  return null;
}

function conectarEventosUnidadesCotizacion() {
  document
    .getElementById("btn-agregar-contenedor")
    ?.addEventListener("click", () => crearFilaContenedor());

  document
    .getElementById("btn-agregar-unidad-carga")
    ?.addEventListener("click", () => crearFilaUnidadCarga());

  ["cot_contenedores_items", "cot_unidades_carga_items"].forEach((idLista) => {
    const lista = document.getElementById(idLista);

    lista?.addEventListener("click", (event) => {
      const boton = event.target.closest('[data-accion="eliminar-unidad"]');
      if (!boton) return;
      if (filasUnidades(idLista).length > 1) {
        boton.closest(".unidad-carga-item")?.remove();
      }
      actualizarFilasUnidades();
    });

    lista?.addEventListener("input", actualizarFilasUnidades);
  });
}

function actualizarCamposTipoCarga() {

  const tipoCarga =
    document.getElementById(
      "cot_tipo_carga"
    )?.value || "";


  const camposContenedor =
    document.getElementById(
      "campos-contenedor"
    );


  const camposCargaSuelta =
    document.getElementById(
      "campos-carga-suelta"
    );

  if (
    !camposContenedor ||
    !camposCargaSuelta
  ) {
    return;
  }


  // Por defecto ambos quedan ocultos.
  camposContenedor.style.display =
    "none";

  camposCargaSuelta.style.display =
    "none";

  if (!filasUnidades("cot_contenedores_items").length) crearFilaContenedor();
  if (!filasUnidades("cot_unidades_carga_items").length) crearFilaUnidadCarga();

  // ============================================================
  // CARGA SUELTA
  // ============================================================

  if (
    tipoCarga === "CARGA_SUELTA"
  ) {

    camposCargaSuelta.style.display =
      "block";

    if (!document.querySelector("#cot_carga_suelta_items .carga-suelta-item")) {
      crearFilaCargaSuelta();
    }

  }


  // ============================================================
  // CONTENEDOR
  // ============================================================

  if (
    tipoCarga === "CONTENEDOR"
  ) {

    camposContenedor.style.display =
      "block";

  }

  // Los controles ocultos también participan en la validación nativa del
  // navegador. Los deshabilitamos cuando su tipo de carga no está activo para
  // evitar que un campo requerido e invisible bloquee el guardado.
  camposCargaSuelta
    .querySelectorAll("input, select, textarea")
    .forEach((campo) => {
      campo.disabled = tipoCarga !== "CARGA_SUELTA";
    });

  camposContenedor
    .querySelectorAll("input, select, textarea")
    .forEach((campo) => {
      campo.disabled = tipoCarga !== "CONTENEDOR";
    });

}






function conectarEventosCotizacion() {

  const form =
    document.getElementById(
      "form-cotizacion"
    );

  // Los valores son el punto de partida de la cotización. Movemos el bloque
  // al inicio del formulario para conservar también el orden de navegación
  // por teclado, no solo su posición visual.
  const seccionValores = form?.querySelector(
    ".cotizacion-section--valores"
  );
  const primeraSeccion = form?.querySelector(
    ".cotizacion-section"
  );

  if (seccionValores && primeraSeccion !== seccionValores) {
    form.insertBefore(seccionValores, primeraSeccion);
  }


  const cliente =
    document.getElementById(
      "cot_cliente"
    );


  const btnLimpiar =
    document.getElementById(
      "btn-limpiar-cotizacion"
    );


  const btnActualizar =
    document.getElementById(
      "btn-actualizar-cotizaciones"
    );

  const btnNuevoAlmacen =
    document.getElementById(
      "btn-nuevo-almacen-cotizacion"
    );

  if (btnNuevoAlmacen && !tienePermiso("ENTIDADES_CREAR")) {
    btnNuevoAlmacen.remove();
  }


  /*
  -------------------------------------------------------------
  GUARDAR
  -------------------------------------------------------------
  */

  form?.addEventListener(
    "submit",
    guardarCotizacion
  );


  /*
  -------------------------------------------------------------
  CAMBIO DE CLIENTE
  -------------------------------------------------------------
  */

  cliente?.addEventListener(
    "change",
    () => {
      sincronizarClienteCotizacion();
    }
  );

  document
    .getElementById("cot_condicion_pago")
    ?.addEventListener("change", actualizarCondicionPagoCotizacion);

  actualizarCondicionPagoCotizacion();


  conectarBuscadorSolicitanteCotizacion();


  /*
  -------------------------------------------------------------
  BOTÓN LIMPIAR
  -------------------------------------------------------------
  */

  btnLimpiar?.addEventListener(
    "click",
    limpiarFormularioCotizacion
  );


  /*
  -------------------------------------------------------------
  ACTUALIZAR HISTORIAL
  -------------------------------------------------------------
  */

  btnActualizar?.addEventListener(
    "click",
    cargarTablaCotizaciones
  );


  /*
  -------------------------------------------------------------
  CAMPOS QUE RECALCULAN LA COTIZACIÓN
  -------------------------------------------------------------
  */

  [

    "cot_cli_subtotal",

    "cot_cli_igv_pct",

    "cot_prov_subtotal",

    "cot_prov_igv_pct",

    "cot_comision",

    "cot_percnote_monto",

  ].forEach((id) => {

    const campo = document.getElementById(id);

    campo?.addEventListener(
      "input",
      calcularVistaCotizacion
    );

    // Facilita reemplazar los importes iniciales: al entrar a un campo cuyo
    // valor es cero queda listo para escribir, sin borrar montos ya guardados.
    if (["cot_cli_subtotal", "cot_prov_subtotal", "cot_comision"].includes(id)) {
      campo?.addEventListener("focus", () => {
        if (Number(campo.value) === 0) {
          campo.value = "";
        }
      });

      campo?.addEventListener("blur", () => {
        if (campo.value.trim() === "") {
          campo.value = "0";
          calcularVistaCotizacion();
        }
      });
    }


  });

  document
    .getElementById("cot_percnote_activo")
    ?.addEventListener("change", () => {
      actualizarVisibilidadPercnoteCotizacion();
      calcularVistaCotizacion();
    });

  // El percnote solo admite soles enteros: se eliminan los decimales.
  const campoPercnote = document.getElementById("cot_percnote_monto");
  campoPercnote?.addEventListener("focus", () => {
    if (Number(campoPercnote.value) === 0) campoPercnote.value = "";
  });
  campoPercnote?.addEventListener("blur", () => {
    const valor = Math.max(0, Math.round(Number(campoPercnote.value) || 0));
    campoPercnote.value = String(valor);
    calcularVistaCotizacion();
  });

  //Esta parte fue modificada//

const selectorTipoCarga =
  document.getElementById(
    "cot_tipo_carga"
  );


selectorTipoCarga?.addEventListener(
  "change",
  actualizarCamposTipoCarga
);

document
  .getElementById("btn-agregar-carga-suelta")
  ?.addEventListener("click", () => crearFilaCargaSuelta());

conectarEventosUnidadesCotizacion();

const contenedorCargaSuelta =
  document.getElementById("cot_carga_suelta_items");

contenedorCargaSuelta?.addEventListener("click", (event) => {
  const boton = event.target.closest("[data-accion]");
  if (!boton) return;

  const fila = boton.closest(".carga-suelta-item");
  if (!fila) return;

  if (boton.dataset.accion === "eliminar-carga") {
    const filas = contenedorCargaSuelta.querySelectorAll(".carga-suelta-item");
    if (filas.length > 1) fila.remove();
    actualizarNumeracionCargaSuelta();
    actualizarResumenVolumenCargaSuelta();
  }

  if (boton.dataset.accion === "omitir-volumen") {
    ["largo", "ancho", "alto"].forEach((campo) => {
      const input = fila.querySelector(`[data-campo="${campo}"]`);
      if (input) input.value = "";
    });
    fila.dataset.medidasEditadas = "true";
    recalcularFilaCargaSuelta(fila);
  }
});

contenedorCargaSuelta?.addEventListener("change", (event) => {
  const campo = event.target.dataset.campo;
  const fila = event.target.closest(".carga-suelta-item");
  if (!fila) return;

  if (campo === "tipo") {
    actualizarCampoOtroCargaSuelta(fila);
    aplicarSugerenciaCargaSuelta(fila);
  }

  if (campo === "unidad_dimensiones") {
    cambiarUnidadDimensionesCargaSuelta(fila, event.target);
  }

  recalcularFilaCargaSuelta(fila);
});

contenedorCargaSuelta?.addEventListener("input", (event) => {
  const fila = event.target.closest(".carga-suelta-item");
  if (!fila) return;

  if (["largo", "ancho", "alto"].includes(event.target.dataset.campo)) {
    fila.dataset.medidasEditadas = "true";
  }

  recalcularFilaCargaSuelta(fila);
});

actualizarCamposTipoCarga();

//Fin de parte modificada//







}



