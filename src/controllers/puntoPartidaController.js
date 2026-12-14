const mongoose = require("mongoose");

const PuntoPartida = require("../models/puntoPartidaModel");

function texto(valor) {
    return String(valor ?? "").trim();
}

function responderError(res, error) {
    if (error?.code === 11000) {
        return res.status(409).json({
            mensaje: "Ese punto de partida ya está registrado."
        });
    }

    return res.status(error.status || 400).json({
        mensaje: error.message || "No fue posible completar la operación."
    });
}

exports.guardar = async (req, res) => {
    try {
        const id = req.params.id;
        if (id && !mongoose.isValidObjectId(id)) {
            return res.status(400).json({
                mensaje: "El identificador del punto de partida no es válido."
            });
        }

        const nombre = texto(req.body?.nombre);

        if (!nombre) {
            return res.status(400).json({
                mensaje: "Ingrese el nombre o dirección del punto de partida."
            });
        }

        if (nombre.length > 250) {
            return res.status(400).json({
                mensaje: "El punto de partida no puede superar los 250 caracteres."
            });
        }

        const puntoPartida = id
            ? await PuntoPartida.findByIdAndUpdate(id, { nombre }, { new: true, runValidators: true })
            : await PuntoPartida.create({ nombre });

        if (!puntoPartida) {
            return res.status(404).json({
                mensaje: "Punto de partida no encontrado."
            });
        }

        return res.status(id ? 200 : 201).json({
            mensaje: id ? "Punto de partida actualizado correctamente." : "Punto de partida registrado correctamente.",
            punto_partida: puntoPartida
        });
    } catch (error) {
        console.error("Error al guardar punto de partida:", error.message);
        return responderError(res, error);
    }
};

exports.listar = async (_req, res) => {
    try {
        const puntosPartida = await PuntoPartida.find().sort({ nombre: 1 });
        return res.status(200).json(puntosPartida);
    } catch (error) {
        console.error("Error al listar puntos de partida:", error.message);
        return res.status(500).json({
            mensaje: "No fue posible cargar los puntos de partida."
        });
    }
};

exports.eliminar = async (req, res) => {
    try {
        if (!mongoose.isValidObjectId(req.params.id)) {
            return res.status(400).json({
                mensaje: "El identificador del punto de partida no es válido."
            });
        }

        const eliminado = await PuntoPartida.findByIdAndDelete(req.params.id);

        if (!eliminado) {
            return res.status(404).json({
                mensaje: "Punto de partida no encontrado."
            });
        }

        return res.status(200).json({
            mensaje: "Punto de partida eliminado correctamente."
        });
    } catch (error) {
        console.error("Error al eliminar punto de partida:", error.message);
        return responderError(res, error);
    }
};
