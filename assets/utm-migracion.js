// V1 se mantiene intacta como respaldo. No importar el ID de contacto.
(() => {
  try {
    const old = JSON.parse(localStorage.getItem('si_utm_v1'));
    for (const [key, value] of [['utmv2_primera_visita', old?.first], ['utmv2_ultima_visita', old?.last]]) {
      if (!value || localStorage.getItem(key) !== null) continue;
      const campaign = {};
      for (const name of ['fecha_ingreso', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'utm_id']) {
        if (typeof value[name] === 'string') campaign[name] = value[name];
      }
      if (Object.keys(campaign).length) localStorage.setItem(key, JSON.stringify(campaign));
    }
  } catch { /* La navegación sigue disponible sin almacenamiento. */ }
})();

// V2 2.0.0 guarda la sesión por dominio y la marca de visita por pestaña.
// Antes del arranque automático, coordinar ambas bajo el mismo bloqueo de V2.
document.addEventListener('DOMContentLoaded', () => {
  if (window.UtmV2?.version !== '2.0.0') return;
  async function coordinate() {
    try {
      const session = JSON.parse(localStorage.getItem('utmv2_sesion'));
      const now = Date.now();
      const active = session?.id && now - session.t <= 1800000;
      // Cubrir solo el intervalo entre la elección de pestaña y la creación de sesión.
      const until = Number(localStorage.getItem('si_inicio_v2'));
      if (active || (until > now && until <= now + 3000)) {
        sessionStorage.setItem('utmv2_visita_enviada', '1');
        if (active) {
          localStorage.removeItem('si_inicio_v2');
          // Dar tiempo al primer envío antes de que V2 vuelva a leer la cola.
          // No se bloquea el DOM ni se intercepta la navegación.
          for (let i = 0; i < 10; i++) {
            const head = JSON.parse(localStorage.getItem('utmv2_cola'))?.[0];
            if (head?.evento !== 'visita' || Date.now() - Date.parse(head.fecha) > 500) break;
            await new Promise(resolve => setTimeout(resolve, 25));
          }
        }
      } else {
        sessionStorage.removeItem('utmv2_visita_enviada');
        localStorage.setItem('si_inicio_v2', String(now + 3000));
      }
    } catch { /* Sin almacenamiento, V2 usa memoria. */ }
  }
  if (navigator.locks?.request) navigator.locks.request('utmv2_identidad', coordinate).catch(coordinate);
  else coordinate();
}, { once: true });
