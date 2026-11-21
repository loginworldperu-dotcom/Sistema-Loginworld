# Módulo provisional de eliminación definitiva

Solicitado expresamente por el usuario. Incluye también cobros, pagos, sustentos e historial vinculado. No usa papelera. Es independiente de Servicios y no modifica las protecciones de los modelos habituales.

## Uso

Con una cuenta `DEVELOPER`, abra localmente `/provisional/`. La tabla incluye todos los estados, archivados, papelera, cotizaciones antiguas sin orden y operaciones sin cotización existente. Reconoce enlaces antiguos guardados como texto, estados de cierre históricos y documentos ligados mediante operación o preliquidación. Los números antiguos solo se usan cuando el documento carece de enlace a cotización; un enlace ambiguo a otro expediente bloquea la eliminación.

El acceso real exige una cuenta `DEVELOPER` y se abre localmente en `/provisional/`. La carpeta completa está excluida por `.gcloudignore`, por lo que la herramienta y sus rutas no se publican en Cloud Run.

**Eliminar servicio** abre una revisión con conteos de cotizaciones, operaciones/tracking, guías, preliquidaciones, facturas, cuentas, cobros, pagos y eventos de historial. Escriba la frase exacta mostrada y confirme. La revisión vence en 90 segundos, es de un solo uso y se invalida si cambió el expediente.

**Reiniciar desde LWD0001** pone en cero exclusivamente el correlativo `orden_servicio`. Antes de habilitarse comprueba que no exista ninguna referencia LWD en cotizaciones, operaciones, guías, preliquidaciones, facturas o cuentas. Si queda al menos una, bloquea el reinicio para impedir códigos duplicados. La próxima asignación será `LWD0001`.

La eliminación es local: no anula comprobantes en SUNAT, no devuelve ni transfiere dinero y no elimina respaldos externos o descargas previas. Los sustentos almacenados en los movimientos y los XML/CDR almacenados en documentos desaparecen con sus registros. Los clientes, proveedores, usuarios y correlativos compartidos se conservan. No se renumeran comprobantes.

## Aislamiento

- La API exige sesión ADMIN, un contexto temporal del módulo y una revisión para el servicio específico. El contexto solo vive en memoria; se revoca al abandonar u ocultar la página, al abrir otro contexto del mismo usuario y tras 15 minutos de inactividad. El resto de las pantallas no recibe claves ni botones de eliminación definitiva.
- Todos los registros se borran en una sola transacción MongoDB con lectura snapshot y confirmación majority. Un error revierte el conjunto.
- Los envíos a SUNAT en curso bloquean el borrado. No se cambia el estado fiscal externo.
- La aplicación actual ejecuta un solo proceso Node. El middleware exige que no haya solicitudes HTTP normales activas (si hay alguna, pide reintentar) y bloquea nuevas solicitudes durante el borrado. Incluye GET porque algunas consultas antiguas asignan números de orden. No ejecutar esta herramienta simultáneamente con importaciones directas a MongoDB u otras instancias del servidor; esos escritores no atraviesan el middleware de esta instancia.
- El `.env` local puede apuntar a la misma base que producción. En ese caso, tanto la eliminación como el reinicio del correlativo cambian inmediatamente los datos visibles en línea aunque las pantallas provisionales solo existan localmente. Realice estas acciones únicamente en una ventana sin usuarios y con respaldo verificado.
- No se crean colecciones, migraciones, flags de base ni campos nuevos. La excepción de borrado físico usa exclusivamente las colecciones ya existentes desde esta carpeta. Los hooks normales siguen rechazando eliminación física fuera de aquí.

## Retirada completa cuando el usuario lo indique

1. Retirar los bloques delimitados `INICIO PROVISIONAL` / `FIN PROVISIONAL` de `src/app.js` y `public/js/01-auth-navigation.js`.
2. En `scripts/probarHistorial.js`, retirar el bloque provisional y `...pruebasProvisionales` de los argumentos del runner.
3. Eliminar esta carpeta `provisional/`, que contiene toda la lógica, interfaz, documentación y pruebas del módulo.
4. Reiniciar Node y recargar la interfaz. Los contextos en memoria desaparecen y no queda API, acceso de menú, esquema ni configuración del módulo.

La retirada no recupera servicios ya borrados ni borra versiones del código o copias de seguridad externas. No se elimina automáticamente el módulo hasta que el usuario lo indique.

## Verificación

`npm run test:historial` incorpora las pruebas de esta carpeta y usa únicamente la réplica MongoDB temporal del runner. Las pruebas de borrado usan fixtures descartables; nunca se ejecuta una eliminación real al implementar o revisar la pantalla.
