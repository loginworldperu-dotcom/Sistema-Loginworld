const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const fuente = fs.readFileSync(
  path.join(__dirname, "..", "public", "js", "04-guides.js"),
  "utf8"
);

test("la guía conserva los campos necesarios y permite omitir bienes, vehículo y chofer", () => {
  const campos = [
    "gre_operacion",
    "gre_rem_numero",
    "gre_rem_motivo",
    "gre_rem_fecha_emision",
    "gre_rem_partida",
    "gre_rem_llegada",
    "gre_rem_destinatario_ruc",
    "gre_rem_destinatario_razon",
    "gre_rem_destinatario_direccion",
    "gre_rem_documento_tipo",
    "gre_rem_documento_numero",
    "gre_rem_carga_descripcion",
    "gre_rem_cantidad",
    "gre_rem_unidad",
    "gre_rem_peso",
    "gre_rem_contenedor",
    "gre_rem_precinto",
    "gre_rem_incluir_carga",
    "gre_tra_fecha_inicio",
    "gre_tra_incluir_vehiculo",
    "gre_tra_incluir_conductor",
    "gre_tra_transbordo",
    "gre_tra_retorno_vacio",
    "gre_tra_retorno_envases",
    "gre_tra_subcontratado",
    "gre_tra_pagador",
    "gre_tra_pagador_documento",
    "gre_tra_pagador_razon",
    "gre_tra_observaciones",
  ];

  campos.forEach((id) => {
    assert.match(fuente, new RegExp(`id=\\"${id}\\"`), `Falta el campo ${id}`);
  });
  assert.doesNotMatch(fuente, /id="gre_rem_observaciones"/);
  assert.match(fuente, /selectorUbigeoGuia\("partida"/);
  assert.match(fuente, /selectorUbigeoGuia\("llegada"/);
  assert.match(fuente, /gre_rem_\$\{tipo\}_departamento/);
  assert.match(fuente, /gre_rem_\$\{tipo\}_provincia/);
  assert.match(fuente, /gre_rem_\$\{tipo\}_distrito/);
  assert.match(fuente, /gre_rem_\$\{tipo\}_ubigeo/);
  assert.match(fuente, /gre_rem_\$\{tipo\}_local/);
  assert.match(fuente, /Actualizar formato/);
  assert.match(fuente, /function actualizarFormatoPdfGuia\(guiaId\)/);
  assert.match(fuente, /formato=v2&actualizar=1/);
});
