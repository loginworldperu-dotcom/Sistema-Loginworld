const mongoose = require("mongoose");

const correlativoSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      required: true,
    },

    valor: {
      type: Number,
      min: 0,
      default: 0,
      required: true,
    },
  },
  {
    collection: "correlativos",
    timestamps: true,
  }
);

module.exports =
  mongoose.models.Correlativo ||
  mongoose.model("Correlativo", correlativoSchema);
