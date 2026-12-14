# LoginWorld — documento de contexto técnico y funcional

**Fecha de revisión:** 27 de septiembre de 2026  
**Uso:** entregar este archivo junto con el código a otro asistente para que pueda comprender el sistema y continuar su desarrollo.  
**Idioma del producto y del equipo:** español.  
**Seguridad:** este documento no contiene contraseñas, tokens, certificados ni valores privados.

## Instrucciones para el asistente que reciba este documento

Usa este archivo como mapa inicial del proyecto, no como sustituto del código. Antes de proponer o hacer cambios, inspecciona los archivos actuales y confirma que el comportamiento descrito siga vigente. Conserva los nombres de campos, estados y endpoints existentes. No presentes como terminada una integración que solo esté preparada en el código. Si una regla comercial no está definida, indícalo y pregunta antes de inventarla. Nunca solicites ni copies secretos a este documento, al código fuente o a Git.

## 1. Resumen

LoginWorld es una aplicación web interna para una empresa peruana de logística y transporte de carga. Administra el flujo comercial y operativo desde la cotización hasta la facturación, registra documentos de traslado, prepara comprobantes electrónicos, calcula indicadores y muestra cuentas por cobrar.

Es una aplicación monolítica: el servidor Express entrega la interfaz web estática y también expone una API JSON. MongoDB Atlas almacena los datos. El navegador implementa la interfaz con HTML, CSS y JavaScript sin framework de frontend ni paso de compilación.

El flujo central implementado es:

```text
Entidades y solicitantes
        ↓
Cotización (EN_NEGOCIACION → ACEPTADA o RECHAZADA)
        ↓ solo si está ACEPTADA
Operación (POR_REVISAR → EN_CURSO → FINALIZADA)
        ↓
Guía Remitente → GRE Transportista
        ↓ operación finalizada y documentos listos
Preliquidación (BORRADOR / PENDIENTE / OBSERVADA → APROBADA)
        ↓ preliquidación aprobada
Factura electrónica preparada → envío SUNAT → CDR/estado
        ↓
BI, resumen de servicios y reporte de ventas a crédito
```

Una cotización aceptada puede generar una sola operación. La operación conserva datos comerciales de referencia y acumula su seguimiento, transporte, fechas, documentos, incidencias y datos de facturación. La emisión de la factura requiere una preliquidación aprobada y que estén registradas la GRE Remitente y una GRE Transportista.

## 2. Aclaración sobre “agentes”

El código no contiene agentes autónomos de inteligencia artificial, herramientas de agentes ni orquestación multiagente. “Agentes” debe entenderse actualmente como **personas/usuarios que trabajan en el sistema**, representados por roles y referencias a `User` en registros como cotizaciones, operaciones, preliquidaciones y documentos.

Los roles configurados son `ADMIN`, `JEFE_OPERACIONES`, `VENDEDOR` y `OPERACIONES`. También existen registros de trabajadores, solicitantes, conductores y responsables. Un `Solicitante` es una persona de contacto del cliente; no es un agente de IA ni una cuenta de acceso.

## 3. Tecnologías y ejecución

- Node.js, JavaScript CommonJS; las dependencias exactas se resuelven con `package-lock.json`.
- Express `^5.2.1`, Mongoose `^9.6.1`, MongoDB Atlas y `dotenv`.
- PDF: `pdfkit`; códigos QR: `qrcode`.
- SUNAT/XML: `@xmldom/xmldom`, `xml-crypto`, `node-forge` y `adm-zip`.
- Pruebas: runner integrado `node:test` y `node:assert`.
- No hay script de build, sistema de migraciones, contenedores o configuración de CI identificados en la carpeta del proyecto.

La raíz de código revisada es la carpeta `Sistema Loginworld/` dentro del espacio de trabajo. Comandos previstos desde esa carpeta:

```bash
npm install
npm start
npm test
npm run users:create
```

El servidor lee `.env`, exige `MONGO_URI`, conecta a MongoDB antes de abrir el puerto HTTP y, si la conexión inicial falla, vuelve a intentarlo cada cinco segundos. El puerto es `PORT` o `3000` por defecto; escucha en `0.0.0.0`. La interfaz se sirve desde `public/` y la API usa el prefijo `/api`.

`npm run users:create` crea o actualiza las cuentas iniciales de jefe de operaciones y vendedor. Si una cuenta ya existe, conserva su contraseña, salvo que se invoque explícitamente con `--reset-existing`. Las claves temporales se imprimen en la salida de la consola cuando se crean o restablecen cuentas. El script **no** crea una cuenta `ADMIN`.

## 4. Arquitectura y carpetas

```text
server.js                         Arranque, conexión inicial y reintento
src/app.js                        Express, MongoDB, middleware y archivos estáticos
src/Routes/index.js               Montaje principal de endpoints de la API
src/Routes/*Routes.js             Rutas de trabajadores, solicitantes,
                                  conductores y unidades
src/middlewares/authMiddleware.js Autenticación Bearer y autorización por permiso
src/controllers/                  Validación HTTP y coordinación de modelos/servicios
src/models/                       Esquemas Mongoose y colecciones MongoDB
src/services/                     Reglas reutilizables, cálculos, PDF y SUNAT
public/index.html                 Interfaz y plantilla HTML
public/js/                        Scripts clásicos separados por módulo; se cargan en el orden de `index.html`
public/css/                       Estilos separados por área; los enlaces conservan la cascada original
scripts/                          Creación inicial de cuentas y documentos demo
tests/                            Pruebas unitarias/de servicios
docs/SUNAT.md                     Guía de configuración y uso de SUNAT
output/pdf/                       PDFs de demostración guardados en el proyecto
```

Patrón de solicitud: la interfaz llama a `/api/...`; `authMiddleware` valida la sesión y el permiso; el controlador valida y coordina el flujo; los modelos Mongoose persisten datos; los servicios contienen cálculos, normalización, generación de documentos o comunicación externa. Los endpoints protegidos requieren `Authorization: Bearer <token>`.

El navegador guarda token y datos básicos de sesión en `sessionStorage` con las claves `loginworld_token` y `loginworld_usuario`. El endpoint `/api/me` vuelve a consultar el usuario y sus permisos vigentes.

## 5. Módulos y reglas de negocio

### 5.1 Acceso y permisos

- Las contraseñas nuevas se procesan con `scrypt` y un salt aleatorio; el esquema no devuelve `pass` en las consultas ordinarias.
- Se conserva compatibilidad con contraseñas históricas en texto plano: al iniciar sesión con éxito, el hook del modelo las reemplaza por el formato scrypt.
- El token de sesión es un token firmado con HMAC-SHA256, con `sub`, `iat` y `exp`; dura ocho horas por defecto.
- El middleware valida token, existencia del usuario y `activo`; las rutas autorizan por permisos. Si se pasan varios permisos a `autorizar`, basta con tener uno de ellos.
- `ADMIN` tiene todos los permisos. `JEFE_OPERACIONES` y `OPERACIONES` tienen el mismo conjunto operativo. `VENDEDOR` tiene acceso comercial a cotizaciones y solicitantes, y puede consultar/crear entidades.
- La interfaz también oculta módulos según permisos, pero el control efectivo está en las rutas del servidor.

**Configuración crítica:** `AUTH_TOKEN_SECRET` debe ser persistente y estar definido en `.env`. Si no se define, el servicio genera un secreto aleatorio al cargarse, por lo que los tokens dejan de validarse al reiniciar el proceso.

No hay un endpoint de gestión de cuentas de usuario en el mapa de rutas, aunque existe el permiso `USUARIOS_GESTIONAR` y una sección de mantenimiento en la interfaz. La provisión disponible es el script `users:create`. `Trabajador` es un catálogo de personal, separado del modelo de autenticación `User`.

### 5.2 Entidades y datos maestros

- `Entidad`: empresa identificada por RUC; puede ser cliente, proveedor, subproveedor o más de uno. Guarda razón social, dirección, condición/días de crédito, cuenta de detracción y cuentas bancarias.
- `Solicitante`: contacto perteneciente a un cliente, único por combinación cliente + DNI.
- `Trabajador`: ficha de personal con nombres, DNI, teléfono, correo y cargo.
- `Conductor`: datos del conductor, documento único, licencia y proveedor opcional.
- `Unidad`: vehículo con placa única, carreta, tipo, marca/modelo, registro MTC, GPS y proveedor opcional.
- `PuntoPartida`: lista de nombres de puntos de partida, con nombre único.
- Consulta de RUC: el servidor valida el dígito verificador y consulta según el prefijo. Los RUC `10` y `20` se consultan en ConsultadeRUC.pe (requiere token) y autocompletan razón social, dirección, fecha de inicio y actividades económicas cuando el proveedor las informa. Para otros prefijos, los datos se ingresan manualmente.

### 5.3 Cotizaciones

`Cotizacion` se almacena en la colección `cotizaciones`. Vincula vendedor, cliente, solicitante, proveedor sugerido, condiciones comerciales, fecha, servicio/carga, ruta, importes, estado y observaciones. Tiene número `COT-AAAAMMDD-<sufijo>` y correlativo de orden de servicio `LWD####` (mínimo cuatro dígitos), generado mediante `ordenServicioService` y `correlativos`.

Estados del modelo: `EN_NEGOCIACION`, `ACEPTADA`, `RECHAZADA`. La API vuelve a calcular/normalizar valores en el servidor. La cotización incluye IGV, totales, detracciones registradas, comisión y margen. El detalle de carga suelta normaliza tipo y unidades, convierte toneladas métricas a kilogramos y calcula volumen en m³ si están presentes las tres dimensiones. Las dimensiones pueden omitirse; si se ingresa alguna, deben estar completas.

**Varios contenedores o vehículos (servicio y carga):** `servicio.contenedores` guarda filas `{ tamano, modelo, cantidad }` cuando el tipo es `CONTENEDOR`; `servicio.unidades_carga` guarda filas `{ tipo_unidad, cantidad }` (vehículos) cuando es `CARGA_SUELTA`. `servicio.total_unidades` suma las cantidades. `tamano_contenedor` y `modelo_contenedor` se conservan con la primera fila por compatibilidad; las cotizaciones anteriores de un contenedor se leen como una fila y las de carga suelta sin unidades como un vehículo. La normalización está en `src/services/unidadesCargaService.js`.

Al borrar una cotización, `cotizacionCascadeService` elimina primero las facturas, guías, preliquidaciones y operaciones correlacionadas, y después la cotización. Es una operación que borra datos derivados y debe tratarse con cuidado.

### 5.4 Operaciones

`Operacion` representa la ejecución logística y se guarda por compatibilidad en la colección Mongo `servicios`. Una cotización aceptada puede tener como máximo una operación. Guarda proveedor/responsable, snapshot de datos cotizados, subproveedor, conductor, unidad, fechas, trazabilidad, horas extra, incidencias, observaciones, documentos y campos reservados para finanzas.

**Proveedores por contenedor/unidad:** `asignaciones_unidades` tiene una fila por contenedor o vehículo cotizado (`tipo`, `referencia`, `descripcion`, `contenedor_numero`, `proveedor`, `proveedor_nombre`, `proveedor_ruc`, `placa`, `conductor_nombre`). Cada fila puede tener un proveedor distinto (validado como `PROVEEDOR`); si no se indica, se usa el proveedor principal. Si no se envía la lista al crear, el servidor la genera desde la cotización. Cada fila tiene además `costo` (monto acordado sin IGV). `proveedor` sigue siendo el proveedor principal (el de la cotización); las guías siguen usándolo.

**Reparto en preliquidación y pagos:** si alguna fila tiene `costo > 0`, la preliquidación guarda `costos_proveedores` (por proveedor: `costo_base` = suma de sus filas, `cargos`, `descuentos`, `costo_final`) y `datos_base.costo_cotizado` pasa a ser esa suma (`costo_por_unidades = true`; el subtotal de la cotización queda en `datos_base.costo_cotizacion`). Sin costos por fila, todo el costo de la cotización va al proveedor principal, como antes. Los ajustes al proveedor pueden indicar `proveedor_referencia`; si no, se imputan al principal. `resumen.costo_final` es la suma de los costos finales por proveedor (lógica en `src/services/costoProveedoresService.js`). En Pagos a proveedores se registra una cuenta por proveedor y preliquidación (índice único `preliquidacion + proveedor.referencia`); el índice único anterior `preliquidacion_1` se retira automáticamente en la primera solicitud del módulo.

Estados vigentes: `POR_REVISAR`, `EN_CURSO`, `FINALIZADA`. El controlador normaliza estados históricos como `PENDIENTE`, `EN_PROCESO`, `CERRADA` y `CANCELADA` a esos estados. La fecha de inicio se deriva de la fecha de carga de la cotización y de su hora de inicio (`America/Lima`, UTC−05:00); la fecha final no puede preceder a la inicial. Para finalizar se requiere inicio y término. `PUT /:id/cerrar` es un alias de compatibilidad de la acción de finalizar.

La trazabilidad registra hitos de vacío, recojo/descarga en puerto o cliente y devolución del vacío. Los nombres concretos de los campos están en `src/models/operacionModel.js`.

### 5.5 Guías de remisión

`GuiaRemision` se guarda en `guias_remision`, con una guía por operación. Contiene dos partes:

1. **GRE Remitente**, registrada antes que la del transportista; requiere número/serie, fecha, direcciones, ubigeos de seis dígitos, destinatario y datos de carga.
2. **GRE Transportista**, preparada a partir de la operación y la GRE Remitente; requiere los datos de vehículo, registro MTC, conductor, licencia y peso bruto. Se asigna serie `VXXX` y correlativo.

La GRE Transportista tiene estados `BORRADOR`, `ENVIANDO`, `ACEPTADA`, `OBSERVADA`, `RECHAZADA`, `ERROR` (y legado `SIMULADA`). El PDF puede incorporar QR. La actualización de los datos de la GRE Remitente sincroniza algunos datos de la transportista aún no bloqueados por envío. Al enviarla, SUNAT devuelve un ticket: se consulta por separado hasta obtener CDR/resultado.

**GRE Transportista manual.** La pestaña "GRE Transportista manual" del módulo de guías permite registrar una guía sin operación (`origen: "MANUAL"`, sin `operacion` ni `cotizacion`), con formulario a la izquierda y vista previa en formato LoginWorld a la derecha. Usa la misma serie/correlativo de la GRE Transportista, se envía por Nubefact o SUNAT directo desde la misma tabla y genera el mismo PDF. El número de GRE Remitente es opcional en el modo manual (el canal SUNAT directo sí lo exige al generar el XML). Validación y armado en `src/services/documentoManualService.js`.

### 5.6 Preliquidación

Una operación finalizada puede generar una preliquidación; solo se permite una por operación. Guarda snapshot de cliente/proveedor, bases de venta/costo, incidencias y ajustes. Cada ajuste es cargo o descuento y puede afectar al cliente, al proveedor o a ambos. El hook `pre-validate` calcula importes, venta final, costo final, utilidad y porcentaje de margen.

Estados: `BORRADOR`, `PENDIENTE`, `OBSERVADA`, `APROBADA`. Al aprobar se guardan `aprobado_por` y `fecha_aprobacion`. Solo las aprobadas aparecen como elegibles para facturar.

### 5.7 Facturación

`Factura` se almacena en `facturas_simuladas`, aunque el flujo actual ya prepara una factura electrónica real y puede transmitirla a SUNAT si la configuración está lista. Hay una factura por preliquidación y por operación.

La factura se crea desde una preliquidación aprobada con GRE Remitente y Transportista registradas. El subtotal parte de `venta_final`; se calcula IGV (18%), total y monto en letras. La detracción usa código de servicio `027`, porcentaje por defecto 4% y calcula sobre el mayor entre el total y el valor referencial, con redondeo a unidad monetaria. La condición contado/crédito y vencimiento se derivan de los días de crédito de la cotización/cliente.

La serie viene de `SUNAT_FACTURA_SERIE` (por defecto `F001`) y el correlativo se guarda en `correlativos`. Estados: `BORRADOR`, `ENVIANDO`, `ACEPTADA`, `OBSERVADA`, `RECHAZADA`, `ERROR` y legado `SIMULADA`. No se permite modificar cuando está `ENVIANDO`, `ACEPTADA` u `OBSERVADA`. Se genera PDF y XML; el XML previo al envío es un borrador sin firma. Tras envío se conserva el XML firmado, hash SHA-256 y CDR comprimida.

**Factura manual.** La pestaña "Factura manual" de Facturación crea facturas sin preliquidación (`origen: "MANUAL"`, sin `preliquidacion`, `operacion` ni `cotizacion`): el usuario ingresa cliente, fecha, forma de pago, una línea de servicio (cantidad × valor unitario sin IGV), referencias opcionales y detracción, y ve la vista previa en formato LoginWorld mientras escribe. Usa la misma serie/correlativo y los mismos canales de envío; su acuerdo de cobro es el predeterminado (sin pagos parciales) y aparece en cobranzas y en el reporte de crédito. Los índices únicos de `preliquidacion` y `operacion` (en facturas) y de `operacion` (en guías) son parciales; `src/app.js` ejecuta `syncIndexes()` al conectar para migrar los índices antiguos.

### 5.8 Inicio, BI y crédito

- Inicio `/inicio/servicios`: reúne cotizaciones aceptadas, operaciones, preliquidaciones y facturas para el panel de seguimiento.
- BI `/bi/resumen`: recibe `desde` y `hasta` como `AAAA-MM-DD`; por defecto consulta desde un año antes hasta la fecha actual. Genera KPIs, embudo, series mensuales, estados, rankings, detalle y alertas de pasos pendientes/documentos/margen negativo.
- Reporte de ventas a crédito `/reportes/ventas-credito`: extrae facturas con `forma_pago=CREDITO`, calcula fecha de vencimiento y clasifica cuenta como `VENCIDA`, `VENCE_HOY`, `POR_VENCER` (hasta siete días) o `VIGENTE`. El saldo es el total de la factura; no hay registro de pagos parciales en este servicio.

El BI actual carga colecciones y enlaza/filtra resultados desde el proceso Node.js; tener en cuenta este patrón si crece el volumen.

## 6. API disponible

Todas las rutas de esta lista están montadas debajo de `/api`. Salvo `POST /login`, requieren Bearer token; `/me` lo requiere, pero no otro permiso de módulo.

| Área | Métodos y rutas | Permiso principal |
|---|---|---|
| Sesión | `POST /login`, `GET /me` | Login público; sesión válida |
| Inicio | `GET /inicio/servicios` | `INICIO_VER` |
| Entidades | `POST /entidades`, `GET /entidades?tipo=...`, `DELETE /entidades/:id` | `ENTIDADES_CREAR`, `ENTIDADES_VER`, `ENTIDADES_ELIMINAR` |
| SUNAT/RUC | `GET /sunat/ruc/:ruc`; `GET /sunat/configuracion` | Crear entidad; ver facturación o guías |
| Puntos de partida | `POST /puntos-partida`, `GET /puntos-partida`, `DELETE /puntos-partida/:id` | Crear/eliminar entidades; ver entidades o cotizaciones |
| Trabajadores | `POST /trabajadores`, `GET /trabajadores`, `GET /trabajadores/:id`, `PUT /trabajadores/:id`, `DELETE /trabajadores/:id` | Permisos de trabajadores; alta también admite permiso de cotización u operación |
| Solicitantes | `POST /solicitantes`, `GET /solicitantes`, `GET /solicitantes/:id`, `PUT /solicitantes/:id`, `DELETE /solicitantes/:id` | Permisos de solicitantes; alta también admite gestionar operaciones |
| Conductores | `POST /conductores`, `GET /conductores`, `GET /conductores/:id`, `PUT /conductores/:id`, `DELETE /conductores/:id` | `CONDUCTORES_GESTIONAR` / `CONDUCTORES_VER` |
| Unidades | `POST /unidades`, `GET /unidades`, `GET /unidades/:id`, `PUT /unidades/:id`, `DELETE /unidades/:id` | `UNIDADES_GESTIONAR` / `UNIDADES_VER`; alta también admite cotizaciones |
| Cotizaciones | `POST /cotizaciones`, `GET /cotizaciones`, `GET /cotizaciones/:id`, `PUT /cotizaciones/:id`, `DELETE /cotizaciones/:id` | `COTIZACIONES_GESTIONAR`, `COTIZACIONES_VER`, `COTIZACIONES_ELIMINAR` |
| Operaciones | `POST /operaciones`, `GET /operaciones`, `GET /operaciones/:id`, `PUT /operaciones/:id`, `PUT /operaciones/:id/finalizar`, `PUT /operaciones/:id/cerrar` | `OPERACIONES_GESTIONAR` / `OPERACIONES_VER` |
| Documentos manuales | `GET /documentos-manuales/emisor`, `POST /facturas/manual`, `PUT /facturas/manual/:id`, `POST /guias-remision/manual`, `PUT /guias-remision/manual/:id`, `GET /guias-remision?origen=MANUAL` | `FACTURACION_GESTIONAR` / `GUIAS_GESTIONAR` |
| Guías | `GET /guias-remision/operaciones`, `GET /guias-remision`, `POST /guias-remision/remitente`, `POST /guias-remision/transportista`, `GET /guias-remision/:id/pdf`, `GET /guias-remision/:id/xml`, `POST /guias-remision/:id/sunat/enviar`, `GET /guias-remision/:id/sunat/estado`, `GET /guias-remision/:id/sunat/cdr` | `GUIAS_VER` / `GUIAS_GESTIONAR` |
| Preliquidaciones | `GET /preliquidaciones/operaciones-disponibles`, `POST /preliquidaciones`, `GET /preliquidaciones`, `GET /preliquidaciones/:id`, `PUT /preliquidaciones/:id` | `PRELIQUIDACIONES_VER` / `PRELIQUIDACIONES_GESTIONAR` |
| Facturas | `GET /facturas/preliquidaciones-disponibles`, `POST /facturas`, `PUT /facturas/:id`, `GET /facturas`, `GET /facturas/:id`, `GET /facturas/:id/pdf`, `GET /facturas/:id/xml`, `POST /facturas/:id/sunat/enviar`, `GET /facturas/:id/sunat/cdr` | `FACTURACION_VER` / `FACTURACION_GESTIONAR` |
| Reportes | `GET /bi/resumen?desde=...&hasta=...`, `GET /reportes/ventas-credito` | `BI_VER`, `FACTURACION_VER` |

## 7. Integración SUNAT

El soporte técnico contempla generación de XML UBL 2.1, firma digital del XML usando PFX/PKCS#12, factura por SOAP `sendBill`, GRE Transportista por API REST con OAuth/token y ticket, consulta del estado, análisis de CDR y persistencia de XML/CDR. La CDR puede determinar `ACEPTADA`, `OBSERVADA` o `RECHAZADA`. Las rutas y pasos operativos se amplían en `docs/SUNAT.md`.

La integración no debe describirse como habilitada en producción por el hecho de que existan estos servicios. `exigirConfiguracion()` bloquea los envíos cuando falta configuración; además se debe verificar certificado, series, credenciales, datos del emisor y compatibilidad vigente del XML con SUNAT. La generación de XML y las pruebas automatizadas no demuestran que una emisión de producción haya ocurrido o haya sido aceptada.

Variables leídas por el sistema (sin valores):

- Servidor/base de datos: `PORT`, `MONGO_URI`.
- Sesión: `AUTH_TOKEN_SECRET`, `AUTH_TOKEN_TTL_HOURS`.
- Emisor: `FACTURA_EMISOR_RUC`, `FACTURA_EMISOR_RAZON_SOCIAL`, `FACTURA_EMISOR_NOMBRE_COMERCIAL`, `FACTURA_EMISOR_DIRECCION`, `FACTURA_EMISOR_UBIGEO`, `FACTURA_EMISOR_CODIGO_LOCAL`, `FACTURA_EMISOR_DEPARTAMENTO`, `FACTURA_EMISOR_PROVINCIA`, `FACTURA_EMISOR_DISTRITO`, `FACTURA_EMISOR_CUENTA_DETRACCION`.
- SUNAT común: `SUNAT_HABILITADO`, `SUNAT_MODO` (`beta` o `produccion`), `SUNAT_CERTIFICADO_PFX`, `SUNAT_CERTIFICADO_CLAVE`, `SUNAT_SOL_USUARIO`, `SUNAT_SOL_CLAVE`.
- Factura: `SUNAT_FACTURA_SERIE`, `SUNAT_FACTURA_ENDPOINT`.
- GRE: `SUNAT_GRE_TRANSPORTISTA_SERIE`, `SUNAT_GRE_CLIENT_ID`, `SUNAT_GRE_CLIENT_SECRET`, `SUNAT_GRE_TOKEN_ENDPOINT`, `SUNAT_GRE_API_BASE`.
- Consulta de RUC `10` y `20`: `SUNAT_RUC_API_URL`, `SUNAT_RUC_API_TOKEN`.
- Provisionamiento de cuentas: `JEFE_OPERACIONES_NOMBRE`, `JEFE_OPERACIONES_EMAIL`, `JEFE_OPERACIONES_PASSWORD`, `VENDEDOR_NOMBRE`, `VENDEDOR_EMAIL`, `VENDEDOR_PASSWORD`.

`SUNAT_CERTIFICADO_PFX` puede ser ruta absoluta o relativa al directorio de ejecución. El `.env`, PFX/P12 y llaves están excluidos de Git por `.gitignore`. El archivo `.env.sunat.example` contiene los nombres de las variables de SUNAT sin credenciales reales; la guía de configuración está en `docs/SUNAT.md`.

Pasos funcionales importantes: para la GRE se registra la Remitente, se prepara la Transportista, se envía antes del traslado, se consulta el ticket y se descarga la CDR. Para facturas se prepara desde una preliquidación aprobada y se envía; el flujo actual recibe la respuesta de factura en la misma solicitud. El XML descargado antes del envío es borrador; después se devuelve el XML firmado almacenado. Evitar reenvíos a ciegas ante fallos de red: comprobar primero el estado del documento en SUNAT.

## 8. Archivos clave para investigar cambios

| Tema | Archivos principales |
|---|---|
| Arranque y configuración web | `server.js`, `src/app.js` |
| Rutas y permisos | `src/Routes/index.js`, `src/Routes/*Routes.js`, `src/services/authService.js`, `src/middlewares/authMiddleware.js` |
| Usuarios y contraseñas | `src/models/userModel.js`, `src/services/passwordService.js`, `src/controllers/authController.js`, `scripts/crearUsuariosIniciales.js` |
| Cotizaciones y numeración | `src/controllers/cotizacionController.js`, `src/models/cotizacionModel.js`, `src/services/ordenServicioService.js`, `src/services/cargaSueltaService.js` |
| Operaciones | `src/controllers/operacionController.js`, `src/models/operacionModel.js` |
| Guías | `src/controllers/guiaRemisionController.js`, `src/models/guiaRemisionModel.js`, `src/services/guiaRemisionService.js`, `src/services/guiaTransportistaPdfService.js` |
| Preliquidación | `src/controllers/preliquidacionController.js`, `src/models/preliquidacionModel.js` |
| Facturación | `src/controllers/facturaController.js`, `src/models/facturaModel.js`, `src/services/facturacionService.js`, `src/services/facturaPdfService.js` |
| SUNAT/XML | `src/services/sunatConfigService.js`, `src/services/sunatXmlService.js`, `src/services/sunatSubmissionService.js`, `src/controllers/sunatController.js`, `docs/SUNAT.md` |
| Inicio/BI/crédito | `src/controllers/inicioController.js`, `src/controllers/biController.js`, `src/services/biService.js`, `src/controllers/reporteCreditoController.js`, `src/services/reporteCreditoService.js` |
| Interfaz | `public/index.html`, `public/js/`, `public/css/` |

## 9. Documentación y cobertura existentes

La carpeta incluye `README.md`, este mapa técnico, `docs/SUNAT.md` y `.env.sunat.example`. No se identificó un catálogo formal de API, diagrama ni especificación independiente del esquema. Al cambiar reglas o endpoints conviene mantener esta documentación actualizada.

Hay nueve archivos de pruebas: `authService.test.js`, `biService.test.js`, `cargaSueltaService.test.js`, `cotizacionCascadeService.test.js`, `facturacionService.test.js`, `guiaRemisionService.test.js`, `reporteCreditoService.test.js`, `sunatService.test.js` y `sunatXmlService.test.js`. Cubren cálculos, normalización, permisos/token, cascada, reportes, facturas/PDF, creación/firma XML y envío SUNAT simulado con dependencias inyectadas. **La existencia de pruebas no equivale a que hayan sido ejecutadas en esta revisión.** Para correrlas: `npm test`.

## 10. Componentes incompletos o límites que conviene conocer

- `src/controllers/conciliacionController.js`, `src/models/gastoModel.js`, `src/models/servicioModel.js` y `src/services/emailService.js` están vacíos en la revisión. No asumir que conciliación, gastos, un modelo `Servicio` separado o correo estén implementados; operaciones usa el modelo `Operacion` y la colección heredada `servicios`.
- La sección de mantenimiento aparece en la interfaz, pero no se encontró API de cuentas/usuarios; `USUARIOS_GESTIONAR` solo se ve referenciado por la UI/permisos.
- Los reportes de crédito calculan saldo usando el total completo; no modelan pagos, abonos ni conciliación de cobranzas.
- La emisión SUNAT necesita comprobación con credenciales/entorno reales y validación tributaria actual. Los PDFs de `output/pdf/` son demostraciones; no constituyen comprobantes aceptados.
- El código contiene nombres heredados con grafías como `gr_transportista_logistc_world` y `fecha_facturacion_logistc`; no renombrarlos en aislamiento porque podrían formar parte de contratos con datos y frontend existentes.
- El borrado de cotización propaga a sus registros derivados. Evaluar cuidadosamente cualquier cambio a esa ruta.
- Revisar permisos y auditoría antes de añadir operaciones financieras o acceso por rol. No confiar solo en que la interfaz esconda un botón.

