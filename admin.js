// La administración del ranking. Quién manda no se decide aquí: lo deciden las reglas del servicio (firestore.rules)
import { C, encendido, consultar, cambiar, borrar, esAdmin, colegios, guardarColegios, tiempo, grupoLimpio } from './ranking-servicio.js';
const $ = s => document.querySelector(s), mensaje = $('#mensaje'), lista = $('#lista');
const decir = t => { mensaje.textContent = t; mensaje.hidden = !t; };
const mostrar = id => ['entrada', 'ajena', 'panel'].forEach(x => { $('#' + x).hidden = x !== id; });

// ---------- Entrar ----------
let ficha = async () => null, entrar, salir;
async function conGoogle() {
  const de = n => import(`https://www.gstatic.com/firebasejs/13.5.1/firebase-${n}.js`);
  const [{ initializeApp }, A] = await Promise.all([de('app'), de('auth')]);
  const auth = A.getAuth(initializeApp({ apiKey: C.llave, authDomain: C.proyecto + '.firebaseapp.com', projectId: C.proyecto }));
  await A.setPersistence(auth, A.browserSessionPersistence); // al cerrar la pestaña hay que volver a entrar
  ficha = () => auth.currentUser.getIdToken();
  entrar = () => { const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return A.signInWithPopup(auth, p); };
  salir = () => A.signOut(auth);
  A.onAuthStateChanged(auth, u => llego(u && u.uid));
}
function deEnsayo() { // con 06_Ranking_web/servicio_de_ensayo.py no hay Google: la entrada es de mentira
  let mia = null;
  $('#entrar').textContent = 'Entrar (ensayo)';
  ficha = async () => mia;
  entrar = async () => {
    const uid = new URLSearchParams(location.search).get('uid') || 'responsable';
    mia = (await (await fetch(C.servicio + '/ensayo/entrar', { method: 'POST', body: JSON.stringify({ uid }) })).json()).idToken;
    await llego(uid);
  };
  salir = () => { mia = null; llego(null); };
  llego(null);
}
async function llego(uid) {
  $('#salir').hidden = !uid;
  lista.replaceChildren();
  if (!uid) { decir(''); return mostrar('entrada'); }
  decir('Revisando la cuenta…'); mostrar('');
  try {
    if (await esAdmin(uid, await ficha())) { mostrar('panel'); return ver('espera'); }
    decir(''); $('#ajena code').textContent = uid; mostrar('ajena');
  } catch (e) { fallo(e); }
}
function fallo(e) {
  console.warn(e);
  decir(e.code === 'auth/popup-closed-by-user' || e.code === 'auth/cancelled-popup-request' ? ''
    : e.code === 'auth/popup-blocked' ? 'El navegador no dejó abrir la ventana de Google. Permite las ventanas emergentes de esta página.'
    : e.code === 'auth/unauthorized-domain' ? 'Falta autorizar esta dirección en Firebase: Authentication, Configuración, Dominios autorizados.'
    : e.code === 'auth/operation-not-allowed' ? 'Falta activar la entrada con Google en Firebase: Authentication, Método de acceso.'
    : /api-key/.test(e.code) ? 'La llave de ranking-config.js no es la del proyecto. Cópiala otra vez de Firebase.'
    : e.codigo === 403 ? 'El servicio no dejó hacer eso. Recarga la página y entra otra vez.'
    : 'No se pudo hablar con el servicio. Revisa la conexión y vuelve a intentarlo.');
}
$('#entrar').onclick = async () => { try { await entrar(); } catch (e) { fallo(e); } };
$('#salir').onclick = () => salir();
$('#ajena button').onclick = async e => { await navigator.clipboard.writeText($('#ajena code').textContent); e.target.textContent = 'Copiado'; };

// ---------- Los puestos ----------
const vistas = {
  espera: ['Apodos escritos a mano. Nadie los ve hasta que los apruebes.', 'No hay nada por aprobar.'],
  visible: ['Lo que cualquiera ve en la página. Si quitas a alguien, no puede volver solo.', 'Todavía no hay nadie en la web.'],
  quitado: ['Nadie los ve. Los puedes volver a poner o borrar para siempre.', 'No has quitado a nadie.'],
  colegios: ['Los que se pueden escoger en el juego. Escríbelos cortos, como quieres que se lean en la tabla: máximo 40 letras.', 'Todavía no hay colegios. Agrega el primero.']
};
const TOPE = 200;
let actual = 'espera', losColegios = [];
async function ver(estado) {
  actual = estado;
  document.querySelectorAll('[data-ver]').forEach(b => b.setAttribute('aria-pressed', b.dataset.ver === estado));
  $('#explica').textContent = vistas[estado][0]; $('#vacio').hidden = true; $('#agregar').hidden = estado !== 'colegios'; lista.replaceChildren(); decir('Trayendo la lista…');
  try {
    losColegios = await colegios();
    if (actual !== estado) return;
    if (estado === 'colegios') { decir(''); return pintarColegios(); }
    const puestos = await consultar({ estado }, { limite: TOPE, ficha: await ficha() });
    if (actual !== estado) return;
    decir(puestos.length === TOPE ? `Aquí salen ${TOPE}. Hay más: aparecen cuando revises estos.` : '');
    // Por aprobar: primero quien lleva más tiempo esperando. Los demás, como en la tabla
    puestos.sort(estado === 'espera' ? (a, b) => a.fecha.localeCompare(b.fecha) : (a, b) => b.puntos - a.puntos || a.segundos - b.segundos);
    lista.append(...puestos.map(fila)); contar();
  } catch (e) { fallo(e); }
}
const contar = () => { const n = lista.children.length; $('#vacio').textContent = vistas[actual][1]; $('#vacio').hidden = n > 0; };
document.querySelectorAll('[data-ver]').forEach(b => { b.onclick = () => ver(b.dataset.ver); });

function fila(p) {
  const li = document.createElement('li'), datos = document.createElement('div'), h = document.createElement('h3'), d = document.createElement('p'), acciones = document.createElement('div');
  const pintar = () => {
    h.textContent = p.apodo;
    acciones.querySelectorAll('button').forEach(b => b.setAttribute('aria-label', `${b.textContent} a ${p.apodo}`));
    d.textContent = [p.colegio || 'Sin colegio', p.grupo ? 'Grupo ' + p.grupo : 'Sin grupo', p.puntos + ' puntos', p.niveles + ' de 3 niveles', tiempo(p.segundos), new Date(p.fecha).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' })].join(' · ');
  };
  const boton = (texto, hacer, claro = true) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'boton chico' + (claro ? ' claro' : ''); b.textContent = texto;
    b.onclick = async () => {
      acciones.querySelectorAll('button').forEach(x => { x.disabled = true; });
      try { decir(''); await hacer(); } catch (e) { fallo(e); }
      acciones.querySelectorAll('button').forEach(x => { x.disabled = false; });
    };
    return b;
  };
  const pasar = estado => async () => { await cambiar(p.id, { estado }, await ficha()); li.remove(); contar(); };
  const corregir = async () => { const n = await preguntarApodo(p); if (n) { await cambiar(p.id, n, await ficha()); Object.assign(p, n); pintar(); } };
  const quitarDelTodo = async () => { if (await seguro('¿Borrar para siempre?', `«${p.apodo}» sale del servicio y no se puede recuperar.`, 'Borrar')) { await borrar(p.id, await ficha()); li.remove(); contar(); } };
  acciones.append(...(actual === 'espera' ? [boton('Aprobar', pasar('visible'), false), boton('Cambiar', corregir), boton('Quitar', pasar('quitado'))]
    : actual === 'visible' ? [boton('Cambiar', corregir), boton('Quitar', pasar('quitado'))]
    : [boton('Poner otra vez', pasar('visible'), false), boton('Borrar', quitarDelTodo)]));
  acciones.className = 'acciones'; datos.append(h, d); li.append(datos, acciones); pintar();
  return li;
}

// ---------- Los colegios ----------
const igual = (a, b) => a.localeCompare(b, 'es', { sensitivity: 'base' }) === 0; // sin mirar tildes ni mayúsculas
function pintarColegios() {
  lista.replaceChildren(...losColegios.map(c => {
    const li = document.createElement('li'), h = document.createElement('h3'), b = document.createElement('button');
    h.textContent = c; b.type = 'button'; b.className = 'boton chico claro'; b.textContent = 'Quitar'; b.setAttribute('aria-label', 'Quitar ' + c);
    b.onclick = async () => { if (await seguro('¿Quitarlo de la lista?', `Nadie más podrá escoger «${c}». Los puestos que ya lo tienen lo conservan.`, 'Quitar')) conLista(v => v.filter(x => x !== c)); };
    li.append(h, b); return li;
  }));
  contar();
}
/** Se parte siempre de la lista que hay en el servicio, por si está abierta en otra pestaña. */
async function conLista(hacer) {
  try {
    decir('');
    const nueva = hacer(await colegios()).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
    await guardarColegios(nueva, await ficha());
    losColegios = nueva; if (actual === 'colegios') pintarColegios();
    return true;
  } catch (e) { fallo(e); return false; }
}
$('#agregar').onsubmit = async e => {
  e.preventDefault();
  const f = e.target, nombre = f.nombre.value.trim().replace(/\s+/g, ' '), falta = f.querySelector('.falta');
  falta.textContent = nombre.length < 3 ? 'Escribe el nombre del colegio.' : losColegios.some(c => igual(c, nombre)) ? 'Ese colegio ya está en la lista.' : losColegios.length >= 200 ? 'La lista ya tiene 200 colegios, que es lo máximo.' : '';
  if (falta.textContent) return;
  const b = f.querySelector('button'); b.disabled = true;
  if (await conLista(v => v.some(c => igual(c, nombre)) ? v : [...v, nombre])) f.reset();
  b.disabled = false; f.nombre.focus();
};

// ---------- Las preguntas ----------
function preguntarApodo(p) {
  const d = $('#cambiar'), f = d.querySelector('form'), falta = d.querySelector('.falta');
  f.apodo.value = p.apodo; f.grupo.value = p.grupo; falta.textContent = '';
  // Si el suyo ya no está en la lista, se le puede dejar
  f.colegio.replaceChildren(new Option('Sin colegio', ''), ...[...new Set([...losColegios, p.colegio])].filter(Boolean).map(c => new Option(c, c)));
  f.colegio.value = p.colegio;
  return new Promise(listo => {
    f.querySelector('[value=no]').onclick = () => d.close();
    f.onsubmit = e => {
      // Lo mismo que piden las reglas del servicio
      const apodo = f.apodo.value.trim().replace(/ +/g, ' '), grupo = grupoLimpio(f.grupo.value);
      const mal = apodo.length < 3 ? 'Escribe al menos 3 letras.' : !/^[0-9A-Za-zÀ-ÖØ-öø-ɏ][0-9A-Za-zÀ-ÖØ-öø-ɏ -]*$/.test(apodo) ? 'Usa solo letras, números y guiones.' : (apodo.match(/\d/g) || []).length > 3 ? 'Máximo 3 números: que no parezca un teléfono.' : '';
      if (mal) { e.preventDefault(); falta.textContent = mal; } else listo({ apodo, grupo, colegio: f.colegio.value });
    };
    d.onclose = () => listo(null); // si ya se guardó, esto no cambia nada
    d.showModal();
  });
}
function seguro(titulo, texto, boton) {
  const d = $('#borrar');
  d.querySelector('h2').textContent = titulo; d.querySelector('p').textContent = texto; d.querySelector('[value=si]').textContent = boton;
  return new Promise(listo => { d.returnValue = 'no'; d.onclose = () => listo(d.returnValue === 'si'); d.showModal(); });
}

if (!encendido) decir('El ranking en la web todavía no está conectado.');
else if (C.servicio) deEnsayo();
else conGoogle().catch(fallo);
