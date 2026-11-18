# Etapa 2: preparación y aprobación independientes

Implementación: 22 de octubre de 2026.

## Flujo

`BORRADOR → PENDIENTE → APROBADA`

El revisor puede pasar una pendiente a `OBSERVADA`, con motivo. El preparador corrige la observada y vuelve a enviarla a revisión. Una aprobada sin factura puede reabrirse a borrador, con permiso y motivo. Cualquier factura vinculada, incluso en borrador, impide editar o reabrir su preliquidación.

No se cambia el estado desde el formulario. Las acciones están en el menú **…** del listado de Preliquidación: Ver detalle, Enviar a revisión, Aprobar, Observar o Reabrir para corregir. La confirmación muestra revisión, importes, preparador, ajustes y notas.

Si la operación tiene incidencias o una nota operativa, tanto quien envía a revisión como quien aprueba debe abrir el detalle flotante y confirmar su lectura. La confirmación se guarda por usuario, revisión y contenido operativo; un cambio en las incidencias o nota exige leer de nuevo. Se permite guardar el borrador sin esa confirmación.

## Responsabilidades

| Rol | Preparar, corregir y enviar | Aprobar / observar | Reabrir sin factura |
|---|---|---|---|
| OPERACIONES | Sí | No | No |
| JEFE_OPERACIONES | Sí | Sí, si no participó en la preparación | Sí |
| ADMIN | Sí | Sí, incluso documentos propios | Sí |
| VENDEDOR | No | No | No |

Los permisos nuevos son `PRELIQUIDACIONES_APROBAR` y `PRELIQUIDACIONES_REABRIR`. Se conserva `PRELIQUIDACIONES_GESTIONAR` para preparar y enviar.

ADMIN puede aprobar u observar sus propios documentos, incluso si los creó o modificó. Para JEFE_OPERACIONES, la prohibición de aprobar lo propio incluye al creador y a todos los usuarios que guardaron modificaciones del documento. Enviar un borrador sin modificar sus importes no convierte al remitente en un editor. La excepción de ADMIN conserva las comprobaciones de estado, versión, factura vinculada y auditoría.

El responsable se toma de la sesión al crear y se conserva. La API obtiene también de la sesión a quien presenta, revisa o aprueba; no acepta identidades ni metadatos de aprobación enviados por el formulario.

## Versiones y protección económica

- Guardar cambios incrementa la revisión económica y conserva la lista de preparadores.
- Mientras está pendiente o aprobada, la preliquidación no admite edición directa.
- Cada modificación o transición requiere `version`, obtenida al consultar el documento. Una versión desactualizada devuelve 409 y obliga a revisar de nuevo.
- La aprobación conserva usuario, fecha y revisión aprobada. Aprobar no vuelve a leer ni reemplaza los importes con los de una cotización que cambió después de la preparación.
- Reabrir retira la aprobación actual; los eventos anteriores permanecen en auditoría.
- Generar una factura vuelve a comprobar la aprobación y la versión de la preliquidación dentro de una transacción. Guarda `version_preliquidacion` y `revision_preliquidacion` como referencias.
- Facturar y reabrir escriben sobre la misma preliquidación. Una carrera no puede dejar una factura vinculada a una revisión sin aprobación vigente.
- El cambio y su auditoría se confirman juntos; si la auditoría falla, se revierte el cambio.

Las aprobaciones anteriores a esta implementación se conservan sin atribuirles una nueva validación. Su facturación mantiene compatibilidad con el estado APROBADA histórico. Si se reabren, se incorporan al flujo nuevo y requieren otra aprobación. No se ejecuta una migración sobre la base real.

## API

| Método y ruta | Uso |
|---|---|
| `POST /api/preliquidaciones` | Crea BORRADOR. Recibe operación, ajustes y observaciones. |
| `PUT /api/preliquidaciones/:id` | Guarda cambios de borrador/observada. Recibe `version`, ajustes y observaciones. |
| `POST /api/preliquidaciones/:id/confirmar-lectura-operativa` | Registra la lectura del usuario autenticado. Recibe `version` y `huella` del contenido mostrado. |
| `POST /api/preliquidaciones/:id/presentar` | Envía a PENDIENTE con `version`. |
| `POST /api/preliquidaciones/:id/aprobar` | Aprueba con `version` y comentario opcional. |
| `POST /api/preliquidaciones/:id/observar` | Observa con `version` y `motivo` de 5 a 500 caracteres. |
| `POST /api/preliquidaciones/:id/reabrir` | Reabre con `version` y `motivo` de 5 a 500 caracteres. |

Las consultas incluyen las acciones disponibles según usuario, estado y existencia de factura. La API las vuelve a validar al ejecutar la solicitud. Los eventos de auditoría son CREAR, MODIFICAR, PRESENTAR, APROBAR, OBSERVAR y REABRIR.

## Verificación

`npm test` incluye permisos, versión, campos protegidos y validación de ajustes. `npm run test:historial` ejecuta también las pruebas de esta etapa en MongoDB temporal: API, autoaprobación, observación/corrección, reapertura, factura vinculada, versiones obsoletas, concurrencia y reversión ante fallo de auditoría. No envía documentos a SUNAT ni conecta a la base real.

La demostración en `node scripts/vistaPreviaHistorial.js` agrega ejemplos ficticios pendientes, observados y aprobados. Reiniciar el servidor habitual y recargar el navegador permite recibir los permisos y las pantallas actualizados.
