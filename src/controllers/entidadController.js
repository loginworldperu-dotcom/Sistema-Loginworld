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

exports.guardar = async (req, res) => {
    try {
        const documento = texto(req.body?.documento);
        const razonSocial = texto(req.body?.razon_social);
        const tipos = normalizarTipos(req.body?.tipo);

        if (!/^\d{11}$/.test(documento)) {
            return res.status(400).json({
                mensaje: "El RUC debe contener exactamente 11 dígitos."
            });
        }

        if (!razonSocial) {
            return res.status(400).json({
                mensaje: "La razón social es obligatoria."
            });
        }

        if (!tipos.length) {
            return res.status(400).json({
                mensaje: "Seleccione Cliente, Proveedor o Subproveedor."
            });
        }

        if (esVendedor(req.usuario) && !puedeRegistrarTiposVendedor(tipos)) {
            return res.status(403).json({
                mensaje: "El rol de ventas solo puede registrar clientes o proveedores."
            });
        }

        const condicionPagoSolicitada = texto(
            req.body?.condicion_pago
        ).toUpperCase();
        const condicionPago = tipos.includes("CLIENTE")
            ? condicionPagoSolicitada || "CONTADO"
            : "CONTADO";

        if (!["CONTADO", "CREDITO"].includes(condicionPago)) {
            return res.status(400).json({
                mensaje: "Seleccione una condición de pago válida."
            });
        }

        const diasCreditoSolicitados = Number(req.body?.dias_credito || 0);
        const diasCredito = condicionPago === "CREDITO"
            ? diasCreditoSolicitados
            : 0;

        if (
            !Number.isInteger(diasCredito) ||
            (condicionPago === "CREDITO" && diasCredito < 1)
        ) {
            return res.status(400).json({
                mensaje: "Ingrese una cantidad válida de días de crédito."
            });
        }

        const nuevaEntidad = new Entidad({
            documento,
            razon_social: razonSocial,
            direccion_fiscal: texto(req.body?.direccion_fiscal),
            tipo: tipos,
            condicion_pago: condicionPago,
            dias_credito: diasCredito,
            cuenta_detraccion: texto(req.body?.cuenta_detraccion),
            cuentas_bancarias: normalizarCuentas(
                req.body?.cuentas_bancarias
            ),
            creado_por: req.usuario?._id || null
        });

        const guardado = await nuevaEntidad.save();

        res.status(201).json({
            mensaje: "Entidad guardada con éxito.",
            entidad: guardado
        });
    } catch (error) {
        if (error?.code === 11000) {
            return res.status(409).json({
                mensaje: "Ya existe una entidad registrada con ese RUC."
            });
        }

        console.error("Error al guardar entidad:", error);
        res.status(400).json({
            mensaje: error.message || "No se pudo guardar la entidad."
        });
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

