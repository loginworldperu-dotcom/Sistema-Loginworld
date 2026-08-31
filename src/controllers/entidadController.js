const Entidad = require("../models/entidadModel");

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

        const diasCredito = Number(req.body?.dias_credito || 0);

        if (!Number.isFinite(diasCredito) || diasCredito < 0) {
            return res.status(400).json({
                mensaje: "Los días de crédito no pueden ser negativos."
            });
        }

        const nuevaEntidad = new Entidad({
            documento,
            razon_social: razonSocial,
            direccion_fiscal: texto(req.body?.direccion_fiscal),
            tipo: tipos,
            dias_credito: diasCredito,
            cuenta_detraccion: texto(req.body?.cuenta_detraccion),
            cuentas_bancarias: normalizarCuentas(
                req.body?.cuentas_bancarias
            )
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

