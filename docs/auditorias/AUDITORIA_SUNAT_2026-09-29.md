# Estado del sistema SUNAT — revisión beta y preparación productiva

Fecha de revisión: 29 de septiembre de 2026. Se revisó y corrigió la implementación local de facturas UBL 2.1 y GRE Transportista.

## Dictamen actual

**El sistema quedó más seguro para seguir probando, pero todavía no está listo para operaciones reales.** Las pruebas locales pasan; no equivalen a una validación oficial. Se envió una factura sintética al beta; SUNAT la rechazó porque el XML no llevaba firma. No se obtuvo una validación estructural aceptada, no se usaron credenciales reales ni se consultó la base de datos de producción.

SUNAT describe el servicio beta de CPE como una herramienta que comprueba la estructura UBL 2.1 de facturas, boletas y notas, y aclara que no comprueba la consistencia de los datos ni debe usarse para comprobantes reales. Por eso, una respuesta aceptada en beta solo confirma ese control estructural; no acredita validez tributaria. [Servicio beta de SUNAT](https://cpe.sunat.gob.pe/noticias/servicio-beta-para-pruebas-ubl-21)

La factura del sistema usa el SOAP beta de CPE cuando `SUNAT_MODO=beta` y separa la serie de ensayo de producción. La primera transmisión sintética que hice al endpoint beta fue rechazada con `No signature in message!`; por eso corregí el flujo para firmar también en beta y exigir un PFX y su clave antes de habilitar el envío. La documentación UBL oficial indica que la firma digital es obligatoria. El `.env.sunat.example` mantiene `SUNAT_HABILITADO=false` y datos/PFX incompletos: con esa plantilla el envío no está habilitado. La configuración privada debe revisarse en el servidor sin copiar secretos al repositorio ni al chat. [Guía UBL de factura: firma digital](https://cpe.sunat.gob.pe/sites/default/files/inline-files/guia%2Bxml%2Bfactura%2Bversion%202-1%2B1%2B0%20%282%29_0%20%282%29.pdf)

Para GRE, el sistema actual usa la API REST de la Nueva GRE. El manual oficial de esa API la describe como REST con credenciales de API, y la página vigente de sistemas del contribuyente ofrece reglas, XSD/XSL, manuales y un validador local en el SFS. No se encontró un sandbox documentado para esa API REST. Un manual antiguo de SEE sí lista un endpoint beta SOAP de “Guía”; ese servicio heredado no es el canal REST de Nueva GRE implementado aquí, así que el sistema no lo usa ni confunde sus respuestas con una validación del flujo actual. [Manual REST GRE](https://cpe.sunat.gob.pe/sites/default/files/inline-files/Manual_Servicios_GRE.pdf), [sistemas de emisión y validador GRE](https://cpe.sunat.gob.pe/node/116), [manual del programador con endpoints beta heredados](https://cpe.sunat.gob.pe/sites/default/files/inline-files/manual_programador%20%281%29.pdf)

La GRE Remitente sigue registrándose en el sistema como dato ingresado por el usuario; no se emite ni se comprueba oficialmente desde aquí. La GRE Transportista se genera localmente, pero el envío REST se bloquea en beta. SUNAT indica que la GRE que corresponda debe contar con CDR aceptada antes de iniciar el traslado. [Operatividad GRE](https://cpe.sunat.gob.pe/node/116)

## Correcciones aplicadas

- Facturas beta y producción usan series distintas; el modo beta emplea el endpoint y autenticación de prueba, requiere XML firmado y deja claro que la respuesta beta no tiene validez fiscal. El servicio ahora bloquea el envío si faltan firma, resumen o certificado en el XML.
- El XML de factura incorpora los datos estructurales de operación 1004: medio/código de detracción, cuenta, leyenda, origen, destino, detalle del viaje y los tres valores referenciales. Se corrigió además el uso de un código de propiedad MTC que correspondía a otro catálogo.
- La tasa del código 027 queda fija en 4%. La interfaz calcula el valor referencial del servicio como el mayor de los valores informados para carga efectiva y nominal, y la generación XML bloquea importes inconsistentes, direcciones/ubigeos incompletos, fechas inválidas, monedas y tasas fuera del alcance implementado, y totales que no concuerdan.
- La hora de emisión se deriva de la fecha/hora guardada en el comprobante, así las descargas posteriores no cambian el XML. Se endurecieron las comprobaciones de identidad, razón social y datos fiscales del emisor y destinatario.
- La GRE Transportista solo admite los códigos de pagador compatibles con el catálogo de la aplicación; valida documento y datos de tercero, conductor, direcciones, carga y subcontratación. El nodo UBL del pagador tercero se ubica después del destinatario.
- El envío de una GRE beta queda bloqueado antes de hacer una llamada de red. Los informes financieros/cuentas por cobrar excluyen beta, rechazadas y borradores; solo consideran documentos aceptados u observados en producción.
- La preparación de envíos conserva XML, hash e intento antes de llamar a SUNAT y bloquea reenvíos concurrentes o resultados inciertos. La CDR se coteja con el número esperado; las respuestas HTTP 5xx no se tratan como rechazo definitivo.

## Pendientes antes de emitir en producción

1. **Validar los XML con los validadores oficiales vigentes.** Repetir la prueba de factura beta con XML firmado y validar localmente las GRE con el SFS, usando los archivos XSD/XSL y reglas vigentes de SUNAT. En esta revisión no se validó un XML firmado ni se ejecutó el SFS, así que aún puede haber reglas de esquema, catálogo, secuencia UBL o consistencia no cubiertas por el generador.

2. **Completar y comprobar la configuración de la empresa en privado.** Contrastar en SOL el RUC, razón social, domicilio, ubigeo, local, condición de emisor y serie; habilitar el canal correspondiente; cargar un certificado productivo válido, usuario SOL autorizado y credenciales API GRE. Mantener ensayo y producción aislados y probar vencimiento/renovación del certificado. Hoy la plantilla está deshabilitada e incompleta.

3. **Cerrar el cálculo del valor referencial de transporte.** El sistema exige los importes 01/02/03 y valida coherencia aritmética, pero los valores 02 y 03 se ingresan manualmente. Falta calcularlos y guardar su sustento con tarifa MTC de la ruta, carga efectiva, capacidad útil/configuración del vehículo y casos de retorno al vacío. SUNAT indica que el valor usa tablas por ruta y carga efectiva, que no puede quedar por debajo del 70% de la capacidad útil nominal y que el factor 1.4 solo corresponde en supuestos indicados. Confirmar cada caso con contabilidad antes de emitir. [Orientación SUNAT sobre transporte terrestre](https://orientacion.sunat.gob.pe/detracciones-en-el-transporte-de-bienes-por-via-terrestre)

4. **Verificar la GRE Remitente y condicionar el despacho.** Registrar hoy un número de remitente no demuestra que exista ni que SUNAT la haya aceptado. Integrar una consulta/verificación oficial o conservar evidencia verificable de su emisión externa, cotejar emisor/número/estado y no permitir iniciar el traslado sin la(s) CDR aplicable(s) aceptada(s), con las excepciones operativas y legales configuradas.

5. **Completar conciliación de resultados inciertos.** La GRE puede consultarse por ticket; falta un flujo equivalente de consulta/conciliación de factura después de una caída que deje el resultado incierto. Crear tarea operativa para recuperar esos documentos desde SUNAT, cotejar respuesta/CDR y liberar el bloqueo sin duplicar emisiones.

6. **Completar el ciclo fiscal que la empresa realmente necesita.** No están cubiertos aquí la baja/corrección de facturas, notas de crédito y débito, GRE por eventos ni registro de pagos y depósitos SPOT. La GRE por remitente tampoco se emite desde esta integración. Definir y construir esos flujos antes de depender del sistema para esos casos.

7. **Ampliar la validación contra catálogos reales.** Las validaciones locales comprueban formato y dígito verificador de RUC, pero no consultan estado/condición del contribuyente ni tienen una comprobación completa de ubigeos, códigos vehiculares, establecimientos y demás catálogos dinámicos. Cargar versiones oficiales, indicar vigencia y rechazar valores inexistentes antes de firmar.

8. **Probar la puesta en marcha controlada.** Ejecutar un piloto con datos reales y autorización del responsable tributario, comprobar la CDR oficial y correlación con XML/ZIP/PDF, cronología de emisión y traslado, respaldo y restauración del expediente. El sistema cubre actualmente factura de una línea en PEN, IGV 18%, detracción 027 y GRE Transportista por carretera; no debe usarse para monedas, impuestos, documentos ni modalidades que no estén implementados.

## Verificación realizada

- `npm test`: **36 pruebas aprobadas, 0 fallos**. Las pruebas de integración usan respuestas mock; no cuentan como aceptación SUNAT.
- La suite verifica la generación de factura y GRE, firma con certificado de prueba, correspondencia de CDR y el bloqueo de llamadas GRE en beta.
- Se hizo una llamada al SOAP beta con factura sintética sin firma. SUNAT respondió con el error de firma faltante; no se obtuvo una validación estructural aceptada. No se verificaron credenciales privadas, producción ni SFS.

**Conclusión operativa:** mantener el sistema en beta. La llamada beta encontró la necesidad de firmar; el código ya lo corrige, pero falta configurar un certificado de prueba y repetir la validación estructural con XML firmado. Para la GRE actual, usar el validador local del SFS; no enviarla por la API REST mientras se esté probando. La salida a operaciones reales queda pendiente de completar y verificar los puntos 1–8.
