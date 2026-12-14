# Guías y facturas emitidas en SUNAT

Actualización: 10 de diciembre de 2026.

Permite adjuntar al servicio de una cotización las guías de remisión y facturas emitidas **fuera de LoginWorld** (portal SOL de SUNAT u otro emisor). El documento queda vinculado a la cotización y se consulta desde su expediente.

## Dónde está

Servicios → «…» → **Ver expediente**:

- Pestaña **Guía de transportista** → apartado *Guías de remisión adjuntadas* (GRE transportista o GRE remitente).
- Pestaña **Factura** → apartado *Facturas adjuntadas*.

Los contadores de las pestañas, las tarjetas del Resumen y la columna Documentos de la tabla incluyen los documentos adjuntados. La búsqueda de Servicios encuentra el expediente por el número del comprobante (por ejemplo `E001-118`).

## Qué se registra

| Campo | Regla |
|---|---|
| Tipo | `FACTURA`, `GRE_TRANSPORTISTA` o `GRE_REMITENTE`. |
| Serie | 4 caracteres. Factura: empieza con F o E (`E001`). Guía: T, V o E (`EG01`, `V001`). |
| Correlativo | 1 a 8 dígitos; se guarda sin ceros a la izquierda (`E001-00000118` → `E001-118`). |
| Fecha de emisión | AAAA-MM-DD, no futura (hora de Lima). |
| RUC del emisor | Validado con dígito verificador. Se propone el RUC de la empresa; para una guía remitente emitida por el cliente se cambia. |
| Moneda e importe | Solo facturas. PEN o USD. |
| PDF | Obligatorio, máximo 5 MB. Se comprueba que sea un PDF real. |
| XML | Opcional, máximo 2 MB. Si se adjunta, la pantalla completa los datos y el servidor verifica que número, RUC, fecha, tipo (catálogo 01: 01, 09, 31), total y moneda coincidan. Se marca «XML verificado». |

Un mismo comprobante (tipo + RUC emisor + número) solo puede estar vigente una vez en todo el sistema.

## Reglas

- No se adjuntan documentos a servicios archivados ni en papelera. La comprobación se hace dentro de la transacción.
- Un documento vigente cuenta como derivado: la cotización ya no puede enviarse a papelera, solo archivarse.
- Los documentos no se editan ni se borran. Si se subió mal, se **retira** con un motivo (5 a 500 caracteres) y se vuelve a subir. El archivo y el registro se conservan; los retirados se ven plegados en el apartado.
- Retirar no anula el comprobante ante SUNAT.
- Cada alta y retiro queda en Historial y auditoría, módulo **Documentos SUNAT**. Los archivos no se copian a la auditoría.

## Permisos

| Acción | Facturas | Guías |
|---|---|---|
| Ver y descargar | `FACTURACION_VER` | ADMIN, DEVELOPER o JEFE_OPERACIONES (mismo criterio que la pestaña de guías) |
| Subir y retirar | `FACTURACION_GESTIONAR` (ADMIN, FINANZAS) | ADMIN, DEVELOPER o JEFE_OPERACIONES |

## API

| Método y ruta | Uso |
|---|---|
| `POST /api/servicios/:id/documentos-sunat` | Adjunta un documento a la cotización `:id`. Cuerpo JSON con `tipo, serie, correlativo, fecha_emision, emisor_ruc, emisor_razon_social?, moneda?, total?, observaciones?, pdf: { nombre, base64 }, xml?: { nombre, base64 }`. Límite del cuerpo: 12 MB. |
| `GET /api/servicios/:id` | El expediente incluye `secciones.documentos_sunat.guias` y `.facturas` (`permitido`, `puede_subir`, `total`, `registros`). |
| `GET /api/documentos-sunat/:id/archivo/pdf` | Abre el PDF (`?descargar=1` para descargarlo). |
| `GET /api/documentos-sunat/:id/archivo/xml` | Descarga el XML. |
| `POST /api/documentos-sunat/:id/retirar` | Retira con `{ "motivo": "..." }`. |

## Archivos

- `src/models/documentoSunatModel.js` (colección `documentos_sunat`)
- `src/services/documentoSunatService.js` (validación de datos, PDF y XML; permisos)
- `src/controllers/documentoSunatController.js`
- `public/js/29-sunat-documents.js`, `public/css/26-sunat-documents.css`
- Pruebas: `tests/documentoSunatService.test.js` (`npm test`) y `tests/documentoSunat.integration.test.js` (`npm run test:historial`).

Reiniciar el servidor para crear el índice único y recargar el navegador.
