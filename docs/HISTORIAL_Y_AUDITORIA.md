# Etapa 1: protección del historial y auditoría

Implementación: 21 de octubre de 2026.

Actualización del 22 de octubre de 2026: gestión central en **Servicios**, con menú «…», archivo de expedientes completos y papelera recuperable. Véase [SERVICIOS.md](SERVICIOS.md).

## Comportamiento visible

- En **Servicios**, cada fila tiene un menú **…** con Ver expediente y las acciones permitidas. El historial de cotizaciones también utiliza «…», con acceso a Gestionar servicio.
- Archivar, eliminar y restaurar requieren un motivo de 5 a 500 caracteres.
- Archivar conserva el expediente completo, incluso si tiene operaciones y documentos. Las cotizaciones sin derivados pueden enviarse a una papelera recuperable. No existe borrado físico en cascada.
- Los archivos salen del listado activo de cotizaciones y de las prioridades de Inicio. Los documentos y los importes históricos siguen disponibles en sus módulos, BI y cuentas por cobrar. Las cotizaciones archivadas o en papelera no pueden editarse ni generar nuevas operaciones.
- ADMIN puede gestionar archivos y papelera en **Servicios** y consultar auditoría en **Historial y auditoría**.
- El endpoint DELETE anterior responde 409 y no modifica datos.

## Alcance de la auditoría

Registra creaciones y modificaciones del flujo: cotizaciones, operaciones, guías, preliquidaciones y facturas. Incluye las actualizaciones internas de documentos y los cambios de estado de envío a SUNAT.

Cada evento conserva módulo, identificador, referencia, fecha, identidad del usuario autenticado, acción y valores anteriores/nuevos. Las tareas ejecutadas sin sesión se identifican como Sistema. Archivar, eliminar y restaurar conservan además el motivo.

No copia contraseñas, XML/CDR en base64, firmas ni la lista técnica de intentos SUNAT. Los XML y CDR originales siguen almacenados en sus documentos. No reconstruye cambios anteriores a la fecha de implementación. Los catálogos de entidades, contactos, personal, conductores y unidades no forman parte de esta primera auditoría.

## Garantías de persistencia

El cambio del documento y su evento se guardan en una transacción MongoDB. Si falla la auditoría, se revierte el cambio. Se requiere un replica set o clúster con soporte de transacciones, como MongoDB Atlas; no se degrada a escrituras sin auditoría.

Las reservas condicionales de envío a SUNAT se confirman antes de la llamada externa. Una transacción nunca reintenta una llamada a SUNAT. Los guardados de documentos usan control de versiones para detectar ediciones obsoletas.

Enviar a papelera y crear una operación escriben sobre la misma cotización dentro de sus transacciones: no pueden dejar una operación vinculada a una cotización eliminada por una carrera concurrente. Archivar un expediente ya existente conserva sus operaciones.

Los modelos principales bloquean `deleteOne`, `deleteMany` y `findOneAndDelete`. El servicio antiguo de borrado en cascada también queda deshabilitado. La aplicación no expone edición ni borrado de eventos de auditoría. Esto no impide que un administrador de la base de datos altere directamente sus colecciones.

## API

| Ruta | Permiso | Uso |
|---|---|---|
| `GET /api/auditoria?modulo=...&registro=...&antes=...` | `AUDITORIA_VER` | Página de 30 eventos; devuelve cursor `siguiente`. |
| `GET /api/auditoria/:id` | `AUDITORIA_VER` | Cambios anteriores/nuevos de un evento. |
| `GET /api/historial/cotizaciones-archivadas?antes=...` | `AUDITORIA_VER` | Página de 30 cotizaciones archivadas. |
| `POST /api/cotizaciones/:id/archivar` | `COTIZACIONES_ELIMINAR` | JSON `{ "motivo": "..." }`. |
| `POST /api/cotizaciones/:id/restaurar` | `COTIZACIONES_ELIMINAR` | JSON `{ "motivo": "..." }`. |

Ambos permisos están disponibles únicamente para ADMIN. Se conserva el nombre del permiso de eliminación por compatibilidad, aunque ahora habilita archivo/restauración. Las fechas de la pantalla se muestran en `America/Lima`.

## Verificación

```sh
npm test
npm run test:historial
```

La segunda orden inicia un replica set MongoDB temporal, ejecuta pruebas de integración y lo detiene. No carga `MONGO_URI` ni conecta a la base real. La primera ejecución descarga MongoDB en `.cache/mongodb-test/` y requiere acceso a Internet. La dependencia de pruebas está en `devDependencies`.

Las pruebas incluyen reversión ante fallo de auditoría, archivo/restauración, bloqueo de papelera por cada tipo de dependencia, permisos HTTP, reserva simultánea de comprobantes, concurrencia entre papelera y creación de operaciones y conservación de importes financieros al archivar.

Para usar la interfaz actualizada, reiniciar el proceso Node y recargar el navegador. No se requiere migración de datos: la ausencia del campo `archivada` se interpreta como registro activo.

## Demostración local

`node scripts/vistaPreviaHistorial.js` abre una instancia temporal en `http://127.0.0.1:3099`, con datos ficticios y un administrador de demostración. Su autenticación automática existe únicamente en ese servidor local de demostración. El servidor normal no utiliza este script. Detenerlo con Ctrl+C elimina la base temporal. La captura de referencia está en `output/historial/etapa-1-auditoria.png`.
