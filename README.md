# Sistema Loginworld

Aplicación interna de logística desarrollada con Node.js, Express y MongoDB. `server.js` inicia el servidor; `src/app.js` configura Express y monta la API.

## Mapa del proyecto

| Ruta | Contenido |
|---|---|
| `src/Routes/` | Rutas de la API. Se conserva la mayúscula existente porque los imports del proyecto dependen de ella. |
| `src/controllers/` | Controladores HTTP por módulo. |
| `src/models/` | Esquemas y modelos de MongoDB. |
| `src/services/` | Reglas de negocio, documentos PDF y servicios SUNAT. |
| `src/middlewares/` | Autenticación y autorización de solicitudes. |
| `public/` | Interfaz web y recursos estáticos. `js/` y `css/` están divididos por módulo y se cargan en el orden indicado en `index.html`. |
| `scripts/` | Alta inicial de usuarios y generación de documentos de demostración. |
| `tests/` | Pruebas automatizadas con `node:test`. |
| `docs/CONTEXTO_DEL_SISTEMA.md` | Mapa funcional y técnico del sistema. |
| `docs/SUNAT.md` | Configuración y operación de la integración SUNAT. |
| `docs/NUBEFACT.md` | Configuración, operación y paso a producción de Nubefact. |
| `docs/auditorias/` | Informes de revisión, ordenados por fecha. |
| `audit/sunat-2026-09-28/` | Reglas descargadas, fixtures de prueba y reproducciones de auditoría. Los XML fixture están marcados como no enviar. |
| `output/pdf/` | PDFs de demostración y su vista previa. |
| `legacy/` | Fragmentos históricos conservados fuera del código activo. |

## Comandos

Ejecutar desde esta carpeta:

```sh
npm start
npm test
npm run test:historial
npm run users:create
npm run generate:invoice-demo
npm run generate:guide-demo
```

## Publicación en Internet

La preparación y los enlaces para desplegar el sistema en Google Cloud Run están en [docs/DESPLIEGUE_CLOUD_RUN.md](docs/DESPLIEGUE_CLOUD_RUN.md). Los secretos de MongoDB, autenticación y SUNAT no deben incluirse en la imagen; en producción se cargan desde Secret Manager.

## Gestión de usuarios

El administrador puede abrir **Mantenimiento → Gestión de usuarios** para listar,
crear, editar y eliminar cuentas. Allí puede cambiar el nombre, correo, rol,
estado y contraseña. Al editar, dejar la contraseña vacía conserva la actual.
La eliminación borra el usuario de la colección `users`; los registros históricos
que lo referencian permanecen. No se permite eliminar la cuenta propia ni dejar
al sistema sin un administrador activo. Los otros roles no pueden acceder a las
rutas `/api/usuarios`.

`npm run users:create` es un script de provisionamiento inicial: si se vuelve a
ejecutar, recrea las cuentas de jefe de operaciones y vendedor que falten y
restablece sus roles y su estado activo.

La configuración local va en `.env`. No se deben guardar credenciales, certificados ni archivos `.env` en Git.

La protección del historial, la auditoría y las pruebas con MongoDB temporal se describen en [docs/HISTORIAL_Y_AUDITORIA.md](docs/HISTORIAL_Y_AUDITORIA.md).

La tabla central de Servicios, su menú de acciones y la papelera recuperable se describen en [docs/SERVICIOS.md](docs/SERVICIOS.md).

La preparación, revisión y aprobación independientes de preliquidaciones se describen en [docs/APROBACIONES_PRELIQUIDACION.md](docs/APROBACIONES_PRELIQUIDACION.md).

El registro de cobros, sustentos, reversiones y saldo real se describe en [docs/COBROS.md](docs/COBROS.md).

Las cuentas por pagar, comprobantes y pagos a proveedores se describen en [docs/PAGOS_PROVEEDORES.md](docs/PAGOS_PROVEEDORES.md).

El resultado aprobado, los saldos y los vencimientos consolidados por servicio se describen en [docs/RESUMEN_FINANCIERO.md](docs/RESUMEN_FINANCIERO.md).
