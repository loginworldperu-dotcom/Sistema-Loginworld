const Entidad = require("../models/entidadModel");

const esVendedor = (usuario) => usuario?.rol === "VENDEDOR";

const puedeRegistrarTiposVendedor = (tipos) =>
    tipos.length === 1 && ["CLIENTE", "PROVEEDOR"].includes(tipos[0]);

const texto = (valor) =>
    typeof valor === "string" ? valor.trim() : "";

const normalizarTipos = (tipos) =>
    [...new Set(
        (Array.isArray(tipos) ? tipos : [])
            .map((tipo) => texto(tipo).toUpperCase())
            .filter((tipo) =>
                ["CLIENTE", "PROVEEDOR", "SUBPROVEEDOR"].includes(tipo)
            )
    )];

const normalizarCuentas = (cuentas) =>
    (Array.isArray(cuentas) ? cuentas : [])
        .map((cuenta) => ({
            banco: texto(cuenta?.banco).toUpperCase(),
            moneda: texto(cuenta?.moneda).toUpperCase(),
            nro_cuenta: texto(cuenta?.nro_cuenta),
            cci: texto(cuenta?.cci)
        }))
        .filter((cuenta) => cuenta.nro_cuenta || cuenta.cci);

// Valida y normaliza los datos de una entidad. Lo usan el registro y la
// edición. Devuelve { error: { status, mensaje } } o { datos }.
function prepararDatosEntidad(cuerpo = {}, usuario) {
    const falla = (mensaje, status = 400) => ({ error: { status, mensaje } });

    const documento = texto(cuerpo.documento);
    const razonSocial = texto(cuerpo.razon_social);
    const tipos = normalizarTipos(cuerpo.tipo);

    if (!/^\d{11}$/.test(documento)) {
        return falla("El RUC debe contener exactamente 11 dígitos.");
    }

    if (!razonSocial) {
        return falla("La razón social es obligatoria.");
    }

    if (!tipos.length) {
        return falla("Seleccione Cliente, Proveedor o Subproveedor.");
    }

    if (esVendedor(usuario) && !puedeRegistrarTiposVendedor(tipos)) {
        return falla("El rol de ventas solo puede registrar clientes o proveedores.", 403);
    }

    const condicionPagoSolicitada = texto(cuerpo.condicion_pago).toUpperCase();
    const condicionPago = tipos.includes("CLIENTE")
        ? condicionPagoSolicitada || "CONTADO"
        : "CONTADO";

    if (!["CONTADO", "CREDITO"].includes(condicionPago)) {
        return falla("Seleccione una condición de pago válida.");
    }

    const diasCredito = condicionPago === "CREDITO"
        ? Number(cuerpo.dias_credito || 0)
        : 0;

    if (
        !Number.isInteger(diasCredito) ||
        (condicionPago === "CREDITO" && diasCredito < 1)
    ) {
        return falla("Ingrese una cantidad válida de días de crédito.");
    }

    const fechaInicioTexto = texto(cuerpo.fecha_inicio_actividades);
    const fechaInicio = fechaInicioTexto
        ? new Date(`${fechaInicioTexto}T00:00:00.000Z`)
        : null;
    if (
        fechaInicioTexto &&
        (!/^\d{4}-\d{2}-\d{2}$/.test(fechaInicioTexto) ||
            Number.isNaN(fechaInicio.getTime()))
    ) {
        return falla("Ingrese una fecha de inicio de actividades válida.");
    }

    const datos = {
        documento,
        razon_social: razonSocial,
        direccion_fiscal: texto(cuerpo.direccion_fiscal),
        fecha_inicio_actividades: fechaInicio,
        actividades_economicas: texto(cuerpo.actividades_economicas),
        tipo: tipos,
        condicion_pago: condicionPago,
        dias_credito: diasCredito,
        cuenta_detraccion: texto(cuerpo.cuenta_detraccion)
    };

    // En la edición, si no se envían cuentas bancarias se conservan las actuales.
    if (Array.isArray(cuerpo.cuentas_bancarias)) {
        datos.cuentas_bancarias = normalizarCuentas(cuerpo.cuentas_bancarias);
    }

    return { datos };
}

function responderErrorGuardado(res, error, accion) {
    if (error?.code === 11000) {
        return res.status(409).json({
            mensaje: "Ya existe una entidad registrada con ese RUC."
        });
    }

    console.error(`Error al ${accion} entidad:`, error);
    return res.status(400).json({
        mensaje: error.message || `No se pudo ${accion} la entidad.`
    });
}

exports.guardar = async (req, res) => {
    try {
        const { error, datos } = prepararDatosEntidad(req.body, req.usuario);
        if (error) {
            return res.status(error.status).json({ mensaje: error.mensaje });
        }

        const guardado = await new Entidad({
            cuentas_bancarias: [],
            ...datos,
            creado_por: req.usuario?._id || null
        }).save();

        res.status(201).json({
            mensaje: "Entidad guardada con éxito.",
            entidad: guardado
        });
    } catch (error) {
        return responderErrorGuardado(res, error, "guardar");
    }
};

exports.actualizar = async (req, res) => {
    try {
        const entidad = await Entidad.findById(req.params.id);
        if (!entidad) {
            return res.status(404).json({ mensaje: "No se encontró el registro." });
        }

        // Ventas solo edita las entidades que registró.
        if (
            esVendedor(req.usuario) &&
            String(entidad.creado_por || "") !== String(req.usuario?._id || "")
        ) {
            return res.status(403).json({
                mensaje: "Solo puede editar las entidades que usted registró."
            });
        }

        const { error, datos } = prepararDatosEntidad(req.body, req.usuario);
        if (error) {
            return res.status(error.status).json({ mensaje: error.mensaje });
        }

        entidad.set(datos);
        const actualizado = await entidad.save();

        return res.status(200).json({
            mensaje: "Entidad actualizada con éxito.",
            entidad: actualizado
        });
    } catch (error) {
        if (error?.name === "CastError") {
            return res.status(404).json({ mensaje: "No se encontró el registro." });
        }
        return responderErrorGuardado(res, error, "actualizar");
    }
};

function filtroEntidadesPermitidas(usuario, tipoSolicitado = "") {
    const tipo = texto(tipoSolicitado).toUpperCase();

    if (!esVendedor(usuario)) {
        return tipo ? { tipo } : {};
    }

    // Ventas consulta únicamente su cartera cuando pide clientes o el
    // listado general. Los proveedores puros siguen disponibles para poder
    // completar una cotización, sin exponer clientes de otros vendedores.
    if (!tipo || tipo === "CLIENTE") {
        return { tipo: "CLIENTE", creado_por: usuario._id };
    }

    if (["PROVEEDOR", "SUBPROVEEDOR"].includes(tipo)) {
        return {
            tipo,
            $or: [
                { tipo: { $nin: ["CLIENTE"] } },
                { creado_por: usuario._id }
            ]
        };
    }

    return { _id: null };
}

exports.listar = async (req, res) => {
    try {
        const filtro = filtroEntidadesPermitidas(
            req.usuario,
            req.query.tipo
        );
        const listado = await Entidad.find(filtro).sort({ createdAt: -1 });
        return res.status(200).json(listado);
    } catch (error) {
        console.error("Error al leer entidades de Atlas:", error);
        return res.status(500).json({ mensaje: "Error al cargar la lista" });
    }
};

exports.eliminar = async (req, res) => {
    try {
        const eliminado = await Entidad.findByIdAndDelete(req.params.id);
        if (!eliminado) {
            return res.status(404).json({ mensaje: "No se encontró el registro" });
        }
        return res.status(200).json({ mensaje: "Registro eliminado con éxito" });
    } catch (error) {
        console.error(error);
        return res.status(500).json({ mensaje: "Error en el servidor al eliminar" });
    }
};

exports.filtroEntidadesPermitidas = filtroEntidadesPermitidas;
exports.puedeRegistrarTiposVendedor = puedeRegistrarTiposVendedor;

