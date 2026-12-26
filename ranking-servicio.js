// Hablar con el ranking. Lo usan la página (ranking.js) y la administración (admin.js)
import C from './ranking-config.js';
export { C };
export const encendido = !!(C.proyecto && C.llave);
const carpeta = `projects/${C.proyecto}/databases/(default)/documents`;
const base = (C.servicio ? C.servicio + '/' : 'https://') + 'firestore.googleapis.com/v1/' + carpeta; // 'servicio' solo en los ensayos

async function pedir(ruta, cuerpo, ficha) {
  const r = await fetch(base + ruta, {
    method: cuerpo ? 'POST' : 'GET', body: cuerpo && JSON.stringify(cuerpo), signal: AbortSignal.timeout(15000),
    headers: { ...(cuerpo && { 'Content-Type': 'application/json' }), ...(ficha && { Authorization: 'Bearer ' + ficha }) }
  });
  const j = await r.json().catch(() => null);
  if (!r.ok) throw Object.assign(new Error((Array.isArray(j) ? j[0] : j)?.error?.message || 'Respuesta ' + r.status), { codigo: r.status });
  return j;
}
const suelto = d => Object.fromEntries(Object.entries(d.fields).map(([k, v]) => [k, 'integerValue' in v ? +v.integerValue : Object.values(v)[0]]));

/** Los puestos que cumplen lo que se pide: { estado: 'visible', colegio: '…', grupo: '10A' }. */
export async function consultar(igual, { ordenados = false, limite = 50, ficha } = {}) {
  const filters = Object.entries(igual).map(([k, v]) => ({ fieldFilter: { field: { fieldPath: k }, op: 'EQUAL', value: { stringValue: v } } }));
  const q = { from: [{ collectionId: 'puestos' }], where: filters.length === 1 ? filters[0] : { compositeFilter: { op: 'AND', filters } }, limit: limite };
  if (ordenados) q.orderBy = [{ field: { fieldPath: 'puntos' }, direction: 'DESCENDING' }, { field: { fieldPath: 'segundos' }, direction: 'ASCENDING' }];
  return (await pedir(':runQuery', { structuredQuery: q }, ficha)).filter(x => x.document).map(x => ({ id: x.document.name.split('/').pop(), ...suelto(x.document) }));
}
/** La lista de colegios que maneja el responsable. Vacía si todavía no la ha hecho. */
export const colegios = () => pedir('/ajustes/colegios').then(d => (d.fields.lista.arrayValue.values || []).map(v => v.stringValue), e => { if (e.codigo === 404) return []; throw e; });
export const guardarColegios = (lista, ficha) => pedir(':commit', { writes: [{
  update: { name: carpeta + '/ajustes/colegios', fields: { lista: { arrayValue: { values: lista.map(v => ({ stringValue: v })) } } } }
}] }, ficha);
/** Solo para el responsable: cambia el apodo, el grupo, el colegio o el estado. */
export const cambiar = (id, datos, ficha) => pedir(':commit', { writes: [{
  update: { name: `${carpeta}/puestos/${id}`, fields: Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, { stringValue: v }])) },
  updateMask: { fieldPaths: Object.keys(datos) }, currentDocument: { exists: true }
}] }, ficha);
export const borrar = (id, ficha) => pedir(':commit', { writes: [{ delete: `${carpeta}/puestos/${id}` }] }, ficha);
export const esAdmin = (uid, ficha) => pedir('/admins/' + uid, null, ficha).then(() => true, e => { if (e.codigo === 404 || e.codigo === 403) return false; throw e; });
export const tiempo = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
/** El grupo como lo guarda el juego: «10 a» es «10A». */
export const grupoLimpio = t => t.toUpperCase().replace(/[^0-9A-ZÀ-ÖØ-Ɏ-]/g, '').slice(0, 5);
