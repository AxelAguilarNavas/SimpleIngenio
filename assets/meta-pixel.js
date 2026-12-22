/*
 * meta-pixel.js v3.0.0 — Pixel de Meta centralizado para simpleingenio.com
 *
 * Página general:     <script defer src="/assets/meta-pixel.js?v=3.0.0"></script>
 * Página de producto: <script defer src="/assets/meta-pixel.js?v=3.0.0" data-producto="DPV-P001"></script>
 *
 * InitiateCheckout y Purchase los envía Hotmart. No enviarlos desde aquí.
 */
(() => {
  if (window.SIPixel) return;

  const PIXEL_ID = '1811194633327085';

  // Un producto nuevo solo necesita una línea aquí.
  const PRODUCTOS = {
    'DPV-P001': { nombre: 'De Problemas a Sistemas', valor: 9.99, moneda: 'USD' },
    'DPV-P002': { nombre: 'Rompe el piloto automático', valor: 9.99, moneda: 'USD' },
  };

  const ESTANDAR = new Set([
    'PageView', 'ViewContent', 'Lead', 'Contact', 'Search',
    'CompleteRegistration', 'Subscribe', 'Schedule',
  ]);
  const DE_HOTMART = new Set(['InitiateCheckout', 'AddPaymentInfo', 'Purchase']);

  const idProducto = document.currentScript?.dataset.producto || null;

  !function(f,b,e,v,n,t,s)
  {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
  n.callMethod.apply(n,arguments):n.queue.push(arguments)};
  if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
  n.queue=[];t=b.createElement(e);t.async=!0;
  t.src=v;s=b.getElementsByTagName(e)[0];
  s.parentNode.insertBefore(t,s)}(window, document,'script',
  'https://connect.facebook.net/en_US/fbevents.js');

  // Debe ir antes de init: evita un PageView extra al usar anclas como #oferta.
  window.fbq.disablePushState = true;

  function datosProducto(id) {
    const p = Object.hasOwn(PRODUCTOS, id) ? PRODUCTOS[id] : null;
    if (!p) {
      console.warn(`[SIPixel] Producto desconocido: ${id}`);
      return null;
    }
    return {
      content_ids: [id],
      content_type: 'product',
      content_name: p.nombre,
      value: p.valor,
      currency: p.moneda,
    };
  }

  // track('Lead') · track('ViewContent', { producto: 'DPV-P001' }) · track('MiEvento', { dato: 1 })
  function track(evento, { producto, ...extra } = {}) {
    if (DE_HOTMART.has(evento)) {
      console.warn(`[SIPixel] ${evento} lo envía Hotmart; se ignora.`);
      return false;
    }
    const base = producto ? datosProducto(producto) : {};
    if (!base) return false;
    window.fbq(ESTANDAR.has(evento) ? 'track' : 'trackCustom', evento, { ...base, ...extra });
    return true;
  }

  window.SIPixel = Object.freeze({ version: '3.0.0', producto: idProducto, track });

  window.fbq('init', PIXEL_ID);
  window.fbq('track', 'PageView');
  if (idProducto) track('ViewContent', { producto: idProducto });
})();
