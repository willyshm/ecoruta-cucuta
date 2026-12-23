// La botella aparece mientras se recorre "el viaje" y se queda flotando en la corriente.
const viaje = document.getElementById('viaje'), botella = document.getElementById('botella'), aviso = document.getElementById('aviso');
const lugares = [...document.querySelectorAll('.tramo')];
const frases = [
  '¡La recogiste antes de que saliera! Así no viaja a ninguna parte.',
  'La recogiste en el patio. Lávala y ponla en la caneca blanca.',
  'La alcanzaste en la Avenida 0, justo antes del aguacero.',
  'Ya iba por el Canal Bogotá. Todavía se podía atajar.',
  'Llegó hasta el río. La próxima, recógela más arriba.'
];
let recogida = false;
function mirar() {
  const r = viaje.getBoundingClientRect(), y = innerHeight * 0.44;
  botella.classList.toggle('ver', !recogida && r.top < y && r.bottom > y + 130);
}
addEventListener('scroll', mirar, { passive: true });
addEventListener('resize', mirar);
mirar();
botella.addEventListener('click', () => {
  if (recogida) return;
  recogida = true;
  const y = innerHeight * 0.5;
  let i = lugares.findIndex(l => l.getBoundingClientRect().bottom > y);
  aviso.textContent = frases[i < 0 ? frases.length - 1 : i];
  botella.classList.add('recogida');
  aviso.classList.add('ver');
  setTimeout(() => aviso.classList.remove('ver'), 5000);
  setTimeout(() => { botella.classList.remove('ver'); }, 900);
});
// El código QR solo existe cuando la página la sirve servidor.py
fetch('direccion.txt').then(r => r.ok ? r.text() : '').then(d => {
  if (!d) return;
  document.querySelector('#qr b').textContent = d;
  document.getElementById('qr').hidden = false;
}).catch(() => {});
