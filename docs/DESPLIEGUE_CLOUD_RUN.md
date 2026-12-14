# Despliegue de Loginworld en Google Cloud Run

Esta aplicación puede publicarse como un único servicio de Cloud Run. La interfaz y la API usan la misma URL HTTPS; MongoDB Atlas sigue alojando los datos.

## Enlaces necesarios

- Crear o seleccionar proyecto: https://console.cloud.google.com/projectcreate
- Vincular facturación: https://console.cloud.google.com/billing/linkedaccount
- Cloud Run: https://console.cloud.google.com/run
- Activar Cloud Run API: https://console.cloud.google.com/apis/library/run.googleapis.com
- Secret Manager: https://console.cloud.google.com/security/secret-manager
- Cloud Shell: https://shell.cloud.google.com
- MongoDB Atlas, acceso de red: https://cloud.mongodb.com/v2#/security/network/accessList
- Precios de Cloud Run: https://cloud.google.com/run/pricing
- Calculadora de Google Cloud: https://cloud.google.com/products/calculator

Después de seleccionar un proyecto en Google Cloud, mantenga ese mismo proyecto activo en todas las páginas.

## 1. Preparar MongoDB Atlas

Cloud Run usa direcciones de salida dinámicas de forma predeterminada. Para producción, la opción recomendada es asignarle una IP de salida fija mediante Direct VPC egress y Cloud NAT, y permitir solamente esa IP `/32` en Atlas.

Para una prueba inicial se puede permitir temporalmente `0.0.0.0/0` en Atlas, pero esto deja el intento de conexión abierto desde Internet y no se recomienda como configuración permanente. En cualquier caso, use un usuario de base de datos exclusivo para la aplicación, contraseña larga y privilegios limitados a `mi_logistica`.

Antes de publicar, cambie la contraseña del usuario MongoDB que actualmente usa el `.env` local y actualice el URI de conexión.

## 2. Crear secretos

En Secret Manager cree estos cuatro secretos:

| Nombre | Contenido |
|---|---|
| `loginworld-mongo-uri` | URI completo de MongoDB Atlas con la contraseña nueva |
| `loginworld-auth-token` | Cadena aleatoria de por lo menos 64 caracteres |
| `loginworld-nubefact-api-url` | Ruta HTTPS completa de la cuenta productiva de Nubefact |
| `loginworld-nubefact-api-token` | Token privado de la API productiva de Nubefact |

No copie el archivo `.env` a Cloud Run. La configuración preparada excluye automáticamente `.env`, certificados y claves del contexto de construcción.

Conceda a la cuenta de servicio usada por Cloud Run el rol **Secret Manager Secret Accessor** solamente sobre estos cuatro secretos.

## 3. Desplegar

La máquina actual no tiene Google Cloud CLI instalado. Puede instalarlo o abrir Cloud Shell. Desde la carpeta del proyecto ejecute:

```powershell
.\scripts\deploy-cloud-run.ps1 -ProjectId "SU_PROJECT_ID"
```

El script despliega en Santiago (`southamerica-west1`), configura Nubefact como proveedor fiscal principal en modo producción, permite acceso HTTPS público al servicio y mantiene el acceso funcional protegido por el inicio de sesión de Loginworld. Al terminar imprime una URL similar a:

```text
https://loginworld-XXXXXXXXXX-xx.a.run.app
```

Si una nueva versión de un secreto no es la versión `1`, indique su número:

```powershell
.\scripts\deploy-cloud-run.ps1 -ProjectId "SU_PROJECT_ID" -MongoSecretVersion 2 -AuthSecretVersion 2
```

Si una nueva versión corresponde a Nubefact, indíquela también sin copiar su contenido a la línea de comandos:

```powershell
.\scripts\deploy-cloud-run.ps1 -ProjectId "SU_PROJECT_ID" -NubefactApiUrlSecretVersion 2 -NubefactTokenSecretVersion 2
```

## 4. Verificar

Compruebe estas direcciones, sustituyendo la URL real:

- Aplicación: `https://URL-DE-CLOUD-RUN/`
- Estado: `https://URL-DE-CLOUD-RUN/healthz`

El estado correcto responde con HTTP 200 y `{"estado":"ok"}`. Después inicie sesión y valide las funciones esenciales sin activar todavía el envío real a SUNAT.

En Facturación y GRE, el diagnóstico de Nubefact debe mostrar **PRODUCCIÓN**, las series correctas y ningún campo faltante antes de realizar una emisión controlada.

## 5. Dominio propio (opcional)

La URL `run.app` funciona con HTTPS y no requiere comprar dominio. Si desea una dirección como `sistema.loginworld.pe`, configure un dominio propio después de verificar el servicio. El DNS y el certificado se gestionan aparte; no son necesarios para empezar.

## Configuración SUNAT

El primer despliegue mantiene `SUNAT_HABILITADO=false`. Para activarlo se deben cargar en Secret Manager las credenciales SUNAT y el certificado P12/PFX, montar el certificado como archivo dentro del contenedor y recién entonces crear una nueva revisión. No incluya el certificado ni sus claves en la imagen.

### Consulta de RUC de personas naturales y jurídicas

Los RUC `10` y `20` se consultan en ConsultadeRUC.pe y sin token no hay consulta automática. Para habilitarla en desarrollo local, genere un token, guárdelo como `SUNAT_RUC_API_TOKEN` en `.env`, deje `SUNAT_RUC_API_URL` vacía y reinicie el servidor. [Autenticación de ConsultadeRUC.pe](https://consultaderuc.pe/api-docs#autenticacion)

En Cloud Run, guarde el token en Secret Manager y conceda a la cuenta de servicio acceso a ese secreto. Incluya su nombre y versión en cada despliegue que deba habilitar la consulta de RUC `10`.

```powershell
.\scripts\deploy-cloud-run.ps1 -ProjectId "SU_PROJECT_ID" -SunatRucTokenSecret "loginworld-ruc-api-token" -SunatRucTokenSecretVersion 1
```

La consulta de RUC está disponible con independencia de `SUNAT_HABILITADO`, que controla la emisión electrónica.
