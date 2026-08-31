const mongoose = require("mongoose");

const Entidad = require("../models/entidadModel");
const Solicitante = require("../models/solicitanteModel");


function texto(valor) {
    return String(valor ?? "").trim();
}


function datosSolicitante(body = {}, anterior = {}) {
    return {
        cliente:
            body.cliente !== undefined
                ? body.cliente
                : anterior.cliente,
        nombre:
            body.nombre !== undefined
                ? texto(body.nombre)
                : anterior.nombre,
        dni:
            body.dni !== undefined
                ? texto(body.dni)
                : anterior.dni,
        telefono:
            body.telefono !== undefined
                ? texto(body.telefono)
                : anterior.telefono,
        correo:
            body.correo !== undefined
                ? texto(body.correo).toLowerCase()
                : anterior.correo
    };
}


async function validarCliente(clienteId) {
    if (!mongoose.isValidObjectId(clienteId)) {
        const error = new Error("Seleccione una razón social válida");
        error.status = 400;
        throw error;
    }

    const cliente = await Entidad.findById(clienteId)
        .select("_id razon_social tipo");

    if (!cliente) {
        const error = new Error("La razón social seleccionada no existe");
        error.status = 404;
        throw error;
    }

    if (!cliente.tipo?.includes("CLIENTE")) {
        const error = new Error(
            "La razón social seleccionada no está registrada como cliente"
        );
        error.status = 400;
        throw error;
    }

    return cliente;
}


function responderError(res, error) {
    if (error?.code === 11000) {
        return res.status(409).json({
            mensaje:
                "Ya existe un solicitante con ese DNI para la razón social seleccionada"
        });
    }

    return res.status(error.status || 400).json({
        mensaje: error.message || "No fue posible completar la operación"
    });
}


exports.guardar = async (req, res) => {
    try {
        const datos = datosSolicitante(req.body);

        await validarCliente(datos.cliente);

        const guardado = await Solicitante.create(datos);
        await guardado.populate("cliente", "documento razon_social");

        return res.status(201).json({
            mensaje: "Solicitante registrado correctamente",
            solicitante: guardado
        });
    } catch (error) {
        console.error("Error al guardar solicitante:", error.message);
        return responderError(res, error);
    }
};


exports.listar = async (req, res) => {
    try {
        const filtro = {};

        if (req.query.cliente) {
            if (!mongoose.isValidObjectId(req.query.cliente)) {
                return res.status(400).json({
                    mensaje: "El identificador del cliente no es válido"
                });
            }

            filtro.cliente = req.query.cliente;
        }

        const solicitantes = await Solicitante.find(filtro)
            .populate("cliente", "documento razon_social")
            .sort({ nombre: 1, createdAt: -1 });

        return res.status(200).json(solicitantes);
    } catch (error) {
        console.error("Error al listar solicitantes:", error.message);
        return responderError(res, error);
    }
};


exports.obtenerUno = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                mensaje: "El identificador del solicitante no es válido"
            });
        }

        const solicitante = await Solicitante.findById(req.params.id)
            .populate("cliente", "documento razon_social");

        if (!solicitante) {
            return res.status(404).json({
                mensaje: "Solicitante no encontrado"
            });
        }

        return res.status(200).json(solicitante);
    } catch (error) {
        console.error("Error al obtener solicitante:", error.message);
        return responderError(res, error);
    }
};


exports.actualizar = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                mensaje: "El identificador del solicitante no es válido"
            });
        }

        const actual = await Solicitante.findById(req.params.id);

        if (!actual) {
            return res.status(404).json({
                mensaje: "Solicitante no encontrado"
            });
        }

        const datos = datosSolicitante(
            req.body,
            actual.toObject()
        );

        await validarCliente(datos.cliente);

        actual.set(datos);
        await actual.save();
        await actual.populate("cliente", "documento razon_social");

        return res.status(200).json({
            mensaje: "Solicitante actualizado correctamente",
            solicitante: actual
        });
    } catch (error) {
        console.error("Error al actualizar solicitante:", error.message);
        return responderError(res, error);
    }
};


exports.eliminar = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                mensaje: "El identificador del solicitante no es válido"
            });
        }

        const eliminado = await Solicitante.findByIdAndDelete(
            req.params.id
        );

        if (!eliminado) {
            return res.status(404).json({
                mensaje: "Solicitante no encontrado"
            });
        }

        return res.status(200).json({
            mensaje: "Solicitante eliminado correctamente"
        });
    } catch (error) {
        console.error("Error al eliminar solicitante:", error.message);
        return responderError(res, error);
    }
};
