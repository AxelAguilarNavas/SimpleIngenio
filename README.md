# Simple Ingenio

**Grandes ideas para tu día a día.**

Simple Ingenio es una marca digital multinicho que crea y vende productos digitales de bajo costo (ebooks, guías prácticas, plantillas y recursos descargables) para resolver problemas cotidianos. Mercado objetivo: Latinoamérica, en español. Dominio: [simpleingenio.com](https://simpleingenio.com).

El contexto completo del proyecto está en [CONTEXTO.md](CONTEXTO.md).

## Contenido

| Archivo | Descripción |
|---|---|
| `index.html` | Página de inicio con catálogo filtrable por tema, buscador y secciones de compra. HTML, CSS y JS puro, sin dependencias. |
| `assets/utm.js` | Seguimiento UTM hacia n8n/Airtable y paso de UTM a los enlaces de venta. |
| `assets/logo.webp`, `assets/banner.webp` | Logo (también favicon) y banner de la marca. |
| `CONTEXTO.md` | Contexto del proyecto, decisiones técnicas y estado actual. |

## Ver el sitio en local

No requiere instalación. Abre `index.html` en el navegador o sirve la carpeta:

```bash
python3 -m http.server 8000
```

> Al abrir la página se envía un evento `visita` al webhook de producción de n8n, que crea datos reales. Para pruebas aisladas, cambia `ENDPOINT` en `assets/utm.js`.

## Editar el catálogo

Los productos y temas están en las listas `PRODUCTOS` y `NICHOS`, al final de `index.html`. Cada producto define su tema, título, formato, descripción, precio y `url` de su página de venta. Los productos actuales son de ejemplo.

## Seguimiento UTM

`assets/utm.js` registra visitas en el flujo de n8n «UTM - Tracking a Airtable»:

- Lee los UTM de la URL, conserva la primera atribución y actualiza la última (guardadas en `localStorage`).
- Envía `visita` al cargar y reutiliza el `contacto_id` que devuelve el flujo.
- Añade la última atribución a los enlaces hacia `simpleingenio.com` y Hotmart.
- Otros eventos: `SITracking.track('intento_agendar')` y `SITracking.track('cita_agendada', {...})`.

Pendiente: permitir el origen de `simpleingenio.com` en CORS del nodo Webhook de n8n.

## Identidad visual

Verde azulado `#04524b`, naranja `#ff8200` y crema `#fdf5e6`. Tipografías: Plus Jakarta Sans e Inter.

## Primer producto

**De Problemas a Sistemas**: ebook para identificar problemas, convertirlos en prompts y armar sistemas de trabajo reutilizables con inteligencia artificial.

## Publicar páginas de productos

En cada página pública nueva o duplicada, incluidas variantes A/B, integrar una sola vez el píxel de Meta 1811194633327085 con PageView. Tomar como modelo el script de la cabecera y el bloque noscript al inicio del cuerpo de `index.html`. Conservar el seguimiento UTM. Verificar las solicitudes en el dominio y comprobar que una recarga produzca un solo evento. En la bóveda, consultar «07 - Sitio web / Meta Pixel - Simple Ingenio.md» y ejecutar `python3 ../verificar_pixel.py` desde la raíz del repositorio.
