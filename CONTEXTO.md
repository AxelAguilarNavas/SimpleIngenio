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

El catálogo y las dos páginas de venta usan [UTM V2](assets/utm-v2.js) con migración, coordinación entre pestañas y propagación de campañas. El receptor es n8n y el destino es Airtable. Ver [integración, CSP y pruebas](README.md#seguimiento-utm).

## Identidad de marca (referencia visual)

- **Lema:** «Grandes ideas para tu día a día.»
- **Colores:** verde azulado oscuro (`#04524b`), naranja (`#ff8200`) y fondo crema (`#fdf5e6`).
- **Logo:** wordmark «Simple Ingenio» en tipografía redondeada y gruesa, con un destello naranja sobre la «i». Archivos en `assets/` (`logo.webp`, `banner.webp`).

## Estado actual

- `index.html`: página de inicio de ejemplo con catálogo filtrable por nicho. Los 9 productos, precios y enlaces son de muestra y se editan en la lista `PRODUCTOS` al final del archivo.
- Compra y entrega mediante Hotmart. Las dos variantes de venta tienen 6 y 7 enlaces de compra.

## Regla para cada nuevo producto

Toda página pública de Simple Ingenio debe cargar una vez [assets/meta-pixel.js](assets/meta-pixel.js) y conservar el respaldo HTML sin JavaScript. En páginas de producto, declarar `data-producto` con el mismo ID que sus `data-utm-producto`. Seguir la verificación del README. Excluir archivos privados y descargables.
