// La sección «Ranking» de la página. Solo pregunta cuando alguien baja hasta ella, y guarda la respuesta cinco minutos
import { encendido, consultar, colegios, tiempo, grupoLimpio } from './ranking-servicio.js';
const seccion = document.querySelector('#ranking');
if (encendido) {
  seccion.hidden = false;
  document.querySelectorAll('a[href="#ranking"]').forEach(a => { a.hidden = false; });
  const cuerpo = seccion.querySelector('tbody'), tabla = seccion.querySelector('.tabla'), estado = seccion.querySelector('.estado'), forma = seccion.querySelector('form'), todos = forma.querySelector('[type=reset]');
  const celda = (texto, clase) => { const t = document.createElement('td'); t.textContent = texto; if (clase) t.className = clase; return t; };
  // Lo que ya se preguntó sirve cinco minutos: así no se gastan consultas
  async function recordar(llave, traer) {
    const guardado = JSON.parse(sessionStorage.getItem(llave) || 'null');
    if (guardado && Date.now() - guardado.cuando < 300000) return guardado.que;
    const que = await traer();
    sessionStorage.setItem(llave, JSON.stringify({ cuando: Date.now(), que }));
    return que;
  }
  let turno = 0;
  async function mostrar() {
    const este = ++turno, colegio = forma.colegio.value, grupo = forma.grupo.value = grupoLimpio(forma.grupo.value);
    todos.hidden = !grupo && !colegio; estado.textContent = 'Trayendo la tabla…'; estado.hidden = false;
    let puestos;
    try {
      puestos = await recordar(`ranking:${colegio}:${grupo}`, () => consultar({ estado: 'visible', ...(colegio && { colegio }), ...(grupo && { grupo }) }, { ordenados: true }));
    } catch (e) {
      console.warn('Ranking:', e.message); // si falta un índice, aquí sale el enlace para crearlo
      if (este === turno) { tabla.hidden = true; estado.textContent = 'No se pudo traer la tabla. Revisa la conexión y vuelve a intentarlo.'; }
      return;
    }
    if (este !== turno) return; // mientras tanto pidieron otro grupo
    cuerpo.replaceChildren(...puestos.map((p, i) => {
      const f = document.createElement('tr'), n = celda('', 'puesto'), b = document.createElement('b'), a = celda(p.apodo, 'apodo');
      b.textContent = i + 1; n.append(b);
      if (p.colegio) { const c = document.createElement('small'); c.textContent = p.colegio; a.append(c); }
      f.append(n, a, celda(p.grupo || '—'), celda(p.puntos, 'puntos'), celda(p.niveles + ' de 3', 'niveles'), celda(tiempo(p.segundos)));
      return f;
    }));
    tabla.hidden = !puestos.length; estado.hidden = !!puestos.length;
    if (!puestos.length) estado.textContent = grupo || colegio ? `Todavía no hay nadie${grupo && ' del grupo ' + grupo}${colegio && ' de ' + colegio}.` : 'Todavía no hay nadie. ¡Estrena tú la tabla!';
  }
  // Los colegios se traen con la tabla. Si la lista falla, la tabla sale igual, sin ese filtro
  async function ponerColegios() {
    const lista = await recordar('colegios', colegios).catch(() => []);
    forma.colegio.append(...lista.map(c => new Option(c, c)));
    forma.colegio.parentElement.hidden = !lista.length;
  }
  forma.addEventListener('submit', e => { e.preventDefault(); mostrar(); });
  forma.colegio.addEventListener('change', mostrar);
  forma.addEventListener('reset', () => setTimeout(mostrar)); // cuando ya quedó en blanco
  new IntersectionObserver((v, o) => { if (v.some(x => x.isIntersecting)) { o.disconnect(); ponerColegios(); mostrar(); } }, { rootMargin: '400px' }).observe(seccion);
}
