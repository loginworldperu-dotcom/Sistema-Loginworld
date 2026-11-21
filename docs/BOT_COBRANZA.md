# Bot de cobranza

Módulo **Finanzas → Bot de cobranza**. Envía recordatorios por correo a los **clientes** que mantienen facturas con saldo pendiente (misma cartera que Finanzas → Cobros: facturas aceptadas en producción, saldo menos cobros registrados).

## Qué se configura

1. **Remitente**: nombre visible, correo remitente y "responder a". La interfaz solo indica si el servicio de correo está conectado; no muestra datos técnicos.
2. **Programación**: activar/pausar, hora (Lima), días de la semana, estados de factura a recordar (vencidas, vencen hoy, por vencer…) y días mínimos entre recordatorios al mismo cliente.
3. **Mensaje**: asunto, CC y cuerpo con variables `{cliente}`, `{ruc}`, `{facturas}` (tabla), `{saldo_total}`, `{cantidad_facturas}`, `{vencimiento_mas_antiguo}`, `{dias_vencida}`, `{empresa}`, `{remitente}`, `{fecha}`. Vista previa en vivo.
4. **Destinatarios**: correo(s) por cliente (RUC), con sugerencias tomadas de sus solicitantes; se puede excluir un cliente.

Se envía un solo correo por cliente con todas sus facturas en los estados elegidos. Cada envío queda en la colección `bot_cobranza_envios` (historial visible en el módulo).

## Conexión al servidor de correo (área técnica)

Se define solo con variables de entorno (`.env` o Secret Manager en Cloud Run): `SMTP_HOST` (por defecto `smtp.gmail.com`), `SMTP_PORT` (por defecto 465), `SMTP_SECURE` (opcional), `SMTP_USER` y `SMTP_PASS`. Con Gmail use una contraseña de aplicación. El correo del remitente configurado en el módulo debe ser `SMTP_USER` o un alias autorizado en esa cuenta; si se deja vacío, se usa `SMTP_USER`. Tras cambiar estas variables hay que reiniciar el servidor.

## Envío automático

`server.js` inicia un programador que revisa cada minuto. Si el bot está activo, es un día configurado y ya pasó la hora, se ejecuta **una vez por día** (reclamo atómico en MongoDB, seguro con varias instancias). En Cloud Run el contenedor debe estar encendido a esa hora (instancia mínima 1 o una invocación programada); si no, el envío ocurre cuando la instancia vuelva a levantarse ese día.

## Permisos

`BOT_COBRANZA_VER` y `BOT_COBRANZA_GESTIONAR`: DEVELOPER, ADMIN y FINANZAS.

## API

`GET/PUT /api/bot-cobranza/configuracion`, `GET /api/bot-cobranza/pendientes`, `POST /api/bot-cobranza/vista-previa`, `POST /api/bot-cobranza/prueba`, `POST /api/bot-cobranza/enviar`, `GET /api/bot-cobranza/historial`.
