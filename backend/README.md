# LABFICAT: correo y verificación del proceso

Ejecutar desde `backend`: `npm ci`, configurar `.env` a partir de `.env.example` y `npm start`.

## Correo Gmail

Configurar `MAIL_PROVIDER=gmail-api`, `GMAIL_USER`, `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` y `GMAIL_REFRESH_TOKEN`. Las credenciales permanecen exclusivamente en el backend. `PUBLIC_FRONTEND_URL` debe apuntar al frontend público de ese mismo entorno y su base de datos; no usar localhost en los mensajes a clientes.

Para autorizar el buzón desde un equipo local, crear un cliente OAuth de escritorio y ejecutar `node scripts/configurar-gmail.mjs /ruta/al/cliente.json`. El asistente verifica que se autorice `labficat2026@gmail.com` y solicita únicamente identificación y envío de mensajes. No subir el JSON ni `.env` al repositorio. En Render deben configurarse las variables por separado.

Una aplicación OAuth en modo Prueba puede necesitar nueva autorización al vencer su token de actualización. Antes de una operación permanente, revisar el estado de publicación y las condiciones de Google; una prueba de envío no acredita una autorización permanente.

Las ofertas tienen su cola de correo. Las notificaciones automáticas nuevas se procesan cada 15 segundos, con un máximo de tres intentos y cinco minutos entre reintentos por fallo. Las notificaciones históricas sin `envio_automatico=true` se mantienen para revisión manual. El estado «enviada» acredita aceptación del proveedor, no lectura del destinatario ni llegada garantizada a la bandeja principal.

## Recorrido operativo

Cliente → solicitud y oferta → aceptación firmada → pago simulado cuando corresponda → recepción y muestras → análisis → validación → informe disponible → correo, encuesta y descarga privada → devolución o conservación y disposición.

- Los resultados validados e históricos no se sobrescriben; una repetición crea una nueva ejecución y conserva el motivo y el resultado anterior. Solo la última ejecución de cada parámetro se usa en el informe.
- En Muestras, «Rótulo, ubicación y conservación» permite descargar el rótulo, confirmar su colocación y registrar movimientos con historial.
- La conservación comienza explícitamente después del análisis: siete días hábiles del calendario colombiano. Desde dos días antes del vencimiento se prepara el aviso automático. El desecho exige periodo vencido y aviso aceptado por el proveedor; la devolución al cliente permite salida anticipada después del análisis.
- Las respuestas a incidencias requieren el enlace privado de la muestra. Se admiten dos adjuntos PDF/PNG/JPG de hasta 1 MB cada uno. Las descargas se autorizan por muestra o por sesión del personal.
- La facturación y el pago son académicos: sin pasarela real ni comunicaciones con DIAN. Marcar una factura como enviada requiere enviar efectivamente su documento PDF por correo.

## Verificación

Pruebas rápidas: `node --test tests/correo-plantilla.test.mjs tests/dias-habiles.test.mjs tests/roles.test.mjs tests/tutorial.test.mjs`.

Integración: iniciar un replica set MongoDB local en `127.0.0.1:27019`, denominado `labficatOfertas`, y ejecutar `node tests/ofertas.test.mjs` y `TEST_ROL=encargado node tests/ofertas.test.mjs`. Estas pruebas usan bases locales independientes y correo interceptado; no envían mensajes reales a clientes. El envío real se comprueba aparte en el buzón del destinatario.
