param(
    [Parameter(Mandatory = $true)]
    [ValidatePattern('^[a-z][a-z0-9-]{4,28}[a-z0-9]$')]
    [string]$ProjectId,

    [string]$Region = "southamerica-west1",
    [string]$ServiceName = "loginworld",
    [string]$MongoSecret = "loginworld-mongo-uri",
    [int]$MongoSecretVersion = 1,
    [string]$AuthSecret = "loginworld-auth-token",
    [int]$AuthSecretVersion = 1,
    [string]$NubefactApiUrlSecret = "loginworld-nubefact-api-url",
    [int]$NubefactApiUrlSecretVersion = 1,
    [string]$NubefactTokenSecret = "loginworld-nubefact-api-token",
    [int]$NubefactTokenSecretVersion = 1,
    [ValidatePattern('^F[A-Z0-9]{3}$')]
    [string]$NubefactFacturaSerie = "FFF1",
    [ValidatePattern('^V[A-Z0-9]{3}$')]
    [string]$NubefactGreSerie = "VVV1",
    [ValidateRange(0, 2147483647)]
    [int]$NubefactFacturaCorrelativoInicial = 0,
    [ValidateRange(0, 2147483647)]
    [int]$NubefactGreCorrelativoInicial = 1,
    [string]$SunatRucTokenSecret = "",
    [int]$SunatRucTokenSecretVersion = 1
)

$ErrorActionPreference = "Stop"

if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
    throw "No se encontró gcloud. Instale Google Cloud CLI o ejecute este comando desde Cloud Shell."
}

gcloud config set project $ProjectId
if ($LASTEXITCODE -ne 0) { throw "No se pudo seleccionar el proyecto de Google Cloud." }

$secretos = @(
    "MONGO_URI=${MongoSecret}:${MongoSecretVersion}"
    "AUTH_TOKEN_SECRET=${AuthSecret}:${AuthSecretVersion}"
    "NUBEFACT_API_URL=${NubefactApiUrlSecret}:${NubefactApiUrlSecretVersion}"
    "NUBEFACT_API_TOKEN=${NubefactTokenSecret}:${NubefactTokenSecretVersion}"
)
if ($SunatRucTokenSecret) {
    $secretos += "SUNAT_RUC_API_TOKEN=${SunatRucTokenSecret}:${SunatRucTokenSecretVersion}"
}

gcloud run deploy $ServiceName `
    --source . `
    --project $ProjectId `
    --region $Region `
    --allow-unauthenticated `
    --set-env-vars "NODE_ENV=production,AUTH_TOKEN_TTL_HOURS=8,SUNAT_HABILITADO=false,EMISION_FISCAL_PROVEEDOR=nubefact,NUBEFACT_MODO=produccion,NUBEFACT_TIMEOUT_MS=30000,NUBEFACT_FACTURA_SERIE=${NubefactFacturaSerie},NUBEFACT_GRE_TRANSPORTISTA_SERIE=${NubefactGreSerie},NUBEFACT_FACTURA_CORRELATIVO_INICIAL=${NubefactFacturaCorrelativoInicial},NUBEFACT_GRE_TRANSPORTISTA_CORRELATIVO_INICIAL=${NubefactGreCorrelativoInicial}" `
    --set-secrets ($secretos -join ',') `
    --cpu 1 `
    --memory 512Mi `
    --concurrency 40 `
    --min-instances 0 `
    --max-instances 3 `
    --timeout 300

if ($LASTEXITCODE -ne 0) { throw "El despliegue de Cloud Run no terminó correctamente." }

gcloud run services describe $ServiceName `
    --project $ProjectId `
    --region $Region `
    --format "value(status.url)"
