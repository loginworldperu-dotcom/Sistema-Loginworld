# Bot de cobranza

Módulo **Finanzas → Bot de cobranza**. Envía recordatorios por correo a los **clientes** que mantienen facturas con saldo pendiente (misma cartera que Finanzas → Cobros: facturas aceptadas en producción, saldo menos cobros registrados).

## Qué se configura

1. **Remitente**: nombre que verá el cliente, correo que envía y su **contraseña de aplicación** (guía paso a paso en pantalla). El servidor de correo se detecta solo por el dominio (Gmail, Outlook/Microsoft 365, Yahoo, Zoho o dominios propios por sus registros MX). La contraseña se guarda cifrada (AES-256-GCM) y nunca se muestra. El botón **Enviar prueba ahora** guarda y envía un recordatorio de ejemplo al correo indicado.
2. **Programación**: activar/pausar, hora (Lima), días de la semana, estados de factura a recordar (vencidas, vencen hoy, por vencer…) y días mínimos entre recordatorios al mismo cliente.
3. **Mensaje**: asunto, CC y cuerpo con variables `{cliente}`, `{ruc}`, `{facturas}` (tabla), `{saldo_total}`, `{cantidad_facturas}`, `{vencimiento_mas_antiguo}`, `{dias_vencida}`, `{empresa}`, `{remitente}`, `{fecha}`. Vista previa en vivo.
4. **Destinatarios**: correo(s) por cliente (RUC), con sugerencias tomadas de sus solicitantes; se puede excluir un cliente.

Se envía un solo correo por cliente con todas sus facturas en los estados elegidos. Cada envío queda en la colección `bot_cobranza_envios` (historial visible en el módulo).

## Conexión administrada por el área técnica (opcional)

Si se definen `SMTP_USER` y `SMTP_PASS` en el entorno (con `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` opcionales), tienen prioridad y el módulo oculta el campo de contraseña. Tras cambiarlas hay que reiniciar el servidor.

La clave de cifrado de la contraseña se deriva de `BOT_COBRANZA_CLAVE`, `AUTH_TOKEN_SECRET` o `MONGO_URI` (el primero definido). Si se cambia esa variable, hay que volver a ingresar la contraseña de aplicación en el módulo.

Los errores del servidor de correo se muestran con mensajes claros (contraseña incorrecta, sin conexión, destino rechazado) y los correos se validan al guardar, incluyendo errores típicos como `gmai.com`.

## Envío automático

`server.js` inicia un programador que revisa cada minuto. Si el bot está activo, es un día configurado y ya pasó la hora, se ejecuta **una vez por día** (reclamo atómico en MongoDB, seguro con varias instancias). En Cloud Run el contenedor debe estar encendido a esa hora (instancia mínima 1 o una invocación programada); si no, el envío ocurre cuando la instancia vuelva a levantarse ese día.

## Permisos

`BOT_COBRANZA_VER` y `BOT_COBRANZA_GESTIONAR`: DEVELOPER, ADMIN y FINANZAS.

## API

`GET/PUT /api/bot-cobranza/configuracion`, `GET /api/bot-cobranza/pendientes`, `POST /api/bot-cobranza/vista-previa`, `POST /api/bot-cobranza/prueba`, `POST /api/bot-cobranza/enviar`, `GET /api/bot-cobranza/historial`.
