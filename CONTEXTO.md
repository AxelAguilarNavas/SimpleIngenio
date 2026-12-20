# Simple Ingenio — Contexto del proyecto

> Documento de contexto. Describe qué es Simple Ingenio, cómo está planteado y qué criterios guían su desarrollo.

## Descripción

Simple Ingenio es una marca digital multinicho dedicada a la creación, comercialización y distribución de productos digitales de bajo costo, principalmente ebooks, guías prácticas, plantillas y recursos descargables orientados a resolver problemas cotidianos.

El proyecto forma parte del desafío **«Tu Primera Venta»**, cuyo objetivo es validar productos digitales mediante campañas publicitarias en Meta Ads, buscando generar las primeras ventas durante las primeras 24 a 48 horas de lanzamiento.

## Arquitectura del proyecto

- **Marca:** Simple Ingenio.
- **Dominio principal:** simpleingenio.com.
- **Mercado objetivo:** Latinoamérica.
- **Idioma principal:** español.
- **Nichos:** inteligencia artificial, productividad, gastronomía, emprendimiento, finanzas y otros.
- **Identidad visual:** minimalista, moderna, accesible y profesional.
- **Dependencia de marca personal:** ninguna como principio de diseño.

## Primer producto en desarrollo

**De Problemas a Sistemas**

Ebook que enseña a identificar problemas, transformarlos en prompts y convertirlos en sistemas de trabajo reutilizables mediante inteligencia artificial.

## Consideraciones para el desarrollo tecnológico

La plataforma deberá diseñarse con una arquitectura modular, escalable y reutilizable que permita incorporar nuevos productos sin reconstruir el sitio web.

Cada producto deberá poder contar con su propia:

- identidad comercial,
- landing page,
- creativos,
- ofertas,
- checkout,
- seguimiento publicitario,

manteniendo la identidad general de Simple Ingenio.

**Prioridades técnicas:**

- Rendimiento.
- Experiencia móvil.
- Optimización de conversiones.
- Integración con Meta Pixel, Conversion API, parámetros UTM y herramientas de analítica.

## Seguimiento UTM

Integrado en [assets/utm.js](assets/utm.js) y cargado desde `index.html`. Envía eventos al flujo de n8n «UTM - Tracking a Airtable» (`POST https://n8n.srv902776.hstgr.cloud/webhook/utm-tracking`, JSON en la raíz), que los guarda en las tablas **Eventos UTM** y **Contactos** de Airtable.

- `sistema`: `SimpleIngenio.com`.
- Lee los cinco UTM de la URL de entrada; conserva la primera atribución (`utm_primera_visita`) y actualiza la última (`utm_ultima_visita`). Se guarda en `localStorage` (`si_utm_v1`).
- Primera solicitud sin `contacto_id`; el flujo devuelve uno y se reutiliza en los siguientes eventos. Las solicitudes van en serie para no duplicar contactos.
- Eventos válidos: `visita` (automático al cargar), `click_compra` (automático al pulsar un enlace de pago, ver [instrucciones](README.md#seguimiento-utm)), `intento_agendar` y `cita_agendada`. Se pueden lanzar con `SITracking.track(evento, extra)`.
- Sin reintentos (repetir una solicitud puede duplicar el evento). `cita_agendada` activa un WhatsApp a un suscriptor fijo del flujo: verificar el destinatario antes de usarlo.
- Paso de UTM: al hacer clic (o copiar el enlace), los enlaces hacia `simpleingenio.com` y Hotmart (páginas de venta y checkout, excepto `help.hotmart.com`) reciben la última atribución como parámetros `utm_*`. Si el enlace ya trae UTM propios, se respetan sin mezclar campañas.
- Privacidad: en `pagina` solo se envía origen y ruta, sin parámetros de la URL; el flujo guarda el cuerpo completo en «Payload crudo JSON».

## Identidad de marca (referencia visual)

- **Lema:** «Grandes ideas para tu día a día.»
- **Colores:** verde azulado oscuro (`#04524b`), naranja (`#ff8200`) y fondo crema (`#fdf5e6`).
- **Logo:** wordmark «Simple Ingenio» en tipografía redondeada y gruesa, con un destello naranja sobre la «i». Archivos en `assets/` (`logo.webp`, `banner.webp`).

## Estado actual

- `index.html`: página de inicio de ejemplo con catálogo filtrable por nicho. Los 9 productos, precios y enlaces son de muestra y se editan en la lista `PRODUCTOS` al final del archivo.
- Pagos previstos mediante Hotmart (según el ejemplo de la página de inicio).

## Regla para cada nuevo producto

Toda página pública de Simple Ingenio debe cargar una vez [assets/meta-pixel.js](assets/meta-pixel.js) y conservar el respaldo HTML sin JavaScript. Seguir la verificación del README. Excluir archivos privados y descargables.
