const mongoose = require("mongoose");

const Entidad = require("../models/entidadModel");
const Solicitante = require("../models/solicitanteModel");


function texto(valor) {
    return String(valor ?? "").trim();
}

function esVendedor(usuario) {
    return usuario?.rol === "VENDEDOR";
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
                ? texto(body.dni) || undefined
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


async function validarCliente(clienteId, usuario) {
    if (!mongoose.isValidObjectId(clienteId)) {
        const error = new Error("Seleccione una razón social válida");
        error.status = 400;
        throw error;
    }

    const filtro = { _id: clienteId };
    if (esVendedor(usuario)) filtro.creado_por = usuario._id;

    const cliente = await Entidad.findOne(filtro)
        .select("_id razon_social tipo");

    if (!cliente) {
        const error = new Error(
            esVendedor(usuario)
                ? "El cliente seleccionado no pertenece a su cartera"
                : "La razón social seleccionada no existe"
        );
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

async function filtroSolicitantesPermitidos(usuario, filtro = {}) {
    if (!esVendedor(usuario)) return filtro;

    const clientes = await Entidad.find({
        tipo: "CLIENTE",
        creado_por: usuario._id
    }).distinct("_id");

    if (
        filtro.cliente &&
        !clientes.some((id) => String(id) === String(filtro.cliente))
    ) {
        return { ...filtro, cliente: { $in: [] } };
    }

    if (filtro.cliente) return filtro;

    return { ...filtro, cliente: { $in: clientes } };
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

        await validarCliente(datos.cliente, req.usuario);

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

        const filtroPermitido = await filtroSolicitantesPermitidos(
            req.usuario,
            filtro
        );
        const solicitantes = await Solicitante.find(filtroPermitido)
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

        const filtro = await filtroSolicitantesPermitidos(req.usuario, {
            _id: req.params.id
        });
        const solicitante = await Solicitante.findOne(filtro)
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

        const filtro = await filtroSolicitantesPermitidos(req.usuario, {
            _id: req.params.id
        });
        const actual = await Solicitante.findOne(filtro);

        if (!actual) {
            return res.status(404).json({
                mensaje: "Solicitante no encontrado"
            });
        }

        const datos = datosSolicitante(
            req.body,
            actual.toObject()
        );

        await validarCliente(datos.cliente, req.usuario);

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

        const filtro = await filtroSolicitantesPermitidos(req.usuario, {
            _id: req.params.id
        });
        const eliminado = await Solicitante.findOneAndDelete(filtro);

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

exports.datosSolicitante = datosSolicitante;
exports.filtroSolicitantesPermitidos = filtroSolicitantesPermitidos;
