# Tabla central de Servicios

Actualización: 22 de octubre de 2026.

## Ubicación y vistas

Menú principal → **Servicios**, debajo de Inicio. Reúne las cotizaciones y el avance de sus operaciones, guías, preliquidaciones y facturas. Incluye búsqueda por orden, cotización, cliente o tipo de servicio y paginación de 20 registros.

- **Activos:** servicios disponibles para el trabajo diario.
- **Archivados:** expedientes retirados de la lista principal que conservan sus documentos y estados.
- **Papelera:** cotizaciones retiradas por error o duplicidad, recuperables. Solo ADMIN la consulta.

No se agrega un estado de cancelación.

## Menú «…» por registro

| Acción | Condición | Efecto |
|---|---|---|
| Ver expediente | Tener acceso al servicio | Muestra la información comercial, todos los datos registrados en la operación (Tracking, conductor, unidad, documentos, incidencias, observaciones y facturación operativa) y el resumen de documentos derivados. |
| Archivar | ADMIN, servicio activo | Mueve el expediente a Archivados sin modificar operaciones, documentos, estados ni saldos. |
| Eliminar | ADMIN, cotización activa sin registros derivados | Envía a Papelera; no borra físicamente. |
| Restaurar | ADMIN, registro archivado o en papelera | Devuelve al listado activo con sus datos originales. |

Si existen operaciones, guías, preliquidaciones, facturas o documentos SUNAT adjuntados, Eliminar aparece deshabilitado y explica que debe usarse Archivar. El servidor vuelve a comprobar las dependencias dentro de una transacción, incluso si la pantalla está desactualizada.

Las acciones de gestión requieren un motivo de 5 a 500 caracteres y dejan auditoría. No se permite vaciar la papelera ni borrar documentos en cascada.

## Relación con los otros módulos

Archivar retira la cotización del listado activo de Cotizaciones y de las prioridades de Inicio. Los módulos operativos y documentales conservan sus registros. BI incluye los servicios archivados en sus importes históricos; las facturas y sus saldos siguen disponibles en Facturación y cuentas por cobrar.

Enviar a papelera retira una cotización sin derivados de los listados activos y del BI. Bloquea su edición y la creación de operaciones hasta restaurarla. El expediente se conserva completo y la asignación de orden no reutiliza números de registros en papelera.

## Acceso

`SERVICIOS_VER` permite consultar la tabla a ADMIN, JEFE_OPERACIONES, OPERACIONES y VENDEDOR. El vendedor solo consulta sus propias cotizaciones; no recibe números de factura cuando carece de `FACTURACION_VER`. Las respuestas no incluyen importes financieros ni costos. Archivar, eliminar y restaurar requieren `COTIZACIONES_ELIMINAR`, disponible actualmente para ADMIN.

## API

| Método y ruta | Uso |
|---|---|
| `GET /api/servicios?vista=activos&q=...&pagina=1` | Listado paginado. `vista` admite activos, archivados o papelera. |
| `GET /api/servicios/:id` | Expediente del servicio identificado por su cotización. |
| `POST /api/servicios/:id/archivar` | Archivar. |
| `POST /api/servicios/:id/desarchivar` | Restaurar un archivo. |
| `POST /api/servicios/:id/eliminar` | Enviar a papelera. |
| `POST /api/servicios/:id/recuperar` | Restaurar desde papelera. |
| `POST /api/servicios/:id/documentos-sunat` | Adjuntar una guía o factura emitida en SUNAT. Ver `DOCUMENTOS_SUNAT.md`. |

Los POST reciben `{ "motivo": "..." }`. La ruta DELETE histórica continúa bloqueada. Los endpoints anteriores de archivo/restauración siguen disponibles por compatibilidad.

## Validación y demostración

`npm test` ejecuta las pruebas unitarias y de servicios. `npm run test:historial` verifica transacciones y la API con una base MongoDB temporal, incluyendo papelera, propiedad de registros y conservación de facturas, saldos y BI tras archivar.

`node scripts/vistaPreviaHistorial.js` muestra datos ficticios en `http://127.0.0.1:3099`. No conecta a la base real. La captura de referencia está en `output/servicios/tabla-servicios-acciones.png`.

Reiniciar el servidor normal y recargar el navegador para aplicar esta versión. Los documentos anteriores sin `eliminada` o `archivada` se interpretan como activos.
