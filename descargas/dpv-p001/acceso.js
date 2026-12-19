// Solo identifica el recurso solicitado. La autorización se realiza en el servidor.
const recursos = new Map([
  ['libro', 'Libro interactivo'],
  ['pdf', 'Libro en PDF'],
  ['paquete', 'Paquete completo para leer sin conexión'],
  ['bono-1', 'Bono 1 · ¿Qué puedo resolver?'],
  ['bono-2', 'Bono 2 · ¿Cómo se lo pido a la IA?'],
  ['bono-3', 'Bono 3 · ¿Cómo hago para que sea reutilizable?'],
  ['guia', 'Guía de práctica · Casa Norte'],
  ['originales', 'Casa Norte · Marzo a mayo'],
  ['prueba', 'Casa Norte · Semana de prueba']
]);

function mostrarRecurso() {
  document.getElementById('recurso').textContent =
    recursos.get(location.hash.slice(1)) ?? 'Libro, bonos y práctica de Casa Norte';
}

window.addEventListener('hashchange', mostrarRecurso);
mostrarRecurso();
