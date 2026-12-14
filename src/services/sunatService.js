const URL_CONSULTA_RUC = "https://consultaderuc.pe/api/v1/ruc/{ruc}";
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

function construirUrl(plantilla, ruc) {
  if (plantilla.includes("{ruc}")) {
    return new URL(plantilla.replace("{ruc}", encodeURIComponent(ruc)));
  }

  const url = new URL(plantilla);
  url.searchParams.set("numero", ruc);
  return url;
}

function tipoPersona(ruc) {
  const prefijo = ruc.slice(0, 2);
  if (prefijo === "10" || prefijo === "15") return "PERSONA_NATURAL";
  if (prefijo === "20") return "PERSONA_JURIDICA";
  return "";
}

// Convierte fechas "dd/mm/aaaa" o "aaaa-mm-dd" a "aaaa-mm-dd".
function normalizarFecha(valor) {
  const fecha = texto(valor);
  if (!fecha) return "";

  const local = fecha.match(/^(\d{2})[/-](\d{2})[/-](\d{4})/);
  if (local) return `${local[3]}-${local[2]}-${local[1]}`;

  const iso = fecha.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return iso ? `${iso[1]}-${iso[2]}-${iso[3]}` : "";
}

// ConsultadeRUC.pe entrega las actividades dentro de `perfil`. Se prefiere la
// descripción CIIU Rev. 4 (la vigente en SUNAT) para la actividad principal.
// Devuelve una actividad por línea, por ejemplo:
// "Principal - TRANSPORTE DE CARGA POR CARRETERA".
function normalizarActividades(datos = {}) {
  const perfil = datos.perfil || {};
  const principal = texto(perfil.actividad_economica_ciiu4 || perfil.actividad_economica);
  const secundaria = texto(perfil.actividad_economica_secundaria);

  return [
    principal && `Principal - ${principal}`,
    secundaria && secundaria !== principal && `Secundaria - ${secundaria}`
  ].filter(Boolean).join("\n");
}

function normalizarRespuestaRuc(respuesta = {}, rucConsultado) {
  const datos = respuesta?.data || respuesta?.result || respuesta || {};
  const rucDelProveedor = texto(datos.ruc || datos.numeroDocumento || datos.numero_documento);
  const ruc = texto(rucConsultado) || rucDelProveedor;
  if (rucDelProveedor && rucDelProveedor !== ruc) {
    throw crearError("El proveedor devolvió datos de un RUC distinto al consultado.");
  }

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
    ruc,
    tipo_persona: tipoPersona(ruc),
    razon_social: razonSocial,
    direccion_fiscal: texto(
      datos.direccion ||
      datos.direccion_fiscal ||
      datos.direccionFiscal ||
      datos.domicilio_fiscal
    ),
    estado: texto(datos.estado),
    condicion: texto(datos.condicion || datos.condicion_domicilio),
    ubigeo: texto(datos.ubigeo),
    fecha_inicio_actividades: normalizarFecha(
      datos.fecha_inicio_actividades ||
      datos.fechaInicioActividades ||
      datos.fecha_inicio ||
      datos.inicio_actividades ||
      datos.perfil?.fecha_inicio_actividades
    ),
    actividades_economicas: normalizarActividades(datos),
    fuente: texto(datos.source || datos.fuente) || "SUNAT",
    actualizado_al: texto(
      datos.as_of || datos.fecha_actualizacion || datos.actualizado_al ||
        respuesta?.padron?.actualizado_el
    )
  };
}

async function consultarRuc(ruc, opciones = {}) {
  const numero = texto(ruc);

  if (!validarRuc(numero)) {
    throw crearError("Ingrese un RUC válido de 11 dígitos.", 400);
  }

  const prefijo = numero.slice(0, 2);
  if (prefijo !== "10" && prefijo !== "20") {
    throw crearError("La consulta automática admite RUC 10 y 20. Ingrese los datos manualmente para otros prefijos.", 422);
  }

  const fetchImpl = opciones.fetchImpl || global.fetch;
  if (typeof fetchImpl !== "function") {
    throw crearError("El servidor no dispone de un cliente HTTP compatible.", 500);
  }

  const entorno = opciones.env || process.env;
  const token = texto(entorno.SUNAT_RUC_API_TOKEN);
  const plantilla = texto(entorno.SUNAT_RUC_API_URL) || URL_CONSULTA_RUC;

  const controlador = new AbortController();
  const temporizador = setTimeout(
    () => controlador.abort(),
    Number(opciones.timeoutMs || TIEMPO_MAXIMO_MS)
  );

  try {
    const url = construirUrl(plantilla, numero);

    if (!token) {
      throw crearError("Falta configurar la credencial del servicio de consulta RUC.", 503);
    }

    const respuesta = await fetchImpl(url.toString(), {
      method: "GET",
      headers: {
        Accept: "application/json",
        "User-Agent": "LoginWorld/1.0",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      },
      signal: controlador.signal
    });

    if (respuesta.status === 404) {
      throw crearError("El proveedor no encontró el RUC ingresado en su padrón.", 404);
    }
    if (respuesta.status === 401 || respuesta.status === 403) {
      throw crearError("El proveedor rechazó el acceso al servicio de consulta RUC.", 503);
    }
    if (respuesta.status === 429) {
      throw crearError("Se alcanzó el límite de consultas RUC del proveedor.", 503);
    }

    if (!respuesta.ok) {
      throw crearError("El servicio de consulta RUC no está disponible temporalmente.");
    }

    const contenido = await respuesta.json().catch((error) => {
      if (error.name === "AbortError") throw error;
      throw crearError("El proveedor devolvió una respuesta de RUC inválida.");
    });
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
