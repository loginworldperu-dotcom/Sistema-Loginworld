# Auditoría de línea base (28 de septiembre de 2026) — LoginWorld

> Esta es la línea base previa a las correcciones del 29 de septiembre. Sus pendientes describen hallazgos iniciales y algunos ya fueron corregidos. Para el estado vigente, correcciones aplicadas y bloqueos actuales antes de producción, consulte [AUDITORIA_SUNAT_2026-09-29.md](AUDITORIA_SUNAT_2026-09-29.md).

Fecha: 28 de septiembre de 2026. Código revisado: carpeta `Sistema Loginworld` interior del espacio de trabajo.

**Resultado: el sistema tiene una integración SUNAT implementada parcialmente, pero todavía no está listo para emitir y operar con seguridad en producción. Completar el certificado y las credenciales no resuelve los errores del XML ni los riesgos de conservación de documentos.**

La última implementación disponible está en archivos locales modificados y nuevos, mayormente sin confirmar en Git. El último commit identificado es `1e0086d` del 10 de agosto de 2026; por tanto, esta auditoría revisa el contenido actual del disco, no solamente ese commit. No se modificó código funcional, no se conectó a MongoDB, no se accedió a SOL y no se enviaron documentos a SUNAT.

**Evidencia y alcance**

- `npm test`: 32 pruebas aprobadas, cero fallos. Las pruebas de envío sustituyen las respuestas de SUNAT por respuestas fabricadas; la firma de prueba utiliza un certificado generado localmente.
- El diagnóstico del `.env` local devuelve SUNAT deshabilitado, modo beta y configuración incompleta para factura y GRE. No se copiaron secretos al informe.
- Se generaron XML a partir de los ejemplos de las pruebas y se compararon con 13 requisitos seleccionados de los archivos oficiales. Las 13 comprobaciones dirigidas detectaron discrepancias; algunas corresponden a diferentes campos del mismo problema. **No representan 13 rechazos recibidos de SUNAT ni una validación exhaustiva.**
- Se reprodujeron localmente siete comportamientos adicionales sobre indicadores, identificación, fechas, unidades, CDR y ambientes.
- La descarga de los ZIP oficiales XSD/XSL fue bloqueada por el sitio. No se ejecutó la validación integral XSD/XSL ni el SFS. Esa verificación sigue pendiente.
- Los PDF encontrados en `output/pdf` son archivos de demostración. Esta revisión no permite determinar el estado de documentos existentes en la base de datos ni certificar su aceptación oficial.

El flujo existente prepara factura `01` y GRE Transportista `31`, genera PDF/XML, firma con PFX, comprime ZIP, envía factura por SOAP `sendBill`, envía GRE por REST, consulta su ticket e interpreta/guarda CDR. La GRE Remitente del cliente solo se registra: **no se emite, firma ni valida oficialmente desde este sistema**. Consultar un RUC mediante OpenRUC tampoco valida un comprobante.

**Pendientes enumerados, con acción y criterio de cierre**

1. **P0 — Completar habilitación y configuración tributaria real.**

   Archivo: `src/services/sunatConfigService.js:77`. Faltan en la configuración local: habilitación SUNAT, RUC/razón social/dirección/ubigeo del emisor, PFX/contraseña, usuario SOL/clave y credenciales API GRE. La cuenta de detracciones y códigos de local también deben contrastarse con los datos reales. Los controladores tienen datos del emisor y cuenta bancaria predeterminados: no deben usarse como sustitutos silenciosos de configuración real.

   Acción: comprobar en SOL la calidad de emisor y el canal que corresponde a la empresa; si debe utilizar SEE-OSE para sus facturas, el envío directo actual requiere adecuación. GRE sigue su plataforma directa. Registrar el certificado cuando corresponda, crear un usuario SOL autorizado, habilitar API GRE y completar configuración privada del servidor. No enviar claves por chat ni guardarlas en Git.

   Cierre: diagnóstico completo, certificado validado y datos contrastados en SOL. La etiqueta «lista» debe significar configuración comprobada y no solo campos no vacíos.

2. **P0 — Corregir la identificación y el tipo de operación en el XML de factura.**

   Archivo: `src/services/sunatXmlService.js:83`, `:129`, `:134`, `:142` y `:143`.

   El generador coloca el RUC del emisor y receptor dentro de `PartyTaxScheme/CompanyID`; las reglas actuales requieren también la identificación en `Party/PartyIdentification/ID` y su `schemeID`. El código de local se genera dentro de `PartyTaxScheme/RegistrationAddress`, pero la regla lo consulta dentro de `PartyLegalEntity/RegistrationAddress`. Además, `InvoiceTypeCode` no tiene `listID`: colocar la operación en `ProfileID` no cumple ese requisito.

   Acción: generar los nodos exigidos y el tipo de operación mediante `InvoiceTypeCode/@listID`, catálogo 51. Definir el tratamiento correspondiente a transporte sujeto a detracción, incluido `1004` cuando sea aplicable, y sus datos asociados. No basta con cambiar `1001` por `1004` sin implementar los campos requeridos.

   Evidencia oficial: `reglas-cpe-2026-08-26.xlsx`, hoja `Factura2_0`, filas 43, 80, 96 y 435. Códigos asociados: `1008`, `3030`, `2015` y `3205`. Aunque el nombre de la hoja dice `2_0`, su fila 5 exige UBL `2.1`.

   Cierre: factura al contado y crédito, con y sin detracción, pasan los esquemas y reglas vigentes y obtienen CDR de prueba correspondiente.

3. **P0 — Actualizar la estructura XML de detracciones.**

   Archivo: `src/services/sunatXmlService.js:144`.

   Actualmente se genera `PaymentTerms/ID=027`. Las reglas vigentes requieren el indicador `ID=Detraccion` y el código del bien/servicio en `PaymentMeansID=027`; también falta `PaymentMeans/ID=Detraccion`. Para transporte de carga, el modelo debe incorporar los datos de origen, destino, viaje y valores referenciales que correspondan. El XML actual transmite únicamente el porcentaje/monto y una propiedad MTC; el PDF tampoco muestra el valor referencial.

   Acción: renovar los bloques, incluir la leyenda de detracción y los datos tributarios del transporte. Revisar códigos de propiedades contra el catálogo vigente; no copiar una guía antigua que contradiga las reglas actuales. La guía XML antigua de SUNAT muestra una estructura distinta: esta implementación necesita alinearse con los anexos y reglas actuales.

   Evidencia: `Factura2_0`, filas 539, 541 y 549; códigos `3127` y `3034`. Datos adicionales para operación `1004`: filas 588–603 y siguientes.

   Cierre: detracción y datos referenciales se conservan y coinciden en formulario, MongoDB, XML y representación impresa.

4. **P0 — Corregir emisor, remitente y referencias del XML GRE Transportista.**

   Archivo: `src/services/sunatXmlService.js:173–198`.

   El ZIP se nombra con el RUC de LoginWorld, pero `DespatchSupplierParty` contiene el RUC del cliente/remitente. En una GRE Transportista ese nodo debe identificar al transportista emisor. Falta la identificación del remitente en `Shipment/Delivery/Despatch/DespatchParty`. La referencia a la GRE Remitente omite `IssuerParty` con el RUC de quien la emitió y su tipo de documento. Esto ocurre incluso en el ejemplo que pasa las pruebas actuales.

   Acción: mapear transportista, remitente y destinatario como sujetos distintos; completar emisor de cada referencia y cruzar identidad con el nombre del XML/ZIP y certificado. El cliente que paga el servicio no debe asumirse automáticamente como propietario/remitente en todos los casos.

   Evidencia: `reglas-gre-2026-09-25.xlsx`, hoja `Guía-Transportista2_0`, filas 31, 82, 86, 91 y 96. Códigos asociados: `1034`, `3380`, `3382`, `2541` y `3383`.

   Cierre: XML GRE identifica correctamente todos los participantes, pasa validación local y obtiene CDR aceptada en una operación real controlada.

5. **P0/P1 — Completar los datos de traslado, vehículos y conductores.**

   Archivos: `src/services/sunatXmlService.js:35`, `:178–181`, `:196`; modelos de guías, unidades y conductores.

   La hora GRE sale como `hh:mm:ss-05:00`; las reglas publicadas especifican `hh:mm:ss`, con código `3438` si el formato no cumple. Los indicadores de transbordo, retorno y subcontratación y el pagador de flete se almacenan, pero no se incluyen en el XML: activar todos ellos produce exactamente el mismo XML. La placa secundaria se genera como otro `TransportEquipment`, en lugar del nodo `AttachedTransportEquipment` que las reglas usan para vehículos secundarios. Revisar además TUC y autorizaciones cuando correspondan.

   El nombre completo se separa tomando la primera palabra como apellido. Ejemplo reproducido: «JUAN CARLOS PEREZ GOMEZ» produce nombres «CARLOS PEREZ GOMEZ» y apellido «JUAN». Esto requiere campos explícitos de nombres y apellidos. Los documentos se infieren por longitud: falta soportar explícitamente los tipos de identidad admitidos en las operaciones que se habiliten.

   Acción: mapear los indicadores a `SpecialInstructions` y completar datos de subcontratador/pagador según las condiciones del caso. Implementar el modelo de vehículos y personas exigido. Normalizar fechas con `America/Lima`: una fecha API `2026-09-28` se reproduce actualmente como `2026-09-27`. El formulario usa fechas con hora, cuyo tratamiento también depende de la zona del servidor. El PDF de factura usa UTC mientras el XML usa Lima.

   Cierre: cambios en datos tributarios alteran el XML correctamente; fechas, nombres, vehículos y referencias coinciden con la operación y PDF.

6. **P0 — Separar pruebas y producción por canal.**

   Archivos: `src/services/sunatConfigService.js:28`, `src/services/facturaPdfService.js:76`, `src/services/guiaTransportistaPdfService.js:78`, controladores y correlativos.

   `SUNAT_MODO=beta` modifica el endpoint de factura, pero GRE usa la misma API de producción en ambos modos. Esto es coherente con que SUNAT no ofrece un ambiente de pruebas para la nueva GRE, pero la configuración común induce a interpretar todo como pruebas. Una factura aceptada en beta toma el estado `ACEPTADA`, recibe PDF «aceptado por SUNAT» y luego el controlador impide reenviarla a producción. Las secuencias tampoco distinguen ambientes.

   Acción: usar configuración y estados por canal; impedir envíos GRE reales desde modo de validación local; marcar documentos beta sin validez tributaria en pantalla, PDF y reportes. Separar base/datos/correlativos de ensayo y producción. Para GRE usar SFS/esquemas/reglas y posteriormente una operación real auténtica.

   Cierre: ningún documento de prueba cuenta como documento de producción y ningún botón de pruebas envía accidentalmente una GRE real.

7. **P0 — Hacer los envíos recuperables e impedir duplicados concurrentes.**

   Archivos: `src/controllers/facturaController.js:434`, `src/controllers/guiaRemisionController.js:511`, `src/services/sunatSubmissionService.js`.

   El XML firmado se guarda después de recibir la respuesta, no antes del envío. Si SUNAT recibe el documento y se pierde la respuesta, puede quedar `ERROR` sin conservar lo transmitido. No hay consulta de estado/CDR de factura ni una tarea que concilie esos casos. Un reinicio puede dejar `ENVIANDO` indefinidamente. En GRE, `ENVIANDO` sin ticket no bloquea un segundo envío. Las verificaciones de estado se hacen mediante lectura y posterior `save`, sin una reserva atómica; dos solicitudes pueden enviar el mismo documento.

   Acción: persistir primero XML exacto, hash, ZIP/metadatos y un intento de envío; reservar el documento con actualización condicional atómica. Añadir tiempo máximo de conexión, cola persistente, consultas de recuperación, consulta CDR de factura y tratamiento de respuesta incierta. Reintentar después de conciliar; no crear otro contenido para un envío de resultado desconocido. Renovar token GRE al expirar/recibir `401` y asociar su caché a la configuración. Guardar el destino real usado por cada intento.

   Cierre: desconexión después de recepción, doble clic y reinicio conservan el expediente, no duplican envíos y permiten recuperar el resultado oficial.

8. **P0 — Proteger documentos enviados contra modificación y eliminación.**

   Archivos: `src/controllers/guiaRemisionController.js:225–329`, `src/services/cotizacionCascadeService.js:79`, `src/controllers/cotizacionController.js:1241`.

   La edición principal bloquea una GRE aceptada, pero `registrarRemitente` puede actualizar sus direcciones, destinatario, carga y referencia sin verificar ese estado. El XML/CDR seguiría siendo el anterior mientras el PDF se genera con los datos cambiados. El servicio de eliminación de cotización borra facturas y guías mediante `deleteMany` sin distinguir documentos aceptados, pendientes o borradores. Una transacción MongoDB hace el borrado consistente, pero no lo convierte en una baja ante SUNAT.

   Acción: aplicar la misma protección en todas las rutas y cascadas. Conservar un snapshot del documento fiscal; prohibir su borrado físico. Usar archivo lógico para registros comerciales y procedimientos tributarios específicos para correcciones/bajas. Conservar bitácora de intentos, actor, fechas y cambios.

   Cierre: ninguna ruta autorizada puede cambiar o borrar un documento fiscal enviado, ni hacer divergir PDF, XML y CDR.

9. **P0 — Generar QR GRE con los datos oficiales de la CDR.**

   Archivos: `src/services/guiaTransportistaPdfService.js:71`, `src/services/sunatSubmissionService.js:33`.

   El QR GRE contiene únicamente `RUC|31|serie|número|`. El lector de CDR extrae código/descripción/notas y no conserva la información oficial destinada al QR. No debe etiquetarse ese texto inventado como QR fiscal verificado.

   Acción: extraer y guardar el contenido de verificación entregado por SUNAT en su CDR y codificarlo en el PDF. Comprobar lectura con un teléfono. No inventar una URL. Para factura, revisar contenido y legibilidad del QR con casos aceptados y fechas Lima.

   Cierre: QR del PDF abre o representa la consulta oficial de la misma GRE y sus datos coinciden con el XML conservado.

10. **P0/P1 — Validar la GRE Remitente y controlar el inicio del traslado.**

    Archivos: `src/controllers/guiaRemisionController.js:225`, `src/controllers/operacionController.js`, `src/controllers/facturaController.js:83–90`, `:200–205`.

    La remitente queda `REGISTRADA`: un número escrito no acredita autenticidad, aceptación ni vigencia. La factura solo verifica textos de guías registrados en la operación. El estado operativo permite avanzar sin consultar CDR aceptada de los documentos de traslado que correspondan.

    Acción: incorporar evidencia/consulta oficial de la remitente y guías de proveedores, registrar RUC emisor y resultados; bloquear el despacho cuando las GRE exigibles no estén aceptadas. Tratar expresamente excepciones legales y operaciones subcontratadas. No imponer la misma combinación de guías a todos los casos por simple existencia de campos.

    Cierre: el control del despacho se apoya en aceptación oficial previa, con evidencia y excepciones documentadas.

11. **P1 — Incorporar correcciones, rechazos y bajas tributarias.**

    Archivos: modelos y controladores de facturas y guías; rutas API.

    Faltan notas de crédito, notas de débito, comunicación de baja de facturas y seguimiento de bajas/no conformidad de GRE. El sistema ofrece reenviar una GRE rechazada con el mismo número, pero la orientación SUNAT indica emitir una nueva GRE corrigiendo los motivos de rechazo. Debe distinguirse rechazo tributario de error de autenticación/transporte.

    Acción: conservar documentos originales, relacionar notas y sustituciones, integrar los procedimientos que correspondan y reconciliar sus respuestas. GRE por eventos se gestiona por SEE-SOL conforme a la normativa consultada: registrar el documento emitido allí y su relación; no prometer una emisión API inexistente.

    Cierre: una devolución, error de destinatario, rechazo o incidente de traslado puede resolverse sin editar/eliminar el documento original ni reutilizar indebidamente su numeración.

12. **P1 — Añadir validación previa, plazos y control de correlativos.**

    Archivos: `src/services/sunatXmlService.js:68`, `:153`, `src/models/correlativoModel.js`, generación de números en controladores.

    El generador valida formatos básicos, no XSD/XSL, catálogos ni consistencia completa. Acepta un RUC de 11 dígitos con dígito verificador incorrecto; convierte una unidad desconocida en `NIU` y una cantidad de cero puede acabar convertida en uno por los valores predeterminados del XML. El servicio de RUC sí tiene comprobación de dígito, pero no se reutiliza aquí.

    Acción: validación por tipo de documento, catálogo de unidades/ubigeos, cantidades positivas, consistencia aritmética y sujeto/moneda/operación. Incorporar versiones verificables de XSD/XSL y reglas oficiales al proceso. Controlar antigüedad de emisión y alertas de vencimiento: factura del SEE del contribuyente tiene el plazo general consultado de tres días calendario siguientes; GRE exige aceptación previa al traslado y tiene sus propias validaciones de fecha.

    El incremento de correlativo ya es atómico: conservar esa fortaleza. Añadir migración/inicialización contrastada con SUNAT, validación de índices únicos, separación de ambientes y reserva por emisor/tipo/serie. El objetivo es evitar reutilización y explicar huecos, no retroceder secuencias para ocultarlos.

    Cierre: datos inválidos se rechazan antes de firmar; no se exceden plazos; las series no colisionan con SOL, otro software o pruebas anteriores.

13. **P1 — Completar las reglas de detracción y el alcance comercial permitido.**

    Archivo: `src/services/facturacionService.js:167`, controladores y datos de transporte.

    La base mayor entre operación/referencia, tasa predeterminada de 4% y umbral mayor a S/400 concuerdan con el supuesto general del transporte gravado consultado. Sin embargo, el sistema permite desactivar detracción o cambiar tasa libremente y no determina el valor referencial por ruta, carga/configuración vehicular o retorno. Debe documentarse cuándo aplica la referencia, cuándo no existe y cuándo corresponde transporte de varios usuarios; puede implementarse un cálculo o exigir una referencia externa validada y auditable.

    Acción: cerrar reglas del negocio con contabilidad, limitar tasas y excepciones, registrar su fundamento y evitar mezclar servicios que tienen otro tratamiento. El alcance actual es una factura de una línea en PEN, IGV 18%, RUC de cliente y una cuota. Dólares, otras afectaciones, varios ítems/cuotas, boletas y clientes no domiciliados requieren implementación adicional si forman parte de las operaciones. Su ausencia no invalida un despliegue limitado al alcance correctamente validado.

    Cierre: factura y depósito se calculan según el caso real; los escenarios no soportados quedan bloqueados y claramente identificados.

14. **P1 — Ajustar reportes y cuentas por cobrar.**

    Archivos: `src/services/biService.js:274`, `:317`, `src/controllers/reporteCreditoController.js:7`, `src/services/reporteCreditoService.js:65`.

    BI suma facturas por fecha sin filtrar aceptación/ambiente. El reporte de crédito incluye documentos a crédito sin filtrar su estado SUNAT y fija `saldo=total`, sin registrar cobros, notas, anulaciones o acreditación de detracciones.

    Acción: distinguir preparación comercial, facturación fiscal y cartera. Conservar las métricas comerciales que se necesiten con su nombre correcto; no presentar borradores/beta/rechazos como ventas fiscales. Implementar conciliación de cobros y separar pagos directos de depósitos SPOT.

    Cierre: estado documental, ingresos fiscales y saldo cobrable se reconcilian con los documentos aceptados y sus movimientos reales.

15. **P1 — Preparar seguridad, conservación y entrega al cliente.**

    Archivos: middleware, servicios de autenticación, modelos fiscales y controladores.

    Ya existen permisos y contraseñas con `scrypt`. Falta fijar `AUTH_TOKEN_SECRET` en el entorno local: actualmente se genera al arrancar y las sesiones se invalidan al reiniciar o pueden no funcionar entre procesos. El responsable/aprobador se toma del cuerpo de la solicitud; debe registrarse al actor autenticado mediante `req.usuario`, con reglas de delegación explícitas si se necesita otra persona.

    Acción: HTTPS en el despliegue, límites de intentos de acceso, permisos de emisión/aprobación definidos, secretos protegidos, comprobación de vigencia/RUC/pareja clave-certificado y alerta de renovación. Respaldar MongoDB y expediente XML/ZIP/CDR fuera del servidor, probar restauración y definir conservación según las obligaciones aplicables. No eliminar XML/CDR durante tareas de limpieza.

    El lector actual usa expresiones regulares y no comprueba correlación de una CDR con el documento: una CDR sintética ajena con código cero se interpreta como aceptada. Usar parsing con namespaces, cotejar identidad/documento y tratar errores o respuestas incompletas. La verificación criptográfica/trust de CDR requiere implementarse según los formatos y certificados del canal.

    La descarga individual ya existe. Añadir entrega trazable de PDF/XML y disponibilidad de CDR al cliente por el mecanismo elegido. No se encontró envío de comprobantes implementado en `emailService.js`. La integración automática con SIRE puede planificarse aparte: disponer de CDR no reemplaza los registros/libros exigibles ni hace obligatoria por sí sola una integración API SIRE en esta aplicación.

    Cierre: recuperación probada, auditoría atribuible a usuarios reales y documentos disponibles al cliente sin divulgar credenciales.

16. **P0 para autorizar producción — Ejecutar pruebas de aceptación completas.**

    Archivo actual: `tests/sunatXmlService.test.js`. Sus comprobaciones principales son presencia de etiquetas, estructura de firma y respuestas simuladas; por eso pasan pese a los errores identificados.

    Acción: añadir pruebas que fallen ante cada regresión confirmada; validar XML firmado con esquema/reglas actuales; verificar criptográficamente la firma. Facturas: probar beta con respuestas reales y distinguir claramente sus documentos. GRE: validación local/SFS, sin enviar traslados ficticios; después una primera operación real con datos auténticos y CDR aceptada antes del despacho.

    Matriz mínima: contado/crédito, con/sin detracción, valores referenciales, datos de emisor/receptor, vehículos secundarios/subcontratación si se habilitan, observaciones/rechazos, doble clic, caída de red tras recepción, reinicio, recuperación de CDR, intento de modificación/borrado, correlativo ya usado, plazos y restauración de respaldo. Probar lectura de QR y consistencia PDF/XML/CDR.

    Cierre: evidencia guardada de pruebas locales, integración oficial y piloto real. Ningún mensaje de configuración o resultado de tests simulados sustituye esa evidencia.

**Orden sugerido de implementación**

| Etapa | Trabajo | Resultado necesario |
|---|---|---|
| 1 | Puntos 2–6, 8–9 y validación del 12 | XML compatible, ambientes separados y documentos protegidos |
| 2 | Puntos 7, 10–11 y control de series | Emisión recuperable y operación tributaria completa |
| 3 | Puntos 13–15 y habilitación del 1 | Reglas comerciales, cartera, seguridad y entorno preparados |
| 4 | Punto 16 | Piloto real aceptado con evidencia y respaldo restaurable |

Las credenciales y trámites del punto 1 pueden prepararse en paralelo al desarrollo, manteniendo el envío real bloqueado hasta corregir los P0. Para comenzar con alcance limitado, definir expresamente si LoginWorld emite como transportista propio, subcontratador o ambos, qué servicios factura y si necesita múltiples guías por operación. Los índices actuales permiten una factura y un registro de guías por operación: viajes múltiples, reemplazos y consolidación requieren revisar ese modelo.

**Fuentes oficiales y evidencia reproducible**

- [Guías y manuales CPE](https://cpe.sunat.gob.pe/guias-y-manuales): reglas publicadas al 26.08.2026, descargadas en `audit/sunat-2026-09-28/fuentes/reglas-cpe-2026-08-26.xlsx`.
- [Sistemas de emisión GRE](https://cpe.sunat.gob.pe/node/116): reglas publicadas al 25.09.2026, descargadas en `audit/sunat-2026-09-28/fuentes/reglas-gre-2026-09-25.xlsx`.
- [Preguntas frecuentes GRE](https://cpe.sunat.gob.pe/node/122): ausencia de ambiente de pruebas de la nueva GRE y uso de SFS.
- [Manual REST GRE](https://cpe.sunat.gob.pe/sites/default/files/inline-files/Manual_Servicios_GRE%20%281%29.pdf) y [especificación de operaciones GRE](https://cpe.sunat.gob.pe/sites/default/files/inline-files/Manual%20URL%20%E2%80%93%20GRE.xlsx).
- [RS 123-2022/SUNAT](https://www.sunat.gob.pe/legislacion/superin/2022/123-2022.pdf): aceptación previa y generación de QR a partir de la información proporcionada en CDR; GRE por eventos vía SOL.
- [SEE del Contribuyente](https://cpe.sunat.gob.pe/sistema_emision/see_contribuyente): estados CDR y plazo general de envío de facturas.
- [Detracciones del transporte terrestre](https://orientacion.sunat.gob.pe/detracciones-en-el-transporte-de-bienes-por-via-terrestre): supuestos, tasa/base, referencias y datos de comprobante.
- [Servicios web oficiales](https://orientacion.sunat.gob.pe/guias-manuales-y-servicios-web): consulta de CDR y estado de envío de factura.

`audit/sunat-2026-09-28/comparacion-reglas.json` conserva las 13 comprobaciones, XPath y celdas oficiales. `reproducciones.json` conserva los siete comportamientos reproducidos. `reproducir.js` y `comprobar_reglas.py` permiten repetir el diagnóstico; usan datos de prueba, no conectan a MongoDB ni envían a SUNAT. Los archivos `*-fixture-NO-ENVIAR.xml` son borradores de pruebas sin firma y no deben utilizarse en producción.

**Condición para utilizar operaciones reales:** cerrar los errores P0, validar integralmente los documentos del alcance habilitado, completar el ciclo de recuperación/corrección y obtener evidencia de aceptación oficial para el piloto, con GRE aceptada antes de iniciar el traslado. Hasta entonces, mantener bloqueada la emisión real desde este sistema.
