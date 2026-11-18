const mongoose = require("mongoose");
const {
    passwordEstaProtegido,
    protegerPassword
} = require("../services/passwordService");

// Definimos la estructura del usuario en la base de datos
const userSchema = new mongoose.Schema(
    {
        nombre: {
            type: String,
            trim: true,
            default: ""
        },
        email: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            lowercase: true,
            index: true
        },
        pass: {
            type: String,
            required: true,
            select: false
        },
        rol: {
            type: String,
            enum: ["DEVELOPER", "ADMIN", "JEFE_OPERACIONES", "VENDEDOR", "OPERACIONES", "FINANZAS"],
            default: "VENDEDOR",
            uppercase: true,
            index: true
        },
        activo: {
            type: Boolean,
            default: true,
            index: true
        },
        ultimo_acceso: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

userSchema.pre("save", async function protegerPasswordAntesDeGuardar() {
    if (!this.isModified("pass") || passwordEstaProtegido(this.pass)) return;
    this.pass = await protegerPassword(this.pass);
});

// "User" será el nombre de la colección en MongoDB
module.exports = mongoose.models.User || mongoose.model("User", userSchema);
