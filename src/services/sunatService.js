const URL_PREDETERMINADA = "https://openruc.com/api/ruc/{ruc}";
const TIEMPO_MAXIMO_MS = 10000;

function texto(valor) {
  return String(valor ?? "").trim();
}

function validarRuc(ruc) {
  const numero = texto(ruc);

  if (!/^\d{11}$/.test(numero)) {
    return false;
  }

  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce(
    (total, peso, indice) => total + peso * Number(numero[indice]),
    0
  );
  let digito = 11 - (suma % 11);
  if (digito >= 10) digito -= 10;

  return digito === Number(numero[10]);
}

function crearError(mensaje, status = 502) {
  const error = new Error(mensaje);
  error.status = status;
  return error;
}

function construirUrl(ruc) {
  const plantilla = texto(process.env.SUNAT_RUC_API_URL) || URL_PREDETERMINADA;

  if (plantilla.includes("{ruc}")) {
    return plantilla.replace("{ruc}", encodeURIComponent(ruc));
  }

  const url = new URL(plantilla);
  url.searchParams.set("numero", ruc);
  return url.toString();
}

function normalizarRespuestaRuc(respuesta = {}, rucConsultado) {
  const datos = respuesta.data || respuesta.result || respuesta;
  const razonSocial = texto(
    datos.razon_social ||
    datos.razonSocial ||
    datos.nombre_o_razon_social ||
    datos.nombre
  );

  if (!razonSocial) {
    throw crearError(
      texto(datos.mensaje || datos.message) ||
        "No se encontró información para el RUC ingresado.",
      404
    );
  }

  return {
    ruc: texto(datos.ruc || datos.numeroDocumento) || rucConsultado,
    razon_social: razonSocial,
    direccion_fiscal: texto(
      datos.direccion ||
      datos.direccion_fiscal ||
      datos.direccionFiscal ||
      datos.domicilio_fiscal
    ),
    estado: texto(datos.estado),
    condicion: texto(datos.condicion),
    ubigeo: texto(datos.ubigeo),
    fuente: texto(datos.source || datos.fuente) || "SUNAT",
    actualizado_al: texto(
      datos.as_of || datos.fecha_actualizacion || datos.actualizado_al
    )
  };
}

async function consultarRuc(ruc, opciones = {}) {
  const numero = texto(ruc);

  if (!validarRuc(numero)) {
    throw crearError("Ingrese un RUC válido de 11 dígitos.", 400);
  }

  const fetchImpl = opciones.fetchImpl || global.fetch;
  if (typeof fetchImpl !== "function") {
    throw crearError("El servidor no dispone de un cliente HTTP compatible.", 500);
  }

  const controlador = new AbortController();
  const temporizador = setTimeout(
    () => controlador.abort(),
    Number(opciones.timeoutMs || TIEMPO_MAXIMO_MS)
  );

  try {
    const token = texto(process.env.SUNAT_RUC_API_TOKEN);
    const respuesta = await fetchImpl(construirUrl(numero), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "LoginWorld/1.0",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      signal: controlador.signal
    });

    const contenido = await respuesta.json().catch(() => ({}));

    if (respuesta.status === 404) {
      throw crearError("No se encontró información para el RUC ingresado.", 404);
    }

    if (!respuesta.ok) {
      const detalle = texto(contenido.mensaje || contenido.message);
      throw crearError(
        detalle || "El servicio de consulta RUC no está disponible temporalmente.",
        respuesta.status === 429 ? 503 : 502
      );
    }

    return normalizarRespuestaRuc(contenido, numero);
  } catch (error) {
    if (error.name === "AbortError") {
      throw crearError(
        "La consulta a SUNAT tardó demasiado. Intente nuevamente.",
        504
      );
    }

    if (error.status) throw error;

    throw crearError(
      "No fue posible comunicarse con el servicio de consulta RUC.",
      503
    );
  } finally {
    clearTimeout(temporizador);
  }
}

module.exports = {
  consultarRuc,
  normalizarRespuestaRuc,
  validarRuc
};
