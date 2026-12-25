const $ = s => document.querySelector(s);
const lienzo = $('#unity-canvas'), texto = $('#texto'), barra = $('#barra');
let juego = null;
const decir = (f, v = '') => juego && juego.SendMessage('Tactil', f, String(v));

// ---------- ¿Computador o teléfono? ----------
// Se marca la opción que parece correcta, pero siempre decide quien va a jugar
const parece = matchMedia('(pointer:coarse)').matches ? 'telefono' : 'computador';
document.querySelectorAll('[data-equipo]').forEach(b => {
  if (b.dataset.equipo === parece) { b.classList.add('sugerido'); b.querySelector('em').hidden = false; }
  b.onclick = () => empezar(b.dataset.equipo === 'telefono');
});

async function empezar(telefono) {
  $('#pregunta').hidden = true;
  $('#carga').hidden = false;
  cargar(telefono);
  if (!telefono) return;
  document.body.classList.add('telefono');
  // En Android queda a pantalla completa y de lado; el iPhone no lo permite y sigue igual
  try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { }
}

// ---------- Cargar ----------
// La primera descarga tarda: Doña Nubia cuenta un dato distinto cada nueve segundos
const datos = [
  'la botella que cae en la Avenida 0 puede terminar en el río Pamplonita. La lluvia la lleva.',
  'aplastar botellas, latas y cajas hace que ocupen mucho menos espacio en la caneca y en el camión.',
  'un envase sucio daña a los demás. Vaciarlo y enjuagarlo lo vuelve aprovechable otra vez.',
  'las pilas no van en ninguna caneca: tienen metales que contaminan. Llévalas a un punto posconsumo.',
  'el papel y el cartón solo se aprovechan si están secos. Mojados o con grasa ya no sirven.',
  'las cáscaras y los restos de fruta van en la caneca verde. ¡Se vuelven abono!'
];
let dato = 0;
const contar = () => { $('#dato span').textContent = datos[dato++ % datos.length]; };
// Servidores como GitHub Pages entregan los .gz sin avisar que vienen comprimidos
// (falta Content-Encoding). En ese caso se descomprimen aquí, a medida que llegan
const pedir = window.fetch.bind(window);
window.fetch = async (url, op) => {
  const ruta = String(url.url || url).split('?')[0];
  if (!ruta.endsWith('.gz')) return pedir(url, op);
  const r = await conGuardado(ruta, op);
  if (!r.ok || !r.body || r.headers.get('Content-Encoding')) return r;
  const h = new Headers(r.headers);
  h.set('Content-Encoding', 'gzip');
  h.set('Content-Type', ruta.endsWith('.wasm.gz') ? 'application/wasm' : ruta.endsWith('.js.gz') ? 'text/javascript' : 'application/octet-stream');
  return new Response(r.body.pipeThrough(new DecompressionStream('gzip')), { status: r.status, headers: h });
};

// ---------- La segunda visita ----------
// El juego pesa unos 100 MB: queda guardado en el navegador y no se vuelve a bajar. Cada vez se pregunta al
// servidor si hay una versión nueva (son unos pocos bytes). Solo funciona en https o en este mismo equipo;
// si el navegador no deja guardar, o no hay espacio, se descarga como siempre
const huella = r => r.headers.get('ETag') || (r.headers.get('Last-Modified') || '') + '/' + (r.headers.get('Content-Length') || '');
async function conGuardado(ruta, op) {
  let caja, guardado;
  try { caja = await caches.open('ecoruta-juego'); guardado = await caja.match(ruta); } catch { return pedir(ruta, op); }
  if (guardado) {
    let hoy = null;
    try { hoy = await pedir(ruta, { method: 'HEAD', cache: 'no-cache' }); } catch { /* sin conexión: sirve el guardado */ }
    if (!hoy || !hoy.ok || huella(hoy) === guardado.headers.get('X-Huella')) {
      texto.textContent = 'Abriendo el juego…';
      return guardado;
    }
  }
  // no-cache: si hay versión nueva, que ninguno de los archivos salga del caché común del navegador
  const r = await pedir(ruta, { ...op, cache: 'no-cache' });
  if (r.ok && r.body) {
    const [uno, otro] = r.body.tee();
    const h = new Headers(r.headers);
    h.set('X-Huella', huella(r));
    // Si la descarga se corta, put falla y no queda nada a medias
    caja.put(ruta, new Response(otro, { status: 200, headers: h })).catch(e => console.warn('No se guardó para la próxima:', e.message));
    return new Response(uno, { status: r.status, headers: r.headers });
  }
  return r;
}

function falla(m) { texto.textContent = m; barra.hidden = true; $('#carga').hidden = false; }
async function cargar(telefono) {
  contar();
  const turno = setInterval(contar, 9000);
  const base = 'juego/Build/juego';
  let motor;
  try {
    const r = await fetch(base + '.framework.js.gz');
    if (!r.ok) throw r.status;
    motor = URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'text/javascript' }));
  } catch (e) { return falla('No se pudo descargar el juego. Revisa la conexión y vuelve a intentarlo. (' + e + ')'); }
  const s = document.createElement('script');
  s.src = base + '.loader.js';
  s.onerror = () => falla('No se encontró el juego en el servidor. Revisa que la carpeta juego esté junto a esta página.');
  s.onload = () => createUnityInstance(lienzo, {
    dataUrl: base + '.data.gz', frameworkUrl: motor, codeUrl: base + '.wasm.gz',
    companyName: 'EcoRuta', productName: 'EcoRuta Cucuta', productVersion: '1',
    // Los teléfonos tienen muchos más puntos de los que hacen falta: con 1.5 se ve bien y corre mejor
    devicePixelRatio: Math.min(devicePixelRatio, telefono ? 1.5 : 2),
    showBanner: (m, tipo) => { if (tipo === 'error') falla('El juego se detuvo: ' + m); else console.warn(m); }
  }, p => {
    const n = Math.round(p * 100);
    barra.firstElementChild.style.width = n + '%'; barra.setAttribute('aria-valuenow', n);
    if (p >= .9) texto.textContent = 'Preparando la ciudad…';
  }).then(i => {
    juego = window.juego = i;
    decir(telefono ? 'Activar' : 'Computador');
    if (new URLSearchParams(location.search).has('fps')) decir('VerCuadros'); // juego.html?fps
    clearInterval(turno);
    $('#carga').hidden = true;
    lienzo.focus();
  }).catch(e => falla('Este navegador no pudo abrir el juego. Prueba con Chrome o Safari actualizado. (' + e + ')'));
  document.body.append(s);
}

// El navegador puede negarse a capturar el ratón (por ejemplo, justo después de Esc).
// Sin esto, Unity lo toma por un error grave y muestra un aviso; así basta con hacer otro clic
const capturar = lienzo.requestPointerLock;
if (capturar) lienzo.requestPointerLock = function (...a) {
  const p = capturar.apply(this, a);
  return p && p.catch ? p.catch(e => console.warn('Ratón sin capturar:', e.message)) : p;
};

// ---------- Lo que pide el juego ----------
window.ecoSalir = () => { location.href = './'; };
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement) decir('RatonLibre'); });
document.addEventListener('contextmenu', e => e.preventDefault());
