// Sincronización del estado compartido.
// Modo demostración: localStorage + BroadcastChannel (pestañas del mismo dispositivo).
// Modo en vivo: Firebase Realtime Database (todos los dispositivos).
import { ESTADO_VACIO, VERSION } from './datos.js?v=20261206n';
import { FIREBASE_CONFIG, PARTIDA_ID, CAMPANAS_INICIALES, idCampanaValido } from '../config.js?v=20261206n';

const CLAVE = 'mesa-estado-' + PARTIDA_ID;
const VERSION_FB = '10.12.2';
const LISTA = 'partidas/_campanas/lista'; // id -> { creada }
const BORRADAS = 'partidas/_campanas/borradas'; // id -> fecha: campañas eliminadas (las iniciales de config.js no vuelven a salir)

// Una sola conexión a Firebase para toda la página (la lista de campañas y la campaña abierta)
let fb = null;
async function conectar() {
  if (fb) return fb;
  const url = `https://www.gstatic.com/firebasejs/${VERSION_FB}/`;
  const appMod = await import(url + 'firebase-app.js');
  const db = await import(url + 'firebase-database.js');
  const app = appMod.initializeApp(FIREBASE_CONFIG);
  fb = { db, base: db.getDatabase(app) };
  return fb;
}

export const clonar = (o) => JSON.parse(JSON.stringify(o));

// Aplica actualizaciones con rutas tipo "personajes/abc/estado/pv" (null borra), igual que Firebase.
export function aplicarRutas(obj, updates) {
  for (const [ruta, valor] of Object.entries(updates)) {
    const partes = ruta.split('/');
    let o = obj;
    for (let i = 0; i < partes.length - 1; i++) {
      if (typeof o[partes[i]] !== 'object' || o[partes[i]] === null) o[partes[i]] = {};
      o = o[partes[i]];
    }
    const k = partes[partes.length - 1];
    if (valor === null || valor === undefined) delete o[k];
    else o[k] = typeof valor === 'object' ? clonar(valor) : valor;
  }
  return obj;
}

// Firebase no acepta . # $ [ ] / en las claves
export const claveSegura = (t) => String(t).replace(/[.#$\[\]\/]/g, '').trim().slice(0, 80) || 'x';

// Completa lo que Firebase no guarda (objetos vacíos) para que la app siempre encuentre la estructura
function completar(e) {
  const base = clonar(ESTADO_VACIO);
  const r = { ...base, ...(e || {}) };
  for (const k of Object.keys(base)) if (typeof base[k] === 'object' && !Array.isArray(base[k])) r[k] = { ...base[k], ...((e || {})[k] || {}) };
  return r;
}

// Limpia los datos que dejaron versiones anteriores de la app en este navegador
try { for (const k of Object.keys(localStorage)) if (k.startsWith('mf-')) localStorage.removeItem(k); } catch (e) { /* sin almacenamiento */ }

class Base {
  constructor() { this.oyentes = new Set(); this.estado = completar(); }
  on(fn) { this.oyentes.add(fn); return () => this.oyentes.delete(fn); }
  emitir() { for (const fn of this.oyentes) fn(this.estado); }
}

class SyncLocal extends Base {
  constructor() {
    super();
    this.modo = 'demo';
    this.conectado = true;
    try {
      const g = localStorage.getItem(CLAVE);
      const guardado = g && JSON.parse(g);
      if (guardado && guardado.version === VERSION) this.estado = completar(guardado);
    } catch (e) { /* sin almacenamiento */ }
    try {
      this.canal = new BroadcastChannel(CLAVE);
      this.canal.onmessage = (e) => { this.estado = completar(e.data); this.emitir(); };
    } catch (e) {
      window.addEventListener('storage', (e) => {
        if (e.key === CLAVE && e.newValue) { this.estado = completar(JSON.parse(e.newValue)); this.emitir(); }
      });
    }
  }
  async iniciar() { this.emitir(); }
  publicar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(this.estado)); this.sinEspacio = false; } catch (e) { this.sinEspacio = true; }
    try { this.canal && this.canal.postMessage(this.estado); } catch (e) { /* nada */ }
    this.emitir();
  }
  async escribir(updates) {
    aplicarRutas(this.estado, { ...updates, actualizado: Date.now() });
    this.publicar();
  }
  async reiniciar() { this.estado = completar({ ...clonar(ESTADO_VACIO), actualizado: Date.now() }); this.publicar(); }
}

class SyncFirebase extends Base {
  constructor() { super(); this.modo = 'vivo'; this.conectado = false; }
  async iniciar() {
    const { db, base } = await conectar();
    this.db = db;
    this.base = base;
    this.raiz = db.ref(this.base, 'partidas/' + PARTIDA_ID);
    const inicial = await db.get(this.raiz);
    if (!inicial.exists()) {
      // Solo se arma desde cero una campaña de la lista; un enlace mal escrito no crea campañas nuevas
      const borrada = (await db.get(db.ref(base, `${BORRADAS}/${PARTIDA_ID}`))).exists();
      const enLista = (CAMPANAS_INICIALES.includes(PARTIDA_ID) && !borrada) || (await db.get(db.ref(base, `${LISTA}/${PARTIDA_ID}`))).exists();
      if (!enLista) { this.noExiste = true; this.conectado = true; return; }
      await db.set(this.raiz, { ...ESTADO_VACIO, actualizado: Date.now() });
    }
    db.onValue(this.raiz, (s) => { this.estado = completar(s.val()); this.emitir(); });
    db.onValue(db.ref(this.base, '.info/connected'), (s) => { this.conectado = !!s.val(); this.emitir(); });
  }
  async escribir(updates) {
    const u = { ...updates, actualizado: Date.now() };
    aplicarRutas(this.estado, clonar(u)); // se ve al instante; Firebase confirma después
    this.emitir();
    await this.db.update(this.raiz, u);
  }
  async reiniciar() { await this.db.set(this.raiz, { ...ESTADO_VACIO, actualizado: Date.now() }); }
}

export async function crearSync() {
  if (FIREBASE_CONFIG) {
    const s = new SyncFirebase();
    try { await s.iniciar(); return s; }
    catch (e) {
      console.error('No se pudo conectar con Firebase', e);
      const l = new SyncLocal();
      l.error = /permission/i.test(String(e && e.message)) ? 'Firebase rechazó la conexión: revisa las reglas de la base de datos. Se usa el modo de demostración.' : 'No se pudo conectar con Firebase. Se usa el modo de demostración.';
      await l.iniciar(); return l;
    }
  }
  const l = new SyncLocal();
  await l.iniciar();
  return l;
}

/* ================= VARIAS CAMPAÑAS ================= */
const slug = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 30).replace(/-+$/, '');

function listarLocal() {
  const r = [];
  try {
    for (const k of Object.keys(localStorage)) {
      if (!k.startsWith('mesa-estado-')) continue;
      const id = k.slice('mesa-estado-'.length);
      if (!idCampanaValido(id)) continue;
      let c = {}; try { c = (JSON.parse(localStorage.getItem(k)) || {}).campana || {}; } catch (e) { /* nada */ }
      r.push({ id, nombre: c.nombre || id, capitulo: c.capitulo || '', configurada: !!c.pinDM, pinDM: c.pinDM || '', conPin: !!c.pinCampana });
    }
  } catch (e) { /* sin almacenamiento */ }
  return r;
}

// Lista de campañas: { modo: 'vivo'|'demo', campanas: [{ id, nombre, capitulo, configurada }], error? }
export async function listarCampanas() {
  if (!FIREBASE_CONFIG) return { modo: 'demo', campanas: listarLocal() };
  try {
    const { db, base } = await conectar();
    const lista = (await db.get(db.ref(base, LISTA))).val() || {}, borradas = (await db.get(db.ref(base, BORRADAS))).val() || {};
    const ids = [...new Set([...CAMPANAS_INICIALES.filter((id) => !borradas[id]), ...Object.keys(lista)])].filter(idCampanaValido);
    const filas = await Promise.all(ids.map(async (id) => {
      const c = (await db.get(db.ref(base, `partidas/${id}/campana`))).val();
      if (!c && !CAMPANAS_INICIALES.includes(id)) return null;
      return { id, nombre: (c && c.nombre) || id, capitulo: (c && c.capitulo) || '', configurada: !!(c && c.pinDM), pinDM: (c && c.pinDM) || '', conPin: !!(c && c.pinCampana), creada: (lista[id] || {}).creada || 0 };
    }));
    return { modo: 'vivo', campanas: filas.filter(Boolean) };
  } catch (e) {
    console.error('No se pudo leer la lista de campañas', e);
    return { modo: 'demo', campanas: listarLocal(), error: 'No se pudo conectar con Firebase. Se muestran solo las campañas de prueba de este navegador.' };
  }
}

// Crea una campaña vacía con ese nombre y devuelve su id (el DM pone su PIN al entrar)
// modo 'demo' (sin Firebase o si la lista no pudo conectarse): la campaña queda solo en este navegador
export async function crearCampana(nombre, modo = 'vivo') {
  const raiz = slug(nombre) || 'campana';
  const estado = { ...clonar(ESTADO_VACIO), campana: { ...ESTADO_VACIO.campana, nombre }, actualizado: Date.now() };
  const sufijo = () => '-' + Math.random().toString(36).slice(2, 6);
  if (!FIREBASE_CONFIG || modo === 'demo') {
    let id = raiz; while (localStorage.getItem('mesa-estado-' + id) !== null || CAMPANAS_INICIALES.includes(id)) id = raiz + sufijo();
    localStorage.setItem('mesa-estado-' + id, JSON.stringify(estado));
    return id;
  }
  const { db, base } = await conectar();
  let id = raiz;
  for (let i = 0; i < 8; i++) {
    const libre = !CAMPANAS_INICIALES.includes(id) && !(await db.get(db.ref(base, `${LISTA}/${id}`))).exists() && !(await db.get(db.ref(base, `partidas/${id}/campana`))).exists();
    if (libre) break;
    id = raiz + sufijo();
  }
  await db.set(db.ref(base, 'partidas/' + id), estado);
  await db.update(db.ref(base), { [`${LISTA}/${id}`]: { creada: Date.now() }, [`${BORRADAS}/${id}`]: null });
  return id;
}

// Elimina una campaña para siempre: su estado entero (personajes, mapas, historia, combates) y su lugar en la lista.
// Los bancos genéricos (partidas/_global) no se tocan.
export async function eliminarCampana(id, modo = 'vivo') {
  if (!idCampanaValido(id)) throw new Error('Campaña no válida');
  if (!FIREBASE_CONFIG || modo === 'demo') { localStorage.removeItem('mesa-estado-' + id); return; }
  const { db, base } = await conectar();
  await db.update(db.ref(base), { [`partidas/${id}`]: null, [`${LISTA}/${id}`]: null, [`${BORRADAS}/${id}`]: Date.now() });
}

/* ================= BANCOS GENÉRICOS (todas las campañas) ================= */
// partidas/_global = { banco: { g_<id>: plantilla PNJ }, objetos: { g_<id>: objeto } }
// No es una campaña: «Borrar toda la campaña» no lo toca.
const CLAVE_GLOBAL = 'mesa-global';
const completarGlobal = (g) => ({ banco: { ...((g || {}).banco || {}) }, objetos: { ...((g || {}).objetos || {}) } });

class GlobalLocal extends Base {
  constructor() {
    super();
    this.estado = completarGlobal();
    try { const g = localStorage.getItem(CLAVE_GLOBAL); if (g) this.estado = completarGlobal(JSON.parse(g)); } catch (e) { /* nada */ }
    try { this.canal = new BroadcastChannel(CLAVE_GLOBAL); this.canal.onmessage = (e) => { this.estado = completarGlobal(e.data); this.emitir(); }; } catch (e) { /* nada */ }
  }
  async iniciar() { this.emitir(); }
  async escribir(updates) {
    aplicarRutas(this.estado, updates);
    try { localStorage.setItem(CLAVE_GLOBAL, JSON.stringify(this.estado)); } catch (e) { /* sin espacio */ }
    try { this.canal && this.canal.postMessage(this.estado); } catch (e) { /* nada */ }
    this.emitir();
  }
}

class GlobalFirebase extends Base {
  constructor() { super(); this.estado = completarGlobal(); }
  async iniciar() {
    const { db, base } = await conectar();
    this.db = db;
    this.raiz = db.ref(base, 'partidas/_global');
    await new Promise((listo, fallo) => {
      db.onValue(this.raiz, (s) => { this.estado = completarGlobal(s.val()); this.emitir(); listo(); }, fallo);
    });
  }
  async escribir(updates) {
    aplicarRutas(this.estado, clonar(updates));
    this.emitir();
    await this.db.update(this.raiz, updates);
  }
}

// modo: el de la campaña abierta ('vivo' usa Firebase; 'demo', este navegador)
export async function crearSyncGlobal(modo) {
  if (modo === 'vivo' && FIREBASE_CONFIG) {
    const g = new GlobalFirebase();
    try { await g.iniciar(); return g; } catch (e) { console.error('No se pudieron leer los bancos genéricos', e); }
  }
  const l = new GlobalLocal(); await l.iniciar(); return l;
}
