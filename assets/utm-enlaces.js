(() => {
  const fields = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id'];
  const original = new WeakMap();

  function decorate(href) {
    if (!href || href.startsWith('#')) return href;
    try {
      const url = new URL(href, location.href);
      if (!/^https?:$/.test(url.protocol)) return href;
      const host = url.hostname;
      if (!/(^|\.)(simpleingenio\.com|hotmart\.(com|host))$/.test(host) || host === 'help.hotmart.com') return href;
      if (fields.some(k => url.searchParams.has(k))) return href;
      const campaign = JSON.parse(localStorage.getItem('utmv2_ultima_visita'));
      if (!campaign) return href;
      for (const key of fields) {
        if (typeof campaign[key] === 'string' && campaign[key]) url.searchParams.set(key, campaign[key]);
      }
      return url.href;
    } catch { return href; }
  }

  function prepare(event) {
    const a = event.target.closest?.('a[href]');
    if (!a) return;
    const href = a.getAttribute('href');
    const previous = original.get(a);
    const source = previous?.result === href ? previous.source : href;
    const result = decorate(source);
    if (result !== href) a.setAttribute('href', result);
    original.set(a, { source, result });
  }
  for (const type of ['click', 'auxclick', 'contextmenu']) document.addEventListener(type, prepare, true);
  window.SITracking = { decorate, track: (evento, datos) => window.UtmV2?.track(evento, datos) };
})();
