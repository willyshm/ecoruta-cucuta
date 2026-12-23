const $ = s => document.querySelector(s), calma = matchMedia('(prefers-reduced-motion:reduce)');
// ---------- Barra y menú ----------
const barra = $('.barra'), menu = $('#menu');
$('.abrir').onclick = () => menu.showModal();
$('.cerrar').onclick = () => menu.close();
menu.querySelectorAll('nav a').forEach(a => a.addEventListener('click', () => menu.close()));
matchMedia('(min-width:900px)').addEventListener('change', e => e.matches && menu.open && menu.close());
$('.pausa').onclick = e => {
  const q = document.body.classList.toggle('quieto');
  e.target.textContent = q ? 'Seguir la animación' : 'Detener la animación';
  e.target.setAttribute('aria-pressed', q);
};
// ---------- El río y la botella ----------
const viaje = $('#recorrido'), rio = $('#rio'), trazos = rio.querySelectorAll('path'), botella = $('#botella'), aviso = $('#aviso');
const lugares = [...document.querySelectorAll('.lugares li')];
let alto = 0, largo = 0, recogida = false;
function dibujar() {
  const W = viaje.clientWidth, H = viaje.clientHeight, uno = innerWidth < 900;
  const a = uno ? Math.max(64, W * .2) : Math.min(136, Math.max(84, W * .0945));
  let d;
  if (uno) { // en una columna el río serpentea y se asoma entre tarjeta y tarjeta
    const y = lugares.map(l => l.offsetTop), fin = lugares.map((l, i) => y[i] + l.offsetHeight);
    const cortes = [y[0] - 100, y[0] + 80, (fin[0] + y[1]) / 2, (fin[1] + y[2]) / 2, (fin[2] + y[3]) / 2, H + 20], xs = [.89, .72, .3, .7, .3, .7].map(f => f * W);
    d = `M${xs[0]} -20 V${cortes[0]}`;
    for (let i = 1; i < cortes.length; i++) { const m = (cortes[i - 1] + cortes[i]) / 2; d += ` C${xs[i - 1]} ${m} ${xs[i]} ${m} ${xs[i]} ${cortes[i]}`; }
  } else {
    const c = Math.min(W, 1440), x = f => W / 2 + (f - .5) * c;
    d = `M${x(.805)} -20 C${x(.805)} ${H * .17} ${x(.5)} ${H * .17} ${x(.5)} ${H * .37} V${H * .64} C${x(.5)} ${H * .84} ${x(.23)} ${H * .84} ${x(.23)} ${H + 20}`;
  }
  rio.setAttribute('viewBox', `0 0 ${W} ${H}`);
  trazos.forEach(t => t.setAttribute('d', d));
  trazos[0].style.strokeWidth = a + 12; trazos[1].style.strokeWidth = a;
  alto = H; largo = trazos[1].getTotalLength();
  mover();
}
function mover() {
  barra.classList.toggle('baja', scrollY > 8);
  if (!alto || recogida) return;
  const y = calma.matches ? 150 : Math.min(alto - 70, Math.max(110, innerHeight * .5 - viaje.getBoundingClientRect().top));
  let i = 0, f = largo;
  for (let n = 0; n < 14; n++) { const m = (i + f) / 2; trazos[1].getPointAtLength(m).y < y ? i = m : f = m; }
  const p = trazos[1].getPointAtLength(i);
  botella.style.transform = `translate(${p.x}px,${p.y}px)`;
  botella.style.visibility = 'visible';
}
let pedido = 0;
addEventListener('scroll', () => { pedido ||= requestAnimationFrame(() => { pedido = 0; mover(); }); }, { passive: true });
new ResizeObserver(dibujar).observe(viaje);
const frases = [
  '¡La recogiste antes de que saliera! Así no viaja a ninguna parte.',
  'La recogiste en el patio. Lávala y ponla en la caneca blanca.',
  '¡La alcanzaste en la Avenida 0, justo antes del aguacero!',
  'Ya iba por el Canal Bogotá. Por poquito no la atajas.',
  'Llegó hasta el río. La próxima, recógela más arriba.'
];
botella.onclick = () => {
  const r = botella.getBoundingClientRect(), y = r.top + r.height / 2;
  recogida = true;
  aviso.querySelector('p').textContent = frases[lugares.filter(l => l.getBoundingClientRect().top < y).length];
  botella.classList.add('recogida');
  aviso.classList.add('ver');
  setTimeout(() => { botella.style.visibility = 'hidden'; }, 800);
  setTimeout(() => aviso.classList.remove('ver'), 6000);
};
// El código QR solo existe cuando la página la sirve servidor.py en el computador
if (/^(localhost|127\.|10\.|192\.168\.|172\.)/.test(location.hostname)) fetch('direccion.txt').then(r => r.ok ? r.text() : '').then(d => {
  if (!d) return;
  $('#qr b').textContent = d; $('#qr img').src = 'qr.svg'; $('#qr').hidden = false;
}).catch(() => {});
