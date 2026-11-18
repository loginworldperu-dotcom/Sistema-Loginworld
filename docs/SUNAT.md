# Vinculación de LoginWorld con SUNAT

El sistema queda preparado para generar XML UBL 2.1, firmarlo con un certificado PKCS#12, enviar facturas mediante `sendBill`, enviar GRE Transportista mediante la API REST de SUNAT y guardar la CDR. La emisión real permanece bloqueada mientras la configuración esté incompleta.

## 1. Trámites previos en SUNAT

1. Confirme en SOL que la empresa tiene calidad de emisor electrónico en **SEE - Del Contribuyente**, RUC activo y domicilio fiscal habido.
2. Obtenga un certificado digital vigente cuyo titular y RUC correspondan al emisor. Guárdelo fuera del repositorio, por ejemplo en `certificados/certificado-sunat.pfx`.
3. Cree un usuario SOL secundario y asígnele el perfil de envío de documentos electrónicos. No use las credenciales personales del representante legal.
4. En SOL, entre a **Credenciales de API SUNAT → Gestión Credenciales de API SUNAT**, registre esta aplicación y marque **GRE Emisión de Comprobantes `/v1/contribuyente/gem`**. Copie `client_id` y `client_secret`.
5. Defina las series del SEE del contribuyente. Para factura debe ser `FXXX`; para GRE Transportista, `VXXX`. Verifique que no estén siendo usadas por otro sistema y mantenga un único correlativo por serie.

## 2. Configuración del servidor

Copie las variables de `.env.sunat.example` al archivo `.env` existente y complete todos los valores. No copie secretos al código ni a Git.

Empiece así:

```dotenv
SUNAT_HABILITADO=true
SUNAT_MODO=beta
```

En beta se usa el servicio oficial de pruebas de facturas. Las GRE emplean la API indicada por SUNAT y requieren las credenciales API reales. Antes de producción, valide el XML con las herramientas/XSD vigentes de SUNAT y haga una emisión controlada.

Cuando las pruebas den CDR aceptadas, cambie únicamente:

```dotenv
SUNAT_MODO=produccion
```

Reinicie el servidor después de cambiar `.env`. En las pantallas **Guías de remisión** y **Facturación** aparecerá “SUNAT PRODUCCIÓN lista” cuando la configuración sea completa.

## 3. Flujo dentro del sistema

### GRE Transportista

1. Registre la GRE Remitente del cliente, incluidas dirección, ubigeo de seis dígitos y código de local.
   En el módulo de guías puede seleccionar departamento, provincia y distrito; el sistema completa el ubigeo desde el catálogo local del INEI. El código permanece editable y también se intenta reconocer automáticamente desde la dirección. Si la operación no tiene punto de partida, se propone la dirección fiscal y el ubigeo configurados para el emisor.
2. Prepare la GRE Transportista. La serie se toma de `SUNAT_GRE_TRANSPORTISTA_SERIE`.
3. Descargue **XML** si necesita revisar el borrador.
4. Pulse **Enviar SUNAT** antes del inicio del traslado.
5. Use **Consultar SUNAT** hasta obtener `ACEPTADA`, `OBSERVADA` o `RECHAZADA`.
6. Descargue y conserve la **CDR**. Solo una GRE aceptada (o aceptada con observación) sustenta el traslado.

### Factura

1. Prepare la factura desde una preliquidación aprobada. La serie se toma de `SUNAT_FACTURA_SERIE`.
2. Revise PDF y XML.
3. Pulse **Enviar SUNAT**. La respuesta es síncrona y actualiza el estado con la CDR.
4. Descargue XML y CDR. El XML descargado después del envío es exactamente el documento firmado que se transmitió.

El PDF cambia automáticamente de borrador a representación impresa aceptada e incorpora el QR del documento cuando existe una CDR aceptada.

Un XML descargado antes del envío es un borrador sin firma y lleva la cabecera HTTP `X-SUNAT-Signature: draft-unsigned`; no tiene validez tributaria. Después de un envío exitoso, se entrega el XML firmado (`signed`).

## 4. Datos que deben revisarse antes de producir

- Razón social, dirección, ubigeo y código de local del emisor según ficha RUC.
- Cuenta de detracciones del Banco de la Nación y código `027` para transporte de carga cuando corresponda.
- RUC y razón social del cliente.
- Ubigeos y direcciones de partida/llegada de cada GRE.
- Placa, registro MTC, DNI y licencia del conductor.
- Series exclusivas y correlativos iniciales. Si ya existen comprobantes con esas series, alinee en MongoDB la colección `correlativos` antes de emitir.
- Fecha/hora del servidor en zona `America/Lima`.

## 5. Operación y seguridad

- Haga respaldo de MongoDB: allí se conserva el XML exacto enviado, su hash SHA-256, ticket y CDR.
- Restrinja lectura del `.env` y del PFX al usuario del proceso Node.js.
- Rote de inmediato una clave SOL o contraseña de certificado expuesta.
- No reenvíe a ciegas un documento cuando haya una interrupción: revise primero el estado en SOL para evitar duplicidad.
- Las reglas/XSD de SUNAT cambian. Antes de cada despliegue tributario relevante, valide contra la versión publicada vigente.

## 6. Endpoints agregados

- `GET /api/sunat/configuracion`: diagnóstico sin revelar secretos.
- `GET /api/facturas/:id/xml`, `POST /api/facturas/:id/sunat/enviar`, `GET /api/facturas/:id/sunat/cdr`.
- `GET /api/guias-remision/:id/xml`, `POST /api/guias-remision/:id/sunat/enviar`, `GET /api/guias-remision/:id/sunat/estado`, `GET /api/guias-remision/:id/sunat/cdr`.
