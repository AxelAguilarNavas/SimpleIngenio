/*
 * Simple Ingenio · Seguimiento UTM → n8n → Airtable
 * Guía: flujo "UTM - Tracking a Airtable" (POST /webhook/utm-tracking).
 *
 * - Lee los UTM de la URL de entrada y conserva la primera atribución del visitante.
 * - Actualiza la última atribución cuando llega una campaña nueva.
 * - En la primera solicitud no envía contacto_id; guarda el que devuelve el flujo.
 * - Las solicitudes se envían en serie para no crear contactos duplicados.
 * - Nunca reintenta (repetir una solicitud puede duplicar el evento) y no rompe la página si falla.
 *
 * - Añade la última atribución a los enlaces hacia simpleingenio.com y Hotmart (páginas de venta y checkout).
 *
 * Uso: SITracking.track('visita') se llama solo al cargar. Para otros eventos de la guía:
 *      SITracking.track('intento_agendar') · SITracking.track('cita_agendada', {cal_fecha_cita, ...})
 */
(() => {
  if (window.SITracking || !/^(www\.)?simpleingenio\.com$/.test(location.hostname)) return;
  const ENDPOINT = 'https://n8n.srv902776.hstgr.cloud/webhook/utm-tracking';
  const SISTEMA = 'SimpleIngenio.com';
  const STORAGE_KEY = 'si_utm_v1';
  const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

  /* ---------- estado persistente (cae a memoria si el almacenamiento no está disponible) ---------- */
  let memory = {};
  const load = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {}; } catch (_) { return memory; }
  };
  const save = s => {
    memory = s;
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (_) { /* sin almacenamiento */ }
  };

  const nowIso = () => new Date().toISOString();
  const hasUtm = o => !!o && UTM_KEYS.some(k => o[k]);

  /* UTM de la URL actual; null si no trae ninguno */
  const fromUrl = () => {
    const params = new URLSearchParams(location.search);
    const o = {};
    for (const k of UTM_KEYS) {
      const v = (params.get(k) || '').trim().slice(0, 200);
      if (v) o[k] = v;
    }
    return hasUtm(o) ? { fecha_ingreso: nowIso(), ...o } : null;
  };

  /* ---------- atribución ---------- */
  const state = load();
  const entrada = fromUrl();
  if (entrada) {
    // la primera atribución solo se reemplaza si aún no existe contacto y la guardada no traía UTM
    if (!state.first || (!state.cid && !hasUtm(state.first))) state.first = entrada;
    state.last = entrada;
  } else if (!state.first) {
    state.first = state.last = { fecha_ingreso: nowIso() }; // visita directa
  }
  if (!state.last) state.last = state.first;
  save(state);

  /* ---------- envío ---------- */
  const send = async (evento, extra) => {
    // No crear un contacto huérfano si la visita falló.
    if (evento === 'click_compra' && !state.cid) return;
    const body = {
      sistema: SISTEMA,
      evento,
      fecha: nowIso(),
      // solo origen + ruta: los parámetros de la URL pueden contener datos privados
      pagina: location.origin + location.pathname,
      utm_primera_visita: state.first,
      utm_ultima_visita: state.last,
      ...extra
    };
    if (state.cid) body.contacto_id = state.cid;

    const res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true
    });
    if (!res.ok) return;
    const data = await res.json();
    if (data && data.ok === true && typeof data.contacto_id === 'string' && data.contacto_id && !state.cid) {
      state.cid = data.contacto_id;
      save(state);
    }
  };

  let cola = Promise.resolve();
  const track = (evento, extra = {}) => {
    cola = cola.then(() => send(evento, extra)).catch(() => { /* el seguimiento nunca debe afectar la página */ });
    return cola;
  };

  /* ---------- paso de UTM a páginas de venta y checkout ---------- */
  const esDestino = host =>
    host === 'simpleingenio.com' || host.endsWith('.simpleingenio.com') ||
    ((host === 'hotmart.com' || host.endsWith('.hotmart.com') || host === 'hotmart.host' || host.endsWith('.hotmart.host')) &&
      host !== 'help.hotmart.com');

  /* Devuelve la URL con la última atribución añadida; no pisa UTM que ya traiga el enlace. */
  const decorate = href => {
    if (!hasUtm(state.last) || !href || href.startsWith('#')) return href;
    try {
      const u = new URL(href, location.href);
      if (!/^https?:$/.test(u.protocol) || !esDestino(u.hostname)) return href;
      // si el enlace ya trae UTM propios se respetan completos, sin mezclar campañas
      if (UTM_KEYS.some(k => u.searchParams.has(k))) return href;
      for (const k of UTM_KEYS) if (state.last[k]) u.searchParams.set(k, state.last[k]);
      return u.toString();
    } catch (_) { return href; }
  };

  /* Los enlaces se generan dinámicamente: se completan justo antes de abrirlos o copiarlos. */
  const compra = a => (a.protocol === 'https:' &&
    (a.hostname === 'pay.hotmart.com' || a.hasAttribute('data-compra')));
  const prepara = e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    const destino = decorate(href);
    if (destino !== href) a.setAttribute('href', destino);
    if (e.defaultPrevented || !compra(a) ||
        !((e.type === 'click' && e.button === 0) || (e.type === 'auxclick' && e.button === 1))) return;

    const posicion = Array.from(document.querySelectorAll('a[href]')).filter(compra).indexOf(a) + 1;
    const extra = {
      producto_id: a.dataset.producto || document.documentElement.dataset.producto || location.pathname,
      boton: a.dataset.compra || 'comprar_' + posicion,
      posicion
    };
    const esperaId = !state.cid;
    const envio = track('click_compra', extra);
    // En la primera visita, dar tiempo a recibir el ID sin bloquear el pago si falla la red.
    if (esperaId && e.cancelable && e.type === 'click' && (!a.target || a.target === '_self') &&
        !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      const url = a.href;
      Promise.race([envio, new Promise(resolve => setTimeout(resolve, 900))])
        .then(() => location.assign(url));
    }
  };
  for (const ev of ['click', 'auxclick', 'contextmenu']) document.addEventListener(ev, prepara, true);

  window.SITracking = { track, decorate };
  track('visita');
})();
