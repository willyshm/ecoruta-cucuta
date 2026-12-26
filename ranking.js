// La sección «Ranking» de la página. Solo pregunta cuando alguien baja hasta ella, y guarda la respuesta cinco minutos
import { encendido, consultar, tiempo, grupoLimpio } from './ranking-servicio.js';
const seccion = document.querySelector('#ranking');
if (encendido) {
  seccion.hidden = false;
  document.querySelectorAll('a[href="#ranking"]').forEach(a => { a.hidden = false; });
  const cuerpo = seccion.querySelector('tbody'), tabla = seccion.querySelector('.tabla'), estado = seccion.querySelector('.estado'), forma = seccion.querySelector('form'), todos = forma.querySelector('[type=reset]');
  const celda = (texto, clase) => { const t = document.createElement('td'); t.textContent = texto; if (clase) t.className = clase; return t; };
  let turno = 0;
  async function mostrar(grupo = '') {
    const este = ++turno, llave = 'ranking:' + grupo;
    todos.hidden = !grupo; estado.textContent = 'Trayendo la tabla…'; estado.hidden = false;
    let puestos;
    try {
      const guardado = JSON.parse(sessionStorage.getItem(llave) || 'null');
      if (guardado && Date.now() - guardado.cuando < 300000) puestos = guardado.puestos;
      else {
        puestos = await consultar({ estado: 'visible', ...(grupo && { grupo }) }, { ordenados: true });
        sessionStorage.setItem(llave, JSON.stringify({ cuando: Date.now(), puestos }));
      }
    } catch (e) {
      console.warn('Ranking:', e.message); // si falta un índice, aquí sale el enlace para crearlo
      if (este === turno) { tabla.hidden = true; estado.textContent = 'No se pudo traer la tabla. Revisa la conexión y vuelve a intentarlo.'; }
      return;
    }
    if (este !== turno) return; // mientras tanto pidieron otro grupo
    cuerpo.replaceChildren(...puestos.map((p, i) => {
      const f = document.createElement('tr'), n = celda('', 'puesto'), b = document.createElement('b');
      b.textContent = i + 1; n.append(b);
      f.append(n, celda(p.apodo, 'apodo'), celda(p.grupo || '—'), celda(p.puntos, 'puntos'), celda(p.niveles + ' de 3', 'niveles'), celda(tiempo(p.segundos)));
      return f;
    }));
    tabla.hidden = !puestos.length; estado.hidden = !!puestos.length;
    if (!puestos.length) estado.textContent = grupo ? `Todavía no hay nadie del grupo ${grupo}.` : 'Todavía no hay nadie. ¡Estrena tú la tabla!';
  }
  forma.addEventListener('submit', e => { e.preventDefault(); const g = grupoLimpio(forma.grupo.value); forma.grupo.value = g; mostrar(g); });
  forma.addEventListener('reset', () => mostrar());
  new IntersectionObserver((v, o) => { if (v.some(x => x.isIntersecting)) { o.disconnect(); mostrar(); } }, { rootMargin: '400px' }).observe(seccion);
}
