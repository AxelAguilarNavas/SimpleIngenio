# Simple Ingenio

**Grandes ideas para tu día a día.**

Simple Ingenio es una marca digital multinicho que crea y vende productos digitales de bajo costo (ebooks, guías prácticas, plantillas y recursos descargables) para resolver problemas cotidianos. Mercado objetivo: Latinoamérica, en español. Dominio: [simpleingenio.com](https://simpleingenio.com).

El contexto completo del proyecto está en [CONTEXTO.md](CONTEXTO.md).

## Contenido

| Archivo | Descripción |
|---|---|
| `index.html` | Página de inicio con catálogo filtrable por tema, buscador y secciones de compra. HTML, CSS y JS puro, sin dependencias. |
| `assets/utm-v2.js` | Seguimiento UTM hacia n8n/Airtable y paso de UTM a los enlaces de venta. |
| `assets/logo.webp`, `assets/banner.webp` | Logo (también favicon) y banner de la marca. |
| `CONTEXTO.md` | Contexto del proyecto, decisiones técnicas y estado actual. |

## Ver el sitio en local

No requiere instalación. Abre `index.html` en el navegador o sirve la carpeta:

```bash
python3 -m http.server 8000
```

> Al abrir la página se envía un evento `visita` al webhook de producción de n8n, que crea datos reales. Para pruebas aisladas intercepta las solicitudes o configura data-webhook en una copia y ajusta su CSP. Utiliza el servidor local para resolver las rutas absolutas.

## Editar el catálogo

Los productos y temas están en las listas `PRODUCTOS` y `NICHOS`, al final de `index.html`. Cada producto define su tema, título, formato, descripción, precio y `url` de su página de venta. Los productos actuales son de ejemplo.

## Seguimiento UTM

En el catálogo y las variantes A y B, mantener en la cabecera la CSP después de charset, seguida de `/assets/utm-migracion.js`, `/assets/utm-v2.js?v=2.0.0` (ambos síncronos), `/assets/utm-enlaces.js` y el píxel compartido (ambos con defer). Copiar las etiquetas de una página vigente. Recalcular en script-src el SHA-256 en base64 del contenido exacto de cada script en línea al editarlo. No habilitar scripts en línea globalmente.

- Conservar V2 sin cambios. La migración conserva campañas de si_utm_v1 sin importar cid. La coordinación de pestañas depende del bloqueo, las claves y la sesión de 30 minutos de V2 2.0.0. Revalidarla al actualizar. Los reintentos se deduplican en el receptor por evento_id.
- El catálogo registra clic. En cada enlace directo a pago usar `data-utm-evento="click_compra" data-utm-producto="DPV-P001" data-utm-boton="comprar_1" data-utm-posicion="1"`, adaptando producto y número. Evitar manejadores de seguimiento adicionales. La intención de compra no confirma pagos.
- El adaptador propaga las UTM vigentes al sitio y a Hotmart, respeta campañas propias y excluye ayuda. Evitar datos sensibles en URL y fragmentos. La entrega se realiza en Hotmart.
- Probar en copia aislada con webhook simulado y pagos interceptados. Para una prueba autorizada del receptor usar data-prueba="true" y data-lote="si-qa-<UUID>" en la etiqueta V2 de la copia. Verificar ok:true, contacto, visita, clic, campaña, posiciones y ausencia de duplicados por evento_id. Excluir los lotes de prueba. No publicar esas etiquetas.

## Identidad visual

Verde azulado `#04524b`, naranja `#ff8200` y crema `#fdf5e6`. Tipografías: Plus Jakarta Sans e Inter.

## Primer producto

**De Problemas a Sistemas**: ebook para identificar problemas, convertirlos en prompts y armar sistemas de trabajo reutilizables con inteligencia artificial.

## Publicar páginas de productos

En toda página pública o variante, importar una vez [assets/meta-pixel.js](assets/meta-pixel.js) (v3.0.0) con `defer` en la cabecera, sin `async` ni `type="module"`. Ajustar la ruta relativa al nivel de la página, agregar `?v=3.0.0` y copiar solo el bloque `noscript` del cuerpo de la portada. La lógica se mantiene exclusivamente en el archivo compartido.

- Página general: `<script defer src="assets/meta-pixel.js?v=3.0.0"></script>`.
- Página de producto: igual, con `data-producto="DPV-P001"` (el mismo ID de sus `data-utm-producto`). Envía `PageView` y `ViewContent` con el producto.
- Producto nuevo: una línea en `PRODUCTOS` dentro del archivo compartido y `data-producto` en su página. Cambio de precio: editar `valor` en `PRODUCTOS`.
- Otro evento desde un `.js` del sitio: `window.SIPixel.track('Lead', { producto: 'DPV-P001' })`.
- `InitiateCheckout`, `AddPaymentInfo` y `Purchase` los envía Hotmart; `SIPixel.track` los ignora. No enviarlos desde el sitio.
- Al cambiar la versión del archivo, actualizar `?v=` en todas las páginas.

Si cambia el ID, ejecutar `python3 ../verificar_pixel.py --sincronizar` desde la raíz del repositorio en la bóveda. Antes de publicar, ejecutar `python3 ../verificar_pixel.py` (comprueba ID, versión, ruta, `data-producto` frente a `data-utm-producto` y el `noscript`) y comprobar un PageView por carga, y un ViewContent en páginas de producto, sin alterar el seguimiento UTM.
