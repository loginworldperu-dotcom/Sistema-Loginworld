# Integración de LoginWorld con Nubefact

LoginWorld puede emitir facturas electrónicas y GRE Transportista mediante la API JSON de Nubefact, consultar su validación SUNAT y conservar los enlaces o archivos PDF, XML y CDR.

## Configuración

Las credenciales viven únicamente en `.env`:

```dotenv
NUBEFACT_MODO=produccion
NUBEFACT_API_URL=https://api.nubefact.com/api/v1/IDENTIFICADOR_DE_CUENTA
NUBEFACT_API_TOKEN=TOKEN_PRIVADO
NUBEFACT_TIMEOUT_MS=30000
EMISION_FISCAL_PROVEEDOR=nubefact
NUBEFACT_FACTURA_SERIE=FFF1
NUBEFACT_GRE_TRANSPORTISTA_SERIE=VVV1
NUBEFACT_FACTURA_CORRELATIVO_INICIAL=0
NUBEFACT_GRE_TRANSPORTISTA_CORRELATIVO_INICIAL=1
```

Las series deben coincidir exactamente con **Locales y Series** de Nubefact.
En la cuenta configurada de LoginWorld son `FFF1` para facturas y `VVV1` para
GRE Transportista. Los correlativos iniciales representan el último número ya
utilizado antes de que LoginWorld empiece a incrementarlos.

La cuenta operativa de LoginWorld usa `NUBEFACT_MODO=produccion`. Los documentos aceptados u observados en este modo se consideran fiscales y se integran con cobranzas y BI. El modo `demo` queda reservado para pruebas aisladas y sus documentos nunca se consideran fiscales. Reinicie el servidor después de cambiar la configuración.

El diagnóstico `GET /api/nubefact/configuracion` informa modo, host y campos faltantes, pero nunca devuelve el token ni el identificador completo de la ruta.

## Uso en LoginWorld

En Facturación y Guías de remisión se muestran el ambiente configurado y las series. El enlace **Ir a validación SUNAT** abre el listado del módulo. En Facturación, la columna **Validación SUNAT** muestra los botones. En Guías de remisión, la columna **Validación SUNAT** muestra solo el estado y los botones (**Enviar vía Nubefact**, **Consultar estado**, **PDF/XML/CDR Nubefact**, vista previa PDF/XML y **Editar**) están en la columna **Acciones**, para documentos de servicio y de la pestaña **Manual**.

### Facturas

1. Prepare y revise la factura.
2. Pulse **Enviar vía Nubefact** y confirme el ambiente mostrado.
3. Si queda procesando, pulse **Consultar estado**.
4. Cuando SUNAT responda, descargue **PDF Nubefact**, **XML Nubefact** y **CDR Nubefact**.

### GRE Transportista

1. Si la guía proviene de una operación, registre la GRE Remitente externa.
2. Prepare la GRE Transportista, incluida la fecha de entrega al transportista.
3. Pulse **Enviar vía Nubefact**.
4. Use **Consultar estado** hasta recibir la respuesta SUNAT.
5. Conserve PDF, XML y CDR. Nubefact solo genera estos archivos cuando SUNAT acepta la GRE.

Nubefact admite un solo `sunat_envio_indicador`. LoginWorld mapea pagador, retorno de vehículo, retorno con envases y transporte subcontratado; bloquea combinaciones que perderían información. El transbordo programado permanece disponible para el canal SUNAT directo porque el manual JSON de Nubefact no publica un indicador equivalente.

## Seguridad e idempotencia

- Nunca se guarda el token en MongoDB, respuestas, auditoría o logs.
- Los archivos base64 y los intentos están excluidos de consultas normales y de auditoría.
- Un documento iniciado por Nubefact no puede enviarse también por el canal SUNAT directo, ni al revés.
- Ante timeout o respuesta ambigua, LoginWorld consulta primero el mismo número antes de permitir otro intento.
- El correlativo de Nubefact y la reserva de envío se guardan en una sola transacción, incluso al recuperar un borrador histórico con otra serie.
- Una factura o GRE rechazada no se reenvía con el mismo correlativo.
- Solo los roles con permisos de gestión pueden emitir; los permisos de lectura permiten consultar estado y descargar archivos.

## Endpoints

- `GET /api/nubefact/configuracion`
- `POST /api/facturas/:id/nubefact/enviar`
- `GET /api/facturas/:id/nubefact/estado`
- `GET /api/facturas/:id/nubefact/{pdf|xml|cdr}`
- `POST /api/guias-remision/:id/nubefact/enviar`
- `GET /api/guias-remision/:id/nubefact/estado`
- `GET /api/guias-remision/:id/nubefact/{pdf|xml|cdr}`

## Configuración de producción

1. Contrate/active en Nubefact el plan con integración JSON y GRE Transportista.
2. Complete la activación SUNAT desde el panel de Nubefact.
3. Confirme series `FXXX` y `VXXX` exclusivas y alinee sus correlativos con MongoDB.
4. Mantenga `NUBEFACT_MODO=produccion`, reinicie y verifique el aviso verde en ambas pantallas.
5. Haga una emisión controlada de producción y confirme PDF, XML y CDR antes de operar normalmente.

No cambie a producción usando una ruta o cuenta que todavía figure como Demo en Nubefact.
