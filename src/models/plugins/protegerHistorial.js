module.exports = function protegerHistorial(schema) {
  schema.set("optimisticConcurrency", true);
  for (const operacion of ["deleteOne", "deleteMany", "findOneAndDelete"]) {
    schema.pre(operacion, { query: true, document: true }, function () {
      throw Object.assign(new Error("El historial comercial y operativo no se elimina físicamente. Utilice Servicios para archivar o enviar cotizaciones sin derivados a papelera."), { status: 409 });
    });
  }
};
