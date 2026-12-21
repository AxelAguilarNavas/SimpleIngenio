/*!
 * utm-v2.js · versión 2.0.0
 * Script único y reutilizable para SimpleIngenio.com, SigmaSurvs e IANGINE.com.
 * Sin dependencias. Envía eventos UTM v2 al webhook de n8n, que los guarda en Airtable.
 *
 * Uso (en <head>, ANTES de cualquier analítica o script de terceros). No requiere nada más:
 *   <script src="/js/utm-v2.js"></script>
 *
 * Es autónomo: al cargar lee los utm_* de la URL, crea la identidad, envía la visita, decora los
 * enlaces hacia los otros dominios y registra los clics de enlaces y botones sin código adicional.
 *
 * Atributos data- opcionales del <script> (todos tienen un valor por defecto):
 *   data-sistema          SimpleIngenio.com | SigmaSurvs | IANGINE.com (se detecta por el dominio;
 *                         solo es obligatorio en dominios de pruebas o preproducción)
 *   data-clics            auto (por defecto) registra los clics de enlaces y botones | manual
 *   data-webhook          URL del webhook (por defecto, el de producción)
 *   data-prueba           "true" marca todo como prueba (es_prueba) y añade un lote
 *   data-lote             lote de prueba (si-qa-<UUID>); se genera si falta y prueba=true
 *   data-consentimiento   "auto" (por defecto) | "manual" (no guarda ni envía hasta UtmV2.permitir())
 *   data-legacy-prefix    prefijo del almacenamiento antiguo (por defecto sigmasurvs, iangine o
 *                         simpleingenio) para conservar la primera y última campaña ya guardadas
 *
 * Marcado opcional para afinar un clic (nada de esto es obligatorio):
 *   data-utm-evento="clic_comenzar_gratis"  nombre de evento propio    data-utm-boton / data-utm-posicion / data-utm-producto
 *   data-utm-ignorar                        el clic en ese elemento no se registra
 *   window.UTM_V2_CONFIG.reglas = [{ selector: 'a[href="/login.html"]', evento: 'clic_iniciar_sesion' }]
 *   data-debug            "true" escribe trazas en la consola
 *
 * Privacidad: el parámetro subscriber_id se elimina de la URL que se guarda con cada evento.
 * Idempotencia: UtmV2.track('cita_agendada', { evento_id: 'cal_<uid>', ... }) no se duplica nunca.
 *
 * API: UtmV2.track(evento, datos) · UtmV2.enlace(url) · UtmV2.idGlobal() · UtmV2.contactoId()
 *      UtmV2.permitir() · UtmV2.revocar()
 */
(function (global) {
  'use strict';
  if (global.UtmV2 && global.UtmV2.__cargado) return;

  var doc = global.document;
  var loc = global.location;
  var script = doc && doc.currentScript;
  var ds = (script && script.dataset) || {};
  var usuario = global.UTM_V2_CONFIG || {};

  function pick(a, b, c) { return a !== undefined && a !== '' ? a : (b !== undefined && b !== '' ? b : c); }

  var SISTEMAS = ['SimpleIngenio.com', 'SigmaSurvs', 'IANGINE.com'];
  var HOSTS = {
    'simpleingenio.com': 'SimpleIngenio.com',
    'www.simpleingenio.com': 'SimpleIngenio.com',
    'sigmasurvs.com': 'SigmaSurvs',
    'www.sigmasurvs.com': 'SigmaSurvs',
    'www.iangine.com': 'IANGINE.com'
  };

  var cfg = {
    sistema: pick(usuario.sistema, ds.sistema, HOSTS[String(loc.host).toLowerCase()] || ''),
    webhook: pick(usuario.webhook, ds.webhook, 'https://n8n.srv902776.hstgr.cloud/webhook/utm-tracking'),
    prueba: pick(usuario.prueba, ds.prueba === 'true' ? true : undefined, false) === true,
    lote: pick(usuario.lote, ds.lote, ''),
    consentimiento: pick(usuario.consentimiento, ds.consentimiento, 'auto'),
    legacyPrefix: pick(usuario.legacyPrefix, ds.legacyPrefix, ''),
    clics: pick(usuario.clics, ds.clics, 'auto'),
    reglas: usuario.reglas || [],
    maxClics: usuario.maxClics || 30,
    debug: pick(usuario.debug, ds.debug === 'true' ? true : undefined, false) === true,
    hosts: usuario.hosts || HOSTS,
    visitaCualificada: usuario.visitaCualificada !== false,
    tiempoCualificadoMs: usuario.tiempoCualificadoMs || 5000,
    inactividadSesionMs: usuario.inactividadSesionMs || 30 * 60 * 1000,
    prefijo: 'utmv2_'
  };

  function log() {
    if (cfg.debug && global.console) { global.console.log.apply(global.console, ['[utm-v2]'].concat([].slice.call(arguments))); }
  }

  if (SISTEMAS.indexOf(cfg.sistema) === -1) {
    if (global.console) global.console.error('[utm-v2] Dominio no reconocido: indique data-sistema (' + SISTEMAS.join(' | ') + ')');
    return;
  }
  if (!cfg.legacyPrefix) cfg.legacyPrefix = { 'SigmaSurvs': 'sigmasurvs', 'IANGINE.com': 'iangine', 'SimpleIngenio.com': 'simpleingenio' }[cfg.sistema];

  // ---------------------------------------------------------------- utilidades
  var UUID_RE = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  var GID_RE = /^g_[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
  var UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id'];
  var PARAM_GID = 'utm_v2_gid';
  var PARAM_ORIGEN = 'utm_v2_origen';
  var PARAMS_PRIVADOS = ['subscriber_id']; // nunca se guardan en la URL del evento

  function uuid() {
    var c = global.crypto;
    if (c && typeof c.randomUUID === 'function') return c.randomUUID();
    var b = new Uint8Array(16), i;
    if (c && typeof c.getRandomValues === 'function') c.getRandomValues(b);
    else for (i = 0; i < 16; i++) b[i] = Math.floor(Math.random() * 256);
    b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
    var h = [];
    for (i = 0; i < 16; i++) h.push((b[i] + 256).toString(16).slice(1));
    return h.slice(0, 4).join('') + '-' + h.slice(4, 6).join('') + '-' + h.slice(6, 8).join('') + '-' + h.slice(8, 10).join('') + '-' + h.slice(10).join('');
  }

  var memL = {}, memS = {};
  function almacen(tipo, mem) {
    return {
      get: function (k) {
        try { var v = global[tipo].getItem(cfg.prefijo + k); if (v !== null) return v; } catch (e) { /* sin almacenamiento */ }
        return mem[k] === undefined ? null : mem[k];
      },
      set: function (k, v) { mem[k] = v; try { global[tipo].setItem(cfg.prefijo + k, v); } catch (e) { /* alcance limitado */ } },
      del: function (k) { delete mem[k]; try { global[tipo].removeItem(cfg.prefijo + k); } catch (e) { /* nada */ } }
    };
  }
  var L = almacen('localStorage', memL);
  var S = almacen('sessionStorage', memS);

  function json(s) { try { return JSON.parse(s); } catch (e) { return null; } }
  function limpiar(v, max) {
    if (typeof v !== 'string') return '';
    return v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max || 200);
  }
  function ahora() { return new Date().toISOString(); }

  // ------------------------------------- 1) Parámetros entrantes (síncrono y primero)
  // El identificador de otro portal llega en la URL. Se lee y se retira de inmediato,
  // antes de que analítica o scripts externos puedan registrarlo.
  var entrante = { gid: '', origen: '' };
  (function leerYRetirarEntrante() {
    try {
      var u = new URL(loc.href);
      var gid = u.searchParams.get(PARAM_GID);
      var origen = u.searchParams.get(PARAM_ORIGEN);
      if (gid !== null || origen !== null) {
        if (gid && GID_RE.test(gid)) entrante.gid = gid;
        if (origen && SISTEMAS.indexOf(origen) !== -1 && origen !== cfg.sistema) entrante.origen = origen;
        u.searchParams.delete(PARAM_GID);
        u.searchParams.delete(PARAM_ORIGEN);
        global.history.replaceState(global.history.state, '', u.pathname + u.search + u.hash);
      }
    } catch (e) { log('no se pudo leer el parámetro entrante', e); }
  })();

  // ----------------------------------------------------------------- estado
  var estado = { listo: false, conflicto: false, vistaId: uuid(), visitante: '', global: '', primera: null, ultima: null, activoMs: 0, cualificada: false };
  var pendientes = [];
  var iniciado = false;
  var permitido = cfg.consentimiento !== 'manual';
  var revocado = false;

  // ---------------------------------------------------------- 2) Campañas (UTM)
  function utmDeUrl() {
    var o = {}, hay = false;
    try {
      var p = new URL(loc.href).searchParams;
      UTM_KEYS.forEach(function (k) {
        var v = limpiar(p.get(k) || '', 150);
        if (v) { o[k] = v; hay = true; }
      });
    } catch (e) { /* URL no válida */ }
    return hay ? o : null;
  }

  function migrarLegacy() {
    if (!cfg.legacyPrefix) return;
    ['primera', 'ultima'].forEach(function (cual) {
      if (L.get(cual + '_visita')) return;
      var v;
      try { v = json(global.localStorage.getItem(cfg.legacyPrefix + '_utm_' + cual + '_visita')); } catch (e) { v = null; }
      if (v && typeof v === 'object') L.set(cual + '_visita', JSON.stringify(v));
    });
  }

  function registrarCampana() {
    migrarLegacy();
    var u = utmDeUrl();
    if (u) {
      var reg = Object.assign({}, u, { fecha_ingreso: ahora() });
      if (!L.get('primera_visita')) L.set('primera_visita', JSON.stringify(reg));
      L.set('ultima_visita', JSON.stringify(reg));
    }
    estado.primera = json(L.get('primera_visita'));
    estado.ultima = json(L.get('ultima_visita'));
  }

  // --------------------------------------------------------- 3) Identidad
  function resolverIdentidad() {
    var vid = L.get('visitante_local_id');
    if (!UUID_RE.test(vid || '')) { vid = uuid(); L.set('visitante_local_id', vid); vid = L.get('visitante_local_id') || vid; }
    var gid = L.get('id_global');
    if (!GID_RE.test(gid || '')) { gid = 'g_' + vid; L.set('id_global', gid); }
    if (entrante.gid && entrante.gid !== gid) {
      if (L.get('ha_enviado') === '1') {
        estado.conflicto = true; // ya tiene historia propia: no se fusionan identidades
        log('conflicto de identidad: se conserva el ID global local');
      } else {
        gid = entrante.gid; L.set('id_global', gid);
        log('ID global adoptado desde otro portal');
      }
    }
    estado.visitante = vid; estado.global = gid;
  }

  function sesion() {
    var s = json(L.get('sesion')), t = Date.now();
    if (!s || !UUID_RE.test(s.id || '') || t - s.t > cfg.inactividadSesionMs) s = { id: uuid(), t: t };
    s.t = t; L.set('sesion', JSON.stringify(s));
    return s.id;
  }

  function conBloqueo(fn) {
    var n = global.navigator;
    if (n && n.locks && typeof n.locks.request === 'function') return n.locks.request('utmv2_identidad', function () { return fn(); });
    return Promise.resolve().then(fn);
  }

  // ---------------------------------------------------------- 4) Eventos y cola
  var PERMITIDOS = ['boton', 'posicion', 'motivo', 'activo_ms', 'producto_id', 'sistema_origen', 'sistema_destino', 'transferencia_id',
    'nombre', 'apellido', 'correo', 'telefono', 'empresa', 'subscriber_id',
    'cal_fecha_cita', 'cal_fecha_fin', 'cal_booking_uid', 'cal_evento', 'cal_status', 'cal_confirmada'];

  function paginaActual() {
    try {
      var u = new URL(loc.href); u.searchParams.delete(PARAM_GID); u.searchParams.delete(PARAM_ORIGEN);
      PARAMS_PRIVADOS.forEach(function (k) { u.searchParams.delete(k); });
      return u.href.slice(0, 500);
    } catch (e) { return String(loc.href).slice(0, 500); }
  }

  function construir(evento, datos) {
    var e = {
      version: 2, sistema: cfg.sistema, evento: evento, evento_id: uuid(),
      visitante_local_id: estado.visitante, id_global: estado.global,
      sesion_id: sesion(), vista_id: estado.vistaId, fecha: ahora(), pagina: paginaActual()
    };
    if (estado.primera) e.utm_primera_visita = estado.primera;
    if (estado.ultima) e.utm_ultima_visita = estado.ultima;
    if (cfg.prueba) {
      e.es_prueba = true;
      if (!cfg.lote) cfg.lote = 'si-qa-' + uuid();
      e.lote = cfg.lote;
    }
    datos = datos || {};
    // Clave estable opcional (p. ej. 'cal_<uid de la reserva>'): el mismo evento no se duplica nunca
    if (typeof datos.evento_id === 'string' && /^[A-Za-z0-9_.:-]{8,80}$/.test(datos.evento_id)) e.evento_id = datos.evento_id;
    PERMITIDOS.forEach(function (k) {
      var v = datos[k];
      if (v === undefined || v === null || v === '') return;
      if (typeof v === 'string') e[k] = limpiar(v, 300);
      else if (typeof v === 'number' || typeof v === 'boolean') e[k] = v;
    });
    return e;
  }

  function leerCola() { var q = json(L.get('cola')); return Array.isArray(q) ? q : []; }
  function guardarCola(q) { L.set('cola', JSON.stringify(q.slice(-50))); }

  var vaciando = false, intento = 0, temporizador = null;
  function vaciar() {
    if (vaciando || revocado || !permitido) return;
    var q = leerCola();
    if (!q.length) { intento = 0; return; }
    vaciando = true;
    var e = q[0];
    var fin = function (quitar, ok) {
      vaciando = false;
      if (quitar) { guardarCola(leerCola().filter(function (x) { return x.evento_id !== e.evento_id; })); }
      if (ok) { intento = 0; vaciar(); return; }
      if (quitar) { vaciar(); return; }
      intento += 1;
      if (intento <= 5) { clearTimeout(temporizador); temporizador = setTimeout(vaciar, Math.min(60000, 2000 * Math.pow(3, intento - 1))); }
    };
    var f = global.fetch;
    if (typeof f !== 'function') { vaciando = false; return; }
    f(cfg.webhook, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(e), keepalive: true })
      .then(function (r) {
        return r.text().then(function (t) {
          var d = json(t);
          if (r.ok && d && d.ok === true) { // el flujo puede responder 200 con cuerpo vacío si falla: se exige ok:true
            if (d.contacto_id) L.set('contacto_id', String(d.contacto_id));
            L.set('ha_enviado', '1');
            log('enviado', e.evento);
            return fin(true, true);
          }
          if (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) { log('rechazado', r.status); return fin(true, false); }
          log('sin confirmar, se reintentará', r.status);
          fin(false, false);
        });
      })
      .catch(function (err) { log('error de red', err); fin(false, false); });
  }

  function encolar(e) {
    var q = leerCola();
    if (q.some(function (x) { return x.evento_id === e.evento_id; })) { vaciar(); return; } // ya está en cola
    q.push(e); guardarCola(q); // se guarda antes de tocar la red
    vaciar();
  }

  function track(evento, datos) {
    if (revocado) return;
    if (typeof evento !== 'string' || !/^[a-z0-9_]{1,50}$/.test(evento)) { log('nombre de evento inválido'); return; }
    if (!estado.listo) { pendientes.push([evento, datos]); return; }
    encolar(construir(evento, datos));
  }

  // --------------------------------------------- 5) Enlaces entre dominios
  function sistemaDeHost(h) { return cfg.hosts[String(h).toLowerCase()] || ''; }

  function enlace(url) {
    try {
      var u = new URL(url, loc.href);
      var destino = sistemaDeHost(u.host);
      if (!/^https?:$/.test(u.protocol) || !destino || destino === cfg.sistema || !estado.global || revocado || !permitido) return String(url);
      u.searchParams.set(PARAM_GID, estado.global);
      u.searchParams.set(PARAM_ORIGEN, cfg.sistema);
      return u.href;
    } catch (e) { return String(url); }
  }

  var CLICABLES = 'a[href],button,[role="button"],input[type="submit"],input[type="button"]';
  var clicsEnviados = 0;

  function etiqueta(el) {
    var v = el.getAttribute('data-utm-boton') || el.getAttribute('aria-label') || el.textContent || el.value || el.getAttribute('title') || el.id || '';
    v = String(v);
    if (v.normalize) v = v.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    v = v.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 64);
    return v || el.tagName.toLowerCase();
  }
  function posicionDe(el) {
    try { var p = Array.prototype.indexOf.call(doc.querySelectorAll(CLICABLES), el) + 1; return p > 0 ? p : undefined; } catch (e) { return undefined; }
  }
  function sinSelector(sel, t) { try { return t.closest(sel); } catch (e) { return null; } }

  function alHacerClic(ev) {
    var t = ev.target;
    if (!t || !t.closest || revocado || !permitido) return;
    var ignorar = !!t.closest('[data-utm-ignorar]');
    var izquierdo = ev.type === 'click';
    var manejado = false;

    // Enlaces hacia otro dominio del ecosistema: llevan el ID global y registran clic_salida
    var a = t.closest('a[href]');
    if (a && (izquierdo || ev.button === 1)) {
      var nuevo = enlace(a.href);
      if (nuevo !== a.href) {
        var original = a.getAttribute('href');
        a.setAttribute('href', nuevo);
        setTimeout(function () { a.setAttribute('href', original); }, 400);
        manejado = true;
        if (izquierdo && !ignorar) track('clic_salida', { sistema_destino: sistemaDeHost(new URL(nuevo).host), boton: etiqueta(a), posicion: posicionDe(a) });
      }
    }
    if (!izquierdo || ignorar || manejado) return;

    // 1) Evento declarado en el propio elemento
    var decl = t.closest('[data-utm-evento]');
    if (decl) {
      var pos = parseInt(decl.getAttribute('data-utm-posicion'), 10);
      track(decl.getAttribute('data-utm-evento'), {
        boton: decl.getAttribute('data-utm-boton') || etiqueta(decl),
        posicion: isNaN(pos) ? posicionDe(decl) : pos,
        producto_id: decl.getAttribute('data-utm-producto')
      });
      return;
    }
    // 2) Reglas del sitio (selector CSS => evento)
    for (var i = 0; i < cfg.reglas.length; i++) {
      var r = cfg.reglas[i], el = r && r.selector ? sinSelector(r.selector, t) : null;
      if (el) { track(r.evento || 'clic', { boton: r.boton || etiqueta(el), posicion: posicionDe(el), producto_id: r.producto_id }); return; }
    }
    // 3) Clic automático en cualquier enlace o botón
    if (cfg.clics === 'auto' && clicsEnviados < cfg.maxClics) {
      var c = t.closest(CLICABLES);
      if (!c) return;
      var h = c.getAttribute && c.getAttribute('href');
      if (h && (h.charAt(0) === '#' || /^javascript:/i.test(h))) return;
      clicsEnviados += 1;
      track('clic', { boton: etiqueta(c), posicion: posicionDe(c) });
    }
  }

  // ---------------------------------------------------- 6) Visita cualificada
  function vigilarCualificada() {
    if (!cfg.visitaCualificada) return;
    var ultimo = Date.now();
    var disparar = function (motivo) {
      if (estado.cualificada) return;
      estado.cualificada = true;
      track('visita_cualificada', { motivo: motivo, activo_ms: Math.round(estado.activoMs) });
    };
    var reloj = setInterval(function () {
      var t = Date.now();
      if (doc.visibilityState === 'visible') estado.activoMs += t - ultimo;
      ultimo = t;
      if (!estado.cualificada && estado.activoMs >= cfg.tiempoCualificadoMs) { disparar('tiempo'); }
      if (estado.cualificada) clearInterval(reloj);
    }, 1000);
    ['click', 'keydown', 'scroll', 'touchstart'].forEach(function (n) {
      doc.addEventListener(n, function once() {
        doc.removeEventListener(n, once, true);
        disparar('interaccion');
      }, true);
    });
  }

  // --------------------------------------------------------------- arranque
  function iniciar() {
    if (iniciado || revocado || !permitido) return;
    iniciado = true;
    conBloqueo(function () { registrarCampana(); resolverIdentidad(); }).then(function () {
      estado.listo = true;
      var datosVisita = {};
      if (entrante.origen) datosVisita.sistema_origen = entrante.origen;
      if (!S.get('visita_enviada')) { S.set('visita_enviada', '1'); encolar(construir('visita', datosVisita)); }
      pendientes.splice(0).forEach(function (p) { track(p[0], p[1]); });
      vaciar();
      vigilarCualificada();
    });
  }

  doc.addEventListener('click', alHacerClic, true);
  doc.addEventListener('auxclick', alHacerClic, true);
  global.addEventListener('online', function () { intento = 0; vaciar(); });

  global.UtmV2 = {
    __cargado: true,
    version: '2.0.0',
    track: track,
    enlace: enlace,
    idGlobal: function () { return estado.global || L.get('id_global') || ''; },
    contactoId: function () { return L.get('contacto_id') || ''; },
    permitir: function () { permitido = true; revocado = false; iniciar(); },
    revocar: function () {
      revocado = true; permitido = false;
      ['visitante_local_id', 'id_global', 'primera_visita', 'ultima_visita', 'sesion', 'cola', 'contacto_id', 'ha_enviado'].forEach(function (k) { L.del(k); });
      S.del('visita_enviada');
    }
  };

  if (permitido) {
    if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', iniciar); else iniciar();
  }
})(typeof window !== 'undefined' ? window : this);
