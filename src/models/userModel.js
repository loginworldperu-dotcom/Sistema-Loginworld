const mongoose = require("mongoose");

// Definimos la estructura del usuario en la base de datos
const userSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true },
    pass: { type: String, required: true },
    rol: { type: String, enum: ["ADMIN", "OPERACIONES"], default: "OPERACIONES" }
});

// "User" será el nombre de la colección en MongoDB
module.exports = mongoose.model("User", userSchema);
