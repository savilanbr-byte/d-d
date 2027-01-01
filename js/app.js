import { ATRIBUTOS, NOMBRE_ATRIBUTO, COLORES, CATEGORIAS, TIPOS_PRESENCIA, MOMENTOS, LUCES, CLIMAS, TEMPERATURAS, fichaVacia } from './datos.js?v=20270101b';
import { crearSync, claveSegura, listarCampanas, crearCampana, eliminarCampana, crearSyncGlobal } from './sync.js?v=20270101b';
import { PARTIDA_ID, CAMPANA_PEDIDA } from '../config.js?v=20270101b';
import { vista as vistaReglasSRD } from './reglas.js?v=20270101b';
import { abrirRegla, cerrarRegla, ocultarRegla, accionesRegla } from './panel-regla.js?v=20270101b';
import { fePorId, feDeSubclase, DIOSES_FE, PATRONES_FE, simbolo as simboloFe, caraFe } from './panteon.js?v=20270101b';
import { tirarExpr, tirarD20, bonoNum, modDe, promedio, saludAprox } from './dados.js?v=20270101b';
import { animarTirada } from './animar-dados.js?v=20270101b';
import { opcionesTurno, TIPOS_TURNO, ACCIONES_COMUNES, gastaUso, marcaTurno, reaccionUsada, hastaReaccion } from './turno.js?v=20270101b';
import { ESTADOS, efectoEstado, leerEstados, inmunidadesEstado } from './estados.js?v=20270101b';
import { ALFABETOS, alfabetoDeRaza, glifo, llaveHtml, guiaFono, limpiar as aGlifos, inscripcionAjustada, FONDOS, FONDO_PROPIO, EFECTOS, estiloDe, colorValido, contraste } from './glifos.js?v=20270101b';
import { ARMAS, ARMADURAS, MONEDAS, competenteCon } from './equipo.js?v=20270101b';
import { generarMapa, dibujarMapa, casillaDe, hexMapa, codigoMapa, leerCodigo, acercarA, ponerManos, nombreLugarMano, TIPOS_LUGAR_MANO, VERSION_GENERADOR, NOMBRES_ESTILO, ESCALAS, escalaDe, nombreEscala, ESTILOS_MAZMORRA, esMazmorra, KM_BASE_ESCENA, vToKm, kmToV, fmtKm, fmtViaje, TIPOS_ESCENA, BIOMAS, ANCHO_MAPA, ALTO_MAPA, NOMBRES_AMBIENTE } from './generador.js?v=20270101b';

/* ================= UTILIDADES ================= */
const $ = (s, r = document) => r.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ').trim();
// Lo que se guarda en este dispositivo lleva el nombre de la campaña (mesa-yo → mesa-<campaña>-yo),
// así un mismo celular puede estar en varias campañas sin que se crucen sus PIN ni borradores.
const PREFIJO_LOCAL = `mesa-${PARTIDA_ID}-`;
const clLocal = (k) => k.replace(/^mesa-/, PREFIJO_LOCAL);
const ls = {
  get(k) { try { return localStorage.getItem(clLocal(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(clLocal(k), v); } catch (e) { /* nada */ } },
};
// Antes de haber varias campañas, esta app guardaba sin el nombre (mesa-yo…): eso era de la campaña «mesa».
// Se pasa una sola vez, para que nadie tenga que volver a meter su PIN.
try {
  if (!localStorage.getItem('mesa-migrado-campanas')) {
    for (const k of Object.keys(localStorage)) {
      const m = k.match(/^mesa-(yo|desbloqueos|plegados|solicitud|creador|subida-.+)$/);
      if (!m) continue;
      if (localStorage.getItem('mesa-mesa-' + m[1]) === null) localStorage.setItem('mesa-mesa-' + m[1], localStorage.getItem(k));
      localStorage.removeItem(k);
    }
    localStorage.setItem('mesa-migrado-campanas', '1');
  }
} catch (e) { /* sin almacenamiento */ }
// Descripción larga recortada, con «Leer todo» para verla completa dentro de la misma casilla.
// El estado abierto vive en ui.abiertos para que no se cierre cuando la app vuelve a dibujar.
function textoMas(txt, max, clave, clase = '') {
  const t = String(txt || '');
  if (t.length <= max) return `<small${clase ? ` class="${clase}"` : ''}>${esc(t)}</small>`;
  const ab = ui.abiertos.has(clave);
  const corto = t.slice(0, max).replace(/\s+\S*$/, '') + '…';
  return `<small class="${clase}${ab ? ' txt-completo' : ''}">${esc(ab ? t : corto)}</small><span class="leer-mas" role="button" tabindex="0" data-accion="leer-mas" data-enter="leer-mas" data-k="${esc(clave)}" aria-expanded="${ab}">${ab ? 'Ver menos ▴' : 'Leer todo ▾'}</span>`;
}
// Nombre enlazado a las reglas: al tocarlo sube el panel con la explicación (js/panel-regla.js).
// t: conj, dote, hab, rasgo, estado o concepto · de: de dónde sale el texto propio («pj:<id>», «sol:<id>» o «cr»)
const datosRegla = (t, n, de) => `data-accion="regla" data-t="${t}" data-n="${esc(n)}"${de ? ` data-de="${esc(de)}"` : ''}`;
const enlaceRegla = (t, n, de = '') => `<button type="button" class="rl" ${datosRegla(t, n, de)}>${esc(n)}</button>`;
const enlaceMaestria = (m) => (m ? `<button type="button" class="rl" ${datosRegla('id', idMaestria(m))}>${esc(m)}</button>` : '');
// ⓘ para títulos y para casillas que ya hacen algo al tocarlas
const infoRegla = (t, n, de = '') => `<button type="button" class="rl-i" ${datosRegla(t, n, de)} aria-label="Qué es ${esc(n)}" title="Qué es ${esc(n)}"><span aria-hidden="true">i</span></button>`;
const enlaceHab = (n) => (norm(n) === 'arcanos' || HABILIDADES.some(([h]) => norm(h) === norm(n)) ? enlaceRegla('hab', n) : esc(n));
const nuevoId = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const lineas = (t) => String(t || '').split('\n').map((s) => s.trim()).filter(Boolean);
const mod = (v) => { const m = Math.floor((v - 10) / 2); return (m >= 0 ? '+' : '') + m; };
const RUTAS = ['mesa', 'combate', 'ficha', 'historia', 'glifos', 'reglas', 'dm'];
const TIPOS_IMG = { mapa: 'Mapa', retrato: 'Retrato', ilustracion: 'Ilustración' };
const PLURAL_IMG = { mapa: 'Mapas', retrato: 'Retratos', ilustracion: 'Ilustraciones' };
const TIPO = { hecho: 'Lo vimos', dicho: 'Lo dijeron', misterio: 'Misterio' };

const ui = {
  ruta: 'mesa',
  tv: false,
  yo: ls.get('mesa-yo'),
  desbloqueos: JSON.parse(ls.get('mesa-desbloqueos') || '{}'), // id -> PIN con que se abrió
  ver: null,
  pin: '',
  pinError: false,
  borradores: {},
  confirmar: null,
  moverFichas: false,
  arrastrando: false,
  dmTab: 'mesa',
  editandoPj: null, // id del personaje en el editor, o 'nuevo'
  editandoEnt: null, // { cat, id } de la entrada de Historia en edición
  pistaPara: null,
  glVer: 'enano', // alfabeto que el DM está consultando en la pestaña Glifos
  scl: null, // { id, sub, elec }: el DM da o cambia la subclase de un personaje
  prepCombate: false,
  diarioDe: null,
  ultimoTurno: 'inicio',
  ocupado: false,
  gen: null, // generador de mapas del DM (solo en este dispositivo)
  pintando: false, // el DM está pintando la niebla de guerra
  midiendo: false, // regla para medir distancias en el mapa
  reglaLocal: null, // medida de un jugador (solo en su celular)
  niebla: { modo: 'r', tam: 'm', forma: 'casillas' }, // pincel de la niebla: revelar o tapar, tamaño y forma (libre o por casillas en los parajes)
  reglas: { jugador: { q: '', sec: null, qPrevia: '' }, dm: { q: '', sec: null, qPrevia: '' } },
  editandoPl: null, // id de la plantilla del banco en edición, o 'nuevo'
  editandoIb: null, // id del objeto del banco en edición, o 'nuevo'
  tiradas: [], // últimas tiradas del DM (solo en este dispositivo)
  modoTirada: 'normal',
  abiertos: new Set(), // perfiles desplegados (para que no se cierren al llegar cambios)
};
ui.ver = ui.yo;
let sync;
let E;
// Bancos genéricos (partidas/_global): solo los descarga el dispositivo del DM, cuando abre el panel del DM
// (los jugadores y la TV no los usan, y con fotos pueden pesar varios MB)
let syncG = { escribir() { aviso('Espera un momento: se están cargando los bancos genéricos'); return Promise.resolve(); } };
let cargandoG = false;
function asegurarGlobal() {
  if (cargandoG || !sync || !esDM()) return;
  cargandoG = true;
  crearSyncGlobal(sync.modo).then((g) => { syncG = g; G = g.estado; g.on((x) => { G = x; render(); }); render(); })
    .catch((e) => { console.error(e); cargandoG = false; });
}
let G = { banco: {}, objetos: {} };

function aviso(t) {
  const a = $('#aviso');
  a.textContent = t; a.classList.add('ver');
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.classList.remove('ver'), 2600);
}
function hora(ts) {
  if (!ts) return '';
  const d = new Date(ts); const hoy = new Date();
  const h = d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' });
  return d.toDateString() === hoy.toDateString() ? h : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' });
}

/* ---------- acceso al estado ---------- */
const imgs = () => E.imagenes || {};
const srcDe = (id) => (id && /^data:image\//.test(id) ? id : id && imgs()[id] ? imgs()[id].src : '');
const mapas = () => Object.entries(imgs()).filter(([, i]) => i.tipo === 'mapa');
const retratos = () => Object.entries(imgs()).filter(([, i]) => i.tipo === 'retrato');
const porOrden = (obj, campo = (x) => x.orden) => Object.entries(obj || {}).sort((a, b) => (campo(a[1]) || 0) - (campo(b[1]) || 0));
// Grupos de la Historia (arcos, capítulos…): grupos/<id> = { nombre, orden }; cada entrada guarda grupo: <id>
const listaGrupos = () => porOrden(E.grupos).filter(([, g]) => g && g.nombre);
const grupoDe = (x) => (x && x.grupo && (E.grupos || {})[x.grupo] && E.grupos[x.grupo].nombre ? x.grupo : '');
// Reparte [k, imagen] por grupo, en el orden de los grupos; «Sin grupo» al final. Devuelve [[gid, nombre, lista]] sin grupos vacíos.
const imgsPorGrupo = (lista) => [...listaGrupos(), ['', { nombre: 'Sin grupo' }]].map(([gid, g]) => [gid, g.nombre, lista.filter(([, i]) => grupoDe(i) === gid)]).filter(([, , l]) => l.length);
const plegados = new Set(JSON.parse(ls.get('mesa-plegados') || '[]'));
const abiertoAttr = (clave) => (plegados.has(clave) ? '' : ' open');
const listaPj = () => porOrden(E.personajes, (p) => (p.ficha || {}).orden).filter(([, p]) => p.ficha);
const F = (id) => ((E.personajes || {})[id] || {}).ficha || {};
const S = (id) => ((E.personajes || {})[id] || {}).estado || {};
const tienePv = (id) => +F(id).pvMax > 0;
const pvDe = (id) => { const f = F(id); const v = S(id).pv; return Math.min(+f.pvMax || 0, v ?? +f.pvMax ?? 0); };
// Puntos de golpe temporales (estado/pvTemp): se gastan antes que los PV, no se suman entre sí y se van con el descanso largo
const pvTempDe = (id) => Math.max(0, parseInt(S(id).pvTemp, 10) || 0);
const conTemp = (id) => (pvTempDe(id) ? ` +${pvTempDe(id)} temp.` : '');
// Concentración: a 0 PV el personaje queda inconsciente (incapacitado) y la pierde; la app solo avisa, la quita quien toque «Terminar»
const pierdeConc = (id) => !!S(id).concentra && tienePv(id) && pvDe(id) <= 0;
const chipConc = (id, estilo = '') => (S(id).concentra ? `<span class="chip conc${pierdeConc(id) ? ' malo' : ''}"${estilo}>◈ ${esc(S(id).concentra)}${pierdeConc(id) ? ' · se pierde a 0 PV' : ''}</span>` : '');
const dato = (v) => (v === '' || v == null ? '—' : v);
const secretosDe = (id) => (((E.personajes || {})[id] || {}).dm || {}).secretos || '';
const espDe = (id, n) => { const max = +((F(id).espacios || {})['n' + n] || 0); const v = (S(id).espacios || {})['n' + n]; return Math.min(max, v ?? max); };
const recDe = (id, r) => { const v = (S(id).recursos || {})[r.id]; return Math.min(r.max, v ?? r.max); };
const pinDe = (id) => (id === 'dm' ? (E.campana || {}).pinDM : id === 'campana' ? (E.campana || {}).pinCampana : F(id).pin);
const abierto = (id) => !!pinDe(id) && ui.desbloqueos[id] === pinDe(id);
const esDM = () => abierto('dm');
// PIN de la campaña: sin él no se ve nada de la campaña en este dispositivo (el PIN del DM también abre)
const campanaAbierta = () => !(E.campana || {}).pinCampana || abierto('campana') || esDM();
// Los PIN de personajes no pueden coincidir con el del DM ni con el de la campaña
const pinReservado = (pin) => pin === (E.campana || {}).pinDM || (!!pin && pin === (E.campana || {}).pinCampana);
const puedeVer = (id) => abierto(id) || esDM();
const nivelPv = (pv, max) => (!max ? '' : pv / max <= 0.25 ? 'baja' : pv / max <= 0.5 ? 'media' : '');
const pct = (a, b) => (b ? Math.max(0, Math.min(100, (a / b) * 100)) : 0);
// Banco de PNJ: banco/<id> = plantilla. Las presencias creadas desde el banco guardan
// plantilla (id), pvMax, ca, ini y ataques propios; su PV es pvMax − dano.
// Las plantillas genéricas (todas las campañas) viven en partidas/_global/banco con id g_…
const esGlobal = (k) => String(k || '').startsWith('g_');
const plDe = (k) => (k ? (esGlobal(k) ? (G.banco || {})[k] : (E.banco || {})[k]) : null) || null;
const listaBanco = () => porOrden({ ...(E.banco || {}), ...(G.banco || {}) }).filter(([, t]) => t && t.nombre);
const plantillaDe = (p) => (p && p.plantilla && plDe(p.plantilla)) || null;
const escribirBanco = (k, v) => (esGlobal(k) ? syncG.escribir({ [`banco/${k}`]: v }) : sync.escribir({ [`banco/${k}`]: v }));
// Banco de objetos: bancoObjetos/<id> en la campaña; los genéricos en partidas/_global/objetos (id g_…)
const objBancoDe = (k) => (k ? (esGlobal(k) ? (G.objetos || {})[k] : (E.bancoObjetos || {})[k]) : null) || null;
const listaObjBanco = () => porOrden({ ...(E.bancoObjetos || {}), ...(G.objetos || {}) }).filter(([, o]) => o && o.nombre);
const escribirObjBanco = (k, v) => (esGlobal(k) ? syncG.escribir({ [`objetos/${k}`]: v }) : sync.escribir({ [`bancoObjetos/${k}`]: v }));
const marcaGlobal = (k) => (esGlobal(k) ? ' <span class="chip chip-global" title="Genérico: está en todas las campañas">🌐 Genérico</span>' : '');
// Al reemplazar una imagen entera, conserva el grupo (arco) que ya tenía
const conGrupoImg = (id, obj) => { const g = (imgs()[id] || {}).grupo; return g ? { ...obj, grupo: g } : obj; };
// Imagen de una plantilla genérica (data URL) → imagen de esta campaña, una sola vez por plantilla
function imgParaCampana(img, k, nombre, u) {
  if (!img || !/^data:image\//.test(img)) return img || '';
  const id = 'gi' + claveSegura(k).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!imgs()[id] || imgs()[id].src !== img) u[`imagenes/${id}`] = conGrupoImg(id, { nombre: `Retrato de ${nombre}`, tipo: 'retrato', src: img, visible: false });
  return id;
}
const pvPr = (p) => Math.max(0, (+p.pvMax || 0) - (+p.dano || 0));
const verOcultos = () => esDM() && !ui.tv; // el DM ve lo oculto en su pantalla, nunca en el modo TV
const presenciasVisibles = () => porOrden(E.presencias).filter(([, p]) => !p.oculto || verOcultos());
function guardarDesbloqueos() { ls.set('mesa-desbloqueos', JSON.stringify(ui.desbloqueos)); }

function avatar(id, clase = 'pj-retrato') {
  const f = F(id);
  const src = srcDe(f.retrato);
  if (src) return `<img class="${clase}" src="${src}" alt="" style="--c:${f.color}">`;
  const ini = (f.nombre || '?').split(/\s+/).map((p) => p[0]).join('').slice(0, 2).toUpperCase();
  return `<span class="${clase} avatar-ini" style="--c:${f.color}" aria-hidden="true">${esc(ini)}</span>`;
}

/* ================= MESA ================= */
function mapaActual() {
  const e = E.escena || {};
  if (imgs()[e.mapa] && imgs()[e.mapa].tipo === 'mapa') return e.mapa;
  const m = mapas(); return m.length ? m[0][0] : null;
}

// Proporción (ancho / alto) de cada mapa, medida al cargar la imagen: en el modo TV el mapa se encaja entero en la pantalla
const AR_MAPA = new Map();
document.addEventListener('load', (ev) => {
  const im = ev.target; if (!(im instanceof HTMLImageElement)) return;
  if (im.closest('#mapa') && im.naturalWidth) { const ar = im.naturalWidth / im.naturalHeight, k = im.src.length + ':' + im.src.slice(-40); if (Math.abs((AR_MAPA.get(k) || 0) - ar) > 0.001) { AR_MAPA.set(k, ar); const m = im.closest('#mapa'); if (m) m.style.setProperty('--ar', ar.toFixed(4)); } }
  if (ui.tv) ajustarTV();
}, true);

function htmlMapa(editable) {
  const clave = mapaActual();
  if (!clave) return `<div class="vacio">Todavía no hay mapas. ${esDM() ? 'Súbelos en DM → Biblioteca.' : 'El DM puede subirlos en su Biblioteca.'}</div>`;
  const mapa = imgs()[clave];
  const pos = (E.fichas || {})[clave] || {};
  const fichas = [];
  const ini = mapa.generado && mapa.generado.inicio, casI = mapa.generado ? +mapa.generado.casilla || 0 : 0, nPj = listaPj().length;
  listaPj().forEach(([id], i) => {
    const p = pos[id] || (ini && casI ? { x: ini.x + (i - (nPj - 1) / 2) * casI * 100, y: ini.y - casI * 100 * (ANCHO_MAPA / ALTO_MAPA) } : { x: 20 + i * 7, y: 92 });
    const f = F(id); const src = srcDe(f.retrato);
    fichas.push(`<div class="ficha-mapa${C().activo && esTurnoDe('pj', id) ? ' en-turno' : ''}" data-ficha="${esc(id)}" style="left:${p.x}%;top:${p.y}%;--c:${f.color}${src ? `;background-image:url(${src})` : ''}" role="img" aria-label="${esc(f.nombre + etqEstados('pj:' + id))}">${src ? '' : esc((f.nombre || '?')[0].toUpperCase())}${puntosMapa('pj:' + id)}${etqMapa('pj:' + id, f.nombre)}</div>`);
  });
  const nb = nieblaDe(clave), verTodo = vistaDMNiebla();
  presenciasVisibles().forEach(([k, pr], i) => {
    const p = pos[k] || { x: 92, y: 10 + i * 9 };
    if (nb && !verTodo && nieblaCubre(nb, p.x, p.y)) return; // lo que está en la niebla no se ve en la TV ni en los celulares
    const src = srcDe(pr.img);
    const letra = esc((pr.nombre || '?').slice(0, 2).replace(/^./, (c) => c.toUpperCase()));
    fichas.push(`<div class="ficha-mapa presencia${C().activo && esTurnoDe('pr', k) ? ' en-turno' : ''} ${esc(pr.tipo || 'enemigo')}${pr.derrotado ? ' caido' : ''}${pr.oculto ? ' oculta' : ''}" data-ficha="${esc(k)}" style="left:${p.x}%;top:${p.y}%${src ? `;background-image:url(${src})` : ''}" role="img" aria-label="${esc(pr.nombre + etqEstados('pr:' + k))}">${src ? '' : letra}${pr.derrotado ? '' : puntosMapa('pr:' + k)}${etqMapa('pr:' + k, pr.nombre, pr.derrotado)}</div>`);
  });
  // Mapas del generador a escala de paraje: cuadrícula de 1,5 m encima y fichas del tamaño de una casilla
  const gen = mapa.generado || null, cas = gen && +gen.casilla > 0 ? +gen.casilla : 0;
  const pinta = ui.pintando && verTodo && !editable;
  const rej = cas && ((E.escena || {}).rejilla !== false || (pinta && nb && ui.niebla.forma === 'casillas'));
  const cel = celDe(cas);
  const ar = AR_MAPA.get(mapa.src.length + ':' + mapa.src.slice(-40)) || (gen ? ANCHO_MAPA / ALTO_MAPA : 0);
  const vars = ` style="${ar ? `--ar:${ar.toFixed(4)};` : ''}${cas ? `--tok:${(cas * 100).toFixed(3)}%;--tokq:${(cas * 100).toFixed(3)}cqw;--cel:${(cel * 100).toFixed(3)}%;--rej:${gen.estilo === 'noche' ? 'rgba(230,240,255,.2)' : 'rgba(20,16,10,.26)'}` : ''}"`;
  const capaNiebla = nb ? `<canvas class="mapa-niebla${verTodo ? ' dm' : ''}" data-niebla="${esc(clave)}" aria-hidden="true"></canvas>` : '';
  const v = vistaDe(clave), puedeVista = esDM() && !ui.tv, mide = ui.midiendo && !ui.tv && !pinta && hayMedida(clave);
  const clases = `mapa${editable ? ' editable' : ''}${pinta ? ' pintando' : ''}${cas ? ' con-casillas' : ''}${mide ? ' midiendo' : ''}${puedeVista && v.z > 1 && !pinta && !mide ? ' movible' : ''}`;
  const hex = gen && +gen.hex > 0 && (E.escena || {}).hex === true ? htmlHex(+gen.hex, gen.estilo) : '';
  return `<div class="${clases}" id="mapa" data-mapa="${esc(clave)}"${vars}><div class="mapa-lienzo" style="${estiloVista(v)}"><img src="${mapa.src}" alt="Mapa: ${esc(mapa.nombre)}" draggable="false">${rej ? '<div class="mapa-rejilla" aria-hidden="true"></div>' : ''}${hex}${verNombres(mapa) ? htmlNombres(mapa) : ''}${capaNiebla}${fichas.join('')}<div class="mapa-regla-capa">${htmlReglaVisible(clave)}</div></div>${ui.tv ? '' : htmlHerrMapa(clave, v, puedeVista)}</div>`;
}

/* ---------- Vista del mapa (acercar y mover) y regla para medir ---------- */
// escena/vista = { mapa, z, x, y }: el DM acerca y mueve el mapa, y la TV y los celulares lo ven igual. x, y = centro en % del mapa.
// escena/regla = { mapa, ax, ay, bx, by }: la última medida del DM, que también se ve en la TV.
const ZOOM_MAX = 6;
const limitarVista = (v) => { const z = Math.max(1, Math.min(ZOOM_MAX, +v.z || 1)), h = 50 / z; return { z, x: Math.max(h, Math.min(100 - h, +v.x || 50)), y: Math.max(h, Math.min(100 - h, +v.y || 50)) }; };
const vistaDe = (clave) => { const v = (E.escena || {}).vista; return v && v.mapa === clave ? limitarVista(v) : { z: 1, x: 50, y: 50 }; };
const estiloVista = (v) => `--iz:${(1 / v.z).toFixed(4)};transform:scale(${v.z}) translate(${(-(v.x - 50 / v.z)).toFixed(3)}%,${(-(v.y - 50 / v.z)).toFixed(3)}%)`;
const guardarVista = (clave, v) => { const w = limitarVista(v); sync.escribir({ 'escena/vista': w.z <= 1.001 ? null : { mapa: clave, z: +w.z.toFixed(3), x: +w.x.toFixed(2), y: +w.y.toFixed(2) } }); };
const genDeMapa = (clave) => { const im = imgs()[clave]; return (im && im.generado) || null; };
const aspectoMapa = (clave) => { const n = (E.nieblas || {})[clave]; const im = document.querySelector('#mapa .mapa-lienzo img'); return im && im.naturalWidth ? im.naturalHeight / im.naturalWidth : +(n && n.aspecto) || 0.5625; };
// Solo se mide en los mapas del generador: los parajes y combates por casillas, los demás en metros o kilómetros
const kmDeMapa = (clave) => { const g = genDeMapa(clave), c = g && g.codigo ? leerCodigo(g.codigo) : null; return c && +c.P.km > 0 ? +c.P.km : 0; };
const hayMedida = (clave) => !!genDeMapa(clave) && (+genDeMapa(clave).casilla > 0 || kmDeMapa(clave) > 0);
// En los mapas con casillas, la regla va de centro a centro de casilla
function ajustarPunto(clave, p) {
  const cas = +(genDeMapa(clave) || {}).casilla || 0; if (!cas) return p;
  const asp = aspectoMapa(clave), s = cas * 100, i = Math.floor(p.x / s), j = Math.floor((p.y * asp) / s);
  return { x: Math.min(100, (i + 0.5) * s), y: Math.min(100, ((j + 0.5) * s) / asp) };
}
function textoMedida(clave, a, b) {
  const g = genDeMapa(clave); if (!g) return '';
  const asp = aspectoMapa(clave), cas = +g.casilla || 0;
  if (cas) { // reglas de 5e: cada casilla, también en diagonal, cuenta 1,5 m
    const s = cas * 100, di = Math.abs(Math.floor(b.x / s) - Math.floor(a.x / s)), dj = Math.abs(Math.floor((b.y * asp) / s) - Math.floor((a.y * asp) / s)), n = Math.max(di, dj);
    return `${n} ${n === 1 ? 'casilla' : 'casillas'} · ${String(n * 1.5).replace('.', ',')} m`;
  }
  const km = kmDeMapa(clave) * Math.hypot((b.x - a.x) / 100, ((b.y - a.y) / 100) * asp);
  const d = km < 1 ? `${Math.round(km * 1000)} m` : km < 10 ? `${km.toFixed(1).replace('.', ',')} km` : `${Math.round(km)} km`;
  return km >= 1 ? `${d} · ${fmtViaje(km)} a pie` : d; // ritmo normal de D&D: unos 38 km al día
}
function htmlRegla(clave, a, b, propia) {
  if (!a || !b) return '';
  return `<svg class="mapa-regla${propia ? ' propia' : ''}" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" vector-effect="non-scaling-stroke"/></svg><span class="regla-punto" style="left:${a.x}%;top:${a.y}%"></span><span class="regla-punto" style="left:${b.x}%;top:${b.y}%"></span><span class="regla-etq" style="left:${b.x}%;top:${b.y}%">${esc(textoMedida(clave, a, b))}</span>`;
}
function htmlReglaVisible(clave) {
  const l = ui.reglaLocal; if (l && l.mapa === clave && !ui.tv) return htmlRegla(clave, l.a, l.b, true);
  const r = (E.escena || {}).regla; return r && r.mapa === clave ? htmlRegla(clave, { x: +r.ax, y: +r.ay }, { x: +r.bx, y: +r.by }) : '';
}
function htmlHerrMapa(clave, v, puedeVista) {
  const medir = hayMedida(clave) ? `<button type="button" class="${ui.midiendo ? 'activo' : ''}" data-accion="medir" aria-pressed="${ui.midiendo}" title="${puedeVista ? 'Medir distancias (la medida se ve también en la TV)' : 'Medir distancias (solo en tu pantalla)'}">📏 ${ui.midiendo ? 'Listo' : 'Medir'}</button>` : '';
  const vista = puedeVista ? `<button type="button" data-accion="vista-zoom" data-z="-1" ${v.z <= 1 ? 'disabled' : ''} title="Alejar" aria-label="Alejar">−</button><button type="button" data-accion="vista-zoom" data-z="1" ${v.z >= ZOOM_MAX ? 'disabled' : ''} title="Acercar" aria-label="Acercar">+</button><button type="button" data-accion="vista-grupo" title="Acercar al grupo">Grupo</button><button type="button" data-accion="vista-todo" ${v.z <= 1 ? 'disabled' : ''} title="Ver el mapa entero">Todo</button>` : '';
  const m = imgs()[clave], nom = puedeVista && m && Array.isArray(m.nombres) && m.nombres.length ? `<button type="button" class="${ui.sinNombres ? '' : 'activo'}" data-accion="nombres-dm" aria-pressed="${!ui.sinNombres}" title="Ver u ocultar los nombres en tu pantalla">Aa</button>` : '';
  return medir || vista || nom ? `<div class="mapa-herr">${vista}${nom}${medir}</div>` : '';
}

// Lado de cada cuadro de la cuadrícula visible (fracción del ancho): si la casilla de 1,5 m se ve diminuta, cada cuadro agrupa 5×5 casillas
const celDe = (cas) => (cas * ANCHO_MAPA < 6 ? cas * 5 : cas);
const casillaMapa = () => { const k = mapaActual(); const g = k && imgs()[k] && imgs()[k].generado; return g && +g.casilla > 0 ? +g.casilla : 0; };
// Nombres de los mapas del generador: van aparte (imagenes/<id>/nombres) y se dibujan encima. El DM los ve; la TV y los jugadores, solo si el DM los muestra.
// Las marcas con dm:true (números de cuarto, trampas, puertas secretas de las mazmorras) solo las ve el DM, aunque los nombres se muestren en la TV.
const pantallaDM = () => esDM() && !ui.tv;
const nombresPara = (mapa) => (Array.isArray(mapa.nombres) ? mapa.nombres.filter((l) => pantallaDM() || !l.dm) : []);
const verNombres = (mapa) => nombresPara(mapa).length > 0 && (pantallaDM() ? !ui.sinNombres : !!mapa.nombresVisibles);
function htmlNombres(mapa) {
  return `<svg class="mapa-nombres" viewBox="0 0 ${ANCHO_MAPA} ${ALTO_MAPA}" preserveAspectRatio="none" aria-hidden="true">${nombresPara(mapa).map((l) => {
    const anc = l.al === 'center' ? 'middle' : l.al === 'right' ? 'end' : 'start', bl = l.bl === 'middle' ? 'central' : 'auto';
    const giro = l.a ? ` transform="rotate(${((l.a * 180) / Math.PI).toFixed(2)} ${l.x} ${l.y})"` : '';
    return `<text x="${l.x}" y="${l.y}" text-anchor="${anc}" dominant-baseline="${bl}" style="font:${esc(l.f)};letter-spacing:${esc(l.ls || '0px')}" fill="${esc(l.c)}"${l.h ? ` stroke="${esc(l.h)}" stroke-width="${+l.hw || 4}" paint-order="stroke" stroke-linejoin="round"` : ''}${giro}>${esc(l.t)}</text>`;
  }).join('')}</svg>`;
}
const botonNombres = () => { const k = mapaActual(), m = k && imgs()[k]; if (!m || !Array.isArray(m.nombres) || !m.nombres.some((l) => !l.dm)) return ''; return `<button type="button" class="btn btn-peq${m.nombresVisibles ? ' btn-oro' : ''}" data-accion="nombres-todos" aria-pressed="${!!m.nombresVisibles}" title="Mostrar los nombres del mapa en la TV y en los celulares">Nombres en la TV</button>`; };
// Hexágonos de viaje (mapas de comarca, región y país del generador): generado.hex = lado a lado como fracción del ancho
const hexCache = new Map();
function htmlHex(ancho, estilo) {
  const k = ancho.toFixed(5); let d = hexCache.get(k);
  if (!d) {
    const a = ancho * ANCHO_MAPA, R = a / Math.sqrt(3), dy = R * 1.5, p = [];
    for (let j = -1; j * dy < ALTO_MAPA + R * 2; j++) for (let i = -1; i * a < ANCHO_MAPA + a; i++) {
      const x = i * a + (j & 1 ? a / 2 : 0), y = j * dy;
      p.push('M' + Array.from({ length: 6 }, (_, q) => { const an = Math.PI / 6 + (q * Math.PI) / 3; return `${(x + Math.cos(an) * R).toFixed(1)} ${(y + Math.sin(an) * R).toFixed(1)}`; }).join('L') + 'Z');
    }
    d = p.join(''); hexCache.set(k, d);
  }
  return `<svg class="mapa-hex" viewBox="0 0 ${ANCHO_MAPA} ${ALTO_MAPA}" preserveAspectRatio="none" aria-hidden="true"><path d="${d}" fill="none" stroke="${estilo === 'noche' ? 'rgba(230,240,255,.3)' : 'rgba(20,16,10,.35)'}" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}
const hexMapaActual = () => { const k = mapaActual(); const g = k && imgs()[k] && imgs()[k].generado; return g && +g.hex > 0 ? g : null; };
const botonHex = () => { const g = hexMapaActual(); if (!g) return ''; const on = (E.escena || {}).hex === true; return `<button type="button" class="btn btn-peq${on ? ' btn-oro' : ''}" data-accion="hexagonos" aria-pressed="${on}" title="Hexágonos de ${esc(g.hexKm ? fmtKm(+g.hexKm) : '')} para viajar por casillas">Hexágonos</button>`; };
const botonRejilla = () => casillaMapa() ? `<button type="button" class="btn btn-peq${(E.escena || {}).rejilla !== false ? ' btn-oro' : ''}" data-accion="rejilla" aria-pressed="${(E.escena || {}).rejilla !== false}">Cuadrícula</button>` : '';

/* ---------- Niebla de guerra ---------- */
// nieblas/<mapa> = { activa, auto, aspecto (alto/ancho), trazos: { id: trazo } }
//   trazo libre:       { m: 'r'|'c', r: radio en % del ancho, p: 'x,y x,y …' en % }
//   trazo por casillas: { m: 'r'|'c', s: lado del cuadro en % del ancho, c: 'i,j i,j …' (columna, fila desde arriba a la izquierda) }
const NIEBLA_TAM = { s: 2.5, m: 5, l: 10 };
const NIEBLA_CUADROS = { s: 1, m: 3, l: 5 }; // lado del pincel por casillas, en cuadros
const nieblaPorCasillas = () => ui.niebla.forma === 'casillas' && casillaMapa() > 0;
const celdasCache = new WeakMap();
const celdasTrazo = (t) => { let c = celdasCache.get(t); if (!c) { c = new Set(String(t.c || '').split(' ').filter(Boolean)); celdasCache.set(t, c); } return c; };
// Cuadros cuyo centro queda a menos de R cuadros de (x, y en %)
function cuadrosEnRadio(x, y, s, asp, R) {
  const cx = x / s, cy = (y * asp) / s, out = [];
  for (let j = Math.floor(cy - R); j <= Math.ceil(cy + R); j++) for (let i = Math.floor(cx - R); i <= Math.ceil(cx + R); i++) {
    if (i < 0 || j < 0 || i * s >= 100 || j * s >= 100 * asp) continue;
    if (Math.hypot(i + 0.5 - cx, j + 0.5 - cy) <= R) out.push(`${i},${j}`);
  }
  return out;
}
const nieblaDe = (clave) => { const n = (E.nieblas || {})[clave]; return n && n.activa ? n : null; };
const vistaDMNiebla = () => esDM() && !ui.tv && (ui.ruta === 'dm' || ui.ruta === 'combate');
const puntosTrazo = (t) => String(t.p || '').split(' ').map((q) => q.split(',').map(Number)).filter((q) => q.length === 2 && q.every(Number.isFinite));
const trazosOrden = (n) => Object.entries(n.trazos || {}).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, t]) => t);
// ¿El punto (x, y en %) queda tapado? Manda el último trazo que lo toca.
function nieblaCubre(n, x, y) {
  const asp = +n.aspecto || 0.5625; let tapado = true;
  for (const t of trazosOrden(n)) {
    if (t.c) { const sz = +t.s || 1; if (celdasTrazo(t).has(`${Math.floor(x / sz)},${Math.floor((y * asp) / sz)}`)) tapado = t.m === 'c'; continue; }
    const pts = puntosTrazo(t), r = +t.r || 5;
    let toca = false;
    for (let i = 0; i < pts.length && !toca; i++) {
      const a = pts[i], b = pts[Math.min(pts.length - 1, i + 1)];
      const ax = a[0], ay = a[1] * asp, bx = b[0], by = b[1] * asp, px = x, py = y * asp, dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
      let u = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0; u = Math.max(0, Math.min(1, u));
      if (Math.hypot(ax + dx * u - px, ay + dy * u - py) < r) toca = true;
    }
    if (toca) tapado = t.m === 'c';
  }
  return tapado;
}
let texturaNiebla = null;
function patronNiebla(ctx) {
  if (!texturaNiebla) {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), im = g.createImageData(256, 256);
    let s = 1234567; const azar = () => ((s = Math.imul(s ^ (s >>> 15), 2246822519) + 1013904223 | 0) >>> 0) / 4294967296;
    const N = 16, v = Array.from({ length: N * N }, azar);
    const val = (x, y) => { const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y, a = v[(Y % N) * N + (X % N)], b = v[(Y % N) * N + ((X + 1) % N)], c2 = v[((Y + 1) % N) * N + (X % N)], d = v[((Y + 1) % N) * N + ((X + 1) % N)], u = fx * fx * (3 - 2 * fx), w = fy * fy * (3 - 2 * fy); return a + (b - a) * u + (c2 - a) * w + (a - b - c2 + d) * u * w; };
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const n = (val(x / 16, y / 16) * 0.6 + val(x / 8, y / 8) * 0.3 + val(x / 4, y / 4) * 0.1), o = (y * 256 + x) * 4, k = 26 + n * 46; im.data[o] = k; im.data[o + 1] = k - 4; im.data[o + 2] = k + 10; im.data[o + 3] = 255; }
    g.putImageData(im, 0, 0); texturaNiebla = c;
  }
  return ctx.createPattern(texturaNiebla, 'repeat');
}
function pintarTrazo(ctx, t, W, H) {
  if (t.c) { // por casillas: cuadros de borde nítido, alineados con la cuadrícula
    const cs = (+t.s || 1) / 100 * W;
    ctx.save();
    ctx.globalCompositeOperation = t.m === 'c' ? 'source-over' : 'destination-out';
    ctx.fillStyle = t.m === 'c' ? patronNiebla(ctx) : '#000'; ctx.filter = 'none';
    for (const k of String(t.c).split(' ')) { const [i, j] = k.split(',').map(Number); if (Number.isFinite(i) && Number.isFinite(j)) ctx.fillRect(Math.floor(i * cs), Math.floor(j * cs), Math.ceil(cs) + 1, Math.ceil(cs) + 1); }
    ctx.restore(); return;
  }
  const pts = puntosTrazo(t), r = (+t.r || 5) / 100 * W; if (!pts.length) return;
  ctx.save();
  ctx.globalCompositeOperation = t.m === 'c' ? 'source-over' : 'destination-out';
  if (t.m === 'c') ctx.strokeStyle = ctx.fillStyle = patronNiebla(ctx); else ctx.strokeStyle = ctx.fillStyle = '#000';
  try { ctx.filter = `blur(${Math.max(2, r * 0.18)}px)`; } catch (e) { /* sin filtros */ }
  ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = r * 2;
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x / 100 * W, y / 100 * H) : ctx.moveTo(x / 100 * W, y / 100 * H)));
  if (pts.length === 1) { ctx.arc(pts[0][0] / 100 * W, pts[0][1] / 100 * H, r, 0, Math.PI * 2); ctx.fill(); } else ctx.stroke();
  ctx.restore();
}
function pintarNieblas() {
  document.querySelectorAll('canvas.mapa-niebla').forEach((c) => {
    const n = nieblaDe(c.dataset.niebla); if (!n) return;
    const W = 1280, H = Math.round(W * (+n.aspecto || 0.5625));
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const ctx = c.getContext('2d');
    ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none'; ctx.fillStyle = patronNiebla(ctx); ctx.fillRect(0, 0, W, H);
    for (const t of trazosOrden(n)) pintarTrazo(ctx, t, W, H);
  });
}
function htmlControlesNiebla(clave) {
  const n = nieblaDe(clave);
  if (!n) return `<div class="niebla-barra"><button type="button" class="btn btn-peq" data-accion="niebla-activar">Cubrir con niebla de guerra</button><span class="tenue" style="font-size:14px">Tapa el mapa en la TV y en los celulares; tú lo vas revelando.</span></div>`;
  const nTr = Object.keys(n.trazos || {}).length;
  return `<div class="niebla-barra">
    <button type="button" class="btn btn-peq${ui.pintando ? ' btn-oro' : ''}" data-accion="niebla-pintar" aria-pressed="${ui.pintando}">${ui.pintando ? 'Listo' : 'Pintar niebla'}</button>
    <span class="seg seg-peq" role="group" aria-label="Pincel">${[['r', 'Revelar'], ['c', 'Tapar']].map(([k, t]) => `<button type="button" data-accion="niebla-modo" data-m="${k}" aria-pressed="${ui.niebla.modo === k}">${t}</button>`).join('')}</span>
    ${casillaMapa() ? `<span class="seg seg-peq" role="group" aria-label="Forma del pincel">${[['casillas', 'Por casillas'], ['libre', 'Libre']].map(([k, t]) => `<button type="button" data-accion="niebla-forma" data-f="${k}" aria-pressed="${ui.niebla.forma === k}">${t}</button>`).join('')}</span>` : ''}
    <span class="seg seg-peq" role="group" aria-label="Tamaño del pincel">${(nieblaPorCasillas() ? [['s', '1 cuadro'], ['m', '3×3'], ['l', '5×5']] : [['s', 'Fino'], ['m', 'Medio'], ['l', 'Grueso']]).map(([k, t]) => `<button type="button" data-accion="niebla-tam" data-t="${k}" aria-pressed="${ui.niebla.tam === k}">${t}</button>`).join('')}</span>
    <button type="button" class="btn btn-peq" data-accion="niebla-deshacer" ${nTr ? '' : 'disabled'}>Deshacer</button>
    <button type="button" class="btn btn-peq" data-accion="niebla-tapar" ${nTr ? '' : 'disabled'}>Tapar todo</button>
    ${botonConfirmar('niebla-quitar-' + clave, 'Quitar la niebla', 'niebla-quitar', '', 'btn btn-peq')}
    <label class="check" style="font-size:14px"><input type="checkbox" data-cambio="niebla-auto"${n.auto ? ' checked' : ''}> Las fichas de los jugadores despejan a su alrededor al moverlas</label>
  </div>`;
}

// Inscripción en glifos que el DM puso en la Mesa: escena/inscripcion = { a (alfabeto), t (texto en español), junto, reves, fondo, color, ef, ts }.
// fondo, color y ef vacíos = los propios del alfabeto (js/glifos.js, estiloDe).
// El texto en español nunca se dibuja aquí: solo lo ve el DM en su panel.
const inscripcionActual = () => { const x = (E.escena || {}).inscripcion; return x && ALFABETOS[x.a] && aGlifos(String(x.t || '')) ? x : null; };
const svgInscripcion = (x) => (!ui.tv && window.innerWidth < 700 ? inscripcionAjustada(x, 640, 1.5, 84, 44) : inscripcionAjustada(x, 1600, 0.6, 190, 64));
const htmlInscripcion = () => { const x = inscripcionActual(); return x ? `<figure class="gl-ins" style="--ar:${svgInscripcion(x).ar}">${svgInscripcion(x).svg}</figure>` : ''; };

function htmlEscenaVisual() {
  if (inscripcionActual()) return htmlInscripcion();
  const ilu = (E.escena || {}).ilustracion;
  if (ilu && imgs()[ilu]) return `<figure class="ilustracion"><img src="${imgs()[ilu].src}" alt="${esc(imgs()[ilu].nombre)}" data-accion="ver-imagen" data-src="${esc(imgs()[ilu].src)}"><figcaption>${esc(imgs()[ilu].nombre)}</figcaption></figure>`;
  return htmlMapa(false);
}

// Entrada de la Historia que usa una imagen (la primera revelada, si hay varias)
function entradaDeImagen(imgId) {
  if (!imgId) return null;
  const hallados = [];
  for (const [cat, lista] of Object.entries(E.enciclopedia || {})) {
    if (cat === 'misterios') continue;
    for (const [id, x] of porOrden(lista || {})) if (x && x.img === imgId) hallados.push([cat, id, x]);
  }
  if (!hallados.length) {
    // sin enlace directo: entrada que la espera por nombre o que se llama igual que la imagen
    const nombre = norm((imgs()[imgId] || {}).nombre);
    if (nombre) for (const [cat, lista] of Object.entries(E.enciclopedia || {})) {
      if (cat === 'misterios') continue;
      for (const [id, x] of porOrden(lista || {})) if (x && (norm(x.imgPendiente) === nombre || norm(x.titulo) === nombre)) hallados.push([cat, id, x]);
    }
  }
  return hallados.find(([, , x]) => !x.oculto) || hallados[0] || null;
}

// Texto de la entrada cuya imagen está en la mesa (nunca las notas del DM)
function htmlRevelado() {
  if (inscripcionActual()) return ''; // la inscripción tapa el mapa o la ilustración
  const ilu0 = (E.escena || {}).ilustracion;
  const ilu = ilu0 && imgs()[ilu0] ? ilu0 : mapaActual(); // la ilustración en pantalla, o si no, el mapa
  if (!ilu || !imgs()[ilu]) return '';
  const h = entradaDeImagen(ilu);
  if (!h || h[2].oculto) {
    if (ui.tv || !esDM() || (!h && ilu !== ilu0)) return ''; // un mapa sin entrada no necesita aviso
    return `<section class="panel revelado-vacio"><p class="tenue" style="margin:0;font-size:15px">${h ? `La entrada <b>${esc(h[2].titulo)}</b> está sin revelar: revélala en DM → Biblioteca para que su texto salga aquí.` : `La imagen <b>${esc(imgs()[ilu].nombre)}</b> no tiene una entrada en la Historia. Crea una o edita una existente y elige esta imagen para que su texto salga aquí.`} <span style="font-size:13px">(Solo lo ves tú como DM.)</span></p></section>`;
  }
  const x = h[2];
  return `<section class="pergamino revelado">
    <h2 class="panel-titulo">${esc(CATEGORIAS[h[0]] ? CATEGORIAS[h[0]].singular : 'En la mesa')}</h2>
    <h3 class="revelado-titulo">${esc(x.titulo)}</h3>
    ${x.sub ? `<p class="revelado-sub">${esc(x.sub)}</p>` : ''}
    ${x.texto ? `<p class="revelado-texto">${esc(x.texto)}</p>` : ''}
    ${listasVistoDicho(x, h[0] === 'pnj' ? 'Lo vimos' : 'Novedades')}
  </section>`;
}

/* ---------- Estados oficiales (js/estados.js) ----------
   Un «sujeto» es 'pj:<id>', 'pr:<clave>' (criatura) o 'ms:<id del dueño>' (mascota), como en la iniciativa.
   Los estados solo recuerdan su efecto: no cambian tiradas, turnos ni PV. */
const partirSujeto = (x) => { const i = String(x || '').indexOf(':'); return [x.slice(0, i), x.slice(i + 1)]; };
const rutaEstados = (x) => { const [t, ref] = partirSujeto(x); return t === 'pj' ? `personajes/${ref}/estado/estados` : t === 'ms' ? `personajes/${ref}/mascota/estados` : `presencias/${ref}/estados`; };
const guardadosEst = (x) => { const [t, ref] = partirSujeto(x); return (t === 'pj' ? S(ref) : t === 'ms' ? mascotaDe(ref) || {} : presencia(ref) || {}).estados || {}; };
const puedeEstados = (x) => { const [t, ref] = partirSujeto(x); return t === 'pj' ? puedeVer(ref) : esDM(); };
// Con 0 PV un personaje sale «Inconsciente» aunque nadie lo haya marcado (auto)
function estadosDe(x) {
  const l = leerEstados(guardadosEst(x)); const [t, ref] = partirSujeto(x);
  if (t === 'pj' && tienePv(ref) && pvDe(ref) <= 0 && !l.some((e) => e.id === 'inconsciente')) l.unshift({ k: '', id: 'inconsciente', nombre: 'Inconsciente', nivel: 0, efecto: efectoEstado('inconsciente'), incapacita: true, auto: true });
  return l;
}
const icoEstado = (e) => (e.id ? `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ESTADOS[e.id].ico}</svg>` : '');
const colorEstado = (e) => (e.id ? ` style="--e:${ESTADOS[e.id].color}"` : '');
const textoEstado = (e) => `${e.nombre}${e.nivel ? ` ${e.nivel}` : ''}`;
// op.enlace: el nombre abre la regla (no usar dentro de un botón) · op.quitar: con × (y − + en Cansancio)
function chipEstado(x, e, op = {}) {
  const nombre = op.enlace && e.id ? `${enlaceRegla('estado', e.nombre)}${e.nivel ? ` <b class="num">${e.nivel}</b>` : ''}` : esc(textoEstado(e));
  const d = `data-s="${esc(x)}" data-k="${esc(e.k)}"`;
  const ctl = !op.quitar || e.auto ? '' : `${e.nivel ? `<button type="button" data-accion="est-nivel" ${d} data-d="-1" aria-label="Bajar un nivel de ${esc(e.nombre)}">−</button><button type="button" data-accion="est-nivel" ${d} data-d="1" aria-label="Subir un nivel de ${esc(e.nombre)}"${e.nivel >= 6 ? ' disabled' : ''}>+</button>` : ''}<button type="button" data-accion="est-quitar" ${d} aria-label="Quitar ${esc(e.nombre)}">×</button>`;
  return `<span class="chip est"${colorEstado(e)}${e.efecto ? ` title="${esc(e.efecto)}"` : ''}>${icoEstado(e)}${op.enlace ? `<span>${nombre}</span>` : nombre}${ctl}</span>`;
}
const chipsEstado = (x, op) => estadosDe(x).map((e) => chipEstado(x, e, op)).join('');
// Solo los iconos, para el orden de iniciativa y las fichas del mapa
const iconosEstado = (x) => { const l = estadosDe(x); return l.length ? `<span class="est-iconos" role="img" aria-label="${esc(l.map(textoEstado).join(', '))}" title="${esc(l.map(textoEstado).join(', '))}">${l.map((e) => `<i${colorEstado(e)}>${icoEstado(e) || '!'}</i>`).join('')}</span>` : ''; };
// En el mapa: con espacio, el nombre de cada estado en su color debajo del nombre (etqMapa); en mapas pequeños, solo puntos (puntosMapa).
// Primero los que incapacitan, que son los que más importan si no caben todos.
const estadosMapa = (x) => estadosDe(x).sort((a, b) => !!b.incapacita - !!a.incapacita);
function etqMapa(x, n, sin) {
  const l = sin ? [] : estadosMapa(x);
  return `<span class="etq">${esc(n)}${l.length ? `<span class="etq-est">${l.slice(0, 2).map((e) => `<i${colorEstado(e)}>${esc(textoEstado(e))}</i>`).join('')}${l.length > 2 ? `<i class="mas">+${l.length - 2}</i>` : ''}</span>` : ''}</span>`;
}
const puntosMapa = (x) => { const l = estadosMapa(x); return l.length ? `<span class="ficha-est" aria-hidden="true">${l.slice(0, 3).map((e) => `<i${colorEstado(e)}></i>`).join('')}</span>` : ''; };
const etqEstados = (x) => { const l = estadosDe(x); return l.length ? `: ${l.map(textoEstado).join(', ')}` : ''; };
// Cada estado con lo que hace, en una línea
const listaEfectos = (x, op) => `<ul class="est-lista">${estadosDe(x).map((e) => `<li>${chipEstado(x, e, op)}<span>${e.efecto ? esc(e.efecto) : '<span class="tenue">Escrito a mano: no es un estado del reglamento.</span>'}</span></li>`).join('')}</ul>`;
const pierdeConcPorEstado = (x) => { const [t, ref] = partirSujeto(x); return t === 'pj' && !!S(ref).concentra && estadosDe(x).some((e) => e.incapacita); };
const avisoConcEstado = (x) => (pierdeConcPorEstado(x) ? `<p class="est-conc">◈ Está incapacitado: pierde la concentración en ${esc(S(partirSujeto(x)[1]).concentra)}.</p>` : '');
// Lista desplegable con los 15 estados oficiales: al elegir uno se pone. «donde» distingue dos listas del mismo sujeto en una pantalla
function selectorEstado(x, donde, nombre) {
  const [t, ref] = partirSujeto(x); const tiene = new Set(leerEstados(guardadosEst(x)).map((e) => e.id));
  const pl = t === 'pr' ? plantillaDe(presencia(ref)) : null; const inm = inmunidadesEstado((pl || {}).otros);
  const id = `est-${donde}-${esc(x)}`;
  return `<label class="sr" for="${id}">Poner un estado${nombre ? ` a ${esc(nombre)}` : ''}</label><select class="campo campo-est" id="${id}" data-cambio="est-poner" data-s="${esc(x)}"><option value="">＋ Poner un estado…</option>${Object.entries(ESTADOS).map(([k, e]) => `<option value="${k}"${tiene.has(k) && !e.niveles ? ' disabled' : ''}>${e.nombre}${tiene.has(k) ? (e.niveles ? ' (un nivel más)' : ' ✓') : inm.has(k) ? ' (es inmune)' : ''}</option>`).join('')}</select>`;
}
// Panel del DM: quién tiene qué estado y qué hace. Primero quien tiene el turno y luego el orden de iniciativa.
function sujetosEstados() {
  const l = [...(C().activo ? participantes().filter(([, p]) => ['pj', 'pr', 'ms'].includes(p.tipo)).map(([, p]) => [`${p.tipo}:${p.ref}`, nombreP(p)]) : []),
    ...listaPj().map(([id]) => [`pj:${id}`, F(id).nombre]), ...conMascota().map(([id]) => [`ms:${id}`, mascotaDe(id).nombre]), ...porOrden(E.presencias).map(([k, p]) => [`pr:${k}`, p.nombre])];
  const vistos = new Set(); const t = turnoDe(); const act = t ? `${t.tipo}:${t.ref}` : '';
  const u = l.filter(([x, n]) => { if (!n || vistos.has(x)) return false; vistos.add(x); const [tp, ref] = partirSujeto(x); return tp !== 'pr' || (presencia(ref) && (!presencia(ref).derrotado || x === act)); });
  const i = u.findIndex(([x]) => x === act); const n = C().activo ? participantes().filter(([, p]) => u.some(([x]) => x === `${p.tipo}:${p.ref}`)).length : 0;
  return i > 0 ? [...u.slice(i, n), ...u.slice(0, i), ...u.slice(n)] : u;
}
function htmlEstadosDM() {
  const suj = sujetosEstados(); if (!suj.length) return '';
  const con = suj.filter(([x]) => estadosDe(x).length); const t = turnoDe(); const act = t ? `${t.tipo}:${t.ref}` : '';
  const elegido = suj.some(([x]) => x === ui.borradores['est-quien']) ? ui.borradores['est-quien'] : suj[0][0];
  const nombre = (suj.find(([x]) => x === elegido) || [])[1];
  return `<section class="panel estados-dm ancho" id="estados-dm">
    <h2 class="panel-titulo">Estados ${con.length ? `<span class="extra">${con.length === 1 ? '1 afectado' : `${con.length} afectados`}</span>` : ''}</h2>
    ${con.length ? `<div class="est-filas">${con.map(([x, n]) => `<div class="est-fila${x === act ? ' turno' : ''}"><b class="est-quien">${esc(n)}${x === act ? ' <span class="su-turno">Su turno</span>' : ''}</b>${listaEfectos(x, { enlace: true, quitar: true })}${avisoConcEstado(x)}</div>`).join('')}</div>` : '<p class="tenue" style="margin:0">Nadie tiene estados ahora.</p>'}
    <div class="agregar est-poner"><label class="sr" for="est-quien">A quién</label><select class="campo" id="est-quien" data-borrador data-cambio="redibujar">${suj.map(([x, n]) => `<option value="${esc(x)}"${x === elegido ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select>${selectorEstado(elegido, 'panel', nombre)}</div>
  </section>`;
}

function pjMini(id) {
  const f = F(id); const s = S(id); const pv = pvDe(id);
  const est = chipsEstado('pj:' + id);
  return `<button type="button" class="pj${esTurnoDe('pj', id) ? ' turno' : ''}" style="--c:${f.color};text-align:left" data-accion="elegir" data-id="${esc(id)}">
    ${avatar(id)}
    <div>
      <div class="pj-fila"><span class="pj-nombre">${esc(f.nombre)}${ui.yo === id ? '<span class="tu">TÚ</span>' : ''}</span><span class="pv-num num">${tienePv(id) ? `<b>${pv}</b>/${f.pvMax} PV${conTemp(id)}` : 'PV por definir'}</span></div>
      <div class="pj-fila"><span class="pj-clase">${esc([f.raza, f.clase].filter(Boolean).join(' · '))}</span><span class="pj-clase num">CA ${esc(dato(caDe(id).valor))}</span></div>
      ${tienePv(id) ? `<div class="barra-pv ${nivelPv(pv, f.pvMax)}"><span style="width:${pct(pv, f.pvMax)}%"></span></div>` : ''}
      ${mascotaDe(id) ? `<div class="pj-clase num mascota-mini">🐾 ${esc(mascotaDe(id).nombre)}${+mascotaDe(id).pvMax > 0 ? ` · ${pvMasc(mascotaDe(id))}/${mascotaDe(id).pvMax} PV` : ''}${iconosEstado('ms:' + id)}</div>` : ''}
      ${s.concentra || est ? `<div class="pj-chips">${chipConc(id)}${est}</div>` : ''}
    </div>
  </button>`;
}

function htmlPresencias() {
  const lista = presenciasVisibles();
  if (!lista.length) return '';
  return `<section class="panel">
    <h2 class="panel-titulo">En escena</h2>
    <div class="guardianes">${lista.map(([k, p]) => {
      // Con PV del banco la mesa muestra la salud aproximada, nunca los números
      const salud = !p.derrotado && +p.pvMax > 0 ? saludAprox(pvPr(p), +p.pvMax) : null;
      const info = p.derrotado ? ' · Derrotado' : salud ? '' : p.dano ? ` · ${p.dano} de daño recibido` : '';
      return `<div class="guardian ${esc(p.tipo || 'enemigo')}${p.derrotado ? ' caido' : ''}${p.oculto ? ' oculta' : ''}${esTurnoDe('pr', k) ? ' turno' : ''}">${srcDe(p.img) ? `<img class="guardian-foto" src="${srcDe(p.img)}" alt="">` : ''}<div style="flex:1;min-width:0"><div class="guardian-nombre">${esc(p.nombre)}${p.oculto ? ' <span class="tenue">(oculto)</span>' : ''}</div><div class="guardian-info">${esc(TIPOS_PRESENCIA[p.tipo] || 'Enemigo')}${info}</div></div><div class="pj-chips" style="justify-content:flex-end;margin:0">${salud ? `<span class="chip salud ${salud.clase}">${salud.texto}</span>` : ''}${chipsEstado('pr:' + k, { enlace: !ui.tv })}</div></div>`;
    }).join('')}</div>
  </section>`;
}

/* ---------- iniciativa, ambiente y relojes ---------- */
const ICONOS = {
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  'sol-bajo': '<path d="M3 17h18M7 17a5 5 0 0110 0M12 6v3M5.6 9.6l1.8 1.8M18.4 9.6l-1.8 1.8M6 21h12"/>',
  luna: '<path d="M20 14.5A8 8 0 019.5 4a8 8 0 1010.5 10.5z"/>',
  nube: '<path d="M7 18h10a4 4 0 000-8 6 6 0 00-11.5 2A3 3 0 007 18z"/>',
  lluvia: '<path d="M7 14h10a4 4 0 000-8 6 6 0 00-11.5 2A3 3 0 007 14z"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
  niebla: '<path d="M4 8h16M3 12h18M5 16h14M8 20h8"/>',
  viento: '<path d="M3 9h11a3 3 0 10-3-3M3 15h15a3 3 0 11-3 3"/>',
  rayo: '<path d="M7 13h10a4 4 0 000-8 6 6 0 00-11.5 2A3 3 0 007 13z"/><path d="M12 14l-2 4h4l-2 4"/>',
  nieve: '<path d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9"/>',
  luz: '<path d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9V16h7v-2.1A6 6 0 0012 3z"/>',
  termo: '<path d="M14 14.8V5a2 2 0 10-4 0v9.8a4 4 0 104 0z"/>',
  espadas: '<path d="M4 4l10 10M14 14l2 4 2-2-4-2M20 4L10 14M10 14l-2 4-2-2 4-2"/>',
};
const icono = (k) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">${ICONOS[k] || ''}</svg>`;
const COLOR_TIPO = { enemigo: '#e0564b', aliado: '#79c27a', neutral: '#d8dbe8' };

const C = () => E.combate || {};
const iniNum = (p) => (p.ini === '' || p.ini == null ? -999 : +p.ini);
function participantes() {
  return Object.entries(C().participantes || {}).sort((a, b) => iniNum(b[1]) - iniNum(a[1]) || (+b[1].desempate || 0) - (+a[1].desempate || 0) || String(a[1].nombre).localeCompare(String(b[1].nombre)));
}
const presencia = (k) => (E.presencias || {})[k] || null;
const derrotadoP = (p) => (p.tipo === 'pr' && !!(presencia(p.ref) || {}).derrotado) || (p.tipo === 'ms' && !!mascotaDe(p.ref) && +mascotaDe(p.ref).pvMax > 0 && pvMasc(mascotaDe(p.ref)) <= 0);
// Criaturas en escena, separadas en las que pelean (en la iniciativa) y las demás
const enCombatePr = (k) => participantes().some(([, p]) => p.tipo === 'pr' && p.ref === k);
const separarCombate = (l) => [l.filter(([k]) => enCombatePr(k)), l.filter(([k]) => !enCombatePr(k))];
function opcionesObjetivo(l, elegido, nombre = (k, p) => p.nombre) {
  const op = (g) => g.map(([k, p]) => `<option value="${esc(k)}"${elegido === k ? ' selected' : ''}>${esc(nombre(k, p))}</option>`).join('');
  const [dentro, fuera] = separarCombate(l);
  return `${op(dentro)}${fuera.length ? `<optgroup label="Fuera del combate">${op(fuera)}</optgroup>` : ''}`;
}
const ocultoP = (p) => p.tipo === 'pr' && !!(presencia(p.ref) || {}).oculto;
const nombreP = (p) => (p.tipo === 'pj' ? F(p.ref).nombre : p.tipo === 'pr' ? (presencia(p.ref) || {}).nombre : p.tipo === 'ms' ? (mascotaDe(p.ref) || {}).nombre : '') || p.nombre;
const colorP = (p) => (p.tipo === 'pj' || p.tipo === 'ms' ? F(p.ref).color : p.tipo === 'pr' ? COLOR_TIPO[(presencia(p.ref) || {}).tipo] || COLOR_TIPO.enemigo : '#a89e8b');
const turnoDe = () => { const c = C(); return c.activo ? (c.participantes || {})[c.turno] || null : null; };
const esTurnoDe = (tipo, ref) => { const t = turnoDe(); return !!t && t.tipo === tipo && t.ref === ref; };

function htmlIniciativa() {
  const c = C(); if (!c.activo) return '';
  return `<section class="panel iniciativa">
    <h2 class="panel-titulo">${icono('espadas')} Iniciativa <span class="extra">Ronda ${c.ronda}</span></h2>
    <ol class="orden">${participantes().filter(([, p]) => !ocultoP(p) || verOcultos()).map(([pid, p]) => `<li class="${pid === c.turno ? 'actual' : ''}${derrotadoP(p) ? ' caido' : ''}" style="--c:${colorP(p)}"><span class="ini num">${p.ini === '' || p.ini == null ? '—' : esc(p.ini)}</span><span class="quien">${esc(nombreP(p))}${ocultoP(p) ? ' <span class="tenue">(oculto)</span>' : ''}${iconosEstado(`${p.tipo}:${p.ref}`)}</span>${pid === c.turno ? '<span class="su-turno">Su turno</span>' : ''}</li>`).join('')}</ol>
  </section>`;
}

function ambienteActual() {
  const a = E.ambiente || {};
  return { a, m: MOMENTOS[a.momento] || MOMENTOS.manana, l: LUCES[a.luz] || LUCES.brillante, cl: CLIMAS[a.clima] || CLIMAS.despejado, t: TEMPERATURAS[a.temperatura] || TEMPERATURAS.templado };
}
function htmlAmbiente() {
  const { a, m, l, cl, t } = ambienteActual();
  const reglas = [[l.nombre, l.regla], [cl.nombre, cl.regla], [t.nombre, t.regla]].filter(([, r]) => r);
  return `<section class="panel ambiente">
    <div class="amb-cab">${icono(m.icono)}<div style="min-width:0"><div class="amb-dia">Día ${esc(a.dia || 1)} · ${esc(m.nombre)}</div>
      <div class="amb-chips"><span class="chip">${icono('luz')}${esc(l.nombre)}</span><span class="chip">${icono(cl.icono)}${esc(cl.nombre)}</span>${a.temperatura && a.temperatura !== 'templado' ? `<span class="chip malo">${icono('termo')}${esc(t.nombre)}</span>` : ''}</div></div></div>
    ${a.sensacion ? `<p class="sensacion">${esc(a.sensacion)}</p>` : ''}
    ${reglas.length ? `<ul class="reglas">${reglas.map(([n, r]) => `<li><b>${esc(n)}:</b> ${esc(r)}</li>`).join('')}</ul>` : ''}
  </section>`;
}

function svgReloj(llenos, total, tam = 64) {
  const r = 28, cx = 32, cy = 32; let d = '';
  for (let i = 0; i < total; i++) {
    const a0 = (i / total) * 2 * Math.PI - Math.PI / 2, a1 = ((i + 1) / total) * 2 * Math.PI - Math.PI / 2;
    d += `<path d="M${cx} ${cy}L${(cx + r * Math.cos(a0)).toFixed(2)} ${(cy + r * Math.sin(a0)).toFixed(2)}A${r} ${r} 0 0 1 ${(cx + r * Math.cos(a1)).toFixed(2)} ${(cy + r * Math.sin(a1)).toFixed(2)}Z"${i < llenos ? ' class="lleno"' : ''}/>`;
  }
  return `<svg class="reloj" viewBox="0 0 64 64" width="${tam}" height="${tam}" aria-hidden="true">${d}</svg>`;
}
function htmlRelojes() {
  const lista = porOrden(E.relojes); if (!lista.length) return '';
  return `<section class="panel"><h2 class="panel-titulo">Relojes</h2><div class="relojes">${lista.map(([, r]) => { const ok = (r.llenos || 0) >= r.segmentos; return `<div class="reloj-item${ok ? ' completo' : ''}">${svgReloj(r.llenos || 0, r.segmentos)}<div style="min-width:0"><div class="reloj-nombre">${esc(r.nombre)}</div><div class="tenue num" style="font-size:14px">${r.llenos || 0} de ${r.segmentos}${ok ? ' · ¡Se cumplió!' : ''}</div></div></div>`; }).join('')}</div></section>`;
}

function vistaMesa() {
  const e = E.escena || {};
  const pjs = listaPj();
  if (!pjs.length && !e.lugar) {
    return `<section class="panel bienvenida">
      <h1>${esc((E.campana || {}).nombre || 'Mi campaña')}</h1>
      <p>La mesa está lista para una campaña nueva.</p>
      <ol>
        <li><b>DM:</b> entra a <a href="#dm">DM</a> y crea tu PIN.</li>
        <li><b>Personajes:</b> créalos desde DM → Personajes, o que cada jugador cree el suyo en <a href="#ficha">Mi personaje</a>.</li>
        <li><b>Mapas e imágenes:</b> súbelos en DM → Biblioteca.</li>
        <li><b>A jugar:</b> pon esta pantalla en <a href="#tv">Modo TV</a> y lleva la iniciativa, el ambiente y los relojes desde DM → Mesa.</li>
      </ol>
    </section>`;
  }
  return `${htmlAnuncio()}<div class="mesa">
    <div class="columna">
      ${e.alerta ? `<div class="alerta" role="alert"><span class="alerta-icono" aria-hidden="true"></span><span>${esc(e.alerta)}</span></div>` : ''}
      <section class="panel">
        <div class="lugar"><h1>${esc(e.lugar || 'Sin lugar definido')}</h1>${ui.tv ? `<a class="btn btn-peq" href="#mesa">Salir del modo TV</a>` : `<a class="btn btn-peq solo-grande" href="#tv">Modo TV</a>`}</div>
        ${e.texto ? `<p class="escena-texto" style="margin-top:8px">${esc(e.texto)}</p>` : ''}
      </section>
      ${htmlEscenaVisual()}
    </div>
    <div class="columna">
      ${C().activo && !ui.tv ? `<a class="panel aviso-combate" href="#combate">${icono('espadas')}<span><b>Hay un combate en curso</b><small>Ronda ${C().ronda} · toca para ir a Combate</small></span></a>` : ''}
      ${htmlAmbiente()}
      ${htmlRelojes()}
      ${htmlRevelado()}
      ${C().activo ? '' : htmlPresencias()}
    </div>
    <section class="panel mesa-grupo">
      <h2 class="panel-titulo">El grupo</h2>
      ${pjs.length ? `<div class="grupo">${pjs.map(([id]) => pjMini(id)).join('')}</div>` : '<p class="tenue" style="margin:0">Todavía no hay personajes.</p>'}
    </section>
  </div>`;
}

/* ================= MODO TV =================
   Ocupa la pantalla entera sin barras ni desplazamiento: el mapa (o la ilustración) se encaja entero a la izquierda y
   la información de la mesa va a la derecha, con una escala que se ajusta sola al tamaño de la pantalla (ajustarTV).
   Durante el combate, a la derecha van el turno, el orden de iniciativa, los enemigos y lo último que pasó. */
function vistaTV() {
  const e = E.escena || {}, pjs = listaPj(), c = C();
  const visual = htmlEscenaVisual(), t = turnoDe();
  const turnoTxt = !t ? '—' : ocultoP(t) ? 'alguien más' : nombreP(t);
  const cab = c.activo
    ? `<div class="tv-cab"><span class="tv-ronda">Ronda ${c.ronda}</span><h1>Turno de ${esc(turnoTxt)}</h1></div>`
    : `<div class="tv-cab">${e.alerta ? `<div class="alerta" role="alert"><span class="alerta-icono" aria-hidden="true"></span><span>${esc(e.alerta)}</span></div>` : ''}<h1>${esc(e.lugar || (E.campana || {}).nombre || 'Mesa del DM')}</h1>${e.texto ? `<p class="tv-texto">${esc(e.texto)}</p>` : ''}</div>`;
  const grupo = pjs.length ? `<section class="panel mesa-grupo"><h2 class="panel-titulo">El grupo</h2><div class="grupo">${pjs.map(([id]) => pjMini(id)).join('')}</div></section>` : '';
  const lado = c.activo
    ? `${htmlOrdenCombate()}${htmlRegistroCombate(5)}`
    : `${htmlAmbiente()}${htmlRelojes()}${visual ? htmlRevelado() : ''}${htmlPresencias()}${grupo}`;
  return `${htmlAnuncio()}<div class="tv-pantalla${visual ? '' : ' sin-mapa'}${c.activo ? ' tv-combate' : ''}">
    <div class="tv-principal">${cab}<div class="tv-mapa">${visual || htmlRevelado() || '<p class="tenue">Sin mapa ni ilustración en la mesa.</p>'}</div></div>
    <aside class="tv-lado" aria-label="La mesa"><div class="tv-lado-in">${lado}</div></aside>
    <div class="tv-controles"><button type="button" class="btn btn-peq" data-accion="tv-completa">${pantallaCompleta() ? 'Salir de pantalla completa' : '⛶ Pantalla completa'}</button><a class="btn btn-peq" href="#mesa" data-salir-tv>Salir del modo TV</a></div>
  </div>`;
}
// Pantalla completa (con los nombres viejos de Safari)
const pantallaCompleta = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
function entrarPantallaCompleta() {
  const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen;
  if (f && !pantallaCompleta()) try { const r = f.call(d, { navigationUI: 'hide' }); if (r && r.catch) r.catch(() => {}); } catch (e) { /* el navegador no deja */ }
}
function salirPantallaCompleta() {
  const f = document.exitFullscreen || document.webkitExitFullscreen;
  if (f && pantallaCompleta()) try { const r = f.call(document); if (r && r.catch) r.catch(() => {}); } catch (e) { /* nada */ }
}
// La pantalla no se apaga mientras está en modo TV (donde el navegador lo permite)
let bloqueoPantalla = null;
async function mantenerEncendida(si) {
  try {
    if (si && !bloqueoPantalla && navigator.wakeLock && document.visibilityState === 'visible') { bloqueoPantalla = await navigator.wakeLock.request('screen'); bloqueoPantalla.addEventListener('release', () => { bloqueoPantalla = null; }); }
    else if (!si && bloqueoPantalla) { await bloqueoPantalla.release(); bloqueoPantalla = null; }
  } catch (e) { bloqueoPantalla = null; }
}
// Escala de la columna derecha: según el ancho de la pantalla y, si no cabe, más pequeña hasta que quepa sin barras
function ajustarTV() {
  const lado = $('.tv-lado'), inn = $('.tv-lado-in'), pant = $('.tv-pantalla'); if (!lado || !inn || !pant) return;
  pant.style.removeProperty('grid-template-columns');
  if (getComputedStyle(lado).overflowY !== 'hidden') { inn.style.setProperty('--tvk', '1'); return; } // pantalla vertical: se desplaza
  // Si el mapa es más angosto que su hueco (p. ej. 4:3), ese sobrante se lo lleva la columna derecha
  const caja = $('.tv-mapa'), vis = caja && caja.querySelector('.mapa, .ilustracion img');
  if (caja && vis) {
    const sobra = caja.clientWidth - vis.getBoundingClientRect().width;
    if (sobra > 24) pant.style.gridTemplateColumns = `minmax(0, 1fr) ${Math.round(Math.min(lado.clientWidth + sobra - 8, innerWidth * 0.42))}px`;
  }
  let k = Math.max(0.75, Math.min(2.4, lado.clientWidth / 440));
  inn.style.setProperty('--tvk', k.toFixed(3));
  for (let i = 0; i < 40 && lado.scrollHeight > lado.clientHeight + 1 && k > 0.5; i++) { k -= 0.04; inn.style.setProperty('--tvk', k.toFixed(3)); }
}
let tvQuieto = 0;
function tvMovimiento() { if (!ui.tv) return; document.body.classList.add('tv-mueve'); clearTimeout(tvQuieto); tvQuieto = setTimeout(() => document.body.classList.remove('tv-mueve'), 2600); }
['mousemove', 'pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, tvMovimiento, { passive: true }));
let tvRedim = 0;
window.addEventListener('resize', () => { clearTimeout(tvRedim); tvRedim = setTimeout(() => { if (ui.tv) ajustarTV(); }, 120); });
['fullscreenchange', 'webkitfullscreenchange'].forEach((t) => document.addEventListener(t, () => { if (ui.tv) render(); }));
document.addEventListener('visibilitychange', () => { if (ui.tv) mantenerEncendida(true); });
// Entrar al modo TV pide la pantalla completa (hace falta el clic del usuario); salir la devuelve
document.addEventListener('click', (ev) => {
  const a = ev.target.closest && ev.target.closest('a[href]'); if (!a) return;
  const h = a.getAttribute('href') || '';
  if (/#tv$/.test(h) && !/\?c=/.test(h)) entrarPantallaCompleta();
  if (a.hasAttribute('data-salir-tv')) salirPantallaCompleta();
}, true);
document.addEventListener('keydown', (ev) => {
  if (!ui.tv || ev.target.closest('input,textarea,select')) return;
  if (ev.key === 'f' || ev.key === 'F') { if (pantallaCompleta()) salirPantallaCompleta(); else entrarPantallaCompleta(); }
});

/* ================= PIN ================= */
function vistaPin(id) {
  const esCamp = id === 'campana';
  const esDm = id === 'dm' || esCamp;
  const f = esDm ? {} : F(id);
  return `<div class="panel pin" style="--c:${esDm ? 'var(--cristal)' : f.color};max-width:420px">
    ${esDm ? '<span class="marca-cristal" style="width:60px;height:68px" aria-hidden="true"></span>' : avatar(id, 'pin-avatar')}
    <h1 style="font-size:24px;color:var(--oro-claro)">${esCamp ? esc((E.campana || {}).nombre || 'Campaña') : esDm ? 'Dungeon Master' : esc(f.nombre)}</h1>
    <p class="tenue" style="margin:0">${esCamp ? 'Esta campaña tiene PIN. Escríbelo para entrar (el DM puede usar el suyo).' : `Escribe el PIN ${esDm ? 'del DM' : 'de este personaje'}.`}</p>
    <div class="pin-puntos${ui.pinError ? ' error' : ''}" aria-label="${ui.pin.length} de 4 dígitos">${[0, 1, 2, 3].map((i) => `<span class="${i < ui.pin.length ? 'lleno' : ''}"></span>`).join('')}</div>
    <div class="pin-msg" role="alert">${ui.pinError ? 'PIN incorrecto. Prueba otra vez.' : ''}</div>
    <div class="teclado">
      ${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => `<button type="button" data-accion="pin-tecla" data-d="${d}">${d}</button>`).join('')}
      ${esCamp ? '<a class="peq" href="./">Campañas</a>' : '<button type="button" class="peq" data-accion="pin-volver">Volver</button>'}
      <button type="button" data-accion="pin-tecla" data-d="0">0</button>
      <button type="button" class="peq" data-accion="pin-borrar" aria-label="Borrar">Borrar</button>
    </div>
  </div>`;
}

/* ================= MI PERSONAJE ================= */
// Estado de la solicitud de personaje de este dispositivo (lo que el jugador mandó al DM)
function htmlMiSolicitud() {
  const sid = ls.get('mesa-solicitud'); const s = sid ? (E.solicitudes || {})[sid] : null;
  let borrador = null; try { borrador = JSON.parse(ls.get('mesa-creador') || 'null'); } catch (e) { /* nada */ }
  if (s) return `<div class="carta carta-espera" style="--c:var(--oro)">${s.retratoSrc ? `<img class="carta-img" src="${s.retratoSrc}" alt="">` : '<span class="carta-img avatar-ini" aria-hidden="true">⌛</span>'}<div class="carta-txt"><div class="carta-nombre">${esc(s.ficha.nombre)}</div>
    ${s.rechazo ? `<div class="carta-sub">El DM pidió cambios: «${esc(s.rechazo)}»</div><div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq btn-oro" data-accion="cr-abrir">Corregir</button>${botonConfirmar('cancelar-sol', 'Cancelar', 'sol-cancelar', '', 'btn btn-peq')}</div>` : `<div class="carta-sub">Esperando la aprobación del DM…</div><div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq" data-accion="cr-abrir">Editar</button>${botonConfirmar('cancelar-sol', 'Cancelar', 'sol-cancelar', '', 'btn btn-peq')}</div>`}</div></div>`;
  return `<button type="button" class="carta carta-nueva" data-accion="cr-abrir"><span class="carta-img avatar-ini" aria-hidden="true">+</span><div class="carta-txt"><div class="carta-nombre">${borrador && !borrador.dm && (borrador.especie || borrador.clase) ? 'Seguir creando mi personaje' : 'Crear personaje'}</div><div class="carta-sub">Paso a paso: especie, clase, atributos y retrato</div></div></button>`;
}
// Cuando el DM aprueba la solicitud, el personaje aparece con el mismo id: se abre solo en este dispositivo
function revisarSolicitud() {
  const sid = ls.get('mesa-solicitud');
  if (sid && F(sid).nombre) { ls.set('mesa-solicitud', ''); ls.set('mesa-creador', ''); ui.yo = sid; ls.set('mesa-yo', sid); ui.ver = sid; setTimeout(() => aviso(`¡El DM aprobó a ${F(sid).nombre}!`), 50); }
}

function vistaElegir() {
  const pjs = listaPj();
  return `<section class="columna">
    <div><h1 style="font-size:26px;color:var(--oro-claro)">¿Quién eres?</h1><p class="tenue" style="margin:4px 0 0">Elige tu personaje y escribe su PIN. En este dispositivo solo se pide una vez.</p></div>
    <div class="elegir">${pjs.map(([id]) => {
      const f = F(id);
      return `<button type="button" class="carta" style="--c:${f.color}" data-accion="elegir" data-id="${esc(id)}">${avatar(id, 'carta-img')}<div class="carta-txt"><div class="carta-nombre">${esc(f.nombre)}</div><div class="carta-sub">${esc([f.raza, f.clase].filter(Boolean).join(' · '))}</div><span class="candado">${puedeVer(id) ? 'Abierto en este dispositivo' : 'Pide PIN'}</span></div></button>`;
    }).join('')}
      ${htmlMiSolicitud()}
    </div>
  </section>`;
}

function pips(n, max, accion, datos, clase = '') {
  return `<div class="pips">${Array.from({ length: max }, (_, i) => `<button type="button" class="pip ${clase}${i < n ? ' lleno' : ''}" data-accion="${accion}" ${datos} data-i="${i}" aria-label="${i < n ? 'Disponible' : 'Gastado'} ${i + 1} de ${max}"></button>`).join('')}</div>`;
}

function htmlPista(p) {
  const texto = typeof p === 'string' ? p : p.texto;
  const im = typeof p === 'object' && p ? srcDe(p.img) : '';
  return `<div class="pista${im ? ' con-img' : ''}">${im ? `<img src="${im}" alt="" data-accion="ver-imagen" data-src="${esc(im)}">` : ''}<span>${esc(texto)}</span></div>`;
}

/* ---------- Inventario y equipo ----------
   estado/monedas = { pc, pp, pe, po, ppt } (po hereda el viejo estado/oro).
   estado/objetos/<id> = { nombre, clase: arma|armadura|escudo|objeto, cantidad, equipado, magia, orden,
     arma: ref, dado, tipo, dist, sutil, versatil, arrojadiza, props, maestria, competente, extra
     armadura: ref, base, des (total|max2|no), tipoArm, sigilo, fuerza
     objeto: bonoCA, nota }
   Lo equipado calcula los ataques y la CA de la ficha. */
const objetosDe = (id) => porOrden(S(id).objetos).filter(([, o]) => o && o.nombre);
const monedaDe = (id, k) => { const m = S(id).monedas || {}; return +(m[k] ?? (k === 'po' ? S(id).oro : 0) ?? 0) || 0; };
const modAtr = (id, a) => { const v = (F(id).atributos || {})[a]; return v === '' || v == null ? 0 : Math.floor((+v - 10) / 2); };
const compDe = (id) => modDe(F(id).competencia) || 2 + Math.floor(((+F(id).nivel || 1) - 1) / 4);
const conSigno = (n) => (n >= 0 ? '+' : '−') + Math.abs(n);

// Una parte de un modificador: { n, que, txt, regla }. «que» es el nombre, «txt» el porqué y «regla» el concepto de Reglas
const porAtributo = (id, a, motivo) => { const v = (F(id).atributos || {})[a]; return { n: modAtr(id, a), que: NOMBRE_ATRIBUTO[a], regla: 'Puntuación de característica y modificador', txt: `${v === '' || v == null ? `Tu ficha no tiene ${NOMBRE_ATRIBUTO[a]} anotada: cuenta como +0.` : `Tienes ${v} de ${NOMBRE_ATRIBUTO[a]}, y eso da ${conSigno(modAtr(id, a))}.`} ${motivo}` }; };

function ataquesDeArma(id, o) {
  const f = F(id); const fue = modAtr(id, 'FUE'); const des = modAtr(id, 'DES');
  const base = ARMAS.find((a) => a.nombre === (o.ref || o.nombre)) || {};
  // Artes marciales: sin armadura ni escudo, las armas de monje pueden usar Destreza y su dado
  const puesto = objetosDe(id).some(([, x]) => x.equipado && (x.clase === 'armadura' || x.clase === 'escudo'));
  const marcial = esClase(f, /^monj/) && !puesto && !o.dist && (o.natural || base.cat === 'sencilla' || (base.cat === 'marcial' && base.ligera));
  const elige = o.sutil || marcial; const cual = elige ? (des > fue ? 'DES' : 'FUE') : o.dist ? 'DES' : 'FUE';
  const m = cual === 'DES' ? des : fue; const magia = +o.magia || 0;
  const arco = o.dist && tieneRasgo(f.rasgos, 'Dote: Tiro con arco') ? 2 : 0;
  const bono = conSigno(m + (o.competente ? compDe(id) : 0) + magia + arco);
  const dm = m + magia;
  const extra = [o.extra, !o.dist && tieneRasgo(f.rasgos, 'Golpes radiantes') ? '1d8 radiante' : ''].filter(Boolean).join(' + ');
  const expr = (dado) => (/d/i.test(dado) ? `${dado}${dm ? ` ${dm > 0 ? '+' : '−'} ${Math.abs(dm)}` : ''}` : String(Math.max(0, (+dado || 0) + dm)));
  const dano = (dado) => `${expr(marcial ? mayorDado(dado, dadoMonje(f)) : dado)} ${o.tipo || ''}`.trim() + (extra ? ` + ${extra}` : '');
  // Por qué se suma cada cosa (lo muestra el panel al tocar «d20 +5» o «1d8 + 3»)
  const motivo = marcial ? `Por tus Artes marciales, ${o.natural ? 'los ataques sin armas' : 'esta arma'} puede${o.natural ? 'n' : ''} usar Fuerza o Destreza: la app toma la mejor.`
    : o.natural ? 'Los ataques sin armas usan Fuerza.' : o.sutil ? 'Es un arma sutil: puedes usar Fuerza o Destreza, y la app toma la mejor.'
      : o.dist ? 'Las armas a distancia usan Destreza.' : 'Las armas cuerpo a cuerpo usan Fuerza.';
  const deAtr = porAtributo(id, cual, motivo); const deMagia = magia ? [{ n: magia, que: 'Magia', txt: `${o.nombre} es un arma mágica ${conSigno(magia)}: suma al ataque y al daño.` }] : [];
  // Lo que depende de la situación no se suma solo: se recuerda en el panel
  const n = nivelDe(f); const notas = [];
  if (esClase(f, /^barbar/) && cual === 'FUE') notas.push(`Si estás en Furia, suma además ${n >= 16 ? '+4' : n >= 9 ? '+3' : '+2'} al daño.`);
  if (esClase(f, /^picar/) && (o.sutil || o.dist)) notas.push(`Ataque furtivo: una vez por turno, si no tienes desventaja y tienes ventaja o un aliado junto al enemigo, suma ${Math.ceil(n / 2)}d6.`);
  if (o.ligera && !o.natural) notas.push(tieneRasgo(f.rasgos, 'Dote: Combate con dos armas') ? 'Si haces el ataque extra con otra arma ligera, también le sumas el modificador al daño.' : 'Si haces el ataque extra con otra arma ligera, a ese daño no le sumes el modificador de característica (salvo que sea negativo).');
  if (tieneRasgo(f.rasgos, 'Dote: Combate con armas a dos manos') && !o.dist && (o.versatil || /dos manos/i.test(o.props || ''))) notas.push('Si la empuñas con las dos manos, cada 1 o 2 en los dados de daño cuenta como un 3.');
  if (esClase(f, /^clerig/) && n >= 7 && !o.natural) notas.push(`Si elegiste Golpe divino, una vez por turno suma ${n >= 14 ? '2d8' : '1d8'}.`);
  if (esClase(f, /^druid/) && n >= 7 && !o.natural) notas.push(`Si elegiste Golpe primordial, una vez por turno suma ${n >= 15 ? '2d8' : '1d8'}.`);
  const por = {
    golpe: [deAtr, { n: o.competente ? compDe(id) : 0, que: 'Competencia', regla: 'Competencia', txt: o.competente ? (o.natural ? 'Siempre eres competente con tus ataques sin armas.' : 'Sabes usar esta arma.') + ' Este bono crece con tu nivel.' : 'No eres competente con esta arma, así que no sumas tu bono.' }, ...deMagia, ...(arco ? [{ n: 2, que: 'Tiro con arco', txt: 'Tu estilo de combate suma +2 al atacar con armas a distancia.' }] : [])],
    dano: [deAtr, ...deMagia], extra, notas,
  };
  const conMaestria = o.maestria && !o.natural && maestriasDe(f).includes(base.nombre || o.ref || o.nombre); // solo si eligió esa arma
  const l = [{ nombre: o.nombre, bono, dano: dano(o.dado), por, equipo: true, nota: [o.props, conMaestria ? `Maestría: ${o.maestria}` : ''].filter(Boolean).join(' · ') }];
  if (o.versatil) l.push({ nombre: `${o.nombre} (a dos manos)`, bono, dano: dano(o.versatil), por, equipo: true });
  if (o.arrojadiza && !o.dist) l.push({ nombre: `${o.nombre} (lanzada, ${o.arrojadiza} m)`, bono, dano: dano(o.dado), por, equipo: true });
  return l;
}
// Solo una armadura y un escudo a la vez: al equipar uno, se quita el anterior
function desequiparIncompatibles(id, o, excepto) {
  const u = {};
  if (o.clase !== 'armadura' && o.clase !== 'escudo') return u;
  for (const [k, x] of objetosDe(id)) if (k !== excepto && x.equipado && x.clase === o.clase) u[`personajes/${id}/estado/objetos/${k}/equipado`] = false;
  return u;
}
// Ataques de un personaje: los de sus armas equipadas y los que escribió a mano en la ficha
const ataquesMascota = (id) => { const m = mascotaDe(id); return m && pvMasc(m) > 0 ? (m.ataques || []).filter((a) => a && a.nombre).map((a) => ({ nombre: `${m.nombre}: ${a.nombre}`, bono: a.bono, dano: a.dano, mascota: true, nota: 'Mascota' })) : []; };
// Rasgos de especie que cambian los números de la ficha: se reconocen por su nombre (salen de reglas/especies-extra.json)
// (tieneRasgo y las reglas de clase que cambian números: se usan al mostrar, al tirar y al subir de nivel)
const tieneRasgo = (rasgos, nombre) => (rasgos || []).some((r) => r && r.nombre === nombre);
const CAPARAZON = 'Caparazón de tortle'; const CA_CAPARAZON = 17; // CA base fija y sin armadura
const INICIATIVA_LIEBRE = 'Iniciativa de liebre'; // suma la competencia a la iniciativa
// Harengon o dote Alerta: la competencia entra en la iniciativa una sola vez, aunque tenga las dos cosas
const compEnIni = (rasgos) => tieneRasgo(rasgos, INICIATIVA_LIEBRE) || tieneRasgo(rasgos, 'Dote: Alerta');
const esClase = (f, re) => re.test(norm((f || {}).clase || ''));
const nivelDe = (f) => +(f || {}).nivel || 1;
// Maestría con armas (2024): cuántos tipos de arma por clase y nivel (ficha.maestrias = nombres de ARMAS). El bárbaro, solo cuerpo a cuerpo.
const MAESTRIA_CLASE = [[/^barbar/, [[1, 2], [4, 3], [10, 4]]], [/^guerrer/, [[1, 3], [4, 4], [10, 5], [16, 6]]], [/^(paladin|explorador|picar)/, [[1, 2]]]];
function nMaestrias(f, n = nivelDe(f)) { const x = MAESTRIA_CLASE.find(([re]) => esClase(f, re)); let r = 0; if (x) for (const [nv, v] of x[1]) if (n >= nv) r = v; return r; }
const maestriasDe = (f) => ((f || {}).maestrias || []).filter((x) => ARMAS.some((a) => a.nombre === x));
const armasParaMaestria = (f) => ARMAS.filter((a) => competenteCon(f.clase, a) && !(esClase(f, /^barbar/) && a.dist));
const idMaestria = (m) => norm(m).replace(/\s+/g, '-'); // «Mellar» → entrada «mellar» del capítulo Equipo
// Elección de armas para la maestría (creador, subida y DM): casillas con la propiedad de cada arma
function eleccionMaestria(f, n, ya = []) {
  const ops = armasParaMaestria(f).filter((a) => !ya.includes(a.nombre));
  return { k: 'maestria', titulo: 'Maestría con armas', ayuda: `Elige ${n} tipo${n === 1 ? '' : 's'} de arma: con ellas puedes usar su propiedad de maestría. Tras un descanso largo puedes cambiar una (díselo a tu DM).`, n, ops: ops.map((a) => a.nombre), subs: Object.fromEntries(ops.map((a) => [a.nombre, a.maestria])) };
}
// Avisos de armadura (2024): sin competencia, desventaja en pruebas con d20 de FUE y DES y sin conjuros (con escudo, no suma su CA);
// armadura pesada sin la Fuerza que pide, −3 m de velocidad. Solo avisan: la app no cambia ningún número.
const ARMADURAS_CLASE = [[/^(guerrer|paladin)/, ['ligera', 'media', 'pesada', 'escudo']], [/^(barbar|clerig|explorador)/, ['ligera', 'media', 'escudo']], [/^druid/, ['ligera', 'escudo']], [/^(bard|bruj|picar)/, ['ligera']], [/^(monj|hechicer|mag)/, []]];
// Iniciativa que se muestra: si la ficha trae solo la Destreza y tiene Alerta, le suma la competencia
function iniDe(id) {
  const f = F(id); const b = bonoNum(f.iniciativa);
  return b != null && compEnIni(f.rasgos) && b === modAtr(id, 'DES') ? conSigno(b + compDe(id)) : f.iniciativa;
}
// Bardo, Aprendiz de mucho: la mitad de la competencia en lo que no domina
const medioComp = (id) => (esClase(F(id), /^bard/) && nivelDe(F(id)) >= 2 ? Math.floor(compDe(id) / 2) : 0);
// Paladín, Aura de protección: Carisma (mínimo +1) a todas las salvaciones, suyas y de los aliados cercanos
const auraDe = (id) => (esClase(F(id), /^paladin/) && nivelDe(F(id)) >= 6 ? Math.max(1, modAtr(id, 'CAR')) : 0);
// Dado de Artes marciales del monje según su nivel
const dadoMonje = (f) => (nivelDe(f) >= 17 ? '1d12' : nivelDe(f) >= 11 ? '1d10' : nivelDe(f) >= 5 ? '1d8' : '1d6');
const mayorDado = (a, b) => { const x = String(a).match(/^1d(\d+)$/) || (String(a) === '1' ? [0, 1] : null); const y = String(b).match(/^1d(\d+)$/); return x && y && +y[1] > +x[1] ? b : a; };
// Cómo se recupera un recurso: algunos rasgos de clase devuelven un solo uso con el descanso corto y todos con el largo
const UNO_EN_CORTO = { furia: /^barbar/, 'tomar-aliento': /^guerrer/, canalizar: /^(clerig|paladin)/, 'canalizar-divinidad': /^(clerig|paladin)/, 'forma-salvaje': /^druid/ };
function recargaDe(f, r) {
  if (r.recarga !== 'corto' && r.recarga !== 'largo') return r.recarga;
  if (UNO_EN_CORTO[r.id] && esClase(f, UNO_EN_CORTO[r.id])) return 'uno';
  if (/^inspiracion/.test(r.id || '') && esClase(f, /^bard/) && nivelDe(f) >= 5) return 'corto'; // Fuente de inspiración
  return r.recarga;
}
const ARMAS_NATURALES = { 'Cuernos de minotauro': { nombre: 'Cuernos', dado: '1d6', tipo: 'perforante' }, 'Garras de tortle': { nombre: 'Garras', dado: '1d6', tipo: 'cortante' }, 'Garras de gato': { nombre: 'Garras', dado: '1d6', tipo: 'cortante' } };
// Se calculan al momento, así suben solos con la Fuerza, la competencia y el dado del monje.
// Todos pueden dar un ataque sin armas con competencia (1 + FUE); el monje usa su dado y la dote Camorrista 1d4.
// Si tiene cuernos o garras, esos reemplazan al ataque sin armas normal.
// comun = true: solo el ataque sin armas de cualquiera (1 + FUE), que va al final de la lista para no ser el elegido por defecto
function ataquesNaturales(id, comun = false) {
  const f = F(id); const puestos = (f.ataques || []).map((a) => norm((a || {}).nombre || ''));
  const garras = Object.entries(ARMAS_NATURALES).filter(([r]) => tieneRasgo(f.rasgos, r)).map(([, w]) => w);
  const propio = esClase(f, /^monj/) || tieneRasgo(f.rasgos, 'Dote: Camorrista'); // monje o Camorrista: va arriba, con su dado
  const sinArmas = { nombre: 'Ataque sin armas', dado: tieneRasgo(f.rasgos, 'Dote: Camorrista') ? '1d4' : '1', tipo: 'contundente' };
  const l = garras.length ? (comun ? [] : garras) : propio !== comun ? [sinArmas] : [];
  return l.filter((w) => !puestos.includes(norm(w.nombre))).flatMap((w) => ataquesDeArma(id, { ...w, natural: true, competente: true, props: w.nombre === 'Ataque sin armas' ? '' : 'Ataque sin armas' }));
}
const ataquesPj = (id, conConjuros = false) => [...objetosDe(id).filter(([, o]) => o.equipado && o.clase === 'arma').flatMap(([, o]) => ataquesDeArma(id, o)), ...ataquesNaturales(id), ...(F(id).ataques || []).filter((a) => a && a.nombre), ...(conConjuros ? [...conjurosDeCombate(id), ...ataquesMascota(id)] : []), ...ataquesNaturales(id, true)];

// CA: si hay armadura, escudo u objetos de CA equipados se calcula; si no, la que se escribió en la ficha
function caDe(id) {
  const f = F(id);
  const eq = objetosDe(id).map(([, o]) => o).filter((o) => o.equipado);
  const caparazon = tieneRasgo(f.rasgos, CAPARAZON); // no puede llevar armadura: si la tiene puesta, no cuenta
  const arm = caparazon ? null : eq.find((o) => o.clase === 'armadura'); const esc0 = eq.find((o) => o.clase === 'escudo');
  const extras = eq.filter((o) => o.clase === 'objeto' && +o.bonoCA);
  const des = modAtr(id, 'DES'); const partes = []; let v;
  // Sin nada puesto vale la CA de la ficha; si ahí quedó 10 + DES y su clase tiene Defensa sin armadura, vale la de la clase
  if (!arm && !esc0 && !extras.length) return +f.caBase && f.ca !== '' && +f.ca === 10 + des ? { valor: +f.caBase, nota: f.caNota || 'sin armadura' } : { valor: f.ca, nota: f.caNota || '' };
  // La Defensa sin armadura del monje y el Juego de pies deslumbrante del bardo de la Danza no valen con escudo
  const conEscudo = esc0 && !caparazon && (esClase(f, /^monj/) || (esClase(f, /^bard/) && /danza/.test(norm(f.subclase || ''))));
  if (arm) {
    const d = arm.des === 'total' ? des : arm.des === 'max2' ? Math.min(2, des) : 0;
    v = (+arm.base || 10) + d + (+arm.magia || 0);
    partes.push(arm.nombre);
    if (tieneRasgo(f.rasgos, 'Dote: Defensa')) { v += 1; partes.push('Defensa'); }
  } else {
    v = (!conEscudo && +f.caBase) || 10 + des;
    if (caparazon) v = Math.max(CA_CAPARAZON, +f.caBase || 0);
    partes.push(caparazon && v === CA_CAPARAZON ? 'Caparazón' : !conEscudo && +f.caBase ? 'sin armadura' : '10 + DES');
  }
  if (esc0) { v += 2 + (+esc0.magia || 0); partes.push(esc0.nombre); }
  for (const o of extras) { v += +o.bonoCA; partes.push(o.nombre); }
  return { valor: v, nota: partes.join(' + ') };
}

function avisosArmadura(id, solo) {
  const f = F(id); const x = ARMADURAS_CLASE.find(([re]) => esClase(f, re)); const l = [];
  const sabe = new Set(x ? x[1] : ['ligera', 'media', 'pesada', 'escudo']); // clase desconocida: no avisa de competencia
  if ((f.rasgos || []).some((r) => r && /protector/.test(norm(r.nombre)))) sabe.add('pesada'); // Orden divina: Protector
  const fue = +(f.atributos || {}).FUE;
  for (const [k, o] of objetosDe(id)) {
    if (!(solo ? k === solo : o.equipado) || (o.clase !== 'armadura' && o.clase !== 'escudo')) continue;
    const tipo = o.clase === 'escudo' ? 'escudo' : o.tipoArm || (ARMADURAS.find((a) => a.nombre === (o.ref || o.nombre)) || {}).tipo;
    if (tipo && !sabe.has(tipo)) l.push(o.clase === 'escudo' ? `${o.nombre}: según su clase no sabe usar escudos, así que el escudo no le suma CA (la app sí lo suma: decide tú).` : `${o.nombre}: según su clase no sabe usar armadura ${tipo}. Con ella tiene desventaja en pruebas, salvaciones y ataques de Fuerza y Destreza, y no puede lanzar conjuros.`);
    const req = parseInt(String(o.fuerza || '').replace(/\D/g, ''), 10);
    if (o.clase === 'armadura' && req && fue && fue < req) l.push(`${o.nombre} pide Fuerza ${req} y tiene ${fue}: su velocidad baja 3 m.`);
  }
  return l;
}
const htmlAvisosArmadura = (id) => avisosArmadura(id).map((t) => `<p class="ayuda aviso-arm" style="margin:6px 0 0">⚠ ${esc(t)}</p>`).join('');

function resumenObjeto(id, o) {
  if (o.clase === 'arma') { const a = ataquesDeArma(id, o)[0]; return `${a.bono} · ${a.dano}`; }
  if (o.clase === 'armadura') return `CA ${o.base}${o.des === 'total' ? ' + DES' : o.des === 'max2' ? ' + DES (máx. 2)' : ''}${+o.magia ? ` ${conSigno(+o.magia)}` : ''} · ${o.tipoArm || ''}${o.sigilo ? ' · desventaja en Sigilo' : ''}${o.fuerza ? ` · ${o.fuerza}` : ''}`;
  if (o.clase === 'escudo') return `${conSigno(2 + (+o.magia || 0))} CA`;
  return [+o.bonoCA ? `${conSigno(+o.bonoCA)} CA` : '', o.nota || ''].filter(Boolean).join(' · ');
}
const equipable = (o) => o.clase !== 'objeto' || !!+o.bonoCA;

// Campos para describir un objeto (inventario: pre 'inv' con el personaje f; banco de objetos: pre 'ib', f null)
function htmlCamposObjeto(pre, f) {
  const b = ui.borradores; const v = (k, d) => val(`${pre}-${k}`, d);
  const clase = b[pre + '-clase'] || 'arma';
  const armaSel = ARMAS.find((a) => a.nombre === (b[pre + '-arma'] || ARMAS[0].nombre)) || ARMAS[0];
  const compPorDefecto = f ? competenteCon(f.clase, armaSel) : false;
  const grupoArmas = (cat, dist) => `<optgroup label="${cat === 'sencilla' ? 'Sencillas' : 'Marciales'} ${dist ? 'a distancia' : 'cuerpo a cuerpo'}">${ARMAS.filter((a) => a.cat === cat && a.dist === dist).map((a) => `<option value="${esc(a.nombre)}"${a.nombre === armaSel.nombre ? ' selected' : ''}>${esc(a.nombre)} · ${esc(a.dado)} ${esc(a.tipo)}</option>`).join('')}</optgroup>`;
  const campoMagia = `<div><label class="etq" for="${pre}-magia">Bono mágico</label><input class="campo num" id="${pre}-magia" type="number" min="0" max="5" inputmode="numeric" placeholder="0" data-borrador value="${v('magia')}"></div>`;
  const campoNombre = (ph) => `<div><label class="etq" for="${pre}-nombre">Nombre propio (opcional)</label><input class="campo" id="${pre}-nombre" data-borrador placeholder="${esc(ph)}" value="${v('nombre')}"></div>`;
  const campoDesc = `<div style="grid-column:1/-1"><label class="etq" for="${pre}-desc">Descripción (opcional; el jugador la ve)</label><textarea class="campo" id="${pre}-desc" data-borrador style="min-height:56px" placeholder="Ej. Forjada por los enanos de Karath Inu; brilla cerca de no muertos.">${v('desc')}</textarea></div>`;
  return `<div class="seg seg-peq" role="group" aria-label="Qué es" style="margin-top:8px">${[['arma', 'Arma'], ['armadura', 'Armadura'], ['escudo', 'Escudo'], ['objeto', 'Otro objeto']].map(([k, t]) => `<button type="button" aria-pressed="${clase === k}" data-accion="inv-clase" data-p="${pre}" data-c="${k}">${t}</button>`).join('')}</div>
      <div class="form-grid dos" style="margin-top:8px">
      ${clase === 'arma' ? `<div style="grid-column:1/-1"><label class="etq" for="${pre}-arma">Arma del SRD</label><select class="campo" style="width:100%" id="${pre}-arma" data-borrador data-cambio="redibujar">${grupoArmas('sencilla', false)}${grupoArmas('sencilla', true)}${grupoArmas('marcial', false)}${grupoArmas('marcial', true)}</select>
          <p class="ayuda" style="margin:4px 0 0">${esc([armaSel.props, `Maestría: ${armaSel.maestria}`, armaSel.peso, armaSel.precio].filter((x) => x && x !== '—').join(' · '))}</p></div>
        ${campoNombre('Ej. Colmillo de plata')}${campoMagia}
        <div><label class="etq" for="${pre}-extra">Daño extra (opcional)</label><input class="campo" id="${pre}-extra" data-borrador placeholder="Ej. 1d6 fuego" value="${v('extra')}"></div>
        ${f ? `<div style="align-self:end"><label class="check"><input type="checkbox" id="${pre}-comp" data-borrador-check${(b[pre + '-comp'] ?? compPorDefecto) ? ' checked' : ''}> Es competente con ella${f.clase ? ` <span class="tenue">(${compPorDefecto ? 'su clase sí' : 'su clase no'})</span>` : ''}</label></div>` : '<p class="ayuda" style="align-self:end;margin:0">La competencia se pone sola al darla, según la clase del personaje.</p>'}`
      : clase === 'armadura' ? `<div style="grid-column:1/-1"><label class="etq" for="${pre}-armadura">Armadura del SRD</label><select class="campo" style="width:100%" id="${pre}-armadura" data-borrador>${['ligera', 'media', 'pesada'].map((t) => `<optgroup label="Armaduras ${t}s">${ARMADURAS.filter((a) => a.tipo === t).map((a) => `<option value="${esc(a.nombre)}"${b[pre + '-armadura'] === a.nombre ? ' selected' : ''}>${esc(a.nombre)} · CA ${a.base}${a.des === 'total' ? ' + DES' : a.des === 'max2' ? ' + DES (máx. 2)' : ''}</option>`).join('')}</optgroup>`).join('')}</select></div>
        ${campoNombre('Ej. Coraza élfica')}${campoMagia}`
      : clase === 'escudo' ? `${campoNombre('Ej. Escudo de la orden')}${campoMagia}`
      : `<div><label class="etq" for="${pre}-onombre">Nombre</label><input class="campo" id="${pre}-onombre" data-borrador placeholder="Ej. Cuerda de cáñamo (15 m)" value="${v('onombre')}"></div>
        <div><label class="etq" for="${pre}-ocant">Cantidad</label><input class="campo num" id="${pre}-ocant" type="number" min="1" inputmode="numeric" data-borrador value="${v('ocant', '1')}"></div>
        <div><label class="etq" for="${pre}-oca">Bono a la CA (si da)</label><input class="campo num" id="${pre}-oca" type="number" min="0" max="5" inputmode="numeric" placeholder="0" data-borrador value="${v('oca')}"></div>
        <div><label class="etq" for="${pre}-onota">Nota corta</label><input class="campo" id="${pre}-onota" data-borrador placeholder="Ej. 3 usos" value="${v('onota')}"></div>`}
      ${campoDesc}
      </div>`;
}
const CAMPOS_FORM_OBJ = ['clase', 'arma', 'armadura', 'nombre', 'magia', 'extra', 'comp', 'onombre', 'ocant', 'oca', 'onota', 'desc', 'equipar'];
// Arma el objeto con lo escrito en el formulario. claseNombre: clase del personaje (para la competencia) o null en el banco
function objetoDesdeForm(pre, claseNombre) {
  const b = ui.borradores; const clase = b[pre + '-clase'] || 'arma'; const g = (k) => String(b[`${pre}-${k}`] ?? '').trim();
  const magia = Math.max(0, Math.min(5, parseInt(g('magia'), 10) || 0));
  const desc = g('desc'); let o;
  if (clase === 'arma') {
    const a = ARMAS.find((x) => x.nombre === (g('arma') || ARMAS[0].nombre)) || ARMAS[0];
    const base = g('nombre') || a.nombre;
    o = { nombre: magia ? `${base} ${conSigno(magia)}` : base, propio: g('nombre'), clase, cantidad: 1, magia, ref: a.nombre, dado: a.dado, tipo: a.tipo, dist: a.dist, sutil: a.sutil, ligera: a.ligera, versatil: a.versatil, arrojadiza: a.arrojadiza, props: a.props, maestria: a.maestria, extra: g('extra') };
    if (claseNombre !== null) o.competente = !!(b[pre + '-comp'] ?? competenteCon(claseNombre, a));
  } else if (clase === 'armadura') {
    const a = ARMADURAS.find((x) => x.nombre === g('armadura')) || ARMADURAS.find((x) => x.tipo !== 'escudo');
    const base = g('nombre') || a.nombre;
    o = { nombre: magia ? `${base} ${conSigno(magia)}` : base, propio: g('nombre'), clase, cantidad: 1, magia, ref: a.nombre, base: a.base, des: a.des, tipoArm: a.tipo, sigilo: !!a.sigilo, fuerza: a.fuerza || '' };
  } else if (clase === 'escudo') {
    const base = g('nombre') || 'Escudo';
    o = { nombre: magia ? `${base} ${conSigno(magia)}` : base, propio: g('nombre'), clase, cantidad: 1, magia, ref: 'Escudo' };
  } else {
    const nombre = g('onombre'); if (!nombre) { aviso('Escribe el nombre del objeto'); const el = $(`#${pre}-onombre`); if (el) el.focus(); return null; }
    o = { nombre, clase, cantidad: Math.max(1, parseInt(g('ocant'), 10) || 1), magia: 0, bonoCA: Math.max(0, parseInt(g('oca'), 10) || 0), nota: g('onota') };
  }
  if (desc) o.desc = desc;
  return o;
}
// Al revés: llena el formulario con un objeto guardado (para editar en el banco)
function cargarFormObjeto(pre, o) {
  const b = ui.borradores; for (const k of CAMPOS_FORM_OBJ) delete b[`${pre}-${k}`];
  b[pre + '-clase'] = o.clase || 'objeto'; b[pre + '-desc'] = o.desc || '';
  if (o.clase === 'objeto') Object.assign(b, { [pre + '-onombre']: o.nombre, [pre + '-ocant']: String(o.cantidad || 1), [pre + '-oca']: +o.bonoCA ? String(o.bonoCA) : '', [pre + '-onota']: o.nota || '' });
  else {
    b[pre + '-nombre'] = o.propio ?? (o.nombre !== o.ref ? String(o.nombre || '').replace(/\s[+−-]\d+$/, '') : '');
    b[pre + '-magia'] = +o.magia ? String(o.magia) : '';
    if (o.clase === 'arma') { b[pre + '-arma'] = o.ref; b[pre + '-extra'] = o.extra || ''; }
    if (o.clase === 'armadura') b[pre + '-armadura'] = o.ref;
  }
}
// Resumen de un objeto del banco (sin personaje: el bono de ataque depende de quien lo use)
function resumenBanco(o) {
  if (o.clase === 'arma') return [`${o.dado} ${o.tipo || ''}`.trim() + (+o.magia ? ` · ${conSigno(+o.magia)} al ataque y al daño` : '') + (o.extra ? ` + ${o.extra}` : ''), o.props, o.nota].filter(Boolean).join(' · ');
  if (o.clase === 'objeto') return resumenObjeto(null, o);
  return [resumenObjeto(null, o), o.nota].filter(Boolean).join(' · ');
}
// Da un objeto del banco a un personaje (a la mochila, o equipado)
function darObjeto(pjId, k, cant, equipar) {
  const t = objBancoDe(k); if (!t || !F(pjId).nombre) return false;
  const o = { ...t, cantidad: Math.max(1, cant || +t.cantidad || 1), equipado: !!equipar && equipable(t), orden: Date.now(), banco: k };
  delete o.grupo;
  if (o.clase === 'arma') { const a = ARMAS.find((x) => x.nombre === o.ref); o.competente = a ? competenteCon(F(pjId).clase, a) : false; }
  const u = { [`personajes/${pjId}/estado/objetos/${nuevoId('o')}`]: o };
  if (o.equipado) Object.assign(u, desequiparIncompatibles(pjId, o));
  sync.escribir(u);
  aviso(`${o.nombre}${o.cantidad > 1 ? ` ×${o.cantidad}` : ''} → ${F(pjId).nombre}${o.equipado ? ' (equipado)' : ''}`);
  return true;
}

function htmlInventario(id) {
  const f = F(id); const b = ui.borradores;
  const dm = esDM(); // solo el DM agrega, quita, equipa o cambia monedas; el jugador lo consulta
  const objs = objetosDe(id); const legado = Object.entries(S(id).inventario || {});
  const equipados = objs.filter(([, o]) => o.equipado); const mochila = objs.filter(([, o]) => !o.equipado);
  const modo = b['inv-modo'] === 'banco' && listaObjBanco().length ? 'banco' : 'nuevo';
  const clase = b['inv-clase'] || 'arma';
  const fila = ([k, o]) => `<li class="obj"><div style="min-width:0;flex:1"><div><b>${esc(o.nombre)}</b>${+o.cantidad > 1 ? ` <span class="tenue num">×${o.cantidad}</span>` : ''}</div>${resumenObjeto(id, o) ? `<div class="recurso-det">${esc(resumenObjeto(id, o))}</div>` : ''}${o.desc ? `<div class="obj-desc">${textoMas(o.desc, 160, `od:${id}:${k}`)}</div>` : ''}</div>
    ${!dm ? '' : `<span class="fila" style="flex:none;gap:6px">${o.clase === 'arma' ? `<button type="button" class="btn btn-peq" data-accion="obj-comp" data-id="${esc(id)}" data-k="${esc(k)}" aria-pressed="${!!o.competente}" title="Si sabe usar esta arma, suma su bono de competencia">${o.competente ? 'Competente' : 'Sin competencia'}</button>` : ''}${equipable(o) ? `<button type="button" class="btn btn-peq${o.equipado ? '' : ' btn-oro'}" data-accion="obj-equipar" data-id="${esc(id)}" data-k="${esc(k)}">${o.equipado ? 'Quitar' : 'Equipar'}</button>` : ''}
      ${o.equipado ? '' : `<button type="button" class="btn btn-red btn-peq" data-accion="obj-cant" data-id="${esc(id)}" data-k="${esc(k)}" data-d="-1" aria-label="Uno menos">−</button><button type="button" class="btn btn-red btn-peq" data-accion="obj-cant" data-id="${esc(id)}" data-k="${esc(k)}" data-d="1" aria-label="Uno más">+</button>`}
      ${botonConfirmar(`borrar-obj-${k}`, 'Borrar', 'obj-borrar', `data-id="${esc(id)}" data-k="${esc(k)}"`, 'btn btn-peq btn-peligro')}</span>`}</li>`;
  const equiparYa = `<label class="check"><input type="checkbox" id="inv-equipar" data-borrador-check${(b['inv-equipar'] ?? true) ? ' checked' : ''}> Equiparlo ya</label>`;
  return `<section class="panel">
    <h2 class="panel-titulo">Inventario</h2>
    ${dm ? '' : '<p class="tenue" style="margin:0 0 10px;font-size:14px">Solo el DM agrega o quita cosas del inventario.</p>'}
    <div class="monedas">${MONEDAS.map(([k, n]) => dm ? `<div class="moneda m-${k}"><label for="mon-${k}">${n}</label><input class="campo num" id="mon-${k}" type="number" min="0" inputmode="numeric" value="${monedaDe(id, k)}" data-cambio="moneda" data-id="${esc(id)}" data-k="${k}"></div>` : `<div class="moneda m-${k}"><span class="moneda-etq">${n}</span><b class="campo num moneda-val">${monedaDe(id, k)}</b></div>`).join('')}</div>
    <p class="sub" style="margin-top:14px">Equipado</p>
    ${equipados.length ? `<ul class="lista objetos">${equipados.map(fila).join('')}</ul>${htmlAvisosArmadura(id)}` : `<p class="tenue" style="margin:0;font-size:15px">Nada equipado.${dm ? ' Las armas equipadas salen en Ataques y la armadura y el escudo cambian la CA.' : ''}</p>`}
    <p class="sub" style="margin-top:14px">Mochila</p>
    ${mochila.length || legado.length ? `<ul class="lista objetos">${mochila.map(fila).join('')}${legado.map(([k, t]) => `<li class="obj"><span style="flex:1">${esc(t)}</span>${dm ? `<button type="button" class="btn btn-peq btn-peligro" data-accion="inv-quitar" data-id="${esc(id)}" data-k="${esc(k)}" aria-label="Quitar ${esc(t)}">Borrar</button>` : ''}</li>`).join('')}</ul>` : '<p class="tenue" style="margin:0;font-size:15px">Vacía.</p>'}
    ${!dm ? '' : `<details class="pl-perfil inv-anadir" data-abrir="inv:${esc(id)}"${ui.abiertos.has('inv:' + id) ? ' open' : ''}><summary>Añadir al inventario</summary>
      ${listaObjBanco().length ? `<div class="seg seg-peq" role="group" aria-label="De dónde" style="margin-top:8px"><button type="button" aria-pressed="${modo === 'banco'}" data-accion="inv-modo" data-m="banco">Del banco de objetos</button><button type="button" aria-pressed="${modo === 'nuevo'}" data-accion="inv-modo" data-m="nuevo">Uno nuevo</button></div>` : ''}
      ${modo === 'banco' ? `<div class="fila" style="margin-top:8px;flex-wrap:nowrap;gap:8px"><label class="sr" for="inv-banco">Objeto del banco</label><select class="campo" id="inv-banco" data-borrador style="flex:1;min-width:0">${opcionesObjBanco(b['inv-banco'] || '')}</select>
          <label class="sr" for="inv-bcant">Cuántos</label><input class="campo num campo-cant" id="inv-bcant" type="number" min="1" inputmode="numeric" placeholder="1" data-borrador value="${val('inv-bcant')}"></div>
        <div class="fila" style="margin-top:8px">${equiparYa}<button type="button" class="btn btn-peq btn-oro" data-accion="inv-dar" data-id="${esc(id)}">Dar</button></div>`
      : `${htmlCamposObjeto('inv', f)}
      <div class="fila" style="margin-top:8px">${clase !== 'objeto' ? equiparYa : ''}<button type="button" class="btn btn-peq btn-oro" data-accion="inv-anadir" data-id="${esc(id)}">Añadir</button>
        <label class="check"><input type="checkbox" id="inv-albanco" data-borrador-check data-cambio="redibujar"${b['inv-albanco'] ? ' checked' : ''}> Guardarlo también en el banco</label>
        ${b['inv-albanco'] ? `<select class="campo campo-peq" id="inv-albanco-donde" data-borrador aria-label="Qué banco" style="margin:0"><option value="campana"${b['inv-albanco-donde'] !== 'global' ? ' selected' : ''}>de esta campaña</option><option value="global"${b['inv-albanco-donde'] === 'global' ? ' selected' : ''}>🌐 genérico</option></select>` : ''}</div>`}
    </details>`}
    ${dm && (f.equipo || []).length ? `<div class="equipo-base"><p class="sub" style="margin-top:14px">Equipo base de la ficha</p><p style="margin:0;color:var(--tenue);font-size:15px">${f.equipo.map(esc).join(' · ')}</p>
      <div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq" data-accion="inv-migrar" data-id="${esc(id)}">Pasar al inventario</button><span class="tenue" style="font-size:14px">Reconoce armas y armaduras del SRD.</span></div></div>` : ''}
  </section>`;
}
const opcionesObjBanco = (sel) => {
  const grupos = new Map();
  for (const [k, o] of listaObjBanco()) { const g = (o.grupo || '').trim(); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push([k, o]); }
  const opt = ([k, o]) => `<option value="${esc(k)}"${sel === k ? ' selected' : ''}>${esGlobal(k) ? '🌐 ' : ''}${esc(o.nombre)}${+o.cantidad > 1 ? ` ×${o.cantidad}` : ''}${resumenBanco(o) ? ` · ${esc(resumenBanco(o))}` : ''}</option>`;
  return [...grupos.entries()].sort(([a], [b]) => (!a) - (!b) || a.localeCompare(b, 'es')).map(([g, l]) => (grupos.size > 1 || g ? `<optgroup label="${esc(g || 'Sin grupo')}">${l.map(opt).join('')}</optgroup>` : l.map(opt).join(''))).join('');
};

// Ataque adicional: cuántos ataques da la acción Atacar (guerrero 2/3/4 en 5/11/20; bárbaro, monje, paladín y explorador 2 en 5;
// o un rasgo «Ataque adicional», como el del Colegio del valor en el nivel 6)
function ataquesPorAccion(f) {
  const n = nivelDe(f);
  if (esClase(f, /^guerrer/)) return n >= 20 ? 4 : n >= 11 ? 3 : n >= 5 ? 2 : 1;
  if (esClase(f, /^(barbar|monj|paladin|explorador)/) && n >= 5) return 2;
  return (f.rasgos || []).some((r) => r && /^ataque adicional/.test(norm(r.nombre))) ? 2 : 1;
}

// Lista de ataques con botones (ficha y panel Atacar)
function htmlListaAtaques(id, enPanel) {
  const lista = ataquesPj(id, enPanel); const b = ui.borradores;
  const sel = b['ja-atq'] ?? (lista.length ? '0' : 'otro');
  const veces = ataquesPorAccion(F(id)); const nm = nMaestrias(F(id)); const ms = maestriasDe(F(id));
  const maes = !enPanel && nm ? `<p class="ayuda" style="margin:8px 0 0">Maestría con armas (${ms.length} de ${nm}): ${ms.length ? ms.map((a) => `${esc(a)} — ${enlaceMaestria((ARMAS.find((x) => x.nombre === a) || {}).maestria)}`).join(' · ') : `aún sin elegir${esDM() ? ': elígelas en DM → Personajes → Maestría.' : '; las elige tu DM.'}`}</p>` : '';
  return `${veces > 1 ? `<p class="ayuda atq-veces" style="margin:0 0 8px">La acción Atacar te da <b>${veces} ataques</b> (Ataque adicional). Cada uno puede ser con un arma distinta o sin armas.</p>` : ''}<div class="atq-lista">${lista.map((a, i) => {
    const bono = bonoNum(a.bono); const conDado = !!tirarExpr(a.dano);
    return `<div class="atq${enPanel && sel === String(i) ? ' elegido' : ''}">
      <span style="min-width:0;flex:1">${enPanel ? `<button type="button" class="atq-nombre atq-elegir" data-accion="ja-elegir" data-i="${i}" aria-pressed="${sel === String(i)}">${esc(a.nombre)}</button>` : `<span class="atq-nombre">${esc(a.nombre)}</span>`}
        <small class="atq-det">${a.conjuro ? '✦ ' : ''}${esc([a.bono, a.salva ? `CD ${a.salva.cd} ${a.salva.attr}${a.salva.mitad ? ' (mitad si supera)' : ''}` : '', a.dano].filter(Boolean).join(' · '))}${a.nota ? ` · ${esc(a.nota)}` : ''}</small>
        ${enPanel && sel === String(i) && a.conjuro && a.nivel ? (() => { const libres = Array.from({ length: 10 - a.nivel }, (_, k) => a.nivel + k).filter((k) => +((F(id).espacios || {})['n' + k] || 0) > 0); return libres.length ? `<span class="fila" style="gap:6px;margin-top:4px"><label class="etq" for="jlz-${esc(a.conjuro)}" style="margin:0">Espacio</label><select class="campo campo-peq" id="jlz-${esc(a.conjuro)}" data-cambio="nivel-conj" data-c="${esc(a.conjuro)}" style="margin:0">${libres.map((k) => `<option value="${k}"${k === a.nivelEsp ? ' selected' : ''}>Nivel ${k} (${espDe(id, k)} libre${espDe(id, k) === 1 ? '' : 's'})</option>`).join('')}</select></span>` : '<span class="chip malo" style="margin-top:4px">Sin espacios</span>'; })() : ''}</span>
      <span class="fila" style="gap:6px;flex:none">${bono != null ? `<button type="button" class="btn btn-peq" data-accion="ja-tirar-golpe" data-i="${i}" data-id="${esc(id)}">Atacar ${conSigno(bono)}</button>` : ''}${conDado ? `<button type="button" class="btn btn-peq" data-accion="ja-tirar-dano" data-i="${i}" data-id="${esc(id)}" title="${esc(a.dano)}">Daño</button><button type="button" class="btn btn-peq" data-accion="ja-tirar-dano" data-i="${i}" data-id="${esc(id)}" data-crit="1" title="Crítico: dobla los dados">Crít.</button>` : ''}</span>
    </div>`;
  }).join('')}${enPanel ? `<div class="atq${sel === 'otro' ? ' elegido' : ''}"><button type="button" class="atq-nombre atq-elegir" data-accion="ja-elegir" data-i="otro" aria-pressed="${sel === 'otro'}">Otro (conjuro, improvisado…)</button></div>` : ''}</div>${maes}`;
}

/* ---------- Libro de conjuros ----------
   estado/libro/<id> = copia del conjuro (SRD o propio): { nombre, nivel, escuela, ritual, tiempo, alcance, componentes, duracion, conc,
   texto, mejora, tirada (ataque|salvacion|''), salva (FUE…CAR), dano, tipo, cura, sumaMod, masNivel, mitad, propio, orden }.
   Solo el DM da, ajusta o quita conjuros; el jugador los lanza. El catálogo del SRD (reglas/conjuros.json) se carga al abrir «Dar un conjuro». */
// Conjuros del SRD que entraron a los libros con un dato mal leído (sin daño, sin «mitad si supera»…): se corrigen al leerlos,
// solo donde sigue el dato viejo, para no pisar lo que el DM haya cambiado. { nombre: { campo: [viejo, nuevo] } }
const ARREGLOS_CONJ = {'Arma espiritual': {'dano': ['', '1d8'], 'tipo': ['', 'fuerza'], 'sumaMod': [false, true]}, 'Bola de fuego de explosión retardada': {'dano': ['', '12d6'], 'tipo': ['', 'fuego']}, 'Conjurar celestial': {'masNivel': ['', '1d12']}, 'Conjurar feérico': {'dano': ['', '3d12'], 'tipo': ['', 'psíquico'], 'sumaMod': [false, true]}, 'Cono de frío': {'mitad': [false, true]}, 'Controlar agua': {'mitad': [false, true]}, 'Dañar': {'mitad': [false, true]}, 'Esfera de llamas': {'mitad': [false, true]}, 'Espada arcana': {'dano': ['', '4d12'], 'tipo': ['', 'fuerza'], 'sumaMod': [false, true]}, 'Espíritus guardianes': {'mitad': [false, true]}, 'Explosión solar': {'dano': ['', '12d6'], 'tipo': ['', 'radiante'], 'mitad': [false, true]}, 'Golpe flamígero': {'dano': ['5d6', '10d6'], 'tipo': ['fuego', 'fuego y radiante'], 'masNivel': ['', '2d6'], 'mitad': [false, true]}, 'Guardián de la fe': {'dano': ['', '20'], 'tipo': ['', 'radiante'], 'mitad': [false, true]}, 'Hoja de fuego': {'dano': ['', '3d6'], 'tipo': ['', 'fuego'], 'sumaMod': [false, true]}, 'Mano arcana': {'masNivel': ['2d6', '2d8']}, 'Muro de espinas': {'masNivel': ['', '1d8']}, 'Muro de fuego': {'mitad': [false, true]}, 'Muro de hielo': {'masNivel': ['1d6', '2d6'], 'mitad': [false, true]}, 'Muro de viento': {'mitad': [false, true]}, 'Muro prismático': {'mitad': [false, true]}, 'Rayo solar': {'mitad': [false, true]}, 'Regenerar': {'cura': ['4d8', '4d8 + 15']}, 'Rociada prismática': {'mitad': [false, true]}, 'Tsunami': {'mitad': [false, true]}};
function arreglarConj(c) {
  const a = c && !c.propio && ARREGLOS_CONJ[c.nombre]; if (!a) return c;
  const x = { ...c }; for (const [k, [viejo, nuevo]] of Object.entries(a)) if ((x[k] ?? (typeof viejo === 'boolean' ? false : '')) === viejo) x[k] = nuevo;
  return x;
}
const conjDe = (id, cid) => arreglarConj((S(id).libro || {})[cid]);
const libroDe = (id) => Object.entries(S(id).libro || {}).filter(([, c]) => c && c.nombre).map(([k, c]) => [k, arreglarConj(c)]).sort((a, b) => (a[1].nivel - b[1].nivel) || a[1].nombre.localeCompare(b[1].nombre, 'es'));
const cdMagia = (id) => { const cd = modDe(F(id).cd); if (cd) return cd; const a = bonoNum(F(id).ataqueConjuro); return a != null ? a + 8 : null; };
const ataqueMagia = (id) => { const a = bonoNum(F(id).ataqueConjuro); if (a != null) return a; const cd = modDe(F(id).cd); return cd ? cd - 8 : null; };
const modMagia = (id) => { const cd = cdMagia(id); return cd ? cd - 8 - compDe(id) : 0; };
const NOMBRE_SALVA = { FUE: 'Fuerza', DES: 'Destreza', CON: 'Constitución', INT: 'Inteligencia', SAB: 'Sabiduría', CAR: 'Carisma' };
// Nivel de espacio elegido para un conjuro: el que se marcó, o el más bajo con espacios libres
function nivelConj(id, cid, c) {
  if (!c || !c.nivel) return 0;
  const elegido = +ui.borradores['lz-' + cid];
  if (elegido >= c.nivel) return elegido;
  for (let n = c.nivel; n <= 9; n++) if (espDe(id, n) > 0) return n;
  return c.nivel;
}
// Expresión de daño o curación del conjuro al nivel indicado (trucos según el nivel del personaje)
function exprConj(id, c, nivelEsp) {
  let base = String(c.dano || c.cura || '').trim(); if (!base) return '';
  const m = base.match(/^(\d+)d(\d+)/);
  if (m && c.nivel === 0 && /aumenta/i.test(c.mejora || '')) { const lv = +F(id).nivel || 1; const t = lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 5 ? 2 : 1; base = base.replace(/^(\d+)d(\d+)/, `${+m[1] * t}d${m[2]}`); }
  const extra = c.nivel > 0 ? Math.max(0, (nivelEsp || c.nivel) - c.nivel) : 0;
  const mm = String(c.masNivel || '').match(/^(\d+)d(\d+)$/);
  if (extra && mm) {
    const m2 = base.match(/^(\d+)d(\d+)/);
    if (m2 && m2[2] === mm[2]) base = base.replace(/^(\d+)d(\d+)/, `${+m2[1] + extra * +mm[1]}d${m2[2]}`);
    else base += ` + ${extra * +mm[1]}d${mm[2]}`;
  }
  if (c.sumaMod) { const mg = modMagia(id); if (mg) base += ` ${mg > 0 ? '+' : '−'} ${Math.abs(mg)}`; }
  return c.dano ? `${base} ${c.tipo || ''}`.trim() : base;
}
// Conjuros que lanzan varios proyectiles: cada uno lleva su propia tirada o su propio daño
const PROYECTILES = { 'Descarga sobrenatural': (n, lv) => [lv >= 17 ? 4 : lv >= 11 ? 3 : lv >= 5 ? 2 : 1, 'rayos, un ataque y un daño por cada uno'], 'Rayo abrasador': (n) => [n + 1, 'rayos, un ataque y un daño por cada uno'], 'Proyectil mágico': (n) => [n + 2, 'dardos, este daño por cada uno'] };
const notaProyectiles = (id, c, n) => { const p = PROYECTILES[c.nombre] && PROYECTILES[c.nombre](n, nivelDe(F(id))); return p && p[0] > 1 ? `${p[0]} ${p[1]}` : ''; };
// Conjuros que sirven en el panel Atacar (con tirada de ataque, salvación o daño; las curaciones van aparte)
const conjurosDeCombate = (id) => libroDe(id).filter(([, c]) => !c.cura && (c.tirada || c.dano)).map(([cid, c]) => {
  const n = nivelConj(id, cid, c); const atq = ataqueMagia(id);
  return { nombre: c.nombre, bono: c.tirada === 'ataque' && atq != null ? conSigno(atq) : '', dano: exprConj(id, c, n), conjuro: cid, nivel: c.nivel, nivelEsp: n, salva: c.tirada === 'salvacion' ? { attr: c.salva || 'DES', cd: cdMagia(id) ?? '', mitad: !!c.mitad } : null, nota: [c.nivel ? `Nivel ${n}${c.conc ? ' · concentración' : ''}` : 'Truco', notaProyectiles(id, c, n)].filter(Boolean).join(' · ') };
});

let catalogoConj = null; let cargandoConj = null;
function cargarCatalogoConj() {
  if (catalogoConj) return Promise.resolve();
  if (cargandoConj) return cargandoConj;
  cargandoConj = fetch('reglas/conjuros.json?v=20270101b').then((r) => r.json()).then((d) => { catalogoConj = d.conjuros || []; }).catch(() => { aviso('No se pudo cargar el catálogo de conjuros'); }).finally(() => { cargandoConj = null; render(); });
  return cargandoConj;
}
const RAICES_CLASE = { bardo: 'bard', brujo: 'bruj', 'clérigo': 'cleri', druida: 'druid', explorador: 'explor', hechicero: 'hechicer', mago: 'mag', 'paladín': 'paladin' };
const deSuClase = (f, c) => { const cl = norm(f.clase); return !!cl && (c.clases || []).some((k) => cl.includes(RAICES_CLASE[k] || norm(k))); };

function htmlConjuro(id, cid, c, dm) {
  const n = nivelConj(id, cid, c);
  const libres = c.nivel ? Array.from({ length: 10 - c.nivel }, (_, i) => c.nivel + i).filter((k) => +((F(id).espacios || {})['n' + k] || 0) > 0) : [];
  const atq = ataqueMagia(id); const cd = cdMagia(id); const expr = exprConj(id, c, n);
  return `<div class="conj">
    <div class="conj-cab"><b>${enlaceRegla('conj', c.nombre, 'pj:' + id)}</b>${c.conc ? ' <span class="chip conc" title="Concentración">◈</span>' : ''}${c.ritual ? ' <span class="chip">Ritual</span>' : ''}${c.propio ? ' <span class="chip">Propio</span>' : ''}
      <small>${esc([c.tiempo, c.alcance, c.duracion].filter(Boolean).join(' · '))}</small></div>
    <div class="fila conj-acc">
      ${c.nivel ? (libres.length ? `<label class="sr" for="lz-${esc(cid)}">Espacio para ${esc(c.nombre)}</label><select class="campo campo-peq" id="lz-${esc(cid)}" data-borrador data-cambio="redibujar" style="margin:0">${libres.map((k) => `<option value="${k}"${k === n ? ' selected' : ''}>Nivel ${k} (${espDe(id, k)} libre${espDe(id, k) === 1 ? '' : 's'})</option>`).join('')}</select>` : '<span class="chip malo">Sin espacios de su nivel</span>') : ''}
      <button type="button" class="btn btn-peq btn-oro" data-accion="cj-lanzar" data-id="${esc(id)}" data-c="${esc(cid)}">Lanzar</button>
      ${c.tirada === 'ataque' && atq != null ? `<button type="button" class="btn btn-peq" data-accion="cj-atacar" data-id="${esc(id)}" data-c="${esc(cid)}">Atacar ${conSigno(atq)}</button>` : ''}
      ${c.tirada === 'salvacion' ? `<span class="chip" title="Salvación de ${esc(NOMBRE_SALVA[c.salva] || '')}">CD ${esc(cd ?? '?')} ${esc(c.salva || '')}</span>` : ''}
      ${c.dano && expr ? `<button type="button" class="btn btn-peq" data-accion="cj-tirar" data-id="${esc(id)}" data-c="${esc(cid)}" title="${esc(expr)}">Daño ${esc(expr.replace(/\s+\D+$/, ''))}</button>` : ''}
      ${c.cura && expr ? `<button type="button" class="btn btn-peq btn-bien" data-accion="cj-tirar" data-id="${esc(id)}" data-c="${esc(cid)}" title="${esc(expr)}">Curación ${esc(expr)}</button>` : ''}
    </div>
    <details class="pl-perfil" data-abrir="cj:${esc(cid)}"${ui.abiertos.has('cj:' + cid) ? ' open' : ''}><summary>Descripción</summary>
      <p class="tenue" style="margin:6px 0 4px;font-size:14px">${esc([c.nivel ? `${c.escuela} de nivel ${c.nivel}` : `Truco de ${String(c.escuela || '').toLowerCase()}`, c.componentes].filter(Boolean).join(' · '))}</p>
      <p class="pre conj-texto">${esc(c.texto || '')}</p>${c.mejora ? `<p class="conj-texto"><i>${esc(c.mejora)}</i></p>` : ''}
      ${dm ? `<div class="lista-campo secreto" style="margin-top:8px"><span class="etq">Ajustar (solo el DM)</span><p class="ayuda">La app lo sacó del texto; corrígelo si hace falta.</p>
        <div class="form-grid dos">
          <div><label class="etq" for="cja-tir-${esc(cid)}">Tirada</label><select class="campo" id="cja-tir-${esc(cid)}">${[['', 'Ninguna'], ['ataque', 'Ataque de conjuro'], ['salvacion', 'Salvación del objetivo']].map(([k, t]) => `<option value="${k}"${(c.tirada || '') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
          <div><label class="etq" for="cja-sal-${esc(cid)}">Salvación de</label><select class="campo" id="cja-sal-${esc(cid)}">${ATRIBUTOS.map((a) => `<option value="${a}"${(c.salva || 'DES') === a ? ' selected' : ''}>${NOMBRE_SALVA[a]}</option>`).join('')}</select></div>
          <div><label class="etq" for="cja-dano-${esc(cid)}">${c.cura ? 'Curación' : 'Daño'} (dados)</label><input class="campo" id="cja-dano-${esc(cid)}" value="${esc(c.dano || c.cura || '')}" placeholder="Ej. 8d6"></div>
          <div><label class="etq" for="cja-tipo-${esc(cid)}">Tipo de daño</label><input class="campo" id="cja-tipo-${esc(cid)}" value="${esc(c.tipo || '')}" placeholder="Ej. fuego"></div>
          <div><label class="etq" for="cja-mas-${esc(cid)}">Aumenta por nivel extra</label><input class="campo" id="cja-mas-${esc(cid)}" value="${esc(c.masNivel || '')}" placeholder="Ej. 1d6"></div>
          <div style="align-self:end"><label class="check"><input type="checkbox" id="cja-mitad-${esc(cid)}"${c.mitad ? ' checked' : ''}> Mitad si supera la salvación</label><label class="check"><input type="checkbox" id="cja-mod-${esc(cid)}"${c.sumaMod ? ' checked' : ''}> Suma su modificador mágico</label></div>
        </div>
        <div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq btn-oro" data-accion="cj-ajustar" data-id="${esc(id)}" data-c="${esc(cid)}">Guardar ajustes</button>${botonConfirmar(`quitar-cj-${cid}`, 'Quitar del libro', 'cj-quitar', `data-id="${esc(id)}" data-c="${esc(cid)}"`, 'btn btn-peq btn-peligro')}</div>
      </div>` : ''}
    </details>
  </div>`;
}

function htmlDarConjuro(id) {
  const f = F(id); const b = ui.borradores;
  if (!catalogoConj) cargarCatalogoConj();
  const tiene = new Set(libroDe(id).map(([, c]) => norm(c.nombre)));
  const q = norm(b['cj-q']); const niv = b['cj-niv'] ?? ''; const suClase = b['cj-suclase'] ?? !!f.clase;
  const lista = (catalogoConj || []).filter((c) => (!q || norm(c.nombre).includes(q)) && (niv === '' || c.nivel === +niv) && (!suClase || deSuClase(f, c)));
  const legado = [...(f.trucos || []), ...(f.conjuros || [])].filter((x) => x && x.nombre);
  return `<details class="pl-perfil dar-conj" data-abrir="dar:${esc(id)}"${ui.abiertos.has('dar:' + id) ? ' open' : ''}><summary>Dar un conjuro</summary>
    ${!catalogoConj ? '<p class="tenue" style="margin:8px 0 0">Cargando el catálogo del SRD…</p>' : `
    <div class="form-grid dos" style="margin-top:8px">
      <div><label class="sr" for="cj-q">Buscar conjuro</label><input class="campo" style="width:100%" id="cj-q" type="search" placeholder="Buscar por nombre" data-borrador data-filtro value="${val('cj-q')}"></div>
      <div><label class="sr" for="cj-niv">Nivel</label><select class="campo" style="width:100%" id="cj-niv" data-borrador data-cambio="redibujar"><option value="">Todos los niveles</option>${Array.from({ length: 10 }, (_, k) => `<option value="${k}"${niv === String(k) ? ' selected' : ''}>${k ? `Nivel ${k}` : 'Trucos'}</option>`).join('')}</select></div>
    </div>
    ${f.clase ? `<label class="check" style="margin-top:6px"><input type="checkbox" id="cj-suclase" data-borrador-check data-cambio="redibujar"${suClase ? ' checked' : ''}> Solo los de su clase (${esc(f.clase)})</label>` : ''}
    <ul class="lista dar-lista">${lista.slice(0, 40).map((c) => { const ya = tiene.has(norm(c.nombre)); return `<li><span style="min-width:0;flex:1"><b>${enlaceRegla('conj', c.nombre)}</b>${c.conc ? ' <span class="chip conc">◈</span>' : ''} <small class="tenue">${c.nivel ? `Nivel ${c.nivel}` : 'Truco'} · ${esc(c.escuela)} · ${esc(c.clases.join(', '))}</small></span>${ya ? '<span class="tenue" style="font-size:14px">Ya lo tiene</span>' : `<button type="button" class="btn btn-peq btn-oro" data-accion="cj-dar" data-id="${esc(id)}" data-n="${esc(c.nombre)}">Dar</button>`}</li>`; }).join('') || '<li class="tenue">Ningún conjuro coincide.</li>'}</ul>
    ${lista.length > 40 ? `<p class="tenue" style="margin:4px 0 0;font-size:14px">Se muestran 40 de ${lista.length}. Escribe parte del nombre para encontrar el que buscas.</p>` : ''}
    ${legado.length ? `<div class="fila" style="margin-top:10px"><button type="button" class="btn btn-peq" data-accion="cj-migrar" data-id="${esc(id)}">Pasar al libro los ${legado.length} anotados en la ficha</button></div>` : ''}`}
    <details class="pl-perfil" data-abrir="propio:${esc(id)}"${ui.abiertos.has('propio:' + id) ? ' open' : ''}><summary>Conjuro propio (de tu mundo)</summary>
      <div class="form-grid dos" style="margin-top:8px">
        <div><label class="etq" for="cjp-nombre">Nombre</label><input class="campo" id="cjp-nombre" data-borrador value="${val('cjp-nombre')}"></div>
        <div><label class="etq" for="cjp-nivel">Nivel (0 = truco)</label><input class="campo num" id="cjp-nivel" type="number" min="0" max="9" inputmode="numeric" data-borrador value="${val('cjp-nivel', '1')}"></div>
        <div><label class="etq" for="cjp-tirada">Tirada</label><select class="campo" id="cjp-tirada" data-borrador>${[['', 'Ninguna'], ['ataque', 'Ataque de conjuro'], ['salvacion', 'Salvación del objetivo']].map(([k, t]) => `<option value="${k}"${(b['cjp-tirada'] || '') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
        <div><label class="etq" for="cjp-salva">Salvación de</label><select class="campo" id="cjp-salva" data-borrador>${ATRIBUTOS.map((a) => `<option value="${a}"${(b['cjp-salva'] || 'DES') === a ? ' selected' : ''}>${NOMBRE_SALVA[a]}</option>`).join('')}</select></div>
        <div><label class="etq" for="cjp-dano">Daño (dados)</label><input class="campo" id="cjp-dano" data-borrador placeholder="Ej. 3d6" value="${val('cjp-dano')}"></div>
        <div><label class="etq" for="cjp-tipo">Tipo de daño</label><input class="campo" id="cjp-tipo" data-borrador placeholder="Ej. necrótico" value="${val('cjp-tipo')}"></div>
        <div><label class="etq" for="cjp-meta">Tiempo · alcance · duración</label><input class="campo" id="cjp-meta" data-borrador placeholder="Acción · 18 m · Instantáneo" value="${val('cjp-meta')}"></div>
        <div style="align-self:end"><label class="check"><input type="checkbox" id="cjp-conc" data-borrador-check${b['cjp-conc'] ? ' checked' : ''}> Concentración</label></div>
        <div style="grid-column:1/-1"><label class="etq" for="cjp-texto">Descripción</label><textarea class="campo" id="cjp-texto" data-borrador style="min-height:70px">${val('cjp-texto')}</textarea></div>
      </div>
      <div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq btn-oro" data-accion="cj-propio" data-id="${esc(id)}">Dar este conjuro</button></div>
    </details>
  </details>`;
}

function htmlLibro(id) {
  const f = F(id); const dm = esDM();
  const libro = libroDe(id);
  const legado = [...(f.trucos || []).map((c) => ({ ...c, nivel: 0 })), ...(f.conjuros || [])].filter((x) => x && x.nombre);
  const lanzador = libro.length || legado.length || f.cd || f.ataqueConjuro || Object.keys(f.espacios || {}).length;
  if (!lanzador && !dm) return '';
  if (!lanzador && dm) return `<section class="panel"><h2 class="panel-titulo">Libro de conjuros</h2><p class="tenue" style="margin:0 0 6px;font-size:15px">Si este personaje usa magia, ponle su CD y su ataque de conjuro en «Editar ficha» y dale conjuros aquí.</p>${htmlDarConjuro(id)}</section>`;
  const grupos = {};
  for (const [cid, c] of libro) (grupos[c.nivel] = grupos[c.nivel] || []).push([cid, c]);
  const atq = ataqueMagia(id); const cd = cdMagia(id);
  return `<section class="panel libro">
    <h2 class="panel-titulo">Libro de conjuros ${infoRegla('concepto', 'Conjuro')}</h2>
    <div class="fila" style="gap:8px;margin-bottom:6px">${cd != null ? `<span class="chip">CD ${cd}</span>` : ''}${atq != null ? `<span class="chip">Ataque ${conSigno(atq)}</span>` : ''}${chipConc(id)}${cd == null && atq == null ? `<span class="tenue" style="font-size:14px">${dm ? 'Falta la CD y el ataque de conjuro: ponlos en «Editar ficha».' : 'El DM aún no anota tu CD de conjuros.'}</span>` : ''}</div>
    ${libro.length ? Object.keys(grupos).sort((a, b) => a - b).map((n) => `<p class="sub" style="margin-top:12px">${+n ? `Nivel ${n}` : `Trucos (sin gastar espacios) ${infoRegla('concepto', 'Truco')}`}</p>${grupos[n].map(([cid, c]) => htmlConjuro(id, cid, c, dm)).join('')}`).join('')
      : `<p class="tenue" style="margin:0;font-size:15px">${dm ? 'Todavía no tiene conjuros en su libro.' : 'Tu libro está vacío. El DM te irá dando conjuros a medida que avance la historia.'}</p>`}
    ${C().activo && libro.some(([, c]) => !c.cura && (c.tirada || c.dano)) ? '<p class="tenue" style="margin:10px 0 0;font-size:14px">En combate, los conjuros contra enemigos también están en el panel Atacar: al enviarlos al DM se gasta el espacio.</p>' : ''}
    ${legado.length ? `<p class="sub" style="margin-top:14px">Anotados en la ficha</p>${legado.map((c) => `<div class="conjuro"><b>${enlaceRegla('conj', c.nombre, 'pj:' + id)}</b>${c.texto ? `<p>${esc(c.texto)}</p>` : ''}</div>`).join('')}` : ''}
    ${dm ? htmlDarConjuro(id) : ''}
  </section>`;
}

/* ================= CREADOR DE PERSONAJES (asistente paso a paso) =================
   Datos del SRD en reglas/creador.json (se cargan al abrir el creador).
   Lo que va armando el usuario vive en ui.cr y se guarda en este dispositivo ('mesa-creador').
   Un jugador lo manda al DM: solicitudes/<id> = { ts, ficha, estado, retratoSrc, rechazo }; el DM aprueba o pide cambios.
   Opciones propias del DM: creador/especies/<id>, creador/trasfondos/<id>; ilustraciones: creador/img/<clave> = id de imagen. */
let datosCreador = null; let cargandoCreador = null;
function cargarCreador() {
  if (datosCreador) return Promise.resolve();
  if (cargandoCreador) return cargandoCreador;
  const pedirJson = (u) => fetch(u).then((r) => r.json());
  cargandoCreador = Promise.all([pedirJson('reglas/creador.json?v=20270101b'), pedirJson('reglas/subclases.json?v=20270101b').catch(() => ({}))])
    .then(([d, s]) => { d.subclases = s.subclases || []; d.conjurosExtra = s.conjurosExtra || {}; datosCreador = d; })
    .catch(() => aviso('No se pudieron cargar los datos del creador')).finally(() => { cargandoCreador = null; render(); });
  return cargandoCreador;
}
// Espera los datos que falten con el botón en «Cargando…» (ui.esperando = clave). Devuelve si se puede seguir
async function esperarDatos(clave, faltaConj) {
  if (ui.esperando) return false;
  ui.esperando = clave; render();
  try { if (!datosCreador) await cargarCreador(); if (datosCreador && !catalogoConj && faltaConj()) await cargarCatalogoConj(); } finally { ui.esperando = null; }
  const listo = !!datosCreador && (!!catalogoConj || !faltaConj());
  if (!listo) aviso('No se pudieron cargar los datos. Revisa la conexión y vuelve a intentarlo');
  return listo;
}
const HABILIDADES = [['Acrobacias', 'DES'], ['Atletismo', 'FUE'], ['Conocimiento arcano', 'INT'], ['Engaño', 'CAR'], ['Historia', 'INT'], ['Interpretación', 'CAR'], ['Intimidación', 'CAR'], ['Investigación', 'INT'], ['Juego de manos', 'DES'], ['Medicina', 'SAB'], ['Naturaleza', 'INT'], ['Percepción', 'SAB'], ['Perspicacia', 'SAB'], ['Persuasión', 'CAR'], ['Religión', 'INT'], ['Sigilo', 'DES'], ['Supervivencia', 'SAB'], ['Trato con animales', 'SAB']];
const ATR_HAB = Object.fromEntries(HABILIDADES);
const COSTE_PUNTOS = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };
const ALINEAMIENTOS = ['Legal bueno', 'Neutral bueno', 'Caótico bueno', 'Legal neutral', 'Neutral', 'Caótico neutral', 'Legal malvado', 'Neutral malvado', 'Caótico malvado'];

// Emblemas propios (líneas simples) para guiar la elección; el DM puede cambiarlos por ilustraciones de su Biblioteca
const EMBLEMAS = {
  'c:Bárbaro': '<path d="M12 3v18"/><path d="M12 5c-4 0-6.5 2.2-7.5 6 3.2.2 5.6-.9 7.5-2.6M12 5c4 0 6.5 2.2 7.5 6-3.2.2-5.6-.9-7.5-2.6"/>',
  'c:Bardo': '<circle cx="8.5" cy="15.5" r="4.5"/><path d="M11.7 12.3L19 5M17 3l4 4M8.5 15.5h.01"/>',
  'c:Brujo': '<path d="M2 12s4-6.5 10-6.5S22 12 22 12s-4 6.5-10 6.5S2 12 2 12z"/><circle cx="12" cy="12" r="2.6"/><path d="M12 2v2M12 20v2"/>',
  'c:Clérigo': '<circle cx="12" cy="12" r="3.5"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l2.8 2.8M16.2 16.2L19 19M5 19l2.8-2.8M16.2 7.8L19 5"/>',
  'c:Druida': '<path d="M5 19C5 9.5 11 4 20 4c0 9-5.5 15-15 15z"/><path d="M5 19l9-9"/>',
  'c:Explorador': '<path d="M6 3c7.5 3 7.5 15 0 18M6 3v18M4 12h16M17 9l3 3-3 3"/>',
  'c:Guerrero': '<path d="M14.5 3.5L20.5 3 20 9 9.5 19.5l-5-5z"/><path d="M7 17l-3.5 3.5M5.5 12.5l6 6"/>',
  'c:Hechicero': '<path d="M12 2.5c1 4.5 5.5 5.5 5.5 11a5.5 5.5 0 0 1-11 0c0-3 2-4.5 2-6.5 1.2 1 2.2 2.2 2.2 4.2 1.2-2.4 1.6-5.4 1.3-8.7z"/>',
  'c:Mago': '<path d="M3.5 20.5h17M6 20.5L12 3l6 17.5"/><path d="M9.5 13h5M15 6.5l1.2-1.2M17.5 9h1.5"/>',
  'c:Monje': '<circle cx="12" cy="12" r="9"/><path d="M12 3a4.5 4.5 0 0 1 0 9 4.5 4.5 0 0 0 0 9"/><circle cx="12" cy="7.5" r=".8"/><circle cx="12" cy="16.5" r=".8"/>',
  'c:Paladín': '<path d="M12 2.5l8 3v6c0 5.2-3.6 8.6-8 10-4.4-1.4-8-4.8-8-10v-6z"/><path d="M12 7v10M8 11h8"/>',
  'c:Pícaro': '<path d="M19.5 4.5L9 15"/><path d="M19.5 4.5l-.8 4.2-8.2 7.8M19.5 4.5l-4.2.8M7 13l4 4M4.5 19.5L8 16"/>',
  'e:Aasimar': '<ellipse cx="12" cy="3.8" rx="4.5" ry="1.4"/><circle cx="12" cy="10.5" r="3.2"/><path d="M5 21c1-4.6 3.6-6.8 7-6.8s6 2.2 7 6.8"/>',
  'e:Genasi': '<path d="M12 2.5c3.6 4.3 6 7.4 6 11a6 6 0 0 1-12 0c0-3.6 2.4-6.7 6-11z"/><path d="M12 18a3 3 0 0 1-3-3c0-1.9 1.5-2.7 1.9-4.7 1.9 1 4.1 2.6 4.1 4.7a3 3 0 0 1-3 3z"/>',
  'e:Tabaxi': '<path d="M5 3.5l4 3.3a9 9 0 0 1 6 0l4-3.3v8.7c0 4.7-3 8.3-7 8.3s-7-3.6-7-8.3z"/><path d="M9 11.5h.01M15 11.5h.01M12 14.5V16M10.5 17c.6 0 1.2-.4 1.5-1 .3.6.9 1 1.5 1M2 13.5l3 .5M2 17l3.5-1M22 13.5l-3 .5M22 17l-3.5-1"/>',
  'e:Firbolg': '<path d="M12 21.5v-8M12 13.5C8 13.5 5 11.2 5 7.8c0-1 .3-2 .8-2.8C6.4 3.4 9 2.5 12 2.5s5.6.9 6.2 2.5c.5.8.8 1.8.8 2.8 0 3.4-3 5.7-7 5.7z"/><path d="M12 17.5l-3.5-2M12 13.5V7M12 10L9.3 8M12 9l2.7-2M8.5 21.5h7"/>',
  'e:Goblin': '<path d="M7 10L1.5 6.5C2 11 4 13.8 7.2 14.5M17 10l5.5-3.5c-.5 4.5-2.5 7.3-5.7 8"/><path d="M7 10c0-3.2 2-5.5 5-5.5s5 2.3 5 5.5c0 5.5-2 10-5 10s-5-4.5-5-10z"/><path d="M9.3 10.2l1.6.8M14.7 10.2l-1.6.8M9.7 15.5c1.5 1 3.1 1 4.6 0M10.8 16.1v1.2"/>',
  'e:Harengon': '<path d="M9.6 11.3C7.4 9 6.6 5.5 7.4 2.5c2.5 1.3 3.8 4.2 3.8 8M14.4 11.3c2.2-2.3 3-5.8 2.2-8.8-2.5 1.3-3.8 4.2-3.8 8"/><path d="M6.5 15.8c0-3 2.4-5.3 5.5-5.3s5.5 2.3 5.5 5.3-2.4 5.7-5.5 5.7-5.5-2.7-5.5-5.7z"/><path d="M9.8 14.8h.01M14.2 14.8h.01M12 17v1.2M10.6 19c.6 0 1.1-.3 1.4-.8.3.5.8.8 1.4.8"/>',
  'e:Kobold': '<path d="M12 21.5c-1.9 0-2.9-1.1-3.4-3L6.2 11.5c-.3-3.5 2.4-5.7 5.8-5.7s6.1 2.2 5.8 5.7l-2.4 7c-.5 1.9-1.5 3-3.4 3z"/><path d="M8 7.2C5.9 6.4 4.6 4.5 4.8 2M16 7.2c2.1-.8 3.4-2.7 3.2-5.2M6.5 12.3l-4 .2 2.3 2-1.3 2.3 4.4-.5M17.5 12.3l4 .2-2.3 2 1.3 2.3-4.4-.5M12 5.8v3"/><path d="M8.7 11.3l1.8 1.2M15.3 11.3l-1.8 1.2M10.9 18.3h.01M13.1 18.3h.01"/>',
  'e:Minotauro': '<path d="M7.5 8C4.5 8 2.3 6.2 2 3c1.6 1.5 3.4 1.9 6 2M16.5 8c3 0 5.2-1.8 5.5-5-1.6 1.5-3.4 1.9-6 2"/><path d="M7.5 8C8 5.7 9.6 4.5 12 4.5s4 1.2 4.5 3.5c.3 2.6-.5 5-1.3 7 .5 3.3-.9 6-3.2 6s-3.7-2.7-3.2-6c-.8-2-1.6-4.4-1.3-7z"/><path d="M9.9 10.3h.01M14.1 10.3h.01M10.9 16.5h.01M13.1 16.5h.01M10.7 18.3c.7 1.3 1.9 1.3 2.6 0"/>',
  'e:Tortle': '<path d="M3 15.5C3 10 6.5 6.5 11 6.5s8 3.5 8 9z"/><path d="M8 15.5l-1.2-3.8L9 8.8h4l2.2 2.9-1.2 3.8M6.8 11.7L4.2 10.5M15.2 11.7l2.6-1.2"/><path d="M19 13.5c.3-1.9 1.2-2.8 2.3-2.5 1.2.3 1.4 2 .5 3.3-.6.9-1.6 1.2-2.8 1.2M5.5 15.5v3h3v-3M13.5 15.5v3h3v-3"/>',
  'e:Dracónido': '<path d="M3 17.5c3-.6 5.5-3.6 6.2-7.8l3.1 3 1.8-5.2 2.4 4 4.5-3.2c-.6 5.4-3.8 9.6-9 10.4-3.3.5-6.4-.1-9-1.2z"/><circle cx="14.5" cy="13.5" r=".8"/>',
  'e:Elfo': '<path d="M8.5 4c-3 2-4.2 6.2-3.2 10.2.8 3 3 5.3 6 6.3 1-2 1.2-4.2.3-6.3L20.5 2.5C16 2.5 11.8 2.7 8.5 4z"/>',
  'e:Enano': '<path d="M4 4.5h11v5H4z"/><path d="M9.5 9.5v11M15 7h4.5"/>',
  'e:Gnomo': '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
  'e:Goliat': '<path d="M2 20.5l7-12.5 4 6.5 3-4.5 6 10.5z"/><path d="M9 8l1.6 2.6"/>',
  'e:Humano': '<circle cx="12" cy="7" r="3.5"/><path d="M4.5 21c1-5.2 4-7.6 7.5-7.6s6.5 2.4 7.5 7.6"/>',
  'e:Mediano': '<path d="M12 8c4 0 6.5 3 6.5 6.2S15 21 12 21s-6.5-3.6-6.5-6.8S8 8 12 8z"/><path d="M6.5 8.5C7.6 6 9.7 4.8 12 4.8s4.4 1.2 5.5 3.7M12 4.8V2.5"/>',
  'e:Orco': '<path d="M5 9.5C5 6 8 3.5 12 3.5S19 6 19 9.5v4c0 4.2-3.1 7.5-7 7.5s-7-3.3-7-7.5z"/><path d="M9 17.5v-3M15 17.5v-3M9.5 10.5h.01M14.5 10.5h.01"/>',
  'e:Tiefling': '<path d="M8 8.5C5.8 6.8 5 4.2 6 2c2 1.8 3.8 3 5 5M16 8.5c2.2-1.7 3-4.3 2-6.5-2 1.8-3.8 3-5 5"/><path d="M6.8 14a5.2 5.2 0 0 0 10.4 0c0-3.2-2.3-5.6-5.2-5.6S6.8 10.8 6.8 14z"/>',
  't:Acólito': '<path d="M12 2.5c1.2 1.6 1.2 3 0 4.2-1.2-1.2-1.2-2.6 0-4.2z"/><path d="M9.5 8h5v13h-5z"/><path d="M7 21h10"/>',
  't:Criminal': '<path d="M3 9.5c3-2 6-2.5 9-2.5s6 .5 9 2.5c-.5 4.5-3 7-6 7-1.4 0-2.3-1-3-2.2-.7 1.2-1.6 2.2-3 2.2-3 0-5.5-2.5-6-7z"/><path d="M7.5 11h2M14.5 11h2"/>',
  't:Erudito': '<path d="M6 3.5h11a2 2 0 0 1 2 2V17H8a2 2 0 0 0-2 2V3.5z"/><path d="M6 19a2 2 0 0 0 2 2h11V17M10 8h6M10 11.5h6"/>',
  't:Artesano': '<path d="M4 4.5h10v5H4z"/><path d="M9 9.5V21M14 5.5c3 0 5 1.2 6 3.5h-6"/>',
  't:Artista': '<path d="M3.5 5h11v5.5c0 4-2.3 6.5-5.5 6.5s-5.5-2.5-5.5-6.5z"/><path d="M6.5 8.5h1.5M10.5 8.5H12M6.5 12c1.4 1.5 3.6 1.5 5 0M17 8h3.5v5.5c0 4-2.3 6.5-5.5 6.5-1 0-1.9-.2-2.7-.7"/>',
  't:Charlatán': '<path d="M10 2.5h4M10.5 2.5v5L5.5 17a3 3 0 0 0 2.7 4.5h7.6a3 3 0 0 0 2.7-4.5l-5-9.5v-5"/><path d="M7.5 14h9M11 17.5h.01M13.5 16.5h.01"/>',
  't:Ermitaño': '<path d="M3 20.5L12 5l9 15.5z"/><path d="M9.5 20.5c0-3 1-5 2.5-6 1.5 1 2.5 3 2.5 6M12 5V2.5"/>',
  't:Escriba': '<path d="M20.5 3C13 3.5 8 8 6.5 16.5c5.5 0 11.5-3.5 14-13.5z"/><path d="M3.5 20.5l9.5-11M10 20.5h10"/>',
  't:Granjero': '<path d="M12 21.5V8M12 8c-2-1.5-2-4 0-5.5 2 1.5 2 4 0 5.5zM12 13c-3 .3-4.7-1.2-5-4 3-.3 4.7 1.2 5 4zM12 13c3 .3 4.7-1.2 5-4-3-.3-4.7 1.2-5 4zM12 18c-3 .3-4.7-1.2-5-4 3-.3 4.7 1.2 5 4zM12 18c3 .3 4.7-1.2 5-4-3-.3-4.7 1.2-5 4z"/>',
  't:Guardia': '<path d="M5 21V8.5H3.5V4H7v2h3V4h4v2h3V4h3.5v4.5H19V21z"/><path d="M9.5 21v-5a2.5 2.5 0 0 1 5 0v5M12 10.5h.01"/>',
  't:Guía': '<circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/><path d="M12 3v1.5M12 19.5V21M3 12h1.5M19.5 12H21"/>',
  't:Marinero': '<circle cx="12" cy="4.8" r="2.3"/><path d="M12 7.1V21M8 10.5h8M4 13.5c.3 4.5 3.5 7.5 8 7.5s7.7-3 8-7.5M4 13.5l-1.5 2.5M4 13.5l2.5 1.5M20 13.5l1.5 2.5M20 13.5l-2.5 1.5"/>',
  't:Mercader': '<path d="M12 3.5V20M7.5 20.5h9M4.5 6.5h15M4.5 6.5l-2.5 7h5zM19.5 6.5l-2.5 7h5z"/><path d="M2 13.5a2.5 2.5 0 0 0 5 0M17 13.5a2.5 2.5 0 0 0 5 0"/>',
  't:Noble': '<path d="M3 7.5l4.5 4L12 4.5l4.5 7 4.5-4-2 11H5z"/><path d="M5.5 15.5h13"/>',
  't:Vagabundo': '<path d="M3.5 20.5L14 10"/><path d="M14 10c-1.5-3 .5-7 4-7.5 3.5 1.5 4 6 1.5 8.5-1.5 1.5-4 1-5.5-1z"/><path d="M14 10l-2.5-.5M14 10l.5 2.5"/>',
  't:Soldado': '<path d="M12 2.5l8 3v6c0 5.2-3.6 8.6-8 10-4.4-1.4-8-4.8-8-10v-6z"/><path d="M9 9l6 6M15 9l-6 6"/>',
};
const COLOR_OPCION = { 'c:Bárbaro': '#b5542f', 'c:Bardo': '#b34f8a', 'c:Brujo': '#6f4bb0', 'c:Clérigo': '#c9a24a', 'c:Druida': '#4f8f4a', 'c:Explorador': '#3f7f62', 'c:Guerrero': '#8a6a45', 'c:Hechicero': '#c2553a', 'c:Mago': '#3f63a8', 'c:Monje': '#3d8a8f', 'c:Paladín': '#b08b2e', 'c:Pícaro': '#4b4f5c',
  'e:Aasimar': '#b8963e', 'e:Dracónido': '#a8462f', 'e:Elfo': '#4f8f4a', 'e:Enano': '#8a6a45', 'e:Firbolg': '#3f7f62', 'e:Goblin': '#8c8f2c', 'e:Harengon': '#a07a5c', 'e:Kobold': '#c2553a', 'e:Minotauro': '#74483a', 'e:Tortle': '#2f8a68', 'e:Gnomo': '#3d8a8f', 'e:Genasi': '#2f7f9a', 'e:Goliat': '#6d7280', 'e:Humano': '#9a7b4f', 'e:Mediano': '#7a8f3f', 'e:Orco': '#5c7a3d', 'e:Tabaxi': '#b0702e', 'e:Tiefling': '#8a2f4a',
  't:Acólito': '#c9a24a', 't:Criminal': '#4b4f5c', 't:Erudito': '#3f63a8', 't:Soldado': '#8a3a2f',
  't:Artesano': '#8a6a45', 't:Artista': '#b34f8a', 't:Charlatán': '#6f4bb0', 't:Ermitaño': '#3f7f62', 't:Escriba': '#4a5fa8', 't:Granjero': '#7a8f3f', 't:Guardia': '#6d7280', 't:Guía': '#4f8f4a', 't:Marinero': '#2f7f9a', 't:Mercader': '#b5762f', 't:Noble': '#8a2f4a', 't:Vagabundo': '#7a6552' };
// Una línea propia (no del SRD) para orientar al jugador
const RESUMEN_OPCION = {
  'c:Bárbaro': 'Furia y resistencia: aguanta golpes y los devuelve más fuerte.', 'c:Bardo': 'Música y palabras con magia: apoya, engaña y encanta.', 'c:Brujo': 'Magia pactada con un ser poderoso: pocos conjuros, muy potentes.',
  'c:Clérigo': 'Poder divino: sana, protege y castiga.', 'c:Druida': 'Magia de la naturaleza: plantas, bestias y elementos.', 'c:Explorador': 'Rastreador y cazador: arco, terreno y algo de magia natural.',
  'c:Guerrero': 'Maestro de las armas y las armaduras: sencillo y sólido.', 'c:Hechicero': 'Magia innata en la sangre: pocos conjuros que se pueden moldear.', 'c:Mago': 'Estudioso de la magia: la lista de conjuros más amplia.',
  'c:Monje': 'Artes marciales y disciplina: rápido y sin armadura.', 'c:Paladín': 'Guerrero sagrado: armadura pesada, juramentos y curación.', 'c:Pícaro': 'Sigilo y precisión: golpes furtivos y muchas habilidades.',
  'e:Aasimar': 'Tocados por los cielos: luz, curación y alas.', 'e:Genasi': 'Sangre de genio: aire, tierra, fuego o agua.', 'e:Tabaxi': 'Felinos curiosos: veloces, sigilosos y con garras.',
  'e:Firbolg': 'Gigantes amables del bosque, que se vuelven invisibles.', 'e:Goblin': 'Pequeños y escurridizos: pegan y desaparecen.', 'e:Harengon': 'Gente conejo: rápidos, saltarines y con suerte.',
  'e:Kobold': 'Diminutos con sangre de dragón: su grito ayuda al grupo.', 'e:Minotauro': 'Cuernos, embestidas y nunca se pierden.', 'e:Tortle': 'Gente tortuga: un caparazón que vale por armadura.',
  'e:Dracónido': 'Descendientes de dragones, con aliento elemental.', 'e:Elfo': 'Longevos y feéricos, con sentidos agudos.', 'e:Enano': 'Duros como la piedra, resistentes al veneno.',
  'e:Gnomo': 'Pequeños, astutos y mágicos.', 'e:Goliat': 'Altísimos, con poderes de gigante.', 'e:Humano': 'Versátiles y ambiciosos.', 'e:Mediano': 'Pequeños, valientes y con suerte.',
  'e:Orco': 'Incansables y difíciles de derribar.', 'e:Tiefling': 'Marcados por un legado de otros planos.',
  't:Acólito': 'Creciste al servicio de un templo.', 't:Criminal': 'Sobreviviste al margen de la ley.', 't:Erudito': 'Pasaste años entre libros.', 't:Soldado': 'Te formaste en un ejército.',
  't:Artesano': 'Aprendiste un oficio con las manos.', 't:Artista': 'Viviste del escenario y del aplauso.', 't:Charlatán': 'Vendías mentiras con una sonrisa.', 't:Ermitaño': 'Buscaste respuestas en soledad.',
  't:Escriba': 'Copiabas textos y guardabas secretos.', 't:Granjero': 'La tierra te hizo fuerte y paciente.', 't:Guardia': 'Vigilabas mientras otros dormían.', 't:Guía': 'Conoces caminos que no salen en los mapas.',
  't:Marinero': 'Tu hogar fue la cubierta de un barco.', 't:Mercader': 'Compras, vendes y siempre negocias.', 't:Noble': 'Naciste con apellido, lujos y deberes.', 't:Vagabundo': 'Te criaste en la calle y saliste adelante.',
};
function ilustracion(clave, nombre, clase = 'cr-ilu') {
  const img = ((E.creador || {}).img || {})[clave];
  if (img && srcDe(img)) return `<img class="${clase}" src="${srcDe(img)}" alt="">`;
  const c = COLOR_OPCION[clave] || '#6d6250';
  const trazo = EMBLEMAS[clave];
  return `<span class="${clase} cr-emblema" style="--c:${c}" aria-hidden="true">${trazo ? `<svg viewBox="0 0 24 24">${trazo}</svg>` : `<b>${esc((nombre || '?').slice(0, 2))}</b>`}</span>`;
}

// Opciones (SRD + las del DM)
const especiesCr = () => [...(datosCreador ? datosCreador.especies : []), ...Object.entries((E.creador || {}).especies || {}).filter(([, x]) => x && x.nombre).map(([k, x]) => ({ ...x, propio: k }))];
const trasfondosCr = () => [...(datosCreador ? datosCreador.trasfondos : []), ...Object.entries((E.creador || {}).trasfondos || {}).filter(([, x]) => x && x.nombre).map(([k, x]) => ({ ...x, propio: k }))];
const crEsp = () => especiesCr().find((x) => x.nombre === ui.cr.especie) || null;
const crCla = () => (datosCreador ? datosCreador.clases.find((x) => x.nombre === ui.cr.clase) : null) || null;
const crTra = () => trasfondosCr().find((x) => x.nombre === ui.cr.trasfondo) || null;
const claveOp = (tipo, x) => `${tipo}:${x.propio ? 'p-' + x.propio : x.nombre}`;

function nuevoCreador(dm) {
  return { dm: !!dm, paso: 0, especie: '', opcionEspecie: '', clase: '', trasfondo: '', base: { FUE: 8, DES: 8, CON: 8, INT: 8, SAB: 8, CAR: 8 }, bonoModo: '21', bono2: '', bono1: '', habilidades: [], habEspecie: '', elec: {}, equipoClase: 'A', equipoTrasfondo: 'A', trucos: [], conjuros: [],
    ap: { sexo: '', edad: '', altura: '', complexion: '', piel: '', pelo: '', ojos: '', rasgos: '', ropa: '', expresion: '', estilo: 'Pintura de fantasía' }, id: { nombre: '', epiteto: '', fe: '', alineamiento: '', personalidad: '', objetivo: '', historia: '', cita: '', pin: '', color: '' }, pa: { ...PASADO_VACIO }, retratoSrc: '', solicitud: null };
}
function guardarCr() { try { ls.set('mesa-creador', JSON.stringify(ui.cr)); } catch (e) { /* sin espacio */ } }
function abrirCreador(dm) {
  let previo = null; try { previo = JSON.parse(ls.get('mesa-creador') || 'null'); } catch (e) { /* nada */ }
  ui.cr = previo && !!previo.dm === !!dm ? { ...nuevoCreador(dm), ...previo } : nuevoCreador(dm);
  ui.cr.pa = { ...PASADO_VACIO, ...(ui.cr.pa || {}) };
  cargarCreador(); guardarCr();
}

// Cálculos
const bonosTrasfondo = (cr = ui.cr) => {
  const t = trasfondosCr().find((x) => x.nombre === cr.trasfondo); const b = {};
  if (!t) return b;
  const at = t.atributos || [];
  if (cr.bonoModo === '111') { for (const a of at) b[a] = (b[a] || 0) + 1; } else { if (at.includes(cr.bono2)) b[cr.bono2] = 2; if (at.includes(cr.bono1) && cr.bono1 !== cr.bono2) b[cr.bono1] = (b[cr.bono1] || 0) + 1; }
  return b;
};
const atributosFinales = (cr = ui.cr) => { const b = bonosTrasfondo(cr); return Object.fromEntries(ATRIBUTOS.map((a) => [a, (+cr.base[a] || 8) + (b[a] || 0)])); };
const puntosGastados = (cr = ui.cr) => ATRIBUTOS.reduce((s, a) => s + (COSTE_PUNTOS[cr.base[a]] ?? 0), 0);
const modDeValor = (v) => Math.floor((v - 10) / 2);
const habilidadesTrasfondo = () => (crTra() ? crTra().habilidades || [] : []).filter((h) => ATR_HAB[h]);
const habilidadesEspecie = () => (crEsp() ? crEsp().habilidades || [] : []).filter((h) => ATR_HAB[h]);
const habilidadesFijas = () => [...new Set([...habilidadesTrasfondo(), ...habilidadesEspecie()])];
/* ---------- elecciones que cambian números ----------
   Pericia, estilo de combate, dote del humano, habilidades extra… Cada una: { k, titulo, ayuda, n, ops, textos, opcional }.
   Se guardan en elec[k] = [nombres], en el creador (ui.cr.elec) y en la subida de nivel (ui.sn.elec). */
const modFicha = (f, a) => { const v = (f.atributos || {})[a]; return v === '' || v == null ? 0 : Math.floor((+v - 10) / 2); };
const compFicha = (f) => modDe(f.competencia) || 2 + Math.floor((nivelDe(f) - 1) / 4);
// La pericia no se guarda aparte: se nota porque la habilidad ya lleva el doble de la competencia
const esPericia = (f, h) => { const v = bonoNum(h.valor); const a = ATR_HAB[h.nombre]; return v != null && !!a && v - modFicha(f, a) >= 2 * compFicha(f); };
const estilosDeCombate = () => ((datosCreador || {}).dotes || []).filter((d) => d.categoria === 'estilo de combate');
const elegidas = (elec, e) => ((elec || {})[e.k] || []).filter((x) => e.ops.includes(x)).slice(0, e.n);
const faltaEleccion = (lista, elec) => { const e = lista.find((x) => !x.opcional && elegidas(elec, x).length < Math.min(x.n, x.ops.length)); return e ? `Elige: ${e.titulo.toLowerCase()}` : ''; };
const PERICIA_ACADEMICO = ['Conocimiento arcano', 'Historia', 'Investigación', 'Medicina', 'Naturaleza', 'Religión'];
function eleccionesDeSubida(f, c, n, m, p) {
  const l = []; if (!c) return l;

  const sabe = (f.habilidades || []).filter((h) => ATR_HAB[h.nombre]); const nombres = sabe.map((h) => h.nombre); const sin = sabe.filter((h) => !esPericia(f, h)).map((h) => h.nombre);
  const nPericia = ({ Bardo: { 2: 2, 9: 2 }, Explorador: { 2: 1, 9: 2 }, Pícaro: { 6: 2 }, Mago: { 2: 1 } }[c.nombre] || {})[n];
  if (nPericia) l.push({ k: 'pericia', titulo: 'Pericia', ayuda: `Elige ${nPericia} habilidad${nPericia === 1 ? '' : 'es'} que ya sepas: tu competencia cuenta el doble.`, n: nPericia, ops: c.nombre === 'Mago' ? sin.filter((h) => PERICIA_ACADEMICO.includes(h)) : sin });
  if (c.nombre === 'Bárbaro' && n === 3) l.push({ k: 'habilidad', titulo: 'Habilidad nueva', ayuda: 'Conocimiento primigenio: una habilidad más de la lista de bárbaro.', n: 1, ops: c.habilidades.opciones.filter((h) => ATR_HAB[h] && !nombres.includes(h)) });
  if (n === 2 && (c.nombre === 'Paladín' || c.nombre === 'Explorador')) {
    const otro = c.nombre === 'Paladín' ? ['Guerrero bendito', 'Dos trucos de clérigo en vez de un estilo. Tu DM los añade a tu libro.'] : ['Guerrero druídico', 'Dos trucos de druida en vez de un estilo. Tu DM los añade a tu libro.'];
    const es = estilosDeCombate().filter((d) => !tieneRasgo(f.rasgos, `Dote: ${d.nombre}`));
    l.push({ k: 'estilo', titulo: 'Estilo de combate', ayuda: 'Elige cómo peleas.', n: 1, ops: [...es.map((d) => d.nombre), otro[0]], textos: { ...Object.fromEntries(es.map((d) => [d.nombre, d.texto])), [otro[0]]: otro[1] } });
  }
  if (m && m.modo === 'dote' && m.dote === 'Habilidoso') l.push({ k: 'habilidoso', titulo: 'Habilidades de Habilidoso', ayuda: 'Hasta 3 habilidades nuevas. Si prefieres una herramienta, elige menos y dile a tu DM cuál.', n: 3, opcional: true, ops: HABILIDADES.map(([h]) => h).filter((h) => !nombres.includes(h)) });
  const faltanM = nMaestrias({ ...f, clase: c.nombre }, n) - maestriasDe(f).length; // nuevas en este nivel, o las que nunca se eligieron
  if (faltanM > 0) l.push(eleccionMaestria(f, faltanM, maestriasDe(f)));
  const sc = subclaseDeSubida(f, c, n, p); if (sc) l.push(...eleccionesSubclase(f, sc, desdeSub(f, c, n), n));
  return l;
}
function htmlElecciones(lista, elec, accion) {
  return lista.map((e) => { const sel = elegidas(elec, e); const lleno = sel.length >= e.n;
    return `<p class="sub" style="margin-top:14px">${esc(e.titulo)} <span class="tenue">(${sel.length} de ${Math.min(e.n, e.ops.length)})</span></p><p class="tenue" style="margin:0 0 8px;font-size:14px">${esc(e.ayuda)}</p>
    ${e.textos ? `<div class="cr-opciones">${e.ops.map((x) => `<button type="button" class="cr-op${sel.includes(x) ? ' elegida' : ''}" data-accion="${accion}" data-k="${e.k}" data-n="${esc(x)}" aria-pressed="${sel.includes(x)}"><b>${esc(x)}</b>${textoMas(e.textos[x] || '', 200, `elec:${e.k}:${x}`)}</button>`).join('')}</div>`
      : e.ops.length ? `<div class="cr-habs">${e.ops.map((x) => { const si = sel.includes(x); return `<label class="cr-hab${si ? ' marcada' : ''}"><input type="checkbox"${si ? ' checked' : ''}${!si && lleno ? ' disabled' : ''} data-accion="${accion}" data-k="${e.k}" data-n="${esc(x)}"> <span>${esc(x)}</span>${e.subs ? `<small class="tenue">${esc(e.subs[x] || '')}</small>${e.subs[x] ? infoRegla('id', idMaestria(e.subs[x])) : ''}` : `<small class="tenue">${ATR_HAB[x]}</small>${infoRegla('hab', x)}`}</label>`; }).join('')}</div>` : '<p class="tenue" style="margin:0">No te queda ninguna por elegir.</p>'}`; }).join('');
}
// Marca o desmarca; si solo se puede una, la nueva reemplaza a la anterior
function alternarEleccion(elec, lista, k, n) {
  const e = lista.find((x) => x.k === k); if (!e || !e.ops.includes(n)) return; const sel = elegidas(elec, e); const i = sel.indexOf(n);
  if (i >= 0) sel.splice(i, 1); else if (sel.length < e.n) sel.push(n); else if (e.n === 1) sel[0] = n;
  elec[k] = sel;
}
// Creador: dote del humano, Habilidoso, estilo del guerrero y pericia del pícaro
const dotesOrigen = () => { const r = new Map(); for (const d of (datosCreador || {}).dotes || []) if (d.categoria === 'origen') r.set(d.nombre, { texto: d.texto }); for (const t of (datosCreador || {}).trasfondos || []) if (t.dote && t.doteTexto && !r.has(t.dote)) r.set(t.dote, { texto: t.doteTexto, recursos: t.recursos }); return r; };
function habsDelCreador() {
  const cr = ui.cr; const l = new Set([...habilidadesFijas(), ...cr.habilidades, ...(cr.habEspecie ? [cr.habEspecie] : [])]);
  const e = eleccionesCr('habilidoso'); if (e) for (const h of elegidas(cr.elec, e)) l.add(h);
  return [...l];
}
function eleccionesCr(solo) {
  const cr = ui.cr; const l = []; const c = crCla(); const e = crEsp(); const t = crTra(); if (!cr.elec) cr.elec = {};
  if (e && (e.rasgos || []).some((r) => r.nombre === 'Versátil')) {
    const d = dotesOrigen(); const ops = [...d.keys()].filter((x) => x === 'Habilidoso' || !t || t.dote !== x).sort((a, b) => a.localeCompare(b, 'es'));
    const im = t && /^iniciado en la magia \((.*)\)$/i.exec(t.dote || ''); // Iniciado en la magia se puede repetir, con otra lista
    l.push({ k: 'dote', titulo: 'Dote de humano', ayuda: `Por ser humano (Versátil) ganas otra dote de origen.${im ? ` Iniciado en la magia se puede repetir con otra lista de conjuros (la de tu trasfondo es de ${im[1]}): dile a tu DM cuál eliges.` : ''}`, n: 1, ops, textos: Object.fromEntries(ops.map((x) => [x, d.get(x).texto])) });
  }
  const dote = l[0] ? elegidas(cr.elec, l[0])[0] : ''; const veces = (t && t.dote === 'Habilidoso' ? 1 : 0) + (dote === 'Habilidoso' ? 1 : 0);
  if (veces) {
    const ya = new Set([...habilidadesFijas(), ...cr.habilidades, ...(cr.habEspecie ? [cr.habEspecie] : [])]);
    l.push({ k: 'habilidoso', titulo: 'Habilidades de Habilidoso', ayuda: `Hasta ${3 * veces} habilidades más. Si prefieres una herramienta, elige menos y dile a tu DM cuál.`, n: 3 * veces, opcional: true, ops: HABILIDADES.map(([h]) => h).filter((h) => !ya.has(h)) });
  }
  if (solo) return l.find((x) => x.k === solo) || null;
  if (c && c.nombre === 'Guerrero') { const es = estilosDeCombate(); l.push({ k: 'estilo', titulo: 'Estilo de combate', ayuda: 'Elige cómo peleas. Para empezar se recomienda Defensa.', n: 1, ops: es.map((d) => d.nombre), textos: Object.fromEntries(es.map((d) => [d.nombre, d.texto])) }); }
  if (c && c.nombre === 'Pícaro') l.push({ k: 'pericia', titulo: 'Pericia', ayuda: 'Elige 2 habilidades que ya tengas: tu competencia cuenta el doble.', n: 2, ops: habsDelCreador() });
  const fc = { clase: c ? c.nombre : '', nivel: 1 }; if (nMaestrias(fc)) l.push(eleccionMaestria(fc, nMaestrias(fc)));
  return l;
}
// PV extra por nivel que dan algunos rasgos (Aguante enano, dote Duro)
const pvExtraPorNivel = (rasgos) => ((rasgos || []).some((r) => r.nombre === 'Aguante enano') ? 1 : 0) + ((rasgos || []).some((r) => r.nombre === 'Dote: Duro') ? 2 : 0) + ((rasgos || []).some((r) => r.nombre === 'Resistencia dracónica') ? 1 : 0);
const opcionesHabClase = () => { const c = crCla(); if (!c) return []; const op = c.habilidades.opciones[0] === '*' ? HABILIDADES.map(([h]) => h) : c.habilidades.opciones; return op.filter((h) => ATR_HAB[h]); };
// Habilidad a elegir: «eligeHabilidad» en la especie (Tortle) o en su opción (Kobold: Astucia); en las del SRD, según el rasgo
const habEspecieOpciones = () => { const e = crEsp(); if (!e) return null; const o = (e.opciones || []).find((x) => x.nombre === ui.cr.opcionEspecie); const propia = (o && o.eligeHabilidad) || e.eligeHabilidad; if (propia) return propia.filter((h) => ATR_HAB[h]); const r = (e.rasgos || []).map((x) => x.nombre); if (r.includes('Diestro')) return HABILIDADES.map(([h]) => h); if (r.includes('Sentidos agudos')) return ['Percepción', 'Perspicacia', 'Supervivencia']; return null; };
const lanzadorCr = () => { const c = crCla(); return c && c.lanzador ? c.lanzador : null; };
const nConjuros1 = () => { const l = lanzadorCr(); if (!l) return 0; return ui.cr.clase === 'Mago' ? 6 : l.preparados; };
function pasosCr() {
  const p = [['especie', 'Especie'], ['clase', 'Clase'], ['trasfondo', 'Trasfondo'], ['atributos', 'Atributos'], ['habilidades', 'Habilidades'], ['equipo', 'Equipo']];
  if (lanzadorCr()) p.push(['conjuros', 'Conjuros']);
  p.push(['apariencia', 'Apariencia'], ['identidad', 'Identidad'], ['fe', ui.cr.clase === 'Brujo' ? 'Patrón o fe' : 'Fe'], ['pasado', 'Tu pasado'], ['resumen', 'Resumen']);
  return p;
}
// Qué falta para pasar de cada paso
function faltaEnPaso(k) {
  const cr = ui.cr;
  if (k === 'especie') return !crEsp() ? 'Elige una especie' : crEsp() && (crEsp().opciones || []).length && !cr.opcionEspecie ? `Elige ${crEsp().tituloOpciones ? 'una opción de ' + crEsp().tituloOpciones.toLowerCase() : 'tu linaje'}` : '';
  if (k === 'clase') return cr.clase ? '' : 'Elige una clase';
  if (k === 'trasfondo') return crTra() ? '' : 'Elige un trasfondo';
  if (k === 'atributos') { const g = puntosGastados(); if (g > 27) return 'Te pasaste de los 27 puntos'; if (cr.bonoModo === '21' && (!cr.bono2 || !cr.bono1 || cr.bono1 === cr.bono2)) return 'Elige qué atributo sube +2 y cuál +1 (distintos)'; return ''; }
  if (k === 'habilidades') { const c = crCla(); const n = c ? c.habilidades.n : 0; if (cr.habilidades.length !== n) return `Elige ${n} habilidad${n === 1 ? '' : 'es'} de tu clase`; if (habEspecieOpciones() && !cr.habEspecie) return 'Elige la habilidad que te da tu especie'; return faltaEleccion(eleccionesCr(), cr.elec); }
  if (k === 'conjuros') { const l = lanzadorCr(); if (!l) return ''; if (!catalogoConj) return 'Cargando conjuros…'; if (cr.trucos.length !== l.trucos) return `Elige ${l.trucos} truco${l.trucos === 1 ? '' : 's'}`; if (cr.conjuros.length !== nConjuros1()) return `Elige ${nConjuros1()} conjuro${nConjuros1() === 1 ? '' : 's'} de nivel 1`; return ''; }
  if (k === 'identidad') { if (!cr.id.nombre.trim()) return 'Ponle nombre'; if (!pin4(cr.id.pin)) return 'El PIN debe tener 4 números'; if (pinOcupado(cr.id.pin, cr.solicitud)) return 'Ese PIN ya lo usa otro personaje'; return ''; }
  return '';
}
const pinOcupado = (pin, excepto) => pinReservado(pin) || listaPj().some(([, p]) => p.ficha.pin === pin) || Object.entries(E.solicitudes || {}).some(([k, s]) => k !== excepto && s && s.ficha && s.ficha.pin === pin);

// Convierte un texto de equipo inicial («cota de malla, 8 jabalinas, … y 4 po») en objetos del inventario y monedas
function equipoDesdeTexto(texto, claseNombre) {
  const objetos = []; const monedas = {};
  const armas = [...ARMAS].sort((a, b) => b.nombre.length - a.nombre.length);
  const armaduras = [...ARMADURAS].sort((a, b) => b.nombre.length - a.nombre.length);
  let armEquipada = false; let escEquipado = false;
  for (const parte of String(texto || '').split(/,\s*|\s+y\s+(?=\d|[a-záéíóúñ])/i).map((x) => x.trim()).filter(Boolean)) {
    const mon = parte.match(/^(\d+)\s*(pc|pp|pe|po|ppt)$/i);
    if (mon) { monedas[mon[2].toLowerCase()] = (monedas[mon[2].toLowerCase()] || 0) + +mon[1]; continue; }
    const m = parte.match(/^(\d+)\s+(.*)$/); const cant = m ? +m[1] : 1; const nombre = (m ? m[2] : parte).trim(); const t = norm(nombre);
    const arma = armas.find((a) => t.startsWith(norm(a.nombre)));
    const armd = armaduras.find((a) => t.startsWith(norm(a.nombre)));
    if (arma) objetos.push({ nombre: arma.nombre, clase: 'arma', cantidad: cant, equipado: true, magia: 0, ref: arma.nombre, dado: arma.dado, tipo: arma.tipo, dist: arma.dist, sutil: arma.sutil, ligera: arma.ligera, versatil: arma.versatil, arrojadiza: arma.arrojadiza, props: arma.props, maestria: arma.maestria, competente: competenteCon(claseNombre, arma), extra: '' });
    else if (armd && armd.tipo === 'escudo') { objetos.push({ nombre: 'Escudo', clase: 'escudo', cantidad: 1, equipado: !escEquipado, magia: 0, ref: 'Escudo' }); escEquipado = true; }
    else if (armd) { objetos.push({ nombre: armd.nombre, clase: 'armadura', cantidad: 1, equipado: !armEquipada, magia: 0, ref: armd.nombre, base: armd.base, des: armd.des, tipoArm: armd.tipo, sigilo: !!armd.sigilo, fuerza: armd.fuerza || '' }); armEquipada = true; }
    else objetos.push({ nombre: nombre.charAt(0).toUpperCase() + nombre.slice(1), clase: 'objeto', cantidad: cant, equipado: false, magia: 0, bonoCA: 0, nota: '' });
  }
  return { objetos, monedas };
}
const textoEquipo = (lista, letra) => ((lista || []).find((e) => e.letra === letra) || (lista || [])[0] || { texto: '' }).texto;

function descripcionRetrato(cr = ui.cr) {
  const a = cr.ap; const e = crEsp(); const op = cr.opcionEspecie;
  const quien = [a.sexo, cr.especie ? cr.especie.toLowerCase() : '', op && e && e.tituloOpciones ? `(${op.toLowerCase()})` : op ? `(${op.toLowerCase()})` : '', cr.clase ? cr.clase.toLowerCase() : ''].filter(Boolean).join(' ');
  const det = [a.edad && `edad: ${a.edad}`, a.altura && `altura: ${a.altura}`, a.complexion && `complexión: ${a.complexion}`, a.piel && `piel: ${a.piel}`, a.pelo && `cabello: ${a.pelo}`, a.ojos && `ojos: ${a.ojos}`, a.rasgos && `rasgos distintivos: ${a.rasgos}`, a.ropa && `vestimenta: ${a.ropa}`, a.expresion && `expresión: ${a.expresion}`].filter(Boolean);
  return `Retrato de un personaje de un juego de rol de fantasía medieval: ${quien || 'aventurero'}${cr.id.nombre ? `, llamado ${cr.id.nombre}` : ''}.${det.length ? ' ' + det.join('; ') + '.' : ''} Estilo: ${a.estilo || 'pintura de fantasía'}. Plano de busto, mirando hacia el espectador, fondo sencillo y oscuro, iluminación dramática, sin texto ni marco. Formato cuadrado.`;
}

// «Linajes elementales» → «Linaje elemental»
const enSingular = (t) => t.split(' ').map((w) => w.replace(/([lrnd])es$/, '$1').replace(/s$/, '')).join(' ');

// Ficha y estado finales a partir del asistente
function construirPersonaje(cr = ui.cr) {
  const c = crCla(); const e = crEsp(); const t = crTra(); const at = atributosFinales(cr); const m = (a) => modDeValor(at[a]);
  const comp = 2; const lan = c && c.lanzador;
  const op = ((e && e.opciones) || []).find((o) => o.nombre === cr.opcionEspecie) || null;
  const habs = habsDelCreador(); const elecs = eleccionesCr(); const elec = (k) => { const x = elecs.find((y) => y.k === k); return x ? elegidas(cr.elec, x) : []; };
  const doteHumano = elec('dote')[0]; const estilo = elec('estilo')[0]; const pericia = elec('pericia'); const maestrias = elec('maestria'); const infoDote = doteHumano ? dotesOrigen().get(doteHumano) || {} : {};
  const rasgos = [
    ...(e ? (e.rasgos || []).map((r) => ({ nombre: r.nombre, texto: r.texto })) : []),
    ...(cr.opcionEspecie ? [{ nombre: `${e && e.tituloOpciones ? enSingular(e.tituloOpciones) : 'Linaje'}: ${cr.opcionEspecie}`, texto: (op && op.texto) || '' }] : []),
    ...(c ? c.rasgos.filter((r) => r.nombre !== 'Lanzamiento de conjuros').map((r) => ({ nombre: r.nombre, texto: r.texto })) : []),
    ...(t && t.dote ? [{ nombre: `Dote: ${t.dote}`, texto: t.doteTexto || 'Dote de origen de tu trasfondo (consulta el capítulo «Dotes» en Reglas).' }] : []),
    ...(doteHumano && !(t && t.dote === doteHumano) ? [{ nombre: `Dote: ${doteHumano}`, texto: infoDote.texto || '' }] : []),
    ...(estilo ? [{ nombre: `Dote: ${estilo}`, texto: (estilosDeCombate().find((d) => d.nombre === estilo) || {}).texto || '' }] : []),
  ];
  const pv = (c ? c.dado : 8) + m('CON') + pvExtraPorNivel(rasgos);
  const caparazon = tieneRasgo(rasgos, CAPARAZON);
  const caClase = c && c.nombre === 'Bárbaro' ? 10 + m('DES') + m('CON') : c && c.nombre === 'Monje' ? 10 + m('DES') + m('SAB') : 0;
  const caBase = caparazon ? Math.max(CA_CAPARAZON, caClase) : caClase;
  const recursos = [...((e && e.recursos) || []), ...((t && t.recursos) || []), ...(infoDote.recursos || [])].map((r) => ({ ...r }));
  if (c && c.nombre === 'Bárbaro') recursos.push({ id: 'furia', nombre: 'Furia', max: +((c.nivel1 || {})['N.º de furias']) || 2, recarga: 'largo', detalle: `Daño por furia ${(c.nivel1 || {})['Daño por furia'] || '+2'}` });
  if (c && c.nombre === 'Guerrero') recursos.push({ id: 'tomar-aliento', nombre: 'Tomar aliento', max: +((c.nivel1 || {})['Tomar aliento']) || 2, recarga: 'corto', detalle: 'Recuperas 1d10 + nivel PV' });
  if (c && c.nombre === 'Paladín') recursos.push({ id: 'imponer-manos', nombre: 'Imponer las manos', max: 5, recarga: 'largo', detalle: 'Reserva de PV para curar' });
  if (c && c.nombre === 'Bardo') recursos.push({ id: 'inspiracion', nombre: 'Inspiración bárdica', max: Math.max(1, m('CAR')), recarga: 'largo', detalle: `Dado ${(c.nivel1 || {})['Dado bárdico'] || 'd6'}` });
  const apariencia = [cr.ap.edad && `Edad: ${cr.ap.edad}`, cr.ap.altura && `Altura: ${cr.ap.altura}`, cr.ap.complexion && `Complexión: ${cr.ap.complexion}`, cr.ap.piel && `Piel: ${cr.ap.piel}`, cr.ap.pelo && `Cabello: ${cr.ap.pelo}`, cr.ap.ojos && `Ojos: ${cr.ap.ojos}`, cr.ap.rasgos && `Rasgos: ${cr.ap.rasgos}`, cr.ap.ropa && `Vestimenta: ${cr.ap.ropa}`].filter(Boolean).join('. ');
  const usados = listaPj().map(([, p]) => p.ficha.color);
  const ficha = {
    ...fichaVacia(cr.id.color || COLORES.find((x) => !usados.includes(x)) || COLORES[0]),
    nombre: cr.id.nombre.trim(), epiteto: cr.id.epiteto.trim(), raza: [cr.especie, cr.opcionEspecie].filter(Boolean).join(' · '), clase: cr.clase, subclase: '', nivel: 1,
    edad: cr.ap.edad, genero: cr.ap.sexo, alineamiento: cr.id.alineamiento, fe: cr.id.fe || '', origen: cr.trasfondo, pin: cr.id.pin,
    pvMax: Math.max(1, pv), ca: caBase || 10 + m('DES'), caNota: caparazon && caBase === CA_CAPARAZON ? 'Caparazón' : '', caBase: caBase || '',
    velocidad: (op && (op.velocidad || ((op.texto || '').match(/Tu velocidad (?:aumenta a|es de) (\d+(?:,\d+)? m)/) || [])[1])) || (e && e.velocidad) || '9 m', iniciativa: conSigno(m('DES') + (compEnIni(rasgos) ? comp : 0)), competencia: '+2',
    cd: lan ? String(8 + comp + m(lan.aptitud)) : '', ataqueConjuro: lan ? conSigno(comp + m(lan.aptitud)) : '',
    atributos: at, espacios: lan && lan.espacios ? { n1: lan.espacios } : {},
    salvaciones: (c ? c.salvaciones : []).map((a) => ({ nombre: NOMBRE_ATRIBUTO[a], valor: conSigno(m(a) + comp) })),
    habilidades: habs.map((h) => ({ nombre: h, valor: conSigno(m(ATR_HAB[h]) + comp * (pericia.includes(h) ? 2 : 1)) })),
    ataques: [], trucos: [], conjuros: [], rasgos, recursos, equipo: [], hitos: [], maestrias,
    apariencia, personalidad: cr.id.personalidad, historia: cr.id.historia, objetivo: cr.id.objetivo, cita: cr.id.cita, orden: Date.now(),
  };
  const eqC = equipoDesdeTexto(textoEquipo(c && c.equipo, cr.equipoClase), cr.clase);
  const eqT = equipoDesdeTexto(textoEquipo(t && t.equipo, cr.equipoTrasfondo), cr.clase);
  const objetos = {}; let i = 0;
  for (const o of [...eqC.objetos, ...eqT.objetos]) { if (o.clase === 'armadura' && caparazon) o.equipado = false; if (o.clase === 'armadura' && Object.values(objetos).some((x) => x.clase === 'armadura' && x.equipado)) o.equipado = false; if (o.clase === 'escudo' && Object.values(objetos).some((x) => x.clase === 'escudo' && x.equipado)) o.equipado = false; objetos[`o${Date.now().toString(36)}${i}`] = { ...o, orden: Date.now() + i }; i++; }
  const monedas = {}; for (const mo of [eqC.monedas, eqT.monedas]) for (const [k, v] of Object.entries(mo)) monedas[k] = (monedas[k] || 0) + v;
  const libro = {}; i = 0;
  for (const nombre of [...cr.trucos, ...cr.conjuros]) { const cj = (catalogoConj || []).find((x) => x.nombre === nombre); if (!cj) continue; const { clases, ...copia } = cj; libro[`cj${Date.now().toString(36)}${i}`] = { ...copia, orden: Date.now() + i }; i++; }
  const estado = { pv: ficha.pvMax, oro: monedas.po || 0, monedas, objetos, libro, notas: '' };
  return { ficha, estado };
}

/* ---------- pasos ---------- */
const tarjetaOpcion = (tipo, x, elegido, accion, extra = '') => `<button type="button" class="cr-carta${elegido ? ' elegida' : ''}" data-accion="${accion}" data-n="${esc(x.nombre)}" aria-pressed="${elegido}">
  ${ilustracion(claveOp(tipo, x), x.nombre)}<span class="cr-carta-txt"><b>${esc(x.nombre)}</b>${x.propio ? ' <span class="chip">De tu mundo</span>' : ''}<small>${esc(x.resumen || RESUMEN_OPCION[`${tipo}:${x.nombre}`] || x.descripcion || '')}</small>${extra}</span></button>`;

function pasoEspecie() {
  const e = crEsp(); const lista = especiesCr();
  return `<p class="cr-guia">Tu especie define cómo es tu cuerpo y qué dones trae de nacimiento. ${infoRegla('concepto', 'Especie')}</p>
  <div class="cr-cartas">${lista.map((x) => tarjetaOpcion('e', x, ui.cr.especie === x.nombre, 'cr-especie', `<small class="tenue">${esc([x.tamano ? x.tamano.split('(')[0].trim() : '', x.velocidad].filter(Boolean).join(' · '))}</small>`)).join('')}</div>
  ${e ? `<section class="cr-detalle">${ilustracion(claveOp('e', e), e.nombre, 'cr-ilu grande')}<div><h3>${esc(e.nombre)}</h3><p class="tenue" style="margin:0 0 6px">${esc([e.tipo, e.tamano, e.velocidad && 'Velocidad ' + e.velocidad].filter(Boolean).join(' · '))}</p>
    ${e.descripcion ? `<p>${esc(e.descripcion)}</p>` : ''}${(e.rasgos || []).map((r) => `<div class="rasgo"><b>${esc(r.nombre)}</b><p>${esc(r.texto)}</p></div>`).join('')}
    ${(e.opciones || []).length ? `<p class="sub">${esc(e.tituloOpciones || 'Elige uno')}</p><div class="cr-opciones">${e.opciones.map((o) => `<button type="button" class="cr-op${ui.cr.opcionEspecie === o.nombre ? ' elegida' : ''}" data-accion="cr-opesp" data-n="${esc(o.nombre)}" aria-pressed="${ui.cr.opcionEspecie === o.nombre}"><b>${esc(o.nombre)}</b>${o.texto ? textoMas(o.texto, 220, `esp:${e.nombre}:${o.nombre}`) : ''}</button>`).join('')}</div>` : ''}</div></section>` : ''}`;
}
function pasoClase() {
  const c = crCla();
  return `<p class="cr-guia">Tu clase es tu oficio de aventurero: cómo peleas y qué sabes hacer.</p>
  <div class="cr-cartas">${datosCreador.clases.map((x) => tarjetaOpcion('c', x, ui.cr.clase === x.nombre, 'cr-clase', `<small class="tenue">d${x.dado} · ${esc(x.principal)}${x.lanzador ? ' · magia' : ''}</small>`)).join('')}</div>
  ${c ? `<section class="cr-detalle">${ilustracion(claveOp('c', c), c.nombre, 'cr-ilu grande')}<div><h3>${esc(c.nombre)}</h3>
    <ul class="lista"><li><span>Característica principal</span><span class="val">${esc(c.principal)}</span></li><li><span>Puntos de golpe</span><span class="val">d${c.dado} por nivel</span></li><li><span>Salvaciones ${infoRegla('concepto', 'Tirada de salvación')}</span><span class="val">${c.salvaciones.map((a) => NOMBRE_ATRIBUTO[a]).join(', ')}</span></li><li><span>Armas</span><span class="val">${esc(c.armas)}</span></li><li><span>Armaduras</span><span class="val">${esc(c.armaduras)}</span></li>${c.lanzador ? `<li><span>Magia</span><span class="val">${NOMBRE_ATRIBUTO[c.lanzador.aptitud] || ''}${c.lanzador.trucos ? ` · ${c.lanzador.trucos} trucos` : ''} · ${c.lanzador.espacios} espacio${c.lanzador.espacios === 1 ? '' : 's'}</span></li>` : ''}</ul>
    <p class="sub">Rasgos de nivel 1 ${infoRegla('concepto', 'Rasgo')}</p>${c.rasgos.map((r) => `<details class="pl-perfil"><summary>${esc(r.nombre)}</summary><p class="conj-texto">${esc(r.texto)}</p></details>`).join('')}
    ${subclasesDe(c.nombre).length ? `<p class="sub">Tu camino en el nivel ${nivelSubclase(c)}</p><p class="tenue" style="margin:0 0 6px;font-size:14px">Al llegar a ese nivel eliges una de estas subclases. No hace falta decidirlo ahora.</p><ul class="lista sub-avance">${subclasesDe(c.nombre).map((x) => `<li><span><b>${esc(x.nombre)}</b><small class="tenue">${esc(x.resumen || x.lema || '')}</small></span></li>`).join('')}</ul>` : ''}</div></section>` : ''}`;
}
function pasoTrasfondo() {
  const t = crTra();
  return `<p class="cr-guia">Tu trasfondo es lo que hacías antes de la aventura: sube tus atributos y te da habilidades, una dote y equipo. ${infoRegla('concepto', 'Trasfondo')}</p>
  <div class="cr-cartas">${trasfondosCr().map((x) => tarjetaOpcion('t', x, ui.cr.trasfondo === x.nombre, 'cr-trasfondo', `<small class="tenue">${(x.atributos || []).join(' · ')}</small>`)).join('')}</div>
  ${t ? `<section class="cr-detalle">${ilustracion(claveOp('t', t), t.nombre, 'cr-ilu grande')}<div><h3>${esc(t.nombre)}</h3>${t.descripcion ? `<p>${esc(t.descripcion)}</p>` : ''}
    <ul class="lista"><li><span>Atributos que sube</span><span class="val">${(t.atributos || []).map((a) => NOMBRE_ATRIBUTO[a]).join(', ')}</span></li><li><span>Habilidades ${infoRegla('concepto', 'Habilidad')}</span><span class="val">${(t.habilidades || []).map(enlaceHab).join(', ')}</span></li>${t.dote ? `<li><span>Dote ${infoRegla('concepto', 'Dote')}</span><span class="val">${enlaceRegla('dote', t.dote, 'cr')}</span></li>` : ''}${t.herramienta ? `<li><span>Herramienta</span><span class="val">${esc(t.herramienta)}</span></li>` : ''}</ul>${t.doteTexto ? `<div class="rasgo"><b>Dote: ${esc(t.dote)}</b><p>${esc(t.doteTexto)}</p></div>` : ''}</div></section>` : ''}`;
}
function pasoAtributos() {
  const cr = ui.cr; const c = crCla(); const t = crTra(); const g = puntosGastados(); const fin = atributosFinales(); const b = bonosTrasfondo();
  const principal = c ? (c.principal.match(/Fuerza|Destreza|Constitución|Inteligencia|Sabiduría|Carisma/g) || []).map((w) => Object.entries(NOMBRE_ATRIBUTO).find(([, n]) => n === w)?.[0]) : [];
  return `<p class="cr-guia">Tienes <b>27 puntos</b> para repartir. Cada atributo empieza en 8 y llega hasta 15; los valores altos cuestan más. Después tu trasfondo suma sus bonos.</p>
  <div class="cr-puntos${g > 27 ? ' pasado' : ''}"><span>Puntos usados</span><b class="num">${g} / 27</b><span class="cr-barra"><span style="width:${Math.min(100, (g / 27) * 100)}%"></span></span>${c && c.estandar && Object.keys(c.estandar).length ? `<button type="button" class="btn btn-peq" data-accion="cr-sugerido">Usar el reparto sugerido para ${esc(c.nombre)}</button>` : ''}</div>
  <div class="cr-atributos">${ATRIBUTOS.map((a) => { const v = cr.base[a]; const sig = COSTE_PUNTOS[v + 1]; return `<div class="cr-atr${principal.includes(a) ? ' principal' : ''}">
    <span class="cr-atr-nom">${NOMBRE_ATRIBUTO[a]}${principal.includes(a) ? ' <small>principal</small>' : ''}</span>
    <span class="fila" style="gap:6px;flex-wrap:nowrap"><button type="button" class="btn btn-red btn-peq" data-accion="cr-atr" data-a="${a}" data-d="-1" ${v <= 8 ? 'disabled' : ''} aria-label="Bajar ${NOMBRE_ATRIBUTO[a]}">−</button><b class="num cr-atr-base">${v}</b><button type="button" class="btn btn-red btn-peq" data-accion="cr-atr" data-a="${a}" data-d="1" ${v >= 15 || g - COSTE_PUNTOS[v] + (sig ?? 99) > 27 ? 'disabled' : ''} aria-label="Subir ${NOMBRE_ATRIBUTO[a]}">+</button></span>
    <span class="cr-atr-fin">${b[a] ? `<span class="chip resuelto">+${b[a]}</span>` : ''} <b class="num">${fin[a]}</b> <small class="num">(${conSigno(modDeValor(fin[a]))})</small></span></div>`; }).join('')}</div>
  ${t ? `<p class="sub" style="margin-top:14px">Bonos de tu trasfondo (${esc(t.nombre)}: ${(t.atributos || []).map((a) => NOMBRE_ATRIBUTO[a]).join(', ')})</p>
  <div class="seg seg-peq" role="group">${[['21', '+2 a uno y +1 a otro'], ['111', '+1 a los tres']].map(([k, tx]) => `<button type="button" aria-pressed="${cr.bonoModo === k}" data-accion="cr-bonomodo" data-m="${k}">${tx}</button>`).join('')}</div>
  ${cr.bonoModo === '21' ? `<div class="form-grid dos" style="margin-top:8px"><div><label class="etq" for="cr-bono2">+2 a</label><select class="campo" id="cr-bono2" data-cambio="cr-bono" data-b="bono2"><option value="">Elige</option>${(t.atributos || []).map((a) => `<option value="${a}"${cr.bono2 === a ? ' selected' : ''}>${NOMBRE_ATRIBUTO[a]}</option>`).join('')}</select></div><div><label class="etq" for="cr-bono1">+1 a</label><select class="campo" id="cr-bono1" data-cambio="cr-bono" data-b="bono1"><option value="">Elige</option>${(t.atributos || []).filter((a) => a !== cr.bono2).map((a) => `<option value="${a}"${cr.bono1 === a ? ' selected' : ''}>${NOMBRE_ATRIBUTO[a]}</option>`).join('')}</select></div></div>` : ''}` : ''}`;
}
function pasoHabilidades() {
  const cr = ui.cr; const c = crCla(); const delTras = habilidadesTrasfondo(); const deEsp = habilidadesEspecie().filter((h) => !delTras.includes(h)); const fijas = habilidadesFijas(); const op = opcionesHabClase(); const fin = atributosFinales(); const n = c ? c.habilidades.n : 0;
  const extra = habEspecieOpciones();
  const fila = (h, marcado, accion, deshab, nota) => `<label class="cr-hab${marcado ? ' marcada' : ''}${deshab ? ' fija' : ''}"><input type="checkbox"${marcado ? ' checked' : ''}${deshab ? ' disabled' : ''} data-accion="${accion}" data-h="${esc(h)}"> <span>${esc(h)}</span><small class="tenue">${ATR_HAB[h]} ${conSigno(modDeValor(fin[ATR_HAB[h]]) + (marcado ? 2 : 0))}${nota ? ` · ${nota}` : ''}</small>${infoRegla('hab', h)}</label>`;
  return `<p class="cr-guia">Las habilidades en las que eres competente suman +2 a tus pruebas. Tu trasfondo ya te da algunas; tu clase te deja elegir <b>${n}</b>.</p>
  ${delTras.length ? `<p class="sub">De tu trasfondo</p><div class="cr-habs">${delTras.map((h) => fila(h, true, '', true, 'trasfondo')).join('')}</div>` : ''}
  ${deEsp.length ? `<p class="sub">De tu especie</p><div class="cr-habs">${deEsp.map((h) => fila(h, true, '', true, 'especie')).join('')}</div>` : ''}
  <p class="sub">De tu clase <span class="tenue">(${cr.habilidades.length} de ${n})</span></p>
  <div class="cr-habs">${op.filter((h) => !fijas.includes(h)).map((h) => fila(h, cr.habilidades.includes(h), 'cr-hab', !cr.habilidades.includes(h) && cr.habilidades.length >= n)).join('')}</div>
  ${extra ? `<p class="sub">De tu especie</p><div class="cr-habs">${extra.filter((h) => !fijas.includes(h) && !cr.habilidades.includes(h)).map((h) => `<label class="cr-hab${cr.habEspecie === h ? ' marcada' : ''}"><input type="radio" name="cr-habesp"${cr.habEspecie === h ? ' checked' : ''} data-accion="cr-habesp" data-h="${esc(h)}"> <span>${esc(h)}</span><small class="tenue">${ATR_HAB[h]}</small>${infoRegla('hab', h)}</label>`).join('')}</div>` : ''}
  ${htmlElecciones(eleccionesCr(), cr.elec, 'cr-elec')}`;
}
function pasoEquipo() {
  const cr = ui.cr; const c = crCla(); const t = crTra();
  const bloque = (titulo, lista, campo) => (lista || []).length ? `<p class="sub">${titulo}</p><div class="cr-opciones">${lista.map((e) => { const eq = equipoDesdeTexto(e.texto, cr.clase); return `<button type="button" class="cr-op${cr[campo] === e.letra ? ' elegida' : ''}" data-accion="cr-equipo" data-c="${campo}" data-l="${e.letra}" aria-pressed="${cr[campo] === e.letra}"><b>Opción ${e.letra}</b><small>${esc(e.texto)}</small>${eq.objetos.some((o) => o.clase !== 'objeto') ? `<small class="cr-eq-tags">${eq.objetos.filter((o) => o.clase !== 'objeto').map((o) => `<span class="chip">${esc(o.nombre)}${o.cantidad > 1 ? ' ×' + o.cantidad : ''}</span>`).join(' ')}</small>` : ''}</button>`; }).join('')}</div>` : '';
  return `<p class="cr-guia">Elige con qué empiezas. Las armas y armaduras entran a tu inventario ya equipadas, con sus bonos calculados; el oro va a tus monedas.</p>
  ${bloque(`Equipo de ${esc(cr.clase)}`, c && c.equipo, 'equipoClase')}${bloque(`Equipo de ${esc(cr.trasfondo)}`, t && t.equipo, 'equipoTrasfondo')}
  ${!(c && c.equipo.length) && !(t && (t.equipo || []).length) ? '<p class="tenue">Sin equipo inicial definido.</p>' : ''}`;
}
function pasoConjuros() {
  const cr = ui.cr; const l = lanzadorCr(); if (!catalogoConj) { cargarCatalogoConj(); return '<p class="tenue">Cargando los conjuros…</p>'; }
  const cla = norm(cr.clase);
  const deClase = catalogoConj.filter((x) => (x.clases || []).some((k) => norm(k) === cla));
  const lista = (nivel, sel, max, accion) => `<div class="cr-conjs">${deClase.filter((x) => x.nivel === nivel).map((x) => { const m = sel.includes(x.nombre); return `<label class="cr-conj${m ? ' marcada' : ''}"><input type="checkbox"${m ? ' checked' : ''}${!m && sel.length >= max ? ' disabled' : ''} data-accion="${accion}" data-n="${esc(x.nombre)}"> <span><b>${esc(x.nombre)}</b>${x.conc ? ' <span class="chip conc">◈</span>' : ''}<small>${esc([x.escuela, x.tiempo, x.alcance, x.dano ? `${x.dano} ${x.tipo}` : x.cura ? `cura ${x.cura}` : ''].filter(Boolean).join(' · '))}</small>${textoMas(x.texto, 160, `conj:${x.nombre}`, 'tenue')}</span>${infoRegla('conj', x.nombre)}</label>`; }).join('')}</div>`;
  return `<p class="cr-guia">Elige tu magia inicial. Tu aptitud mágica es <b>${NOMBRE_ATRIBUTO[l.aptitud] || ''}</b>. Más adelante el DM te irá dando conjuros nuevos.</p>
  ${l.trucos ? `<p class="sub">Trucos <span class="tenue">(${cr.trucos.length} de ${l.trucos}, se lanzan sin gastar espacios)</span> ${infoRegla('concepto', 'Truco')}</p>${lista(0, cr.trucos, l.trucos, 'cr-truco')}` : ''}
  <p class="sub">Conjuros de nivel 1 <span class="tenue">(${cr.conjuros.length} de ${nConjuros1()}${cr.clase === 'Mago' ? ', los de tu libro' : ''})</span></p>${lista(1, cr.conjuros, nConjuros1(), 'cr-conj')}`;
}
function pasoApariencia() {
  const a = ui.cr.ap;
  const campo = (k, etq, ph) => `<div><label class="etq" for="cra-${k}">${etq}</label><input class="campo" style="width:100%" id="cra-${k}" data-cr="ap.${k}" placeholder="${esc(ph)}" value="${esc(a[k] || '')}"></div>`;
  const estilos = ['Pintura de fantasía', 'Óleo clásico', 'Acuarela', 'Ilustración de cómic', 'Arte de videojuego', 'Boceto a tinta'];
  return `<p class="cr-guia">Describe cómo se ve. Con esto la app arma una descripción para que ChatGPT (u otra IA de imágenes) dibuje tu retrato; luego lo subes aquí.</p>
  <div class="form-grid dos">
    <div><label class="etq" for="cra-sexo">Sexo</label><select class="campo" style="width:100%" id="cra-sexo" data-cr="ap.sexo">${['', 'Mujer', 'Hombre', 'No binario', 'Otro'].map((x) => `<option value="${x}"${a.sexo === x ? ' selected' : ''}>${x || 'Elige'}</option>`).join('')}</select></div>
    ${campo('edad', 'Edad', 'Ej. 27 años, joven, anciano')}${campo('altura', 'Altura', 'Ej. 1,80 m')}${campo('complexion', 'Complexión', 'Ej. atlética, delgada, robusta')}
    ${campo('piel', 'Piel', 'Ej. morena, escamas cobrizas, gris azulada')}${campo('pelo', 'Cabello', 'Ej. largo, negro y trenzado')}${campo('ojos', 'Ojos', 'Ej. dorados, sin pupila')}
    ${campo('rasgos', 'Rasgos distintivos', 'Ej. cicatriz en la ceja, cuernos curvos, tatuajes')}${campo('ropa', 'Vestimenta', 'Ej. capa verde gastada, armadura de cuero')}${campo('expresion', 'Expresión', 'Ej. desafiante, serena, burlona')}
    <div><label class="etq" for="cra-estilo">Estilo del retrato</label><select class="campo" style="width:100%" id="cra-estilo" data-cr="ap.estilo">${estilos.map((x) => `<option${a.estilo === x ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
  </div>
  <div class="cr-prompt"><p class="sub" style="margin-top:0">Descripción para ChatGPT</p><textarea class="campo" id="cr-prompt" readonly>${esc(descripcionRetrato())}</textarea>
    <div class="fila"><button type="button" class="btn btn-peq btn-oro" data-accion="cr-copiar">Copiar descripción</button><span class="tenue" style="font-size:14px">Pégala en ChatGPT y pídele «genera esta imagen».</span></div></div>
  <div class="cr-retrato">${ui.cr.retratoSrc ? `<img src="${ui.cr.retratoSrc}" alt="Retrato">` : `<span class="cr-retrato-vacio">${ilustracion(claveOp('c', crCla() || { nombre: '' }), ui.cr.clase, 'cr-ilu')}</span>`}
    <div><label class="etq" for="cr-retrato-archivo">Subir el retrato</label><input class="campo" type="file" id="cr-retrato-archivo" accept="image/*" data-cambio="cr-retrato">${ui.cr.retratoSrc ? '<button type="button" class="btn btn-peq" data-accion="cr-sin-retrato" style="margin-top:6px">Quitar</button>' : '<p class="ayuda" style="margin:4px 0 0">Opcional: también se puede agregar después.</p>'}</div></div>`;
}
function pasoIdentidad() {
  const d = ui.cr.id;
  const campo = (k, etq, ph, extra = '') => `<div><label class="etq" for="cri-${k}">${etq}</label><input class="campo" style="width:100%" id="cri-${k}" data-cr="id.${k}" placeholder="${esc(ph)}" value="${esc(d[k] || '')}" ${extra}></div>`;
  const area = (k, etq, ph) => `<div style="grid-column:1/-1"><label class="etq" for="cri-${k}">${etq}</label><textarea class="campo" id="cri-${k}" data-cr="id.${k}" placeholder="${esc(ph)}" style="min-height:80px">${esc(d[k] || '')}</textarea></div>`;
  return `<p class="cr-guia">¿Quién es? Esto lo verá el grupo en la mesa (menos el PIN).</p>
  <div class="form-grid dos">
    ${campo('nombre', 'Nombre *', 'Ej. Laila')}${campo('epiteto', 'Epíteto', 'Ej. La sombra de Karath')}
    <div><label class="etq" for="cri-alineamiento">Alineamiento</label><select class="campo" style="width:100%" id="cri-alineamiento" data-cr="id.alineamiento"><option value="">Sin definir</option>${ALINEAMIENTOS.map((x) => `<option${d.alineamiento === x ? ' selected' : ''}>${x}</option>`).join('')}</select></div>
    ${campo('pin', 'PIN de 4 números * (solo tú lo sabes)', '1234', 'inputmode="numeric" maxlength="4" autocomplete="off"')}
    ${area('personalidad', 'Personalidad', '¿Cómo se comporta? ¿Qué le gusta y qué detesta?')}${campo('cita', 'Frase', 'Una frase que lo defina')}
    ${area('historia', 'Historia', 'De dónde viene y qué lo trajo hasta aquí')}
  </div>
  <div style="margin-top:10px"><span class="etq">Color en la mesa</span><div class="colores" role="radiogroup">${COLORES.map((c) => `<button type="button" class="color${d.color === c ? ' activo' : ''}" style="--c:${c}" role="radio" aria-checked="${d.color === c}" aria-label="Color ${c}" data-accion="cr-color" data-c="${c}"></button>`).join('')}</div></div>`;
}
/* Fe o patrón: ficha.fe guarda el id (js/panteon.js). Siempre es opcional y no cambia ningún número. */
const esBrujo = (f) => esClase(f, /^bruj/); const esClerigo = (f) => esClase(f, /^clerig/);
const chipFe = (id) => { const x = fePorId(id); return x ? `<button type="button" class="fe-chip" style="--c:${x.color}" ${datosRegla('dios', x.id)}>${caraFe(x.id)}<span><small>${x.tipo ? 'Patrón' : 'Fe'}</small>${esc(x.nombre)}, ${esc(x.titulo.replace(/^(La|El) /, (t) => t.toLowerCase()))}</span>${simboloFe(x.id)}</button>` : ''; };
function htmlEligeFe(f, accion, de = '') {
  const brujo = esBrujo(f); const clerigo = esClerigo(f); const suya = (brujo || clerigo) && feDeSubclase(f.subclase);
  const op = (x) => `<div class="fe-op" style="--c:${x.color}"><button type="button" class="cr-carta${f.fe === x.id ? ' elegida' : ''}" data-accion="${accion}" data-n="${x.id}"${de} aria-pressed="${f.fe === x.id}">${caraFe(x.id)}<span class="cr-carta-txt"><b>${esc(x.nombre)}</b><small>${esc(x.titulo)}</small><small class="tenue">${esc(x.tipo || `${x.dominios.join(' y ')} · ${x.temas}`)}</small>${suya === x ? '<small class="fe-suya">Va con tu subclase</small>' : ''}</span></button><button type="button" class="rl-i" ${datosRegla('dios', x.id)} aria-label="Leer la carta de ${esc(x.nombre)}" title="Leer su carta"><span aria-hidden="true">i</span></button></div>`;
  const grupo = (titulo, ayuda, l) => (l.length ? `<p class="sub">${titulo}</p>${ayuda ? `<p class="tenue fe-ayuda">${ayuda}</p>` : ''}<div class="cr-cartas">${l.map(op).join('')}</div>` : '');
  const conSub = DIOSES_FE.filter((x) => x.sub); const sinSub = DIOSES_FE.filter((x) => !x.sub);
  const ninguna = f.fe ? `<div class="fila fe-ninguna"><button type="button" class="btn btn-peq" data-accion="${accion}" data-n=""${de}>Quitar lo elegido</button></div>` : '';
  const cuerpo = brujo ? grupo('Patrones', 'Con ellos no se reza: se negocia. Tu subclase de brujo (nivel 3) dice con cuál hiciste el pacto.', PATRONES_FE) + grupo('O una deidad', '', DIOSES_FE)
    : clerigo ? grupo('Con dominio para tu subclase', 'En el nivel 3 eliges tu dominio. Estos cuatro tienen uno en las reglas.', conSub) + grupo('Otras deidades', 'También valen: habla con tu DM qué dominio le queda mejor.', sinSub)
      : grupo('Deidades', '', DIOSES_FE);
  return ninguna + cuerpo;
}
function pasoFe() {
  const f = { clase: ui.cr.clase, subclase: '', fe: ui.cr.id.fe };
  return `<p class="cr-guia">${esBrujo(f) ? '¿Con quién hiciste tu pacto?' : esClerigo(f) ? '¿A quién le rezas? De esa deidad viene tu magia.' : '¿A quién le reza tu personaje cuando tiene miedo?'} Es opcional y no cambia tus números. Con ⓘ lees su carta.</p>${htmlEligeFe(f, 'cr-fe')}`;
}
// Desde la ficha: para personajes que ya existen
function vistaFe(id) {
  const f = F(id);
  return `<section class="panel creador"><div class="fila-sep"><h2 class="panel-titulo" style="margin:0">${esBrujo(f) ? 'Patrón o fe' : 'Fe'} de ${esc(f.nombre)}</h2><button type="button" class="btn btn-peq" data-accion="fe-cerrar">Volver a la ficha</button></div>
    <p class="cr-guia" style="margin-top:12px">Es opcional y no cambia ningún número. Con ⓘ lees su carta.</p>${htmlEligeFe(f, 'fe-elegir', ` data-id="${esc(id)}"`)}</section>`;
}
/* Tu pasado: preguntas privadas (solo las ve el DM). Las personas, el hogar y el objeto llegan a la Historia sin revelar. */
const PASADO_VACIO = { hogar: '', hogarTxt: '', quiere: '', quiereTxt: '', busca: '', buscaTxt: '', objeto: '', objetoTxt: '', secreto: '', sacrificio: '', disfruta: '', noVer: '' };
const hayPasado = (pa) => !!pa && Object.values(pa).some((v) => String(v || '').trim());
function pasoPasado() {
  const a = ui.cr.pa; const d = ui.cr.id;
  const campo = (k, etq, ph, g = 'pa', v = a[k]) => `<div><label class="etq" for="crp-${k}">${etq}</label><input class="campo" style="width:100%" id="crp-${k}" data-cr="${g}.${k}" placeholder="${esc(ph)}" value="${esc(v || '')}"></div>`;
  const area = (k, etq, ph) => `<div><label class="etq" for="crp-${k}">${etq}</label><textarea class="campo" id="crp-${k}" data-cr="pa.${k}" placeholder="${esc(ph)}" style="min-height:64px">${esc(a[k] || '')}</textarea></div>`;
  const preg = (n, t, cuerpo) => `<div class="s0-preg"><p class="sub" style="margin:0 0 6px"><span class="num">${n}.</span> ${t}</p>${cuerpo}</div>`;
  return `<p class="cr-guia">Estas respuestas <b>solo las ve el DM</b>: con ellas teje tu historia en la campaña. Deja en blanco lo que todavía no sepas.</p>
  <div class="columna" style="gap:14px">
    ${preg(1, 'Tu hogar: ¿de dónde vienes y por qué te fuiste?', `<div class="form-grid dos">${campo('hogar', 'El lugar', 'Ej. Puerto Salobre')}${area('hogarTxt', 'Cómo es y por qué te fuiste', 'Huele a brea; me fui porque me buscaba la guardia')}</div>`)}
    ${preg(2, 'Alguien a quien quieres o le debes algo', `<div class="form-grid dos">${campo('quiere', 'Quién', 'Ej. Maela, mi hermana mayor')}${area('quiereTxt', 'Qué los une', 'Me crió; le debo la vida')}</div>`)}
    ${preg(3, 'Alguien que te está buscando', `<div class="form-grid dos">${campo('busca', 'Quién', 'Ej. El capitán Orvel')}${area('buscaTxt', 'Por qué', 'Le robé el sello del puerto')}</div>`)}
    ${preg(4, 'Un objeto que no venderías por nada', `<div class="form-grid dos">${campo('objeto', 'El objeto', 'Ej. Una brújula que no apunta al norte')}${area('objetoTxt', 'De dónde salió', 'Era de mi padre; apunta a algo, no sé a qué')}</div>`)}
    ${preg(5, 'Un secreto que nadie del grupo sabe', area('secreto', 'Tu secreto', 'Ej. No soy quien digo ser'))}
    ${preg(6, '¿Qué quieres lograr, y qué estarías dispuesto a sacrificar?', `<div class="form-grid dos">${campo('objetivo', 'Lo que quieres lograr (sale en tu ficha)', 'Ej. Limpiar el nombre de mi familia', 'id', d.objetivo)}${area('sacrificio', 'Lo que sacrificarías', 'Ej. Mi propia libertad')}</div>`)}
    ${preg(7, 'En la mesa', `<div class="form-grid dos">${area('disfruta', 'Lo que más disfrutas', 'Pelear, explorar, hablar e intrigar, resolver misterios…')}${area('noVer', 'Lo que no quieres ver en la partida', 'Temas que prefieres evitar')}</div>`)}
  </div>`;
}
// Texto para los secretos del DM (no lo ve el jugador)
function secretosDePasado(pa, objetivo) {
  if (!hayPasado(pa) && !objetivo) return '';
  const t = (x) => String(x || '').trim();
  const l = [];
  if (t(pa.secreto)) l.push(`Secreto: ${t(pa.secreto)}`);
  if (t(objetivo) || t(pa.sacrificio)) l.push(`Quiere: ${t(objetivo) || '—'}${t(pa.sacrificio) ? ` · Sacrificaría: ${t(pa.sacrificio)}` : ''}`);
  if (t(pa.hogar) || t(pa.hogarTxt)) l.push(`Hogar: ${[t(pa.hogar), t(pa.hogarTxt)].filter(Boolean).join(' — ')}`);
  if (t(pa.quiere)) l.push(`Quiere o le debe a: ${[t(pa.quiere), t(pa.quiereTxt)].filter(Boolean).join(' — ')}`);
  if (t(pa.busca)) l.push(`Lo busca: ${[t(pa.busca), t(pa.buscaTxt)].filter(Boolean).join(' — ')}`);
  if (t(pa.objeto)) l.push(`Objeto: ${[t(pa.objeto), t(pa.objetoTxt)].filter(Boolean).join(' — ')}`);
  if (t(pa.disfruta)) l.push(`En la mesa disfruta: ${t(pa.disfruta)}`);
  if (t(pa.noVer)) l.push(`No quiere ver: ${t(pa.noVer)}`);
  return l.join('\n');
}
// Hogar, personas y objeto → entradas de la Historia sin revelar, en el grupo «Pasado de <nombre>»
function entradasDePasado(u, pa, nombre) {
  if (!hayPasado(pa)) return 0;
  const t = (x) => String(x || '').trim();
  const lista = [];
  if (t(pa.hogar)) lista.push(['lugares', t(pa.hogar), `Hogar de ${nombre}`, t(pa.hogarTxt)]);
  if (t(pa.quiere)) lista.push(['pnj', t(pa.quiere), `Alguien importante para ${nombre}`, t(pa.quiereTxt)]);
  if (t(pa.busca)) lista.push(['pnj', t(pa.busca), `Busca a ${nombre}`, t(pa.buscaTxt)]);
  if (t(pa.objeto)) lista.push(['objetos', t(pa.objeto), `De ${nombre}`, t(pa.objetoTxt)]);
  if (!lista.length) return 0;
  const nombreG = `Pasado de ${nombre}`;
  let grupo = (listaGrupos().find(([, x]) => norm(x.nombre) === norm(nombreG)) || [])[0];
  if (!grupo) { grupo = nuevoId('gr'); u[`grupos/${grupo}`] = { nombre: nombreG, orden: Math.max(0, ...listaGrupos().map(([, x]) => x.orden || 0)) + 1 }; }
  const t0 = Date.now();
  let n = 0;
  lista.forEach(([cat, titulo, sub, texto], i) => {
    // Si ya existe (p. ej. el hogar es el lugar de la Sesión 0), no se duplica: se suma a las notas del DM
    const existe = Object.entries((E.enciclopedia || {})[cat] || {}).find(([, y]) => norm(y.titulo) === norm(titulo));
    if (existe) { const [id, prev] = existe; const k = `enciclopedia/${cat}/${id}/notasDM`; u[k] = [u[k] ?? prev.notasDM, `${sub}${texto ? ': ' + texto : ''}.`].filter(Boolean).join('\n'); return; }
    u[`enciclopedia/${cat}/${nuevoId(cat.slice(0, 2))}`] = { titulo, sub, texto, visto: [], dicho: [], misterio: '', img: '', grupo, oculto: true, orden: t0 + i, notasDM: `Del pasado de ${nombre} (creador de personajes).` };
    n++;
  });
  if (!n && !listaGrupos().some(([k]) => k === grupo)) delete u[`grupos/${grupo}`];
  return n;
}
function htmlPasado(pa, objetivo, titulo) {
  const txt = secretosDePasado(pa || {}, objetivo);
  if (!txt) return '';
  return `<div class="cr-pasado"><p class="sub">${titulo}</p><p class="pre" style="margin:0">${esc(txt)}</p></div>`;
}
function htmlResumenPersonaje(ficha, estado, retratoSrc, de = 'cr') {
  const f = ficha; const objs = Object.values(estado.objetos || {}); const lib = Object.values(estado.libro || {});
  const arm = objs.find((o) => o.clase === 'armadura' && o.equipado); const esc0 = objs.find((o) => o.clase === 'escudo' && o.equipado);
  const des = modDeValor(f.atributos.DES);
  const ca = arm ? arm.base + (arm.des === 'total' ? des : arm.des === 'max2' ? Math.min(2, des) : 0) + (tieneRasgo(f.rasgos, 'Dote: Defensa') ? 1 : 0) + (esc0 ? 2 : 0) : (+f.caBase || 10 + des) + (esc0 ? 2 : 0);
  return `<div class="cr-resumen">
    <div class="cr-resumen-cab">${retratoSrc ? `<img class="cr-ret" src="${retratoSrc}" alt="">` : `<span class="cr-ret avatar-ini" style="--c:${f.color}">${esc((f.nombre || '?').slice(0, 1))}</span>`}<div><h3>${esc(f.nombre || 'Sin nombre')}</h3>${f.epiteto ? `<div class="tenue">${esc(f.epiteto)}</div>` : ''}<div>${esc([f.raza, f.clase, 'Nivel 1', f.origen].filter(Boolean).join(' · '))}</div>${chipFe(f.fe)}</div></div>
    <div class="vitales"><div class="vital"><b class="num">${f.pvMax}</b><span>PV</span></div><div class="vital"><b class="num">${ca}</b><span>CA</span></div><div class="vital"><b class="num">${esc(f.iniciativa)}</b><span>Iniciativa</span></div><div class="vital"><b>${esc(f.velocidad)}</b><span>Velocidad</span></div></div>
    <div class="atributos" style="margin-top:10px">${ATRIBUTOS.map((a) => `<div class="atr"><span>${a}</span><b class="num">${f.atributos[a]}</b><small class="num">${mod(f.atributos[a])}</small></div>`).join('')}</div>
    <p class="sub">Salvaciones y habilidades</p><p style="margin:0">${[...f.salvaciones.map((x) => esc(`${x.nombre} ${x.valor}`)), ...f.habilidades.map((x) => `${enlaceHab(x.nombre)} ${esc(x.valor)}`)].join(' · ')}</p>
    ${f.cd ? `<p class="sub">Magia</p><p style="margin:0">CD ${esc(f.cd)} · Ataque ${esc(f.ataqueConjuro)} · ${Object.values(f.espacios || {})[0] || 0} espacio(s) de nivel 1${lib.length ? ` · ${lib.map((c) => enlaceRegla('conj', c.nombre, de)).join(', ')}` : ''}</p>` : ''}
    <p class="sub">Equipo</p><p style="margin:0">${esc(objs.map((o) => `${o.nombre}${o.cantidad > 1 ? ' ×' + o.cantidad : ''}${o.equipado ? ' (equipado)' : ''}`).join(', ') || '—')}${Object.keys(estado.monedas || {}).length ? ` · ${Object.entries(estado.monedas).map(([k, v]) => `${v} ${k}`).join(', ')}` : ''}</p>
    <p class="sub">Rasgos</p><p style="margin:0">${f.rasgos.map((r) => enlaceRegla('rasgo', r.nombre, de)).join(' · ')}</p>
    ${f.apariencia ? `<p class="sub">Apariencia</p><p style="margin:0">${esc(f.apariencia)}</p>` : ''}
    ${f.personalidad ? `<p class="sub">Personalidad</p><p style="margin:0">${esc(f.personalidad)}</p>` : ''}
    ${f.historia ? `<p class="sub">Historia</p><p class="pre" style="margin:0">${esc(f.historia)}</p>` : ''}
  </div>`;
}
function pasoResumen() {
  const { ficha, estado } = construirPersonaje();
  const faltas = pasosCr().map(([k, t]) => [t, faltaEnPaso(k)]).filter(([, f]) => f);
  return `<p class="cr-guia">${ui.cr.dm ? 'Revisa y crea el personaje.' : 'Revisa todo. Al enviarlo, el DM lo revisa y lo aprueba; después lo abres con tu PIN.'}</p>
  ${faltas.length ? `<div class="aviso-ilu" style="margin-bottom:10px"><span>Falta: ${faltas.map(([t, f]) => `<b>${esc(t)}</b> (${esc(f)})`).join(', ')}</span></div>` : ''}
  ${htmlResumenPersonaje(ficha, estado, ui.cr.retratoSrc)}
  ${htmlPasado(ui.cr.pa, ui.cr.id.objetivo, ui.cr.dm ? 'Pasado (irá a sus secretos y a la Historia sin revelar)' : 'Tu pasado (solo lo verá el DM)')}
  <div class="fila" style="margin-top:14px"><button type="button" class="btn btn-oro" data-accion="cr-enviar" ${faltas.length ? 'disabled' : ''}>${ui.cr.dm ? 'Crear personaje' : ui.cr.solicitud ? 'Volver a enviar al DM' : 'Enviar al DM'}</button></div>`;
}

function vistaCreador() {
  if (!datosCreador) { cargarCreador(); return '<section class="panel"><p class="tenue" style="margin:0">Preparando el creador…</p></section>'; }
  const pasos = pasosCr(); const i = Math.min(ui.cr.paso, pasos.length - 1); const [k, titulo] = pasos[i];
  const cuerpo = { especie: pasoEspecie, clase: pasoClase, trasfondo: pasoTrasfondo, atributos: pasoAtributos, habilidades: pasoHabilidades, equipo: pasoEquipo, conjuros: pasoConjuros, apariencia: pasoApariencia, identidad: pasoIdentidad, fe: pasoFe, pasado: pasoPasado, resumen: pasoResumen }[k]();
  const falta = faltaEnPaso(k);
  return `<section class="panel creador">
    <div class="fila-sep"><h2 class="panel-titulo" style="margin:0">Crear personaje</h2><button type="button" class="btn btn-peq" data-accion="cr-salir">Salir</button></div>
    <ol class="cr-pasos">${pasos.map(([pk, pt], j) => `<li class="${j === i ? 'actual' : j < i ? 'hecho' : ''}"><button type="button" data-accion="cr-ir" data-p="${j}" ${j > i && pasos.slice(0, j).some(([qk]) => faltaEnPaso(qk)) ? 'disabled' : ''}><span class="num">${j + 1}</span> ${pt}</button></li>`).join('')}</ol>
    <h3 class="cr-titulo">${i + 1}. ${titulo}</h3>
    ${cuerpo}
    ${k !== 'resumen' ? `<div class="cr-nav">${i > 0 ? '<button type="button" class="btn" data-accion="cr-paso" data-d="-1">◀ Anterior</button>' : '<span></span>'}<span class="tenue cr-falta">${esc(falta)}</span><button type="button" class="btn btn-oro" data-accion="cr-paso" data-d="1" ${falta ? 'disabled' : ''}>Siguiente ▶</button></div>` : '<div class="cr-nav"><button type="button" class="btn" data-accion="cr-paso" data-d="-1">◀ Anterior</button></div>'}
  </section>`;
}

/* ---------- solicitudes (DM) ---------- */
function htmlSolicitudes() {
  const l = Object.entries(E.solicitudes || {}).filter(([, s]) => s && s.ficha).sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0));
  if (!l.length) return '';
  return `<section class="panel solicitudes"><h2 class="panel-titulo">Personajes por aprobar <span class="extra">${l.length}</span></h2>
    ${l.map(([k, s]) => `<details class="pl-perfil solicitud" data-abrir="sol:${esc(k)}" open><summary><b>${esc(s.ficha.nombre)}</b> <span class="tenue">· ${esc([s.ficha.raza, s.ficha.clase, s.ficha.origen].filter(Boolean).join(' · '))}${s.rechazo ? ' · esperando cambios del jugador' : ''}</span></summary>
      ${htmlResumenPersonaje(s.ficha, s.estado || {}, s.retratoSrc, 'sol:' + k)}
      ${htmlPasado(s.pasado, s.ficha.objetivo, 'Su pasado (solo tú lo ves)')}
      ${s.rechazo ? `<p class="tenue" style="margin:8px 0 0">Le pediste: «${esc(s.rechazo)}»</p>` : ''}
      <div class="fila" style="margin-top:10px"><button type="button" class="btn btn-oro btn-peq" data-accion="sol-aprobar" data-k="${esc(k)}">Aprobar</button>
        <label class="sr" for="sol-motivo-${esc(k)}">Qué cambiar</label><input class="campo" id="sol-motivo-${esc(k)}" data-borrador placeholder="Qué debe cambiar" value="${val('sol-motivo-' + k)}" style="flex:1;min-width:160px"><button type="button" class="btn btn-peq" data-accion="sol-cambios" data-k="${esc(k)}">Pedir cambios</button>
        ${botonConfirmar('borrar-sol-' + k, 'Descartar', 'sol-borrar', `data-k="${esc(k)}"`, 'btn btn-peq btn-peligro')}</div>
    </details>`).join('')}
  </section>`;
}

/* ---------- opciones del creador (DM) ---------- */
function htmlOpcionesCreador() {
  if (!datosCreador) { cargarCreador(); return ''; }
  const b = ui.borradores; const cr = E.creador || {};
  const ilus = Object.entries(imgs()).filter(([, i]) => i.tipo !== 'mapa');
  const selIlu = (clave, nombre) => `<li><span>${ilustracion(clave, nombre, 'cr-ilu mini')} ${esc(nombre)}</span><label class="sr" for="ilu-${esc(clave)}">Ilustración de ${esc(nombre)}</label><select class="campo campo-peq" id="ilu-${esc(clave)}" data-cambio="cr-ilu" data-k="${esc(clave)}" style="margin:0;max-width:220px"><option value="">Emblema de la app</option>${ilus.map(([k, i]) => `<option value="${esc(k)}"${(cr.img || {})[clave] === k ? ' selected' : ''}>${esc(i.nombre)}</option>`).join('')}</select></li>`;
  const propias = (tipo, coleccion, titulo) => Object.entries(cr[coleccion] || {}).filter(([, x]) => x && x.nombre).map(([k, x]) => `<li><span>${ilustracion(`${tipo}:p-${k}`, x.nombre, 'cr-ilu mini')} <b>${esc(x.nombre)}</b> <span class="tenue">· ${titulo}</span></span><span class="fila" style="gap:6px">${botonConfirmar(`borrar-op-${k}`, 'Borrar', 'crop-borrar', `data-c="${coleccion}" data-k="${esc(k)}"`, 'btn btn-peq btn-peligro')}</span></li>`).join('');
  return `<details class="panel plegable" data-abrir="opciones-creador"${ui.abiertos.has('opciones-creador') ? ' open' : ''}><summary><h2 class="panel-titulo">Opciones del creador de personajes</h2></summary>
    <p class="tenue" style="font-size:15px;margin:0 0 8px">Especies y trasfondos de tu mundo (salen junto a los del SRD) e ilustraciones para cada opción. Las ilustraciones salen de tu Biblioteca.</p>
    <ul class="lista">${propias('e', 'especies', 'especie')}${propias('t', 'trasfondos', 'trasfondo')}</ul>
    <details class="pl-perfil"><summary>Nueva especie de tu mundo</summary><div class="form-grid dos" style="margin-top:8px">
      <div><label class="etq" for="ce-nombre">Nombre</label><input class="campo" id="ce-nombre" data-borrador placeholder="Ej. Astralina" value="${val('ce-nombre')}"></div>
      <div><label class="etq" for="ce-tamano">Tamaño</label><input class="campo" id="ce-tamano" data-borrador placeholder="Mediano" value="${val('ce-tamano', 'Mediano')}"></div>
      <div><label class="etq" for="ce-vel">Velocidad</label><input class="campo" id="ce-vel" data-borrador value="${val('ce-vel', '9 m')}"></div>
      <div><label class="etq" for="ce-img">Ilustración</label><select class="campo" id="ce-img" data-borrador>${opcionesImg(b['ce-img'] || '', (i) => i.tipo !== 'mapa', 'Sin ilustración')}</select></div>
      <div style="grid-column:1/-1"><label class="etq" for="ce-desc">Descripción corta</label><input class="campo" style="width:100%" id="ce-desc" data-borrador placeholder="Una línea para orientar al jugador" value="${val('ce-desc')}"></div>
      <div style="grid-column:1/-1"><label class="etq" for="ce-rasgos">Rasgos (uno por línea: Nombre: descripción)</label><textarea class="campo" id="ce-rasgos" data-borrador placeholder="Visión en la oscuridad: Ves hasta 18 m sin luz.">${val('ce-rasgos')}</textarea></div>
    </div><div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq btn-oro" data-accion="crop-especie">Añadir especie</button></div></details>
    <details class="pl-perfil"><summary>Nuevo trasfondo de tu mundo</summary><div class="form-grid dos" style="margin-top:8px">
      <div><label class="etq" for="ct-nombre">Nombre</label><input class="campo" id="ct-nombre" data-borrador placeholder="Ej. Superviviente de la Fractura" value="${val('ct-nombre')}"></div>
      <div><label class="etq" for="ct-img">Ilustración</label><select class="campo" id="ct-img" data-borrador>${opcionesImg(b['ct-img'] || '', (i) => i.tipo !== 'mapa', 'Sin ilustración')}</select></div>
      <div style="grid-column:1/-1"><span class="etq">Atributos que sube (elige 3)</span><div class="fila">${ATRIBUTOS.map((a) => `<label class="check"><input type="checkbox" id="ct-at-${a}" data-borrador-check${b['ct-at-' + a] ? ' checked' : ''}> ${NOMBRE_ATRIBUTO[a]}</label>`).join('')}</div></div>
      ${[1, 2].map((n) => `<div><label class="etq" for="ct-hab${n}">Habilidad ${n}</label><select class="campo" id="ct-hab${n}" data-borrador><option value="">Elige</option>${HABILIDADES.map(([h]) => `<option${b['ct-hab' + n] === h ? ' selected' : ''}>${h}</option>`).join('')}</select></div>`).join('')}
      <div><label class="etq" for="ct-dote">Dote</label><input class="campo" id="ct-dote" data-borrador placeholder="Ej. Alerta" value="${val('ct-dote')}"></div>
      <div><label class="etq" for="ct-herr">Herramienta</label><input class="campo" id="ct-herr" data-borrador value="${val('ct-herr')}"></div>
      <div style="grid-column:1/-1"><label class="etq" for="ct-equipo">Equipo (separado por comas; armas y armaduras del SRD se reconocen)</label><input class="campo" style="width:100%" id="ct-equipo" data-borrador placeholder="Ej. daga, ropas de viaje, 2 antorchas y 15 po" value="${val('ct-equipo')}"></div>
      <div style="grid-column:1/-1"><label class="etq" for="ct-desc">Descripción corta</label><input class="campo" style="width:100%" id="ct-desc" data-borrador value="${val('ct-desc')}"></div>
    </div><div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq btn-oro" data-accion="crop-trasfondo">Añadir trasfondo</button></div></details>
    <details class="pl-perfil"><summary>Ilustraciones de las opciones</summary>
      <p class="sub">Especies</p><ul class="lista cr-ilus">${datosCreador.especies.map((x) => selIlu(`e:${x.nombre}`, x.nombre)).join('')}</ul>
      <p class="sub">Clases</p><ul class="lista cr-ilus">${datosCreador.clases.map((x) => selIlu(`c:${x.nombre}`, x.nombre)).join('')}</ul>
      <p class="sub">Trasfondos</p><ul class="lista cr-ilus">${datosCreador.trasfondos.map((x) => selIlu(`t:${x.nombre}`, x.nombre)).join('')}</ul>
      <p class="sub">Subclases</p><ul class="lista cr-ilus">${(datosCreador.subclases || []).map((x) => selIlu(`s:${x.nombre}`, `${x.nombre} (${x.clase.toLowerCase()})`)).join('')}</ul>
    </details>
  </details>`;
}

/* ================= SUBIR DE NIVEL =================
   El DM otorga el nivel: personajes/<id>/subida = { a (nivel nuevo), ts, estado: otorgada|enviada|cambios, propuesta, rechazo }.
   El jugador hace el asistente (dado de golpe tirado, rasgos nuevos, mejora o dote, magia nueva) y lo envía; el DM revisa y aprueba.
   Al aprobar se recalcula la ficha (competencia, salvaciones, habilidades, CD, espacios, recursos) y la mesa lo anuncia. */
const subidaDe = (id) => ((E.personajes || {})[id] || {}).subida || null;
const RECURSOS_COLUMNA = { 'N.º de furias': ['furia', 'Furia', 'largo'], 'Tomar aliento': ['tomar-aliento', 'Tomar aliento', 'corto'], 'Puntos de concentración': ['concentracion', 'Puntos de concentración', 'corto'], 'Puntos de hechicería': ['hechiceria', 'Puntos de hechicería', 'largo'], 'Canalizar divinidad': ['canalizar', 'Canalizar divinidad', 'corto'], 'Forma salvaje': ['forma-salvaje', 'Forma salvaje', 'corto'] };
// Clase del SRD que corresponde a la ficha (acepta femenino: Guerrera, Pícara, Clériga…)
function claseDeFicha(f) {
  if (!datosCreador) return null;
  const c = norm(f.clase); if (!c) return null;
  return datosCreador.clases.find((x) => c.startsWith(norm(x.nombre).slice(0, -1))) || null;
}
const textoRasgoClase = (c, nombre) => { for (const l of Object.values(c.rasgosNivel || {})) { const r = l.find((x) => norm(x.nombre) === norm(nombre)); if (r) return r.texto; } return ''; };
// Rasgos que gana al llegar a un nivel (según la tabla de su clase)
function rasgosDeNivel(c, n, conSub) {
  const fila = (c.tabla || [])[n - 1]; if (!fila) return [];
  const propios = (c.rasgosNivel || {})[String(n)] || [];
  return String(fila['Rasgos de clase'] || '').split(/,\s*/).map((x) => x.trim()).filter((x) => x && x !== '—' && !(conSub && /subclase/i.test(x))).map((nombre) => {
    const r = propios.find((x) => norm(x.nombre) === norm(nombre));
    const sub = /subclase/i.test(nombre);
    return { nombre, texto: r ? r.texto : textoRasgoClase(c, nombre) || (sub ? 'Rasgo de tu subclase: tu DM lo maneja en la historia.' : ''), subclase: sub };
  });
}
const espaciosDeFila = (fila) => {
  if (!fila) return {};
  if (fila['Espacios de conjuro']) { const n = +fila['Nivel de los espacios'] || 1; return { ['n' + n]: +fila['Espacios de conjuro'] || 0 }; }
  const e = {}; for (let k = 1; k <= 9; k++) { const v = parseInt(fila[String(k)], 10); if (v > 0) e['n' + k] = v; } return e;
};
const nivelMaxConjuro = (fila) => { const e = espaciosDeFila(fila); return Math.max(0, ...Object.keys(e).map((k) => +k.slice(1))); };
const numFila = (fila, col) => { const v = parseInt((fila || {})[col], 10); return Number.isFinite(v) ? v : 0; };

// Atributo que sube una dote («Aumenta tu puntuación de Fuerza o Destreza en 1, hasta un máximo de 20»): { ops, max } o null
function atributoDeDote(nombre) {
  const d = ((datosCreador || {}).dotes || []).find((x) => x.nombre === nombre); if (!d || nombre === 'Mejora de característica') return null;
  const x = d.texto.match(/Aumenta (?:tu puntuación de ([^.]*?)|una puntuación de característica de tu elección) en 1, hasta un máximo de (\d+)/); if (!x) return null;
  const ops = x[1] ? ATRIBUTOS.filter((a) => x[1].includes(NOMBRE_ATRIBUTO[a])) : [...ATRIBUTOS];
  return { ops, max: +x[2] };
}
// Metros que gana al llegar a un nivel: bárbaro 5, explorador 6 y la tabla del monje
function velocidadDeNivel(c, n) {
  if (!c) return 0; if ((c.nombre === 'Bárbaro' && n === 5) || (c.nombre === 'Explorador' && n === 6)) return 3;
  const v = (k) => parseFloat(String(((c.tabla || [])[k] || {})['Movimiento sin armadura'] || '').replace(',', '.').replace('+', '')) || 0;
  return c.nombre === 'Monje' ? v(n - 1) - v(n - 2) : 0;
}
const sumarVelocidad = (t, mas) => { const x = String(t || '').match(/^\s*(\d+(?:[.,]\d+)?)\s*m\b(.*)$/); return !mas || !x ? t : `${String(+x[1].replace(',', '.') + mas).replace('.', ',')} m${x[2]}`; };

// Todo lo que cambia con la subida (lo usan el resumen del jugador y la aprobación del DM)
function calcularSubida(id, p) {
  const f = F(id); const c = claseDeFicha(f); const n = (+f.nivel || 1) + 1;
  const fila = c ? (c.tabla || [])[n - 1] : null; const filaAnt = c ? (c.tabla || [])[n - 2] : null;
  const sc = subclaseDeSubida(f, c, n, p); const efSub = (sc && sc.efectos) || {}; const yaTenia = sc && !eligeSubclaseEn(f, c, n);
  const viejos = { ...(f.atributos || {}) }; const nuevos = { ...viejos };
  const m = p.mejora || {};
  if (m.modo === '2' && m.a1) nuevos[m.a1] = Math.min(20, (+nuevos[m.a1] || 10) + 2);
  if (m.modo === '11') for (const a of [m.a1, m.a2]) if (a) nuevos[a] = Math.min(20, (+nuevos[a] || 10) + 1);
  const da = m.modo === 'dote' ? atributoDeDote(m.dote) : null; // algunas dotes suben también un atributo
  if (da && da.ops.includes(m.a1)) nuevos[m.a1] = Math.max(+nuevos[m.a1] || 10, Math.min(da.max, (+nuevos[m.a1] || 10) + 1));
  // Nivel 20: Campeón primordial (bárbaro) y Cuerpo y mente (monje) suben 4, hasta 25
  const cima = n === 20 && c ? { Bárbaro: ['FUE', 'CON'], Monje: ['DES', 'SAB'] }[c.nombre] || [] : [];
  for (const a of cima) nuevos[a] = Math.max(+nuevos[a] || 10, Math.min(25, (+nuevos[a] || 10) + 4));
  const md = (o, a) => (o[a] === '' || o[a] == null ? 0 : Math.floor((+o[a] - 10) / 2));
  const dMod = (a) => md(nuevos, a) - md(viejos, a);
  const compVieja = compDe(id); const compNueva = fila ? (modDe(fila['Bonificador por competencia']) || compVieja) : 2 + Math.floor((n - 1) / 4);
  const dComp = compNueva - compVieja;
  const conRetro = dMod('CON') > 0 ? dMod('CON') * n : 0; // subir CON aumenta los PV de todos los niveles
  let pvGanados = Math.max(1, +p.pv || 1) + conRetro + (m.modo === 'dote' && m.dote === 'Duro' ? 2 * n : 0);
  const ajustar = (valor, attr) => { const b = bonoNum(valor); return b == null ? valor : conSigno(b + dComp + (attr ? dMod(attr) : 0)); };
  const atrDeNombre = (nombre) => Object.entries(NOMBRE_ATRIBUTO).find(([, nn]) => norm(nn) === norm(nombre))?.[0] || '';
  const ficha = { ...f, nivel: n, pvMax: (+f.pvMax || 0) + pvGanados, competencia: conSigno(compNueva), atributos: nuevos };
  ficha.salvaciones = (f.salvaciones || []).map((s) => ({ ...s, valor: ajustar(s.valor, atrDeNombre(s.nombre)) }));
  // Con pericia la competencia cuenta doble, también cuando sube
  ficha.habilidades = (f.habilidades || []).map((s) => { const v = ajustar(s.valor, ATR_HAB[s.nombre] || ''); return { ...s, valor: esPericia(f, s) ? conSigno(bonoNum(v) + dComp) : v }; });
  const elecs = eleccionesDeSubida(f, c, n, m, p); const elec = (k) => { const x = elecs.find((y) => y.k === k); return x ? elegidas(p.elec, x) : []; };
  for (const h of [...elec('habilidad'), ...elec('habilidoso')]) ficha.habilidades.push({ nombre: h, valor: conSigno(md(nuevos, ATR_HAB[h]) + compNueva) });
  for (const h of elec('pericia')) { const x = ficha.habilidades.find((y) => y.nombre === h); if (x) x.valor = conSigno(bonoNum(x.valor) + compNueva); }
  if (elec('maestria').length) ficha.maestrias = [...maestriasDe(f), ...elec('maestria')];
  // Salvaciones nuevas: monje 14 (todas) y pícaro 15 (Sabiduría y Carisma)
  const salvNuevas = c && c.nombre === 'Monje' && n === 14 ? ATRIBUTOS : c && c.nombre === 'Pícaro' && n === 15 ? ['SAB', 'CAR'] : [];
  for (const a of salvNuevas) if (!ficha.salvaciones.some((s) => norm(s.nombre) === norm(NOMBRE_ATRIBUTO[a]))) ficha.salvaciones.push({ nombre: NOMBRE_ATRIBUTO[a], valor: conSigno(md(nuevos, a) + compNueva) });
  ficha.velocidad = sumarVelocidad(f.velocidad, velocidadDeNivel(c, n));
  const ini0 = bonoNum(iniDe(id)); const ganaAlerta = m.modo === 'dote' && m.dote === 'Alerta' && !compEnIni(f.rasgos);
  if (ini0 != null) ficha.iniciativa = conSigno(ini0 + dMod('DES') + (compEnIni(f.rasgos) ? dComp : ganaAlerta ? compNueva : 0) + (yaTenia && efSub.iniciativa ? dMod(efSub.iniciativa) : 0));
  const apt = (magiaDe(c, yaTenia ? sc : null) || {}).aptitud || '';
  if (modDe(f.cd)) ficha.cd = String(modDe(f.cd) + dComp + (apt ? dMod(apt) : 0));
  if (bonoNum(f.ataqueConjuro) != null) ficha.ataqueConjuro = conSigno(bonoNum(f.ataqueConjuro) + dComp + (apt ? dMod(apt) : 0));
  if (c && c.lanzador && fila) ficha.espacios = espaciosDeFila(fila);
  if (tieneRasgo(f.rasgos, CAPARAZON)) {
    const caClase = c && /bárbaro|monje/i.test(c.nombre) ? 10 + md(nuevos, 'DES') + md(nuevos, c.nombre === 'Bárbaro' ? 'CON' : 'SAB') : 0;
    ficha.caBase = Math.max(CA_CAPARAZON, caClase);
  } else if (+f.caBase && c && /bárbaro|monje/i.test(c.nombre)) ficha.caBase = +f.caBase + dMod('DES') + dMod(c.nombre === 'Bárbaro' ? 'CON' : 'SAB');
  // CA sin armadura escrita en la ficha: sigue a la Destreza (o a la de su clase); si el DM puso otra a mano, se respeta
  if (f.ca !== '' && f.ca != null && [10 + md(viejos, 'DES'), +f.caBase || 0].includes(+f.ca)) ficha.ca = +ficha.caBase || 10 + md(nuevos, 'DES');
  // recursos de la tabla
  const recursos = (f.recursos || []).map((r) => (r.porCompetencia ? { ...r, max: compNueva } : { ...r }));
  const upsert = (rid, nombre, max, recarga, detalle) => { const r = recursos.find((x) => x.id === rid); if (r) { r.max = max; if (detalle) r.detalle = detalle; } else if (max > 0) recursos.push({ id: rid, nombre, max, recarga, detalle: detalle || '' }); };
  for (const [col, [rid, nombre, recarga]] of Object.entries(RECURSOS_COLUMNA)) { const v = numFila(fila, col); if (v > 0) upsert(rid, nombre, v, recarga, col === 'N.º de furias' && fila['Daño por furia'] ? `Daño por furia ${fila['Daño por furia']}` : ''); }
  if (c && c.nombre === 'Paladín') upsert('imponer-manos', 'Imponer las manos', 5 * n, 'largo', 'Reserva de PV para curar');
  if (c && c.nombre === 'Bardo') upsert('inspiracion', 'Inspiración bárdica', Math.max(1, md(nuevos, 'CAR')), 'largo', `Dado ${(fila || {})['Dado bárdico'] || 'd6'}`);
  for (const x of recursos) if (x.id === 'manos-sanadoras' && x.detalle) x.detalle = x.detalle.replace(/\d+d4/, `${compNueva}d4`);
  // Aasimar: Revelación celestial llega en el nivel 3 de personaje (una vez por descanso largo)
  if (n >= 3 && tieneRasgo(f.rasgos, 'Revelación celestial')) upsert('revelacion-celestial', 'Revelación celestial', 1, 'largo', 'Acción adicional, 1 minuto: alas celestiales, resplandor interior o mortaja necrótica');
  ficha.recursos = recursos;
  const nuevosRasgos = (p.rasgos || []).filter((r) => !/^mejora de caracter/i.test(r.nombre)).map((r) => ({ nombre: r.nombre, texto: r.texto }));
  if (m.modo === 'dote' && m.dote) nuevosRasgos.push({ nombre: `Dote: ${m.dote}`, texto: m.doteTexto || '' });
  const estilo = elec('estilo')[0];
  if (estilo) { const d = estilosDeCombate().find((x) => x.nombre === estilo); nuevosRasgos.push(d ? { nombre: `Dote: ${estilo}`, texto: d.texto } : { nombre: `Estilo de combate: ${estilo}`, texto: elecs.find((x) => x.k === 'estilo').textos[estilo] }); }
  ficha.rasgos = [...(f.rasgos || []), ...nuevosRasgos];
  // subclase: la que se elige ahora (con todo lo de los niveles alcanzados) o lo que da la que ya tenía en este nivel
  let gSub = null;
  if (sc) {
    gSub = sumarSubclase(f, ficha, c, sc, desdeSub(f, c, n), n, p.elec || {}, mascotaDe(id));
    const ya = new Set(ficha.rasgos.map((x) => norm(x.nombre))); const nr = gSub.rasgos.filter((x) => !ya.has(norm(x.nombre))).map(({ nivel, ...x }) => x);
    ficha.rasgos.push(...nr); nuevosRasgos.push(...nr); pvGanados += gSub.pv;
    const tiene = new Set(libroDe(id).map(([, x]) => norm(x.nombre))); gSub.conjuros = gSub.conjuros.filter((x) => !tiene.has(norm(x.nombre)));
  }
  const mejoraTxt = m.modo === '2' ? `+2 ${m.a1}` : m.modo === '11' ? `+1 ${m.a1}, +1 ${m.a2}` : m.modo === 'dote' ? `Dote: ${m.dote}${da && m.a1 ? ` (+1 ${m.a1})` : ''}` : '';
  ficha.historial = [...(f.historial || []), { nivel: n, pv: pvGanados, dado: p.dado || '', mejora: mejoraTxt, conjuros: [...(p.trucos || []), ...(p.conjuros || [])].map((x) => x.nombre), ts: Date.now() }];
  return { ficha, n, pvGanados, compVieja, compNueva, viejos, nuevos, mejoraTxt, fila, filaAnt, c, nuevosRasgos, sc, gSub };
}

/* ================= SUBCLASES =================
   reglas/subclases.json (lo arma herramientas/generar_subclases.py): 48 subclases, 4 por clase; se carga con el creador (datosCreador.subclases).
   La ficha guarda el nombre en ficha.subclase; lo que da la subclase lleva { sub: nombre } (rasgos y recursos) u { origen: nombre } (conjuros del libro)
   para poder quitarlo. Cada subclase puede traer: rasgos por nivel; conjuros siempre preparados ({nivel: [nombres]}); conjurosOpcion (terreno del
   círculo de la tierra); recursos ({nivel, id, nombre, max, recarga, detalle}); elecciones ({nivel, k, titulo, n, tipo: rasgo|habilidad|estilo, ops});
   habilidades fijas; efectos (caSinArmadura, iniciativa, pvPorNivel, critico); lanzador (tercio de lanzador) y companero (bestia del explorador). */
const subclasesDe = (clase) => ((datosCreador || {}).subclases || []).filter((s) => s.clase === clase);
function subclaseDeNombre(c, nombre) { const n = norm(nombre); if (!c || !n) return null; return subclasesDe(c.nombre).find((s) => norm(s.nombre) === n || (s.alias || []).some((a) => norm(a) === n)) || null; }
const subclaseDeFicha = (f, c = claseDeFicha(f)) => subclaseDeNombre(c, f.subclase);
const nivelSubclase = (c) => { const i = ((c && c.tabla) || []).findIndex((r) => /subclase de/i.test(r['Rasgos de clase'] || '')); return i >= 0 ? i + 1 : 3; };
const MANTENER_SUB = '__mantener__';
// ¿Esta subida pide elegir subclase? Al llegar al nivel 3, o después si la ficha aún no tiene ninguna.
// Si la ficha trae una que no está en la lista (de la campaña), en el nivel 3 se puede mantener.
function eligeSubclaseEn(f, c, n) { if (!c || !subclasesDe(c.nombre).length || n < nivelSubclase(c)) return false; if (!String(f.subclase || '').trim()) return true; return n === nivelSubclase(c) && !subclaseDeFicha(f, c); }
function subclaseDeSubida(f, c, n, p) { if (eligeSubclaseEn(f, c, n)) return p && p.subclase && p.subclase !== MANTENER_SUB ? subclaseDeNombre(c, p.subclase) : null; return subclaseDeFicha(f, c); }
// Desde qué nivel cuenta lo de la subclase en esta subida: todo lo alcanzado si se elige ahora, o solo el nivel nuevo
const desdeSub = (f, c, n) => (eligeSubclaseEn(f, c, n) ? 1 : n);

// Valores que cambian con el nivel: 3 · {"3": 4, "7": 5} · "SAB" (mod., mínimo 1) · "C" (competencia) · "N+1" · "2*N+INT" (N = nivel de clase)
function valorPorNivel(v, n) { if (!v || typeof v !== 'object') return v; let r; for (const k of Object.keys(v).sort((a, b) => a - b)) if (+k <= n) r = v[k]; return r; }
const mdAtr = (atr, a) => (atr[a] === '' || atr[a] == null ? 0 : Math.floor((+atr[a] - 10) / 2));
function valorSub(v, n, atr, comp) {
  v = valorPorNivel(v, n); if (typeof v === 'number') return v;
  const t = String(v || '').replace(/\s/g, ''); if (ATRIBUTOS.includes(t)) return Math.max(1, mdAtr(atr, t));
  return t.split('+').reduce((s, term) => { const m = term.match(/^(?:(\d+)\*)?(N|C|FUE|DES|CON|INT|SAB|CAR|\d+)$/); if (!m) return s; const x = m[2]; return s + (+m[1] || 1) * (x === 'N' ? n : x === 'C' ? comp : ATRIBUTOS.includes(x) ? mdAtr(atr, x) : +x); }, 0);
}

// Tercio de lanzador (Caballero arcano, Embaucador arcano): conjuros preparados y espacios por nivel de clase
const TERCIO_PREP = [0, 0, 0, 3, 4, 4, 4, 5, 6, 6, 7, 8, 8, 9, 10, 10, 11, 11, 11, 12, 13];
const TERCIO_ESP = { 3: [2], 4: [3], 7: [4, 2], 10: [4, 3], 13: [4, 3, 2], 16: [4, 3, 3], 19: [4, 3, 3, 1] };
function filaTercio(sc, n) { if (n < 3 || n > 20) return null; const f = { Trucos: String(valorPorNivel(sc.lanzador.trucos, n) || 0), 'Conjuros preparados': String(TERCIO_PREP[n]) }; (valorPorNivel(TERCIO_ESP, n) || []).forEach((v, i) => { f[String(i + 1)] = String(v); }); return f; }
// Magia de una subida: la de la clase o, si la clase no lanza conjuros, la de su subclase
function magiaDe(c, sc) {
  if (c && c.lanzador) return { aptitud: c.lanzador.aptitud, lista: c.nombre, fila: (n) => (c.tabla || [])[n - 1] || null };
  if (sc && sc.lanzador) return { aptitud: sc.lanzador.aptitud, lista: sc.lanzador.lista, fila: (n) => filaTercio(sc, n), sub: sc };
  return null;
}
// Filas de magia del nivel nuevo y del anterior (si la magia llega ahora con la subclase, no hay anterior)
function filasMagia(f, c, n, p) {
  const sc = subclaseDeSubida(f, c, n, p); const mg = magiaDe(c, sc); if (!mg) return { mg: null, fila: null, ant: null };
  return { mg, fila: mg.fila(n), ant: mg.sub && eligeSubclaseEn(f, c, n) ? null : mg.fila(n - 1) };
}

// Lo que da una subclase entre dos niveles (ambos incluidos)
function rasgosSub(sc, desde, hasta) { return (sc.rasgos || []).filter((r) => r.nivel >= desde && r.nivel <= hasta).map((r) => ({ nombre: r.nombre, texto: r.texto, sub: sc.nombre, nivel: r.nivel })); }
const OPCION_CONJ = (sc) => sc.conjurosOpcion ? { nivel: (sc.rasgos[0] || {}).nivel || 3, k: 'sub-' + sc.conjurosOpcion.k, titulo: sc.conjurosOpcion.titulo, ayuda: 'Decide qué conjuros tienes siempre preparados. Tras un descanso largo puedes cambiarlo: díselo a tu DM.', n: 1, tipo: 'rasgo', prefijo: sc.conjurosOpcion.titulo,
  ops: Object.fromEntries(Object.entries(sc.conjurosOpcion.ops).map(([k, v]) => [k, 'Siempre preparados:\n' + Object.entries(v).map(([nv, cs]) => `• Desde el nivel ${nv} de ${sc.clase.toLowerCase()}: ${cs.join(', ')}.`).join('\n')])) } : null;
// Opción elegida antes (terreno, bestia…): está en la ficha como rasgo «Prefijo: opción»
const opcionEnFicha = (rasgos, prefijo) => { const r = (rasgos || []).find((x) => x && x.nombre && x.nombre.startsWith(prefijo + ': ')); return r ? r.nombre.slice(prefijo.length + 2) : ''; };
function conjurosSub(sc, desde, hasta, opcion) {
  const en = (k) => +k >= desde && +k <= hasta;
  const l = Object.entries(sc.conjuros || {}).filter(([k]) => en(k)).flatMap(([, x]) => x);
  if (sc.lanzador && sc.lanzador.siempre && desde <= nivelInicialSub(sc)) l.unshift(...sc.lanzador.siempre);
  const op = sc.conjurosOpcion && opcion ? sc.conjurosOpcion.ops[opcion] : null;
  if (op) l.push(...Object.entries(op).filter(([k]) => en(k)).flatMap(([, x]) => x));
  return [...new Set(l)];
}
const nivelInicialSub = (sc) => Math.min(...(sc.rasgos || []).map((r) => r.nivel), 99);
function recursosSub(sc, n, atr, comp) {
  const porId = new Map(); for (const r of sc.recursos || []) if (r.nivel <= n) porId.set(r.id, r);
  return [...porId.values()].map((r) => ({ id: r.id, nombre: r.nombre, max: valorSub(r.max, n, atr, comp), recarga: r.recarga, detalle: valorPorNivel(r.detalle, n) || '', sub: sc.nombre }));
}
// Elecciones de la subclase en esos niveles (las del mismo tipo se juntan: Maestro de batalla elige 3 + 2 maniobras si la toma en nivel 7)
function eleccionesSubclase(f, sc, desde, hasta) {
  const l = []; if (!sc) return l;
  const sabe = new Set((f.habilidades || []).map((h) => norm(h.nombre))); const tiene = (nombre) => (f.rasgos || []).some((r) => r && norm(r.nombre) === norm(nombre));
  for (const e of [OPCION_CONJ(sc), ...(sc.elecciones || [])].filter(Boolean)) {
    if (e.nivel < desde || e.nivel > hasta) continue;
    let ops; let textos = null;
    if (e.tipo === 'habilidad') ops = (e.ops === '*' ? HABILIDADES.map(([h]) => h) : e.ops).filter((h) => ATR_HAB[h] && !sabe.has(norm(h)));
    else if (e.tipo === 'estilo') { const es = estilosDeCombate().filter((d) => !tiene(`Dote: ${d.nombre}`)); ops = es.map((d) => d.nombre); textos = Object.fromEntries(es.map((d) => [d.nombre, d.texto])); }
    else { ops = Object.keys(e.ops).filter((o) => !tiene(`${e.prefijo}: ${o}`)); textos = e.ops; }
    const ya = l.find((x) => x.k === e.k);
    if (ya) { ya.n += e.n; ya.ayuda = ya.ayuda.replace(/^Elige \d+( más)?\./, `Elige ${ya.n}.`); continue; }
    l.push({ k: e.k, titulo: e.titulo, ayuda: e.ayuda || '', n: e.n, ops, textos, tipo: e.tipo, prefijo: e.prefijo });
  }
  return l;
}
// Conjuro para el libro: del catálogo del SRD o, si no está, el resumen de subclases-extra
function entradaConjuroSub(nombre, origen) {
  const x = (catalogoConj || []).find((y) => norm(y.nombre) === norm(nombre));
  if (x) { const { clases, ...copia } = x; return { ...copia, siempre: true, origen }; }
  const e = ((datosCreador || {}).conjurosExtra || {})[nombre] || {};
  return { nombre, nivel: e.nivel ?? 0, escuela: e.escuela || '', tiempo: e.tiempo || '', alcance: e.alcance || '', componentes: '', duracion: '', conc: !!e.conc, texto: e.texto || 'Conjuro de tu subclase.', siempre: true, origen, propio: true };
}
// Compañero primigenio del maestro de bestias: se crea como mascota y crece con el nivel
function companeroPrimigenio(tipo, n, atr, comp, viejo) {
  const sab = mdAtr(atr, 'SAB'); const tierra = /tierra/i.test(tipo); const mar = /mar/i.test(tipo);
  const pvMax = tierra || mar ? 5 + 5 * n : 4 + 4 * n;
  const [dado, mas, tipoD] = tierra ? ['1d8', 2, 'perforante'] : mar ? ['1d6', 2, 'contundente'] : ['1d4', 3, 'cortante'];
  const sube = viejo && +viejo.pvMax ? pvMax - +viejo.pvMax : 0;
  return { ...(viejo || {}), nombre: (viejo && viejo.nombre) || tipo, especie: tipo, ca: 13 + sab, pvMax, pv: viejo && viejo.pv != null ? Math.min(pvMax, +viejo.pv + Math.max(0, sube)) : pvMax,
    velocidad: tierra ? '12 m, trepando 12 m' : mar ? '1,5 m, nadando 18 m' : '3 m, volando 18 m', ini: conSigno(tierra || mar ? 2 : 3),
    ataques: [{ nombre: 'Golpe de bestia', bono: conSigno(comp + sab), dano: `${dado} + ${mas + sab} ${tipoD}` }], companero: tipo,
    notas: (viejo && viejo.notas) || 'Compañero primigenio. Actúa en tu turno; sin órdenes solo Esquiva. Con una acción adicional le ordenas una acción, o cambias uno de tus ataques por su Golpe de bestia.' };
}

// Aplica la subclase a la ficha nueva entre dos niveles. f: ficha anterior; ficha: la que se está armando.
// Devuelve { rasgos, conjuros (entradas del libro), mascota (o undefined), pv }.
function sumarSubclase(f, ficha, c, sc, desde, hasta, elec, mascotaVieja) {
  const atr = ficha.atributos || {}; const comp = modDe(ficha.competencia) || 2 + Math.floor((hasta - 1) / 4);
  const nuevos = rasgosSub(sc, desde, hasta);
  const lista = eleccionesSubclase(f, sc, desde, hasta);
  for (const e of lista) for (const x of elegidas(elec, e)) {
    if (e.tipo === 'habilidad') { if (!ficha.habilidades.some((h) => norm(h.nombre) === norm(x))) ficha.habilidades.push({ nombre: x, valor: conSigno(mdAtr(atr, ATR_HAB[x]) + comp) }); }
    else nuevos.push({ nombre: e.tipo === 'estilo' ? `Dote: ${x}` : `${e.prefijo}: ${x}`, texto: (e.textos || {})[x] || '', sub: sc.nombre });
  }
  for (const h of desde <= nivelInicialSub(sc) ? sc.habilidades || [] : []) if (ATR_HAB[h] && !ficha.habilidades.some((y) => norm(y.nombre) === norm(h))) ficha.habilidades.push({ nombre: h, valor: conSigno(mdAtr(atr, ATR_HAB[h]) + comp) });
  ficha.subclase = sc.nombre;
  // recursos (los de la subclase se recalculan en cada nivel)
  const recursos = ficha.recursos || [];
  for (const r of recursosSub(sc, hasta, atr, comp)) { const x = recursos.find((y) => y.id === r.id); if (x) Object.assign(x, r); else if (r.max > 0) recursos.push(r); }
  ficha.recursos = recursos;
  // efectos
  const ef = sc.efectos || {}; const gana = desde <= nivelInicialSub(sc);
  if (ef.caSinArmadura) { const base = 10 + mdAtr(atr, 'DES') + mdAtr(atr, ef.caSinArmadura); const vieja = +ficha.caBase || 0; if (base > vieja) { if (String(ficha.ca ?? '') === String(vieja || 10 + mdAtr(f.atributos || {}, 'DES'))) ficha.ca = base; ficha.caBase = base; } }
  if (ef.iniciativa && gana) { const b = bonoNum(ficha.iniciativa); ficha.iniciativa = conSigno((b == null ? mdAtr(atr, 'DES') : b) + mdAtr(atr, ef.iniciativa)); }
  const pv = ef.pvPorNivel && gana ? ef.pvPorNivel * hasta : 0;
  if (pv) ficha.pvMax = (+ficha.pvMax || 0) + pv;
  // magia propia de la subclase (tercio de lanzador)
  if (sc.lanzador) {
    const fila = filaTercio(sc, hasta); if (fila) ficha.espacios = espaciosDeFila(fila);
    const m = mdAtr(atr, sc.lanzador.aptitud);
    if (gana || !modDe(ficha.cd)) { ficha.cd = String(8 + comp + m); ficha.ataqueConjuro = conSigno(comp + m); }
  }
  // conjuros siempre preparados
  const opcion = sc.conjurosOpcion ? (nuevos.find((r) => r.nombre.startsWith(sc.conjurosOpcion.titulo + ': ')) || {}).nombre?.slice(sc.conjurosOpcion.titulo.length + 2) || opcionEnFicha(f.rasgos, sc.conjurosOpcion.titulo) : '';
  const conjuros = conjurosSub(sc, desde, hasta, opcion).map((x) => entradaConjuroSub(x, sc.nombre));
  // compañero primigenio
  let mascota;
  if (sc.companero) {
    const tipo = (nuevos.find((r) => r.nombre.startsWith('Compañero: ')) || {}).nombre?.slice(11) || opcionEnFicha(f.rasgos, 'Compañero') || (mascotaVieja && mascotaVieja.companero) || '';
    if (tipo) mascota = companeroPrimigenio(tipo, hasta, atr, comp, mascotaVieja && (mascotaVieja.companero || !gana) ? mascotaVieja : null);
  }
  return { rasgos: nuevos, conjuros, mascota, pv };
}

// Quita de la ficha lo que dio la subclase (rasgos, recursos, CA, PV, magia) y dice qué conjuros del libro borrar
function quitarSubclase(id) {
  const f = F(id); const c = claseDeFicha(f); const sc = subclaseDeFicha(f, c); const nombre = f.subclase;
  const ficha = { ...f, subclase: '', rasgos: (f.rasgos || []).filter((r) => !(r && r.sub && r.sub === (sc ? sc.nombre : nombre))), recursos: (f.recursos || []).filter((r) => !(r.sub && r.sub === (sc ? sc.nombre : nombre))) };
  const u = { [`personajes/${id}/ficha`]: ficha };
  if (sc) {
    const ef = sc.efectos || {}; const atr = f.atributos || {};
    if (ef.caSinArmadura && +f.caBase === 10 + mdAtr(atr, 'DES') + mdAtr(atr, ef.caSinArmadura)) { ficha.caBase = ''; if (+f.ca === +f.caBase) ficha.ca = 10 + mdAtr(atr, 'DES'); }
    if (ef.pvPorNivel) ficha.pvMax = Math.max(1, (+f.pvMax || 0) - ef.pvPorNivel * nivelDe(f));
    if (ef.iniciativa) { const b = bonoNum(f.iniciativa); if (b != null) ficha.iniciativa = conSigno(b - mdAtr(atr, ef.iniciativa)); }
    if (sc.lanzador && !(c && c.lanzador)) { ficha.espacios = {}; ficha.cd = ''; ficha.ataqueConjuro = ''; for (let k = 1; k <= 9; k++) u[`personajes/${id}/estado/espacios/n${k}`] = null; }
  }
  for (const [k, cj] of Object.entries(S(id).libro || {})) if (cj && cj.siempre && cj.origen === nombre) u[`personajes/${id}/estado/libro/${k}`] = null;
  for (const r of f.recursos || []) if (r.sub && !ficha.recursos.includes(r)) u[`personajes/${id}/estado/recursos/${r.id}`] = null;
  return u;
}
// El DM da una subclase fuera de una subida (personaje que ya pasó el nivel 3): entra todo lo de su nivel actual
function darSubclase(id, nombre, elec) {
  const f = F(id); const c = claseDeFicha(f); const sc = subclaseDeNombre(c, nombre); if (!sc) return null;
  const base = f.subclase ? quitarSubclase(id) : {}; const f0 = base[`personajes/${id}/ficha`] || f;
  const ficha = { ...f0, habilidades: [...(f0.habilidades || [])], recursos: (f0.recursos || []).map((r) => ({ ...r })) };
  const g = sumarSubclase(f0, ficha, c, sc, 1, nivelDe(f), elec || {}, mascotaDe(id));
  const ya = new Set((f0.rasgos || []).map((r) => r && norm(r.nombre)));
  ficha.rasgos = [...(f0.rasgos || []), ...g.rasgos.filter((r) => !ya.has(norm(r.nombre))).map(({ nivel, ...r }) => r)];
  const u = { ...base, [`personajes/${id}/ficha`]: ficha };
  const tiene = new Set(libroDe(id).filter(([k]) => base[`personajes/${id}/estado/libro/${k}`] !== null).map(([, x]) => norm(x.nombre)));
  let i = 0; for (const cj of g.conjuros) if (!tiene.has(norm(cj.nombre))) u[`personajes/${id}/estado/libro/${nuevoId('cj')}${i++}`] = { ...cj, orden: Date.now() + i };
  if (g.pv) u[`personajes/${id}/estado/pv`] = Math.min(ficha.pvMax, pvDe(id) + g.pv);
  if (sc.lanzador) for (let k = 1; k <= 9; k++) u[`personajes/${id}/estado/espacios/n${k}`] = (ficha.espacios || {})['n' + k] || null;
  if (g.mascota) u[`personajes/${id}/mascota`] = g.mascota;
  return u;
}

// Tarjetas para elegir subclase (subida de nivel y panel del DM)
const ilusSub = (sc, clase = 'cr-ilu') => { const img = ((E.creador || {}).img || {})['s:' + sc.nombre]; return img && srcDe(img) ? `<img class="${clase}" src="${srcDe(img)}" alt="">` : ilustracion('c:' + sc.clase, sc.clase, clase); };
// Rasgos agrupados por nivel de clase: «Nivel 3 de explorador» y debajo los de ese nivel
function htmlRasgosPorNivel(rasgos, clase, pinta) {
  const niveles = [...new Set(rasgos.map((r) => r.nivel))].sort((a, b) => a - b);
  return niveles.map((n) => `<div class="sub-nivel"><p class="sub-nivel-t">Nivel ${n} de ${esc(String(clase || '').toLowerCase())}</p>${rasgos.filter((r) => r.nivel === n).map(pinta).join('')}</div>`).join('');
}
const nivelesSub = (sc) => [...new Set((sc.rasgos || []).map((r) => r.nivel))].join(' · ');
function htmlEligeSubclase(c, elegida, accion, extra = '', fe = null) {
  const l = subclasesDe(c.nombre); const sc = l.find((x) => x.nombre === elegida);
  return `<div class="cr-cartas">${l.map((x) => `<button type="button" class="cr-carta${elegida === x.nombre ? ' elegida' : ''}" data-accion="${accion}" data-n="${esc(x.nombre)}" aria-pressed="${elegida === x.nombre}">${ilusSub(x)}<span class="cr-carta-txt"><b>${esc(x.nombre)}</b><small>${esc(x.resumen || x.lema || '')}</small><small class="tenue">Rasgos en nivel ${esc(nivelesSub(x))}</small>${fe && feDeSubclase(x.nombre) === fe ? `<small class="fe-suya">Va con ${esc(fe.nombre)}</small>` : ''}</span></button>`).join('')}${extra}</div>
  ${sc ? `<section class="cr-detalle sub-detalle">${ilusSub(sc, 'cr-ilu grande')}<div><h3>${esc(sc.nombre)}</h3>${sc.lema ? `<p class="sub-lema">${esc(sc.lema)}</p>` : ''}${sc.descripcion ? textoMas(sc.descripcion, 240, 'scd:' + sc.nombre) : ''}
    ${sc.lanzador ? `<p class="tenue" style="font-size:14px">Te da magia de la lista del ${esc(sc.lanzador.lista.toLowerCase())}, con ${NOMBRE_ATRIBUTO[sc.lanzador.aptitud]}.</p>` : ''}
    <p class="sub">Lo que te da</p>${htmlRasgosPorNivel(sc.rasgos || [], sc.clase, (r) => `<details class="pl-perfil"><summary>${esc(r.nombre)}</summary><p class="conj-texto">${esc(r.texto)}</p></details>`)}
    ${sc.srd ? '' : '<p class="tenue" style="font-size:13px;margin:8px 0 0">Resumen de la Mesa del DM del Manual del Jugador 2024 (no está en el SRD).</p>'}</div></section>` : ''}`;
}
// Panel del DM: dar, cambiar o quitar la subclase de un personaje
// DM → Personajes → Maestría: el DM elige (o cambia tras un descanso largo) las armas de la maestría, después de hablarlo con el jugador
function htmlMaestriaDM(id) {
  const f = F(id); const n = nMaestrias(f); const e = eleccionMaestria(f, n); const sel = elegidas(ui.mae.elec, e);
  return `<div class="sub-dm">
    <p class="cr-guia" style="margin-top:0">${esc(f.nombre)} tiene Maestría con armas con <b>${n}</b> tipo${n === 1 ? '' : 's'} de arma en el nivel ${nivelDe(f)}${esClase(f, /^barbar/) ? ' (el bárbaro, solo cuerpo a cuerpo)' : ''}. Solo esas armas muestran su maestría al atacar.</p>
    ${htmlElecciones([e], ui.mae.elec, 'mae-elec')}
    <div class="fila" style="margin-top:12px"><button type="button" class="btn btn-oro btn-peq" data-accion="mae-guardar" data-id="${esc(id)}">Guardar (${sel.length} de ${n})</button><button type="button" class="btn btn-peq" data-accion="mae-cerrar">Cerrar</button></div>
  </div>`;
}
function htmlSubclaseDM(id) {
  const f = F(id); const c = claseDeFicha(f); const st = ui.scl;
  if (!c || !subclasesDe(c.nombre).length) return `<div class="sub-dm"><p class="tenue" style="margin:0">No reconozco la clase «${esc(f.clase || '')}»: escribe la subclase a mano en Editar.</p></div>`;
  const actual = subclaseDeFicha(f, c); const sc = subclaseDeNombre(c, st.sub);
  const lista = sc ? eleccionesSubclase(actual && actual.nombre === sc.nombre ? f : { ...f, rasgos: (f.rasgos || []).filter((r) => !r.sub) }, sc, 1, nivelDe(f)) : [];
  const falta = sc ? faltaEleccion(lista, st.elec) : 'Elige una subclase';
  return `<div class="sub-dm">
    <p class="cr-guia" style="margin-top:0">${f.subclase ? `Ahora: <b>${esc(f.subclase)}</b>${actual ? '' : ' (escrita a mano, no está en la lista)'}. ` : ''}${nivelDe(f) < nivelSubclase(c) ? `Va en nivel ${nivelDe(f)}: lo normal es elegirla en el nivel ${nivelSubclase(c)}, al subir. ` : ''}Al darla entra todo lo de su nivel actual (${nivelDe(f)}): rasgos, recursos y conjuros siempre preparados.</p>
    ${htmlEligeSubclase(c, sc ? sc.nombre : '', 'scl-elegir', '', fePorId(f.fe))}
    ${lista.length ? htmlElecciones(lista, st.elec, 'scl-elec') : ''}
    <div class="fila" style="margin-top:12px"><button type="button" class="btn btn-oro btn-peq" data-accion="scl-dar" data-id="${esc(id)}" ${falta || ui.esperando ? 'disabled' : ''}>${ui.esperando === 'scl:' + id ? 'Cargando…' : !f.subclase ? 'Dar esta subclase' : actual && sc && actual.nombre === sc.nombre ? 'Volver a aplicarla' : 'Cambiar a esta subclase'}</button>${falta ? `<span class="tenue" style="font-size:14px">${esc(falta)}</span>` : ''}
      ${f.subclase ? botonConfirmar('quitar-sub-' + id, 'Quitar la subclase', 'scl-quitar', `data-id="${esc(id)}"`, 'btn btn-peq btn-peligro') : ''}
      <button type="button" class="btn btn-peq" data-accion="scl-cerrar">Cerrar</button></div>
    ${f.subclase && !actual ? '<p class="tenue" style="font-size:13px;margin:8px 0 0">Al quitarla se borra el nombre. Los rasgos que escribiste a mano para ella se quedan: bórralos en Editar si ya no van.</p>' : ''}
  </div>`;
}

/* ---------- asistente del jugador ---------- */
function abrirSubida(id) {
  let prev = null; try { prev = JSON.parse(ls.get('mesa-subida-' + id) || 'null'); } catch (e) { /* nada */ }
  const s = subidaDe(id);
  const base = { id, a: s ? s.a : (+F(id).nivel || 1) + 1, paso: 0, pv: '', dado: '', tirado: false, subclase: '', mejora: { modo: '', a1: '', a2: '', dote: '', doteTexto: '' }, elec: {}, trucos: [], conjuros: [] };
  ui.sn = prev && prev.a === base.a ? { ...base, ...prev } : (s && s.propuesta ? { ...base, ...s.propuesta } : base);
  cargarCreador(); cargarCatalogoConj(); guardarSn();
}
function guardarSn() { if (ui.sn) ls.set('mesa-subida-' + ui.sn.id, JSON.stringify(ui.sn)); }
function pasosSubida() {
  const f = F(ui.sn.id); const c = claseDeFicha(f); const n = ui.sn.a;
  const rasgos = c ? rasgosDeNivel(c, n) : [];
  const p = [['pv', 'Puntos de vida']];
  if (eligeSubclaseEn(f, c, n)) p.push(['subclase', 'Tu subclase']);
  p.push(['rasgos', 'Rasgos nuevos']);
  if (rasgos.some((r) => /mejora de caracter|don épico/i.test(r.nombre))) p.push(['mejora', 'Mejora']);
  if (eleccionesDeSubida(f, c, n, ui.sn.mejora, ui.sn).length) p.push(['elecciones', 'Elecciones']);
  const { mg, fila, ant } = filasMagia(f, c, n, ui.sn);
  if (mg && fila && (nuevosTrucos(c, fila, ant) > 0 || nuevosConjuros(c, fila, ant) > 0)) p.push(['magia', 'Magia nueva']);
  p.push(['resumen', 'Resumen']);
  return p;
}
const nuevosTrucos = (c, fila, ant) => Math.max(0, numFila(fila, 'Trucos') - numFila(ant, 'Trucos'));
const nuevosConjuros = (c, fila, ant) => (c.nombre === 'Mago' ? 2 : Math.max(0, numFila(fila, 'Conjuros preparados') - numFila(ant, 'Conjuros preparados')));
function faltaSubida(k) {
  const sn = ui.sn; const f = F(sn.id); const c = claseDeFicha(f);
  if (k === 'pv') return sn.pv === '' ? 'Tira tu dado de golpe o escribe lo que sacaste' : '';
  if (k === 'mejora') { const m = sn.mejora; if (!m.modo) return 'Elige cómo mejorar'; if (m.modo === '2' && !m.a1) return 'Elige el atributo'; if (m.modo === '11' && (!m.a1 || !m.a2 || m.a1 === m.a2)) return 'Elige dos atributos distintos'; if (m.modo === 'dote' && !m.dote) return 'Elige una dote'; if (m.modo === 'dote' && atributoDeDote(m.dote) && !atributoDeDote(m.dote).ops.includes(m.a1)) return 'Elige el atributo que sube tu dote'; return ''; }
  if (k === 'subclase') return sn.subclase ? '' : 'Elige tu subclase';
  if (k === 'elecciones') return faltaEleccion(eleccionesDeSubida(f, c, sn.a, sn.mejora, sn), sn.elec);
  if (k === 'magia') { if (!catalogoConj) return 'Cargando conjuros…'; const { fila, ant } = filasMagia(f, c, sn.a, sn); const t = nuevosTrucos(c, fila, ant); const cj = nuevosConjuros(c, fila, ant); if (sn.trucos.length !== t) return `Elige ${t} truco${t === 1 ? '' : 's'}`; if (sn.conjuros.length !== cj) return `Elige ${cj} conjuro${cj === 1 ? '' : 's'}`; return ''; }
  return '';
}
function vistaSubida() {
  if (!datosCreador) { cargarCreador(); return '<section class="panel"><p class="tenue" style="margin:0">Preparando la subida de nivel…</p></section>'; }
  const sn = ui.sn; const f = F(sn.id); const c = claseDeFicha(f);
  const pasos = pasosSubida(); const i = Math.min(sn.paso, pasos.length - 1); const [k, titulo] = pasos[i];
  const fila = c ? c.tabla[sn.a - 1] : null; const ant = c ? c.tabla[sn.a - 2] : null;
  const con = modAtr(sn.id, 'CON'); const dado = c ? c.dado : 8; const extraPv = pvExtraPorNivel(f.rasgos); const deDonde = [(f.rasgos || []).some((r) => r.nombre === 'Aguante enano') ? 'tu Aguante enano' : '', (f.rasgos || []).some((r) => r.nombre === 'Dote: Duro') ? 'tu dote Duro' : '', (f.rasgos || []).some((r) => r.nombre === 'Resistencia dracónica') ? 'tu Resistencia dracónica' : ''].filter(Boolean).join(' y ');
  let cuerpo = '';
  if (k === 'pv') {
    cuerpo = `<p class="cr-guia">Tira tu <b>dado de golpe (d${dado})</b> y súmale tu modificador de Constitución (<b>${conSigno(con)}</b>)${extraPv ? ` y +${extraPv} por ${deDonde}` : ''}. Siempre ganas al menos 1 PV.</p>
      <div class="sn-dado">${ilustracion(`c:${c ? c.nombre : ''}`, f.clase, 'cr-ilu grande')}
        <div style="min-width:0;flex:1">
          ${sn.tirado && sn.aMano ? `<p class="sn-res">Escribiste un total de <b class="num">${sn.pv}</b> PV</p>` : sn.tirado ? `<p class="sn-res">Sacaste <b class="num">${sn.dado}</b> en el d${dado} → ganas <b class="num">${sn.pv}</b> PV</p>` : `<button type="button" class="btn btn-oro" data-accion="sn-tirar">Tirar d${dado} en la app</button>
          <p class="tenue" style="margin:10px 0 4px">¿Tiraste un dado de verdad? Escribe el total, ya sumado: ${enlacePorQue('pv', sn.id, `d${dado}${con + extraPv ? ` ${conSigno(con + extraPv)}` : ''}`)}</p>
          <div class="agregar" style="margin:0"><label class="sr" for="sn-fisico">Total de PV</label><input id="sn-fisico" type="number" min="1" inputmode="numeric" placeholder="total" data-borrador data-enter="sn-fisico" value="${val('sn-fisico')}"><button type="button" class="btn btn-peq" data-accion="sn-fisico">Usar este</button></div>`}
          <p class="tenue" style="margin:10px 0 0;font-size:14px">PV máximos: ${f.pvMax || 0} → <b>${(+f.pvMax || 0) + (+sn.pv || 0)}</b></p>
        </div></div>`;
  } else if (k === 'subclase') {
    const raro = f.subclase && !subclaseDeFicha(f, c) ? f.subclase : '';
    cuerpo = `<p class="cr-guia">Llegaste a tu nivel de subclase: elige tu especialidad de ${esc(c.nombre.toLowerCase())}. Te dará rasgos en los niveles que ves en cada carta${sn.a > nivelSubclase(c) ? `, y ahora mismo todo lo de hasta tu nivel ${sn.a}` : ''}. Tu DM lo revisa.</p>
      ${htmlEligeSubclase(c, sn.subclase === MANTENER_SUB ? '' : sn.subclase, 'sn-subclase', raro ? `<button type="button" class="cr-carta${sn.subclase === MANTENER_SUB ? ' elegida' : ''}" data-accion="sn-subclase" data-n="${MANTENER_SUB}" aria-pressed="${sn.subclase === MANTENER_SUB}">${ilustracion('c:' + c.nombre, c.nombre)}<span class="cr-carta-txt"><b>Mantener «${esc(raro)}»</b><small>La subclase de tu campaña. Sus rasgos los maneja tu DM.</small></span></button>` : '', fePorId(F(sn.id).fe))}`;
    if (subclaseDeNombre(c, sn.subclase) && !catalogoConj) cargarCatalogoConj();
  } else if (k === 'rasgos') {
    const scR = subclaseDeSubida(f, c, sn.a, sn);
    const rSub = scR ? rasgosSub(scR, desdeSub(f, c, sn.a), sn.a) : [];
    const varios = new Set(rSub.map((r) => r.nivel)).size > 1;
    const rs = c ? rasgosDeNivel(c, sn.a, !!scR) : [];
    const pintaSub = (r) => `<div class="sn-rasgo de-sub"><b>${esc(r.nombre)}</b>${r.texto ? `<p>${esc(r.texto)}</p>` : ''}</div>`;
    cuerpo = `<p class="cr-guia">Esto ganas al llegar a nivel ${sn.a}${fila && modDe(fila['Bonificador por competencia']) !== compDe(sn.id) ? `. ¡Tu bono de competencia sube a ${fila['Bonificador por competencia']}!` : '.'}</p>
      ${rs.length ? rs.map((r) => `<div class="sn-rasgo${r.subclase ? ' de-sub' : ''}"><b>${esc(r.nombre)}</b>${r.texto ? `<p>${esc(r.texto)}</p>` : ''}</div>`).join('') : rSub.length ? '' : `<p class="tenue">${c ? 'En este nivel tu clase no gana rasgos nuevos; solo PV y lo que cambie en la tabla.' : 'No reconozco tu clase en el SRD: tu DM añadirá lo que ganas.'}</p>`}
      ${rSub.length ? `<p class="sub">De tu subclase: ${esc(scR.nombre)}</p>${varios ? `<p class="tenue" style="margin:0 0 8px;font-size:14px">Como la eliges ahora, entra todo lo de tus niveles anteriores.</p>${htmlRasgosPorNivel(rSub, c.nombre, pintaSub)}` : rSub.map(pintaSub).join('')}` : ''}
      ${c && fila ? `<p class="sub">Tu tabla de ${esc(c.nombre)} en nivel ${sn.a}</p><ul class="lista">${Object.entries(fila).filter(([kk, v]) => !['Nivel', 'Rasgos de clase'].includes(kk) && v && v !== '—').map(([kk, v]) => `<li><span>${/^\d$/.test(kk) ? `Espacios de nivel ${kk}` : esc(kk)}</span><span class="val">${esc(ant && ant[kk] && ant[kk] !== v ? `${ant[kk]} → ${v}` : v)}</span></li>`).join('')}</ul>` : ''}`;
  } else if (k === 'mejora') {
    const m = sn.mejora; const at = f.atributos || {};
    const epico = c && rasgosDeNivel(c, sn.a).some((r) => /don épico/i.test(r.nombre));
    const dotes = (datosCreador.dotes || []).filter((d) => (epico ? d.categoria === 'don épico' : ['generales', 'origen'].includes(d.categoria)) && d.nombre !== 'Mejora de característica');
    const selAtr = (campo, excl) => `<select class="campo" data-cambio="sn-mejora" data-c="${campo}"><option value="">Elige</option>${ATRIBUTOS.filter((a) => a !== excl).map((a) => `<option value="${a}"${m[campo] === a ? ' selected' : ''}${(+at[a] || 10) >= 20 ? ' disabled' : ''}>${NOMBRE_ATRIBUTO[a]} (${at[a] ?? '—'})</option>`).join('')}</select>`;
    cuerpo = `<p class="cr-guia">${epico ? 'Elige un don épico o sube atributos.' : 'Puedes subir atributos (máximo 20) o elegir una dote en su lugar.'}</p>
      <div class="cr-opciones">${[['2', '+2 a un atributo'], ['11', '+1 a dos atributos'], ['dote', epico ? 'Un don épico' : 'Una dote']].map(([kk, t]) => `<button type="button" class="cr-op${m.modo === kk ? ' elegida' : ''}" data-accion="sn-modo" data-m="${kk}" aria-pressed="${m.modo === kk}"><b>${t}</b></button>`).join('')}</div>
      ${m.modo === '2' ? `<div style="margin-top:10px"><label class="etq">Atributo que sube +2</label>${selAtr('a1')}</div>` : ''}
      ${m.modo === '11' ? `<div class="form-grid dos" style="margin-top:10px"><div><label class="etq">+1 a</label>${selAtr('a1')}</div><div><label class="etq">+1 a</label>${selAtr('a2', m.a1)}</div></div>` : ''}
      ${m.modo === 'dote' ? `<div class="cr-opciones" style="margin-top:10px">${dotes.map((d) => `<button type="button" class="cr-op${m.dote === d.nombre ? ' elegida' : ''}" data-accion="sn-dote" data-n="${esc(d.nombre)}" aria-pressed="${m.dote === d.nombre}"><b>${esc(d.nombre)}</b><small>${esc(d.cabecera)}</small>${textoMas(d.texto, 240, `dote:${d.nombre}`)}</button>`).join('')}</div><p class="tenue" style="font-size:14px;margin:6px 0 0">Revisa los requisitos de la dote; tu DM lo confirma al aprobar.</p>${(() => { const da = atributoDeDote(m.dote); return da ? `<div style="margin-top:10px"><label class="etq">Tu dote también sube +1 a</label><select class="campo" data-cambio="sn-mejora" data-c="a1"><option value="">Elige</option>${da.ops.map((a) => `<option value="${a}"${m.a1 === a ? ' selected' : ''}${(+at[a] || 10) >= da.max ? ' disabled' : ''}>${NOMBRE_ATRIBUTO[a]} (${at[a] ?? '—'})</option>`).join('')}</select></div>` : ''; })()}` : ''}`;
  } else if (k === 'elecciones') {
    cuerpo = `<p class="cr-guia">Esto que ganas lo decides tú. La app lo suma a tu ficha.</p>${htmlElecciones(eleccionesDeSubida(f, c, sn.a, sn.mejora, sn), sn.elec, 'sn-elec')}`;
  } else if (k === 'magia') {
    if (!catalogoConj) cargarCatalogoConj();
    const { mg, fila, ant } = filasMagia(f, c, sn.a, sn);
    const t = nuevosTrucos(c, fila, ant); const cj = nuevosConjuros(c, fila, ant); const maxN = nivelMaxConjuro(fila);
    const siempre = mg.sub ? (mg.sub.lanzador.siempre || []).map(norm) : [];
    const tiene = new Set([...libroDe(sn.id).map(([, x]) => norm(x.nombre)), ...siempre]);
    const deClase = (catalogoConj || []).filter((x) => (x.clases || []).some((kk) => norm(kk) === norm(mg.lista)) && !tiene.has(norm(x.nombre)));
    const lista = (filtro, sel, max, accion) => `<div class="cr-conjs">${deClase.filter(filtro).map((x) => { const mm = sel.some((y) => y.nombre === x.nombre); return `<label class="cr-conj${mm ? ' marcada' : ''}"><input type="checkbox"${mm ? ' checked' : ''}${!mm && sel.length >= max ? ' disabled' : ''} data-accion="${accion}" data-n="${esc(x.nombre)}"> <span><b>${esc(x.nombre)}</b> <small class="tenue">${x.nivel ? `Nivel ${x.nivel}` : 'Truco'}</small>${x.conc ? ' <span class="chip conc">◈</span>' : ''}<small>${esc([x.escuela, x.tiempo, x.alcance, x.dano ? `${x.dano} ${x.tipo}` : x.cura ? `cura ${x.cura}` : ''].filter(Boolean).join(' · '))}</small>${textoMas(x.texto, 150, `conj:${x.nombre}`, 'tenue')}</span></label>`; }).join('')}</div>`;
    const esp = espaciosDeFila(fila); const espAnt = espaciosDeFila(ant);
    cuerpo = `<p class="cr-guia">${mg.sub && !ant ? `Tu subclase te da magia de la lista del ${esc(mg.lista.toLowerCase())} (con ${NOMBRE_ATRIBUTO[mg.aptitud]}).${siempre.length ? ` Ya conoces ${esc(mg.sub.lanzador.siempre.join(', '))}.` : ''} ` : 'Tu magia crece. '}Espacios de conjuro: ${Object.entries(esp).map(([kk, v]) => `nivel ${kk.slice(1)}: <b>${espAnt[kk] && espAnt[kk] !== v ? `${espAnt[kk]} → ${v}` : v}</b>`).join(', ') || '—'}. ${cj ? `Puedes aprender conjuros de hasta nivel <b>${maxN}</b>.` : ''} El DM revisa lo que elijas.</p>
      ${t ? `<p class="sub">Trucos nuevos <span class="tenue">(${sn.trucos.length} de ${t})</span></p>${lista((x) => x.nivel === 0, sn.trucos, t, 'sn-truco')}` : ''}
      ${cj ? `<p class="sub">Conjuros nuevos <span class="tenue">(${sn.conjuros.length} de ${cj})</span></p>${lista((x) => x.nivel >= 1 && x.nivel <= maxN, sn.conjuros, cj, 'sn-conj')}` : ''}`;
  } else {
    cuerpo = htmlCambiosSubida(sn.id, sn) + `<div class="fila" style="margin-top:14px"><button type="button" class="btn btn-oro" data-accion="sn-enviar" ${pasos.some(([kk]) => faltaSubida(kk)) ? 'disabled' : ''}>${esDM() ? 'Aplicar la subida' : 'Enviar al DM'}</button></div>`;
  }
  const falta = faltaSubida(k);
  return `<section class="panel creador subida">
    <div class="fila-sep"><h2 class="panel-titulo" style="margin:0">${esc(f.nombre)} sube a nivel ${sn.a}</h2><button type="button" class="btn btn-peq" data-accion="sn-salir">Salir</button></div>
    <ol class="cr-pasos">${pasos.map(([pk, pt], j) => `<li class="${j === i ? 'actual' : j < i ? 'hecho' : ''}"><button type="button" data-accion="sn-ir" data-p="${j}" ${j > i && pasos.slice(0, j).some(([qk]) => faltaSubida(qk)) ? 'disabled' : ''}><span class="num">${j + 1}</span> ${pt}</button></li>`).join('')}</ol>
    <h3 class="cr-titulo">${i + 1}. ${titulo}</h3>${cuerpo}
    ${k !== 'resumen' ? `<div class="cr-nav">${i > 0 ? '<button type="button" class="btn" data-accion="sn-paso" data-d="-1">◀ Anterior</button>' : '<span></span>'}<span class="tenue cr-falta">${esc(falta)}</span><button type="button" class="btn btn-oro" data-accion="sn-paso" data-d="1" ${falta ? 'disabled' : ''}>Siguiente ▶</button></div>` : '<div class="cr-nav"><button type="button" class="btn" data-accion="sn-paso" data-d="-1">◀ Anterior</button></div>'}
  </section>`;
}
// Antes → después (lo ven el jugador en el resumen y el DM al revisar)
function htmlCambiosSubida(id, p) {
  if (!datosCreador) { cargarCreador(); return '<p class="tenue">Cargando…</p>'; }
  const r = calcularSubida(id, p); const f = F(id); const nf = r.ficha;
  const fila = (t, a, b) => `<li><span>${t}</span><span class="val">${a === b ? esc(String(b)) : `${esc(String(a ?? '—'))} → ${esc(String(b ?? '—'))}`}</span></li>`;
  const cambiosAtr = ATRIBUTOS.filter((a) => r.viejos[a] !== r.nuevos[a]);
  const espTxt = (e) => Object.entries(e || {}).map(([k, v]) => `${v}×N${k.slice(1)}`).join(' ') || '—';
  return `<ul class="lista sn-cambios">
    ${fila('Nivel', f.nivel || 1, r.n)}${(f.subclase || '') !== (nf.subclase || '') ? fila('Subclase', f.subclase || '—', nf.subclase) : ''}
    ${fila('PV máximos', f.pvMax || 0, nf.pvMax)}<li><span class="tenue" style="font-size:14px">${p.aMano ? `Total escrito a mano: ${esc(String(p.pv))} (ya con ${conSigno(modAtr(id, 'CON'))} CON)` : `Dado: ${esc(String(p.dado || '—'))} · ${conSigno(modAtr(id, 'CON'))} CON`}${r.pvGanados !== +p.pv ? ' · más lo que sube la CON en todos los niveles' : ''}</span><span></span></li>
    ${fila('Bono de competencia', conSigno(r.compVieja), conSigno(r.compNueva))}
    ${f.velocidad !== nf.velocidad ? fila('Velocidad', f.velocidad, nf.velocidad) : ''}${f.iniciativa !== nf.iniciativa ? fila('Iniciativa', iniDe(id), nf.iniciativa) : ''}${String(f.ca ?? '') !== String(nf.ca ?? '') ? fila('CA sin armadura', f.ca, nf.ca) : ''}
    ${cambiosAtr.map((a) => fila(NOMBRE_ATRIBUTO[a], r.viejos[a], r.nuevos[a])).join('')}
    ${f.cd || nf.cd ? fila('CD de conjuros', f.cd, nf.cd) + fila('Ataque de conjuro', f.ataqueConjuro, nf.ataqueConjuro) : ''}
    ${JSON.stringify(f.espacios || {}) !== JSON.stringify(nf.espacios || {}) ? fila('Espacios de conjuro', espTxt(f.espacios), espTxt(nf.espacios)) : ''}
    ${(nf.recursos || []).filter((x) => { const v = (f.recursos || []).find((y) => y.id === x.id); return !v || v.max !== x.max; }).map((x) => fila(x.nombre, ((f.recursos || []).find((y) => y.id === x.id) || {}).max ?? 'nuevo', x.max)).join('')}
  </ul>
  ${r.nuevosRasgos.length ? `<p class="sub">Rasgos nuevos</p><p style="margin:0">${esc(r.nuevosRasgos.map((x) => x.nombre).join(' · '))}</p>` : ''}
  ${r.gSub && r.gSub.conjuros.length ? `<p class="sub">Siempre preparados (de tu subclase)</p><p style="margin:0">${esc(r.gSub.conjuros.map((x) => x.nombre).join(' · '))}</p>` : ''}
  ${r.gSub && r.gSub.mascota ? `<p class="sub">Compañero</p><p style="margin:0">${esc(`${r.gSub.mascota.especie}: CA ${r.gSub.mascota.ca} · ${r.gSub.mascota.pvMax} PV`)}</p>` : ''}
  ${(p.trucos || []).length || (p.conjuros || []).length ? `<p class="sub">Magia nueva</p><p style="margin:0">${esc([...(p.trucos || []), ...(p.conjuros || [])].map((x) => x.nombre).join(' · '))}</p>` : ''}
  ${(nf.salvaciones || []).some((s, k) => s.valor !== ((f.salvaciones || [])[k] || {}).valor) || (nf.habilidades || []).some((s, k) => s.valor !== ((f.habilidades || [])[k] || {}).valor) ? `<p class="sub">Salvaciones y habilidades</p><p style="margin:0">${esc([...(nf.salvaciones || []), ...(nf.habilidades || [])].map((s) => `${s.nombre} ${s.valor}`).join(' · '))}</p>` : ''}`;
}

/* ---------- DM: otorgar y revisar ---------- */
function htmlSubidasDM() {
  const l = listaPj().filter(([id]) => (subidaDe(id) || {}).estado === 'enviada');
  if (!l.length) return '';
  return `<section class="panel solicitudes"><h2 class="panel-titulo">Subidas de nivel por revisar <span class="extra">${l.length}</span></h2>
    ${l.map(([id]) => { const s = subidaDe(id); return `<details class="pl-perfil solicitud" data-abrir="sub:${esc(id)}" open><summary>${avatar(id)} <b>${esc(F(id).nombre)}</b> <span class="tenue">· nivel ${F(id).nivel || 1} → ${s.a}</span></summary>
      ${htmlCambiosSubida(id, s.propuesta || {})}
      <div class="fila" style="margin-top:10px"><button type="button" class="btn btn-oro btn-peq" data-accion="sub-aprobar" data-id="${esc(id)}"${ui.esperando ? ' disabled' : ''}>${ui.esperando === 'sub:' + id ? 'Cargando…' : 'Aprobar'}</button>
        <label class="sr" for="sub-motivo-${esc(id)}">Qué cambiar</label><input class="campo" id="sub-motivo-${esc(id)}" data-borrador placeholder="Qué debe cambiar" value="${val('sub-motivo-' + id)}" style="flex:1;min-width:160px"><button type="button" class="btn btn-peq" data-accion="sub-cambios" data-id="${esc(id)}">Pedir cambios</button>
        ${botonConfirmar('cancelar-sub-' + id, 'Cancelar la subida', 'sub-cancelar', `data-id="${esc(id)}"`, 'btn btn-peq btn-peligro')}</div></details>`; }).join('')}
  </section>`;
}
const estadoSubidaTxt = (id) => { const s = subidaDe(id); if (!s) return ''; return s.estado === 'enviada' ? `Nivel ${s.a}: por revisar` : s.estado === 'cambios' ? `Nivel ${s.a}: pediste cambios` : `Nivel ${s.a}: esperando al jugador`; };

// Aviso en la mesa: «¡Laila alcanza el nivel 4!» (dura un minuto)
function htmlAnuncio() {
  const a = E.anuncio; if (!a || !a.ts || Date.now() - a.ts > 60000) return '';
  clearTimeout(htmlAnuncio.t); htmlAnuncio.t = setTimeout(render, 60000 - (Date.now() - a.ts) + 200);
  return `<div class="anuncio" role="status">${srcDe(a.img) ? `<img src="${srcDe(a.img)}" alt="">` : '<span class="anuncio-estrella" aria-hidden="true">✦</span>'}<div><b>${esc(a.texto)}</b>${a.sub ? `<small>${esc(a.sub)}</small>` : ''}</div></div>`;
}

function fijarDadoSubida(r) {
  const sn = ui.sn; const f = F(sn.id);
  sn.dado = r; sn.pv = Math.max(1, r + modAtr(sn.id, 'CON') + pvExtraPorNivel(f.rasgos)); sn.tirado = true; sn.aMano = false; guardarSn();
}
function alternarConjSubida(campo, nombre) {
  const sn = ui.sn; const c = claseDeFicha(F(sn.id)); const { fila, ant } = filasMagia(F(sn.id), c, sn.a, sn);
  const max = campo === 'trucos' ? nuevosTrucos(c, fila, ant) : nuevosConjuros(c, fila, ant);
  const i = sn[campo].findIndex((x) => x.nombre === nombre);
  if (i >= 0) sn[campo].splice(i, 1);
  else if (sn[campo].length < max) { const x = (catalogoConj || []).find((y) => y.nombre === nombre); if (x) { const { clases, ...copia } = x; sn[campo].push(copia); } }
  guardarSn();
}
function aplicarSubida(id, p) {
  const r = calcularSubida(id, p); const nf = r.ficha;
  const u = { [`personajes/${id}/ficha`]: nf, [`personajes/${id}/subida`]: null };
  u[`personajes/${id}/estado/pv`] = Math.min(nf.pvMax, pvDe(id) + r.pvGanados);
  for (let k = 1; k <= 9; k++) u[`personajes/${id}/estado/espacios/n${k}`] = (nf.espacios || {})['n' + k] || null;
  let i = 0; for (const cj of [...(p.trucos || []), ...(p.conjuros || []), ...(r.gSub ? r.gSub.conjuros : [])]) u[`personajes/${id}/estado/libro/${nuevoId('cj')}${i++}`] = { ...cj, orden: Date.now() + i };
  if (r.gSub && r.gSub.mascota) u[`personajes/${id}/mascota`] = r.gSub.mascota;
  u.anuncio = { texto: `¡${nf.nombre} alcanza el nivel ${r.n}!`, sub: r.nuevosRasgos.map((x) => x.nombre).join(' · '), img: nf.retrato || '', ts: Date.now() };
  sync.escribir(u);
  aviso(`${nf.nombre} ya es nivel ${r.n} (+${r.pvGanados} PV)`);
}
function htmlBannerSubida(id) {
  const s = subidaDe(id); if (!s || !puedeVer(id)) return '';
  if (s.estado === 'enviada') return `<div class="ancho banner-subida espera" role="status"><span class="anuncio-estrella" aria-hidden="true">✦</span><span>Tu subida a nivel ${s.a} espera la revisión del DM.</span>${esDM() ? `<button type="button" class="btn btn-peq" data-accion="sub-abrir" data-id="${esc(id)}">Rehacerla</button>` : ''}</div>`;
  return `<div class="ancho banner-subida" role="status"><span class="anuncio-estrella" aria-hidden="true">✦</span><span><b>¡Subiste a nivel ${s.a}!</b>${s.estado === 'cambios' && s.rechazo ? ` El DM pidió cambios: «${esc(s.rechazo)}»` : ' El asistente te dice qué ganas y qué puedes elegir.'}</span><button type="button" class="btn btn-oro btn-peq" data-accion="sub-abrir" data-id="${esc(id)}">Subir de nivel</button></div>`;
}

function vistaHoja(id) {
  const f = F(id); const s = S(id); const pv = pvDe(id);
  const pistas = porOrden(s.pistas, (p) => p.ts || 0).map(([, p]) => p);
  const notasId = `notas-${id}`;
  const niveles = Array.from({ length: 9 }, (_, i) => i + 1).filter((n) => +((f.espacios || {})['n' + n] || 0) > 0);
  const conjPorNivel = {};
  for (const c of f.conjuros || []) (conjPorNivel[c.nivel || 1] = conjPorNivel[c.nivel || 1] || []).push(c);
  const datos = [f.raza, [f.clase, f.subclase].filter(Boolean).join(' · '), f.nivel ? `Nivel ${f.nivel}` : '', f.edad, f.alineamiento].filter(Boolean).join(' · ');
  const t = turnoDe();
  const mio = !!t && t.tipo === 'pj' && t.ref === id;
  const banner = C().activo ? `<div class="ancho banner-turno${mio ? ' mio' : ''}" role="status">${icono('espadas')}<span>${mio ? '¡Es tu turno!' : `Ronda ${C().ronda} · Turno de ${esc(!t ? '—' : ocultoP(t) && !esDM() ? 'alguien más' : nombreP(t))}`}</span></div>` : '';
  return `<div class="hoja" style="--c:${f.color}">
    ${banner}
    ${htmlBannerSubida(id)}
    <section class="panel ancho cabeza">
      ${avatar(id, 'cabeza-avatar')}
      <div>
        ${f.epiteto ? `<div class="epiteto">${esc(f.epiteto)}</div>` : ''}
        <h1>${esc(f.nombre)}</h1>
        ${datos ? `<div class="datos">${esc(datos)}</div>` : ''}
        ${chipFe(f.fe)}
        <div class="cabeza-acciones">
          ${puedeVer(id) ? `<button type="button" class="btn btn-peq" data-accion="fe-abrir" data-id="${esc(id)}">${f.fe ? 'Cambiar' : 'Elegir'} ${esBrujo(f) ? 'patrón' : 'fe'}</button>` : ''}
          <button type="button" class="btn btn-peq" data-accion="pj-editar" data-id="${esc(id)}">Editar ficha</button>
          <button type="button" class="btn btn-peq" data-accion="cambiar">Cambiar de personaje</button>
          ${abierto(id) ? `<button type="button" class="btn btn-peq" data-accion="bloquear" data-id="${esc(id)}">Bloquear</button>` : ''}
        </div>
      </div>
    </section>
    ${C().activo ? `<a class="ancho panel aviso-combate" href="#combate">${icono('espadas')}<span><b>Estás en combate</b><small>Ataca y sigue el orden en la pestaña Combate</small></span></a>` : ''}

    <div class="columna">
      <section class="panel">
        <h2 class="panel-titulo">Puntos de vida</h2>
        ${tienePv(id) ? `<div class="pv-grande">
          <div class="pv-cifra num">${pv}<small> / ${f.pvMax}</small>${pvTempDe(id) ? `<small class="pv-temp"> +${pvTempDe(id)} temp.</small>` : ''}</div>
          <div class="pv-ajuste">
            <button type="button" class="btn btn-red btn-peligro" data-accion="pv" data-id="${esc(id)}" data-d="-1" aria-label="Restar 1 PV">−</button>
            <button type="button" class="btn btn-red btn-bien" data-accion="pv" data-id="${esc(id)}" data-d="1" aria-label="Sumar 1 PV">+</button>
          </div>
        </div>
        <div class="barra-pv ${nivelPv(pv, f.pvMax)}" style="height:12px;margin:12px 0"><span style="width:${pct(pv, f.pvMax)}%"></span></div>
        <div class="pv-ajuste">
          <label class="sr" for="pv-cant">Cantidad</label>
          <input id="pv-cant" type="number" inputmode="numeric" min="1" max="999" placeholder="0" data-borrador value="${esc(ui.borradores['pv-cant'] ?? '')}">
          <button type="button" class="btn btn-peligro" data-accion="pv-cant" data-id="${esc(id)}" data-tipo="dano">Recibir daño</button>
          <button type="button" class="btn btn-bien" data-accion="pv-cant" data-id="${esc(id)}" data-tipo="cura">Curar</button>
        </div>
        <div class="pv-ajuste" style="margin-top:8px">
          <label class="sr" for="pvtemp-cant">Puntos de golpe temporales</label>
          <input id="pvtemp-cant" type="number" inputmode="numeric" min="1" max="999" placeholder="${pvTempDe(id) || 0}" data-borrador value="${esc(ui.borradores['pvtemp-cant'] ?? '')}">
          <button type="button" class="btn" data-accion="pvtemp-poner" data-id="${esc(id)}">${pvTempDe(id) ? 'Cambiar temporales' : 'PG temporales'}</button>
          ${pvTempDe(id) ? `<button type="button" class="btn" data-accion="pvtemp-quitar" data-id="${esc(id)}">Quitar</button>` : ''}
          ${infoRegla('concepto', 'Puntos de golpe temporales')}
        </div>
        <p class="ayuda" style="margin:6px 0 0">Los temporales se gastan antes que tus PV, no se suman (si te dan otros, eliges con cuáles te quedas) y se van con el descanso largo.</p>` : '<p class="tenue" style="margin:0">Los PV máximos están por definir. Agrégalos con «Editar ficha».</p>'}
        <div class="vitales" style="margin-top:14px">
          <div class="vital"><b class="num">${esc(dato(caDe(id).valor))}</b><span>CA</span>${caDe(id).nota ? `<small>${esc(caDe(id).nota)}</small>` : ''}</div>
          <div class="vital"><b class="num">${esc(dato(iniDe(id)))}</b><span>Iniciativa</span></div>
          <div class="vital"><b>${esc(f.velocidad || '—')}</b><span>Velocidad</span></div>
          <div class="vital"><b class="num">${esc(f.cd || f.competencia || '+2')}</b><span>${f.cd ? 'CD conjuros' : 'Competencia'}</span></div>
        </div>${htmlAvisosArmadura(id)}
      </section>

      <section class="panel">
        <h2 class="panel-titulo">Recursos y estados</h2>
        ${niveles.map((n) => `<div class="recurso"><div><div class="recurso-nombre">Espacios de nivel ${n}</div>${n === niveles[0] ? `<div class="recurso-det">Toca para gastar o recuperar.${f.ataqueConjuro ? ` Ataque de conjuro ${esc(f.ataqueConjuro)}.` : ''}</div>` : ''}</div>${pips(espDe(id, n), +f.espacios['n' + n], 'esp', `data-id="${esc(id)}" data-n="${n}"`, 'conjuro')}</div>`).join('')}
        ${(niveles.length || s.concentra) ? `<div class="recurso"><div style="min-width:0;flex:1"><div class="recurso-nombre">Concentración ${infoRegla('concepto', 'Concentración')}</div>${s.concentra ? `${chipConc(id, ' style="margin-top:4px"')}${pierdeConc(id) ? '<p class="ayuda" style="margin:6px 0 0">A 0 PV quedas inconsciente y pierdes la concentración. Toca «Terminar».</p>' : ''}` : `<div class="agregar" style="margin-top:6px"><label class="sr" for="conc-in">Conjuro en concentración</label><input id="conc-in" placeholder="Conjuro" data-borrador data-enter="conc-poner" data-id="${esc(id)}" value="${esc(ui.borradores['conc-in'] ?? '')}"><button type="button" class="btn btn-peq" data-accion="conc-poner" data-id="${esc(id)}">Concentrar</button></div>`}</div>${s.concentra ? `<button type="button" class="btn btn-peq" data-accion="conc-fin" data-id="${esc(id)}">Terminar</button>` : ''}</div>` : ''}
        ${(f.recursos || []).map((r) => {
          const v = recDe(id, r);
          const control = r.max > 5
            ? `<div class="contador"><button type="button" class="btn btn-red btn-peq" data-accion="rec-delta" data-id="${esc(id)}" data-k="${esc(r.id)}" data-d="-1" aria-label="Restar">−</button><b class="num">${v}</b><button type="button" class="btn btn-red btn-peq" data-accion="rec-delta" data-id="${esc(id)}" data-k="${esc(r.id)}" data-d="1" aria-label="Sumar">+</button></div>`
            : pips(v, r.max, 'rec', `data-id="${esc(id)}" data-k="${esc(r.id)}"`);
          const rc = recargaDe(f, r); const recarga = rc === 'uno' ? 'Recupera 1 uso con descanso corto y todos con el largo.' : rc === 'corto' ? 'Se recupera con descanso corto o largo.' : rc === 'largo' ? 'Se recupera con descanso largo.' : '';
          return `<div class="recurso"><div><div class="recurso-nombre">${(f.rasgos || []).some((x) => norm(x.nombre) === norm(r.nombre)) ? enlaceRegla('rasgo', r.nombre, 'pj:' + id) : esc(r.nombre)}${r.max > 5 ? ` <span class="tenue num">(máx. ${r.max})</span>` : ''}</div>${r.detalle || recarga ? `<div class="recurso-det">${esc([r.detalle && !/[.!?]$/.test(r.detalle) ? r.detalle + '.' : r.detalle, recarga].filter(Boolean).join(' '))}</div>` : ''}</div>${control}</div>`;
        }).join('')}
        <div class="recurso"><div style="min-width:0;flex:1"><div class="recurso-nombre">Estados ${infoRegla('concepto', 'Estado')}</div>
          ${estadosDe('pj:' + id).length ? listaEfectos('pj:' + id, { enlace: true, quitar: true }) : '<span class="tenue" style="font-size:15px">Ninguno</span>'}
          ${avisoConcEstado('pj:' + id)}
          <div class="agregar">${selectorEstado('pj:' + id, 'hoja')}</div>
        </div></div>
      </section>

      ${ataquesPj(id).length ? `<section class="panel">
        <h2 class="panel-titulo">Ataques</h2>
        ${htmlListaAtaques(id, false)}
        ${!C().activo && ui.borradores['ja-detalle'] ? `<p class="tenue num" style="margin:8px 0 0;font-size:14px">${esc(ui.borradores['ja-detalle'])}</p>` : ''}
        ${C().activo ? '<p class="tenue" style="margin:8px 0 0;font-size:14px">Lo que tires aquí queda listo en el panel Atacar de la pestaña Combate.</p>' : ''}
      </section>` : ''}

      ${htmlLibro(id)}
    </div>

    <div class="columna">
      <section class="pergamino">
        <h2 class="panel-titulo">Solo tú lo sabes</h2>
        <div class="pistas">${pistas.length ? pistas.map(htmlPista).join('') : '<p style="margin:0">Todavía nada. Aquí aparecen las pistas privadas que te mande el DM.</p>'}</div>
      </section>

      <section class="panel">
        <h2 class="panel-titulo">Mis notas</h2>
        <label class="sr" for="${notasId}">Notas personales</label>
        <textarea class="campo" id="${notasId}" data-borrador data-notas="${esc(id)}" placeholder="Apuntes, sospechas, nombres…">${esc(ui.borradores[notasId] ?? s.notas ?? '')}</textarea>
      </section>

      <section class="panel">
        <h2 class="panel-titulo">Atributos</h2>
        <div class="atributos">${ATRIBUTOS.map((k) => { const raw = (f.atributos || {})[k]; const ok = raw !== '' && raw != null; return `<div class="atr"><span>${k}</span><b class="num">${ok ? +raw : '—'}</b><small class="num">${ok ? mod(+raw) : '?'}</small></div>`; }).join('')}</div>
        ${((f.salvaciones || []).length || (f.habilidades || []).length) ? `<div class="dos-col" style="margin-top:16px">
          ${(f.salvaciones || []).length ? `<div><p class="sub">Tiradas de salvación ${infoRegla('concepto', 'Tirada de salvación')}</p><ul class="lista">${f.salvaciones.map((x) => `<li><span>${esc(x.nombre)}</span><span class="val">${esc(x.valor)}</span></li>`).join('')}</ul>${auraDe(id) ? `<p class="ayuda" style="margin:6px 0 0">Aura de protección: suma además ${conSigno(auraDe(id))} a cualquier salvación, tuya o de tus aliados cercanos.</p>` : ''}</div>` : ''}
          ${(f.habilidades || []).length ? `<div><p class="sub">Habilidades ${infoRegla('concepto', 'Habilidad')}</p><ul class="lista">${f.habilidades.map((x) => `<li><span>${enlaceHab(x.nombre)}${esPericia(f, x) ? ' <small class="tenue">pericia</small>' : ''}</span><span class="val">${esc(x.valor)}</span></li>`).join('')}</ul>${medioComp(id) ? `<p class="ayuda" style="margin:6px 0 0">Aprendiz de mucho: en las demás habilidades suma ${conSigno(medioComp(id))}.</p>` : ''}</div>` : ''}
        </div>` : ''}
      </section>

      ${(f.rasgos || []).length ? `<section class="panel">
        <h2 class="panel-titulo">Rasgos ${infoRegla('concepto', 'Rasgo')}</h2>
        ${f.rasgos.map((r) => `<div class="rasgo${r.sub ? ' de-sub' : ''}"><b>${enlaceRegla('rasgo', r.nombre, 'pj:' + id)}</b>${r.sub ? ` <span class="chip sub-chip">${esc(r.sub)}</span>` : ''}${r.texto ? `<p>${esc(r.texto)}</p>` : ''}</div>`).join('')}
      </section>` : ''}

      ${htmlInventario(id)}
      ${mascotaDe(id) ? `<section class="panel"><h2 class="panel-titulo">Mascota</h2>${htmlMascotaTarjeta(id, false)}${C().activo ? '<p class="tenue" style="margin:8px 0 0;font-size:14px">En combate, sus ataques están en tu panel Atacar.</p>' : ''}</section>` : ''}

      ${(f.personalidad || f.objetivo || f.origen || f.apariencia || f.historia || (f.hitos || []).length) ? `<section class="panel">
        <h2 class="panel-titulo">Quién es</h2>
        ${f.origen ? `<div class="rasgo"><b>Origen</b><p>${esc(f.origen)}</p></div>` : ''}
        ${f.apariencia ? `<div class="rasgo"><b>Apariencia</b><p>${esc(f.apariencia)}</p></div>` : ''}
        ${f.personalidad ? `<div class="rasgo"><b>Personalidad</b><p>${esc(f.personalidad)}</p></div>` : ''}
        ${f.historia ? `<div class="rasgo"><b>Historia</b><p class="pre">${esc(f.historia)}</p></div>` : ''}
        ${f.objetivo ? `<div class="rasgo"><b>Objetivo</b><p>${esc(f.objetivo)}</p></div>` : ''}
        ${(f.hitos || []).length ? `<div class="rasgo"><b>Momentos importantes</b><ul class="vinetas">${f.hitos.map((h) => `<li>${esc(h)}</li>`).join('')}</ul></div>` : ''}
      </section>` : ''}
      ${f.cita ? `<p class="cita">«${esc(f.cita)}»</p>` : ''}
    </div>
  </div>`;
}

/* ---------- Creador / editor de personajes ---------- */
const LISTAS = {
  salvaciones: { etq: 'Tiradas de salvación', ayuda: 'Una por línea: Nombre +bono', ej: 'Fuerza +4\nConstitución +4' },
  habilidades: { etq: 'Habilidades', ayuda: 'Una por línea: Nombre +bono', ej: 'Atletismo +4\nPercepción +2' },
  ataques: { etq: 'Ataques extra', ayuda: 'Las armas equipadas en el Inventario ya salen solas. Aquí van otros (conjuros de ataque, ataques especiales), una por línea: Nombre | bono | daño', ej: 'Rayo de fuego | +5 | 1d10 fuego' },
  trucos: { etq: 'Trucos (mejor usa el Libro de conjuros de la ficha)', ayuda: 'Uno por línea: Nombre: descripción', ej: 'Luz: Un objeto brilla como una antorcha.' },
  conjuros: { etq: 'Conjuros (mejor usa el Libro de conjuros de la ficha)', ayuda: 'Uno por línea: nivel | Nombre | descripción', ej: '1 | Curar heridas | Recupera 1d8 + mod PV al tocar.' },
  rasgos: { etq: 'Rasgos', ayuda: 'Uno por línea: Nombre: descripción', ej: 'Visión en la oscuridad: Ves hasta 18 m sin luz.' },
  recursos: { etq: 'Recursos con usos', ayuda: 'Uno por línea: Nombre | máximo | recarga (corto, largo o ninguna) | detalle opcional', ej: 'Segundo aliento | 1 | corto | Recuperas 1d10 + nivel PV\nFlechas | 20 | ninguna' },
  equipo: { etq: 'Equipo base', ayuda: 'Uno por línea. Mejor usa el Inventario de la ficha: ahí las armas y armaduras calculan sus bonos.', ej: 'Cota de malla\nMochila de explorador' },
  hitos: { etq: 'Momentos importantes', ayuda: 'Uno por línea', ej: 'Encontró la llave del faro' },
};

function listaATexto(campo, arr) {
  return (arr || []).map((x) => {
    switch (campo) {
      case 'salvaciones': case 'habilidades': return `${x.nombre} ${x.valor}`.trim();
      case 'ataques': return [x.nombre, x.bono, x.dano].join(' | ');
      case 'trucos': case 'rasgos': return x.texto ? `${x.nombre}: ${x.texto}` : x.nombre;
      case 'conjuros': return [x.nivel, x.nombre, x.texto].join(' | ');
      case 'recursos': return [x.nombre, x.max, x.recarga, x.detalle].filter((v) => v !== '' && v != null).join(' | ');
      default: return String(x);
    }
  }).join('\n');
}

function textoALista(campo, texto) {
  return lineas(texto).map((l) => {
    const p = l.split('|').map((s) => s.trim());
    switch (campo) {
      case 'salvaciones': case 'habilidades': { const m = l.match(/^(.*?)\s*([+\-−]?\d+)$/); return m ? { nombre: m[1].trim(), valor: (m[2][0] === '-' || m[2][0] === '−' ? '-' : '+') + m[2].replace(/^[+\-−]/, '') } : { nombre: l, valor: '' }; }
      case 'ataques': return { nombre: p[0] || l, bono: p[1] || '', dano: p.slice(2).join(' | ') };
      case 'trucos': case 'rasgos': { const i = l.indexOf(':'); return i > 0 ? { nombre: l.slice(0, i).trim(), texto: l.slice(i + 1).trim() } : { nombre: l, texto: '' }; }
      case 'conjuros': { if (p.length >= 2 && /^\d$/.test(p[0])) return { nivel: +p[0], nombre: p[1], texto: p.slice(2).join(' | ') }; const i = l.indexOf(':'); return { nivel: 1, nombre: i > 0 ? l.slice(0, i).trim() : l, texto: i > 0 ? l.slice(i + 1).trim() : '' }; }
      case 'recursos': { const max = Math.max(1, parseInt(p[1], 10) || 1); const rc = norm(p[2] || 'largo'); return { id: claveSegura(norm(p[0]).replace(/ /g, '-')), nombre: p[0], max, recarga: rc === 'uno' ? 'uno' : /corto/.test(rc) ? 'corto' : /ninguna|no/.test(rc) ? 'ninguna' : 'largo', detalle: p.slice(3).join(' | ') }; }
      default: return l;
    }
  });
}

// El editor solo muestra texto: una lista sin tocar se queda como estaba, y en una editada cada elemento
// conserva lo que el texto no enseña (de qué subclase viene un rasgo, el id de un recurso y sus usos gastados…)
function listaEditada(campo, texto, previa) {
  const antes = previa || [];
  if (lineas(texto).join('\n') === lineas(listaATexto(campo, antes)).join('\n')) return antes;
  const libres = antes.filter((x) => x && typeof x === 'object');
  return textoALista(campo, texto).map((x) => {
    if (!x || typeof x !== 'object') return x;
    const i = libres.findIndex((y) => norm(y.nombre) === norm(x.nombre)); if (i < 0) return x;
    const [y] = libres.splice(i, 1); const r = { ...y, ...x };
    if (campo === 'recursos') r.id = y.id || x.id;
    return r;
  });
}

const CAMPOS_TEXTO = ['nombre', 'epiteto', 'raza', 'clase', 'subclase', 'genero', 'alineamiento', 'fe', 'nivel', 'edad', 'origen', 'color', 'pin', 'retrato', 'pvMax', 'ca', 'caNota', 'caBase', 'velocidad', 'iniciativa', 'competencia', 'cd', 'ataqueConjuro', 'apariencia', 'personalidad', 'historia', 'objetivo', 'cita'];

function cargarEditor(id) {
  for (const k of Object.keys(ui.borradores)) if (k.startsWith('pj-')) delete ui.borradores[k];
  const usados = listaPj().map(([, p]) => p.ficha.color);
  const f = id === 'nuevo' ? fichaVacia(COLORES.find((c) => !usados.includes(c)) || COLORES[0]) : { ...fichaVacia(), ...F(id) };
  const b = ui.borradores;
  for (const k of CAMPOS_TEXTO) b['pj-' + k] = f[k] ?? '';
  b['pj-secretos'] = id === 'nuevo' ? '' : secretosDe(id);
  for (const a of ATRIBUTOS) b['pj-atr-' + a] = (f.atributos || {})[a] ?? '';
  for (let n = 1; n <= 9; n++) b['pj-esp-' + n] = (f.espacios || {})['n' + n] || '';
  for (const k of Object.keys(LISTAS)) b['pj-' + k] = listaATexto(k, f[k]);
  ui.editandoPj = id;
}

function vistaEditor() {
  const nuevo = ui.editandoPj === 'nuevo';
  const b = (k) => esc(ui.borradores['pj-' + k] ?? '');
  const campo = (k, etq, extra = '') => `<div><label class="etq" for="pj-${k}">${etq}</label><input class="campo" id="pj-${k}" data-borrador value="${b(k)}" ${extra}></div>`;
  return `<section class="panel editor">
    <h2 class="panel-titulo">${nuevo ? 'Crear personaje' : `Editar a ${esc(F(ui.editandoPj).nombre)}`}</h2>
    <p class="sub">Identidad</p>
    <div class="form-grid">
      ${campo('nombre', 'Nombre *')}
      ${campo('epiteto', 'Epíteto (ej. El sabio ancestral)')}
      ${campo('raza', 'Raza')}
      ${campo('clase', 'Clase')}
      ${campo('subclase', 'Subclase')}
      ${campo('nivel', 'Nivel', 'type="number" min="1" max="20" inputmode="numeric"')}
      ${campo('edad', 'Edad')}
      ${campo('genero', 'Género')}
      ${campo('alineamiento', 'Alineamiento')}
      <div><label class="etq" for="pj-fe">Fe o patrón</label><select class="campo" id="pj-fe" data-borrador style="width:100%"><option value="">Sin definir</option>${[['Deidades', DIOSES_FE], ['Patrones', PATRONES_FE]].map(([t, l]) => `<optgroup label="${t}">${l.map((x) => `<option value="${x.id}"${ui.borradores['pj-fe'] === x.id ? ' selected' : ''}>${esc(`${x.nombre} (${x.tipo || x.dominios.join(' y ')})`)}</option>`).join('')}</optgroup>`).join('')}</select></div>
      ${campo('pin', 'PIN de 4 dígitos *', 'inputmode="numeric" maxlength="4" pattern="[0-9]{4}" autocomplete="off"')}
    </div>
    <div class="form-fila">
      <div><span class="etq">Color</span><div class="colores" role="radiogroup" aria-label="Color del personaje">${COLORES.map((c) => `<button type="button" class="color${(ui.borradores['pj-color'] || '') === c ? ' activo' : ''}" style="--c:${c}" role="radio" aria-checked="${(ui.borradores['pj-color'] || '') === c}" aria-label="Color ${c}" data-accion="pj-color" data-c="${c}"></button>`).join('')}</div></div>
      <div style="flex:1;min-width:220px"><label class="etq" for="pj-retrato-archivo">Retrato (se recorta cuadrado)</label><input class="campo" type="file" id="pj-retrato-archivo" accept="image/*">
        ${retratos().length ? `<label class="sr" for="pj-retrato">O elige uno de la Biblioteca</label><select class="campo campo-peq" id="pj-retrato" data-borrador><option value="">${ui.borradores['pj-retrato'] ? 'Quitar retrato' : 'O elige uno de la Biblioteca'}</option>${retratos().map(([k, i]) => `<option value="${esc(k)}"${ui.borradores['pj-retrato'] === k ? ' selected' : ''}>${esc(i.nombre)}</option>`).join('')}</select>` : ''}</div>
    </div>

    <p class="sub">Combate</p>
    <div class="form-grid">
      ${campo('pvMax', 'PV máximos', 'type="number" min="1" inputmode="numeric"')}
      ${campo('ca', 'CA (si no usa el inventario)', 'type="number" min="0" inputmode="numeric"')}
      ${campo('caNota', 'Nota de la CA (ej. cota + escudo)')}
      ${campo('caBase', 'CA sin armadura (solo si su clase la cambia)', 'type="number" min="0" inputmode="numeric" placeholder="10 + DES"')}
      ${campo('velocidad', 'Velocidad')}
      ${campo('iniciativa', 'Iniciativa')}
      ${campo('competencia', 'Bono de competencia')}
      ${campo('cd', 'CD de conjuros (si lanza)')}
      ${campo('ataqueConjuro', 'Ataque de conjuro (si lanza)')}
    </div>

    <p class="sub">Atributos <span class="tenue" style="font-family:var(--f-cuerpo);letter-spacing:0">(deja vacío lo que no esté definido)</span></p>
    <div class="form-grid seis">${ATRIBUTOS.map((a) => `<div><label class="etq" for="pj-atr-${a}" title="${NOMBRE_ATRIBUTO[a]}">${a}</label><input class="campo num" id="pj-atr-${a}" type="number" min="1" max="30" inputmode="numeric" data-borrador value="${b('atr-' + a)}"></div>`).join('')}</div>

    <p class="sub">Espacios de conjuro por nivel <span class="tenue" style="font-family:var(--f-cuerpo);letter-spacing:0">(deja vacío si no tiene)</span></p>
    <div class="form-grid nueve">${Array.from({ length: 9 }, (_, i) => i + 1).map((n) => `<div><label class="etq" for="pj-esp-${n}">Nv ${n}</label><input class="campo num" id="pj-esp-${n}" type="number" min="0" max="9" inputmode="numeric" data-borrador value="${b('esp-' + n)}"></div>`).join('')}</div>

    ${Object.entries(LISTAS).filter(([k]) => !['equipo', 'trucos', 'conjuros'].includes(k) || esDM()).map(([k, l]) => `<div class="lista-campo"><label class="etq" for="pj-${k}">${l.etq}</label><p class="ayuda">${esc(l.ayuda)}</p><textarea class="campo" id="pj-${k}" data-borrador placeholder="${esc(l.ej)}">${b(k)}</textarea></div>`).join('')}

    <p class="sub">Quién es</p>
    <div class="form-grid dos">
      ${campo('origen', 'Origen')}
      ${campo('objetivo', 'Objetivo')}
    </div>
    ${['apariencia', 'personalidad', 'historia'].map((k) => `<div class="lista-campo"><label class="etq" for="pj-${k}">${{ apariencia: 'Apariencia', personalidad: 'Personalidad', historia: 'Historia' }[k]}</label><textarea class="campo" id="pj-${k}" data-borrador style="min-height:${k === 'historia' ? 110 : 70}px">${b(k)}</textarea></div>`).join('')}
    ${campo('cita', 'Frase o cita')}
    ${esDM() ? `<div class="lista-campo secreto"><label class="etq" for="pj-secretos">Secretos del DM</label><p class="ayuda">Solo se ven en el panel del DM. El jugador no los ve en su ficha.</p><textarea class="campo" id="pj-secretos" data-borrador style="min-height:90px">${b('secretos')}</textarea></div>` : ''}

    <div class="fila" style="margin-top:16px">
      <button type="button" class="btn btn-oro" data-accion="pj-guardar" ${ui.ocupado ? 'disabled' : ''}>${ui.ocupado ? 'Guardando…' : nuevo ? 'Crear personaje' : 'Guardar ficha'}</button>
      <button type="button" class="btn" data-accion="pj-cancelar">Cancelar</button>
    </div>
  </section>`;
}

function vistaFicha() {
  revisarSolicitud();
  if (ui.cr && !ui.cr.dm) return vistaCreador();
  if (ui.sn && puedeVer(ui.sn.id) && F(ui.sn.id).nombre) return vistaSubida();
  if (ui.editandoPj && (ui.editandoPj === 'nuevo' || puedeVer(ui.editandoPj))) return vistaEditor();
  if (!ui.ver || !F(ui.ver).nombre) return vistaElegir();
  if (!puedeVer(ui.ver)) return vistaPin(ui.ver);
  if (ui.feDe === ui.ver) return vistaFe(ui.ver);
  return vistaHoja(ui.ver);
}

/* ================= GLIFOS =================
   Cada personaje consulta la llave de su alfabeto. Sale de su raza (js/glifos.js); personajes/<id>/alfabeto lo cambia.
   Va fuera de la ficha porque «Guardar» en el editor reescribe la ficha entera. */
const alfElegido = (id) => { const a = ((E.personajes || {})[id] || {}).alfabeto; return ALFABETOS[a] ? a : ''; };
const alfDe = (id) => { const a = alfElegido(id) || alfabetoDeRaza(F(id).raza); return ALFABETOS[a] ? a : ''; };
const muestraAlf = (a) => `<span class="gl-muestra gl-${a}" aria-hidden="true">${[...'MESA'].map((l) => glifo(a, l)).join('')}</span>`;

const htmlGuiaFono = (a) => `<details class="panel gl-sonidos" data-abrir="gl-sonidos"${ui.abiertos.has('gl-sonidos') ? ' open' : ''}><summary><b>Cómo se leen los símbolos</b></summary><p class="tenue">Están en el Alfabeto Fonético Internacional (AFI). Cada letra suena por separado, también la H y la U. Los que no se leen como la letra española:</p><ul>${guiaFono(a).map(([k, t]) => `<li><b>${k}</b> ${t}</li>`).join('')}</ul></details>`;

function vistaGlifos() {
  if (esDM()) return vistaGlifosDM();
  if (!ui.ver || !F(ui.ver).nombre) return vistaElegir();
  if (!puedeVer(ui.ver)) return vistaPin(ui.ver);
  const id = ui.ver, f = F(id), a = alfDe(id);
  const cab = (t) => `<div class="fila-sep"><h1 class="gl-titulo">${t}</h1><button type="button" class="btn btn-peq" data-accion="cambiar">Cambiar de personaje</button></div>${inscripcionActual() ? `<section class="panel"><h2 class="panel-titulo">En la mesa ahora</h2>${htmlInscripcion()}</section>` : ''}`;
  if (a) return `<section class="columna">${cab(`Alfabeto ${ALFABETOS[a].nombre}`)}
    <p class="tenue gl-guia">La llave de ${esc(f.nombre)}. Busca cada glifo y escribe la letra que tiene debajo; entre paréntesis está su sonido en el alfabeto fonético internacional. Las tildes no se marcan y el rombo pequeño es un punto o una coma.</p>
    <p class="gl-guia"><b>Cómo entonarlo:</b> ${ALFABETOS[a].tono}</p>
    ${llaveHtml(a)}${htmlGuiaFono(a)}</section>`;
  if (alfabetoDeRaza(f.raza) !== 'comun') return `<section class="columna">${cab('Tu alfabeto')}<div class="vacio">${esc(f.nombre)} todavía no tiene un alfabeto. Pídele al DM que te dé uno.</div></section>`;
  return `<section class="columna">${cab('Elige tu alfabeto')}
    <p class="tenue gl-guia">Tu pueblo escribe con letras normales, pero ${esc(f.nombre)} aprendió otro alfabeto. Piensa en su historia: con quién creció, quién le enseñó. Después solo el DM puede cambiarlo.</p>
    <div class="gl-opciones">${Object.entries(ALFABETOS).map(([k, x]) => `<div class="panel gl-opcion">${muestraAlf(k)}<div class="fila-sep"><b>${x.nombre}</b>${botonConfirmar('alf-' + k, 'Elegir', 'alf-elegir', `data-id="${esc(id)}" data-a="${k}"`, 'btn btn-peq btn-oro')}</div></div>`).join('')}</div></section>`;
}
function vistaGlifosDM() {
  const pjs = listaPj(), v = ui.glVer;
  const auto = (id) => { const a = alfabetoDeRaza(F(id).raza); return ALFABETOS[a] ? `Por su raza: ${ALFABETOS[a].nombre}` : a === 'comun' ? 'Lo elige el jugador' : 'Sin alfabeto'; };
  return `<section class="columna"><h1 class="gl-titulo">Glifos</h1>
    <section class="panel"><h2 class="panel-titulo">Qué alfabeto conoce cada personaje</h2>
      ${pjs.length ? `<ul class="gl-pjs">${pjs.map(([id]) => `<li><label for="alf-${esc(id)}"><b>${esc(F(id).nombre)}</b> <span class="tenue">${esc(F(id).raza || 'Sin raza')}</span></label>
        <select class="campo" id="alf-${esc(id)}" data-cambio="alf-pj" data-id="${esc(id)}"><option value="">${auto(id)}</option>${Object.entries(ALFABETOS).map(([k, x]) => `<option value="${k}"${alfElegido(id) === k ? ' selected' : ''}>${x.nombre}</option>`).join('')}</select></li>`).join('')}</ul>` : '<p class="tenue" style="margin:0">Todavía no hay personajes.</p>'}
    </section>
    <section class="panel"><h2 class="panel-titulo">Llaves</h2>
      <div class="fila" role="group" aria-label="Alfabeto">${Object.entries(ALFABETOS).map(([k, x]) => `<button type="button" class="btn btn-peq${k === v ? ' btn-oro' : ''}" data-accion="alf-ver" data-a="${k}" aria-pressed="${k === v}">${x.nombre}</button>`).join('')}</div>
      <p class="tenue gl-guia" style="margin:10px 0">Pista escondida, solo la ves tú: ${ALFABETOS[v].pista}.</p>
      <p class="gl-guia" style="margin:0 0 10px"><b>Cómo entonarlo:</b> ${ALFABETOS[v].tono}</p>
      ${llaveHtml(v)}</section>${htmlGuiaFono(v)}</section>`;
}

/* ================= HISTORIA ================= */
const visibles = (cat) => porOrden(((E.enciclopedia || {})[cat]) || {}).filter(([, x]) => !x.oculto);
const listasVistoDicho = (x, etiquetaVisto = 'Lo vimos') => `
  ${(x.visto || []).length ? `<p class="sub"><span class="tag hecho">${etiquetaVisto}</span></p><ul class="vinetas">${x.visto.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  ${(x.dicho || []).length ? `<p class="sub"><span class="tag dicho">Lo dijeron · puede ser falso</span></p><ul class="vinetas">${x.dicho.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
  ${x.misterio ? `<p class="sub"><span class="tag misterio">Por descubrir</span></p><p style="margin:0">${esc(x.misterio)}</p>` : ''}`;
const imgClic = (id, clase = '') => (srcDe(id) ? `<img class="${clase}" src="${srcDe(id)}" alt="${esc(imgs()[id].nombre)}" data-accion="ver-imagen" data-src="${esc(srcDe(id))}" loading="lazy">` : '');

/* ---------- diario de cada jugador (lo ven él y el DM) ---------- */
const entradasDiario = (id) => porOrden(S(id).diario, (x) => -(x.ts || 0));
const contextoDiario = (x) => [x.dia ? `Día ${x.dia}` : '', x.momento && MOMENTOS[x.momento] ? MOMENTOS[x.momento].nombre : ''].filter(Boolean).join(' · ');
const htmlEntradaDiario = (id, k, x, borrable) => `<div class="entrada"><time class="num" style="color:var(--tinta-suave)">${esc(contextoDiario(x) || hora(x.ts))}</time><p class="pre">${esc(x.texto)}</p>${borrable ? `<button type="button" class="borrar-entrada" data-accion="diario-borrar" data-id="${esc(id)}" data-k="${esc(k)}" aria-label="Borrar esta entrada">×</button>` : ''}</div>`;

function htmlDiario() {
  if (esDM()) {
    const pjs = listaPj();
    const sel = pjs.find(([id]) => id === ui.diarioDe) ? ui.diarioDe : (pjs[0] || [])[0];
    return `<section class="pergamino" id="h-diario">
      <h2 class="panel-titulo">Diarios del grupo</h2>
      ${pjs.length ? `<div class="pj-chips" style="margin:0 0 10px">${pjs.map(([id]) => `<button type="button" class="chip chip-btn${id === sel ? ' activo' : ''}" style="--c:${F(id).color}" data-accion="diario-ver" data-id="${esc(id)}" aria-pressed="${id === sel}">${esc(F(id).nombre)} <span class="num">${entradasDiario(id).length}</span></button>`).join('')}</div>
      <div class="bitacora">${entradasDiario(sel).map(([k, x]) => htmlEntradaDiario(sel, k, x, false)).join('') || `<p style="margin:0">${esc(F(sel).nombre)} todavía no ha escrito nada.</p>`}</div>` : '<p style="margin:0">Todavía no hay personajes.</p>'}
    </section>`;
  }
  const yo = ui.yo && abierto(ui.yo) ? ui.yo : null;
  if (!yo) return `<section class="pergamino" id="h-diario"><h2 class="panel-titulo">Mi diario</h2><p style="margin:0">Abre tu personaje en <a href="#ficha">Mi personaje</a> para escribir tu diario. Solo lo ven tú y el DM.</p></section>`;
  return `<section class="pergamino" id="h-diario">
    <h2 class="panel-titulo">Diario de ${esc(F(yo).nombre)}</h2>
    <p style="margin:0 0 8px;font-size:15px;color:var(--tinta-suave)">Lo que escribas aquí solo lo ven tú y el DM.</p>
    <label class="sr" for="diario-txt">Nueva entrada del diario</label>
    <textarea class="campo campo-claro" id="diario-txt" data-borrador placeholder="Lo que viste, lo que sospechas, lo que planeas…">${val('diario-txt')}</textarea>
    <div class="fila" style="margin:8px 0 12px"><button type="button" class="btn btn-oro" data-accion="diario-guardar">Guardar en mi diario</button></div>
    <div class="bitacora">${entradasDiario(yo).map(([k, x]) => htmlEntradaDiario(yo, k, x, true)).join('') || '<p style="margin:0">Todavía no hay entradas.</p>'}</div>
  </section>`;
}

// Galería de los jugadores: si hay imágenes en grupos (arcos), se reparten igual que la Historia; las demás van en «Otros»
function htmlGaleria(lista) {
  const fig = ([, i]) => `<figure><img src="${i.src}" alt="${esc(i.nombre)}" data-accion="ver-imagen" data-src="${esc(i.src)}" loading="lazy"><figcaption>${esc(i.nombre)}</figcaption></figure>`;
  const porGrupo = imgsPorGrupo(lista);
  if (!porGrupo.some(([gid]) => gid)) return `<div class="galeria">${lista.map(fig).join('')}</div>`;
  return porGrupo.map(([gid, n, l]) => `<p class="sub hg-sub">${esc(gid ? n : 'Otros')}</p><div class="galeria">${l.map(fig).join('')}</div>`).join('');
}

function vistaHistoria() {
  const e = E.escena || {};
  const pistas = porOrden(E.pistas, (p) => p.ts || 0).map(([, p]) => p);
  const galeria = Object.entries(imgs()).filter(([, i]) => i.tipo !== 'mapa' && i.visible);
  const bloques = (vis) => [
    ['h-mundo', 'El mundo', vis('mundo').length && `<div class="enciclopedia">${vis('mundo').map(([, m]) => `<article class="entrada-mundo">${imgClic(m.img, 'banda')}<div class="fila-sep"><h3>${esc(m.titulo)}</h3>${m.tipo ? `<span class="tag ${m.tipo}">${TIPO[m.tipo] || ''}</span>` : ''}</div>${m.texto ? `<p>${esc(m.texto)}</p>` : ''}${listasVistoDicho(m, 'Novedades')}</article>`).join('')}</div>`],
    ['h-pnj', 'Personajes no jugadores', vis('pnj').length && `<div class="pnjs">${vis('pnj').map(([, p]) => `<article class="pnj">${srcDe(p.img) ? imgClic(p.img) : '<div class="sin-retrato" aria-hidden="true">?</div>'}<div class="pnj-txt"><h3>${esc(p.titulo)}</h3>${p.sub ? `<div class="tenue" style="font-size:14px">${esc(p.sub)}</div>` : ''}${p.texto ? `<p>${esc(p.texto)}</p>` : ''}${listasVistoDicho(p)}</div></article>`).join('')}</div>`],
    ['h-lugares', 'Lugares', vis('lugares').length && `<div class="tarjetas">${vis('lugares').map(([, l]) => `<article class="tarjeta">${imgClic(l.img)}<div class="tarjeta-txt"><div class="fila-sep"><h3>${esc(l.titulo)}</h3>${l.sub ? `<span class="chip">${esc(l.sub)}</span>` : ''}</div>${l.texto ? `<p>${esc(l.texto)}</p>` : ''}${listasVistoDicho(l, 'Novedades')}</div></article>`).join('')}</div>`],
    ['h-objetos', 'Objetos', vis('objetos').length && `<div class="objetos">${vis('objetos').map(([, o]) => `<article class="objeto">${srcDe(o.img) ? imgClic(o.img) : ''}<div><h3>${esc(o.titulo)}</h3>${o.sub ? `<div class="tenue" style="font-size:14px">${esc(o.sub)}</div>` : ''}${o.texto ? `<p>${esc(o.texto)}</p>` : ''}${listasVistoDicho(o, 'Novedades')}</div></article>`).join('')}</div>`],
    ['h-insc', 'Inscripciones', vis('inscripciones').length && `<div class="inscripciones">${vis('inscripciones').map(([, i]) => `<div class="inscripcion">${srcDe(i.img) ? imgClic(i.img, 'insc-img') : ''}<div class="insc-texto">${esc(i.titulo)}</div>${i.sub ? `<div class="tenue" style="font-size:14px">${esc(i.sub)}</div>` : ''}${i.texto ? `<div style="font-size:15px">${esc(i.texto)}</div>` : ''}</div>`).join('')}</div>`],
    ['h-misterios', 'Misterios', vis('misterios').length && `<div class="pj-chips">${vis('misterios').filter(([, m]) => !m.resuelto).map(([, m]) => `<span class="chip conc">${esc(m.titulo)}</span>`).join('') || '<span class="tenue">Ninguno abierto.</span>'}</div>${vis('misterios').some(([, m]) => m.resuelto) ? `<p class="sub" style="margin-top:12px">Resueltos</p><div class="pj-chips">${vis('misterios').filter(([, m]) => m.resuelto).map(([, m]) => `<span class="chip resuelto">✓ ${esc(m.titulo)}</span>`).join('')}</div>` : ''}`],
  ].filter((x) => x[2]);
  const grupos = listaGrupos();
  const enGrupo = (gid) => (cat) => visibles(cat).filter(([, x]) => grupoDe(x) === gid);
  const conGrupos = grupos.length && grupos.some(([gid]) => bloques(enGrupo(gid)).length);
  const secciones = conGrupos
    ? [...grupos, ['', { nombre: 'Otros' }]].map(([gid, g]) => [`hg-${gid || 'otros'}`, esc(g.nombre), bloques(enGrupo(gid)).map(([, t, h]) => `<p class="sub hg-sub">${t}</p>${h}`).join(''), `h:${gid || 'otros'}`]).filter((x) => x[2])
    : bloques(visibles);
  secciones.push(...[
    ['h-galeria', 'Galería', galeria.length && htmlGaleria(galeria)],
  ].filter((x) => x[2]));
  return `${secciones.length ? `<nav class="indice" aria-label="Secciones de la historia">${[['h-escena', 'Dónde estamos'], ...secciones.map(([id, t]) => [id, t]), ['h-diario', esDM() ? 'Diarios' : 'Mi diario']].map(([id, t]) => `<button type="button" class="chip" data-accion="ir-seccion" data-id="${id}">${t}</button>`).join('')}</nav>` : ''}
  <div class="historia">
    <div class="columna">
      <section class="panel" id="h-escena">
        <h2 class="panel-titulo">Dónde estamos</h2>
        <h1 style="font-size:24px;color:var(--oro-claro)">${esc(e.lugar || 'Sin lugar definido')}</h1>
        ${e.alerta ? `<div class="alerta" style="margin-top:10px"><span class="alerta-icono" aria-hidden="true"></span><span>${esc(e.alerta)}</span></div>` : ''}
        ${e.texto ? `<p style="margin:10px 0 0">${esc(e.texto)}</p>` : ''}
      </section>
      ${secciones.map(([id, t, html, plegable]) => (plegable
        ? `<details class="panel plegable" id="${id}" data-plegar="${esc(plegable)}"${abiertoAttr(plegable)}><summary><h2 class="panel-titulo">${t}</h2></summary>${html}</details>`
        : `<section class="panel" id="${id}"><h2 class="panel-titulo">${t}</h2>${html}</section>`)).join('')}
      ${secciones.length ? '' : '<div class="vacio">La historia está vacía. El DM la va llenando desde DM → Biblioteca.</div>'}
    </div>
    <div class="columna">
      <section class="panel">
        <h2 class="panel-titulo">Pistas del grupo</h2>
        <div class="pistas">${pistas.length ? pistas.map(htmlPista).join('') : '<p class="tenue" style="margin:0">Todavía no hay pistas.</p>'}</div>
      </section>
      ${htmlDiario()}
    </div>
  </div>`;
}

/* ================= DM ================= */
function botonConfirmar(clave, etiqueta, accion, datos, clase = 'btn') {
  if (ui.confirmar === clave) return `<span class="confirmar"><span>¿Seguro?</span><button type="button" class="btn btn-oro btn-peq" data-accion="${accion}" ${datos}>Sí, ${esc(etiqueta.toLowerCase())}</button><button type="button" class="btn btn-peq" data-accion="no-confirmar">No</button></span>`;
  return `<button type="button" class="${clase}" data-accion="pedir" data-que="${esc(clave)}">${esc(etiqueta)}</button>`;
}
const val = (id, def) => esc(ui.borradores[id] ?? def ?? '');
const opcionesImg = (sel, filtro = (i) => i.tipo !== 'mapa', vacio = 'Sin imagen') => {
  const lista = Object.entries(imgs()).filter(([, i]) => filtro(i));
  const opt = ([k, i]) => `<option value="${esc(k)}"${sel === k ? ' selected' : ''}>${esc(i.nombre)} (${TIPOS_IMG[i.tipo]})</option>`;
  const porGrupo = imgsPorGrupo(lista);
  const conGrupos = porGrupo.some(([gid]) => gid);
  return `<option value="">${vacio}</option>${conGrupos ? porGrupo.map(([, n, l]) => `<optgroup label="${esc(n)}">${l.map(opt).join('')}</optgroup>`).join('') : lista.map(opt).join('')}`;
};

/* ---------- Sesión 0: el mundo entre todos (DM) ---------- */
// Seis preguntas que el grupo responde en voz alta; las respuestas pasan a la Historia ya reveladas (grupo «Sesión 0»).
const S0_TONOS = ['Heroica', 'Oscura', 'De misterio', 'Con humor', 'Épica', 'De supervivencia'];
const S0_PILARES = ['Combate', 'Exploración', 'Rol e intriga', 'Misterios'];
const S0_VERDAD = { '': 'Sin decidir', si: 'Es verdad', no: 'Es mentira', medias: 'Es verdad a medias' };
const sesion0Pendiente = () => {
  const c = E.campana || {};
  if (c.sesion0) return false;
  const hayHistoria = Object.values(E.enciclopedia || {}).some((x) => Object.keys(x || {}).length);
  return !hayHistoria && !listaPj().length; // solo en campañas recién creadas
};
function htmlSesion0(plegable) {
  const c = E.campana || {}; const hecha = c.sesion0 && c.sesion0.ts;
  const chk = (id, t) => `<label class="check s0-chip"><input type="checkbox" id="${id}" data-borrador-check${ui.borradores[id] ?? ((c.sesion0 || {})[id.startsWith('s0-tono') ? 'tono' : 'pilares'] || []).includes(t) ? ' checked' : ''}> ${esc(t)}</label>`;
  const campo = (id, etq, ph) => `<div><label class="etq" for="${id}">${etq}</label><input class="campo" style="width:100%" id="${id}" data-borrador placeholder="${esc(ph)}" value="${val(id)}"></div>`;
  const area = (id, etq, ph) => `<div><label class="etq" for="${id}">${etq}</label><textarea class="campo" id="${id}" data-borrador placeholder="${esc(ph)}" style="min-height:64px">${val(id)}</textarea></div>`;
  const pregunta = (n, titulo, ayuda, cuerpo) => `<div class="s0-preg"><p class="sub" style="margin:0 0 2px"><span class="num">${n}.</span> ${titulo}</p><p class="tenue" style="margin:0 0 8px;font-size:14px">${ayuda}</p>${cuerpo}</div>`;
  const cuerpo = `
    <p style="margin:0 0 6px">Seis preguntas para construir el mundo con el grupo. Las responden todos en voz alta; si dos ideas chocan, júntalas con un «sí, y…». Tú escribes lo que acuerden.</p>
    <p class="tenue" style="margin:0 0 12px;font-size:14px">Al pasarlas a la Historia quedan reveladas en el grupo «Sesión 0» (lo inventaron los jugadores). La verdad del rumor queda solo en tus notas. Cada personaje responde su parte privada en el creador, en el paso «Tu pasado».</p>
    ${hecha ? `<div class="aviso-ilu" style="margin-bottom:10px"><span>Ya pasaste una Sesión 0 a la Historia${(c.sesion0.tono || []).length ? ` · Tono: ${esc(c.sesion0.tono.join(', '))}` : ''}${(c.sesion0.pilares || []).length ? ` · Más: ${esc(c.sesion0.pilares.join(', '))}` : ''}. Lo que pases de nuevo se suma.</span></div>` : ''}
    <div class="columna s0" style="gap:14px">
      ${pregunta(1, '¿Qué tipo de historia queremos?', 'Marquen el tono y lo que más quieren hacer en la mesa.', `<div class="fila s0-chips">${S0_TONOS.map((t, i) => chk('s0-tono-' + i, t)).join('')}</div><div class="fila s0-chips" style="margin-top:6px">${S0_PILARES.map((t, i) => chk('s0-pilar-' + i, t)).join('')}</div>${area('s0-historia', 'En sus palabras (opcional)', 'Ej. Una compañía de mercenarios que termina salvando el reino que despreciaba')}`)}
      ${pregunta(2, 'Una verdad del mundo', 'Algo que todo el mundo sabe que es cierto aquí.', `<div class="form-grid dos">${campo('s0-verdad', 'La verdad', 'Ej. Hace tres inviernos que no sale el sol en el norte')}${area('s0-verdad-txt', 'Detalles (opcional)', '¿Desde cuándo? ¿Qué cambió?')}</div>`)}
      ${pregunta(3, 'El lugar donde empieza todo', '¿Cómo se llama, cómo se ve y qué tiene de raro?', `<div class="form-grid dos">${campo('s0-lugar', 'Nombre', 'Ej. Puerto Salobre')}${area('s0-lugar-txt', 'Cómo es', 'Huele a brea, las campanas suenan solas al anochecer…')}</div><label class="check" style="margin-top:6px"><input type="checkbox" id="s0-lugar-escena" data-borrador-check${ui.borradores['s0-lugar-escena'] ?? true ? ' checked' : ''}> Ponerlo también como el lugar de la escena en la mesa</label>`)}
      ${pregunta(4, 'Un peligro', '¿A qué le tiene miedo todo el mundo? Una criatura, una facción, un lugar, una enfermedad…', `<div class="form-grid dos">${campo('s0-peligro', 'El peligro', 'Ej. Los Hombres de Ceniza')}${area('s0-peligro-txt', 'Qué se sabe', 'Ej. Bajan de las montañas cuando no hay luna')}</div>`)}
      ${pregunta(5, 'Un rumor de taberna', 'Algo que la gente dice. Puede ser mentira: tú decides en secreto.', `<div class="form-grid dos">${campo('s0-rumor', 'El rumor', 'Ej. El alcalde hizo un trato con los Hombres de Ceniza')}<div><label class="etq" for="s0-rumor-v">¿Es verdad? (solo tú lo ves)</label><select class="campo" style="width:100%" id="s0-rumor-v" data-borrador>${Object.entries(S0_VERDAD).map(([k, t]) => `<option value="${k}"${(ui.borradores['s0-rumor-v'] || '') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div></div>${area('s0-rumor-dm', 'Tu nota secreta (opcional)', 'Lo que de verdad pasó')}`)}
      ${pregunta(6, 'Una pregunta sin respuesta', 'El misterio que nadie ha resuelto. Puede ser el hilo de la campaña.', campo('s0-misterio', 'El misterio', 'Ej. ¿Quién apagó el sol?'))}
      <div class="fila"><button type="button" class="btn btn-oro" data-accion="s0-pasar">Pasar a la Historia</button>${!plegable && !hecha ? '<button type="button" class="btn" data-accion="s0-omitir">Ahora no</button>' : ''}</div>
    </div>`;
  if (plegable) return `<details class="panel plegable" data-abrir="sesion0"${ui.abiertos.has('sesion0') ? ' open' : ''}><summary><h2 class="panel-titulo">Sesión 0: el mundo entre todos</h2></summary>${cuerpo}</details>`;
  return `<section class="panel s0-panel"><h2 class="panel-titulo">Sesión 0: el mundo entre todos</h2>${cuerpo}</section>`;
}
async function pasarSesion0() {
  const b = ui.borradores; const g = (k) => String(b[k] ?? '').trim();
  const tono = S0_TONOS.filter((_, i) => b['s0-tono-' + i]); const pilares = S0_PILARES.filter((_, i) => b['s0-pilar-' + i]);
  const entradas = [];
  if (g('s0-verdad')) entradas.push(['mundo', { titulo: g('s0-verdad'), sub: 'Una verdad del mundo', texto: g('s0-verdad-txt'), tipo: 'hecho' }]);
  if (g('s0-lugar')) entradas.push(['lugares', { titulo: g('s0-lugar'), sub: 'Donde empieza todo', texto: g('s0-lugar-txt') }]);
  if (g('s0-peligro')) entradas.push(['mundo', { titulo: g('s0-peligro'), sub: 'Un peligro que todos temen', texto: g('s0-peligro-txt'), tipo: 'hecho' }]);
  if (g('s0-rumor')) {
    const v = g('s0-rumor-v'); const nota = [v ? S0_VERDAD[v] + '.' : 'Sin decidir si es verdad.', g('s0-rumor-dm')].filter(Boolean).join(' ');
    entradas.push(['mundo', { titulo: g('s0-rumor'), sub: 'Un rumor de taberna', texto: '', tipo: 'dicho', notasDM: nota }]);
  }
  if (g('s0-misterio')) entradas.push(['misterios', { titulo: g('s0-misterio'), resuelto: false }]);
  const historia = g('s0-historia');
  if (!entradas.length && !tono.length && !pilares.length && !historia) { aviso('Escribe al menos una respuesta'); return; }
  const u = {};
  let grupo = (listaGrupos().find(([, x]) => norm(x.nombre) === norm('Sesión 0')) || [])[0];
  if (!grupo && entradas.length) { grupo = nuevoId('gr'); u[`grupos/${grupo}`] = { nombre: 'Sesión 0', orden: Math.max(0, ...listaGrupos().map(([, x]) => x.orden || 0)) + 1 }; }
  const t0 = Date.now();
  entradas.forEach(([cat, ent], i) => {
    const base = cat === 'misterios' ? {} : { visto: [], dicho: [], misterio: '', img: '' };
    u[`enciclopedia/${cat}/${nuevoId(cat.slice(0, 2))}`] = { ...base, ...ent, grupo, oculto: false, orden: t0 + i };
  });
  const prev = (E.campana || {}).sesion0 || {};
  u['campana/sesion0'] = { ts: t0, tono: [...new Set([...(prev.tono || []), ...tono])], pilares: [...new Set([...(prev.pilares || []), ...pilares])], historia: [prev.historia, historia].filter(Boolean).join('\n') };
  if (g('s0-lugar') && b['s0-lugar-escena'] !== false && !(E.escena || {}).lugar) u['escena/lugar'] = g('s0-lugar');
  await sync.escribir(u);
  limpiar('s0-');
  aviso(entradas.length ? `${entradas.length} entrada${entradas.length === 1 ? '' : 's'} en la Historia (grupo «Sesión 0»)` : 'Sesión 0 guardada');
  render();
}

function vistaConfigDM() {
  return `<section class="panel" style="max-width:520px;margin:0 auto">
    <h2 class="panel-titulo">Configura tu campaña</h2>
    <p style="margin:0 0 12px">Eres el primer DM en entrar. Ponle nombre a la campaña y crea el PIN del DM: solo quien lo tenga podrá llevar la mesa, editar la Historia y ver todas las fichas.</p>
    <div class="columna" style="gap:10px">
      <div><label class="etq" for="cfg-nombre">Nombre de la campaña</label><input class="campo" style="width:100%" id="cfg-nombre" data-borrador value="${val('cfg-nombre', (E.campana || {}).nombre)}"></div>
      <div><label class="etq" for="cfg-pin">PIN del DM (4 dígitos)</label><input class="campo" style="width:100%" id="cfg-pin" data-borrador inputmode="numeric" maxlength="4" autocomplete="off" value="${val('cfg-pin')}"></div>
      <div><label class="etq" for="cfg-pin2">Repite el PIN</label><input class="campo" style="width:100%" id="cfg-pin2" data-borrador inputmode="numeric" maxlength="4" autocomplete="off" value="${val('cfg-pin2')}"></div>
      <div><label class="etq" for="cfg-pc">PIN de la campaña (opcional, 4 dígitos)</label><input class="campo" style="width:100%" id="cfg-pc" data-borrador inputmode="numeric" maxlength="4" autocomplete="off" value="${val('cfg-pc')}"><small class="tenue">Si lo pones, los jugadores y la TV lo escriben una vez para entrar. Lo puedes poner o cambiar luego en DM → Ajustes.</small></div>
      <p class="tenue" style="margin:0;font-size:14px">Después te espera la <b>Sesión 0</b> en DM → Mesa: seis preguntas para construir el mundo con el grupo, que pasan directo a la Historia.</p>
      <div class="fila"><button type="button" class="btn btn-oro" data-accion="cfg-guardar">Empezar la campaña</button></div>
    </div>
  </section>`;
}

function vistaDM() {
  if (!(E.campana || {}).pinDM) return vistaConfigDM();
  if (!esDM()) return vistaPin('dm');
  const tabs = [['mesa', 'Mesa'], ['personajes', 'Personajes'], ['banco', 'Banco PNJ'], ['objetos', 'Objetos'], ['biblioteca', 'Biblioteca'], ['generador', 'Generador'], ['reglas', 'Reglas'], ['ajustes', 'Ajustes']];
  const cuerpo = { mesa: dmMesa, personajes: dmPersonajes, banco: dmBanco, objetos: dmObjetos, biblioteca: dmBiblioteca, generador: dmGenerador, reglas: () => vistaReglasSRD('dm', ui.reglas.dm, render), ajustes: dmAjustes }[ui.dmTab]();
  return `<div class="seg" role="tablist" aria-label="Secciones del DM">${tabs.map(([k, t]) => `<button type="button" role="tab" aria-selected="${ui.dmTab === k}" data-accion="dm-tab" data-tab="${k}">${t}</button>`).join('')}</div>${cuerpo}`;
}

function dmCombate() {
  const c = C();
  if (c.activo) {
    return `<section class="panel"><h2 class="panel-titulo">${icono('espadas')} Combate <span class="extra">Ronda ${c.ronda}</span></h2>
      <p class="tenue" style="margin:0 0 10px;font-size:15px">El combate se juega en la pestaña Combate: orden, criaturas, ataques de los jugadores y tiradas.</p>
      <div class="fila"><a class="btn btn-oro" href="#combate">Ir a Combate</a>${botonConfirmar('fin-combate', 'Terminar combate', 'fin-combate', '', 'btn btn-peligro')}</div></section>`;
  }
  if (c.activo) {
    const lista = participantes();
    const dentro = new Set(lista.map(([, p]) => `${p.tipo}:${p.ref}`));
    const fuera = [...listaPj().map(([id]) => [`pj:${id}`, F(id).nombre]), ...porOrden(E.presencias).map(([k, p]) => [`pr:${k}`, p.nombre])].filter(([v]) => !dentro.has(v));
    return `<section class="panel">
      <h2 class="panel-titulo">${icono('espadas')} Combate <span class="extra">Ronda ${c.ronda}</span></h2>
      ${htmlAccionesDM()}
      <div class="fila" style="margin-bottom:12px"><button type="button" class="btn" data-accion="turno" data-d="-1">◀ Anterior</button><button type="button" class="btn btn-oro" data-accion="turno" data-d="1">Siguiente turno ▶</button></div>
      <ol class="orden dm">${lista.map(([pid, p]) => `<li class="${pid === c.turno ? 'actual' : ''}${derrotadoP(p) ? ' caido' : ''}" style="--c:${colorP(p)}">
        <label class="sr" for="cini-${pid}">Iniciativa de ${esc(nombreP(p))}</label><input class="campo num ini-in" id="cini-${pid}" type="number" inputmode="numeric" value="${esc(p.ini ?? '')}" data-cambio="ini" data-pid="${pid}">
        <span class="quien">${esc(nombreP(p))}${derrotadoP(p) ? ' <span class="tenue">(derrotado, se salta)</span>' : ocultoP(p) ? ' <span class="tenue">(oculto en la mesa)</span>' : ''}</span>
        ${pid === c.turno ? '<span class="su-turno">Su turno</span>' : `<button type="button" class="btn btn-peq" data-accion="turno-a" data-pid="${pid}">Darle el turno</button>`}
        <button type="button" class="btn btn-peq btn-peligro" data-accion="cb-quitar" data-pid="${pid}" aria-label="Quitar a ${esc(nombreP(p))} del combate">×</button></li>`).join('')}</ol>
      ${htmlBancoCombate()}
      <p class="sub" style="margin-top:14px">Sumar a alguien que ya está en escena u otro</p>
      <p class="tenue" style="margin:0 0 6px;font-size:14px">Si dejas la iniciativa vacía y es un PNJ del banco, se tira sola.</p>
      <div class="form-grid tres">
        <div><label class="etq" for="cb-add">Quién</label><select class="campo" id="cb-add" data-borrador><option value="">Otro (escribe el nombre)</option>${fuera.map(([v, n]) => `<option value="${esc(v)}"${ui.borradores['cb-add'] === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        <div><label class="etq" for="cb-add-nombre">Nombre (si es otro)</label><input class="campo" id="cb-add-nombre" data-borrador value="${val('cb-add-nombre')}"></div>
        <div><label class="etq" for="cb-add-ini">Iniciativa</label><input class="campo num" id="cb-add-ini" type="number" inputmode="numeric" data-borrador data-enter="cb-add" value="${val('cb-add-ini')}"></div>
      </div>
      <div class="fila" style="margin-top:10px"><button type="button" class="btn btn-peq" data-accion="cb-add">Sumar</button></div>
      <div style="margin-top:16px">${botonConfirmar('fin-combate', 'Terminar combate', 'fin-combate', '', 'btn btn-peligro')}</div>
    </section>`;
  }
  if (!ui.prepCombate) {
    return `<section class="panel">
      <h2 class="panel-titulo">${icono('espadas')} Combate</h2>
      <p class="tenue" style="margin:0 0 10px;font-size:15px">Cada jugador tira su d20 de iniciativa y te dice el total. La mesa muestra el orden, la ronda y a quién le toca; cada jugador ve en su celular cuando es su turno.</p>
      <button type="button" class="btn btn-oro" data-accion="prep-combate">Preparar combate</button>
    </section>`;
  }
  const cands = [
    ...listaPj().map(([id]) => ({ k: `pj-${id}`, nombre: F(id).nombre, mod: iniDe(id) || '', def: true, color: F(id).color })),
    // El compañero primigenio del maestro de bestias actúa en el turno del explorador: sale desmarcado (el DM puede marcarlo)
    ...conMascota().map(([id]) => ({ k: `ms-${id}`, nombre: `${mascotaDe(id).nombre} (de ${F(id).nombre})`, mod: mascotaDe(id).ini || '', def: !mascotaDe(id).companero, color: F(id).color, nota: mascotaDe(id).companero ? `Compañero primigenio: actúa en el turno de ${F(id).nombre}, sin iniciativa propia.` : '' })),
    ...porOrden(E.presencias).filter(([, p]) => !p.derrotado).map(([k, p]) => ({ k: `pr-${k}`, nombre: p.nombre + (p.oculto ? ' (oculto)' : ''), mod: p.ini || '', def: p.tipo !== 'neutral', color: COLOR_TIPO[p.tipo] || COLOR_TIPO.enemigo })),
  ];
  return `<section class="panel">
    <h2 class="panel-titulo">${icono('espadas')} Preparar combate</h2>
    <p class="tenue" style="margin:0 0 10px;font-size:15px">Marca quién pelea. Escribe el total de iniciativa de cada uno, con su modificador ya sumado: la app no le suma nada.</p>
    ${cands.length ? `<ul class="prep">${cands.map((x) => { const marcado = ui.borradores['cb-' + x.k] ?? x.def; return `<li style="--c:${x.color}${x.nota ? ';flex-wrap:wrap' : ''}">
      <label class="check"><input type="checkbox" id="cb-${x.k}" data-borrador-check${marcado ? ' checked' : ''}> ${esc(x.nombre)}${x.mod ? ` <span class="tenue num">(${esc(x.mod)})</span>` : ''}</label>
      <label class="sr" for="ini-${x.k}">Iniciativa total de ${esc(x.nombre)}</label><input class="campo num ini-in" id="ini-${x.k}" type="number" inputmode="numeric" placeholder="total" data-borrador value="${val('ini-' + x.k)}">
      <span class="tenue num ini-nota">${x.mod ? `d20 ${esc(conSigno(modDe(x.mod)))}` : 'total'}</span>${x.nota ? `<small class="ayuda" style="flex-basis:100%;margin:2px 0 0">${esc(x.nota)}</small>` : ''}</li>`; }).join('')}</ul>` : '<p class="tenue">No hay personajes ni presencias en escena todavía.</p>'}
    ${htmlBancoCombate()}
    <p class="sub" style="margin-top:12px">Otro combatiente (opcional)</p>
    <div class="form-grid dos"><div><label class="etq" for="cb-extra-nombre">Nombre</label><input class="campo" id="cb-extra-nombre" data-borrador value="${val('cb-extra-nombre')}"></div><div><label class="etq" for="cb-extra-ini">Iniciativa</label><input class="campo num" id="cb-extra-ini" type="number" inputmode="numeric" data-borrador value="${val('cb-extra-ini')}"></div></div>
    <div class="fila" style="margin-top:14px"><button type="button" class="btn btn-oro" data-accion="empezar-combate">Empezar combate</button><button type="button" class="btn" data-accion="cancelar-combate">Cancelar</button></div>
  </section>`;
}

function dmAmbiente() {
  const { a } = ambienteActual();
  const sel = (id, campo, lista, actual) => `<div><label class="etq" for="${id}">${{ momento: 'Momento del día', luz: 'Luz', clima: 'Clima', temperatura: 'Temperatura' }[campo]}</label><select class="campo" id="${id}" data-cambio="amb" data-campo="${campo}">${Object.entries(lista).map(([k, x]) => `<option value="${k}"${k === actual ? ' selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select></div>`;
  return `<section class="panel">
    <h2 class="panel-titulo">Ambiente</h2>
    <div class="fila-sep" style="margin-bottom:10px">
      <div class="contador"><span class="recurso-nombre">Día</span><button type="button" class="btn btn-red btn-peq" data-accion="dia" data-d="-1" aria-label="Día anterior">−</button><b class="num">${esc(a.dia || 1)}</b><button type="button" class="btn btn-red btn-peq" data-accion="dia" data-d="1" aria-label="Día siguiente">+</button></div>
      <button type="button" class="btn btn-oro" data-accion="avanzar-tiempo">Avanzar el tiempo ▶</button>
    </div>
    <div class="form-grid dos">
      ${sel('amb-momento', 'momento', MOMENTOS, a.momento || 'manana')}
      ${sel('amb-luz', 'luz', LUCES, a.luz || 'brillante')}
      ${sel('amb-clima', 'clima', CLIMAS, a.clima || 'despejado')}
      ${sel('amb-temp', 'temperatura', TEMPERATURAS, a.temperatura || 'templado')}
    </div>
    <div class="agregar"><label class="sr" for="amb-sens">Sensación del lugar</label><input id="amb-sens" placeholder="Sensación del lugar (ej. Huele a azufre y se oye agua goteando)" data-borrador data-enter="amb-sens" value="${val('amb-sens', a.sensacion)}"><button type="button" class="btn btn-peq" data-accion="amb-sens">Mostrar</button></div>
  </section>`;
}

function dmRelojes() {
  const lista = porOrden(E.relojes);
  return `<section class="panel">
    <h2 class="panel-titulo">Relojes</h2>
    <p class="tenue" style="margin:0 0 10px;font-size:15px">Cuentas regresivas para lo que avanza mientras el grupo actúa: refuerzos que llegan, un ritual que se completa, una marea que sube.</p>
    <div class="agregar" style="margin-top:0"><label class="sr" for="rl-nombre">Nombre del reloj</label><input id="rl-nombre" placeholder="Ej. Los guardias dan la alarma" data-borrador data-enter="rl-crear" value="${val('rl-nombre')}">
      <label class="sr" for="rl-seg">Segmentos</label><select class="campo campo-peq" id="rl-seg" data-borrador style="margin:0;width:auto">${[4, 6, 8].map((n) => `<option value="${n}"${(ui.borradores['rl-seg'] || '6') == n ? ' selected' : ''}>${n} partes</option>`).join('')}</select>
      <button type="button" class="btn btn-peq" data-accion="rl-crear">Crear</button></div>
    ${lista.map(([k, r]) => `<div class="recurso"><div class="fila" style="gap:12px;flex-wrap:nowrap;min-width:0">${svgReloj(r.llenos || 0, r.segmentos, 40)}<div style="min-width:0"><div class="recurso-nombre">${esc(r.nombre)}</div><div class="recurso-det num">${r.llenos || 0} de ${r.segmentos}</div></div></div>
      <div class="fila" style="flex:none">${pips(r.llenos || 0, r.segmentos, 'reloj', `data-k="${esc(k)}"`, 'reloj-pip')}<button type="button" class="btn btn-peq btn-peligro" data-accion="rl-borrar" data-k="${esc(k)}" aria-label="Borrar reloj ${esc(r.nombre)}">×</button></div></div>`).join('')}
  </section>`;
}

function filaPresenciaDM(k, p) {
  const conPv = +p.pvMax > 0; const pv = pvPr(p);
  const salud = conPv && !p.derrotado ? saludAprox(pv, +p.pvMax) : null;
  const t = plantillaDe(p);
  const ataques = (p.ataques || []).filter((a) => a && a.nombre);
  return `<div class="recurso pr-dm${p.oculto ? ' oculta' : ''}${esTurnoDe('pr', k) ? ' turno' : ''}"><div style="min-width:0;flex:1">
    <div class="recurso-nombre">${esc(p.nombre)} <span class="tenue">· ${esc(TIPOS_PRESENCIA[p.tipo] || 'Enemigo')}${p.oculto ? ' · oculto en la mesa' : ''}</span></div>
    ${conPv ? `<div class="recurso-det num">${p.derrotado ? 'Derrotado · ' : ''}PV <b style="color:var(--texto)">${pv}</b>/${p.pvMax}${p.ca !== '' && p.ca != null ? ` · CA ${esc(p.ca)}` : ''}${salud ? ` · la mesa ve «${salud.texto}»` : ''}</div><div class="barra-pv ${nivelPv(pv, +p.pvMax)}" style="margin:5px 0 2px"><span style="width:${pct(pv, +p.pvMax)}%"></span></div>`
      : `<div class="recurso-det">${p.derrotado ? 'Derrotado' : `${p.dano || 0} de daño recibido`}${p.ca !== '' && p.ca != null ? ` · CA ${esc(p.ca)}` : ''}</div>`}
    <div class="pj-chips">${chipsEstado('pr:' + k, { enlace: true, quitar: true })}</div>
    ${conPv ? `<div class="agregar"><label class="sr" for="pr-cant-${esc(k)}">Cantidad de PV para ${esc(p.nombre)}</label><input id="pr-cant-${esc(k)}" type="number" min="1" inputmode="numeric" placeholder="PV" data-borrador data-enter="pr-cant" data-k="${esc(k)}" data-tipo="dano" value="${val('pr-cant-' + k)}"><button type="button" class="btn btn-peq btn-peligro" data-accion="pr-cant" data-k="${esc(k)}" data-tipo="dano">Daño</button><button type="button" class="btn btn-peq btn-bien" data-accion="pr-cant" data-k="${esc(k)}" data-tipo="cura">Curar</button></div>` : ''}
    <div class="agregar">${selectorEstado('pr:' + k, 'cr', p.nombre)}</div>
    ${ataques.length ? `<div class="recurso-det" style="margin-top:6px">Ataques: ${esc(ataques.map((x) => `${x.nombre} ${x.bono || ''}`.trim()).join(' · '))}${C().activo ? ' · se tiran en la pestaña Combate' : ''}</div>` : ''}
    ${t ? `<details class="pl-perfil" data-abrir="m:${esc(k)}"${ui.abiertos.has('m:' + k) ? ' open' : ''}><summary>Perfil de ${esc(t.nombre)}</summary>${htmlPerfil(t)}</details>` : ''}
  </div>
  <div class="fila" style="flex:none;justify-content:flex-end;max-width:200px">${conPv ? '' : `<button type="button" class="btn btn-red btn-peq" data-accion="pr-dano" data-k="${esc(k)}" data-d="-1" aria-label="Quitar daño">−</button><button type="button" class="btn btn-red btn-peq" data-accion="pr-dano" data-k="${esc(k)}" data-d="1" aria-label="Sumar daño">+</button>`}<button type="button" class="btn btn-peq" data-accion="pr-derrotado" data-k="${esc(k)}">${p.derrotado ? 'Revivir' : 'Derrotado'}</button><button type="button" class="btn btn-peq${p.oculto ? ' btn-oro' : ''}" data-accion="pr-oculto" data-k="${esc(k)}">${p.oculto ? 'Mostrar' : 'Ocultar'}</button><button type="button" class="btn btn-peq btn-peligro" data-accion="pr-quitar" data-k="${esc(k)}">Quitar</button></div></div>`;
}

// Escribir en español y mostrarlo en glifos en la Mesa
// Lo que el DM aún no ha tocado sale de la inscripción que está en la mesa, para poder retocarla
function borradorInscripcion() {
  const b = ui.borradores, x = inscripcionActual() || {}, g = (k, v) => b['ins-' + k] ?? v;
  const a = g('alf', x.a), color = g('color', x.color);
  return { a: ALFABETOS[a] ? a : 'enano', t: String(g('txt', x.t) || '').trim(), junto: !!g('junto', x.junto), reves: !!g('reves', x.reves), fondo: g('fondo', x.fondo) || '', color: colorValido(color) ? color : '', ef: g('ef', x.ef) || '' };
}
const COLORES_INS = [['#ffb347', 'Brasa'], ['#a3161f', 'Sangre'], ['#e8c25a', 'Oro'], ['#e4e9ee', 'Plata'], ['#1b2430', 'Tinta negra'], ['#1f8a5b', 'Esmeralda'], ['#9a6bff', 'Arcano'], ['#8fdcff', 'Escarcha']];
function htmlEstiloInscripcion(b) {
  const e = estiloDe(b), op = (l, v) => Object.entries(l).map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t.nombre || t}</option>`).join('');
  return `<div class="form-grid dos">
            <div><label class="etq" for="ins-fondo">Fondo</label><select class="campo" style="width:100%" id="ins-fondo" data-borrador data-cambio="redibujar"><option value="">El de su alfabeto (${FONDOS[FONDO_PROPIO[b.a]].nombre.toLowerCase()})</option>${op(FONDOS, b.fondo)}</select></div>
            <div><label class="etq" for="ins-ef">Efecto</label><select class="campo" style="width:100%" id="ins-ef" data-borrador data-cambio="redibujar"><option value="">El del fondo (${EFECTOS[FONDOS[e.f].ef].toLowerCase()})</option>${op(EFECTOS, b.ef)}</select></div>
          </div>
          <div><span class="etq" id="ins-color-etq">Color de los glifos</span>
            <div class="ins-colores" role="group" aria-labelledby="ins-color-etq"><button type="button" class="btn btn-peq${b.color ? '' : ' btn-oro'}" data-accion="ins-color" data-c="" aria-pressed="${!b.color}">El del fondo</button>${COLORES_INS.map(([c, n]) => `<button type="button" class="ins-color${b.color === c ? ' activo' : ''}" style="--c:${c}" data-accion="ins-color" data-c="${c}" aria-pressed="${b.color === c}" aria-label="${n}" title="${n}"></button>`).join('')}<label class="ins-otro">Otro <input type="color" id="ins-color" data-borrador data-cambio="redibujar" value="${e.color}"></label></div></div>`;
}
function previaInscripcion() {
  const x = borradorInscripcion();
  if (!aGlifos(x.t)) return '<p class="tenue" style="margin:0">Escribe algo y aquí verás cómo queda.</p>';
  return `${inscripcionAjustada(x, 640, 1.5, 84, 44).svg}${/\d/.test(x.t) ? '<p class="ayuda" style="margin:6px 0 0">Los números no tienen glifo y no salen: escríbelos con letras.</p>' : ''}${contraste(x) < 2.2 ? '<p class="ayuda" style="margin:6px 0 0">Ese color casi no se distingue del fondo: en la TV puede costar leerlo.</p>' : ''}`;
}
function dmInscripcion() {
  const x = inscripcionActual(), b = borradorInscripcion();
  return `<section class="panel" id="dm-inscripcion">
        <h2 class="panel-titulo">Inscripción en glifos</h2>
        ${x ? `<div class="aviso-ilu"><span>En la mesa: <b>«${esc(x.t)}»</b> en ${ALFABETOS[x.a].nombre.toLowerCase()}. El texto en español solo lo ves tú.</span><button type="button" class="btn btn-peq btn-oro" data-accion="ins-quitar">Quitar de la mesa</button></div>` : ''}
        <div class="columna" style="gap:10px">
          <div><label class="etq" for="ins-alf">Alfabeto</label><select class="campo" style="width:100%" id="ins-alf" data-borrador data-cambio="redibujar">${Object.entries(ALFABETOS).map(([k, y]) => `<option value="${k}"${k === b.a ? ' selected' : ''}>${y.nombre}</option>`).join('')}</select></div>
          <div><label class="etq" for="ins-txt">Texto en español</label><textarea class="campo" id="ins-txt" data-borrador maxlength="200" style="min-height:80px">${val('ins-txt', (x || {}).t)}</textarea></div>
          <div class="fila"><label class="check"><input type="checkbox" id="ins-junto" data-borrador-check data-cambio="redibujar"${b.junto ? ' checked' : ''}> Sin espacios</label><label class="check"><input type="checkbox" id="ins-reves" data-borrador-check data-cambio="redibujar"${b.reves ? ' checked' : ''}> De derecha a izquierda</label></div>
          ${htmlEstiloInscripcion(b)}
          <div id="ins-previa" class="ins-previa">${previaInscripcion()}</div>
          <div class="fila"><button type="button" class="btn btn-oro" data-accion="ins-mostrar">${x ? 'Cambiar la de la mesa' : 'Mostrar en la mesa'}</button></div>
        </div>
      </section>`;
}

function dmMesa() {
  const e = E.escena || {};
  const clave = mapaActual();
  const ilu = e.ilustracion && imgs()[e.ilustracion];
  const pistas = porOrden(E.pistas, (p) => p.ts || 0);
  return `${sesion0Pendiente() ? htmlSesion0(false) : ''}<div class="narrador">
    <div class="columna">
      ${dmCombate()}
      ${htmlEstadosDM()}
      <section class="panel">
        <h2 class="panel-titulo">En escena</h2>
        <p class="tenue" style="font-size:15px;margin:0 0 8px">Enemigos, aliados y personajes no jugadores que aparecen en el mapa y en la mesa.</p>
        ${listaBanco().length ? `<p class="sub" style="margin-top:4px">Desde el banco</p>
        <div class="fila" style="flex-wrap:nowrap;gap:8px"><label class="sr" for="pl-rapido">Plantilla del banco</label><select class="campo" id="pl-rapido" data-borrador style="flex:1;min-width:0">${opcionesBanco(ui.borradores['pl-rapido'] || '')}</select>
          <label class="sr" for="pl-rapido-cant">Cuántos</label><input class="campo num campo-cant" id="pl-rapido-cant" type="number" min="1" max="20" inputmode="numeric" data-borrador value="${val('pl-rapido-cant', '1')}"></div>
        ${opcionesEscena('pl', false)}
        <div class="fila" style="margin:8px 0 4px"><button type="button" class="btn btn-peq btn-oro" data-accion="pl-escena" data-desde="rapido">Poner en escena</button></div>
        <p class="sub" style="margin-top:12px">O uno a mano</p>` : `<p class="tenue" style="font-size:14px;margin:0 0 8px">Crea plantillas en DM → Banco PNJ para ponerlas aquí con sus PV, CA y ataques.</p>`}
        <div class="form-grid tres">
          <div><label class="etq" for="pr-nombre">Nombre</label><input class="campo" id="pr-nombre" data-borrador data-enter="pr-agregar" value="${val('pr-nombre')}"></div>
          <div><label class="etq" for="pr-tipo">Tipo</label><select class="campo" id="pr-tipo" data-borrador>${Object.entries(TIPOS_PRESENCIA).map(([k, t]) => `<option value="${k}"${(ui.borradores['pr-tipo'] || 'enemigo') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
          <div><label class="etq" for="pr-img">Retrato</label><select class="campo" id="pr-img" data-borrador>${opcionesImg(ui.borradores['pr-img'] || '', (i) => i.tipo === 'retrato', 'Sin retrato')}</select></div>
        </div>
        <div class="fila" style="margin:10px 0 4px"><button type="button" class="btn btn-peq btn-oro" data-accion="pr-agregar">Poner en escena</button></div>
        ${porOrden(E.presencias).map(([k, p]) => filaPresenciaDM(k, p)).join('')}
      </section>
      <section class="panel">
        <h2 class="panel-titulo">Pistas del grupo</h2>
        <div class="agregar" style="margin-top:0"><label class="sr" for="pista-grupo">Nueva pista para todos</label><input id="pista-grupo" placeholder="Algo que descubrió todo el grupo" data-borrador data-enter="pista-grupo" value="${val('pista-grupo')}"><button type="button" class="btn btn-peq" data-accion="pista-grupo">Añadir</button></div>
        <ul class="lista inv" style="margin-top:8px">${pistas.map(([k, p]) => `<li><span>${esc(typeof p === 'string' ? p : p.texto)}</span><button type="button" data-accion="pista-grupo-quitar" data-k="${esc(k)}" aria-label="Quitar pista">×</button></li>`).join('') || '<li class="tenue">Ninguna.</li>'}</ul>
        <p class="tenue" style="font-size:14px;margin:8px 0 0">Las pistas privadas se mandan desde la pestaña Personajes.</p>
      </section>

    </div>

    <div class="columna">
      ${dmAmbiente()}
      ${dmRelojes()}
      <section class="panel">
        <h2 class="panel-titulo">Mapa</h2>
        ${ilu ? `<div class="aviso-ilu"><span>En la mesa se ve la imagen <b>${esc(ilu.nombre)}</b>.</span><button type="button" class="btn btn-peq btn-oro" data-accion="mostrar" data-id="">Volver al mapa</button></div>` : ''}
        ${mapas().length ? `<div class="fila-sep" style="margin-bottom:10px">
          <div class="fila">${mapas().map(([k, m]) => `<button type="button" class="btn btn-peq${k === clave ? ' btn-oro' : ''}" data-accion="mapa" data-k="${esc(k)}" aria-pressed="${k === clave}">${esc(m.nombre)}</button>`).join('')}</div>
          <span class="fila">${botonRejilla()}${botonHex()}${botonNombres()}<button type="button" class="btn btn-peq${ui.moverFichas ? ' btn-oro' : ''}" data-accion="mover" aria-pressed="${ui.moverFichas}">${ui.moverFichas ? 'Listo' : 'Mover fichas'}</button></span>
        </div>` : ''}
        ${mapas().length && !ilu ? htmlControlesNiebla(clave) : ''}
        ${htmlMapa(ui.moverFichas)}
        ${ui.moverFichas ? '<p class="tenue" style="font-size:14px;margin:8px 0 0">Arrastra las fichas. Se mueven en todas las pantallas al soltarlas.</p>' : ''}
        ${ui.pintando ? `<p class="tenue" style="font-size:14px;margin:8px 0 0">${nieblaPorCasillas() ? 'Toca o arrastra sobre los cuadros' : 'Pinta sobre el mapa'} para ${ui.niebla.modo === 'r' ? 'revelar' : 'tapar'}. Tú ves la niebla transparente; la TV y los jugadores la ven opaca.</p>` : ''}
      </section>

      ${dmInscripcion()}
      <section class="panel">
        <h2 class="panel-titulo">Escena</h2>
        <div class="columna" style="gap:10px">
          <div><label class="etq" for="esc-lugar">Lugar</label><input class="campo" style="width:100%" id="esc-lugar" data-borrador value="${val('esc-lugar', e.lugar)}"></div>
          <div><label class="etq" for="esc-alerta">Alerta (vacía para quitarla)</label><input class="campo" style="width:100%" id="esc-alerta" data-borrador value="${val('esc-alerta', e.alerta)}"></div>
          <div><label class="etq" for="esc-texto">Situación</label><textarea class="campo" id="esc-texto" data-borrador style="min-height:90px">${val('esc-texto', e.texto)}</textarea></div>
          <div class="fila"><button type="button" class="btn btn-oro" data-accion="escena-guardar">Guardar escena</button></div>
        </div>
      </section>

      <section class="panel">
        <h2 class="panel-titulo">Descansos</h2>
        <p class="tenue" style="font-size:15px;margin:0 0 10px">El corto recupera los recursos de descanso corto. El largo recupera además PV, espacios de conjuro y recursos de descanso largo, quita los PG temporales y termina la concentración.</p>
        <div class="fila">
          ${botonConfirmar('descanso-corto', 'Descanso corto', 'descanso', 'data-tipo="corto"')}
          ${botonConfirmar('descanso-largo', 'Descanso largo', 'descanso', 'data-tipo="largo"')}
        </div>
      </section>
    </div>
  </div>`;
}

/* ================= PESTAÑA COMBATE =================
   Solo aparece mientras hay combate. Reúne la iniciativa, el mapa, los enemigos, el panel Atacar de cada jugador,
   la cola y los controles del DM y el registro de tiradas. Los jugadores solo ven el resultado de las criaturas («golpea» / «falla»).
   REGLA DE LOS DADOS (toda la app): lo que se escribe a mano es el TOTAL, con los modificadores ya sumados, y la app no le suma
   nada; solo muestra qué hay que sumar. Lo que se tira con un botón de la app sí lleva los modificadores. */
// Separa un texto de daño en dados, modificador fijo y tipo: «1d6 + 2 cortante» → { dados: '1d6', mod: 2, tipo: 'cortante' }
function partesDano(texto) {
  const t = String(texto || '').replace(/[−–]/g, '-');
  const re = /([+-])?\s*(\d*)\s*[dD](\d+)|([+-])\s*(\d+)(?!\s*[dD\d])/g; const dados = []; let mod = 0; let m;
  while ((m = re.exec(t))) { if (m[3]) dados.push(`${m[1] === '-' ? '−' : ''}${m[2] || 1}d${m[3]}`); else if (m[5]) mod += (m[4] === '-' ? -1 : 1) * +m[5]; }
  if (!dados.length) { const solo = t.match(/^\s*(\d+)/); if (solo) mod = +solo[1]; }
  return { dados: dados.join(' + '), mod, tipo: tipoDeDano(texto) };
}

// Lo que hay que sumar a mano, para recordarlo junto a la casilla: «1d6 + 2»
const textoDano = (pd) => [pd.dados, pd.mod ? `${pd.mod > 0 ? '+' : '−'} ${Math.abs(pd.mod)}` : ''].filter(Boolean).join(' ');
// Daño de una criatura: el total que escribió el DM; si el ataque no tiene dados, su daño fijo. null si falta escribirlo.
function danoEscrito(pre, pd) {
  const el = $('#' + pre + '-dano'); const v = parseInt(el && el.value, 10);
  if (!pd.dados) return Math.max(0, pd.mod);
  if (Number.isFinite(v)) return Math.max(0, v);
  aviso(`Escribe el total del daño (${textoDano(pd)})`); if (el) el.focus(); return null;
}
const golpeEscrito = (pre) => parseInt(($('#' + pre + '-golpe') || {}).value, 10);
/* ---------- ¿por qué se suma? ----------
   Al tocar «d20 +5» o «1d8 + 3» sube el panel de las reglas con el desglose. Las armas traen su porqué (a.por);
   para conjuros, mascotas y ataques anotados a mano se arma aquí. Si algo no cuadra con la ficha, se dice que está anotado así. */
const APTITUD_MAGICA = [[/^mag/, 'INT'], [/^(clerig|druid|explorador)/, 'SAB'], [/^(bard|bruj|hechicer|paladin)/, 'CAR']];
function partesMagia(id, n, motivo) {
  const apt = (APTITUD_MAGICA.find(([re]) => re.test(norm(F(id).clase || ''))) || [])[1];
  if (apt && modAtr(id, apt) === n) return porAtributo(id, apt, motivo);
  return { n, que: 'Aptitud mágica', txt: `Sale del ataque de conjuro o la CD que tienes en tu ficha. ${motivo}` };
}
function porQueAtaque(id, a, cual) {
  const total = cual === 'golpe' ? bonoNum(a.bono) || 0 : partesDano(a.dano).mod;
  if (a.por) return a.por[cual];
  if (a.mascota) return [{ n: total, que: 'Tu mascota', txt: 'Es el bono de tu mascota, no el tuyo: así está anotado en sus ataques.' }];
  if (a.conjuro) {
    if (cual === 'golpe') return [partesMagia(id, total - compDe(id), 'Es la característica con la que lanzas conjuros.'), { n: compDe(id), que: 'Competencia', regla: 'Competencia', txt: 'Siempre eres competente con los ataques de tus conjuros. Este bono crece con tu nivel.' }];
    const c = conjDe(id, a.conjuro) || {}; const mg = c.sumaMod ? modMagia(id) : 0; const l = [];
    if (total - mg) l.push({ n: total - mg, que: 'El conjuro', txt: `${c.nombre} trae ese número en su daño.` });
    if (c.sumaMod) l.push(partesMagia(id, mg, 'Este conjuro suma al daño la característica con la que lanzas conjuros.'));
    return l;
  }
  // Anotado a mano en la ficha: se dice con qué coincide, sin asegurarlo
  const comp = cual === 'golpe' ? compDe(id) : 0; const iguales = total ? ['FUE', 'DES'].filter((x) => modAtr(id, x) && modAtr(id, x) + comp === total) : [];
  return [{ n: total, que: 'Anotado en tu ficha', txt: `Tu ficha trae ${cual === 'golpe' ? 'este ataque' : 'este daño'} con ${conSigno(total)}.${iguales.length ? ` Coincide con tu ${iguales.map((x) => `${NOMBRE_ATRIBUTO[x]} (${conSigno(modAtr(id, x))})`).join(' o tu ')}${comp ? ` más tu competencia (${conSigno(comp)})` : ''}.` : ' Si no sabes de dónde sale, pregúntale a tu DM.'}` }];
}
/* ---------- animación de las tiradas virtuales (js/animar-dados.js), del color de la ficha ---------- */
const colorDe = (id) => F(id).color || '#c9a24b';
const dadosDeExpr = (r) => (r.grupos || []).flatMap((g) => g.tiradas.map((valor) => ({ caras: g.caras, valor, signo: g.signo })));
// d20 (con ventaja o desventaja, el que no cuenta va tachado)
function animarD20(id, titulo, r, bono, partes, modo) {
  const i = r.dados.length > 1 ? (r.dados[0] === r.nat ? 0 : 1) : 0;
  animarTirada({ titulo, color: colorDe(id), dados: r.dados.map((valor, k) => ({ caras: 20, valor, descartado: k !== i })), mod: bono, total: r.nat + bono, partes,
    estado: r.nat === 20 ? 'critico' : r.nat === 1 ? 'pifia' : '', leyenda: r.dados.length > 1 ? `d20 con ${modo}` : undefined,
    nota: r.dados.length > 1 ? `Con ${modo} cuenta el ${modo === 'ventaja' ? 'más alto' : 'más bajo'}.` : '' });
}
function animarConjuro(id, c, r) {
  const partes = r.mod ? [c.sumaMod ? partesMagia(id, r.mod, '') : { que: 'El conjuro', n: r.mod }] : [];
  animarExpr(id, `${c.nombre} · ${c.cura ? 'Curación' : 'Daño'}`, r, partes);
}
function animarExpr(id, titulo, r, partes, extra = {}) {
  animarTirada({ titulo, color: colorDe(id), dados: dadosDeExpr(r), mod: r.mod || 0, total: r.total, partes, ...extra });
}

function porQuePV(id) {
  const rs = F(id).rasgos; const l = [porAtributo(id, 'CON', 'La Constitución suma a los PV de cada nivel.')];
  if (tieneRasgo(rs, 'Aguante enano')) l.push({ n: 1, que: 'Aguante enano', txt: 'Este rasgo te da 1 PV más en cada nivel.' });
  if (tieneRasgo(rs, 'Dote: Duro')) l.push({ n: 2, que: 'Dote: Duro', txt: 'Esta dote te da 2 PV más en cada nivel.' });
  return l;
}
const enlacePorQue = (cual, id, txt) => `<button type="button" class="rl por-que num" ${datosRegla('mod', cual, 'pj:' + id)} aria-label="${esc(txt)}. Por qué se suma" title="Toca para ver por qué se suma">${esc(txt)}</button>`;
// Contenido del panel: cada parte con su número y su porqué, y la suma
function abrirPorQue(cual, id) {
  let titulo, dados, partes, notas = [];
  if (cual === 'pv') {
    const c = claseDeFicha(F(id)); dados = `d${c ? c.dado : 8}`; partes = porQuePV(id); titulo = 'PV al subir de nivel'; notas = ['Siempre ganas al menos 1 PV.'];
  } else {
    const l = ataquesPj(id, true); const sel = ui.borradores['ja-atq'] ?? '0'; const a = sel === 'otro' ? null : l[+sel]; if (!a) return;
    partes = porQueAtaque(id, a, cual); titulo = a.nombre;
    if (cual === 'golpe') { dados = 'd20'; notas = ['El dado dice qué tan bien te salió; lo que sumas es lo bueno que eres. Si el total iguala o supera la CA del enemigo, aciertas.']; } else {
      dados = partesDano(a.dano).dados;
      if (a.por && a.por.extra) notas.push(`${a.por.extra}: daño extra de ${/^1d8 radiante$/.test(a.por.extra) ? 'tus Golpes radiantes' : /1d8 radiante$/.test(a.por.extra) && tieneRasgo(F(id).rasgos, 'Golpes radiantes') ? 'esta arma y de tus Golpes radiantes' : 'esta arma'}.`);
      if (a.por) notas.push(...a.por.notas);
      const cj = a.conjuro ? conjDe(id, a.conjuro) || {} : null; const pr = cj && notaProyectiles(id, cj, a.nivelEsp); if (pr) notas.push(`Lanzas ${pr}.`);
      if (cj && !cj.nivel && !cj.sumaMod && nivelDe(F(id)) >= 7 && esClase(F(id), /^(clerig|druid)/)) notas.push(`Si elegiste Lanzamiento potente, suma tu Sabiduría (${conSigno(modAtr(id, 'SAB'))}) al daño de tus trucos.`);
      if (!a.conjuro && !a.mascota) notas.push('Tu competencia solo ayuda a acertar: no se suma al daño.');
      notas.push('En un crítico tiras el doble de dados, pero el modificador se suma una sola vez.');
    }
    notas.push('Aquí no salen las ayudas del momento (una bendición, la Furia…): si tienes una, súmala también.');
  }
  const suma = partes.reduce((t, x) => t + x.n, 0);
  const html = `${partes.length ? `<ul class="pq-lista">${partes.map((x) => `<li><b class="pq-n num">${conSigno(x.n)}</b><div><p class="pq-que">${x.regla ? `<button type="button" class="rl" data-accion="regla" data-t="concepto" data-n="${esc(x.regla)}">${esc(x.que)}</button>` : esc(x.que)}</p><p>${esc(x.txt)}</p></div></li>`).join('')}</ul>
    <p class="pq-total num">${esc(dados || 'Daño')} ${conSigno(suma)}</p>` : `<p>Este daño no lleva modificador: escribe lo que sumen tus dados${dados ? ` (<b class="num">${esc(dados)}</b>)` : ''}. La mayoría de los conjuros no suma nada al daño.</p>`}
    ${notas.map((x) => `<p class="rp-nota">${esc(x)}</p>`).join('')}`;
  abrirRegla({ t: 'mod', n: cual, titulo, etq: cual === 'golpe' ? 'Por qué sumas esto para golpear' : cual === 'dano' ? 'Por qué sumas esto al daño' : 'Por qué sumas esto', html });
}
// Formulario de un ataque de criatura: objetivo, total para golpear y total de daño (ya con modificadores)
function blancosPnj() {
  return [...listaPj().filter(([id]) => tienePv(id)).map(([id]) => [id, F(id).nombre]), ...conMascota().filter(([id]) => +mascotaDe(id).pvMax > 0).map(([id]) => [`ms:${id}`, `${mascotaDe(id).nombre} (mascota de ${F(id).nombre})`])];
}
// Compara el total escrito con la CA. fallo: la app sugiere «Falla» (resalta ese botón; decide el DM)
function resultadoPnj(pre, a) {
  const b = ui.borradores; const bono = bonoNum(a.bono); const total = parseInt(b[pre + '-golpe'], 10);
  if (bono == null || !Number.isFinite(total)) return { clase: '', sug: '', fallo: false };
  const obj = b[pre + '-obj'] || (blancosPnj()[0] || [])[0] || '';
  const caPj = !obj ? '' : obj.startsWith('ms:') ? (mascotaDe(obj.slice(3)) || {}).ca : caDe(obj).valor;
  const conCa = caPj !== '' && caPj != null; const da = conCa && total >= +caPj;
  let sug = conCa ? `${total} contra CA ${caPj}: ${da ? 'acierta' : 'falla'}` : `${total} para golpear`;
  // Solo con el total no se sabe qué salió en el dado: se avisa cuando pudo ser un 20 o un 1 natural
  if (total === bono + 20) sug += `. Si fue un 20 natural, es crítico${da ? '' : ' y acierta'}: tira el doble de dados de daño`;
  else if (total === bono + 1 && da) sug += '. Si fue un 1 natural, falla';
  return { clase: !conCa ? '' : da ? 'si' : 'no', sug, fallo: conCa && !da && total !== bono + 20 };
}
// Al escribir el total o cambiar «Contra» solo se actualiza esta tarjeta. Redibujar toda la vista se llevaba el clic o el foco siguiente.
function actualizarAtaquePnj(t) {
  const caja = t.closest('.atq-pnj'); if (!caja) return;
  const a = ((presencia(caja.dataset.k) || {}).ataques || [])[+caja.dataset.i]; if (!a) return;
  const res = resultadoPnj(`na-${caja.dataset.k}-${caja.dataset.i}`, a);
  caja.classList.toggle('si', res.clase === 'si'); caja.classList.toggle('no', res.clase === 'no');
  const sug = $('.accion-sug', caja); sug.textContent = res.sug; sug.hidden = !res.sug;
  $('[data-accion="na-aplicar"][data-f="1"]', caja).classList.toggle('btn-oro', !res.fallo);
  const falla = $('[data-accion="na-falla"]', caja); falla.classList.toggle('btn-oro', res.fallo); falla.classList.toggle('btn-peligro', !res.fallo);
}
function htmlAtaquePnj(k, p, i, a) {
  const pre = `na-${k}-${i}`; const blancos = blancosPnj();
  const obj = ui.borradores[pre + '-obj'] || (blancos[0] || [])[0] || '';
  const bono = bonoNum(a.bono); const salva = bono == null; const pd = partesDano(a.dano);
  const res = resultadoPnj(pre, a);
  return `<div class="atq-pnj ${res.clase}" data-k="${esc(k)}" data-i="${i}">
    <div class="atq-pnj-cab"><b>${esc(a.nombre)}</b><small class="tenue">${esc([a.bono, a.dano].filter(Boolean).join(' · '))}</small></div>
    <div class="atq-pnj-campos">
      <label class="mini-campo"><span>Contra</span><select class="campo" id="${pre}-obj" data-borrador data-atq-pnj>${blancos.map(([v, n]) => `<option value="${esc(v)}"${obj === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>
      ${salva ? `<span class="chip">${esc(a.bono || 'Sin tirada')}: salva el objetivo</span>` : `<label class="mini-campo"><span>Golpe total (d20 ${conSigno(bono)})</span><input class="campo num campo-cant" id="${pre}-golpe" type="number" inputmode="numeric" placeholder="total" data-borrador data-atq-pnj value="${val(pre + '-golpe')}"></label>`}
      ${pd.dados ? `<label class="mini-campo"><span>Daño total (${esc(textoDano(pd))})</span><input class="campo num campo-cant" id="${pre}-dano" type="number" min="0" inputmode="numeric" placeholder="total" data-borrador value="${val(pre + '-dano')}"></label>` : pd.mod ? `<span class="chip">${pd.mod} de daño</span>` : ''}
    </div>
    <div class="accion-sug"${res.sug ? '' : ' hidden'}>${esc(res.sug)}</div>
    <div class="fila" style="gap:6px;margin-top:6px"><button type="button" class="btn btn-peq${res.fallo ? '' : ' btn-oro'}" data-accion="na-aplicar" data-k="${esc(k)}" data-i="${i}" data-f="1">${salva ? 'Falla la salvación: todo' : 'Golpea'}</button><button type="button" class="btn btn-peq" data-accion="na-aplicar" data-k="${esc(k)}" data-i="${i}" data-f="0.5">Mitad</button><button type="button" class="btn btn-peq ${res.fallo ? 'btn-oro' : 'btn-peligro'}" data-accion="na-falla" data-k="${esc(k)}" data-i="${i}">${salva ? 'Sin daño' : 'Falla'}</button></div>
  </div>`;
}

function htmlEnemigoCombate(k, p) {
  const conPv = +p.pvMax > 0; const pv = pvPr(p); const t = plantillaDe(p);
  const salud = conPv && !p.derrotado ? saludAprox(pv, +p.pvMax) : null;
  const ataques = (p.ataques || []).filter((a) => a && a.nombre);
  return `<details class="enemigo${p.derrotado ? ' caido' : ''}${p.oculto ? ' oculta' : ''}${esTurnoDe('pr', k) ? ' turno' : ''}" data-abrir="en:${esc(k)}"${ui.abiertos.has('en:' + k) || esTurnoDe('pr', k) ? ' open' : ''} style="--c:${COLOR_TIPO[p.tipo] || COLOR_TIPO.enemigo}">
    <summary>${srcDe(p.img) ? `<img class="guardian-foto" src="${srcDe(p.img)}" alt="">` : `<span class="guardian-foto avatar-ini">${esc((p.nombre || '?').slice(0, 1))}</span>`}
      <span style="min-width:0;flex:1"><b>${esc(p.nombre)}</b>${esTurnoDe('pr', k) ? ' <span class="su-turno">Su turno</span>' : ''}${p.oculto ? ' <span class="tenue">(oculto)</span>' : ''}
        <small class="tenue num">${p.derrotado ? 'Derrotado' : conPv ? `PV ${pv}/${p.pvMax}` : `${p.dano || 0} de daño`}${p.ca !== '' && p.ca != null ? ` · CA ${esc(p.ca)}` : ''}${salud ? ` · la mesa ve «${salud.texto}»` : ''}</small>${iconosEstado('pr:' + k)}
        ${conPv ? `<span class="barra-pv mini ${nivelPv(pv, +p.pvMax)}"><span style="width:${pct(pv, +p.pvMax)}%"></span></span>` : ''}</span></summary>
    <div class="enemigo-cuerpo">
      ${estadosDe('pr:' + k).length ? listaEfectos('pr:' + k, { enlace: true, quitar: true }) : ''}
      ${ataques.map((a, i) => htmlAtaquePnj(k, p, i, a)).join('') || '<p class="tenue" style="margin:0">Sin ataques anotados.</p>'}
      <div class="agregar">${conPv ? `<label class="sr" for="pr-cant-${esc(k)}">PV</label><input id="pr-cant-${esc(k)}" type="number" min="1" inputmode="numeric" placeholder="PV" data-borrador data-enter="pr-cant" data-k="${esc(k)}" data-tipo="dano" value="${val('pr-cant-' + k)}"><button type="button" class="btn btn-peq btn-peligro" data-accion="pr-cant" data-k="${esc(k)}" data-tipo="dano">Daño</button><button type="button" class="btn btn-peq btn-bien" data-accion="pr-cant" data-k="${esc(k)}" data-tipo="cura">Curar</button>` : ''}</div>
      <div class="agregar">${selectorEstado('pr:' + k, 'cb', p.nombre)}</div>
      <div class="fila" style="gap:6px;margin-top:8px"><button type="button" class="btn btn-peq" data-accion="pr-derrotado" data-k="${esc(k)}">${p.derrotado ? 'Revivir' : 'Derrotado'}</button><button type="button" class="btn btn-peq${p.oculto ? ' btn-oro' : ''}" data-accion="pr-oculto" data-k="${esc(k)}">${p.oculto ? 'Mostrar' : 'Ocultar'}</button><button type="button" class="btn btn-peq btn-peligro" data-accion="pr-quitar" data-k="${esc(k)}">Quitar</button></div>
      ${t ? `<details class="pl-perfil" data-abrir="m:${esc(k)}"${ui.abiertos.has('m:' + k) ? ' open' : ''}><summary>Perfil de ${esc(t.nombre)}</summary>${htmlPerfil(t)}</details>` : ''}
    </div>
  </details>`;
}

// En el modo TV, cada fila del orden lleva la vida y los estados: PV exactos de los personajes, salud aproximada de las criaturas
function infoOrdenTV(p) {
  let barra = '', chips = [];
  if (p.tipo === 'pj' && F(p.ref).nombre) {
    const id = p.ref, pv = pvDe(id), f = F(id);
    if (tienePv(id)) { barra = `<span class="orden-pv num"><b>${pv}</b>/${f.pvMax}${pvTempDe(id) ? ` <small>+${pvTempDe(id)}</small>` : ''}</span><span class="barra-pv ${nivelPv(pv, f.pvMax)}"><span style="width:${pct(pv, f.pvMax)}%"></span></span>`; }
    if (S(id).concentra) chips.push(chipConc(id));
    chips.push(chipsEstado('pj:' + id));
  } else if (p.tipo === 'pr' && presencia(p.ref)) {
    const q = presencia(p.ref), salud = !q.derrotado && +q.pvMax > 0 ? saludAprox(pvPr(q), +q.pvMax) : null;
    if (salud) chips.push(`<span class="chip salud ${salud.clase}">${salud.texto}</span>`);
    chips.push(chipsEstado('pr:' + p.ref));
  } else if (p.tipo === 'ms' && mascotaDe(p.ref) && +mascotaDe(p.ref).pvMax > 0) {
    const m = mascotaDe(p.ref), pv = pvMasc(m);
    barra = `<span class="orden-pv num"><b>${pv}</b>/${m.pvMax}</span><span class="barra-pv ${nivelPv(pv, +m.pvMax)}"><span style="width:${pct(pv, +m.pvMax)}%"></span></span>`;
    chips.push(chipsEstado('ms:' + p.ref));
  }
  chips = chips.filter(Boolean);
  return barra || chips.length ? `<span class="orden-info">${barra}${chips.join('')}</span>` : '';
}

function htmlOrdenCombate() {
  const c = C(); const dm = esDM() && !ui.tv;
  const lista = participantes().filter(([, p]) => !ocultoP(p) || verOcultos());
  return `<section class="panel iniciativa">
    <h2 class="panel-titulo">${icono('espadas')} Orden de iniciativa <span class="extra">Ronda ${c.ronda}</span></h2>
    <ol class="orden${dm ? ' dm' : ''}">${lista.map(([pid, p]) => `<li class="${pid === c.turno ? 'actual' : ''}${derrotadoP(p) ? ' caido' : ''}" style="--c:${colorP(p)}">
      ${dm ? `<label class="sr" for="cini-${pid}">Iniciativa de ${esc(nombreP(p))}</label><input class="campo num ini-in" id="cini-${pid}" type="number" inputmode="numeric" value="${esc(p.ini ?? '')}" data-cambio="ini" data-pid="${pid}">` : `<span class="ini num">${p.ini === '' || p.ini == null ? '—' : esc(p.ini)}</span>`}
      <span class="quien">${esc(nombreP(p))}${derrotadoP(p) ? ' <span class="tenue">(derrotado)</span>' : ocultoP(p) ? ' <span class="tenue">(oculto)</span>' : ''}${ui.tv ? infoOrdenTV(p) : iconosEstado(`${p.tipo}:${p.ref}`)}</span>
      ${pid === c.turno ? '<span class="su-turno">Su turno</span>' : dm ? `<button type="button" class="btn btn-peq" data-accion="turno-a" data-pid="${pid}">Su turno</button>` : ''}
      ${dm ? `<button type="button" class="btn btn-peq btn-peligro" data-accion="cb-quitar" data-pid="${pid}" aria-label="Quitar a ${esc(nombreP(p))} del combate">×</button>` : ''}</li>`).join('')}</ol>
    ${dm ? `<div class="fila" style="margin-top:12px"><button type="button" class="btn" data-accion="turno" data-d="-1">◀ Anterior</button><button type="button" class="btn btn-oro" data-accion="turno" data-d="1">Siguiente turno ▶</button></div>` : ''}
  </section>`;
}

function htmlRegistroCombate(n = 14) {
  const l = registroCombate().slice(-n).reverse();
  return `<section class="panel"><h2 class="panel-titulo">Tiradas y resultados</h2>${l.length ? `<ul class="registro">${l.map(([, r], i) => `<li class="${i === 0 ? 'nuevo ' : ''}${r.tipo ? 'reg-' + esc(r.tipo) : ''}">${esc(r.texto)}</li>`).join('')}</ul>` : '<p class="tenue" style="margin:0">Aquí aparecen los ataques y sus resultados.</p>'}</section>`;
}

function htmlMiCombate() {
  const id = ui.yo && F(ui.yo).nombre && puedeVer(ui.yo) ? ui.yo : null;
  if (!id) return `<section class="panel"><p style="margin:0">Para atacar desde aquí, abre tu personaje en <a href="#ficha">Mi personaje</a> con tu PIN.</p></section>`;
  const f = F(id); const pv = pvDe(id); const t = turnoDe();
  const miTurno = t && t.tipo === 'pj' && t.ref === id; const turnoMascota = t && t.tipo === 'ms' && t.ref === id;
  return `<section class="panel mi-combate${miTurno ? ' mi-turno' : ''}" style="--c:${f.color}">
    <div class="fila" style="gap:12px;flex-wrap:nowrap">${avatar(id)}<div style="min-width:0;flex:1"><b class="pj-nombre">${esc(f.nombre)}</b>${miTurno ? ' <span class="su-turno">¡Es tu turno!</span>' : turnoMascota ? ` <span class="su-turno">¡Turno de ${esc((mascotaDe(id) || {}).nombre || 'tu mascota')}!</span>` : ''}
      ${tienePv(id) ? `<div class="barra-pv ${nivelPv(pv, f.pvMax)}"><span style="width:${pct(pv, f.pvMax)}%"></span></div><small class="num">${pv}/${f.pvMax} PV${conTemp(id)} · CA ${esc(dato(caDe(id).valor))}${S(id).concentra ? ` · ◈ ${esc(S(id).concentra)}${pierdeConc(id) ? ' (se pierde a 0 PV)' : ''}` : ''}</small>` : ''}
      </div></div>
    ${estadosDe('pj:' + id).length ? listaEfectos('pj:' + id, { enlace: true }) : ''}
    ${mascotaDe(id) ? htmlMascotaTarjeta(id, false) : ''}
  </section>
  ${miTurno ? `${htmlTurno(id)}${htmlCombateJugador(id)}` : `${htmlCombateJugador(id)}${htmlTurno(id)}`}`;
}

function vistaCombate() {
  const c = C();
  if (!c.activo) return `<section class="panel bienvenida"><h1>No hay combate</h1><p>${esDM() ? 'Prepara el combate en <a href="#dm">DM → Mesa</a>; cuando empiece, todo se juega aquí.' : 'Cuando el DM empiece un combate, aquí verás el orden, los enemigos y podrás atacar.'}</p></section>`;
  const t = turnoDe(); const dm = esDM() && !ui.tv;
  const turnoTxt = !t ? '—' : ocultoP(t) && !dm ? 'alguien más' : nombreP(t);
  const enemigos = porOrden(E.presencias).filter(([, p]) => dm || !p.oculto);
  const cab = `<div class="combate-cab ancho"><div><span class="etq" style="margin:0">Ronda ${c.ronda}</span><h1>Turno de ${esc(turnoTxt)}</h1></div>
    ${ui.tv ? '<a class="btn btn-peq" href="#mesa">Salir del modo TV</a>' : dm ? `<div class="fila"><button type="button" class="btn" data-accion="turno" data-d="-1">◀</button><button type="button" class="btn btn-oro" data-accion="turno" data-d="1">Siguiente turno ▶</button>${botonConfirmar('fin-combate', 'Terminar combate', 'fin-combate', '', 'btn btn-peligro')}</div>` : '<a class="btn btn-peq solo-grande" href="#tv">Modo TV</a>'}</div>`;
  if (dm) {
    const dentro = new Set(participantes().map(([, p]) => `${p.tipo}:${p.ref}`));
    const fuera = [...listaPj().map(([id]) => [`pj:${id}`, F(id).nombre]), ...conMascota().map(([id]) => [`ms:${id}`, `${mascotaDe(id).nombre} (de ${F(id).nombre})`]), ...porOrden(E.presencias).map(([k, p]) => [`pr:${k}`, p.nombre])].filter(([v]) => !dentro.has(v));
    // Criaturas: primero la del turno, luego las que siguen según la iniciativa; las derrotadas y las que no pelean, plegadas al final
    const parts = participantes(); const desde = Math.max(0, parts.findIndex(([pid]) => pid === c.turno));
    const orden = [...parts.slice(desde), ...parts.slice(0, desde)].filter(([, p]) => p.tipo === 'pr').map(([, p]) => p.ref);
    const activas = orden.filter((k) => presencia(k) && (!presencia(k).derrotado || esTurnoDe('pr', k))).map((k) => [k, presencia(k)]);
    const resto = enemigos.filter(([k]) => !activas.some(([q]) => q === k));
    const tarjetas = (l) => l.map(([k, p]) => htmlEnemigoCombate(k, p)).join('');
    return `<div class="combate">${cab}
      ${htmlEstadosDM()}
      <div class="columna">
        ${t && t.tipo === 'pj' ? htmlTurno(t.ref, true) : ''}
        ${htmlAccionesDM() ? `<section class="panel cola-dm"><h2 class="panel-titulo">Ataques de los jugadores</h2>${htmlAccionesDM()}</section>` : ''}
        <section class="panel"><h2 class="panel-titulo">Criaturas <span class="extra">tú tiras sus dados</span></h2>
          <p class="tenue" style="margin:0 0 8px;font-size:14px">Escribe los totales, con los modificadores ya sumados (cada casilla te recuerda cuáles). La app compara con la CA y, al confirmar, resta la vida. Los jugadores solo ven si golpea o falla.</p>
          <div class="enemigos">${tarjetas(activas) || `<p class="tenue" style="margin:0">${resto.length ? 'No queda ninguna criatura en pie en el combate.' : 'No hay criaturas en escena.'}</p>`}</div>
          ${resto.length ? `<details class="pl-perfil enemigos-resto" data-abrir="cb-resto"${ui.abiertos.has('cb-resto') ? ' open' : ''}><summary>Derrotadas y fuera del combate (${resto.length})</summary><div class="enemigos">${tarjetas(resto)}</div></details>` : ''}</section>
        <section class="panel">${htmlBancoCombate()}
          <p class="sub" style="margin-top:14px">Sumar a alguien más</p>
          <div class="form-grid tres">
            <div><label class="etq" for="cb-add">Quién</label><select class="campo" id="cb-add" data-borrador><option value="">Otro (escribe el nombre)</option>${fuera.map(([v, n]) => `<option value="${esc(v)}"${ui.borradores['cb-add'] === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
            <div><label class="etq" for="cb-add-nombre">Nombre (si es otro)</label><input class="campo" id="cb-add-nombre" data-borrador value="${val('cb-add-nombre')}"></div>
            <div><label class="etq" for="cb-add-ini">Iniciativa (total)</label><input class="campo num" id="cb-add-ini" type="number" inputmode="numeric" data-borrador data-enter="cb-add" value="${val('cb-add-ini')}"></div>
          </div>
          <div class="fila" style="margin-top:10px"><button type="button" class="btn btn-peq" data-accion="cb-add">Sumar</button></div></section>
        ${ui.tiradas.length ? `<section class="panel"><h2 class="panel-titulo">Tus números <span class="extra">solo tú</span></h2><ul class="tiradas">${ui.tiradas.map((x) => `<li class="${esc(x.clase || '')}"><div style="min-width:0;flex:1"><b>${esc(x.texto)}</b><small>${esc(x.detalle || '')}</small></div><span class="tenue num">${hora(x.ts)}</span></li>`).join('')}</ul><div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq" data-accion="tiradas-limpiar">Limpiar</button></div></section>` : ''}
      </div>
      <div class="columna">
        ${htmlOrdenCombate()}
        ${htmlRegistroCombate()}
        <section class="panel"><div class="fila-sep" style="margin-bottom:8px"><h2 class="panel-titulo" style="margin:0">Mapa</h2>${mapas().length ? `<span class="fila">${botonRejilla()}${botonHex()}${botonNombres()}<button type="button" class="btn btn-peq${ui.moverFichas ? ' btn-oro' : ''}" data-accion="mover" aria-pressed="${ui.moverFichas}">${ui.moverFichas ? 'Listo' : 'Mover fichas'}</button></span>` : ''}</div>${htmlMapa(ui.moverFichas)}</section>
      </div>
      <section class="panel mesa-grupo ancho"><h2 class="panel-titulo">El grupo</h2><div class="grupo">${listaPj().map(([id]) => pjMini(id)).join('')}</div></section>
    </div>`;
  }
  // Jugadores y TV
  return `<div class="combate">${cab}
    <div class="columna">
      ${ui.tv ? '' : htmlMiCombate()}
      ${htmlOrdenCombate()}
      ${htmlPresencias()}
    </div>
    <div class="columna">
      ${htmlRegistroCombate(ui.tv ? 10 : 14)}
      <section class="panel">${htmlMapa(false)}</section>
    </div>
    <section class="panel mesa-grupo ancho"><h2 class="panel-titulo">El grupo</h2><div class="grupo">${listaPj().map(([id]) => pjMini(id)).join('')}</div></section>
  </div>`;
}

/* ---------- Mascotas ----------
   personajes/<id>/mascota = { nombre, especie, img, ca, pvMax, pv, velocidad, ini, ataques [{nombre, bono, dano}], notas, plantilla }.
   Solo el DM la da, edita o quita; el jugador la ve en su ficha y ataca con ella en Combate. En el combate es un
   participante tipo 'ms' (ref = id del personaje dueño) y las criaturas la pueden atacar. */
const mascotaDe = (id) => { const m = ((E.personajes || {})[id] || {}).mascota; return m && m.nombre ? m : null; };
const pvMasc = (m) => Math.max(0, Math.min(+m.pvMax || 0, m.pv ?? +m.pvMax ?? 0));
const conMascota = () => listaPj().filter(([id]) => mascotaDe(id));

function htmlMascotaTarjeta(id, conDM) {
  const m = mascotaDe(id); if (!m) return '';
  const pv = pvMasc(m); const est = chipsEstado('ms:' + id, { enlace: true, quitar: conDM });
  return `<div class="mascota" style="--c:${F(id).color}">
    ${srcDe(m.img) ? `<img class="mascota-foto" src="${srcDe(m.img)}" alt="">` : `<span class="mascota-foto avatar-ini" aria-hidden="true">🐾</span>`}
    <div style="min-width:0;flex:1"><div class="fila-sep" style="gap:6px"><b class="mascota-nombre">${esc(m.nombre)}</b><span class="tenue num" style="font-size:14px">${[m.especie, m.ca !== '' && m.ca != null ? `CA ${m.ca}` : '', m.velocidad].filter(Boolean).map(esc).join(' · ')}</span></div>
      ${+m.pvMax > 0 ? `<div class="barra-pv ${nivelPv(pv, +m.pvMax)}" style="margin:4px 0 2px"><span style="width:${pct(pv, +m.pvMax)}%"></span></div><small class="num">${pv}/${m.pvMax} PV${pv <= 0 ? ' · fuera de combate' : ''}</small>` : ''}
      ${est ? `<div class="pj-chips">${est}</div>` : ''}
      ${(m.ataques || []).length ? `<ul class="vinetas mascota-atq">${m.ataques.map((a) => `<li><b>${esc(a.nombre)}</b> ${esc([a.bono, a.dano].filter(Boolean).join(' · '))}</li>`).join('')}</ul>` : ''}
      ${m.notas ? `<p class="tenue" style="margin:6px 0 0;font-size:14px">${esc(m.notas)}</p>` : ''}
      ${conDM ? `<div class="agregar"><label class="sr" for="ms-cant-${esc(id)}">PV de ${esc(m.nombre)}</label><input id="ms-cant-${esc(id)}" type="number" min="1" inputmode="numeric" placeholder="PV" data-borrador value="${val('ms-cant-' + id)}"><button type="button" class="btn btn-peq btn-peligro" data-accion="ms-pv" data-id="${esc(id)}" data-tipo="dano">Daño</button><button type="button" class="btn btn-peq btn-bien" data-accion="ms-pv" data-id="${esc(id)}" data-tipo="cura">Curar</button></div>
        <div class="agregar">${selectorEstado('ms:' + id, 'ms', m.nombre)}</div>
        <div class="fila" style="gap:6px;margin-top:8px"><button type="button" class="btn btn-peq" data-accion="ms-editar" data-id="${esc(id)}">Editar</button>${botonConfirmar('quitar-ms-' + id, 'Quitar mascota', 'ms-quitar', `data-id="${esc(id)}"`, 'btn btn-peq btn-peligro')}</div>` : ''}
    </div></div>`;
}

// Una criatura le pega a la mascota de un personaje (lo llama 'na-aplicar')
function danarMascota(d, p, a, pre, dueno) {
  const m = mascotaDe(dueno); if (!m) return;
  const total = danoEscrito(pre, partesDano(a.dano)); if (total == null) return;
  const n = Math.floor(total * +d.f);
  const v = Math.max(0, pvMasc(m) - n);
  const u = { [`personajes/${dueno}/mascota/pv`]: v };
  anotar(u, `${nombreVisiblePr(d.k)} golpea a ${m.nombre}${v <= 0 ? ` y ${m.nombre} cae` : ''}`, 'pnj');
  sync.escribir(u);
  const golpe = golpeEscrito(pre);
  registrar(`${p.nombre} · ${a.nombre} → ${m.nombre}: ${n} de daño`, `${Number.isFinite(golpe) ? `${golpe} para golpear · ` : ''}daño ${total}${+d.f < 1 ? ' · mitad' : ''}`);
  delete ui.borradores[pre + '-golpe']; delete ui.borradores[pre + '-dano'];
  aviso(`${m.nombre}: −${n} PV → ${v}/${m.pvMax}`);
}

function htmlMascotaDM(id) {
  const m = mascotaDe(id); const b = ui.borradores; const editando = ui.msEdit === id;
  if (m && !editando) return `<section class="vista-mascota"><h3>Mascota</h3>${htmlMascotaTarjeta(id, true)}</section>`;
  const campo = (k, etq, extra = '') => `<div><label class="etq" for="ms-${k}">${etq}</label><input class="campo" id="ms-${k}" data-borrador value="${val('ms-' + k)}" ${extra}></div>`;
  return `<section class="vista-mascota"><h3>Mascota</h3>
    <details class="pl-perfil" data-abrir="ms:${esc(id)}"${editando || ui.abiertos.has('ms:' + id) ? ' open' : ''}><summary>${editando ? `Editar a ${esc(m.nombre)}` : `Darle una mascota a ${esc(F(id).nombre)}`}</summary>
      ${!editando && listaBanco().length ? `<div style="margin-top:8px"><label class="etq" for="ms-pl">Desde el banco de PNJ (opcional)</label><select class="campo" style="width:100%" id="ms-pl" data-borrador data-cambio="ms-plantilla"><option value="">A mano</option>${opcionesBanco(b['ms-pl'] || '')}</select><p class="ayuda" style="margin:4px 0 0">Al elegir una plantilla se llenan sus datos; cámbialos si quieres.</p></div>` : ''}
      <div class="form-grid dos" style="margin-top:8px">
        ${campo('nombre', 'Nombre *', 'placeholder="Ej. Ceniza"')}${campo('especie', 'Especie', 'placeholder="Ej. Lobo"')}
        ${campo('ca', 'CA', 'type="number" min="0" inputmode="numeric"')}${campo('pvMax', 'PV máximos', 'type="number" min="1" inputmode="numeric"')}
        ${campo('velocidad', 'Velocidad', 'placeholder="12 m"')}${campo('ini', 'Modificador de iniciativa', 'placeholder="+2"')}
        <div><label class="etq" for="ms-img">Retrato</label><select class="campo" id="ms-img" data-borrador>${opcionesImg(b['ms-img'] || '', (i) => i.tipo === 'retrato', 'Sin retrato')}</select></div>
        <div style="grid-column:1/-1"><label class="etq" for="ms-ataques">Ataques (uno por línea: Nombre | bono | daño)</label><textarea class="campo" id="ms-ataques" data-borrador placeholder="Mordisco | +4 | 2d4 + 2 perforante">${val('ms-ataques')}</textarea></div>
        <div style="grid-column:1/-1"><label class="etq" for="ms-notas">Notas (rasgos, qué sabe hacer)</label><textarea class="campo" id="ms-notas" data-borrador style="min-height:60px">${val('ms-notas')}</textarea></div>
      </div>
      <div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq btn-oro" data-accion="ms-guardar" data-id="${esc(id)}">${editando ? 'Guardar cambios' : 'Dar mascota'}</button>${editando ? '<button type="button" class="btn btn-peq" data-accion="ms-cancelar">Cancelar</button>' : ''}</div>
    </details></section>`;
}

/* ---------- DM → Personajes: vista de personaje (retrato al centro, equipo alrededor, atributos abajo) ---------- */
const ICONOS_SLOT = {
  armadura: '<path d="M8 3h8l4 3-2 5h-2v10H8V11H6L4 6z"/><path d="M9 3c.6 1.6 1.6 2.4 3 2.4S14.4 4.6 15 3"/>',
  espada: '<path d="M14.5 3.5L20.5 3 20 9 9.5 19.5l-5-5z"/><path d="M7 17l-3.5 3.5M5.5 12.5l6 6"/>',
  arco: '<path d="M6 3c7.5 3 7.5 15 0 18M6 3v18M4 12h16M17 9l3 3-3 3"/>',
  escudo: '<path d="M12 2.5l8 3v6c0 5.2-3.6 8.6-8 10-4.4-1.4-8-4.8-8-10v-6z"/>',
  anillo: '<circle cx="12" cy="14" r="6"/><path d="M9.5 6.5L12 3l2.5 3.5L12 8z"/>',
  bolsa: '<path d="M8 6h8l-1.5 2.5C18 10 20 13 20 16c0 3-3 5-8 5s-8-2-8-5c0-3 2-6 5.5-7.5z"/><path d="M9.5 3.5h5L16 6H8z"/>',
  objeto: '<path d="M4 8l8-4 8 4v8l-8 4-8-4z"/><path d="M4 8l8 4 8-4M12 12v8"/>',
};
const icoSlot = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONOS_SLOT[k] || ICONOS_SLOT.objeto}</svg>`;
function slotHtml(tipo, ico, o, id, k, detalle) {
  if (!o) return `<div class="slot vacio"><span class="slot-ico">${icoSlot(ico)}</span><div class="slot-txt"><small class="slot-tipo">${esc(tipo)}</small><b>Vacío</b></div></div>`;
  return `<div class="slot"><span class="slot-ico">${icoSlot(ico)}</span><div class="slot-txt"><small class="slot-tipo">${esc(tipo)}</small><b>${esc(o.nombre)}${+o.cantidad > 1 ? ` <span class="tenue num">×${o.cantidad}</span>` : ''}</b>${detalle ? `<small>${esc(detalle)}</small>` : ''}</div>${k ? `<button type="button" class="slot-quitar" data-accion="obj-equipar" data-id="${esc(id)}" data-k="${esc(k)}" title="Quitar (pasa a la mochila)" aria-label="Quitar ${esc(o.nombre)}">×</button>` : ''}</div>`;
}

function htmlVistaPersonaje(id) {
  const f = F(id); const s = S(id); const pv = pvDe(id); const ca = caDe(id);
  const objs = objetosDe(id); const eq = objs.filter(([, o]) => o.equipado);
  const armas = eq.filter(([, o]) => o.clase === 'arma');
  const armadura = eq.find(([, o]) => o.clase === 'armadura'); const escudo = eq.find(([, o]) => o.clase === 'escudo');
  const accesorios = eq.filter(([, o]) => o.clase === 'objeto');
  const principal = armas[0]; const secundaria = escudo || armas[1]; const otras = armas.slice(escudo ? 1 : 2);
  const resArma = ([, o]) => { const a = ataquesDeArma(id, o)[0]; return `${a.bono} · ${a.dano}`; };
  const slotArma = (tipo, x) => (x ? slotHtml(tipo, x[1].clase === 'escudo' ? 'escudo' : x[1].dist ? 'arco' : 'espada', x[1], id, x[0], x[1].clase === 'escudo' ? resumenObjeto(id, x[1]) : resArma(x)) : slotHtml(tipo, tipo === 'Mano secundaria' ? 'escudo' : 'espada', null));
  const monedas = MONEDAS.map(([k, n]) => [k, n, monedaDe(id, k)]).filter(([, , v]) => v > 0);
  const izq = [slotHtml('Armadura', 'armadura', armadura && armadura[1], id, armadura && armadura[0], armadura ? resumenObjeto(id, armadura[1]) : ''), slotArma('Mano principal', principal), slotArma('Mano secundaria', secundaria)];
  const der = [...otras.map((x) => slotArma('Arma', x)), ...(accesorios.length ? accesorios.map(([k, o]) => slotHtml('Accesorio', 'anillo', o, id, k, resumenObjeto(id, o))) : [slotHtml('Accesorio', 'anillo', null)]),
    `<div class="slot"><span class="slot-ico">${icoSlot('bolsa')}</span><div class="slot-txt"><small class="slot-tipo">Bolsa</small><b class="num">${monedas.length ? monedas.map(([k, , v]) => `${v} ${k}`).join(' · ') : 'Sin monedas'}</b></div></div>`];
  // atributos con modificador y salvación
  const salv = Object.fromEntries((f.salvaciones || []).map((x) => [Object.entries(NOMBRE_ATRIBUTO).find(([, n]) => norm(n) === norm(x.nombre))?.[0], x.valor]));
  const atr = f.atributos || {};
  const tiles = ATRIBUTOS.map((a) => { const v = atr[a]; const tiene = v !== '' && v != null; const m = tiene ? Math.floor((+v - 10) / 2) : null; const sv = salv[a];
    return `<div class="atr-tile${sv ? ' competente' : ''}"><span class="atr-nombre">${NOMBRE_ATRIBUTO[a]}</span><b class="atr-mod num">${tiene ? conSigno(m) : '—'}</b><span class="atr-val num">${tiene ? v : '—'}</span><span class="atr-salv num" title="${sv ? 'Competente en esta salvación' : 'Salvación'}">Salv. ${esc(sv || (tiene ? conSigno(m) : '—'))}</span></div>`; }).join('');
  // habilidades (todas, con las competentes resaltadas)
  const habF = Object.fromEntries((f.habilidades || []).map((x) => [norm(x.nombre), x.valor]));
  const habs = HABILIDADES.map(([h, a]) => { const v = habF[norm(h)]; const m = atr[a] === '' || atr[a] == null ? null : Math.floor((+atr[a] - 10) / 2); return `<li class="${v ? 'competente' : ''}"><span>${enlaceRegla('hab', h)} <small class="tenue">${a}</small></span><b class="num">${esc(v || (m == null ? '—' : conSigno(m + medioComp(id))))}</b></li>`; }).join('');
  const percepcion = habF[norm('Percepción')] ? bonoNum(habF[norm('Percepción')]) : atr.SAB !== '' && atr.SAB != null ? Math.floor((+atr.SAB - 10) / 2) + medioComp(id) : null;
  const mochila = objs.filter(([, o]) => !o.equipado); const legado = Object.values(s.inventario || {});
  const libro = libroDe(id); const porNivel = {}; for (const [, c] of libro) (porNivel[c.nivel] = porNivel[c.nivel] || []).push(c.nombre);
  const esp = Object.entries(f.espacios || {}).filter(([, v]) => +v > 0);
  const est = chipsEstado('pj:' + id, { enlace: true, quitar: true });
  return `<section class="panel vista-pj" style="--c:${f.color}">
    <div class="vista-pj-cab"><div style="min-width:0;flex:1"><h2>${esc(f.nombre)}</h2>${f.epiteto ? `<div class="tenue">${esc(f.epiteto)}</div>` : ''}<div class="pj-clase">${esc([f.raza, [f.clase, f.subclase].filter(Boolean).join(' · '), f.nivel ? `Nivel ${f.nivel}` : '', f.origen].filter(Boolean).join(' · '))}</div>${chipFe(f.fe)}</div>
      <div class="fila" style="gap:6px;justify-content:flex-end">
        ${subidaDe(id) ? `<span class="chip">${esc(estadoSubidaTxt(id))}</span>` : `<button type="button" class="btn btn-peq btn-oro" data-accion="sub-otorgar" data-id="${esc(id)}">Subir de nivel</button>`}
        <button type="button" class="btn btn-peq" data-accion="pj-ver" data-id="${esc(id)}">Ficha completa</button>
        <button type="button" class="btn btn-peq" data-accion="pj-editar" data-id="${esc(id)}">Editar</button>
        <button type="button" class="btn btn-peq" data-accion="pista-abrir" data-id="${esc(id)}">Pista privada</button>
        <button type="button" class="btn btn-peq" data-accion="scl-abrir" data-id="${esc(id)}" aria-expanded="${!!(ui.scl && ui.scl.id === id)}">Subclase</button>
        ${nMaestrias(f) ? `<button type="button" class="btn btn-peq" data-accion="mae-abrir" data-id="${esc(id)}" aria-expanded="${!!(ui.mae && ui.mae.id === id)}">Maestría</button>` : ''}
        ${botonConfirmar('borrar-pj-' + id, 'Borrar', 'pj-borrar', `data-id="${esc(id)}"`, 'btn btn-peq btn-peligro')}
      </div></div>
    ${ui.scl && ui.scl.id === id ? (datosCreador ? htmlSubclaseDM(id) : (cargarCreador(), '<p class="tenue">Cargando subclases…</p>')) : ''}
    ${ui.mae && ui.mae.id === id ? htmlMaestriaDM(id) : ''}
    ${ui.pistaPara === id ? `<div class="columna" style="gap:8px;margin:10px 0">
      <label class="etq" for="pista-txt">Pista que solo verá ${esc(f.nombre)}</label>
      <textarea class="campo" id="pista-txt" data-borrador style="min-height:70px">${val('pista-txt')}</textarea>
      <label class="sr" for="pista-img">Imagen</label><select class="campo campo-peq" id="pista-img" data-borrador>${opcionesImg(ui.borradores['pista-img'] || '')}</select>
      <div class="fila"><button type="button" class="btn btn-oro btn-peq" data-accion="pista-enviar" data-id="${esc(id)}">Enviar</button><button type="button" class="btn btn-peq" data-accion="pista-cerrar">Cancelar</button></div>
    </div>` : ''}
    <div class="muneco">
      <div class="slots izq">${izq.join('')}</div>
      <div class="muneco-centro">
        <div class="muneco-retrato">${f.retrato && srcDe(f.retrato) ? `<img src="${srcDe(f.retrato)}" alt="Retrato de ${esc(f.nombre)}">` : `<span class="avatar-ini">${esc((f.nombre || '?').slice(0, 1))}</span>`}
          <span class="insignia ca" title="Clase de armadura${ca.nota ? ': ' + esc(ca.nota) : ''}"><small>CA</small><b class="num">${esc(dato(ca.valor))}</b></span></div>
        ${tienePv(id) ? `<div class="muneco-pv"><div class="barra-pv ${nivelPv(pv, f.pvMax)}"><span style="width:${pct(pv, f.pvMax)}%"></span></div><span class="num"><b>${pv}</b> / ${f.pvMax} PV</span></div>` : '<div class="tenue" style="text-align:center">PV por definir</div>'}
        ${est || s.concentra ? `<div class="pj-chips" style="justify-content:center">${chipConc(id)}${est}</div>` : ''}
        <div class="agregar" style="justify-content:center">${selectorEstado('pj:' + id, 'dm', f.nombre)}</div>
      </div>
      <div class="slots der">${der.join('')}</div>
    </div>
    <div class="vista-vitales">
      <div><small>Iniciativa</small><b class="num">${esc(dato(iniDe(id)))}</b></div>
      <div><small>Velocidad</small><b>${esc(dato(f.velocidad))}</b></div>
      <div><small>Competencia</small><b class="num">${esc(conSigno(compDe(id)))}</b></div>
      <div><small>Percepción pasiva</small><b class="num">${percepcion == null ? '—' : 10 + percepcion}</b></div>
      ${f.cd ? `<div><small>CD de conjuros</small><b class="num">${esc(f.cd)}</b></div>` : ''}${f.ataqueConjuro ? `<div><small>Ataque de conjuro</small><b class="num">${esc(f.ataqueConjuro)}</b></div>` : ''}
    </div>
    <div class="atr-tiles">${tiles}</div>
    <div class="vista-secciones">
      <section><h3>Habilidades</h3><ul class="vista-habs">${habs}</ul></section>
      <section><h3>Mochila</h3>
        ${mochila.length || legado.length ? `<ul class="lista vista-mochila">${mochila.map(([k, o]) => `<li><span><b>${esc(o.nombre)}</b>${+o.cantidad > 1 ? ` <span class="tenue num">×${o.cantidad}</span>` : ''}${resumenObjeto(id, o) ? `<small class="tenue">${esc(resumenObjeto(id, o))}</small>` : ''}</span>${equipable(o) ? `<button type="button" class="btn btn-peq" data-accion="obj-equipar" data-id="${esc(id)}" data-k="${esc(k)}">Equipar</button>` : ''}</li>`).join('')}${legado.map((t) => `<li><span>${esc(t)}</span></li>`).join('')}</ul>` : '<p class="tenue" style="margin:0">Vacía.</p>'}
        <p style="margin:8px 0 0"><button type="button" class="btn btn-peq" data-accion="pj-ver" data-id="${esc(id)}">Agregar o quitar en la ficha completa</button></p>
        ${(f.recursos || []).length ? `<h3 style="margin-top:14px">Recursos</h3><ul class="lista">${f.recursos.map((r) => `<li><span>${esc(r.nombre)}</span><span class="val num">${recDe(id, r)} / ${r.max}</span></li>`).join('')}</ul>` : ''}
        ${libro.length || esp.length ? `<h3 style="margin-top:14px">Magia</h3>
          ${esp.length ? `<p class="tenue num" style="margin:0 0 6px">Espacios: ${esp.map(([k, v]) => `N${k.slice(1)} ${espDe(id, +k.slice(1))}/${v}`).join(' · ')}</p>` : ''}
          ${Object.keys(porNivel).sort((a, b) => a - b).map((n) => `<p style="margin:2px 0"><span class="etq" style="margin:0">${+n ? `Nivel ${n}` : 'Trucos'}</span> ${porNivel[n].map((x) => enlaceRegla('conj', x, 'pj:' + id)).join(', ')}</p>`).join('')}` : ''}
      </section>
    </div>
    ${htmlMascotaDM(id)}
    ${(f.rasgos || []).length ? `<details class="pl-perfil" data-abrir="vr:${esc(id)}"${ui.abiertos.has('vr:' + id) ? ' open' : ''}><summary>Rasgos (${f.rasgos.length})</summary>${f.rasgos.map((r) => `<div class="rasgo"><b>${enlaceRegla('rasgo', r.nombre, 'pj:' + id)}</b>${r.texto ? `<p>${esc(r.texto)}</p>` : ''}</div>`).join('')}</details>` : ''}
    ${secretosDe(id) ? `<details class="secretos"><summary>Secretos del DM</summary><p class="pre">${esc(secretosDe(id))}</p></details>` : ''}
  </section>`;
}

function dmPersonajes() {
  if (ui.cr && ui.cr.dm) return vistaCreador();
  if (ui.editandoPj) return vistaEditor();
  const pjs = listaPj();
  const selPj = pjs.some(([id]) => id === ui.dmPj) ? ui.dmPj : (pjs[0] || [])[0];
  return `<div class="columna">
    <div class="fila-sep"><p class="tenue" style="margin:0">Crea las fichas aquí o deja que cada jugador cree la suya desde Mi personaje.</p>
      <div class="fila">
        <label class="btn" for="imp-archivo">Importar fichas</label><input type="file" id="imp-archivo" class="sr" accept=".json,application/json" data-cambio="importar">
        ${pjs.length ? '<button type="button" class="btn" data-accion="exportar">Exportar fichas</button>' : ''}
        <button type="button" class="btn" data-accion="pj-nuevo">Ficha a mano</button>
        <button type="button" class="btn btn-oro" data-accion="cr-abrir-dm">Crear personaje</button>
      </div></div>
    ${htmlSolicitudes()}
    ${htmlSubidasDM()}
    ${pjs.length ? `<div class="fila">${botonConfirmar('subir-todos', 'Subir de nivel a todo el grupo', 'sub-otorgar-todos', '', 'btn btn-peq')}</div>` : ''}
    ${pjs.length ? '' : '<div class="vacio">Todavía no hay personajes.</div>'}
    ${pjs.length ? `<div class="dm-selector" role="tablist" aria-label="Personajes">${pjs.map(([id]) => { const f = F(id); const pv = pvDe(id); const activo = id === selPj; return `<button type="button" class="dm-sel${activo ? ' activo' : ''}" role="tab" aria-selected="${activo}" data-accion="dm-pj" data-id="${esc(id)}" style="--c:${f.color}">${avatar(id)}<span class="dm-sel-txt"><b>${esc(f.nombre)}</b><small>${esc([f.clase, f.nivel ? 'Nv ' + f.nivel : ''].filter(Boolean).join(' · '))}</small>${tienePv(id) ? `<span class="barra-pv mini ${nivelPv(pv, f.pvMax)}"><span style="width:${pct(pv, f.pvMax)}%"></span></span>` : ''}</span>${subidaDe(id) ? '<span class="dm-sel-punto" title="Subida de nivel pendiente">✦</span>' : ''}</button>`; }).join('')}</div>
    ${htmlVistaPersonaje(selPj)}` : ''}
    ${htmlOpcionesCreador()}
  </div>`;
}

/* ---------- Combate compartido: ataques de los jugadores, curaciones y registro ----------
   combate/acciones/<id> = { ts, de (pj), objetivo (presencia), ataque, golpe, nat, dano, tipoDano, critico }: esperan al DM.
   combate/registro/<id> = { ts, texto }: lo que pasó, sin números de vida; se ve en la mesa. Ambos se borran al terminar el combate. */
const accionesPend = () => porOrden(C().acciones, (a) => a.ts);
const registroCombate = () => porOrden(C().registro, (r) => r.ts);
const tipoDeDano = (t) => String(t || '').replace(/\d*\s*[dD]\d+|[+\-−–]|\d+/g, ' ').replace(/\s+/g, ' ').trim();
const nombreVisiblePr = (k) => { const p = presencia(k); return !p ? 'Alguien' : p.oculto ? 'Alguien oculto' : p.nombre; };
function anotar(u, texto, tipo = '') {
  if (!C().activo) return;
  const l = registroCombate();
  if (l.length >= 40) u[`combate/registro/${l[0][0]}`] = null;
  u[`combate/registro/${nuevoId('r')}`] = { texto, ts: Date.now(), tipo };
}

function htmlRegistro() {
  const l = registroCombate().slice(-6).reverse();
  if (!C().activo || !l.length) return '';
  return `<section class="panel"><h2 class="panel-titulo">Lo que pasó</h2><ul class="registro">${l.map(([, r], i) => `<li${i === 0 ? ' class="nuevo"' : ''}>${esc(r.texto)}</li>`).join('')}</ul></section>`;
}

function sugerencia(x, p) {
  if (x.golpe === '' || x.golpe == null) return { clase: '', texto: 'Sin tirada para golpear: decide tú (¿una salvación?)' };
  if (+x.nat === 20) return { clase: 'si', texto: '¡20 natural! Crítico: acierta' };
  if (+x.nat === 1) return { clase: 'no', texto: '1 natural: falla' };
  if (!p || p.ca === '' || p.ca == null) return { clase: '', texto: 'No tiene CA anotada: decide tú' };
  return +x.golpe >= +p.ca ? { clase: 'si', texto: `Acierta (CA ${p.ca})` } : { clase: 'no', texto: `Falla (CA ${p.ca})` };
}
const textoAccion = (x) => `${presencia(x.objetivo) ? nombreVisiblePr(x.objetivo) : '¿?'} · ${x.ataque}${x.golpe !== '' && x.golpe != null ? ` · ${x.golpe} para golpear` : ''}${x.dano !== '' && x.dano != null ? ` · ${x.dano} de daño` : ''}`;

// Modificador de una criatura para una salvación: el de su perfil («Salvaciones: Des +5»), o el del atributo. null si no se sabe
function modSalvaPr(p, attr) {
  const linea = ((plantillaDe(p) || {}).otros || []).find((x) => /^\s*salvaci/i.test(x));
  const m = linea && norm(linea).replace(/−/g, '-').match(new RegExp(`\\b${attr.toLowerCase()}[a-z]*\\s*([+-]\\s*\\d+)`)); if (m) return parseInt(m[1].replace(/\s/g, ''), 10);
  const v = ((plantillaDe(p) || {}).atributos || {})[attr]; return v === '' || v == null ? null : Math.floor((+v - 10) / 2);
}
function htmlAccionesDM() {
  const l = accionesPend(); if (!l.length) return '';
  return `<div class="acciones-dm"><p class="sub" style="margin-top:0">Ataques de los jugadores</p>${l.map(([k, x]) => {
    const p = presencia(x.objetivo);
    const sv = x.salva ? String(ui.borradores['sv-' + k] ?? '') : null; const ms = x.salva && p ? modSalvaPr(p, x.salva.attr) : null;
    const s = !x.salva ? sugerencia(x, p) : sv === '' ? { clase: '', texto: `Tira su salvación de ${NOMBRE_SALVA[x.salva.attr] || x.salva.attr} (CD ${x.salva.cd}) y escribe el total: d20 ${ms == null ? '+ su modificador' : conSigno(ms)}` }
      : +sv >= +x.salva.cd ? { clase: 'no', texto: `Supera (${sv}): ${x.salva.mitad ? 'recibe la mitad' : 'no le pasa nada'}` } : { clase: 'si', texto: `Falla (${sv}): recibe todo el daño` };
    const golpe = x.salva ? `salvación de ${NOMBRE_SALVA[x.salva.attr] || x.salva.attr} CD ${x.salva.cd}${x.salva.mitad ? ' (mitad si supera)' : ''}` : x.golpe !== '' && x.golpe != null ? `${x.golpe} para golpear${x.nat ? ` (d20: ${x.nat})` : ''}` : 'sin tirada para golpear';
    const dano = x.dano !== '' && x.dano != null ? `${x.dano} de daño${x.tipoDano ? ' ' + x.tipoDano : ''}${x.critico ? ' (crítico)' : ''}` : 'sin daño';
    const blancos = porOrden(E.presencias).filter(([q, y]) => q === x.objetivo || !y.derrotado);
    const contra = `<label class="mini-campo acc-contra"><span>Contra</span><select class="campo" id="ao-${esc(k)}" data-cambio="acc-objetivo" data-k="${esc(k)}">${p ? '' : '<option value="" selected>Ya no está: elige otra</option>'}${opcionesObjetivo(blancos, x.objetivo, (q, y) => y.nombre + (y.derrotado ? ' (derrotado)' : y.oculto ? ' (oculto)' : ''))}</select></label>`;
    const oro = s.clase !== 'no' ? 'todo' : x.salva && x.salva.mitad ? 'mitad' : 'nada'; // el botón que sigue la sugerencia
    return `<div class="accion ${s.clase}" style="--c:${F(x.de).color || 'var(--oro)'}">
      <div style="min-width:0;flex:1"><div><b>${esc(F(x.de).nombre || 'Jugador')}</b> → <b>${esc(p ? p.nombre : 'alguien que ya no está')}</b> · ${esc(x.ataque)}</div>
        <div class="recurso-det">${esc(golpe)} · ${esc(dano)}${p && +p.pvMax > 0 ? ` · le quedan ${pvPr(p)} PV` : ''}</div>
        <div class="accion-sug">${esc(s.texto)}</div>${blancos.length ? contra : ''}</div>
      <div class="fila accion-botones">${p ? `<label class="sr" for="ad-${esc(k)}">Daño a aplicar</label><input class="campo num campo-cant" id="ad-${esc(k)}" type="number" min="0" inputmode="numeric" data-borrador value="${val('ad-' + k, x.dano)}">
        ${x.salva ? `<label class="sr" for="svd-${esc(k)}">Total de la salvación</label><input class="campo num campo-cant" id="svd-${esc(k)}" type="number" inputmode="numeric" placeholder="total" data-borrador data-enter="acc-salva" data-k="${esc(k)}" value="${val('svd-' + k)}"><button type="button" class="btn btn-peq" data-accion="acc-salva" data-k="${esc(k)}">Salvación</button>
        <button type="button" class="btn btn-peq${oro === 'todo' ? ' btn-oro' : ''}" data-accion="acc-aplicar" data-k="${esc(k)}" data-f="1">Todo el daño</button>
        <button type="button" class="btn btn-peq${oro === 'mitad' ? ' btn-oro' : ''}" data-accion="acc-aplicar" data-k="${esc(k)}" data-f="0.5">Mitad</button>
        <button type="button" class="btn btn-peq ${oro === 'nada' ? 'btn-oro' : 'btn-peligro'}" data-accion="acc-fallo" data-k="${esc(k)}">Sin daño</button>` : `<button type="button" class="btn btn-peq${oro === 'todo' ? ' btn-oro' : ''}" data-accion="acc-aplicar" data-k="${esc(k)}" data-f="1">Acierta</button>
        <button type="button" class="btn btn-peq" data-accion="acc-aplicar" data-k="${esc(k)}" data-f="0.5" title="Resistencia: la mitad del daño">Mitad</button>
        <button type="button" class="btn btn-peq ${oro === 'nada' ? 'btn-oro' : 'btn-peligro'}" data-accion="acc-fallo" data-k="${esc(k)}">Falla</button>`}` : `<button type="button" class="btn btn-peq" data-accion="acc-fallo" data-k="${esc(k)}">Descartar</button>`}</div>
    </div>`;
  }).join('')}</div>`;
}

// Panel de combate en la ficha del jugador
function htmlCombateJugador(id) {
  if (!C().activo) return '';
  const b = ui.borradores;
  const objetivos = porOrden(E.presencias).filter(([, p]) => !p.oculto && !p.derrotado);
  const [enPelea, aparte] = separarCombate(objetivos);
  // Solo se elige sola la única criatura posible, y si está en el combate; si hay más, elige el jugador
  const objSel = objetivos.some(([k]) => k === b['ja-obj']) ? b['ja-obj'] : objetivos.length === 1 && enPelea.length ? enPelea[0][0] : '';
  const casillas = (l) => `<div class="multi-obj">${l.map(([k, p]) => `<label class="check"><input type="checkbox" id="jm-${esc(k)}" data-borrador-check${b['jm-' + k] ?? (objSel === k) ? ' checked' : ''}> ${esc(p.nombre)}</label>`).join('')}</div>`;
  const ataques = ataquesPj(id, true);
  const sel = b['ja-atq'] ?? (ataques.length ? '0' : 'otro');
  const elegido = sel === 'otro' ? null : ataques[+sel];
  const multi = !!(elegido && elegido.salva);
  const modo = b['ja-modo'] || 'normal';
  const bonoSel = elegido ? bonoNum(elegido.bono) : null; const danoSel = elegido ? textoDano(partesDano(elegido.dano)) : '';
  const mias = accionesPend().filter(([, x]) => x.de === id);
  const compas = listaPj().filter(([oid]) => oid !== id && tienePv(oid));
  return `<section class="panel ancho combate-jugador">
    <h2 class="panel-titulo">${icono('espadas')} Atacar</h2>
    ${objetivos.length ? `${multi ? `<div><span class="etq">A quiénes alcanza (cada uno hace su salvación)</span>${enPelea.length ? casillas(enPelea) : ''}${aparte.length ? `<p class="etq" style="margin:8px 0 0">Fuera del combate</p>${casillas(aparte)}` : ''}</div>` : `<div><label class="etq" for="ja-obj">A quién</label><select class="campo" style="width:100%" id="ja-obj" data-borrador>${objSel ? '' : '<option value="" selected>Elige a quién atacas…</option>'}${opcionesObjetivo(objetivos, objSel)}</select></div>`}
    <p class="etq" style="margin:12px 0 4px">Con qué <span class="tenue" style="font-family:var(--f-cuerpo);letter-spacing:0">(toca el nombre para elegirlo, o tira directo)</span></p>
    <div class="seg seg-peq" role="group" aria-label="Modo de la tirada">${[['normal', 'Normal'], ['ventaja', 'Ventaja'], ['desventaja', 'Desventaja']].map(([k, t]) => `<button type="button" aria-pressed="${modo === k}" data-accion="ja-modo" data-m="${k}">${t}</button>`).join('')}</div>
    ${htmlListaAtaques(id, true)}
    ${sel === 'otro' ? `<div style="margin-top:8px"><label class="etq" for="ja-otro">¿Qué usas?</label><input class="campo" style="width:100%" id="ja-otro" data-borrador placeholder="Ej. Rayo de escarcha" value="${val('ja-otro')}"></div>` : ''}
    <div class="form-grid dos" style="margin-top:10px">
      <div><label class="etq" for="ja-golpe">Tirada para golpear (total)</label><input class="campo num" style="width:100%" id="ja-golpe" type="number" inputmode="numeric" placeholder="—" data-borrador value="${val('ja-golpe')}">
        <p class="ayuda" style="margin:4px 0 0">${multi ? 'Déjala vacía: el enemigo hace una salvación.' : bonoSel != null ? `Con tus dados, suma tú: ${enlacePorQue('golpe', id, `d20 ${conSigno(bonoSel)}`)}` : 'Con tus dados, escribe el total con tus modificadores ya sumados. Vacía si el enemigo hace una salvación.'}</p></div>
      <div><label class="etq" for="ja-dano">Daño (total)</label><input class="campo num" style="width:100%" id="ja-dano" type="number" min="0" inputmode="numeric" placeholder="—" data-borrador value="${val('ja-dano')}">
        <p class="ayuda" style="margin:4px 0 0">${danoSel ? `Con tus dados, suma tú: ${enlacePorQue('dano', id, danoSel)}` : 'Con tus dados, escribe el total ya sumado.'}</p>
        <label class="check" style="margin-top:6px"><input type="checkbox" id="ja-crit" data-borrador-check${b['ja-crit'] ? ' checked' : ''}> ¡20 natural! Crítico</label></div>
    </div>
    ${b['ja-detalle'] ? `<p class="tenue num" style="margin:8px 0 0;font-size:14px">${esc(b['ja-detalle'])}</p>` : ''}
    <div class="fila" style="margin-top:10px"><button type="button" class="btn btn-oro" data-accion="ja-enviar" data-id="${esc(id)}">Enviar al DM</button></div>`
    : '<p class="tenue" style="margin:0">No hay enemigos a la vista.</p>'}
    ${mias.length ? `<p class="sub" style="margin-top:12px">Esperando al DM</p><ul class="lista inv">${mias.map(([k, x]) => `<li><span>${esc(textoAccion(x))}</span><button type="button" data-accion="ja-cancelar" data-k="${esc(k)}" data-id="${esc(id)}" aria-label="Cancelar">×</button></li>`).join('')}</ul>` : ''}
    ${compas.length ? `<details class="pl-perfil" data-abrir="cura"${ui.abiertos.has('cura') ? ' open' : ''}><summary>Curar a un compañero</summary>
      <div class="fila" style="margin-top:8px;flex-wrap:nowrap;gap:6px"><label class="sr" for="ja-cura-obj">A quién</label><select class="campo" id="ja-cura-obj" data-borrador style="flex:1;min-width:0">${compas.map(([oid]) => `<option value="${esc(oid)}"${b['ja-cura-obj'] === oid ? ' selected' : ''}>${esc(F(oid).nombre)}</option>`).join('')}</select>
        <label class="sr" for="ja-cura-cant">Cuántos PV</label><input class="campo num campo-cant" id="ja-cura-cant" type="number" min="1" inputmode="numeric" placeholder="PV" data-borrador data-enter="ja-curar" data-id="${esc(id)}" value="${val('ja-cura-cant')}">
        <button type="button" class="btn btn-peq btn-bien" data-accion="ja-curar" data-id="${esc(id)}">Curar</button></div></details>` : ''}
  </section>`;
}

/* ---------- Checklist de turno ----------
   Qué puede hacer cada personaje en su turno, leído de su ficha (js/turno.js). Se marca lo que va usando.
   combate/turnos/<id> = { t: '<ronda>:<pid>', u: { clave: 1 }, rea: { k, hasta: [ronda, posición] }, fin }: se borra con el combate.
   Marcar un rasgo con usos gasta uno (desmarcarlo lo devuelve). Las reservas de puntos y los espacios se ajustan a mano. */
const pidDePj = (id) => (participantes().find(([, p]) => p.tipo === 'pj' && p.ref === id) || [])[0] || '';
const posDePid = (pid) => participantes().findIndex(([q]) => q === pid);
const stTurno = (id) => (C().turnos || {})[id] || {};
function usosTurno(id) {
  const c = C(); const st = stTurno(id);
  return esTurnoDe('pj', id) && st.t === marcaTurno(c.ronda, c.turno) ? st.u || {} : {};
}
const reaDe = (id) => reaccionUsada(stTurno(id), C().ronda || 1, posDePid(C().turno));
function ctxTurno(id) {
  const f = F(id); const eq = objetosDe(id).map(([, o]) => o).filter((o) => o.equipado && o.clase === 'arma');
  const base = (o) => ARMAS.find((a) => a.nombre === (o.ref || o.nombre)) || {};
  const ms = maestriasDe(f);
  return {
    nivel: nivelDe(f), rasgos: f.rasgos || [], nAtaques: ataquesPorAccion(f),
    recursos: (f.recursos || []).map((r) => ({ ...r, quedan: recDe(id, r) })),
    conjuros: libroDe(id).map(([k, c]) => ({ k, nombre: c.nombre, nivel: c.nivel, tiempo: c.tiempo })),
    armas: [...new Set([...eq.map((o) => o.nombre), ...ataquesNaturales(id).map((a) => a.nombre)])],
    ligeras: eq.filter((o) => base(o).ligera).reduce((s, o) => s + Math.min(2, +o.cantidad || 1), 0),
    mellar: ms.some((a) => norm((ARMAS.find((x) => x.nombre === a) || {}).maestria || '') === 'mellar'),
    pocion: objetosDe(id).some(([, o]) => /poci[oó]n de curaci/i.test(o.nombre) && (+o.cantidad || 1) > 0),
  };
}
const opsTurno = (id) => opcionesTurno(ctxTurno(id));
// Cuántas acciones da el turno: 1, o 2 con Acción súbita marcada
const cupoAcc = (u) => (Object.keys(u).some((k) => /^r:accion-subita:/.test(k)) ? 2 : 1);
const usadasDe = (u, ops, t) => Object.keys(u).filter((k) => (t === 'acc' && k.startsWith('x:')) || (ops.find((o) => o.k === k) || {}).t === t);

function htmlTurno(id, dm) {
  if (!pidDePj(id)) return '';
  const f = F(id); const ops = opsTurno(id); const u = usosTurno(id); const st = stTurno(id);
  const suyo = esTurnoDe('pj', id); const yo = dm ? '' : 'Tu'; const rea = reaDe(id);
  const cupo = cupoAcc(u); const nAcc = usadasDe(u, ops, 'acc').length; const adi = usadasDe(u, ops, 'adi').length;
  const recs = ctxTurno(id).recursos;
  const fila = (o) => {
    const on = o.t === 'rea' ? rea === o.k : !!u[o.k]; const rec = o.rec && recs.find((r) => r.id === o.rec);
    const agotado = o.gasta && rec && !on && rec.quedan <= 0; const activo = suyo || o.t === 'rea';
    const nombre = o.de === 'rasgo' ? enlaceRegla('rasgo', o.n, 'pj:' + id) : o.de === 'conj' ? enlaceRegla('conj', o.n, 'pj:' + id) : esc(o.n);
    return `<li class="tc-op${on ? ' hecho' : ''}${agotado ? ' agotado' : ''}"><button type="button" class="tc-caja" data-accion="tc" data-id="${esc(id)}" data-k="${esc(o.k)}" aria-pressed="${on}" aria-label="${on ? 'Desmarcar' : 'Marcar'} ${esc(o.n)}"${activo && !agotado ? '' : ' disabled'}></button>
      <span class="tc-txt"><b>${nombre}</b>${o.d ? `<small>${esc(o.d)}</small>` : ''}</span>${rec ? `<span class="tc-usos num${rec.quedan <= 0 ? ' malo' : ''}">${rec.quedan}/${rec.max}</span>` : ''}</li>`;
  };
  const sec = (t, extra = '') => {
    const l = ops.filter((o) => o.t === t); if (!l.length && !extra) return '';
    const [titulo, nota] = TIPOS_TURNO[t];
    return `<div class="tc-sec" id="tc-${t}-${esc(id)}"><p class="sub">${titulo} <span class="tenue">${t === 'acc' && cupo > 1 ? 'dos en este turno (Acción súbita)' : nota}</span></p><ul class="tc-lista">${l.map(fila).join('')}</ul>${extra}</div>`;
  };
  const comunes = `<div class="tc-comunes" role="group" aria-label="Otras acciones">${ACCIONES_COMUNES.map(([k, n]) => `<button type="button" class="chip-btn" data-accion="tc" data-id="${esc(id)}" data-k="x:${k}" aria-pressed="${!!u['x:' + k]}"${suyo ? '' : ' disabled'}>${n}</button>`).join('')}</div>`;
  const caja = (n, usado, txt, cls = '') => `<div class="tc-eco${usado ? ' usado' : ''}${cls ? ' ' + cls : ''}"><b>${n}</b><small>${txt}</small></div>`;
  const reservas = recs.filter((r) => !gastaUso(r) || !ops.some((o) => o.rec === r.id));
  const libres = (t) => ops.filter((o) => o.t === t && !(o.gasta && (recs.find((r) => r.id === o.rec) || {}).quedan <= 0)).map((o) => o.n);
  let cuerpo = `<div class="tc-ecos">${caja('Moverse', u.mov, u.mov ? 'hecho' : 'libre')}${caja('Acción', nAcc >= cupo, cupo > 1 ? `${Math.max(0, cupo - nAcc)} de 2` : nAcc ? 'usada' : 'libre')}${caja('Adicional', adi, adi ? 'usada' : 'libre')}${caja('Reacción', rea, rea ? 'usada' : 'lista', 'rea')}</div>
    ${suyo ? `<ul class="tc-lista tc-mov"><li class="tc-op${u.mov ? ' hecho' : ''}"><button type="button" class="tc-caja" data-accion="tc" data-id="${esc(id)}" data-k="mov" aria-pressed="${!!u.mov}" aria-label="${u.mov ? 'Desmarcar' : 'Marcar'} moverse"></button><span class="tc-txt"><b>Moverse</b><small>Hasta ${f.velocidad ? esc(f.velocidad) : 'la velocidad'}: antes, después o entre ataques.</small></span></li></ul>` : ''}
    <div class="tc-cols">${sec('acc', comunes)}<div>${sec('adi')}${sec('lib')}${sec('rea')}</div></div>
    ${reservas.length ? `<p class="sub">Lo que ${yo ? 'te' : 'le'} queda</p><div class="tc-reservas">${reservas.map((r) => `<span class="tc-res"><span>${esc(r.nombre)}</span><button type="button" class="btn btn-peq" data-accion="rec-delta" data-id="${esc(id)}" data-k="${esc(r.id)}" data-d="-1" aria-label="Gastar uno de ${esc(r.nombre)}">−</button><b class="num">${r.quedan}/${r.max}</b><button type="button" class="btn btn-peq" data-accion="rec-delta" data-id="${esc(id)}" data-k="${esc(r.id)}" data-d="1" aria-label="Recuperar uno de ${esc(r.nombre)}">+</button></span>`).join('')}</div>` : ''}
    ${Object.keys(f.espacios || {}).some((k) => +f.espacios[k] > 0) ? `<p class="ayuda" style="margin:10px 0 0">Solo un espacio de conjuro por turno, aunque lances dos conjuros. Los espacios se gastan al lanzar desde Atacar o desde el libro.</p>` : ''}`;
  // Antes de terminar: lo que queda sin usar
  if (suyo && ui.tcFin === id && !st.fin) {
    const q = [];
    if (!u.mov) q.push(['Moverse', 'antes o después de lo demás']);
    if (nAcc < cupo) q.push([cupo - nAcc > 1 ? 'Dos acciones' : 'Acción', libres('acc').slice(0, 4).join(', ') + ', o correr, esquivar, ayudar…']);
    if (!adi && libres('adi').length) q.push(['Acción adicional', libres('adi').slice(0, 5).join(', ')]);
    const pend = ops.filter((o) => o.t === 'lib' && !u[o.k] && (!o.rec || (recs.find((r) => r.id === o.rec) || { quedan: 1 }).quedan > 0));
    cuerpo = `<div class="tc-fin"><h3>${q.length ? (yo ? 'Te queda' : `A ${esc(f.nombre)} le queda`) : yo ? 'Ya usaste todo' : `${esc(f.nombre)} ya usó todo`}</h3>
      ${q.length ? `<ul class="vinetas">${q.map(([a, b]) => `<li><b>${a}:</b> ${esc(b)}</li>`).join('')}</ul>` : ''}
      ${pend.length ? `<p class="sub">¿Lo usaste?</p><ul class="vinetas">${pend.map((o) => `<li>${esc(o.n)}</li>`).join('')}</ul>` : ''}
      <p class="ayuda">¿Algún efecto termina o pide una salvación al final del turno?</p>
      <div class="fila"><button type="button" class="btn" data-accion="tc-seguir">Seguir el turno</button><button type="button" class="btn btn-oro" data-accion="tc-listo" data-id="${esc(id)}">Terminar</button></div></div>`;
  }
  const estado = suyo && st.fin && st.t === marcaTurno(C().ronda, C().turno) ? `<span class="chip bueno">${yo ? 'Terminaste' : 'Terminó'} el turno</span>` : '';
  const pie = suyo && !(ui.tcFin === id) && !estado ? `<div class="fila" style="margin-top:12px"><button type="button" class="btn btn-oro tc-terminar" data-accion="tc-fin" data-id="${esc(id)}">¿Terminar el turno${dm ? ` de ${esc(f.nombre)}` : ''}?</button></div>` : '';
  const titulo = dm ? `Turno de ${esc(f.nombre)}` : suyo ? 'Tu turno' : 'En tu turno puedes';
  const panel = `<section class="panel tc${suyo ? ' tc-activo' : ''}" style="--c:${f.color}"><h2 class="panel-titulo">${icono('espadas')} ${titulo} ${estado}</h2>${cuerpo}${pie}</section>`;
  if (suyo || dm) return panel;
  // Fuera de su turno: la reacción a la vista y el resto plegado
  const reas = ops.filter((o) => o.t === 'rea');
  return `<section class="panel tc" style="--c:${f.color}"><h2 class="panel-titulo">Reacción <span class="extra">${rea ? 'usada hasta tu turno' : 'lista'}</span></h2><ul class="tc-lista">${reas.map(fila).join('')}</ul>
    <details class="pl-perfil" data-abrir="tc-todo"${ui.abiertos.has('tc-todo') ? ' open' : ''}><summary>Qué puedes hacer en tu turno</summary>${cuerpo}</details></section>`;
}

/* ---------- Banco de PNJ ---------- */
// Borradores del banco que se conservan al limpiar el formulario
const PL_PERSISTE = ['pl-ambito', 'pl-foto', 'pl-buscar', 'pl-opt-oculto', 'pl-opt-tirarpv', 'pl-opt-combate', 'pl-rapido', 'pl-rapido-cant', 'pl-vd-min', 'pl-vd-max', 'pl-dif', 'pl-enc-n', 'pl-enc-niv'];
const CAMPOS_PL = ['nombre', 'grupo', 'tipo', 'img', 'vd', 'desc', 'ca', 'caNota', 'pv', 'dadosPv', 'velocidad', 'ini', 'notas'];
const LISTAS_PL = {
  otros: { etq: 'Salvaciones, habilidades, sentidos, idiomas, resistencias…', ayuda: 'Uno por línea', ej: 'Habilidades: Sigilo +6\nSentidos: Visión en la oscuridad 18 m; Percepción pasiva 9\nIdiomas: Común, Goblin' },
  ataques: { etq: 'Ataques (con botones para tirar)', ayuda: 'Uno por línea: Nombre | bono | daño', ej: 'Cimitarra | +4 | 1d6 + 2 cortante\nArco corto | +4 | 1d6 + 2 perforante' },
  rasgos: { etq: 'Rasgos', ayuda: 'Uno por línea: Nombre: descripción', ej: 'Escapada ágil: Puede Destrabarse o Esconderse como acción adicional.' },
  acciones: { etq: 'Otras acciones y reacciones', ayuda: 'Una por línea: Nombre: descripción', ej: 'Multiataque: Hace dos ataques con la cimitarra.' },
};
// Valor de desafío: «1/4», «2», «1/2 (100 PX)» → número (null si la plantilla no tiene)
const vdNum = (t) => { const m = String((t && t.vd) ?? '').trim().match(/^(\d+)(?:\s*\/\s*(\d+))?/); return m ? (m[2] ? +m[1] / +m[2] : +m[1]) : null; };
const textoVd = (v) => ({ 0.125: '1/8', 0.25: '1/4', 0.5: '1/2' })[v] || String(v);
// PX por VD y presupuesto de PX por personaje [baja, moderada, alta] según el nivel (SRD 5.2.1, «Dificultad de los encuentros de combate»)
const VD_PX = { 0: 10, 0.125: 25, 0.25: 50, 0.5: 100, 1: 200, 2: 450, 3: 700, 4: 1100, 5: 1800, 6: 2300, 7: 2900, 8: 3900, 9: 5000, 10: 5900, 11: 7200, 12: 8400, 13: 10000, 14: 11500, 15: 13000, 16: 15000, 17: 18000, 18: 20000, 19: 22000, 20: 25000, 21: 33000, 22: 41000, 23: 50000, 24: 62000, 25: 75000, 26: 90000, 27: 105000, 28: 120000, 29: 135000, 30: 155000 };
const PRESUPUESTO_PX = [null, [50, 75, 100], [100, 150, 200], [150, 225, 400], [250, 375, 500], [500, 750, 1100], [600, 1000, 1400], [750, 1300, 1700], [1000, 1700, 2100], [1300, 2000, 2600], [1600, 2300, 3100], [1900, 2900, 4100], [2200, 3700, 4700], [2600, 4200, 5400], [2900, 4900, 6200], [3300, 5400, 7800], [3800, 6100, 9800], [4500, 7200, 11700], [5000, 8700, 14200], [5500, 10700, 17200], [6400, 13200, 22000]];
const DIFICULTADES = [['baja', 'Baja'], ['moderada', 'Moderada'], ['alta', 'Alta']];
const fmtPx = (n) => n.toLocaleString('es');
// Filtro por VD del banco: { min, max } (null = sin límite); activo si alguno está puesto
const filtroVd = () => { const b = ui.borradores; const n = (x) => (x === '' || x == null ? null : +x); return { min: n(b['pl-vd-min']), max: n(b['pl-vd-max']) }; };
const enRangoVd = (t, f) => { const v = vdNum(t); return v != null && (f.min == null || v >= f.min) && (f.max == null || v <= f.max); };
// Grupo de jugadores para el presupuesto: los personajes de la campaña (o lo que el DM escriba)
function grupoEncuentro() {
  const pjs = listaPj(); const b = ui.borradores;
  const nivelMedio = pjs.length ? Math.round(pjs.reduce((s, [, p]) => s + nivelDe(p.ficha), 0) / pjs.length) : 1;
  const n = Math.max(1, Math.min(12, Math.round(+b['pl-enc-n'] || pjs.length || 4)));
  const nivel = Math.max(1, Math.min(20, Math.round(+b['pl-enc-niv'] || nivelMedio)));
  const dif = DIFICULTADES.some(([k]) => k === b['pl-dif']) ? b['pl-dif'] : 'moderada';
  const porPj = PRESUPUESTO_PX[nivel][DIFICULTADES.findIndex(([k]) => k === dif)];
  return { n, nivel, dif, porPj, total: porPj * n, pjs: pjs.length, nivelMedio };
}
// Filtro por VD + ayuda para armar un encuentro con el presupuesto de PX del grupo
function htmlFiltroVd(lista) {
  const b = ui.borradores; const f = filtroVd();
  const vds = [...new Set(lista.map(([, t]) => vdNum(t)).filter((v) => v != null))].sort((x, y) => x - y);
  if (!vds.length) return '<p class="tenue" style="margin:0 0 10px;font-size:14px">Ninguna plantilla de este filtro tiene valor de desafío (VD). Escríbelo en su formulario para poder filtrar por VD.</p>';
  const opts = (sel) => `<option value="">cualquiera</option>${vds.map((v) => `<option value="${v}"${sel === v ? ' selected' : ''}>${textoVd(v)}</option>`).join('')}`;
  const g = grupoEncuentro();
  const vdMax = Math.max(...Object.keys(VD_PX).map(Number).filter((v) => VD_PX[v] <= g.total)); // la criatura más fuerte que cabe sola
  const posibles = vds.filter((v) => v <= vdMax && VD_PX[v] != null);
  // Ejemplos: cuántas criaturas de un mismo VD caben en el presupuesto (de la más fuerte a la más débil, hasta 12)
  const ejemplos = [...posibles].reverse().map((v) => [v, Math.min(12, Math.floor(g.total / VD_PX[v]))]).filter(([, c], i, a) => c >= 1 && (i === 0 || c !== a[i - 1][1])).slice(0, 4);
  const activo = f.min != null || f.max != null;
  return `<div class="pl-vd">
    <div class="fila" style="gap:6px;align-items:center">
      <span class="etq" style="margin:0">VD</span>
      <label class="sr" for="pl-vd-min">VD desde</label><select class="campo campo-peq" id="pl-vd-min" data-borrador data-cambio="redibujar" style="margin:0">${opts(f.min)}</select>
      <span class="tenue">a</span>
      <label class="sr" for="pl-vd-max">VD hasta</label><select class="campo campo-peq" id="pl-vd-max" data-borrador data-cambio="redibujar" style="margin:0">${opts(f.max)}</select>
      ${activo ? '<button type="button" class="btn btn-peq" data-accion="pl-vd-quitar">Quitar filtro</button>' : ''}
    </div>
    <details class="pl-encuentro" data-abrir="pl-enc"${ui.abiertos.has('pl-enc') ? ' open' : ''}><summary>Encuentro rápido: ¿qué VD le sirve al grupo?</summary>
      <div class="fila" style="gap:8px;margin-top:8px;align-items:center">
        <label class="mini-campo"><span>Personajes</span><input class="campo num campo-cant" id="pl-enc-n" type="number" min="1" max="12" inputmode="numeric" data-borrador data-cambio="redibujar" value="${g.n}"></label>
        <label class="mini-campo"><span>Nivel</span><input class="campo num campo-cant" id="pl-enc-niv" type="number" min="1" max="20" inputmode="numeric" data-borrador data-cambio="redibujar" value="${g.nivel}"></label>
        <div class="seg seg-peq" role="group" aria-label="Dificultad" style="margin:0">${DIFICULTADES.map(([k, t]) => `<button type="button" aria-pressed="${g.dif === k}" data-accion="pl-dif" data-d="${k}">${t}</button>`).join('')}</div>
      </div>
      <p style="margin:8px 0 4px;font-size:15px">Presupuesto: <b class="num">${fmtPx(g.total)} PX</b> <span class="tenue">(${fmtPx(g.porPj)} × ${g.n})</span>. Una criatura sola puede ser de hasta <b>VD ${textoVd(vdMax)}</b>; si son varias, suma sus PX sin pasarte.</p>
      ${ejemplos.length ? `<p class="tenue" style="margin:0 0 6px;font-size:14px">Con lo que hay en el banco: ${ejemplos.map(([v, c]) => `${c} de VD ${textoVd(v)} (${fmtPx(c * VD_PX[v])} PX)`).join(' · ')}.</p>` : ''}
      ${g.pjs && (!b['pl-enc-n'] && !b['pl-enc-niv']) ? `<p class="tenue" style="margin:0 0 6px;font-size:13px">Tomado de los ${g.pjs} personajes de la campaña (nivel medio ${g.nivelMedio}).</p>` : ''}
      ${posibles.length ? `<div class="fila"><button type="button" class="btn btn-peq btn-oro" data-accion="pl-vd-grupo" data-max="${posibles[posibles.length - 1]}">Mostrar las de VD ${textoVd(posibles[posibles.length - 1])} o menos</button></div>` : '<p class="tenue" style="margin:0;font-size:14px">En este filtro no hay plantillas que quepan en ese presupuesto.</p>'}
    </details>
  </div>`;
}
const gruposBanco = () => [...new Set(listaBanco().map(([, t]) => (t.grupo || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
const lineaStats = (t) => [t.ca !== '' && t.ca != null ? `CA ${t.ca}` : '', +t.pv > 0 ? `PV ${t.pv}${t.dadosPv ? ` (${t.dadosPv})` : ''}` : t.dadosPv ? `PV ${t.dadosPv}` : '', t.ini ? `Ini ${t.ini}` : '', t.vd ? `VD ${t.vd}` : ''].filter(Boolean).join(' · ');
const avatarPl = (t, clase = 'pl-avatar') => (srcDe(t.img) ? `<img class="${clase}" src="${srcDe(t.img)}" alt="">` : `<span class="${clase} avatar-ini ${esc(t.tipo || 'enemigo')}" aria-hidden="true">${esc((t.nombre || '?').slice(0, 2).replace(/^./, (c) => c.toUpperCase()))}</span>`);

function htmlPerfil(t) {
  const atr = ATRIBUTOS.filter((a) => (t.atributos || {})[a] !== '' && (t.atributos || {})[a] != null);
  const bloque = (titulo, lista) => ((lista || []).length ? `<p class="sub">${titulo}</p>${lista.map((r) => `<div class="rasgo"><b>${esc(r.nombre)}</b>${r.texto ? `<p>${esc(r.texto)}</p>` : ''}</div>`).join('')}` : '');
  return `<div class="perfil">
    ${t.desc ? `<p class="perfil-desc">${esc(t.desc)}</p>` : ''}
    <ul class="lista perfil-datos">
      <li><span>Clase de armadura</span><span class="val">${esc(dato(t.ca))}${t.caNota ? ` <span class="tenue">(${esc(t.caNota)})</span>` : ''}</span></li>
      <li><span>Puntos de golpe</span><span class="val">${esc(+t.pv > 0 ? t.pv : '—')}${t.dadosPv ? ` <span class="tenue">(${esc(t.dadosPv)})</span>` : ''}</span></li>
      ${t.velocidad ? `<li><span>Velocidad</span><span class="val">${esc(t.velocidad)}</span></li>` : ''}
      ${t.ini ? `<li><span>Iniciativa</span><span class="val">${esc(t.ini)}</span></li>` : ''}
      ${t.vd ? `<li><span>Valor de desafío</span><span class="val">${esc(t.vd)}</span></li>` : ''}
    </ul>
    ${atr.length ? `<div class="perfil-atr">${atr.map((a) => `<div><span>${a}</span><b class="num">${esc(t.atributos[a])}</b><small class="num">${mod(+t.atributos[a])}</small></div>`).join('')}</div>` : ''}
    ${(t.otros || []).length ? `<ul class="vinetas perfil-otros">${t.otros.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
    ${bloque('Rasgos', t.rasgos)}
    ${(t.ataques || []).length ? `<p class="sub">Ataques</p><ul class="lista">${t.ataques.map((a) => `<li><span>${esc(a.nombre)}</span><span class="val">${esc([a.bono, a.dano].filter(Boolean).join(' · '))}</span></li>`).join('')}</ul>` : ''}
    ${bloque('Otras acciones', t.acciones)}
    ${t.notas ? `<div class="lista-campo secreto" style="margin-top:10px"><span class="etq">Notas del DM</span><p class="pre" style="margin:4px 0 0">${esc(t.notas)}</p></div>` : ''}
  </div>`;
}

function cargarPlantilla(id, copia = false) {
  limpiar('pl-', PL_PERSISTE);
  const t = id === 'nuevo' ? { tipo: 'enemigo' } : plDe(id) || {};
  const b = ui.borradores;
  for (const k of CAMPOS_PL) b['pl-' + k] = t[k] ?? '';
  if (copia) b['pl-nombre'] = `${t.nombre} (copia)`;
  for (const a of ATRIBUTOS) b['pl-atr-' + a] = (t.atributos || {})[a] ?? '';
  b['pl-otros'] = (t.otros || []).join('\n');
  b['pl-ataques'] = listaATexto('ataques', t.ataques);
  b['pl-rasgos'] = listaATexto('rasgos', t.rasgos);
  b['pl-acciones'] = listaATexto('rasgos', t.acciones);
  if (/^data:image\//.test(t.img || '') || (t.fotoRevisar && t.img)) { b['pl-img'] = '__actual__'; ui.plImgActual = t.img; } else ui.plImgActual = '';
  ui.plFotoNueva = '';
  b['pl-donde'] = id === 'nuevo' ? (b['pl-ambito'] === 'global' ? 'global' : 'campana') : esGlobal(id) ? 'global' : 'campana';
  ui.editandoPl = copia ? 'nuevo' : id;
}

function formPlantilla() {
  const ed = ui.editandoPl && ui.editandoPl !== 'nuevo' ? plDe(ui.editandoPl) : null;
  const donde = ui.borradores['pl-donde'] || (ui.borradores['pl-ambito'] === 'global' ? 'global' : 'campana');
  const campo = (k, etq, extra = '') => `<div><label class="etq" for="pl-${k}">${etq}</label><input class="campo" id="pl-${k}" data-borrador value="${val('pl-' + k)}" ${extra}></div>`;
  return `<section class="panel editor" id="form-plantilla">
    <h2 class="panel-titulo">${ed ? `Editar «${esc(ed.nombre)}»` : 'Nueva plantilla'}</h2>
    <p class="tenue" style="margin:0 0 6px;font-size:15px">Todo es opcional menos el nombre. Con PV la mesa muestra su salud aproximada; con ataques tendrás botones para tirarlos.</p>
    <p class="sub">Quién es</p>
    <div class="form-grid">
      ${campo('nombre', 'Nombre *', 'placeholder="Ej. Bandido"')}
      <div><label class="etq" for="pl-grupo">Grupo (bosque, arco 1, no muertos…)</label><input class="campo" id="pl-grupo" data-borrador list="pl-grupos" value="${val('pl-grupo')}"><datalist id="pl-grupos">${gruposBanco().map((g) => `<option value="${esc(g)}">`).join('')}</datalist></div>
      <div><label class="etq" for="pl-tipo">Llega a la escena como</label><select class="campo" id="pl-tipo" data-borrador>${Object.entries(TIPOS_PRESENCIA).map(([k, t]) => `<option value="${k}"${(ui.borradores['pl-tipo'] || 'enemigo') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      <div><label class="etq" for="pl-img">Retrato</label><div class="fila" style="flex-wrap:nowrap;gap:8px">${ui.plFotoNueva && ui.borradores['pl-img'] === '__nueva__' ? `<img class="pl-avatar" src="${ui.plFotoNueva}" alt="">` : ''}<select class="campo" id="pl-img" data-borrador style="flex:1;min-width:0">${ui.plFotoNueva ? `<option value="__nueva__"${ui.borradores['pl-img'] === '__nueva__' ? ' selected' : ''}>La foto que acabas de subir</option>` : ''}${ui.plImgActual ? `<option value="__actual__"${ui.borradores['pl-img'] === '__actual__' ? ' selected' : ''}>El que ya tiene</option>` : ''}${opcionesImg(ui.borradores['pl-img'] || '', (i) => i.tipo === 'retrato', 'Sin retrato')}</select>
        <label class="btn btn-peq" for="pl-foto-form" style="flex:none">Subir foto</label><input type="file" id="pl-foto-form" class="sr" accept="image/*" data-cambio="pl-foto-form"></div></div>
      <div><label class="etq" for="pl-donde">Dónde se guarda</label><select class="campo" id="pl-donde" data-borrador><option value="campana"${donde !== 'global' ? ' selected' : ''}>Solo en esta campaña</option><option value="global"${donde === 'global' ? ' selected' : ''}>🌐 Genérico: en todas las campañas</option></select></div>
      ${campo('desc', 'Tamaño, tipo y alineamiento', 'placeholder="Ej. Humanoide mediano, neutral"')}
      ${campo('vd', 'Valor de desafío', 'placeholder="Ej. 1/8"')}
    </div>
    <p class="sub">Combate</p>
    <div class="form-grid">
      ${campo('ca', 'Clase de armadura', 'type="number" min="0" inputmode="numeric"')}
      ${campo('caNota', 'Nota de la CA (ej. armadura de cuero)')}
      ${campo('pv', 'PV (promedio)', 'type="number" min="1" inputmode="numeric"')}
      ${campo('dadosPv', 'Dados de golpe (ej. 2d8 + 2)')}
      ${campo('velocidad', 'Velocidad')}
      ${campo('ini', 'Modificador de iniciativa (ej. +2)')}
    </div>
    <p class="sub">Atributos</p>
    <div class="form-grid seis">${ATRIBUTOS.map((a) => `<div><label class="etq" for="pl-atr-${a}" title="${NOMBRE_ATRIBUTO[a]}">${a}</label><input class="campo num" id="pl-atr-${a}" type="number" min="1" max="30" inputmode="numeric" data-borrador value="${val('pl-atr-' + a)}"></div>`).join('')}</div>
    ${Object.entries(LISTAS_PL).map(([k, l]) => `<div class="lista-campo"><label class="etq" for="pl-${k}">${l.etq}</label><p class="ayuda">${esc(l.ayuda)}</p><textarea class="campo" id="pl-${k}" data-borrador placeholder="${esc(l.ej)}">${val('pl-' + k)}</textarea></div>`).join('')}
    <div class="lista-campo secreto"><label class="etq" for="pl-notas">Notas del DM</label><p class="ayuda">Táctica, botín, qué sabe… Nunca salen en la mesa.</p><textarea class="campo" id="pl-notas" data-borrador style="min-height:70px">${val('pl-notas')}</textarea></div>
    <div class="fila" style="margin-top:16px"><button type="button" class="btn btn-oro" data-accion="pl-guardar">${ed ? 'Guardar cambios' : 'Añadir al banco'}</button>${ui.editandoPl || ui.borradores['pl-nombre'] ? '<button type="button" class="btn" data-accion="pl-cancelar">Cancelar</button>' : ''}</div>
  </section>`;
}

// Opciones al poner copias en escena (compartidas entre el banco y la Mesa)
function opcionesEscena(pre = 'pl', conCombate = true) {
  const b = ui.borradores;
  return `<div class="pl-opciones">
    <label class="check"><input type="checkbox" id="${pre}-opt-oculto" data-borrador-check${b[pre + '-opt-oculto'] ? ' checked' : ''}> Llegan ocultos (no salen en la TV hasta que los muestres)</label>
    <label class="check"><input type="checkbox" id="${pre}-opt-tirarpv" data-borrador-check${b[pre + '-opt-tirarpv'] ? ' checked' : ''}> Tirar los PV de cada copia con sus dados de golpe</label>
    ${conCombate && C().activo ? `<label class="check"><input type="checkbox" id="${pre}-opt-combate" data-borrador-check${(b[pre + '-opt-combate'] ?? true) ? ' checked' : ''}> Sumarlos al combate en curso tirando su iniciativa</label>` : ''}
  </div>`;
}

// Bloque del panel de combate para traer PNJ del banco (al preparar o con el combate en curso)
function htmlBancoCombate() {
  if (!listaBanco().length) return `<p class="sub" style="margin-top:14px">Enemigos del banco</p><p class="tenue" style="margin:0;font-size:14px">Crea plantillas en DM → Banco PNJ para sumarlas aquí con sus PV, CA, ataques e iniciativa.</p>`;
  return `<div class="cb-banco">
    <p class="sub" style="margin-top:0">Sumar desde el banco</p>
    <div class="fila" style="flex-wrap:nowrap;gap:8px"><label class="sr" for="cbpl-sel">Plantilla del banco</label><select class="campo" id="cbpl-sel" data-borrador style="flex:1;min-width:0">${opcionesBanco(ui.borradores['cbpl-sel'] || '')}</select>
      <label class="sr" for="cbpl-cant">Cuántos</label><input class="campo num campo-cant" id="cbpl-cant" type="number" min="1" max="20" inputmode="numeric" data-borrador data-enter="cb-banco" value="${val('cbpl-cant', '1')}"></div>
    <div class="fila" style="gap:8px;margin-top:8px"><label class="etq" for="cbpl-ini" style="margin:0">Iniciativa total del grupo</label><input class="campo num campo-cant" id="cbpl-ini" type="number" inputmode="numeric" placeholder="total" data-borrador value="${val('cbpl-ini')}"><span class="tenue" style="font-size:14px">tu d20 con su modificador ya sumado</span></div>
    ${opcionesEscena('cbpl', false)}
    <div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq btn-oro" data-accion="cb-banco">Sumar al combate</button></div>
  </div>`;
}
const opcionesBanco = (sel) => {
  const grupos = new Map();
  for (const [k, t] of listaBanco()) { const g = (t.grupo || '').trim(); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push([k, t]); }
  const opt = ([k, t]) => `<option value="${esc(k)}"${sel === k ? ' selected' : ''}>${esGlobal(k) ? '🌐 ' : ''}${esc(t.nombre)}${lineaStats(t) ? ` · ${esc(lineaStats(t))}` : ''}</option>`;
  return [...grupos.entries()].sort(([a], [b]) => (!a) - (!b) || a.localeCompare(b, 'es')).map(([g, l]) => (grupos.size > 1 || g ? `<optgroup label="${esc(g || 'Sin grupo')}">${l.map(opt).join('')}</optgroup>` : l.map(opt).join(''))).join('');
};

// Filtro Todos / Esta campaña / Genéricos (bancos de PNJ y de objetos)
const filtroAmbito = (pre, lista) => { const a = ui.borradores[pre + '-ambito'] || 'todos'; return a === 'todos' ? lista : lista.filter(([k]) => esGlobal(k) === (a === 'global')); };
const segAmbito = (pre, lista) => { const a = ui.borradores[pre + '-ambito'] || 'todos'; const n = (x) => (x === 'todos' ? lista.length : lista.filter(([k]) => esGlobal(k) === (x === 'global')).length); return `<div class="seg seg-peq" role="group" aria-label="Qué mostrar" style="margin-bottom:10px">${[['todos', 'Todos'], ['campana', 'Esta campaña'], ['global', '🌐 Genéricos']].map(([k, t]) => `<button type="button" aria-pressed="${a === k}" data-accion="${pre}-ambito" data-a="${k}">${t} <span class="tenue">${n(k)}</span></button>`).join('')}</div>`; };

/* ---------- Fotos de los PNJ: subir en lote, emparejar por nombre, revisar ---------- */
// «Retrato_de-Bandido (2).png» → «bandido»
const nombreFoto = (t) => norm(String(t || '').replace(/\.[a-z0-9]{2,5}$/i, ''))
  .replace(/[_\-.]+/g, ' ').replace(/\(([^)]*)\)/g, ' $1 ')
  .replace(/^\s*(retrato|foto|imagen|portrait|image)( de| of)?\s+/, '')
  .replace(/\b(copia|copy|final|v\d+)\b/g, ' ').replace(/\s+\d+\s*$/, '').replace(/\s+/g, ' ').trim();
const nombrePl = (t) => norm(String(t || '')).replace(/\(vd [^)]*\)/, ' ').replace(/[_\-.]+/g, ' ').replace(/\s+/g, ' ').trim();
// La plantilla que mejor corresponde al nombre del archivo ('' si ninguna)
function emparejarFoto(archivo, lista) {
  const f = nombreFoto(archivo); if (!f) return '';
  const pref = (a, b) => (!!srcDe(a[1].img) - !!srcDe(b[1].img)) || (esGlobal(a[0]) - esGlobal(b[0])); // primero las que no tienen foto; a igualdad, las de la campaña
  const exactas = lista.filter(([, t]) => nombrePl(t.nombre) === f);
  if (exactas.length) return exactas.sort(pref)[0][0];
  // Contiene el nombre completo (con palabras enteras): gana el nombre más largo
  const cont = lista.filter(([, t]) => { const n = nombrePl(t.nombre); return n.length >= 4 && (` ${f} `.includes(` ${n} `) || (f.length >= 4 && ` ${n} `.includes(` ${f} `))); });
  if (!cont.length) return '';
  cont.sort((a, b) => nombrePl(b[1].nombre).length - nombrePl(a[1].nombre).length || pref(a, b));
  return cont[0][0];
}
// Pone la foto (data URL ya reducida) en la plantilla k; revisar = la conectó la app y falta que el DM la vea
function ponerFotoPl(k, src, revisar) {
  const t = plDe(k); if (!t) return;
  const u = {};
  let img = src;
  if (!esGlobal(k)) { img = 'rp' + k; u[`imagenes/${img}`] = conGrupoImg(img, { nombre: `Retrato de ${t.nombre}`, tipo: 'retrato', src, visible: false }); }
  // Lo que ya está en escena desde esta plantilla también cambia de foto
  const enEscena = Object.entries(E.presencias || {}).filter(([, p]) => p && p.plantilla === k);
  if (enEscena.length) { const id = esGlobal(k) ? imgParaCampana(src, k, t.nombre, u) : img; for (const [pk] of enEscena) u[`presencias/${pk}/img`] = id; }
  if (esGlobal(k)) syncG.escribir({ [`banco/${k}/img`]: img, [`banco/${k}/fotoRevisar`]: revisar || null });
  else { u[`banco/${k}/img`] = img; u[`banco/${k}/fotoRevisar`] = revisar || null; }
  if (Object.keys(u).length) sync.escribir(u);
}
function htmlLoteFotos() {
  const l = ui.lote; if (!l) return '';
  const lista = listaBanco();
  const cuenta = {}; for (const f of l) if (f.k) cuenta[f.k] = (cuenta[f.k] || 0) + 1;
  const con = l.filter((f) => f.k).length;
  const opciones = (sel) => `<option value="">— No conectar —</option>${lista.map(([k, t]) => `<option value="${esc(k)}"${sel === k ? ' selected' : ''}>${esGlobal(k) ? '🌐 ' : ''}${esc(t.nombre)}${srcDe(t.img) ? ' (ya tiene foto)' : ''}</option>`).join('')}`;
  return `<section class="panel lote-fotos" id="lote-fotos">
    <h2 class="panel-titulo">Fotos en lote <span class="extra">${con} de ${l.length} con PNJ</span></h2>
    <p class="tenue" style="margin:0 0 10px;font-size:15px">Revisa a qué PNJ va cada foto. Las que encontré por el nombre del archivo ya están elegidas; cambia o quita las que no correspondan. Al conectar quedan marcadas «Por revisar» hasta que les des ✓.</p>
    <ul class="lote-lista">${l.map((f, i) => { const t = plDe(f.k); return `<li class="lote-fila${f.k ? '' : ' sin'}">
      <img class="lote-foto" src="${f.src}" alt="">
      <div style="min-width:0;flex:1"><div class="lote-archivo">${esc(f.archivo)}</div>
        <label class="sr" for="lote-${i}">PNJ para esta foto</label><select class="campo campo-peq" id="lote-${i}" data-cambio="lote-pnj" data-i="${i}" style="width:100%;margin:4px 0 0">${opciones(f.k)}</select>
        <div class="lote-nota">${!f.k ? 'No encontré a qué PNJ corresponde' : f.auto ? 'Encontrado por el nombre' : 'Elegido a mano'}${t && srcDe(t.img) ? ' · reemplaza la foto que tiene' : ''}${f.k && cuenta[f.k] > 1 ? ' · ⚠ otra foto va al mismo PNJ' : ''}</div></div>
      ${t ? avatarPl(t, 'pl-avatar lote-antes') : ''}
    </li>`; }).join('')}</ul>
    <div class="fila" style="margin-top:12px"><button type="button" class="btn btn-oro" data-accion="lote-conectar"${con ? '' : ' disabled'}>Conectar ${con} ${con === 1 ? 'foto' : 'fotos'}</button><button type="button" class="btn" data-accion="lote-cancelar">Cancelar</button></div>
  </section>`;
}

function dmBanco() {
  const q = norm(ui.borradores['pl-buscar']);
  const total = listaBanco();
  const foto = ui.borradores['pl-foto'] || 'todas';
  const sinFoto = ([, t]) => !srcDe(t.img); const revisar = ([, t]) => !!t.fotoRevisar && !!srcDe(t.img);
  const enAmbito = filtroAmbito('pl', total);
  const todos = foto === 'sin' ? enAmbito.filter(sinFoto) : foto === 'revisar' ? enAmbito.filter(revisar) : enAmbito;
  const aGlobal = ui.borradores['pl-ambito'] === 'global';
  const fvd = filtroVd(); const conVd = fvd.min != null || fvd.max != null;
  const lista = (q ? todos.filter(([, t]) => norm(`${t.nombre} ${t.grupo || ''} ${t.desc || ''}`).includes(q)) : todos).filter(([, t]) => !conVd || enRangoVd(t, fvd));
  const grupos = new Map();
  for (const [k, t] of lista) { const g = (t.grupo || '').trim(); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push([k, t]); }
  if (conVd) for (const l of grupos.values()) l.sort(([, a], [, b]) => vdNum(a) - vdNum(b) || a.nombre.localeCompare(b.nombre, 'es')); // con filtro de VD, de menor a mayor
  const orden = [...grupos.keys()].sort((a, b) => (!a) - (!b) || a.localeCompare(b, 'es'));
  const item = ([k, t]) => `<li class="pl-item${t.fotoRevisar && srcDe(t.img) ? ' por-revisar' : ''}">
    <div class="pl-cab"><span class="pl-foto-caja">${avatarPl(t, foto === 'revisar' || t.fotoRevisar ? 'pl-avatar pl-avatar-grande' : 'pl-avatar')}${t.fotoRevisar && srcDe(t.img) ? '<span class="chip chip-revisar">Por revisar</span>' : ''}</span><div style="min-width:0;flex:1"><div class="pl-nombre">${esc(t.nombre)} <span class="tenue">· ${esc(TIPOS_PRESENCIA[t.tipo] || 'Enemigo')}</span>${marcaGlobal(k)}</div>${t.desc ? `<div class="pl-desc">${esc(t.desc)}</div>` : ''}${lineaStats(t) ? `<div class="pl-desc num">${esc(lineaStats(t))}${VD_PX[vdNum(t)] != null ? ` · ${fmtPx(VD_PX[vdNum(t)])} PX` : ''}</div>` : ''}</div></div>
    <div class="fila pl-acc">
      <span class="fila" style="gap:6px;flex:none"><label class="sr" for="pl-cant-${esc(k)}">Cuántos</label><input class="campo num campo-cant" id="pl-cant-${esc(k)}" type="number" min="1" max="20" inputmode="numeric" data-borrador value="${val('pl-cant-' + k, '1')}"><button type="button" class="btn btn-peq btn-oro" data-accion="pl-escena" data-id="${esc(k)}">A escena</button></span>
      ${t.fotoRevisar && srcDe(t.img) ? `<button type="button" class="btn btn-peq btn-oro" data-accion="pl-foto-ok" data-id="${esc(k)}" title="La foto está bien">✓ Foto bien</button>` : ''}
      <label class="btn btn-peq" for="pl-f-${esc(k)}">${srcDe(t.img) ? 'Cambiar foto' : 'Subir foto'}</label><input type="file" id="pl-f-${esc(k)}" class="sr" accept="image/*" data-cambio="pl-foto" data-id="${esc(k)}">
      ${t.fotoRevisar && srcDe(t.img) ? botonConfirmar('quitar-foto-' + k, 'Quitar foto', 'pl-foto-quitar', `data-id="${esc(k)}"`, 'btn btn-peq btn-peligro') : ''}
      <button type="button" class="btn btn-peq" data-accion="pl-editar" data-id="${esc(k)}">Editar</button>
      <button type="button" class="btn btn-peq" data-accion="pl-duplicar" data-id="${esc(k)}">Duplicar</button>
      <button type="button" class="btn btn-peq" data-accion="pl-mover" data-id="${esc(k)}" title="${esGlobal(k) ? 'Hace una copia solo para esta campaña; el genérico se queda' : 'La pasa a los genéricos: estará en todas las campañas y no se borra con la campaña'}">${esGlobal(k) ? 'Copiar a esta campaña' : '🌐 Hacer genérica'}</button>
      ${botonConfirmar('borrar-pl-' + k, 'Borrar', 'pl-borrar', `data-id="${esc(k)}"`, 'btn btn-peq btn-peligro')}
    </div>
    <details class="pl-perfil" data-abrir="b:${esc(k)}"${ui.abiertos.has('b:' + k) ? ' open' : ''}><summary>Ver perfil</summary>${htmlPerfil(t)}</details>
  </li>`;
  const cuerpo = !todos.length && foto !== 'todas' && enAmbito.length ? `<div class="vacio" style="margin-top:12px">${foto === 'sin' ? 'Todas las plantillas de este filtro tienen foto.' : 'No hay fotos por revisar.'}</div>`
    : !todos.length ? `<div class="vacio" style="margin-top:12px">${!total.length ? 'El banco está vacío. Crea tu primera plantilla con el formulario o importa un archivo.' : aGlobal ? 'Todavía no hay plantillas genéricas. Las genéricas están en todas tus campañas y no se borran con la campaña: créalas eligiendo «Genérico» en el formulario o con «Hacer genérica».' : 'No hay plantillas en este filtro.'}</div>`
    : !lista.length ? `<p class="tenue" style="margin:12px 0 0">${conVd ? 'Ninguna plantilla de ese VD coincide. Prueba con otro rango o quita el filtro.' : 'Ninguna plantilla coincide con la búsqueda.'}</p>`
    : orden.map((g) => {
      const clave = `p:${g || 'sin'}`; const l = grupos.get(g);
      const ul = `<ul class="pl-lista">${l.map(item).join('')}</ul>`;
      if (orden.length === 1 && !g) return ul;
      return `<details class="grupo-bib" data-plegar="${esc(clave)}"${q || (conVd && orden.length <= 3) ? ' open' : abiertoAttr(clave)}><summary><span class="grupo-nombre">${esc(g || 'Sin grupo')} <span class="tenue">(${l.length})</span></span></summary>${ul}</details>`;
    }).join('');
  return `<div class="narrador">
    <div class="columna">
      <section class="panel">
        <h2 class="panel-titulo">Banco de PNJ <span class="extra">${total.length} ${total.length === 1 ? 'plantilla' : 'plantillas'}</span></h2>
        <p class="tenue" style="margin:0 0 10px;font-size:15px">Enemigos, aliados y personajes no jugadores que puedes usar una y otra vez. «A escena» crea copias numeradas (Bandido 1, Bandido 2…), cada una con sus propios PV y estados, en DM → Mesa. Las 🌐 genéricas están en todas tus campañas y no se borran con la campaña.</p>
        ${segAmbito('pl', total)}
        ${total.length ? `<div class="seg seg-peq" role="group" aria-label="Fotos" style="margin-bottom:10px">${[['todas', 'Todas', enAmbito.length], ['sin', 'Sin foto', enAmbito.filter(sinFoto).length], ['revisar', 'Por revisar', enAmbito.filter(revisar).length]].map(([k, t, n]) => `<button type="button" aria-pressed="${foto === k}" data-accion="pl-filtro-foto" data-f="${k}">${t} <span class="tenue">${n}</span></button>`).join('')}</div>` : ''}
        <div class="fila" style="margin-bottom:10px">
          <button type="button" class="btn btn-peq btn-oro" data-accion="pl-nuevo">Nueva plantilla</button>
          ${total.length ? `<label class="btn btn-peq" for="pl-lote" title="Elige muchas fotos: se conectan solas con el PNJ del mismo nombre">Fotos en lote</label><input type="file" id="pl-lote" class="sr" accept="image/*" multiple data-cambio="pl-lote">` : ''}
          <label class="btn btn-peq" for="imp-banco">Importar${aGlobal ? ' a genéricos' : ''}</label><input type="file" id="imp-banco" class="sr" accept=".json,application/json" data-cambio="importar-banco">
          ${todos.length ? '<button type="button" class="btn btn-peq" data-accion="exportar-banco">Exportar</button>' : ''}
        </div>
        ${total.length ? htmlFiltroVd(todos) : ''}
        ${total.length ? `<label class="sr" for="pl-buscar">Buscar en el banco</label><input class="campo" style="width:100%" id="pl-buscar" type="search" placeholder="Buscar por nombre, grupo o tipo" data-borrador data-filtro value="${val('pl-buscar')}">${opcionesEscena()}` : ''}
        ${conVd && lista.length ? `<p class="tenue" style="margin:10px 0 0;font-size:14px">${lista.length} ${lista.length === 1 ? 'plantilla' : 'plantillas'} de VD ${fvd.min != null ? textoVd(fvd.min) : '0'}${fvd.max != null && fvd.max !== fvd.min ? ` a ${textoVd(fvd.max)}` : fvd.max == null ? ' o más' : ''}</p>` : ''}
        ${cuerpo}
      </section>
    </div>
    <div class="columna">${htmlLoteFotos()}${formPlantilla()}</div>
  </div>`;
}

/* ---------- DM → Objetos: banco de objetos (de la campaña y 🌐 genéricos) ---------- */
function dmObjetos() {
  const b = ui.borradores;
  const q = norm(b['ib-buscar']);
  const total = listaObjBanco();
  const todos = filtroAmbito('ib', total);
  const aGlobal = b['ib-ambito'] === 'global';
  const lista = q ? todos.filter(([, o]) => norm(`${o.nombre} ${o.grupo || ''} ${o.desc || ''} ${o.ref || ''}`).includes(q)) : todos;
  const grupos = new Map();
  for (const [k, o] of lista) { const g = (o.grupo || '').trim(); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push([k, o]); }
  const orden = [...grupos.keys()].sort((x, y) => (!x) - (!y) || x.localeCompare(y, 'es'));
  const pjs = listaPj();
  const CLASE = { arma: 'Arma', armadura: 'Armadura', escudo: 'Escudo', objeto: 'Objeto' };
  const item = ([k, o]) => `<li class="pl-item">
    <div style="min-width:0"><div class="pl-nombre">${esc(o.nombre)}${+o.cantidad > 1 ? ` <span class="tenue num">×${o.cantidad}</span>` : ''} <span class="tenue">· ${CLASE[o.clase] || 'Objeto'}</span>${marcaGlobal(k)}</div>
      ${resumenBanco(o) ? `<div class="pl-desc num">${esc(resumenBanco(o))}</div>` : ''}${o.desc ? `<div class="obj-desc">${textoMas(o.desc, 200, 'ibd:' + k)}</div>` : ''}</div>
    <div class="fila pl-acc">
      ${pjs.length ? `<span class="fila" style="gap:6px;flex:none"><label class="sr" for="ib-a-${esc(k)}">Dar a</label><select class="campo campo-peq" id="ib-a-${esc(k)}" data-borrador style="margin:0">${pjs.map(([id]) => `<option value="${esc(id)}"${b['ib-a-' + k] === id ? ' selected' : ''}>${esc(F(id).nombre)}</option>`).join('')}</select><button type="button" class="btn btn-peq btn-oro" data-accion="ib-dar" data-id="${esc(k)}">Dar</button></span>` : ''}
      <button type="button" class="btn btn-peq" data-accion="ib-editar" data-id="${esc(k)}">Editar</button>
      <button type="button" class="btn btn-peq" data-accion="ib-duplicar" data-id="${esc(k)}">Duplicar</button>
      <button type="button" class="btn btn-peq" data-accion="ib-mover" data-id="${esc(k)}" title="${esGlobal(k) ? 'Hace una copia solo para esta campaña; el genérico se queda' : 'Lo pasa a los genéricos: estará en todas las campañas y no se borra con la campaña'}">${esGlobal(k) ? 'Copiar a esta campaña' : '🌐 Hacer genérico'}</button>
      ${botonConfirmar('borrar-ib-' + k, 'Borrar', 'ib-borrar', `data-id="${esc(k)}"`, 'btn btn-peq btn-peligro')}
    </div>
  </li>`;
  const cuerpo = !todos.length ? `<div class="vacio" style="margin-top:12px">${!total.length ? 'El banco de objetos está vacío. Crea el primero con el formulario.' : aGlobal ? 'Todavía no hay objetos genéricos. Los genéricos están en todas tus campañas y no se borran con la campaña.' : 'No hay objetos en este filtro.'}</div>`
    : !lista.length ? '<p class="tenue" style="margin:12px 0 0">Ningún objeto coincide con la búsqueda.</p>'
    : orden.map((g) => {
      const clave = `o:${g || 'sin'}`; const l = grupos.get(g);
      const ul = `<ul class="pl-lista">${l.map(item).join('')}</ul>`;
      if (orden.length === 1 && !g) return ul;
      return `<details class="grupo-bib" data-plegar="${esc(clave)}"${q ? ' open' : abiertoAttr(clave)}><summary><span class="grupo-nombre">${esc(g || 'Sin grupo')} <span class="tenue">(${l.length})</span></span></summary>${ul}</details>`;
    }).join('');
  return `<div class="narrador">
    <div class="columna">
      <section class="panel">
        <h2 class="panel-titulo">Banco de objetos <span class="extra">${total.length} ${total.length === 1 ? 'objeto' : 'objetos'}</span></h2>
        <p class="tenue" style="margin:0 0 10px;font-size:15px">Armas, armaduras y objetos listos para dar a los personajes (llegan a su mochila). Los 🌐 genéricos están en todas tus campañas y no se borran con la campaña.</p>
        ${segAmbito('ib', total)}
        <div class="fila" style="margin-bottom:10px"><button type="button" class="btn btn-peq btn-oro" data-accion="ib-nuevo">Nuevo objeto</button>
          <label class="btn btn-peq" for="imp-objetos">Importar${aGlobal ? ' a genéricos' : ''}</label><input type="file" id="imp-objetos" class="sr" accept=".json,application/json" data-cambio="importar-objetos">
          ${todos.length ? '<button type="button" class="btn btn-peq" data-accion="exportar-objetos">Exportar</button>' : ''}</div>
        ${total.length ? `<label class="sr" for="ib-buscar">Buscar en el banco de objetos</label><input class="campo" style="width:100%" id="ib-buscar" type="search" placeholder="Buscar por nombre, grupo o descripción" data-borrador data-filtro value="${val('ib-buscar')}">` : ''}
        ${cuerpo}
      </section>
    </div>
    <div class="columna">${formObjBanco()}</div>
  </div>`;
}
const gruposObjBanco = () => [...new Set(listaObjBanco().map(([, o]) => (o.grupo || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
function formObjBanco() {
  const b = ui.borradores;
  const ed = ui.editandoIb && ui.editandoIb !== 'nuevo' ? objBancoDe(ui.editandoIb) : null;
  const donde = b['ib-donde'] || (b['ib-ambito'] === 'global' ? 'global' : 'campana');
  return `<section class="panel editor" id="form-objbanco">
    <h2 class="panel-titulo">${ed ? `Editar «${esc(ed.nombre)}»` : 'Nuevo objeto'}</h2>
    ${htmlCamposObjeto('ib', null)}
    <div class="form-grid dos" style="margin-top:8px">
      <div><label class="etq" for="ib-grupo">Grupo (armas élficas, botín arco 1…)</label><input class="campo" id="ib-grupo" data-borrador list="ib-grupos" value="${val('ib-grupo')}"><datalist id="ib-grupos">${gruposObjBanco().map((g) => `<option value="${esc(g)}">`).join('')}</datalist></div>
      <div><label class="etq" for="ib-donde">Dónde se guarda</label><select class="campo" id="ib-donde" data-borrador><option value="campana"${donde !== 'global' ? ' selected' : ''}>Solo en esta campaña</option><option value="global"${donde === 'global' ? ' selected' : ''}>🌐 Genérico: en todas las campañas</option></select></div>
    </div>
    <div class="fila" style="margin-top:14px"><button type="button" class="btn btn-oro" data-accion="ib-guardar">${ed ? 'Guardar cambios' : 'Añadir al banco'}</button>${ui.editandoIb ? '<button type="button" class="btn" data-accion="ib-cancelar">Cancelar</button>' : ''}</div>
  </section>`;
}
const IB_PERSISTE = ['ib-ambito', 'ib-buscar'];
function cargarObjBanco(k, copia = false) {
  limpiar('ib-', IB_PERSISTE);
  const b = ui.borradores;
  if (k !== 'nuevo') { const o = objBancoDe(k) || {}; cargarFormObjeto('ib', o); b['ib-grupo'] = o.grupo || ''; if (copia) { if (o.clase === 'objeto') b['ib-onombre'] = `${o.nombre} (copia)`; else b['ib-nombre'] = `${b['ib-nombre'] || o.ref} (copia)`; } }
  b['ib-donde'] = k === 'nuevo' ? (b['ib-ambito'] === 'global' ? 'global' : 'campana') : esGlobal(k) ? 'global' : 'campana';
  ui.editandoIb = copia ? 'nuevo' : k;
}

function dmTiradas() {
  const modos = [['normal', 'Normal'], ['ventaja', 'Ventaja'], ['desventaja', 'Desventaja']];
  return `<section class="panel">
    <h2 class="panel-titulo">Tiradas del DM</h2>
    <p class="tenue" style="margin:0 0 8px;font-size:14px">Solo se ven en este dispositivo. La ventaja o desventaja se aplica a los ataques de los PNJ.</p>
    <div class="seg seg-peq" role="group" aria-label="Modo de los ataques">${modos.map(([k, t]) => `<button type="button" aria-pressed="${ui.modoTirada === k}" data-accion="modo-tirada" data-m="${k}">${t}</button>`).join('')}</div>
    <div class="agregar"><label class="sr" for="tl-expr">Tirada libre</label><input id="tl-expr" placeholder="Tirada libre, ej. 2d6 + 3 o d20" data-borrador data-enter="tirada-libre" value="${val('tl-expr')}"><button type="button" class="btn btn-peq" data-accion="tirada-libre">Tirar</button></div>
    ${ui.tiradas.length ? `<ul class="tiradas">${ui.tiradas.map((x) => `<li class="${esc(x.clase || '')}"><div style="min-width:0;flex:1"><b>${esc(x.texto)}</b><small>${esc(x.detalle || '')}</small>${x.aplicar ? (x.aplicado ? `<small class="aplicado">Aplicado a ${esc(x.aplicado)}</small>` : listaPj().some(([id]) => tienePv(id)) ? `<div class="fila aplicar"><label class="sr" for="ap-${x.id}">Aplicar a</label><select class="campo campo-peq" id="ap-${x.id}" data-borrador style="margin:0">${listaPj().filter(([id]) => tienePv(id)).map(([id]) => `<option value="${esc(id)}"${ui.borradores['ap-' + x.id] === id ? ' selected' : ''}>${esc(F(id).nombre)}</option>`).join('')}</select><button type="button" class="btn btn-peq btn-peligro" data-accion="tir-aplicar" data-t="${x.id}" data-f="1">Aplicar</button><button type="button" class="btn btn-peq" data-accion="tir-aplicar" data-t="${x.id}" data-f="0.5">Mitad</button></div>` : '') : ''}</div><span class="tenue num">${hora(x.ts)}</span></li>`).join('')}</ul><div class="fila" style="margin-top:8px"><button type="button" class="btn btn-peq" data-accion="tiradas-limpiar">Limpiar</button></div>` : ''}
  </section>`;
}

const ETIQUETA_SUB = { mundo: 'Subtítulo (opcional)', pnj: 'Quién es (ej. Herrero de la aldea)', lugares: 'Estado (ej. Sin explorar)', objetos: 'Detalle (ej. Lo tiene la guerrera)', inscripciones: 'Dónde está', misterios: '' };

function formEntrada() {
  const cat = ui.borradores['ent-cat'] || 'pnj';
  const ed = ui.editandoEnt;
  const esMist = cat === 'misterios';
  return `<section class="panel" id="form-entrada">
    <h2 class="panel-titulo">${ed ? 'Editar entrada' : 'Nueva entrada de la Historia'}</h2>
    <div class="columna" style="gap:10px">
      <div><label class="etq" for="ent-cat">Sección</label>
        <select class="campo" style="width:100%" id="ent-cat" data-borrador data-cambio="ent-cat" ${ed ? 'disabled' : ''}>${Object.entries(CATEGORIAS).map(([k, c]) => `<option value="${k}"${k === cat ? ' selected' : ''}>${esc(c.nombre)}</option>`).join('')}</select></div>
      <div><label class="etq" for="ent-titulo">${esMist ? 'Pregunta o misterio' : cat === 'inscripciones' ? 'Texto de la inscripción' : 'Nombre o título'}</label><input class="campo" style="width:100%" id="ent-titulo" data-borrador value="${val('ent-titulo')}"></div>
      ${esMist ? `<label class="check"><input type="checkbox" id="ent-resuelto" data-borrador-check${ui.borradores['ent-resuelto'] ? ' checked' : ''}> Ya está resuelto</label>` : `
      <div><label class="etq" for="ent-sub">${ETIQUETA_SUB[cat]}</label><input class="campo" style="width:100%" id="ent-sub" data-borrador value="${val('ent-sub')}"></div>
      ${cat === 'mundo' ? `<div><label class="etq" for="ent-tipo">Etiqueta</label><select class="campo" style="width:100%" id="ent-tipo" data-borrador>${Object.entries(TIPO).map(([k, t]) => `<option value="${k}"${(ui.borradores['ent-tipo'] || 'hecho') === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>` : ''}
      <div><label class="etq" for="ent-texto">Descripción</label><textarea class="campo" id="ent-texto" data-borrador style="min-height:80px">${val('ent-texto')}</textarea></div>
      <div><label class="etq" for="ent-visto">Lo vimos (uno por línea)</label><textarea class="campo" id="ent-visto" data-borrador style="min-height:70px">${val('ent-visto')}</textarea></div>
      <div><label class="etq" for="ent-dicho">Lo dijeron, puede ser falso (uno por línea)</label><textarea class="campo" id="ent-dicho" data-borrador style="min-height:70px">${val('ent-dicho')}</textarea></div>
      <div><label class="etq" for="ent-misterio">Por descubrir</label><input class="campo" style="width:100%" id="ent-misterio" data-borrador value="${val('ent-misterio')}"></div>
      <div><label class="etq" for="ent-img">Imagen</label><select class="campo" style="width:100%" id="ent-img" data-borrador>${opcionesImg(ui.borradores['ent-img'] || '', () => true)}</select></div>`}
      <div><label class="etq" for="ent-grupo">Grupo o campaña</label><select class="campo" style="width:100%" id="ent-grupo" data-borrador data-cambio="ent-grupo-form">${opcionesGrupo(ui.borradores['ent-grupo'] || '')}<option value="__nuevo"${ui.borradores['ent-grupo'] === '__nuevo' ? ' selected' : ''}>＋ Crear un grupo nuevo…</option></select>
        ${ui.borradores['ent-grupo'] === '__nuevo' ? `<label class="sr" for="ent-grupo-nuevo">Nombre del grupo nuevo</label><input class="campo" style="width:100%;margin-top:6px" id="ent-grupo-nuevo" data-borrador placeholder="Nombre del grupo, p. ej. Arco 1: Karath Inu" value="${val('ent-grupo-nuevo')}">` : ''}</div>
      <div class="lista-campo secreto" style="margin-top:0"><label class="etq" for="ent-notas">Notas del DM</label><p class="ayuda">Nunca las ven los jugadores, aunque reveles la entrada.</p><textarea class="campo" id="ent-notas" data-borrador style="min-height:70px">${val('ent-notas')}</textarea></div>
      <label class="check"><input type="checkbox" id="ent-oculto" data-borrador-check${ui.borradores['ent-oculto'] ? ' checked' : ''}> Sin revelar (solo la ve el DM)</label>
      <div class="fila"><button type="button" class="btn btn-oro" data-accion="ent-guardar">${ed ? 'Guardar cambios' : 'Añadir a la Historia'}</button>${ed || ui.borradores['ent-titulo'] ? '<button type="button" class="btn" data-accion="ent-cancelar">Cancelar</button>' : ''}</div>
    </div>
  </section>`;
}

const opcionesGrupo = (sel) => `<option value="">Sin grupo</option>${listaGrupos().map(([k, g]) => `<option value="${esc(k)}"${sel === k ? ' selected' : ''}>${esc(g.nombre)}</option>`).join('')}`;

function filaEntrada(cat, id, x, lista, i) {
  return `<li class="${x.oculto ? 'oculta' : ''}">
    <span class="ent-nombre">${esc(x.titulo)}${x.oculto ? ' <span class="tenue">(sin revelar)</span>' : ''}${cat === 'misterios' && x.resuelto ? ' <span class="chip resuelto">Resuelto</span>' : ''}${!x.img && x.imgPendiente ? ` <span class="tenue" style="font-size:13px">· espera la imagen «${esc(x.imgPendiente)}»</span>` : ''}</span>
    <span class="fila" style="flex:none">
      <span class="flechas"><button type="button" class="btn btn-peq" data-accion="ent-mover" data-cat="${cat}" data-id="${esc(id)}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Subir ${esc(x.titulo)}">↑</button><button type="button" class="btn btn-peq" data-accion="ent-mover" data-cat="${cat}" data-id="${esc(id)}" data-d="1" ${i === lista.length - 1 ? 'disabled' : ''} aria-label="Bajar ${esc(x.titulo)}">↓</button></span>
      ${listaGrupos().length ? `<label class="sr" for="eg-${esc(id)}">Grupo de ${esc(x.titulo)}</label><select class="campo campo-peq" id="eg-${esc(id)}" data-cambio="ent-grupo" data-cat="${cat}" data-id="${esc(id)}">${opcionesGrupo(grupoDe(x))}</select>` : ''}
      <button type="button" class="btn btn-peq${x.oculto ? ' btn-oro' : ''}" data-accion="ent-revelar" data-cat="${cat}" data-id="${esc(id)}">${x.oculto ? 'Revelar' : 'Ocultar'}</button>
      ${cat === 'lugares' ? `${x.mapa && imgs()[x.mapa.img] ? `<button type="button" class="btn btn-peq" data-accion="ent-ver-mapa" data-id="${esc(id)}" title="Muestra «${esc(imgs()[x.mapa.img].nombre)}» en la mesa, acercado a este lugar">Ver en la mesa</button>` : ''}<button type="button" class="btn btn-peq" data-accion="ent-mapa" data-id="${esc(id)}" title="Dibujarlo en un mapa del generador">📍 ${x.mapa && imgs()[x.mapa.img] ? 'Mover en el mapa' : 'Poner en el mapa'}</button>` : ''}
      <button type="button" class="btn btn-peq" data-accion="ent-editar" data-cat="${cat}" data-id="${esc(id)}">Editar</button>
      ${botonConfirmar(`borrar-ent-${cat}-${id}`, 'Borrar', 'ent-borrar', `data-cat="${cat}" data-id="${esc(id)}"`, 'btn btn-peq btn-peligro')}
    </span>${x.notasDM ? `<details class="secretos ancho-li"><summary>Notas del DM</summary><p class="pre">${esc(x.notasDM)}</p></details>` : ''}</li>`;
}

function htmlGruposBiblioteca(enc) {
  const grupos = listaGrupos();
  const todos = [...grupos, ['', { nombre: grupos.length ? 'Sin grupo' : '' }]];
  return todos.map(([gid, g], gi) => {
    const cats = Object.keys(CATEGORIAS).map((cat) => [cat, porOrden(enc[cat]).filter(([, x]) => grupoDe(x) === gid)]).filter(([, l]) => l.length);
    const total = cats.reduce((n, [, l]) => n + l.length, 0);
    const cuerpo = cats.map(([cat, l]) => `<p class="sub" style="margin-top:10px">${esc(CATEGORIAS[cat].nombre)}</p><ul class="lista entradas">${l.map(([id, x], i) => filaEntrada(cat, id, x, l, i)).join('')}</ul>`).join('') || '<p class="tenue" style="margin:8px 0 0;font-size:14px">Sin entradas. Asígnale entradas con el selector «Grupo» de cada una.</p>';
    if (!grupos.length) return total ? cuerpo : '<p class="tenue" style="margin:10px 0 0">Todavía no hay entradas.</p>';
    if (!gid && !total) return '';
    const renombrando = ui.renombrarGrupo === gid && gid;
    const cabeza = renombrando
      ? `<span class="fila" style="flex:1"><label class="sr" for="grupo-nombre">Nuevo nombre</label><input class="campo" id="grupo-nombre" data-borrador data-enter="grupo-renombrar" data-id="${esc(gid)}" value="${val('grupo-nombre', g.nombre)}" style="flex:1;min-width:140px"><button type="button" class="btn btn-peq btn-oro" data-accion="grupo-renombrar" data-id="${esc(gid)}">Guardar</button><button type="button" class="btn btn-peq" data-accion="grupo-renombrar-no">Cancelar</button></span>`
      : `<span class="grupo-nombre">${esc(g.nombre)} <span class="tenue">(${total})</span></span>
        ${gid ? `<span class="fila" style="flex:none">
          <button type="button" class="btn btn-peq" data-accion="grupo-mover" data-id="${esc(gid)}" data-d="-1" ${gi === 0 ? 'disabled' : ''} aria-label="Subir el grupo">↑</button><button type="button" class="btn btn-peq" data-accion="grupo-mover" data-id="${esc(gid)}" data-d="1" ${gi === grupos.length - 1 ? 'disabled' : ''} aria-label="Bajar el grupo">↓</button>
          <button type="button" class="btn btn-peq" data-accion="grupo-renombrar-si" data-id="${esc(gid)}">Renombrar</button>
          ${botonConfirmar(`borrar-grupo-${gid}`, 'Borrar', 'grupo-borrar', `data-id="${esc(gid)}"`, 'btn btn-peq btn-peligro')}
        </span>` : ''}`;
    const clave = `b:${gid || 'sin'}`;
    return `<details class="grupo-bib" data-plegar="${clave}"${abiertoAttr(clave)}><summary>${cabeza}</summary>${cuerpo}</details>`;
  }).join('');
}

// DM → Biblioteca → Imágenes: por grupo (los mismos de la Historia) y, dentro, por tipo
function htmlImagenesBiblioteca(ilu) {
  const todas = Object.entries(imgs());
  const grupos = listaGrupos();
  const item = ([k, i]) => { const t = i.tipo; return `<div class="biblio-item${i.visible || t === 'mapa' ? '' : ' oculta'}">
    <img src="${i.src}" alt="" data-accion="ver-imagen" data-src="${esc(i.src)}" loading="lazy">
    <div class="biblio-nombre">${esc(i.nombre)}${t !== 'mapa' ? (i.visible ? ' <span class="chip resuelto">Revelada</span>' : ' <span class="tenue">(sin revelar)</span>') : ''}</div>
    ${grupos.length ? `<label class="sr" for="ig-${esc(k)}">Grupo de ${esc(i.nombre)}</label><select class="campo campo-peq biblio-grupo" id="ig-${esc(k)}" data-cambio="img-grupo" data-id="${esc(k)}">${opcionesGrupo(grupoDe(i))}</select>` : ''}
    <div class="biblio-acc">
      ${t === 'mapa' && i.generado ? `<button type="button" class="btn btn-peq" data-accion="gen-abrir" data-k="${esc(k)}">Abrir en el generador</button>` : ''}
      ${t === 'mapa' ? `<button type="button" class="btn btn-peq" data-accion="mapa" data-k="${esc(k)}">Usar en la mesa</button>`
        : ilu === k ? '<button type="button" class="btn btn-peq btn-oro" data-accion="mostrar" data-id="">Quitar de la mesa</button>'
        : `<button type="button" class="btn btn-peq" data-accion="mostrar" data-id="${esc(k)}">Mostrar en la mesa</button>`}
      ${t !== 'mapa' ? `<button type="button" class="btn btn-peq" data-accion="img-visible" data-id="${esc(k)}">${i.visible ? 'Ocultar de la Galería' : 'Revelar en la Galería'}</button>` : ''}
      ${botonConfirmar('borrar-img-' + k, 'Borrar', 'img-borrar', `data-id="${esc(k)}"`, 'btn btn-peq btn-peligro')}
    </div>
  </div>`; };
  const porTipo = (lista, siempre) => Object.keys(TIPOS_IMG).map((t) => {
    const l = lista.filter(([, i]) => i.tipo === t);
    if (!l.length && !siempre) return '';
    return `<p class="sub" style="margin-top:6px">${PLURAL_IMG[t]}</p><div class="biblio">${l.map(item).join('') || '<p class="tenue" style="margin:0">Ninguna.</p>'}</div>`;
  }).join('');
  if (!grupos.length) return `<section class="panel"><h2 class="panel-titulo">Imágenes</h2>${porTipo(todas, true)}
    ${todas.length ? '<p class="tenue" style="font-size:14px;margin:8px 0 0">Para ordenarlas por arco, crea grupos en «Entradas de la Historia»: las imágenes usan los mismos.</p>' : ''}</section>`;
  // Imágenes sin grupo que usa una entrada que sí tiene grupo: se pueden llevar a ese grupo de una vez
  const sugeridas = imgsDeEntradasEnGrupo();
  const bloques = imgsPorGrupo(todas).map(([gid, nombre, l]) => {
    const clave = `bi:${gid || 'sin'}`;
    const extra = !gid && sugeridas.length ? `<div class="fila" style="margin:8px 0 2px"><button type="button" class="btn btn-peq" data-accion="img-grupo-auto">Llevar ${sugeridas.length} al grupo de su entrada</button><span class="tenue" style="font-size:13px">las que usa una entrada de la Historia que ya está en un grupo</span></div>` : '';
    return `<details class="grupo-bib" data-plegar="${clave}"${abiertoAttr(clave)}><summary><span class="grupo-nombre">${esc(nombre)} <span class="tenue">(${l.length})</span></span></summary>${extra}${porTipo(l, false)}</details>`;
  }).join('');
  return `<section class="panel"><h2 class="panel-titulo">Imágenes <span class="extra">${todas.length}</span></h2>
    <p class="tenue" style="font-size:14px;margin:0 0 4px">Ordenadas por los grupos de la Historia (arcos, capítulos…). Cambia el grupo de cada una con su selector; los jugadores ven la Galería repartida igual.</p>
    ${bloques || '<p class="tenue" style="margin:8px 0 0">Ninguna.</p>'}</section>`;
}
// [[imagen, grupo]] de imágenes sin grupo que usa una entrada con grupo (si varias entradas, la primera)
function imgsDeEntradasEnGrupo() {
  const m = new Map();
  for (const lista of Object.values(E.enciclopedia || {})) for (const [, x] of porOrden(lista)) {
    const g = grupoDe(x); const im = x && x.img;
    if (g && im && imgs()[im] && !grupoDe(imgs()[im]) && !m.has(im)) m.set(im, g);
  }
  return [...m.entries()];
}

function dmBiblioteca() {
  const enc = E.enciclopedia || {};
  const ilu = (E.escena || {}).ilustracion;
  return `<div class="narrador">
    <div class="columna">
      <section class="panel">
        <h2 class="panel-titulo">Subir imagen</h2>
        <div class="columna" style="gap:10px">
          <div><label class="etq" for="sub-archivo">Archivo</label><input class="campo" style="width:100%" type="file" id="sub-archivo" accept="image/*"></div>
          <div><label class="etq" for="sub-nombre">Nombre</label><input class="campo" style="width:100%" id="sub-nombre" data-borrador placeholder="Ej. Taberna del puerto" value="${val('sub-nombre')}"></div>
          <div><label class="etq" for="sub-tipo">Tipo</label><select class="campo" style="width:100%" id="sub-tipo" data-borrador>${Object.entries(TIPOS_IMG).map(([k, t]) => `<option value="${k}"${(ui.borradores['sub-tipo'] || 'ilustracion') === k ? ' selected' : ''}>${t}${k === 'mapa' ? ' (para mover fichas encima)' : k === 'retrato' ? ' (personajes y enemigos, se recorta cuadrado)' : ' (escenas y objetos)'}</option>`).join('')}</select></div>
          ${listaGrupos().length ? `<div><label class="etq" for="sub-grupo">Grupo (arco, capítulo…)</label><select class="campo" style="width:100%" id="sub-grupo" data-borrador>${opcionesGrupo(ui.borradores['sub-grupo'] || '')}</select></div>` : ''}
          <label class="check"><input type="checkbox" id="sub-visible" data-borrador-check${ui.borradores['sub-visible'] ? ' checked' : ''}> Revelarla ya en la Galería de los jugadores</label>
          <div class="fila"><button type="button" class="btn btn-oro" data-accion="subir" ${ui.ocupado ? 'disabled' : ''}>${ui.ocupado ? 'Subiendo…' : 'Subir a la Biblioteca'}</button></div>
          ${sync.modo === 'demo' ? '<p class="tenue" style="font-size:14px;margin:0">En el modo de demostración el navegador guarda poco espacio: prueba con pocas imágenes.</p>' : ''}
        </div>
      </section>

      ${htmlImagenesBiblioteca(ilu)}
    </div>

    <div class="columna">
      ${htmlSesion0(true)}
      ${formEntrada()}
      <section class="panel">
        <h2 class="panel-titulo">Entradas de la Historia</h2>
        <div class="fila" style="margin-bottom:6px">
          <label class="btn btn-peq" for="imp-historia">Importar entradas</label><input type="file" id="imp-historia" class="sr" accept=".json,application/json" data-cambio="importar-historia">
          ${Object.values(enc).some((x) => Object.keys(x || {}).length) ? '<button type="button" class="btn btn-peq" data-accion="exportar-historia">Exportar entradas</button>' : ''}
        </div>
        <p class="tenue" style="font-size:14px;margin:0">Las entradas importadas llegan sin revelar. Revélalas cuando el grupo las descubra. Usa los grupos (arcos, capítulos, regiones…) para ordenarlas: los jugadores ven la Historia agrupada igual.</p>
        <div class="fila" style="margin-top:10px"><label class="sr" for="grupo-nuevo">Nombre del grupo nuevo</label><input class="campo" id="grupo-nuevo" data-borrador data-enter="grupo-crear" placeholder="Nuevo grupo, p. ej. Arco 1: Karath Inu" value="${val('grupo-nuevo')}" style="flex:1;min-width:180px"><button type="button" class="btn btn-peq" data-accion="grupo-crear">Crear grupo</button></div>
        ${htmlGruposBiblioteca(enc)}
      </section>
    </div>
  </div>`;
}

function dmAjustes() {
  const c = E.campana || {};
  return `<div class="narrador">
    <div class="columna">
      <section class="panel">
        <h2 class="panel-titulo">Campaña</h2>
        <div class="columna" style="gap:10px">
          <div><label class="etq" for="aj-nombre">Nombre de la campaña</label><input class="campo" style="width:100%" id="aj-nombre" data-borrador value="${val('aj-nombre', c.nombre)}"></div>
          <div><label class="etq" for="aj-cap">Capítulo o sesión (aparece bajo el nombre)</label><input class="campo" style="width:100%" id="aj-cap" data-borrador value="${val('aj-cap', c.capitulo)}"></div>
          <div class="fila"><button type="button" class="btn btn-oro" data-accion="aj-guardar">Guardar</button></div>
          <div><span class="etq">Enlace de esta campaña (para los jugadores y la TV)</span><code class="enlace-campana">${esc(enlaceCampana(PARTIDA_ID))}</code></div>
          <div class="fila"><button type="button" class="btn" data-accion="copiar-enlace">Copiar enlace</button><a class="btn" href="./">Cambiar de campaña</a></div>
        </div>
      </section>
      <section class="panel">
        <h2 class="panel-titulo">PIN de la campaña</h2>
        <p class="tenue" style="margin:0 0 8px;font-size:15px">${c.pinCampana ? `Para entrar a esta campaña hay que escribir <b class="num">${esc(c.pinCampana)}</b> (una vez en cada dispositivo). Si lo cambias, todos lo tendrán que escribir de nuevo.` : 'Sin PIN: cualquiera con el enlace o la lista entra a la Mesa. Con PIN, cada dispositivo lo escribe una vez para entrar.'}</p>
        <div class="columna" style="gap:10px">
          <div><label class="etq" for="aj-pc">PIN de la campaña (4 dígitos)</label><input class="campo" style="width:100%" id="aj-pc" data-borrador inputmode="numeric" maxlength="4" autocomplete="off" value="${val('aj-pc')}"></div>
          <div class="fila"><button type="button" class="btn btn-oro" data-accion="aj-pc">${c.pinCampana ? 'Cambiar PIN' : 'Poner PIN'}</button>${c.pinCampana ? botonConfirmar('aj-pc-quitar', 'Quitar el PIN', 'aj-pc-quitar') : ''}</div>
        </div>
      </section>
      <section class="panel">
        <h2 class="panel-titulo">PIN del DM</h2>
        <div class="columna" style="gap:10px">
          <div><label class="etq" for="aj-pin">PIN nuevo (4 dígitos)</label><input class="campo" style="width:100%" id="aj-pin" data-borrador inputmode="numeric" maxlength="4" autocomplete="off" value="${val('aj-pin')}"></div>
          <div><label class="etq" for="aj-pin2">Repite el PIN</label><input class="campo" style="width:100%" id="aj-pin2" data-borrador inputmode="numeric" maxlength="4" autocomplete="off" value="${val('aj-pin2')}"></div>
          <div class="fila"><button type="button" class="btn btn-oro" data-accion="aj-pin">Cambiar PIN</button><button type="button" class="btn" data-accion="bloquear" data-id="dm">Bloquear DM en este dispositivo</button></div>
        </div>
      </section>
    </div>
    <div class="columna">
      <section class="panel">
        <h2 class="panel-titulo">PINs de los personajes</h2>
        <p class="tenue" style="margin:0 0 8px;font-size:15px">Pásale a cada jugador el suyo en privado.</p>
        <ul class="lista">${listaPj().map(([id]) => `<li><span>${esc(F(id).nombre)}</span><span class="val num">${esc(F(id).pin)}</span></li>`).join('') || '<li class="tenue">Todavía no hay personajes.</li>'}</ul>
      </section>
      <section class="panel zona-peligro">
        <h2 class="panel-titulo">Empezar de cero</h2>
        <p style="margin:0 0 10px">Borra toda la campaña: personajes, banco de PNJ y de objetos de la campaña, imágenes, Historia, escena y el PIN del DM. Los bancos 🌐 genéricos se quedan. No se puede deshacer.</p>
        ${botonConfirmar('borrar-todo', 'Borrar toda la campaña', 'borrar-todo', '', 'btn btn-peligro')}
      </section>
    </div>
  </div>`;
}

/* ================= DM: GENERADOR DE MAPAS ================= */
// El mapa se explora aquí (solo en este dispositivo) y, cuando gusta, se guarda en la Biblioteca como imagen.
const genLienzo = document.createElement('canvas');
genLienzo.width = ANCHO_MAPA; genLienzo.height = ALTO_MAPA; genLienzo.className = 'gen-img';
genLienzo.setAttribute('aria-label', 'Mapa generado');
genLienzo.addEventListener('click', (ev) => {
  const g = ui.gen; if (!g || !g.mundo || (!g.poniendo && !g.moviendo)) return;
  const r = genLienzo.getBoundingClientRect(), x = Math.max(0.01, Math.min(0.99, (ev.clientX - r.left) / r.width)), y = Math.max(0.01, Math.min(0.99, (ev.clientY - r.top) / r.height));
  if (g.moviendo) { const m = g.manos.find((q) => q.id === g.moviendo); if (m) { m.x = +x.toFixed(4); m.y = +y.toFixed(4); aviso(`«${m.nombre}» movido`); } g.moviendo = null; }
  else { const p = g.poniendo, n = g.manos.length, nombre = p.nombre || nombreLugarMano(g.mundo, p.tipo, x, y, n);
    g.manos = [...g.manos, { id: nuevoId('lm'), tipo: p.tipo, nombre, x: +x.toFixed(4), y: +y.toFixed(4), ...(p.secreto ? { secreto: true } : {}), ...(p.lugar ? { lugar: p.lugar } : {}) }]; g.poniendo = null; aviso(`«${nombre}» puesto en el mapa${g.origen && imgs()[g.origen] ? ': pulsa «Actualizar en la Biblioteca» para guardarlo' : ''}`); }
  genRedibujar();
});
const GEN_DEF = { seed: 'Mesa del DM', tipo: 'azar', amb: 'fantasia', ancla: '', forma: 'interior', agua: 42, mont: 55, clima: 0, lluvia: 0, rios: 50, pueblos: 11, km: 0.045 };
const GEN_PAL1 = ['Bruma', 'Ceniza', 'Cuervo', 'Plata', 'Roble', 'Marea', 'Hierro', 'Niebla', 'Lobo', 'Espino', 'Ámbar', 'Sal', 'Escarcha', 'Brasa', 'Sauce', 'Grajo'];
const GEN_PAL2 = ['del Norte', 'Hundida', 'Rota', 'Antigua', 'Perdida', 'Dormida', 'de los Reyes', 'Salvaje', 'Eterna', 'Olvidada', 'del Alba', 'Gris'];
const GEN_PISTA = { combate: 'Mapa para pelear, con casillas de 1,5 m grandes en el TV. Es un acercamiento del paraje de 100 m con la misma semilla, centrado en su lugar principal (el puente, la plaza, la entrada…).', lugar: 'Escena para explorar, a tamaño real y con cuadrícula de 1,5 m. Aquí las fichas quedan pequeñas en el TV: para pelear, pasa a Combate.', comarca: 'Aldeas y granjas casa por casa, campos, un camino real y puentes.', region: 'Ciudades, pueblos y aldeas, caminos, bosques y montañas.', pais: 'Varios reinos con fronteras y capitales, grandes ríos y cordilleras.' };
const GEN_MAZ_PISTA = { fantasia: 'Según la ambientación: clásica, cueva o cripta, según la semilla.', nordico: 'Según la ambientación: túmulo nórdico (cámaras de piedra, runas y la cámara del jarl con su barco funerario).', apocaliptico: 'Según la ambientación: búnker (compuertas de acero, dormitorios, enfermería y sala de control).', steampunk: 'Según la ambientación: mina (galerías anchas con raíles, vagonetas, talleres y sala de máquinas).', volcanico: 'Según la ambientación: cueva volcánica con pozas de lava.' };
const GEN_AMB_PISTA = { fantasia: 'Fantasía medieval clásica.', nordico: 'Frío, taiga y fiordos; casas largas con techo de turba, drakkares, piedras rúnicas y nombres del norte.', apocaliptico: 'Tierra arrasada: colores de ceniza, árboles muertos, cráteres, casas en ruinas y aguas turbias.', steampunk: 'Era del vapor: vías de tren, puentes de hierro, fábricas con chimeneas, faroles de gas, barcos de vapor, minas y dirigibles.', volcanico: 'Mundo de lava y magma habitado por tieflings: la lava ocupa el lugar del agua (Agua = lava), ceniza y obsidiana, volcanes, fisuras, ciudades-forja, nombres infernales y el Círculo de fuego como escena.' };
const GEN_TXT = {
  agua: (v) => v + '%',
  mont: (v) => (v < 10 ? 'Sin montañas' : v < 30 ? 'Colinas' : v < 55 ? 'Algunas sierras' : v < 80 ? 'Montañoso' : 'Escarpado'),
  clima: (v) => (v < -55 ? 'Helado' : v < -15 ? 'Frío' : v < 20 ? 'Templado' : v < 60 ? 'Cálido' : 'Tórrido'),
  lluvia: (v) => (v < -50 ? 'Árido' : v < -15 ? 'Seco' : v < 20 ? 'Normal' : v < 55 ? 'Húmedo' : 'Diluvial'),
  rios: (v) => (v < 25 ? 'Pocos y estrechos' : v < 65 ? 'Normales' : 'Muchos y anchos'),
};
// Botones de escala: [clave, nombre, rango, ancho al que saltan]
const GEN_ESCALAS = [['combate', 'Combate', '30–100 m', 0.045], ['lugar', 'Paraje', '0,1–1 km', 0.144], ['comarca', 'Comarca', '1–40 km', 8], ['region', 'Región', '40–350 km', 200], ['pais', 'País', '> 350 km', 1200]];
const genSalidaKm = (km) => { const cols = Math.round(km * 1000 / 1.5), pxc = ANCHO_MAPA / cols; return `${fmtKm(km)} · ${nombreEscala(km)}${escalaDe(km) === 'lugar' ? ` · ${cols} × ${Math.round(cols * 9 / 16)} casillas de ${Number.isInteger(+pxc.toFixed(3)) ? pxc.toFixed(0) : pxc.toFixed(1).replace('.', ',')} px` : km >= 1 ? ` · ${fmtViaje(km)} a pie de lado a lado` : ''}`; };
function genSalida(k, v, m) {
  if (k === 'km') return genSalidaKm(vToKm(v));
  if (k === 'pueblos' && ui.gen && esMazmorra(ui.gen.P)) { const n = Math.round(5 + Math.max(0, Math.min(1, (v - 3) / 21)) * 19); return `hasta ${n} cuartos · ${n <= 8 ? 'pequeña' : n <= 15 ? 'mediana' : 'grande'}`; }
  // con el mapa ya hecho, el control dice lo que de verdad salió
  if (k === 'pueblos' && m && m.escena) { const n = (m.edif || []).length; return `${v} · ${n} ${n === 1 ? 'edificio' : 'edificios'} en esta escena`; }
  if (k === 'pueblos' && m && m.towns) { const n = m.towns.length; return `${v} · ${n} ${m.esc === 'pais' ? 'ciudades y pueblos' : m.esc === 'comarca' ? 'aldeas y granjas' : 'asentamientos'}`; }
  if (k === 'agua' && m && m.aguaReal != null) return `${v} · ${m.aguaReal} % del mapa es ${m.amb === 'volcanico' ? 'lava' : 'agua'}`;
  if (k === 'pueblos') { const e = escalaDe(ui.gen ? ui.gen.P.km : 1); return e === 'lugar' ? `${Math.round(Math.max(0, Math.min(1, (v - 3) / 21)) * 14)} edificios` : e === 'pais' ? `${Math.round(v * 1.8)} ciudades` : e === 'comarca' ? `${Math.max(2, Math.round(v * 0.7))} aldeas y granjas` : `${v} asentamientos`; }
  const amb = ui.gen ? ui.gen.P.amb : 'fantasia', extra = k === 'clima' && amb === 'nordico' ? ' para el norte' : k === 'lluvia' && amb === 'apocaliptico' ? ' para el yermo' : '';
  return GEN_TXT[k] ? GEN_TXT[k](v) + extra : String(v);
}
function genEstado() {
  if (!ui.gen) {
    let g0 = null, h0 = []; try { g0 = JSON.parse(ls.get('mesa-gen') || 'null'); } catch (e) { g0 = null; }
    try { h0 = JSON.parse(ls.get('mesa-gen-hist') || '[]'); } catch (e) { h0 = []; }
    ui.gen = { P: { ...GEN_DEF, ...((g0 && g0.P) || {}) }, estilo: (g0 && NOMBRES_ESTILO[g0.estilo] && g0.estilo) || 'atlas', capas: { nombres: true, caminos: true, relieve: true, marco: true, cartela: true, grid: true, hex: false, letra: 'tv', ...((g0 && g0.capas) || {}) }, renombres: (g0 && g0.renombres) || {}, manos: (g0 && g0.manos) || [], quitados: (g0 && g0.quitados) || [], pila: (g0 && g0.pila) || [], poniendo: null, moviendo: null, pendiente: null, nuevoTipo: 'castillo', nuevoSecreto: false, hist: Array.isArray(h0) ? h0 : [], mundo: null, generando: false, error: '', nombre: '', nombreEditado: false, guardado: null, ms: 0, marca: null, editando: null };
  }
  return ui.gen;
}
const genGuardarLocal = () => { const g = ui.gen; ls.set('mesa-gen', JSON.stringify({ P: g.P, estilo: g.estilo, capas: g.capas, renombres: g.renombres, manos: g.manos, quitados: g.quitados, pila: g.pila })); };
// Lo que el DM puso o quitó a mano se aplica sobre el mapa generado (antes de los nombres cambiados)
function genAplicarMano(g) {
  const m = g.mundo; if (!m) return;
  if (m.ruinas && g.quitados.length) { if (!m._ruinas) m._ruinas = m.ruinas; m.ruinas = m._ruinas.filter((r) => !g.quitados.includes(r.nombre)); }
  ponerManos(m, g.manos);
}
// Nombres cambiados a mano: se aplican después de generar (también dentro de otros nombres: «Linar» → «Puente de Linar»)
const escRe = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function aplicarRenombres(m, ren) {
  const pares = Object.entries(ren || {}).filter(([a, b]) => a && b && a !== b).sort((x, y) => y[0].length - x[0].length);
  if (!m || !pares.length) return;
  const re = pares.map(([a, b]) => [new RegExp(`(?<![\\p{L}])${escRe(a)}(?![\\p{L}])`, 'gu'), b]);
  const cambia = (t) => { if (typeof t !== 'string') return t; for (const [r, b] of re) t = t.replace(r, b); return t; };
  const obj = (o) => { if (!o) return; for (const k of ['nombre', 'txt', 'rasgos', 'viaje', 'gancho', 'tipoTxt']) { if (typeof o[k] === 'string') o[k] = cambia(o[k]); else if (Array.isArray(o[k])) o[k] = o[k].map(cambia); } };
  for (const l of [m.towns, m.especiales, m.ruinas, m.rasgos, m.riosN, m.edif, m.caminosN, m.estados && m.estados.lista]) for (const o of l || []) obj(o);
  for (const k of ['titulo', 'lugar', 'nRio', 'nLago']) if (typeof m[k] === 'string') m[k] = cambia(m[k]);
}
// Historial de mapas de este dispositivo (los últimos 15), para volver a uno anterior
function genAlHistorial(g) {
  const c = codigoMapa(g.P, g.estilo); if (g.hist[0] && g.hist[0].c === c) return;
  g.hist = [{ c, t: g.mundo ? g.mundo.titulo : '', e: g.mundo ? (g.mundo.mazmorra ? 'mazmorra' : nombreEscala(g.P.km)) : '' }, ...g.hist.filter((h) => h.c !== c)].slice(0, 15);
  ls.set('mesa-gen-hist', JSON.stringify(g.hist));
}
function genGenerar() {
  const g = genEstado(); clearTimeout(genGenerar.t); g.generando = true; render();
  setTimeout(() => {
    try { const t = performance.now(); g.mundo = generarMapa(g.P);
      if (g.pendiente) { if (g.mundo.sitioAncla) g.manos = [{ id: nuevoId('lm'), ...g.pendiente, x: +(g.mundo.sitioAncla.x / ANCHO_MAPA).toFixed(4), y: +(g.mundo.sitioAncla.y / ALTO_MAPA).toFixed(4) }]; g.pendiente = null; }
      genAplicarMano(g); aplicarRenombres(g.mundo, g.renombres); dibujarMapa(genLienzo, g.mundo, g.estilo, g.capas); g.ms = Math.round(performance.now() - t); g.error = ''; if (!g.nombreEditado) g.nombre = g.mundo.titulo; g.guardado = null; g.marca = null; g.editando = null;
      g.fuera = new Set(genLugares(g.mundo).filter((f) => f.tipo === 'Camino').map((f) => f.clave)); genAlHistorial(g); }
    catch (e) { console.error(e); g.error = e.message || String(e); }
    g.generando = false; genGuardarLocal(); render();
  }, 40);
}
// Con el teclado cada flecha cambia el control: se espera a que pare antes de generar
const genGenerarPronto = () => { clearTimeout(genGenerar.t); genGenerar.t = setTimeout(genGenerar, 320); };
function genRedibujar() {
  const g = genEstado(); if (!g.mundo) { genGenerar(); return; }
  g.generando = true; render();
  setTimeout(() => {
    try { genAplicarMano(g); dibujarMapa(genLienzo, g.mundo, g.estilo, g.capas); g.error = ''; } catch (e) { console.error(e); g.error = e.message || String(e); }
    g.generando = false; genGuardarLocal(); render();
  }, 20);
}
function dmGenerador() {
  const g = genEstado(), P = g.P, e = escalaDe(P.km), eUi = e === 'lugar' && P.km < KM_BASE_ESCENA ? 'combate' : e, m = g.mundo, maz = esMazmorra(P);
  const rango = (k, etq, min, max, paso) => `<div class="gen-fld"><label class="etq" for="gen-${k}">${etq}</label><output id="gen-o-${k}" for="gen-${k}">${esc(k === 'km' ? genSalidaKm(P.km) : genSalida(k, P[k], m))}</output><input type="range" id="gen-${k}" min="${min}" max="${max}" step="${paso}" value="${k === 'km' ? kmToV(P.km) : P[k]}" data-cambio="gen" data-gen="${k}"></div>`;
  const capa = (k, t) => `<label class="check"><input type="checkbox" id="gen-c-${k}" data-cambio="gen" data-gen="${k}"${g.capas[k] ? ' checked' : ''}> ${t}</label>`;
  const filas = m ? genLugares(m) : [];
  const guardado = g.guardado && imgs()[g.guardado];
  const desde = g.pila.length ? g.pila[g.pila.length - 1] : null;
  const marca = g.marca ? `<div class="gen-marca" style="left:${(g.marca.x / ANCHO_MAPA * 100).toFixed(2)}%;top:${(g.marca.y / ALTO_MAPA * 100).toFixed(2)}%" aria-hidden="true"></div>` : '';
  const recientes = g.hist.length > 1 ? `<div class="gen-semilla gen-recientes"><label class="etq" for="gen-hist">Mapas recientes</label><select class="campo" id="gen-hist" data-cambio="gen-hist"><option value="">— Elegir uno —</option>${g.hist.map((h, i) => `<option value="${i}">${esc(h.t || 'Mapa')}${h.e ? ' · ' + esc(h.e) : ''}</option>`).join('')}</select></div>` : '';
  return `<div class="gen">
    <section class="panel gen-principal">
      <div class="gen-barra">
        <div class="seg gen-estilos" role="group" aria-label="Estilo del mapa">${Object.entries(NOMBRES_ESTILO).map(([k, n]) => `<button type="button" data-accion="gen-estilo" data-e="${k}" aria-pressed="${g.estilo === k}">${n}</button>`).join('')}</div>
        <div class="gen-semilla"><label class="etq" for="gen-seed">Semilla</label><input class="campo" id="gen-seed" autocomplete="off" spellcheck="false" value="${esc(P.seed)}" data-enter="gen-usar"></div>
        <button type="button" class="btn" data-accion="gen-usar" ${g.generando ? 'disabled' : ''}>Usar esta semilla</button>
        <button type="button" class="btn btn-oro" data-accion="gen-nuevo" ${g.generando ? 'disabled' : ''}>Mapa nuevo al azar</button>
        ${recientes}
      </div>
      ${desde ? `<div class="gen-enlace"><span>Acercado desde <b>${esc(desde.titulo || 'el mapa anterior')}</b>: hereda nombre, lengua, río y clima de <b>${esc(desde.lugar || '')}</b>.</span><button type="button" class="btn btn-peq" data-accion="gen-volver">← Volver a ${esc(desde.escala || 'el mapa grande')}</button></div>` : ''}
      <div class="gen-marco${g.poniendo || g.moviendo ? ' poniendo' : ''}"><div id="gen-lienzo" class="gen-ranura" aria-describedby="gen-lugares-titulo"></div>${marca}${g.generando ? '<div class="gen-ocupado" role="status">Generando…</div>' : ''}${g.poniendo || g.moviendo ? `<div class="gen-aviso-clic" role="status">Haz clic en el mapa donde va ${g.moviendo ? `«${esc((g.manos.find((q) => q.id === g.moviendo) || {}).nombre || '')}»` : `${g.poniendo.nombre ? `«${esc(g.poniendo.nombre)}»` : `el ${esc((TIPOS_LUGAR_MANO[g.poniendo.tipo] || 'lugar').toLowerCase())}`}`}</div>` : ''}</div>
      <p class="tenue gen-estado" aria-live="polite">${g.error ? `No se pudo generar: ${esc(g.error)}` : m ? (m.mazmorra ? `${esc(m.titulo)} · ${m.rooms.length} cuartos · ${esc(ESTILOS_MAZMORRA[m.base] || '')} · ${esc(NOMBRES_AMBIENTE[P.amb] || NOMBRES_AMBIENTE.fantasia)} · ${g.ms} ms` : `${esc(m.titulo)} · ${esc(fmtKm(P.km))} de ancho · ${esc(NOMBRES_AMBIENTE[P.amb] || NOMBRES_AMBIENTE.fantasia)}${m.escena ? ` · escena: ${esc(TIPOS_ESCENA[m.tipo] || '')}` : ''}${m.hex && g.capas.hex ? ` · hexágono de ${esc(fmtKm(m.hex.km))}` : ''} · ${g.ms} ms`) : 'Preparando el mapa…'}</p>
      ${m && !maz ? `<div class="gen-poner">
        <div class="gen-fld"><label class="etq" for="gen-nuevo-tipo">Poner un lugar a mano</label><select class="campo" id="gen-nuevo-tipo" data-cambio="gen-nuevo-tipo">${Object.entries(TIPOS_LUGAR_MANO).map(([k, n]) => `<option value="${k}"${g.nuevoTipo === k ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        <div class="gen-fld gen-poner-nombre"><label class="etq" for="gen-nuevo-nombre">Nombre</label><input class="campo" id="gen-nuevo-nombre" placeholder="Vacío: se inventa uno" data-borrador data-enter="gen-poner" value="${esc(ui.borradores['gen-nuevo-nombre'] ?? '')}"></div>
        <label class="check"><input type="checkbox" data-cambio="gen-nuevo-secreto"${g.nuevoSecreto ? ' checked' : ''}> Secreto (solo lo ves tú)</label>
        ${g.poniendo || g.moviendo ? '<button type="button" class="btn" data-accion="gen-poner-cancelar">Cancelar</button>' : '<button type="button" class="btn btn-oro" data-accion="gen-poner">Poner en el mapa</button>'}
      </div>` : ''}
      ${m && !maz && m.escena && m.tipo === 'castillo' ? `<div class="gen-enlace"><span>Bajo <b>${esc(m.titulo)}</b> puede haber mazmorras.</span><button type="button" class="btn btn-oro btn-peq" data-accion="gen-modo" data-m="maz" data-v="dg-clasica">Generar sus mazmorras →</button></div>` : ''}
      ${m && !maz && m.escena && m.tipo === 'mazmorra' ? `<div class="gen-enlace"><span>Esta escena tiene una entrada: <b>${esc((m.especiales.find((x) => x.tipo === 'Mazmorra' || x.tipo === 'Mina') || {}).nombre || 'la mazmorra')}</b>.</span><button type="button" class="btn btn-oro btn-peq" data-accion="gen-modo" data-m="maz">Generar su mazmorra →</button></div>` : ''}${maz && g.volver && (g.volver.tipo === 'mazmorra' || g.volver.tipo === 'castillo') ? `<div class="gen-enlace"><span>${g.volver.tipo === 'castillo' ? 'Son las mazmorras del castillo que estabas viendo (misma semilla y mismo nombre).' : 'Es la mazmorra de la entrada que estabas viendo (misma semilla y mismo nombre).'}</span><button type="button" class="btn btn-peq" data-accion="gen-modo" data-m="terreno">← Volver ${g.volver.tipo === 'castillo' ? 'al castillo' : 'a la entrada'}</button></div>` : ''}
      <div class="gen-guardar">
        <div class="gen-nombre"><label class="etq" for="gen-nombre">Nombre en la Biblioteca</label><input class="campo" id="gen-nombre" value="${esc(g.nombre || (m && m.titulo) || '')}" placeholder="Nombre del mapa"></div>
        <button type="button" class="btn btn-oro" data-accion="gen-guardar" ${!m || ui.ocupado || g.generando ? 'disabled' : ''}>${ui.ocupado ? 'Guardando…' : 'Guardar en la Biblioteca'}</button>
        ${g.origen && imgs()[g.origen] ? `<button type="button" class="btn btn-oro" data-accion="gen-actualizar" ${!m || ui.ocupado || g.generando ? 'disabled' : ''} title="Reemplaza la imagen de «${esc(imgs()[g.origen].nombre)}»: la mesa, la niebla y los enlaces de la Historia siguen funcionando">Actualizar «${esc(imgs()[g.origen].nombre)}»</button>` : ''}
        ${guardado ? '<button type="button" class="btn" data-accion="gen-mesa">Usar en la mesa</button>' : ''}
      </div>
      <p class="ayuda" style="margin:6px 0 0">Se guarda como imagen (JPG de 1920 × 1080, unos 300–500 KB) y queda fija aunque el generador cambie después. ${g.capas.nombres ? 'Los nombres van aparte: en la mesa los ves tú, y la TV y los jugadores solo cuando pulses «Nombres en la TV». ' : ''}${m && m.escena ? 'La cuadrícula no va en la imagen: la mesa la dibuja encima y puedes quitarla con el botón Cuadrícula.' : m && m.hex ? 'Los hexágonos tampoco van en la imagen: en la mesa los pones o quitas con el botón Hexágonos.' : ''} Desde la Biblioteca puedes volver a abrirlo aquí para retocarlo.</p>
    </section>

    <section class="panel gen-controles">
      <h2 class="panel-titulo">Ambientación</h2>
      <div class="seg gen-ambs" role="group" aria-label="Ambientación del mapa">${Object.entries(NOMBRES_AMBIENTE).map(([k, n]) => `<button type="button" data-accion="gen-amb" data-a="${k}" aria-pressed="${(P.amb || 'fantasia') === k}">${n}</button>`).join('')}</div>
      <p class="ayuda" style="margin:4px 0 8px">${GEN_AMB_PISTA[P.amb] || GEN_AMB_PISTA.fantasia}</p>
      <h2 class="panel-titulo">Mapa</h2>
      <div class="seg gen-modos" role="group" aria-label="Tipo de mapa"><button type="button" data-accion="gen-modo" data-m="terreno" aria-pressed="${!maz}">Terreno</button><button type="button" data-accion="gen-modo" data-m="maz" aria-pressed="${maz}">Mazmorra</button></div>
      ${maz ? `<p class="ayuda" style="margin:4px 0 8px">Cuartos y pasillos en casillas de 1,5 m. Con la misma semilla, ambientación, temperatura y montañas que un paraje «Entrada de mazmorra», es su mazmorra y lleva el mismo nombre. Los números de cuarto, las trampas (T) y las puertas secretas (S) solo los ves tú.</p>
      <div class="gen-fld"><label class="etq" for="gen-tipo">Estilo de la mazmorra</label><select class="campo" id="gen-tipo" data-cambio="gen" data-gen="tipo">${Object.entries(ESTILOS_MAZMORRA).map(([k, t]) => { const v = k === 'auto' ? 'dg' : 'dg-' + k; return `<option value="${v}"${(P.tipo === v || (k === 'auto' && P.tipo === 'dg-auto')) ? ' selected' : ''}>${t}</option>`; }).join('')}</select></div>
      <p class="ayuda" style="margin:0 0 8px">${esc(GEN_MAZ_PISTA[P.amb] || GEN_MAZ_PISTA.fantasia)}</p>
      ${rango('pueblos', 'Tamaño', 3, 24, 1)}${rango('agua', P.amb === 'volcanico' ? 'Lava (pozas en las cuevas)' : 'Agua (charcas en las cuevas)', 5, 80, 1)}
      <h2 class="panel-titulo">Capas</h2>
      ${capa('nombres', 'Números, trampas y puertas secretas (solo para ti)')}${capa('marco', 'Marco, rosa y escala')}${capa('cartela', 'Título del mapa')}${capa('grid', 'Cuadrícula de 1,5 m (vista previa)')}` : `      <h2 class="panel-titulo">Escala</h2>
      ${rango('km', 'Ancho del mapa', 0, 100, 0.25)}
      <div class="gen-escalas" role="group" aria-label="Saltar a una escala">${GEN_ESCALAS.map(([k, t, r]) => `<button type="button" data-accion="gen-escala" data-k="${k}" aria-pressed="${k === eUi}">${t}<small>${r}</small></button>`).join('')}</div>
      <p class="ayuda" style="margin:4px 0 8px">${GEN_PISTA[eUi]}</p>
      ${e === 'lugar' ? `<div class="gen-fld"><label class="etq" for="gen-tipo">Tipo de escena</label><select class="campo" id="gen-tipo" data-cambio="gen" data-gen="tipo"><option value="azar">Al azar (según la semilla)</option>${Object.entries(TIPOS_ESCENA).map(([k, t]) => `<option value="${k}"${P.tipo === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>` : ''}
      <div class="fila-sep" style="margin-top:14px"><h2 class="panel-titulo" style="margin:0">Terreno</h2><button type="button" class="btn btn-peq" data-accion="gen-restablecer" title="Vuelve los controles de terreno, clima y gente a sus valores de partida (la semilla y la escala se quedan)">Restablecer</button></div>
      <div class="gen-fld"><label class="etq" for="gen-forma">Forma</label><select class="campo" id="gen-forma" data-cambio="gen" data-gen="forma">${[['isla', 'Isla'], ['costa', 'Costa'], ['interior', 'Tierra adentro'], ['archi', 'Archipiélago']].map(([k, t]) => `<option value="${k}"${P.forma === k ? ' selected' : ''}>${t}</option>`).join('')}</select></div>
      ${e === 'lugar' && P.forma === 'isla' ? '<p class="ayuda" style="margin:-6px 0 8px">En parajes y combates, «Isla» cuenta como tierra adentro: la escena no es un islote.</p>' : ''}
      ${rango('agua', P.amb === 'volcanico' ? 'Lava' : 'Agua', 5, 80, 1)}${rango('mont', 'Montañas', 0, 100, 1)}
      <h2 class="panel-titulo">Clima</h2>
      ${rango('clima', 'Temperatura', -100, 100, 5)}${rango('lluvia', 'Lluvia', -100, 100, 5)}${rango('rios', 'Ríos', 0, 100, 1)}
      <h2 class="panel-titulo">Gente</h2>
      ${rango('pueblos', e === 'lugar' ? 'Edificios' : 'Asentamientos', 3, 24, 1)}
      <h2 class="panel-titulo">Capas</h2>
      ${capa('nombres', 'Nombres')}${capa('caminos', 'Caminos y rutas')}${capa('relieve', 'Montañas y bosques dibujados')}${capa('marco', 'Marco, rosa y escala')}${capa('cartela', 'Título del mapa')}${e === 'lugar' ? capa('grid', 'Cuadrícula de 1,5 m (vista previa)') + `<label class="check"><input type="checkbox" id="gen-c-interiores" data-cambio="gen" data-gen="interiores"${(g.capas.interiores ?? P.km < KM_BASE_ESCENA) ? ' checked' : ''}> Interiores (sin tejados: muebles, puertas y ventanas)</label>` : capa('hex', 'Hexágonos de viaje (vista previa)')}
      <div class="gen-fld" style="margin-top:8px"><label class="etq" for="gen-letra">Tamaño de los nombres</label><select class="campo" id="gen-letra" data-cambio="gen" data-gen="letra"><option value="tv"${g.capas.letra !== 'normal' ? ' selected' : ''}>Grandes, para leer en la TV</option><option value="normal"${g.capas.letra === 'normal' ? ' selected' : ''}>Normales</option></select></div>`}
    </section>

    ${filas.length ? htmlGenLugares(g, filas) : ''}
  </div>`;
}

// Guarda el mapa en la Biblioteca: como mapa nuevo, o (actualizar) sobre el mismo mapa que se abrió, con el mismo id:
// así la mesa, la niebla y los enlaces de la Historia siguen apuntando a él.
async function genGuardar(actualizar) {
  const g = genEstado(); if (!g.mundo || ui.ocupado) return;
  const previo = actualizar && g.origen && imgs()[g.origen] ? imgs()[g.origen] : null; if (actualizar && !previo) { aviso('Ese mapa ya no está en la Biblioteca'); return; }
  const nombre = previo ? previo.nombre : (g.nombre || g.mundo.titulo || 'Mapa generado').trim();
  ui.ocupado = true; render();
  try {
    // Se guarda sin la cuadrícula: la mesa la dibuja encima y se puede quitar durante la partida
    const lienzo = document.createElement('canvas'); lienzo.width = ANCHO_MAPA; lienzo.height = ALTO_MAPA;
    const nombres = [];
    dibujarMapa(lienzo, g.mundo, g.estilo, { ...g.capas, grid: false, registro: nombres }); // los nombres no van en la imagen: se guardan aparte
    const src = lienzo.toDataURL('image/jpeg', 0.84), cas = casillaDe(g.mundo), id = previo ? g.origen : nuevoId('im');
    const generado = { codigo: codigoMapa(g.P, g.estilo), version: VERSION_GENERADOR, escala: g.mundo.esc, estilo: g.estilo };
    if (cas) generado.casilla = +cas.toFixed(5);
    const hx = hexMapa(g.mundo); if (hx) { generado.hex = +hx.ancho.toFixed(5); generado.hexKm = hx.km; } // hexágonos de viaje que la mesa dibuja encima
    if (Object.keys(g.renombres || {}).length) generado.renombres = { ...g.renombres };
    if (g.manos.length) generado.manos = g.manos.map((q) => ({ ...q }));
    if (g.quitados.length) generado.quitados = [...g.quitados];
    if (g.mundo.mazmorra && g.mundo.escaleras[0]) { const w = g.mundo, e = w.escaleras[0]; generado.inicio = { x: +(((w.ox + (e.x + 0.5) * w.cel) / ANCHO_MAPA) * 100).toFixed(2), y: +(((w.oy + (e.y + 0.5) * w.cel) / ALTO_MAPA) * 100).toFixed(2) }; } // las fichas empiezan junto a la escalera de entrada
    const u = previo ? { [`imagenes/${id}/src`]: src, [`imagenes/${id}/generado`]: generado, [`imagenes/${id}/nombres`]: nombres.length ? nombres : null }
      : { [`imagenes/${id}`]: { nombre, tipo: 'mapa', src, visible: false, generado, ...(nombres.length ? { nombres } : {}) } };
    // los lugares de la Historia puestos en este mapa quedan enlazados: «Ver en la mesa» abre el mapa en ese punto
    for (const q of g.manos) if (q.lugar && ((E.enciclopedia || {}).lugares || {})[q.lugar]) u[`enciclopedia/lugares/${q.lugar}/mapa`] = { img: id, x: +(q.x * 100).toFixed(2), y: +(q.y * 100).toFixed(2) };
    await sync.escribir(u);
    g.guardado = id; if (!previo) g.origen = id;
    aviso(previo ? `«${nombre}» actualizado en la Biblioteca` : `«${nombre}» quedó en la Biblioteca como mapa`); avisarEspacio();
  } catch (e) { console.error(e); aviso('No se pudo guardar el mapa'); }
  finally { ui.ocupado = false; render(); }
}

/* ---------- Lugares de la Historia → mapa generado ---------- */
// Tipo de icono según el título o el subtítulo de la entrada
function tipoManoDe(x) {
  const t = norm(`${x.titulo || ''} ${x.sub || ''}`);
  const r = [[/volcan/, 'volcan'], [/fisura|grieta/, 'fisura'], [/portal|circulo de fuego/, 'portal'], [/forja/, 'forja'], [/castillo|fortaleza|bastion|alcazar|ciudadela|fuerte/, 'castillo'], [/mago|hechicer|brujo|arcan/, 'mago'], [/torre|atalaya/, 'torre'], [/templo|catedral|iglesia|capilla|monasterio|abadia/, 'templo'],
    [/santuario|altar|circulo|menhir|druida/, 'santuario'], [/cueva|caverna|gruta|cubil/, 'cueva'], [/mina/, 'mina'], [/campamento|guarida|refugio/, 'campamento'], [/aldea|pueblo|villa|ciudad|caserio|puerto/, 'aldea'],
    [/posada|taberna|meson|salon/, 'posada'], [/ruina|derruid/, 'ruinas']];
  for (const [re, k] of r) if (re.test(t)) return k;
  return 'marca';
}
function abrirPonerEnMapa(id) {
  const x = ((E.enciclopedia || {}).lugares || {})[id]; if (!x) return;
  const gen = mapas().filter(([, m]) => m.generado && leerCodigo(m.generado.codigo) && !esMazmorra(leerCodigo(m.generado.codigo).P)), g = ui.gen;
  const abierto = g && g.mundo && !g.mundo.mazmorra;
  const c = $('#capa');
  c.innerHTML = `<div class="capa-caja poner-mapa" role="dialog" aria-label="Poner en el mapa"><div class="fila-sep"><h2 class="panel-titulo" style="margin:0">Poner «${esc(x.titulo)}» en un mapa</h2><button type="button" class="btn btn-peq" data-accion="cerrar-capa">Cerrar</button></div>
    <p class="ayuda">Elige el mapa: se abre en el Generador y haces clic donde va. Se dibuja como ${esc((TIPOS_LUGAR_MANO[tipoManoDe(x)] || 'lugar').toLowerCase())}${x.oculto ? ' y, como aún no está revelado, como <b>secreto</b> (solo lo ves tú)' : ''}. Luego pulsa <b>Actualizar en la Biblioteca</b>.</p>
    <div class="poner-mapa-lista">${abierto ? `<button type="button" class="poner-mapa-op" data-accion="ent-poner-en" data-id="${esc(id)}" data-k=""><span class="poner-mapa-img" style="background-image:url(${genLienzo.toDataURL('image/jpeg', 0.5)})"></span><b>El mapa abierto en el Generador</b><small>${esc(g.mundo.titulo)}</small></button>` : ''}${gen.map(([k, m]) => `<button type="button" class="poner-mapa-op" data-accion="ent-poner-en" data-id="${esc(id)}" data-k="${esc(k)}"><span class="poner-mapa-img" style="background-image:url(${m.src})"></span><b>${esc(m.nombre)}</b><small>${esc(m.generado.escala ? (ESCALAS[m.generado.escala] || m.generado.escala) : '')}</small></button>`).join('')}</div>
    ${!abierto && !gen.length ? '<p class="tenue">Todavía no hay mapas del generador en la Biblioteca. Genera uno en DM → Generador.</p>' : ''}</div>`;
  c.hidden = false;
}

/* ---------- Lugares del mapa generado → Historia (entradas de Lugares sin revelar) ---------- */
const GEN_GEO = { mar: 'Mar', lago: 'Lago', montes: 'Montañas', region: 'Comarca natural' };
const capitalizar = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const pobTxt = (n) => Number(n).toLocaleString('es-CO');
// Junta los lugares con nombre del mapa: asentamientos, sitios especiales, ruinas, reinos, caminos y accidentes geográficos.
// Cada fila lleva su posición (para resaltarla en el mapa) y, si se puede, a qué acercarse.
function genLugares(m) {
  const l = [], bioma = (i) => BIOMAS[(m.B || [])[i]] || '', grande = !m.escena && !m.mazmorra && ['pais', 'region', 'comarca'].includes(m.esc);
  const foco = m.plaza || m.foco || null, t0 = (m.towns || [])[0], kmPx = (m.P && m.P.km ? m.P.km : 0) / ANCHO_MAPA;
  (m.manos || []).forEach((q, k) => {
    const tipo = TIPOS_LUGAR_MANO[q.tipo] || 'Lugar', d = t0 && !m.escena && t0.px != null && kmPx ? Math.hypot(q.x - t0.px, q.y - t0.py) * kmPx * 1.3 : 0;
    const viaje = d >= 1 && t0.nombre !== q.nombre ? `a ${fmtViaje(d)} de ${t0.nombre}, campo a través` : '';
    l.push({ nombre: q.nombre, tipo, mano: q.id, secreto: !!q.secreto, rasgos: `${q.lugar ? 'de la Historia' : 'puesto a mano'}${q.secreto ? ' · secreto: solo lo ves tú' : ''}`, viaje, texto: `${tipo}.${viaje ? ` Está ${viaje}.` : ''}`, x: q.x, y: q.y, ref: grande ? { t: 'mano', k } : null });
  });
  (m.towns || []).forEach((t, k) => {
    const rs = t.rasgos || [], lengua = rs.find((x) => /^lengua /.test(x)), resto = rs.filter((x) => x !== lengua && !/^\d+ casas?$/.test(x));
    const casas = rs.find((x) => /^\d+ casas?$/.test(x));
    let texto = `${t.tipoTxt || t.tipo}${t.pob != null ? ` de unos ${pobTxt(t.pob)} habitantes` : ''}${casas ? ` (${casas})` : ''}`;
    if (resto.length) texto += `: ${resto.join(', ')}`;
    texto += '.';
    if (lengua) texto += ` Allí se habla la ${lengua}.`;
    if (t.viaje) texto += ` Está ${t.viaje}.`;
    l.push({ nombre: t.nombre, tipo: t.tipoTxt || t.tipo, pob: t.pob, rasgos: rs.join(', '), viaje: t.viaje || '', gancho: t.gancho || '', texto, x: t.px ?? (foco && foco.x), y: t.py ?? (foco && foco.y), ref: grande ? { t: 'town', k } : null });
  });
  (m.especiales || []).forEach((x, k) => l.push({ nombre: x.nombre, tipo: x.tipo, rasgos: x.rasgos || '', texto: x.rasgos ? `${capitalizar(x.rasgos)}.` : '', x: x.x, y: x.y, ref: grande ? { t: 'esp', k } : null }));
  (m.ruinas || []).forEach((r, k) => { const b = bioma(r.i); l.push({ nombre: r.nombre, tipo: r.tipo, ruina: true, rasgos: `${b ? b + ', ' : ''}lugar abandonado`, viaje: r.viaje || '', gancho: r.gancho || '', texto: `${r.tipo === 'Ruinas' ? 'Restos' : r.tipo === 'Túmulo' ? 'Túmulo' : r.tipo === 'Santuario' ? 'Santuario' : r.tipo} de un lugar abandonado${b ? `, en tierras de ${b}` : ''}.${r.viaje ? ` Está ${r.viaje}.` : ''}`, x: r.px, y: r.py, ref: grande ? { t: 'ruina', k } : null }); });
  if (m.estados) for (const e of m.estados.lista || []) {
    const rel = (e.rel || []).map((r) => `${r.tipo} con ${r.con.nombre}`);
    l.push({ nombre: e.nombre, tipo: 'Reino', rasgos: `capital: ${e.cap.nombre}${rel.length ? ' · ' + rel.join('; ') : ''}`, texto: `Su capital es ${e.cap.nombre}.${rel.length ? ` Relaciones: ${rel.join('; ')}.` : ''}`, x: e.px, y: e.py });
  }
  for (const r of m.riosN || []) if (r.nombre) l.push({ nombre: r.nombre, tipo: 'Río', rasgos: '', texto: '', x: r.px, y: r.py });
  for (const r of m.rasgos || []) if (r.txt) l.push({ nombre: r.txt, tipo: GEN_GEO[r.tipo] || 'Lugar', rasgos: r.tipo === 'region' || r.tipo === 'montes' ? bioma(r.i) : '', texto: r.tipo === 'region' && bioma(r.i) ? `Tierras de ${bioma(r.i)}.` : '', x: r.px, y: r.py });
  for (const c of m.caminosN || []) l.push({ nombre: c.nombre, tipo: 'Camino', rasgos: `${fmtKm(c.km)} · ${c.viaje} a pie`, texto: `Camino real de unos ${fmtKm(c.km)}: ${c.viaje} a pie.` });
  const vistos = new Set();
  return l.filter((x) => { const k = norm(x.nombre); if (!k || vistos.has(k)) return false; vistos.add(k); x.clave = k; return true; });
}
const lugarEnHistoria = (nombre) => Object.values((E.enciclopedia || {}).lugares || {}).some((y) => y && norm(y.titulo) === norm(nombre));
const genNombreMapa = (g) => ((g.nombre || (g.mundo && g.mundo.titulo) || 'Mapa generado').trim());
const GEN_ESC_BAJA = { pais: 'la región', region: 'la comarca', comarca: 'el paraje' };
function htmlGenLugares(g, filas) {
  const fuera = g.fuera || new Set(), nuevos = filas.filter((f) => !lugarEnHistoria(f.nombre)), marcados = nuevos.filter((f) => !fuera.has(f.clave));
  const nm = genNombreMapa(g), existente = listaGrupos().find(([, x]) => norm(x.nombre) === norm(nm));
  const grupo = g.grupoHist ?? '__mapa';
  const opcion = (v, t) => `<option value="${esc(v)}"${grupo === v ? ' selected' : ''}>${esc(t)}</option>`;
  const opciones = opcion('__mapa', existente ? `Grupo «${nm}»` : `Grupo nuevo: «${nm}»`) + listaGrupos().filter(([k]) => !existente || k !== existente[0]).map(([k, x]) => opcion(k, `Grupo «${x.nombre}»`)).join('') + opcion('', 'Sin grupo');
  const baja = g.mundo && GEN_ESC_BAJA[g.mundo.esc];
  return `<section class="panel gen-lugares">
    <div class="fila-sep"><h2 class="panel-titulo" id="gen-lugares-titulo">Lugares del mapa</h2>${nuevos.length ? `<span class="fila"><button type="button" class="btn btn-peq" data-accion="gen-marcar" data-v="1">Marcar todos</button><button type="button" class="btn btn-peq" data-accion="gen-marcar" data-v="0">Ninguno</button></span>` : ''}</div>
    ${g.quitados.length ? `<p class="ayuda" style="margin:0 0 8px">Quitaste ${g.quitados.length} ${g.quitados.length === 1 ? 'ruina' : 'ruinas'} del mapa. <button type="button" class="btn btn-peq" data-accion="gen-restaurar">Volver a ponerlas</button></p>` : ''}
    <p class="ayuda" style="margin:0 0 8px">Pulsa un nombre para verlo en el mapa y ✎ para cambiarlo (cambia también donde aparezca, como «Puente de…»). ${baja ? `<b>Acercar</b> genera ${baja} alrededor de ese lugar con su mismo nombre, lengua, río y clima. ` : ''}Los marcados pasan a la Historia como <b>Lugares sin revelar</b>; el gancho va en tus notas secretas.</p>
    <div class="gen-tabla-env" data-scroll="gen-lugares"><table class="gen-tabla"><thead><tr><th><span class="sr">Pasar a la Historia</span></th><th>Nombre</th><th>Tipo</th><th>Población</th><th>Rasgos</th><th><span class="sr">Acciones</span></th></tr></thead><tbody>${filas.map((f) => {
      const ya = lugarEnHistoria(f.nombre), editando = g.editando === f.clave, marcado = g.marca && g.marca.k === f.clave;
      const nombre = editando ? `<span class="gen-renombrar"><label class="sr" for="gen-ren">Nuevo nombre para ${esc(f.nombre)}</label><input class="campo" id="gen-ren" value="${esc(f.nombre)}" data-enter="gen-renombrar" data-k="${esc(f.clave)}" data-v="${esc(f.nombre)}"><button type="button" class="btn btn-peq btn-oro" data-accion="gen-renombrar" data-k="${esc(f.clave)}" data-v="${esc(f.nombre)}">Cambiar</button></span>`
        : `${f.x != null ? `<button type="button" class="gen-ir" data-accion="gen-ver" data-k="${esc(f.clave)}" aria-pressed="${!!marcado}" title="Ver en el mapa">${esc(f.nombre)}</button>` : `<b>${esc(f.nombre)}</b>`}${f.tipo !== 'Camino' ? ` <button type="button" class="gen-lapiz" data-accion="gen-editar" data-k="${esc(f.clave)}" title="Cambiar el nombre" aria-label="Cambiar el nombre de ${esc(f.nombre)}">✎</button>` : ''}`;
      const det = `${esc(f.rasgos)}${f.viaje ? `<span class="gen-viaje">${esc(capitalizar(f.viaje))}</span>` : ''}${f.gancho ? `<span class="gen-gancho"><b>Gancho:</b> ${esc(f.gancho)}</span>` : ''}`;
      return `<tr class="${ya ? 'gen-ya' : ''}${marcado ? ' gen-sel' : ''}"><td>${ya ? '<span class="tag" title="Ya hay una entrada de Lugares con este nombre">En la Historia</span>' : `<input type="checkbox" aria-label="Pasar ${esc(f.nombre)} a la Historia" data-cambio="gen-lugar" data-k="${esc(f.clave)}"${fuera.has(f.clave) ? '' : ' checked'}>`}</td><td>${nombre}</td><td>${esc(f.tipo)}</td><td class="num">${f.pob != null ? esc(pobTxt(f.pob)) : '—'}</td><td>${det}</td><td class="gen-acciones">${baja && f.ref ? `<button type="button" class="btn btn-peq" data-accion="gen-acercar" data-t="${f.ref.t}" data-n="${f.ref.k}" title="Generar ${baja} alrededor de ${esc(f.nombre)}">Acercar</button>` : ''}${f.mano ? `<button type="button" class="btn btn-peq" data-accion="gen-mover" data-id="${esc(f.mano)}" title="Haz clic después en el mapa">Mover</button><button type="button" class="btn btn-peq" data-accion="gen-secreto" data-id="${esc(f.mano)}" title="${f.secreto ? 'Dibujarlo en el mapa para todos' : 'Que solo lo veas tú'}">${f.secreto ? 'Mostrar' : 'Ocultar'}</button><button type="button" class="btn btn-peq" data-accion="gen-quitar-mano" data-id="${esc(f.mano)}">Quitar</button>` : f.ruina ? `<button type="button" class="btn btn-peq" data-accion="gen-quitar" data-v="${esc(f.nombre)}" title="Quitar esta ruina del mapa">Quitar</button>` : ''}</td></tr>`;
    }).join('')}</tbody></table></div>
    ${nuevos.length ? `<div class="gen-historia">
      <div class="gen-fld"><label class="etq" for="gen-grupo">Agrupar en la Historia</label><select class="campo" id="gen-grupo" data-cambio="gen-grupo">${opciones}</select></div>
      <button type="button" class="btn btn-oro" data-accion="gen-historia" ${marcados.length ? '' : 'disabled'}>${marcados.length ? `Pasar ${marcados.length} lugar${marcados.length === 1 ? '' : 'es'} a la Historia` : 'Marca algún lugar'}</button>
    </div>` : '<p class="tenue" style="margin:8px 0 0;font-size:14px">Todos los lugares de este mapa ya están en la Historia.</p>'}
  </section>`;
}
async function genPasarHistoria() {
  const g = genEstado(), m = g.mundo; if (!m) return;
  const fuera = g.fuera || new Set(), nm = genNombreMapa(g);
  const lista = genLugares(m).filter((f) => !fuera.has(f.clave) && !lugarEnHistoria(f.nombre));
  if (!lista.length) { aviso('No hay lugares nuevos marcados'); return; }
  const u = {}; let grupo = g.grupoHist ?? '__mapa';
  if (grupo === '__mapa') {
    const ex = listaGrupos().find(([, x]) => norm(x.nombre) === norm(nm));
    if (ex) grupo = ex[0];
    else { grupo = nuevoId('gr'); u[`grupos/${grupo}`] = { nombre: nm, orden: Math.max(0, ...listaGrupos().map(([, x]) => x.orden || 0)) + 1 }; }
  } else if (grupo && !(E.grupos || {})[grupo]) grupo = '';
  const t0 = Date.now();
  lista.forEach((f, i) => {
    const ent = { titulo: f.nombre, sub: f.tipo, texto: f.texto || '', visto: [], dicho: [], misterio: '', img: '', oculto: true, orden: t0 + i, notasDM: `Del mapa generado «${nm}».${f.gancho ? ` Gancho: ${f.gancho}` : ''}` };
    if (grupo) ent.grupo = grupo;
    u[`enciclopedia/lugares/${nuevoId('lu')}`] = ent;
  });
  await sync.escribir(u);
  aviso(`${lista.length} lugar${lista.length === 1 ? '' : 'es'} en la Historia, sin revelar`);
  render();
}

/* ================= RENDER ================= */
const VISTAS = { mesa: vistaMesa, combate: vistaCombate, ficha: vistaFicha, historia: vistaHistoria, glifos: vistaGlifos, reglas: () => vistaReglasSRD('jugador', ui.reglas.jugador, render), dm: vistaDM };

function render() {
  if (E) asegurarGlobal();
  if (!E || ui.arrastrando) return;
  const v = $('#vista');
  const act = document.activeElement;
  let foco = null;
  if (act && act.id && v.contains(act)) foco = { id: act.id, s: act.selectionStart, e: act.selectionEnd, scroll: act.scrollTop };
  const guardarArchivos = ['sub-archivo', 'pj-retrato-archivo'].map((id) => [id, $('#' + id) && $('#' + id).files && $('#' + id).files.length ? $('#' + id).files : null]);
  // Las cajas que se desplazan por dentro (p. ej. la lista de lugares del generador) no vuelven arriba al redibujar
  const desplazados = [...v.querySelectorAll('[data-scroll]')].map((el) => [el.dataset.scroll, el.scrollTop]);
  const cerrada = !campanaAbierta();
  const ruta = ui.tv && C().activo ? 'combate' : ui.ruta; // en modo TV, durante el combate se ve la pestaña Combate
  v.innerHTML = cerrada ? vistaPin('campana') : ui.tv ? vistaTV() : VISTAS[ruta]();
  const ranura = $('#gen-lienzo');
  if (ranura) { ranura.appendChild(genLienzo); if (ui.gen && !ui.gen.mundo && !ui.gen.generando && !ui.gen.error) setTimeout(genGenerar, 0); }
  document.body.classList.toggle('cerrada', cerrada);
  for (const [k, top] of desplazados) { const el = v.querySelector(`[data-scroll="${k}"]`); if (el) el.scrollTop = top; }
  for (const [id, files] of guardarArchivos) if (files && $('#' + id)) try { $('#' + id).files = files; } catch (e) { /* no se puede conservar */ }
  if (foco) {
    const el = document.getElementById(foco.id);
    if (el) { el.focus({ preventScroll: true }); try { el.setSelectionRange(foco.s, foco.e); } catch (e) { /* no aplica */ } el.scrollTop = foco.scroll || 0; }
  }
  document.querySelectorAll('[data-ruta]').forEach((a) => { if (a.dataset.ruta === ui.ruta) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
  const c = E.campana || {};
  $('#titulo-campana').textContent = c.nombre || 'Mesa del DM';
  $('#sub-capitulo').textContent = c.capitulo || '';
  document.title = c.nombre ? `${c.nombre} · Mesa del DM` : 'Mesa del DM';
  document.body.classList.toggle('tv', ui.tv);
  if (ui.tv) requestAnimationFrame(ajustarTV);
  document.body.classList.toggle('en-combate', !!C().activo);
  // Al empezar el combate, los jugadores pasan solos a la pestaña Combate; al terminar, vuelven a la Mesa
  const activo = !!C().activo;
  if (ui.combPrev !== undefined && activo !== ui.combPrev) {
    for (const k of Object.keys(ui.borradores)) if (k === 'ja-obj' || k.startsWith('jm-')) delete ui.borradores[k]; // el objetivo elegido no pasa de un combate a otro
    if (activo && !cerrada && !esDM() && ['mesa', 'ficha'].includes(ui.ruta) && !ui.cr && !ui.sn) { ui.combPrev = activo; location.hash = 'combate'; aviso('¡Empieza el combate!'); return; }
    if (!activo && ui.ruta === 'combate') { ui.combPrev = activo; location.hash = 'mesa'; return; }
  }
  ui.combPrev = activo;
  const s = $('#sync');
  s.classList.toggle('vivo', sync.modo === 'vivo' && sync.conectado);
  s.classList.toggle('caido', sync.modo === 'vivo' && !sync.conectado);
  $('.sync-texto', s).textContent = sync.modo === 'demo' ? 'Demostración' : sync.conectado ? 'En vivo' : 'Sin conexión';
  s.title = sync.modo === 'demo' ? (sync.error || 'Modo de demostración: sincroniza solo las pestañas de este dispositivo.') : 'Conectado a la campaña compartida.';
  montarMapa();
  pintarNieblas();
  montarPincelNiebla();
  montarVista();
  const t = turnoDe();
  const clave = t ? `${C().ronda}:${C().turno}` : null;
  // Aviso al DM cuando llega un ataque nuevo de un jugador
  const pend = accionesPend().map(([k]) => k);
  if (ui.accionesVistas && esDM() && !ui.tv) {
    const nueva = pend.find((k) => !ui.accionesVistas.has(k));
    if (nueva) { const x = C().acciones[nueva]; aviso(`${F(x.de).nombre || 'Un jugador'} ataca a ${(presencia(x.objetivo) || {}).nombre || '¿?'}: revísalo en Combate`); try { navigator.vibrate && navigator.vibrate(120); } catch (e) { /* sin vibración */ } }
  }
  ui.accionesVistas = new Set(pend);
  // Aviso al DM cuando un jugador manda un personaje para aprobar
  const sols = Object.keys(E.solicitudes || {});
  if (ui.solVistas && esDM() && !ui.tv) { const n = sols.find((k) => !ui.solVistas.has(k) && (E.solicitudes[k] || {}).ficha); if (n) aviso(`${E.solicitudes[n].ficha.nombre} espera tu aprobación en DM → Personajes`); }
  ui.solVistas = new Set(sols);
  const subs = listaPj().filter(([id]) => (subidaDe(id) || {}).estado === 'enviada').map(([id]) => id);
  if (ui.subVistas && esDM() && !ui.tv) { const n = subs.find((k) => !ui.subVistas.has(k)); if (n) aviso(`${F(n).nombre} mandó su subida a nivel ${subidaDe(n).a}: revísala en DM → Personajes`); }
  ui.subVistas = new Set(subs);
  if (clave !== ui.ultimoTurno) {
    if (ui.ultimoTurno !== 'inicio' && t && t.tipo === 'pj' && t.ref === ui.yo) { try { navigator.vibrate && navigator.vibrate([180, 80, 180]); } catch (e) { /* sin vibración */ } }
    ui.ultimoTurno = clave;
  }
}

function irA() {
  ocultarRegla();
  const h = (location.hash || '#mesa').slice(1);
  const eraTV = ui.tv; ui.tv = h === 'tv';
  if (eraTV && !ui.tv) salirPantallaCompleta();
  if (eraTV !== ui.tv) mantenerEncendida(ui.tv);
  ui.ruta = ui.tv ? 'mesa' : RUTAS.includes(h) ? h : 'mesa';
  ui.pin = ''; ui.pinError = false; ui.confirmar = null;
  render();
  window.scrollTo(0, 0);
}

/* ================= MAPA: arrastrar fichas ================= */
function montarMapa() {
  const m = $('#mapa.editable');
  if (!m) return;
  m.addEventListener('pointerdown', (ev) => {
    const f = ev.target.closest('.ficha-mapa');
    if (!f) return;
    ev.preventDefault();
    ui.arrastrando = true;
    f.classList.add('arrastrando');
    f.setPointerCapture(ev.pointerId);
    const caja = (m.querySelector('.mapa-lienzo') || m).getBoundingClientRect();
    const mover = (e2) => {
      const x = Math.max(1, Math.min(99, ((e2.clientX - caja.left) / caja.width) * 100));
      const y = Math.max(1, Math.min(99, ((e2.clientY - caja.top) / caja.height) * 100));
      f.style.left = x + '%'; f.style.top = y + '%';
      f.dataset.x = x.toFixed(1); f.dataset.y = y.toFixed(1);
    };
    const soltar = () => {
      f.removeEventListener('pointermove', mover);
      f.removeEventListener('pointerup', soltar);
      f.removeEventListener('pointercancel', soltar);
      ui.arrastrando = false;
      if (f.dataset.x) {
        const u = { [`fichas/${m.dataset.mapa}/${f.dataset.ficha}`]: { x: +f.dataset.x, y: +f.dataset.y } };
        const n = nieblaDe(m.dataset.mapa);
        if (n && n.auto && !f.classList.contains('presencia')) {
          const cas = casillaMapa(), id = `nieblas/${m.dataset.mapa}/trazos/${nuevoId('t')}`;
          if (cas) { const cel = celDe(cas), s = +(cel * 100).toFixed(4); u[id] = { m: 'r', s, c: cuadrosEnRadio(+f.dataset.x, +f.dataset.y, s, +n.aspecto || 0.5625, Math.max(1.2, (6 * cas) / cel)).join(' ') }; } // unos 9 m alrededor, por casillas
          else u[id] = { m: 'r', r: 6, p: `${f.dataset.x},${f.dataset.y}` };
        }
        sync.escribir(u);
      }
      else render();
    };
    f.addEventListener('pointermove', mover);
    f.addEventListener('pointerup', soltar);
    f.addEventListener('pointercancel', soltar);
  });
}

// Mover la vista (DM, con el mapa acercado) y medir con la regla
function montarVista() {
  const m = $('#mapa'); if (!m || ui.tv) return;
  const L = m.querySelector('.mapa-lienzo'); if (!L) return;
  const clave = m.dataset.mapa, dm = esDM();
  const punto = (e, r) => ({ x: Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)), y: Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100)) });
  m.addEventListener('pointerdown', (ev) => {
    if (ev.button > 0 || ev.target.closest('.mapa-herr') || m.classList.contains('pintando')) return;
    if (m.classList.contains('editable') && ev.target.closest('.ficha-mapa')) return;
    const r = L.getBoundingClientRect();
    if (m.classList.contains('midiendo')) {
      ev.preventDefault(); ui.arrastrando = true; try { m.setPointerCapture(ev.pointerId); } catch (e) { /* nada */ }
      const a = ajustarPunto(clave, punto(ev, r)); let b = a;
      const capa = L.querySelector('.mapa-regla-capa');
      const mover = (e) => { const q = ajustarPunto(clave, punto(e, r)); if (q.x === b.x && q.y === b.y) return; b = q; capa.innerHTML = htmlRegla(clave, a, b, !dm); };
      const soltar = () => {
        m.removeEventListener('pointermove', mover); m.removeEventListener('pointerup', soltar); m.removeEventListener('pointercancel', soltar);
        ui.arrastrando = false;
        if (a.x === b.x && a.y === b.y) { render(); return; }
        if (dm) sync.escribir({ 'escena/regla': { mapa: clave, ax: +a.x.toFixed(2), ay: +a.y.toFixed(2), bx: +b.x.toFixed(2), by: +b.y.toFixed(2) } });
        else { ui.reglaLocal = { mapa: clave, a, b }; render(); }
      };
      mover(ev);
      m.addEventListener('pointermove', mover); m.addEventListener('pointerup', soltar); m.addEventListener('pointercancel', soltar);
      return;
    }
    if (!m.classList.contains('movible')) return;
    ev.preventDefault(); ui.arrastrando = true; try { m.setPointerCapture(ev.pointerId); } catch (e) { /* nada */ }
    const v0 = vistaDe(clave), x0 = ev.clientX, y0 = ev.clientY; let v = v0;
    m.classList.add('moviendo');
    const mover = (e) => { v = limitarVista({ z: v0.z, x: v0.x - ((e.clientX - x0) / r.width) * 100, y: v0.y - ((e.clientY - y0) / r.height) * 100 }); L.setAttribute('style', estiloVista(v)); };
    const soltar = () => {
      m.removeEventListener('pointermove', mover); m.removeEventListener('pointerup', soltar); m.removeEventListener('pointercancel', soltar);
      ui.arrastrando = false; m.classList.remove('moviendo');
      if (Math.abs(v.x - v0.x) > 0.2 || Math.abs(v.y - v0.y) > 0.2) guardarVista(clave, v); else render();
    };
    m.addEventListener('pointermove', mover); m.addEventListener('pointerup', soltar); m.addEventListener('pointercancel', soltar);
  });
  if (dm) m.addEventListener('dblclick', (ev) => { // doble clic: acercar ahí
    if (ev.target.closest('.mapa-herr') || m.classList.contains('pintando') || m.classList.contains('midiendo')) return;
    const p = punto(ev, L.getBoundingClientRect()), v = vistaDe(clave); guardarVista(clave, { z: Math.min(ZOOM_MAX, v.z * 1.6), x: p.x, y: p.y });
  });
}

// Pincel de la niebla: cada trazo se guarda al soltar
function montarPincelNiebla() {
  const m = $('#mapa.pintando'); if (!m) return;
  const c = m.querySelector('canvas.mapa-niebla'); if (!c) return;
  m.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    ui.arrastrando = true;
    try { m.setPointerCapture(ev.pointerId); } catch (e) { /* nada */ }
    const caja = (m.querySelector('.mapa-lienzo') || m).getBoundingClientRect(), r = NIEBLA_TAM[ui.niebla.tam] || 5, modo = ui.niebla.modo;
    const pts = []; const ctx = c.getContext('2d');
    const asp = (() => { const im = m.querySelector('img'); return im && im.naturalWidth ? im.naturalHeight / im.naturalWidth : null; })();
    if (nieblaPorCasillas()) { // pincel por casillas: cuadros enteros de la cuadrícula
      const s = +(celDe(casillaMapa()) * 100).toFixed(4), a = asp || +(nieblaDe(m.dataset.mapa) || {}).aspecto || 0.5625, lado = NIEBLA_CUADROS[ui.niebla.tam] || 3, h = Math.floor(lado / 2);
      const nc = Math.ceil(100 / s), nf = Math.ceil((100 * a) / s), celdas = new Set(); let ult = null;
      const marcar = (ci, cj) => {
        const nuevas = [];
        for (let j = cj - h; j <= cj - h + lado - 1; j++) for (let i = ci - h; i <= ci - h + lado - 1; i++) { if (i < 0 || j < 0 || i >= nc || j >= nf) continue; const k = `${i},${j}`; if (!celdas.has(k)) { celdas.add(k); nuevas.push(k); } }
        if (nuevas.length) pintarTrazo(ctx, { m: modo, s, c: nuevas.join(' ') }, c.width, c.height);
      };
      const punto = (e) => {
        const ci = Math.floor((((e.clientX - caja.left) / caja.width) * 100) / s), cj = Math.floor((((e.clientY - caja.top) / caja.width) * 100) / s);
        if (ult && ult[0] === ci && ult[1] === cj) return;
        const pasos = ult ? Math.max(Math.abs(ci - ult[0]), Math.abs(cj - ult[1])) : 0; // sin huecos aunque el dedo vaya rápido
        for (let q = 1; q <= pasos; q++) marcar(Math.round(ult[0] + ((ci - ult[0]) * q) / pasos), Math.round(ult[1] + ((cj - ult[1]) * q) / pasos));
        if (!pasos) marcar(ci, cj);
        ult = [ci, cj];
      };
      punto(ev);
      const mover = (e) => punto(e);
      const soltar = () => {
        m.removeEventListener('pointermove', mover); m.removeEventListener('pointerup', soltar); m.removeEventListener('pointercancel', soltar);
        ui.arrastrando = false;
        if (!celdas.size) { render(); return; }
        const u = { [`nieblas/${m.dataset.mapa}/trazos/${nuevoId('t')}`]: { m: modo, s, c: [...celdas].join(' ') } };
        if (asp) u[`nieblas/${m.dataset.mapa}/aspecto`] = +asp.toFixed(4);
        sync.escribir(u);
      };
      m.addEventListener('pointermove', mover); m.addEventListener('pointerup', soltar); m.addEventListener('pointercancel', soltar);
      return;
    }
    const punto = (e) => {
      const x = Math.max(0, Math.min(100, ((e.clientX - caja.left) / caja.width) * 100)), y = Math.max(0, Math.min(100, ((e.clientY - caja.top) / caja.height) * 100));
      const ult = pts[pts.length - 1];
      if (ult && Math.hypot(x - ult[0], (y - ult[1]) * (caja.height / caja.width)) < r * 0.3) return;
      pts.push([x, y]);
      pintarTrazo(ctx, { m: modo, r, p: pts.slice(-2).map((q) => q.join(',')).join(' ') }, c.width, c.height);
    };
    punto(ev);
    const mover = (e) => punto(e);
    const soltar = () => {
      m.removeEventListener('pointermove', mover); m.removeEventListener('pointerup', soltar); m.removeEventListener('pointercancel', soltar);
      ui.arrastrando = false;
      if (!pts.length) { render(); return; }
      const u = { [`nieblas/${m.dataset.mapa}/trazos/${nuevoId('t')}`]: { m: modo, r, p: pts.map((q) => `${q[0].toFixed(1)},${q[1].toFixed(1)}`).join(' ') } };
      if (asp) u[`nieblas/${m.dataset.mapa}/aspecto`] = +asp.toFixed(4);
      sync.escribir(u);
    };
    m.addEventListener('pointermove', mover); m.addEventListener('pointerup', soltar); m.addEventListener('pointercancel', soltar);
  });
}

/* ================= IMÁGENES ================= */
// Reduce la imagen en el navegador antes de guardarla (los retratos se recortan cuadrados)
async function comprimir(file, tipo) {
  const max = tipo === 'mapa' ? 1600 : tipo === 'retrato' ? 512 : 1400;
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    await new Promise((ok, mal) => { im.onload = ok; im.onerror = mal; im.src = url; });
    let sx = 0, sy = 0, sw = im.naturalWidth, sh = im.naturalHeight;
    if (tipo === 'retrato') { const lado = Math.min(sw, sh); sx = (sw - lado) / 2; sy = Math.max(0, (sh - lado) / 4); sw = sh = lado; }
    const r = Math.min(1, max / Math.max(sw, sh));
    const c = document.createElement('canvas');
    c.width = Math.round(sw * r); c.height = Math.round(sh * r);
    c.getContext('2d').drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', tipo === 'mapa' ? 0.82 : 0.8);
  } finally { URL.revokeObjectURL(url); }
}
function avisarEspacio() { if (sync.sinEspacio) aviso('El modo de demostración se quedó sin espacio: se verá hasta que recargues.'); }

/* ================= ACCIONES ================= */
const escribirEstado = (id, ruta, valor) => sync.escribir({ [`personajes/${id}/estado/${ruta}`]: valor });
const pin4 = (p) => /^\d{4}$/.test(p);

function pinTecla(d) {
  if (ui.pin.length >= 4) return;
  ui.pin += d; ui.pinError = false;
  if (ui.pin.length === 4) {
    if (!campanaAbierta()) {
      const c = E.campana || {};
      const conDM = ui.pin === c.pinDM;
      if (ui.pin === c.pinCampana || conDM) {
        ui.desbloqueos.campana = c.pinCampana; if (conDM) ui.desbloqueos.dm = c.pinDM;
        guardarDesbloqueos(); ui.pin = ''; aviso(conDM ? 'Panel del DM abierto' : `Bienvenido a ${c.nombre || 'la campaña'}`);
      } else { ui.pin = ''; ui.pinError = true; }
      render(); return;
    }
    const id = ui.ruta === 'dm' ? 'dm' : ui.ver;
    if (pinDe(id) === ui.pin) {
      ui.desbloqueos[id] = ui.pin; guardarDesbloqueos();
      if (id !== 'dm') { ui.yo = id; ls.set('mesa-yo', id); }
      ui.pin = '';
      aviso(id === 'dm' ? 'Panel del DM abierto' : `Hola, ${F(id).nombre}`);
    } else { ui.pin = ''; ui.pinError = true; }
  }
  render();
}

function limpiar(prefijo, excepto = []) { for (const k of Object.keys(ui.borradores)) if (k.startsWith(prefijo) && !excepto.includes(k)) delete ui.borradores[k]; }

function descansoUpdates(tipo) {
  const u = {};
  for (const [id, p] of Object.entries(E.personajes || {})) {
    const f = p.ficha || {}; const b = `personajes/${id}/estado`;
    if (tipo === 'largo') {
      if (+f.pvMax > 0) u[`${b}/pv`] = +f.pvMax;
      if (p.mascota && +p.mascota.pvMax > 0) u[`personajes/${id}/mascota/pv`] = +p.mascota.pvMax;
      for (let n = 1; n <= 9; n++) if (+((f.espacios || {})['n' + n] || 0) > 0) u[`${b}/espacios/n${n}`] = +f.espacios['n' + n];
      u[`${b}/concentra`] = '';
      u[`${b}/pvTemp`] = null;
    }
    for (const r of f.recursos || []) {
      const rc = recargaDe(f, r);
      if (rc === 'corto' || (tipo === 'largo' && (rc === 'largo' || rc === 'uno'))) u[`${b}/recursos/${r.id}`] = r.max;
      else if (rc === 'uno') u[`${b}/recursos/${r.id}`] = Math.min(r.max, recDe(id, r) + 1);
    }
  }
  return u;
}

// Daño a un personaje: primero se gastan los PG temporales y lo que sobra baja los PV. Devuelve las escrituras y el reparto.
function danoAPj(id, n) {
  const temp = pvTempDe(id); const absorbe = Math.min(temp, n); const resto = n - absorbe;
  const v = Math.max(0, pvDe(id) - resto);
  const u = { [`personajes/${id}/estado/pv`]: v };
  if (absorbe) u[`personajes/${id}/estado/pvTemp`] = temp - absorbe || null;
  return { u, v, absorbe, resto };
}
// Texto del aviso: PV que quedan y qué hacer con la concentración (salvación, o se pierde si cae a 0)
function avisoDanoPj(id, n, r) {
  const f = F(id); const conc = S(id).concentra;
  const temp = r.absorbe ? ` (${r.absorbe} a los temporales)` : '';
  const cc = !conc || n <= 0 ? '' : r.v <= 0 ? ` · cae a 0 PV: pierde la concentración en ${conc} (toca «Terminar» en su ficha)` : ` · salvación de CON CD ${Math.min(30, Math.max(10, Math.floor(n / 2)))} para mantener ${conc}`;
  return `${f.nombre}: −${r.resto} PV${temp} → ${r.v}/${f.pvMax}${cc}`;
}

const ACCIONES = {
  'ins-mostrar'() {
    if (!esDM()) return; const x = borradorInscripcion();
    if (!aGlifos(x.t)) { aviso('Escribe el texto de la inscripción'); $('#ins-txt').focus(); return; }
    sync.escribir({ 'escena/inscripcion': { ...x, ts: Date.now() } }); aviso('La inscripción está en la mesa');
  },
  'ins-color'(d) { ui.borradores['ins-color'] = d.c || ''; render(); },
  'ins-quitar'() { if (!esDM()) return; sync.escribir({ 'escena/inscripcion': null }); aviso('La inscripción salió de la mesa'); },
  'alf-ver'(d) { if (ALFABETOS[d.a]) ui.glVer = d.a; render(); },
  'alf-elegir'(d) { ui.confirmar = null; if (!ALFABETOS[d.a] || !puedeVer(d.id) || alfDe(d.id)) { render(); return; } sync.escribir({ [`personajes/${d.id}/alfabeto`]: d.a }); aviso(`${F(d.id).nombre} conoce el alfabeto ${ALFABETOS[d.a].nombre}`); },
  elegir(d) { ui.ver = d.id; ui.feDe = null; ui.pin = ''; ui.pinError = false; ui.editandoPj = null; if (!['ficha', 'glifos'].includes(ui.ruta)) location.hash = 'ficha'; else render(); },
  'pin-tecla'(d) { pinTecla(d.d); },
  'pin-borrar'() { ui.pin = ui.pin.slice(0, -1); ui.pinError = false; render(); },
  'pin-volver'() { if (ui.ruta === 'dm') location.hash = 'mesa'; else { ui.ver = null; render(); } },
  cambiar() { ui.ver = null; ui.feDe = null; ui.editandoPj = null; render(); },
  bloquear(d) {
    delete ui.desbloqueos[d.id]; guardarDesbloqueos();
    if (ui.yo === d.id) { ui.yo = null; ls.set('mesa-yo', ''); }
    if (d.id !== 'dm') ui.ver = null;
    aviso('Bloqueado en este dispositivo'); render();
  },
  'ver-imagen'(d) { const c = $('#capa'); c.innerHTML = `<button type="button" class="btn cerrar" data-accion="cerrar-capa">Cerrar</button><img src="${esc(d.src)}" alt="">`; c.hidden = false; },
  'tv-completa'() { if (pantallaCompleta()) salirPantallaCompleta(); else entrarPantallaCompleta(); },
  'cerrar-capa'() { const c = $('#capa'); c.hidden = true; c.innerHTML = ''; },
  'ent-mapa'(d) { abrirPonerEnMapa(d.id); },
  'ent-poner-en'(d) {
    const x = ((E.enciclopedia || {}).lugares || {})[d.id]; if (!x) return; ACCIONES['cerrar-capa']();
    if (d.k) ACCIONES['gen-abrir']({ k: d.k }); else { ui.dmTab = 'generador'; }
    const g = genEstado(), previo = g.manos.find((q) => q.lugar === d.id);
    if (previo) { g.moviendo = previo.id; g.poniendo = null; aviso(`«${x.titulo}» ya está en este mapa: haz clic para moverlo`); }
    else { g.poniendo = { tipo: tipoManoDe(x), nombre: x.titulo, secreto: !!x.oculto, lugar: d.id }; g.moviendo = null; }
    render(); window.scrollTo(0, 0);
  },
  'ent-ver-mapa'(d) {
    const x = ((E.enciclopedia || {}).lugares || {})[d.id], mp = x && x.mapa; if (!mp || !imgs()[mp.img]) { aviso('Ese mapa ya no está en la Biblioteca'); return; }
    ACCIONES.mapa({ k: mp.img }); guardarVista(mp.img, { z: 3, x: +mp.x, y: +mp.y }); ui.dmTab = 'mesa'; render(); setTimeout(() => { const el = $('#mapa'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 60);
  },

  /* ficha */
  pv(d) { const f = F(d.id); if (!tienePv(d.id)) return; escribirEstado(d.id, 'pv', Math.max(0, Math.min(+f.pvMax, pvDe(d.id) + +d.d))); },
  'pv-cant'(d) {
    const n = parseInt($('#pv-cant').value, 10);
    if (!n || n < 0) { aviso('Escribe una cantidad primero'); $('#pv-cant').focus(); return; }
    const f = F(d.id); const actual = pvDe(d.id);
    delete ui.borradores['pv-cant'];
    if (d.tipo === 'dano') { const r = danoAPj(d.id, n); sync.escribir(r.u); aviso(avisoDanoPj(d.id, n, r)); return; }
    const v = Math.min(+f.pvMax, actual + n);
    escribirEstado(d.id, 'pv', v);
    aviso(`+${v - actual} PV`);
  },
  'pvtemp-poner'(d) {
    const n = parseInt(($('#pvtemp-cant') || {}).value, 10);
    if (!n || n < 0) { aviso('Escribe cuántos PG temporales'); ($('#pvtemp-cant') || { focus() {} }).focus(); return; }
    const antes = pvTempDe(d.id); delete ui.borradores['pvtemp-cant'];
    escribirEstado(d.id, 'pvTemp', n);
    aviso(antes ? `PG temporales: ${antes} → ${n} (no se suman)` : `+${n} PG temporales`);
  },
  'pvtemp-quitar'(d) { delete ui.borradores['pvtemp-cant']; escribirEstado(d.id, 'pvTemp', null); aviso('Sin PG temporales'); },
  esp(d) { const i = +d.i; const actual = espDe(d.id, d.n); escribirEstado(d.id, `espacios/n${d.n}`, i < actual ? i : i + 1); },
  rec(d) { const r = (F(d.id).recursos || []).find((x) => x.id === d.k); if (!r) return; const i = +d.i; const actual = recDe(d.id, r); escribirEstado(d.id, `recursos/${d.k}`, i < actual ? i : i + 1); },
  tc(d) {
    const id = d.id; if (!puedeVer(id) || !pidDePj(id)) return;
    const c = C(); const ops = opsTurno(id); const suyo = esTurnoDe('pj', id); const base = `combate/turnos/${id}`;
    const o = d.k === 'mov' ? { k: 'mov', t: 'mov' } : d.k.startsWith('x:') ? { k: d.k, t: 'acc' } : ops.find((x) => x.k === d.k); if (!o) return;
    const recs = F(id).recursos || []; const upd = {}; const vals = {};
    const quedan = (x) => { const r = recs.find((y) => y.id === x.rec); return r ? (vals[r.id] ?? recDe(id, r)) : 1; };
    const mover = (x, n) => { if (!x || !x.gasta) return; const r = recs.find((y) => y.id === x.rec); if (!r) return; vals[r.id] = Math.max(0, Math.min(r.max, quedan(x) + n)); upd[`personajes/${id}/estado/recursos/${r.id}`] = vals[r.id]; };
    if (o.t === 'rea') {
      const ya = reaDe(id);
      if (ya === o.k) { upd[`${base}/rea`] = null; mover(o, 1); }
      else {
        if (o.gasta && quedan(o) <= 0) { aviso(`No quedan usos de ${o.n}`); return; }
        if (ya) mover(ops.find((x) => x.k === ya), 1);
        mover(o, -1); upd[`${base}/rea`] = { k: o.k, hasta: hastaReaccion(c.ronda || 1, posDePid(c.turno), posDePid(pidDePj(id))) };
      }
      sync.escribir(upd); return;
    }
    if (!suyo) return;
    const u = { ...usosTurno(id) };
    if (u[o.k]) {
      delete u[o.k]; mover(o, 1);
      const acc = usadasDe(u, ops, 'acc'); while (acc.length > cupoAcc(u)) { const k = acc.pop(); delete u[k]; mover(ops.find((x) => x.k === k), 1); }
    } else {
      if (o.gasta && quedan(o) <= 0) { aviso(`No quedan usos de ${o.n}`); return; }
      if (o.t === 'acc' || o.t === 'adi') { const usadas = usadasDe(u, ops, o.t); const cupo = o.t === 'acc' ? cupoAcc(u) : 1; while (usadas.length >= cupo) { const k = usadas.pop(); delete u[k]; mover(ops.find((x) => x.k === k), 1); } }
      u[o.k] = 1; mover(o, -1);
    }
    upd[`${base}/t`] = marcaTurno(c.ronda, c.turno); upd[`${base}/u`] = Object.keys(u).length ? u : null; upd[`${base}/fin`] = null;
    sync.escribir(upd);
  },
  'tc-fin'(d) { ui.tcFin = d.id; },
  'tc-seguir'() { ui.tcFin = null; },
  'tc-listo'(d) {
    if (!puedeVer(d.id) || !esTurnoDe('pj', d.id)) return; const c = C(); ui.tcFin = null;
    sync.escribir({ [`combate/turnos/${d.id}/t`]: marcaTurno(c.ronda, c.turno), [`combate/turnos/${d.id}/u`]: usosTurno(d.id), [`combate/turnos/${d.id}/fin`]: true });
    aviso(esDM() && ui.yo !== d.id ? `${F(d.id).nombre} terminó su turno` : 'Turno terminado: el DM sigue');
  },
  'rec-delta'(d) { const r = (F(d.id).recursos || []).find((x) => x.id === d.k); if (!r) return; escribirEstado(d.id, `recursos/${d.k}`, Math.max(0, Math.min(r.max, recDe(d.id, r) + +d.d))); },
  'conc-fin'(d) { escribirEstado(d.id, 'concentra', ''); },
  'conc-poner'(d) { const t = ($('#conc-in').value || '').trim(); if (!t) { aviso('Escribe el nombre del conjuro'); return; } delete ui.borradores['conc-in']; escribirEstado(d.id, 'concentra', t); },
  'est-quitar'(d) { if (puedeEstados(d.s)) sync.escribir({ [`${rutaEstados(d.s)}/${claveSegura(d.k)}`]: null }); },
  'est-nivel'(d) {
    if (!puedeEstados(d.s)) return; const e = leerEstados(guardadosEst(d.s)).find((y) => y.k === d.k); if (!e) return;
    const n = Math.min(6, e.nivel + +d.d); sync.escribir({ [`${rutaEstados(d.s)}/${claveSegura(d.k)}`]: n > 0 ? n : null });
  },
  oro(d) { escribirEstado(d.id, 'oro', Math.max(0, (S(d.id).oro || 0) + +d.d)); },
  'inv-quitar'(d) { if (!esDM()) return; escribirEstado(d.id, `inventario/${d.k}`, null); },
  'inv-poner'(d) { const t = ($('#inv-in').value || '').trim(); if (!t) { aviso('Escribe el objeto'); return; } delete ui.borradores['inv-in']; escribirEstado(d.id, `inventario/${nuevoId('i')}`, t); },

  /* creador de personajes */
  'pj-nuevo'() { cargarEditor('nuevo'); render(); window.scrollTo(0, 0); },
  'pj-editar'(d) { cargarEditor(d.id); render(); window.scrollTo(0, 0); },
  'pj-ver'(d) { ui.ver = d.id; ui.editandoPj = null; location.hash = 'ficha'; },
  'pj-color'(d) { ui.borradores['pj-color'] = d.c; render(); },
  exportar() { exportarFichas(); },
  'pj-cancelar'() { ui.editandoPj = null; limpiar('pj-'); render(); window.scrollTo(0, 0); },
  async 'pj-guardar'() {
    const b = ui.borradores;
    const g = (k) => String(b['pj-' + k] ?? '').trim();
    const nuevo = ui.editandoPj === 'nuevo';
    const id = nuevo ? nuevoId('pj') : ui.editandoPj;
    const nombre = g('nombre'); const pin = g('pin'); const pvMax = parseInt(g('pvMax'), 10);
    if (!nombre) { aviso('Ponle nombre al personaje'); $('#pj-nombre').focus(); return; }
    if (!pin4(pin)) { aviso('El PIN debe tener 4 números'); $('#pj-pin').focus(); return; }
    if (listaPj().some(([oid, p]) => oid !== id && p.ficha.pin === pin) || pinReservado(pin)) { aviso('Ese PIN ya lo usa otro. Elige uno distinto.'); $('#pj-pin').focus(); return; }
    const previo = nuevo ? {} : F(id);
    const num = (k) => { const v = parseInt(g(k), 10); return Number.isFinite(v) ? v : ''; };
    const ficha = {
      ...previo, // lo que el formulario no tiene (p. ej. la Maestría con armas) se queda
      nombre, epiteto: g('epiteto'), raza: g('raza'), clase: g('clase'), subclase: g('subclase'), genero: g('genero'), alineamiento: g('alineamiento'), fe: g('fe'),
      nivel: num('nivel') || 1, edad: g('edad'), origen: g('origen'),
      color: g('color') || COLORES[0], pin, retrato: g('retrato'),
      pvMax: pvMax > 0 ? pvMax : '', ca: num('ca'), caNota: g('caNota'), caBase: num('caBase'), velocidad: g('velocidad'), iniciativa: g('iniciativa'), competencia: g('competencia'),
      cd: g('cd'), ataqueConjuro: g('ataqueConjuro'),
      atributos: Object.fromEntries(ATRIBUTOS.map((a) => { const v = parseInt(b['pj-atr-' + a], 10); return [a, Number.isFinite(v) ? v : '']; })),
      espacios: Object.fromEntries(Array.from({ length: 9 }, (_, i) => i + 1).map((n) => ['n' + n, parseInt(b['pj-esp-' + n], 10) || 0]).filter(([, v]) => v > 0)),
      apariencia: g('apariencia'), personalidad: g('personalidad'), historia: g('historia'), objetivo: g('objetivo'), cita: g('cita'),
      orden: previo.orden || Date.now(),
    };
    for (const k of Object.keys(LISTAS)) ficha[k] = listaEditada(k, b['pj-' + k], previo[k]);
    const u = {};
    const archivo = $('#pj-retrato-archivo');
    const file = archivo && archivo.files && archivo.files[0];
    ui.ocupado = true; render();
    try {
      if (file) {
        if (!/^image\//.test(file.type)) { aviso('El retrato tiene que ser una imagen'); return; }
        const rid = 'rt' + id;
        u[`imagenes/${rid}`] = conGrupoImg(rid, { nombre: `Retrato de ${nombre}`, tipo: 'retrato', src: await comprimir(file, 'retrato'), visible: false });
        ficha.retrato = rid;
      }
      u[`personajes/${id}/ficha`] = ficha;
      if (nuevo) u[`personajes/${id}/estado`] = { pv: pvMax > 0 ? pvMax : 0, oro: 0, notas: '' };
      if (esDM()) u[`personajes/${id}/dm`] = { secretos: g('secretos') };
      await sync.escribir(u);
      avisarEspacio();
      if (nuevo && !esDM()) { ui.desbloqueos[id] = pin; guardarDesbloqueos(); ui.yo = id; ls.set('mesa-yo', id); }
      if (ui.ruta === 'ficha') ui.ver = id;
      ui.editandoPj = null; limpiar('pj-');
      aviso(nuevo ? `${nombre} está en la mesa` : 'Ficha guardada');
      window.scrollTo(0, 0);
    } catch (e) { console.error(e); aviso('No se pudo guardar. Revisa el retrato e inténtalo otra vez.'); }
    finally { ui.ocupado = false; render(); }
  },
  'pj-borrar'(d) {
    const u = { [`personajes/${d.id}`]: null };
    const f = F(d.id);
    if (f.retrato && f.retrato === 'rt' + d.id) u[`imagenes/${f.retrato}`] = null;
    for (const m of Object.keys(E.fichas || {})) if ((E.fichas[m] || {})[d.id]) u[`fichas/${m}/${d.id}`] = null;
    ui.confirmar = null; if (ui.yo === d.id) { ui.yo = null; ls.set('mesa-yo', ''); }
    sync.escribir(u); aviso(`${f.nombre} ya no está en la campaña`);
  },
  'pista-abrir'(d) { ui.pistaPara = d.id; limpiar('pista-'); render(); },
  'pista-cerrar'() { ui.pistaPara = null; render(); },
  'pista-enviar'(d) {
    const texto = ($('#pista-txt').value || '').trim();
    if (!texto) { aviso('Escribe la pista'); $('#pista-txt').focus(); return; }
    const img = $('#pista-img') ? $('#pista-img').value : '';
    sync.escribir({ [`personajes/${d.id}/estado/pistas/${nuevoId('p')}`]: { texto, img, ts: Date.now() } });
    ui.pistaPara = null; limpiar('pista-'); aviso(`Pista enviada a ${F(d.id).nombre}`);
  },

  /* nombres enlazados a las reglas */
  regla(d) {
    // De dónde viene el nombre: da la clase y la raza (para no confundir rasgos iguales) y el texto propio de la ficha
    const [tipo, id] = String(d.de || '').split(':'); if (d.t === 'mod') { abrirPorQue(d.n, id); return; }
    let f = {}; let libro = {};
    if (tipo === 'pj') { f = F(id); libro = S(id).libro || {}; }
    else if (tipo === 'sol') { const s = (E.solicitudes || {})[id] || {}; f = s.ficha || {}; libro = (s.estado || {}).libro || {}; }
    else if (tipo === 'cr' && ui.cr && datosCreador) f = construirPersonaje().ficha;
    let local = '';
    if (d.t === 'conj') { const c = [...Object.values(libro), ...(f.trucos || []), ...(f.conjuros || []), ...(catalogoConj || [])].find((x) => x && norm(x.nombre) === norm(d.n)); local = c ? [c.texto, c.mejora].filter(Boolean).join('\n') : ''; }
    else if (d.t === 'rasgo') local = ((f.rasgos || []).find((x) => x.nombre === d.n) || (f.rasgos || []).find((x) => norm(x.nombre) === norm(d.n)) || {}).texto || '';
    else if (d.t === 'dote') local = ((ui.cr && datosCreador && crTra()) || {}).doteTexto || '';
    if (/^Dote de origen de tu trasfondo \(consulta/.test(local)) local = ''; // frase de relleno del creador
    abrirRegla({ t: d.t, n: d.n, clase: f.clase || '', raza: f.raza || '', local });
  },
  ...accionesRegla,
  'rp-ver'(d) { cerrarRegla(() => { Object.assign(ui.reglas.jugador, { q: '', qPrevia: '', sec: d.id }); if (ui.ruta === 'reglas') { render(); window.scrollTo(0, 0); } else location.hash = 'reglas'; }); },

  /* DM: mesa */
  'regla-ir'(d) {
    const est = ui.reglas[ui.ruta === 'dm' ? 'dm' : 'jugador'];
    if (d.desdeBusqueda) est.qPrevia = est.q;
    else if (!d.id) est.qPrevia = '';
    est.q = ''; est.sec = d.id || null;
    requestAnimationFrame(() => { const p = $('#rg-panel'); if (p) window.scrollTo(0, Math.max(0, p.getBoundingClientRect().top + window.scrollY - ($('.cabecera') ? $('.cabecera').offsetHeight : 0) - 8)); });
  },
  'regla-volver-busqueda'() {
    const est = ui.reglas[ui.ruta === 'dm' ? 'dm' : 'jugador'];
    est.q = est.qPrevia; est.qPrevia = ''; est.sec = null;
  },
  'dm-tab'(d) { ui.dmTab = d.tab; ui.confirmar = null; ui.editandoPj = null; render(); },
  's0-pasar'() { if (esDM()) return pasarSesion0(); },
  's0-omitir'() { if (!esDM()) return; sync.escribir({ 'campana/sesion0': { omitida: Date.now() } }); aviso('La Sesión 0 queda en DM → Biblioteca para cuando la quieras'); },
  'cfg-guardar'() {
    const nombre = (ui.borradores['cfg-nombre'] ?? ($('#cfg-nombre') || {}).value ?? '').trim() || 'Mi campaña'; // si no se tocó, el nombre que ya trae
    const p1 = (ui.borradores['cfg-pin'] || '').trim(); const p2 = (ui.borradores['cfg-pin2'] || '').trim();
    if (!pin4(p1)) { aviso('El PIN debe tener 4 números'); $('#cfg-pin').focus(); return; }
    if (p1 !== p2) { aviso('Los dos PIN no coinciden'); $('#cfg-pin2').focus(); return; }
    const pc = (ui.borradores['cfg-pc'] || '').trim();
    if (pc && !pin4(pc)) { aviso('El PIN de la campaña debe tener 4 números (o déjalo vacío)'); $('#cfg-pc').focus(); return; }
    if (pc && pc === p1) { aviso('El PIN de la campaña debe ser distinto al del DM'); $('#cfg-pc').focus(); return; }
    ui.desbloqueos.dm = p1; if (pc) ui.desbloqueos.campana = pc; guardarDesbloqueos(); limpiar('cfg-');
    sync.escribir({ 'campana/nombre': nombre, 'campana/pinDM': p1, 'campana/pinCampana': pc });
    aviso('Campaña lista. Ya eres el DM.');
  },
  /* combate */
  'prep-combate'() { ui.prepCombate = true; limpiar('cb-'); limpiar('ini-'); render(); },
  'cancelar-combate'() { ui.prepCombate = false; render(); },
  tirar(d) {
    const m = parseInt(String(d.mod || '0').replace('−', '-'), 10) || 0;
    const dado = 1 + Math.floor(Math.random() * 20);
    ui.borradores['ini-' + d.k] = String(dado + m);
    aviso(`d20: ${dado}${m ? ` ${m > 0 ? '+' : '−'} ${Math.abs(m)}` : ''} = ${dado + m}`); render();
  },
  'empezar-combate'() {
    const part = {};
    const add = (tipo, ref, nombre, ini, desempate) => { part[nuevoId('c')] = { tipo, ref, nombre, ini, desempate }; };
    const ini = (k) => { const v = parseInt(ui.borradores['ini-' + k], 10); return Number.isFinite(v) ? v : ''; };
    for (const [id] of listaPj()) if (ui.borradores['cb-pj-' + id] ?? true) { const des = (F(id).atributos || {}).DES; add('pj', id, F(id).nombre, ini('pj-' + id), des === '' || des == null ? 0 : Math.floor((+des - 10) / 2)); }
    for (const [id] of conMascota()) if (ui.borradores['cb-ms-' + id] ?? !mascotaDe(id).companero) add('ms', id, mascotaDe(id).nombre, ini('ms-' + id), modDe(mascotaDe(id).ini));
    for (const [k, p] of porOrden(E.presencias)) if (!p.derrotado && (ui.borradores['cb-pr-' + k] ?? p.tipo !== 'neutral')) add('pr', k, p.nombre, ini('pr-' + k), modDe(p.ini));
    const extra = (ui.borradores['cb-extra-nombre'] || '').trim();
    if (extra) { const v = parseInt(ui.borradores['cb-extra-ini'], 10); add('otro', '', extra, Number.isFinite(v) ? v : '', 0); }
    if (!Object.keys(part).length) { aviso('Marca al menos a un combatiente'); return; }
    E.combate = { ...C(), participantes: part };
    const primero = participantes()[0][0];
    sync.escribir({ combate: { activo: true, ronda: 1, turno: primero, participantes: part } });
    ui.prepCombate = false; limpiar('cb-'); limpiar('ini-'); aviso('¡Combate! Ronda 1');
    location.hash = 'combate';
  },
  turno(d) {
    const lista = participantes(); if (!lista.length) return;
    const c = C(); let i = lista.findIndex(([pid]) => pid === c.turno); let ronda = c.ronda || 1;
    for (let paso = 0; paso < lista.length; paso++) {
      i += +d.d;
      if (i >= lista.length) { i = 0; ronda++; }
      if (i < 0) { i = lista.length - 1; ronda = Math.max(1, ronda - 1); }
      if (!derrotadoP(lista[i][1])) break;
    }
    sync.escribir({ 'combate/turno': lista[i][0], 'combate/ronda': ronda });
  },
  'turno-a'(d) { sync.escribir({ 'combate/turno': d.pid }); },
  'cb-quitar'(d) {
    const u = { [`combate/participantes/${d.pid}`]: null };
    if (C().turno === d.pid) { const lista = participantes().filter(([pid]) => pid !== d.pid); const i = participantes().findIndex(([pid]) => pid === d.pid); u['combate/turno'] = lista.length ? lista[Math.min(i, lista.length - 1)][0] : ''; }
    sync.escribir(u);
  },
  'cb-add'() {
    const sel = $('#cb-add').value; const v = parseInt($('#cb-add-ini').value, 10); const ini = Number.isFinite(v) ? v : '';
    let tipo = 'otro', ref = '', nombre = ($('#cb-add-nombre').value || '').trim();
    if (sel) { [tipo, ref] = sel.split(':'); nombre = tipo === 'pj' ? F(ref).nombre : tipo === 'ms' ? (mascotaDe(ref) || {}).nombre : (presencia(ref) || {}).nombre; }
    if (!nombre) { aviso('Elige a alguien o escribe un nombre'); return; }
    let iniFinal = ini; const m = tipo === 'pr' ? modDe((presencia(ref) || {}).ini) : 0;
    sync.escribir({ [`combate/participantes/${nuevoId('c')}`]: { tipo, ref, nombre, ini: iniFinal, desempate: m } });
    limpiar('cb-add'); aviso(`${nombre} entra al combate`);
  },
  'fin-combate'() {
    sync.escribir({ combate: { activo: false, ronda: 0, turno: '' } });
    ui.confirmar = null; aviso('Combate terminado');
  },

  /* ambiente */
  dia(d) { sync.escribir({ 'ambiente/dia': Math.max(1, (+((E.ambiente || {}).dia) || 1) + +d.d) }); },
  'avanzar-tiempo'() {
    const orden = Object.keys(MOMENTOS); const a = E.ambiente || {};
    let i = orden.indexOf(a.momento || 'manana') + 1; let dia = +a.dia || 1;
    const u = {};
    if (i >= orden.length) { i = 0; dia++; }
    u['ambiente/momento'] = orden[i]; u['ambiente/dia'] = dia;
    sync.escribir(u); aviso(`${MOMENTOS[orden[i]].nombre}${i === 0 ? ` del día ${dia}` : ''}`);
  },
  'amb-sens'() { sync.escribir({ 'ambiente/sensacion': ($('#amb-sens').value || '').trim() }); delete ui.borradores['amb-sens']; aviso('Se muestra en la mesa'); },

  /* relojes */
  'rl-crear'() {
    const nombre = ($('#rl-nombre').value || '').trim(); if (!nombre) { aviso('Ponle nombre al reloj'); $('#rl-nombre').focus(); return; }
    sync.escribir({ [`relojes/${nuevoId('rl')}`]: { nombre, segmentos: +($('#rl-seg').value || 6), llenos: 0, orden: Date.now() } });
    delete ui.borradores['rl-nombre'];
  },
  reloj(d) {
    const r = (E.relojes || {})[d.k]; if (!r) return;
    const i = +d.i; const nuevo = i < (r.llenos || 0) ? i : i + 1;
    const u = { [`relojes/${d.k}/llenos`]: nuevo };
    if (nuevo >= r.segmentos && (r.llenos || 0) < r.segmentos) aviso(`¡${r.nombre}!`);
    sync.escribir(u);
  },
  'rl-borrar'(d) { sync.escribir({ [`relojes/${d.k}`]: null }); },

  /* diario */
  'diario-guardar'() {
    const yo = ui.yo && abierto(ui.yo) ? ui.yo : null; if (!yo) return;
    const texto = ($('#diario-txt').value || '').trim();
    if (!texto) { aviso('Escribe algo primero'); $('#diario-txt').focus(); return; }
    const a = E.ambiente || {}; const ts = Date.now();
    sync.escribir({ [`personajes/${yo}/estado/diario/${nuevoId('d')}`]: { texto, ts, dia: a.dia || 1, momento: a.momento || '' } });
    delete ui.borradores['diario-txt']; aviso('Guardado en tu diario');
  },
  'diario-borrar'(d) { if (!abierto(d.id)) return; sync.escribir({ [`personajes/${d.id}/estado/diario/${d.k}`]: null }); },
  'diario-ver'(d) { ui.diarioDe = d.id; render(); },

  'pista-grupo'() { const t = ($('#pista-grupo').value || '').trim(); if (!t) { aviso('Escribe la pista'); return; } delete ui.borradores['pista-grupo']; sync.escribir({ [`pistas/${nuevoId('g')}`]: { texto: t, ts: Date.now() } }); },
  'pista-grupo-quitar'(d) { sync.escribir({ [`pistas/${d.k}`]: null }); },
  'pr-agregar'() {
    const nombre = ($('#pr-nombre').value || '').trim();
    if (!nombre) { aviso('Escribe el nombre'); $('#pr-nombre').focus(); return; }
    sync.escribir({ [`presencias/${nuevoId('pr')}`]: { nombre, tipo: $('#pr-tipo').value || 'enemigo', img: $('#pr-img').value || '', dano: 0, derrotado: false, orden: Date.now() } });
    delete ui.borradores['pr-nombre']; aviso(`${nombre} está en escena`);
  },
  'pr-dano'(d) { const p = E.presencias[d.k]; sync.escribir({ [`presencias/${d.k}/dano`]: Math.max(0, (p.dano || 0) + +d.d) }); },
  'pr-derrotado'(d) { const p = E.presencias[d.k]; const u = { [`presencias/${d.k}/derrotado`]: !p.derrotado }; if (!p.derrotado && !p.oculto) anotar(u, `${p.nombre} cae`); sync.escribir(u); },
  'pr-quitar'(d) {
    const u = { [`presencias/${d.k}`]: null };
    for (const [pid, x] of Object.entries(C().participantes || {})) if (x.tipo === 'pr' && x.ref === d.k) { u[`combate/participantes/${pid}`] = null; if (C().turno === pid) { const l = participantes().filter(([q]) => q !== pid); const i = participantes().findIndex(([q]) => q === pid); u['combate/turno'] = l.length ? l[Math.min(i, l.length - 1)][0] : ''; } }
    for (const m of Object.keys(E.fichas || {})) if ((E.fichas[m] || {})[d.k]) u[`fichas/${m}/${d.k}`] = null;
    sync.escribir(u);
  },
  mapa(d) {
    const u = { 'escena/mapa': d.k, 'escena/ilustracion': '', 'escena/inscripcion': null };
    const ent = entradaDeImagen(d.k);
    if (ent && ent[2].oculto) u[`enciclopedia/${ent[0]}/${ent[1]}/oculto`] = false; // su texto sale en la mesa, así que también queda revelado
    sync.escribir(u);
    aviso(ent ? `La mesa muestra el mapa con el texto de «${ent[2].titulo}»` : 'La mesa muestra el mapa');
  },
  mostrar(d) {
    const u = { 'escena/ilustracion': d.id || '', 'escena/inscripcion': null };
    if (d.id && imgs()[d.id] && !imgs()[d.id].visible) u[`imagenes/${d.id}/visible`] = true; // lo que se muestra en la mesa ya quedó revelado
    const ent = d.id ? entradaDeImagen(d.id) : null;
    if (ent && ent[2].oculto) u[`enciclopedia/${ent[0]}/${ent[1]}/oculto`] = false; // su texto sale en la mesa, así que también queda revelado
    sync.escribir(u);
    aviso(!d.id ? 'La mesa vuelve al mapa' : ent ? `Se muestra en la mesa con el texto de «${ent[2].titulo}»` : 'Se muestra en la mesa y queda revelada en la Galería');
  },
  mover() { ui.moverFichas = !ui.moverFichas; if (ui.moverFichas) { ui.pintando = false; ui.midiendo = false; } render(); },
  'nombres-dm'() { ui.sinNombres = !ui.sinNombres; },
  'nombres-todos'() { const k = mapaActual(), m = k && imgs()[k]; if (m) sync.escribir({ [`imagenes/${k}/nombresVisibles`]: !m.nombresVisibles }); },
  medir() {
    ui.midiendo = !ui.midiendo; ui.reglaLocal = null;
    if (ui.midiendo) { ui.pintando = false; ui.moverFichas = false; }
    else if (esDM() && (E.escena || {}).regla) sync.escribir({ 'escena/regla': null });
  },
  'vista-zoom'(d) { const k = mapaActual(); if (!k) return; const v = vistaDe(k); guardarVista(k, { ...v, z: +d.z > 0 ? v.z * 1.5 : v.z / 1.5 }); },
  'vista-todo'() { const k = mapaActual(); if (k) guardarVista(k, { z: 1, x: 50, y: 50 }); },
  'vista-grupo'() { // encuadra las fichas de los jugadores con un margen
    const k = mapaActual(); if (!k) return; const pos = (E.fichas || {})[k] || {}, ps = listaPj().map(([id]) => pos[id]).filter(Boolean);
    if (!ps.length) { aviso('Todavía no hay fichas de jugadores en este mapa'); return; }
    const xs = ps.map((p) => +p.x), ys = ps.map((p) => +p.y), w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    guardarVista(k, { z: Math.min(3, 100 / (Math.max(w, h) + 30)), x: (Math.max(...xs) + Math.min(...xs)) / 2, y: (Math.max(...ys) + Math.min(...ys)) / 2 });
  },
  rejilla() { sync.escribir({ 'escena/rejilla': (E.escena || {}).rejilla === false }); },
  hexagonos() { sync.escribir({ 'escena/hex': (E.escena || {}).hex !== true }); },
  'niebla-activar'() {
    const k = mapaActual(); if (!k) return;
    const im = $('#mapa img'), asp = im && im.naturalWidth ? +(im.naturalHeight / im.naturalWidth).toFixed(4) : 0.5625;
    sync.escribir({ [`nieblas/${k}`]: { activa: true, auto: false, aspecto: asp } });
    ui.pintando = true; ui.moverFichas = false; ui.niebla.modo = 'r';
    aviso('El mapa quedó tapado en la TV y en los celulares. Pinta para revelar.');
  },
  'niebla-pintar'() { ui.pintando = !ui.pintando; if (ui.pintando) { ui.moverFichas = false; ui.midiendo = false; } render(); },
  'niebla-modo'(d) { ui.niebla.modo = d.m; ui.pintando = true; ui.moverFichas = false; render(); },
  'niebla-tam'(d) { ui.niebla.tam = d.t; render(); },
  'niebla-forma'(d) { ui.niebla.forma = d.f; ui.pintando = true; ui.moverFichas = false; render(); },
  'niebla-deshacer'() { const k = mapaActual(), n = k && nieblaDe(k); if (!n) return; const ids = Object.keys(n.trazos || {}).sort(); if (ids.length) sync.escribir({ [`nieblas/${k}/trazos/${ids[ids.length - 1]}`]: null }); },
  'niebla-tapar'() { const k = mapaActual(); if (k) sync.escribir({ [`nieblas/${k}/trazos`]: null }); aviso('Todo el mapa vuelve a estar tapado'); },
  'niebla-quitar'() { const k = mapaActual(); if (!k) return; sync.escribir({ [`nieblas/${k}`]: null }); ui.pintando = false; ui.confirmar = null; aviso('Sin niebla: todos ven el mapa completo'); },

  /* DM: generador de mapas */
  'gen-estilo'(d) { genEstado().estilo = d.e; genRedibujar(); },
  'gen-modo'(d) {
    const g = genEstado(), P = g.P, maz = esMazmorra(P);
    if (d.m === 'maz' && !maz) { g.volver = { tipo: P.tipo, km: P.km }; P.tipo = d.v || 'dg'; }
    else if (d.m === 'terreno' && maz) { P.tipo = g.volver ? g.volver.tipo : 'azar'; if (g.volver) P.km = g.volver.km; g.volver = null; }
    else return;
    g.nombreEditado = false; genGenerar();
  },
  'gen-escala'(d) {
    const g = genEstado(), km = g.P.km, actual = escalaDe(km) === 'lugar' && km < KM_BASE_ESCENA ? 'combate' : escalaDe(km), x = GEN_ESCALAS.find((s) => s[0] === d.k);
    if (!x || actual === d.k) return; g.P.km = x[3]; genGenerar();
  },
  'gen-amb'(d) { const g = genEstado(); if (g.P.amb === d.a) return; g.P.amb = d.a; genGenerar(); },
  // Otra semilla es otro mundo: se olvida el lugar al que se había acercado y los nombres cambiados a mano
  'gen-usar'() { const g = genEstado(), s = (($('#gen-seed') || {}).value || '').trim(); if (s && s !== g.P.seed) { g.P.seed = s; g.P.ancla = ''; g.pila = []; g.renombres = {}; g.manos = []; g.quitados = []; g.origen = null; } genGenerar(); },
  'gen-nuevo'() { const g = genEstado(), r = (l) => l[Math.floor(Math.random() * l.length)]; g.P.seed = `${r(GEN_PAL1)} ${r(GEN_PAL2)} ${100 + Math.floor(Math.random() * 900)}`; g.P.ancla = ''; g.pila = []; g.renombres = {}; g.manos = []; g.quitados = []; g.origen = null; g.nombreEditado = false; genGenerar(); },
  'gen-restablecer'() { const g = genEstado(); for (const k of ['forma', 'agua', 'mont', 'clima', 'lluvia', 'rios', 'pueblos']) g.P[k] = GEN_DEF[k]; g.P.ancla = ''; g.pila = []; genGenerar(); },
  // «Acercar a este lugar»: la escala de abajo, centrada en ese lugar y con su mismo nombre, lengua, río y clima
  'gen-acercar'(d) {
    const g = genEstado(), m = g.mundo; if (!m) return;
    const r = acercarA(g.P, m, { t: d.t, k: +d.n }); if (!r) { aviso('No se puede acercar a ese lugar'); return; }
    g.pila = [...g.pila, { P: { ...g.P }, estilo: g.estilo, titulo: m.titulo, escala: nombreEscala(g.P.km), lugar: r.nombre, renombres: { ...g.renombres }, manos: g.manos.map((q) => ({ ...q })), quitados: [...g.quitados] }].slice(-6);
    g.P = { ...GEN_DEF, ...r.P }; g.renombres = {}; g.manos = []; g.quitados = []; g.origen = null; g.pendiente = r.mano; g.poniendo = null; g.moviendo = null; g.nombreEditado = false; genGenerar(); window.scrollTo(0, 0);
  },
  'gen-volver'() { const g = genEstado(), x = g.pila.pop(); if (!x) return; g.P = x.P; g.estilo = x.estilo; g.renombres = x.renombres || {}; g.manos = x.manos || []; g.quitados = x.quitados || []; g.pendiente = null; g.nombreEditado = false; genGenerar(); },
  'gen-poner'() { const g = genEstado(); const el = $('#gen-nuevo-nombre'); const nombre = ((el && el.value) || '').replace(/[;~|]/g, ' ').replace(/\s+/g, ' ').trim(); g.poniendo = { tipo: g.nuevoTipo || 'castillo', nombre, secreto: !!g.nuevoSecreto }; g.moviendo = null; delete ui.borradores['gen-nuevo-nombre']; const mk = $('.gen-marco'); if (mk) mk.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  'gen-poner-cancelar'() { const g = genEstado(); g.poniendo = null; g.moviendo = null; },
  'gen-mover'(d) { const g = genEstado(); g.moviendo = d.id; g.poniendo = null; const mk = $('.gen-marco'); if (mk) mk.scrollIntoView({ behavior: 'smooth', block: 'center' }); },
  'gen-secreto'(d) { const g = genEstado(), q = g.manos.find((x) => x.id === d.id); if (!q) return; if (q.secreto) delete q.secreto; else q.secreto = true; genRedibujar(); },
  'gen-quitar-mano'(d) { const g = genEstado(), q = g.manos.find((x) => x.id === d.id); g.manos = g.manos.filter((x) => x.id !== d.id); if (g.marca && q && g.marca.k === norm(q.nombre)) g.marca = null; genRedibujar(); if (q) aviso(`«${q.nombre}» quitado del mapa`); },
  'gen-quitar'(d) { const g = genEstado(); if (!g.quitados.includes(d.v)) g.quitados = [...g.quitados, d.v]; g.marca = null; genRedibujar(); aviso(`«${d.v}» quitada del mapa`); },
  'gen-restaurar'() { const g = genEstado(); g.quitados = []; if (g.mundo && g.mundo._ruinas) g.mundo.ruinas = g.mundo._ruinas; genRedibujar(); },
  'gen-ver'(d) {
    const g = genEstado(), f = g.mundo && genLugares(g.mundo).find((x) => x.clave === d.k); if (!f || f.x == null) return;
    g.marca = g.marca && g.marca.k === d.k ? null : { k: d.k, x: f.x, y: f.y };
    if (g.marca) { const el = $('.gen-marco'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
  },
  'gen-editar'(d) { const g = genEstado(); g.editando = g.editando === d.k ? null : d.k; render(); const el = $('#gen-ren'); if (el) { el.focus(); el.select(); } },
  'gen-renombrar'(d) {
    const g = genEstado(), el = $('#gen-ren'), nuevo = ((el && el.value) || '').replace(/[;~|]/g, ' ').replace(/\s+/g, ' ').trim(), viejo = d.v;
    g.editando = null; if (!nuevo || nuevo === viejo) return;
    const q = g.manos.find((x) => x.nombre === viejo); if (q) { q.nombre = nuevo; genRedibujar(); aviso(`«${viejo}» ahora se llama «${nuevo}»`); return; }
    // si ese nombre ya venía de otro cambio, se actualiza el original
    const orig = Object.keys(g.renombres).find((k) => g.renombres[k] === viejo);
    g.renombres = { ...g.renombres, [orig || viejo]: nuevo };
    if (g.mundo) { aplicarRenombres(g.mundo, { [viejo]: nuevo }); if (!g.nombreEditado) g.nombre = g.mundo.titulo; }
    genRedibujar(); aviso(`«${viejo}» ahora se llama «${nuevo}»`);
  },
  async 'gen-guardar'() { await genGuardar(false); },
  async 'gen-actualizar'() { await genGuardar(true); },
  'gen-marcar'(d) { const g = genEstado(); g.fuera = d.v === '1' ? new Set() : new Set(genLugares(g.mundo || {}).map((f) => f.clave)); render(); },
  async 'gen-historia'() { await genPasarHistoria(); },
  'gen-mesa'() { const g = genEstado(); if (g.guardado && imgs()[g.guardado]) ACCIONES.mapa({ k: g.guardado }); },
  'gen-abrir'(d) {
    const i = imgs()[d.k], c = i && i.generado && leerCodigo(i.generado.codigo);
    if (!c) { aviso('Ese mapa no tiene código del generador'); return; }
    const g = genEstado(); g.P = { ...GEN_DEF, ...c.P }; g.estilo = c.estilo; g.nombre = i.nombre; g.nombreEditado = true; g.mundo = null; g.error = ''; g.guardado = null; g.renombres = { ...(i.generado.renombres || {}) }; g.manos = (i.generado.manos || []).map((q) => ({ ...q })); g.quitados = [...(i.generado.quitados || [])]; g.pila = []; g.poniendo = null; g.moviendo = null; g.origen = d.k;
    if (i.generado.version !== VERSION_GENERADOR) aviso('Ese mapa se hizo con otra versión del generador: puede verse algo distinto');
    ui.dmTab = 'generador'; render(); window.scrollTo(0, 0);
  },
  'escena-guardar'() {
    const g = (id) => ($('#' + id).value || '').trim();
    sync.escribir({ 'escena/lugar': g('esc-lugar'), 'escena/alerta': g('esc-alerta'), 'escena/texto': g('esc-texto') });
    limpiar('esc-'); aviso('Escena guardada');
  },
  pedir(d) { ui.confirmar = d.que; render(); },
  'no-confirmar'() { ui.confirmar = null; render(); },
  descanso(d) {
    const u = descansoUpdates(d.tipo);
    const texto = d.tipo === 'largo' ? 'Descanso largo: PV, espacios y rasgos recuperados.' : 'Descanso corto: rasgos de descanso corto recuperados.';
    ui.confirmar = null; sync.escribir(u); aviso(texto);
  },
  'ir-seccion'(d) { const el = document.getElementById(d.id); if (el && el.tagName === 'DETAILS' && !el.open) el.open = true; if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); },

  /* DM: biblioteca */
  async subir() {
    const archivo = $('#sub-archivo');
    const file = archivo && archivo.files && archivo.files[0];
    const nombre = ($('#sub-nombre').value || '').trim() || (file ? file.name.replace(/\.[^.]+$/, '') : '');
    const tipo = $('#sub-tipo').value;
    if (!file) { aviso('Elige primero un archivo de imagen'); return; }
    if (!/^image\//.test(file.type)) { aviso('Ese archivo no es una imagen'); return; }
    ui.ocupado = true; render();
    try {
      const src = await comprimir(file, tipo);
      const visible = $('#sub-visible') ? $('#sub-visible').checked : false;
      const imId = nuevoId('im');
      let grupo = $('#sub-grupo') ? $('#sub-grupo').value : '';
      const u = { [`imagenes/${imId}`]: { nombre, tipo, src, visible } };
      // Entradas importadas que esperaban una imagen con este nombre
      let enlazadas = 0;
      for (const [cat, lista] of Object.entries(E.enciclopedia || {})) for (const [id, x] of Object.entries(lista || {})) if (!x.img && x.imgPendiente && norm(x.imgPendiente) === norm(nombre)) { u[`enciclopedia/${cat}/${id}/img`] = imId; u[`enciclopedia/${cat}/${id}/imgPendiente`] = null; enlazadas++; if (!grupo) grupo = grupoDe(x); }
      if (grupo && (E.grupos || {})[grupo]) u[`imagenes/${imId}`].grupo = grupo;
      await sync.escribir(u);
      if (enlazadas) setTimeout(() => aviso(`Se asignó a ${enlazadas} entrada${enlazadas === 1 ? '' : 's'} de la Historia`), 2700);
      delete ui.borradores['sub-nombre'];
      const a = $('#sub-archivo'); if (a) a.value = '';
      aviso(`«${nombre}» quedó en la Biblioteca`); avisarEspacio();
    } catch (e) { console.error(e); aviso('No se pudo leer la imagen. Prueba con un JPG o PNG.'); }
    finally { ui.ocupado = false; render(); }
  },
  'img-grupo-auto'() {
    const l = imgsDeEntradasEnGrupo(); if (!l.length) return;
    const u = {}; for (const [im, g] of l) u[`imagenes/${im}/grupo`] = g;
    sync.escribir(u); aviso(`${l.length} imagen${l.length === 1 ? '' : 'es'} en el grupo de su entrada`);
  },
  'img-visible'(d) { const i = imgs()[d.id]; if (i) sync.escribir({ [`imagenes/${d.id}/visible`]: !i.visible }); },
  'img-borrar'(d) {
    const u = { [`imagenes/${d.id}`]: null };
    if ((E.escena || {}).ilustracion === d.id) u['escena/ilustracion'] = '';
    if ((E.escena || {}).mapa === d.id) { u['escena/mapa'] = ''; u[`fichas/${d.id}`] = null; }
    u[`nieblas/${d.id}`] = null;
    for (const [id, p] of Object.entries(E.personajes || {})) if ((p.ficha || {}).retrato === d.id) u[`personajes/${id}/ficha/retrato`] = '';
    for (const [k, p] of Object.entries(E.presencias || {})) if (p.img === d.id) u[`presencias/${k}/img`] = '';
    for (const [k, t] of Object.entries(E.banco || {})) if (t && t.img === d.id) u[`banco/${k}/img`] = '';
    ui.confirmar = null; sync.escribir(u); aviso('Imagen borrada');
  },
  'ent-editar'(d) {
    const x = ((E.enciclopedia || {})[d.cat] || {})[d.id]; if (!x) return;
    limpiar('ent-'); ui.editandoEnt = { cat: d.cat, id: d.id };
    Object.assign(ui.borradores, {
      'ent-cat': d.cat, 'ent-titulo': x.titulo || '', 'ent-sub': x.sub || '', 'ent-texto': x.texto || '', 'ent-tipo': x.tipo || 'hecho',
      'ent-visto': (x.visto || []).join('\n'), 'ent-dicho': (x.dicho || []).join('\n'), 'ent-misterio': x.misterio || '', 'ent-img': x.img || '',
      'ent-oculto': !!x.oculto, 'ent-resuelto': !!x.resuelto, 'ent-notas': x.notasDM || '', 'ent-grupo': grupoDe(x),
    });
    render(); const f = $('#form-entrada'); if (f) f.scrollIntoView({ block: 'start' });
  },
  'ent-cancelar'() { limpiar('ent-', ['ent-cat', 'ent-grupo']); ui.editandoEnt = null; render(); },
  'ent-guardar'() {
    const cat = ui.editandoEnt ? ui.editandoEnt.cat : (ui.borradores['ent-cat'] || 'pnj');
    const g = (id) => { const el = $('#' + id); return el ? (el.type === 'checkbox' ? el.checked : el.value.trim()) : ''; };
    const titulo = g('ent-titulo');
    if (!titulo) { aviso('Escribe el nombre o título'); $('#ent-titulo').focus(); return; }
    const previo = ui.editandoEnt ? E.enciclopedia[cat][ui.editandoEnt.id] : null;
    const entrada = cat === 'misterios'
      ? { titulo, resuelto: !!g('ent-resuelto'), oculto: !!g('ent-oculto') }
      : { titulo, sub: g('ent-sub'), texto: g('ent-texto'), visto: lineas(g('ent-visto')), dicho: lineas(g('ent-dicho')), misterio: g('ent-misterio'), img: g('ent-img'), oculto: !!g('ent-oculto'), ...(cat === 'mundo' ? { tipo: g('ent-tipo') || 'hecho' } : {}) };
    entrada.notasDM = g('ent-notas');
    let grupoNuevo = null;
    entrada.grupo = $('#ent-grupo') ? g('ent-grupo') : (previo ? grupoDe(previo) : '');
    if (entrada.grupo === '__nuevo') {
      const nombreG = g('ent-grupo-nuevo');
      if (!nombreG) { aviso('Escribe el nombre del grupo nuevo'); $('#ent-grupo-nuevo').focus(); return; }
      const existe = listaGrupos().find(([, x]) => norm(x.nombre) === norm(nombreG));
      if (existe) entrada.grupo = existe[0];
      else { entrada.grupo = nuevoId('gr'); grupoNuevo = { nombre: nombreG, orden: Math.max(0, ...listaGrupos().map(([, x]) => x.orden || 0)) + 1 }; }
    }
    entrada.orden = previo ? (previo.orden || Date.now()) : Date.now();
    if (previo && previo.imgPendiente && !entrada.img && cat !== 'misterios') entrada.imgPendiente = previo.imgPendiente;
    const id = ui.editandoEnt ? ui.editandoEnt.id : nuevoId(cat.slice(0, 2));
    sync.escribir({ [`enciclopedia/${cat}/${id}`]: entrada, ...(grupoNuevo ? { [`grupos/${entrada.grupo}`]: grupoNuevo } : {}) });
    limpiar('ent-', ['ent-cat', 'ent-grupo']); ui.editandoEnt = null;
    if (grupoNuevo) ui.borradores['ent-grupo'] = entrada.grupo;
    aviso(previo ? 'Entrada actualizada' : `Añadido a ${CATEGORIAS[cat].nombre}`);
  },
  'ent-revelar'(d) { const x = ((E.enciclopedia || {})[d.cat] || {})[d.id]; if (x) sync.escribir({ [`enciclopedia/${d.cat}/${d.id}/oculto`]: !x.oculto }); },
  'exportar-historia'() { exportarHistoria(); },
  'ent-mover'(d) {
    const enc = E.enciclopedia || {};
    const x = (enc[d.cat] || {})[d.id]; if (!x) return;
    const lista = porOrden(enc[d.cat]).filter(([, y]) => grupoDe(y) === grupoDe(x));
    const i = lista.findIndex(([k]) => k === d.id); const j = i + Number(d.d);
    if (i < 0 || j < 0 || j >= lista.length) return;
    // renumera la lista con el cambio, así no hay órdenes repetidos
    const [a] = lista.splice(i, 1); lista.splice(j, 0, a);
    const base = Math.min(...lista.map(([, y]) => y.orden || 0)) || Date.now();
    const u = {}; lista.forEach(([k], n) => { u[`enciclopedia/${d.cat}/${k}/orden`] = base + n; });
    sync.escribir(u);
  },
  'grupo-crear'() {
    const nombre = (ui.borradores['grupo-nuevo'] || '').trim();
    if (!nombre) { aviso('Escribe el nombre del grupo'); const el = $('#grupo-nuevo'); if (el) el.focus(); return; }
    if (listaGrupos().some(([, g]) => norm(g.nombre) === norm(nombre))) { aviso('Ya hay un grupo con ese nombre'); return; }
    const orden = Math.max(0, ...listaGrupos().map(([, g]) => g.orden || 0)) + 1;
    sync.escribir({ [`grupos/${nuevoId('gr')}`]: { nombre, orden } });
    delete ui.borradores['grupo-nuevo']; aviso(`Grupo «${nombre}» creado`);
  },
  'grupo-mover'(d) {
    const l = listaGrupos(); const i = l.findIndex(([k]) => k === d.id); const j = i + Number(d.d);
    if (i < 0 || j < 0 || j >= l.length) return;
    const [a] = l.splice(i, 1); l.splice(j, 0, a);
    const u = {}; l.forEach(([k], n) => { u[`grupos/${k}/orden`] = n + 1; }); sync.escribir(u);
  },
  'grupo-renombrar-si'(d) { ui.renombrarGrupo = d.id; delete ui.borradores['grupo-nombre']; },
  'grupo-renombrar-no'() { ui.renombrarGrupo = null; delete ui.borradores['grupo-nombre']; },
  'grupo-renombrar'(d) {
    const nombre = ((ui.borradores['grupo-nombre'] ?? (E.grupos[d.id] || {}).nombre) || '').trim();
    if (!nombre) { aviso('Escribe el nombre del grupo'); return; }
    sync.escribir({ [`grupos/${d.id}/nombre`]: nombre }); ui.renombrarGrupo = null; delete ui.borradores['grupo-nombre'];
  },
  'grupo-borrar'(d) {
    ui.confirmar = null;
    const u = { [`grupos/${d.id}`]: null };
    for (const [cat, lista] of Object.entries(E.enciclopedia || {})) for (const [k, x] of Object.entries(lista || {})) if (x && x.grupo === d.id) u[`enciclopedia/${cat}/${k}/grupo`] = null;
    for (const [k, i] of Object.entries(imgs())) if (i && i.grupo === d.id) u[`imagenes/${k}/grupo`] = null;
    sync.escribir(u); aviso('Grupo borrado; sus entradas e imágenes quedaron sin grupo');
  },
  'ent-borrar'(d) { ui.confirmar = null; if (ui.editandoEnt && ui.editandoEnt.id === d.id) { limpiar('ent-', ['ent-cat', 'ent-grupo']); ui.editandoEnt = null; } sync.escribir({ [`enciclopedia/${d.cat}/${d.id}`]: null }); aviso('Entrada borrada'); },

  /* DM: banco de PNJ */
  'pl-nuevo'() { cargarPlantilla('nuevo'); render(); const f = $('#form-plantilla'); if (f) f.scrollIntoView({ block: 'start' }); const n = $('#pl-nombre'); if (n) n.focus({ preventScroll: true }); },
  'pl-editar'(d) { cargarPlantilla(d.id); render(); const f = $('#form-plantilla'); if (f) f.scrollIntoView({ block: 'start' }); },
  'pl-duplicar'(d) { cargarPlantilla(d.id, true); render(); const f = $('#form-plantilla'); if (f) f.scrollIntoView({ block: 'start' }); aviso('Cambia lo que quieras y guárdala como plantilla nueva'); },
  'pl-cancelar'() { ui.editandoPl = null; limpiar('pl-', PL_PERSISTE); },
  'pl-guardar'() {
    const b = ui.borradores;
    const g = (k) => String(b['pl-' + k] ?? '').trim();
    const nombre = g('nombre');
    if (!nombre) { aviso('Ponle nombre a la plantilla'); $('#pl-nombre').focus(); return; }
    const nuevo = !ui.editandoPl || ui.editandoPl === 'nuevo';
    const global = (b['pl-donde'] || 'campana') === 'global';
    const viejo = nuevo ? null : ui.editandoPl;
    const previo = nuevo ? {} : plDe(viejo) || {};
    // Si cambió de lugar (campaña ↔ genérico) queda con un id nuevo y se borra del lugar anterior
    const id = !nuevo && esGlobal(viejo) === global ? viejo : (global ? 'g_' : '') + nuevoId('pl');
    const num = (k) => { const v = parseInt(g(k), 10); return Number.isFinite(v) ? v : ''; };
    const t = {
      nombre, grupo: g('grupo'), tipo: g('tipo') || 'enemigo', img: g('img') === '__actual__' ? (previo.img || '') : g('img') === '__nueva__' ? (ui.plFotoNueva || '') : g('img'), vd: g('vd'), desc: g('desc'),
      ca: num('ca'), caNota: g('caNota'), pv: num('pv') || promedio(g('dadosPv')) || '', dadosPv: g('dadosPv'), velocidad: g('velocidad'), ini: g('ini'),
      atributos: Object.fromEntries(ATRIBUTOS.map((a) => { const v = parseInt(b['pl-atr-' + a], 10); return [a, Number.isFinite(v) ? v : '']; })),
      otros: lineas(g('otros')), ataques: textoALista('ataques', g('ataques')), rasgos: textoALista('rasgos', g('rasgos')), acciones: textoALista('rasgos', g('acciones')),
      notas: g('notas'), orden: previo.orden || Date.now(),
    };
    if (t.ini && /^\d/.test(t.ini)) t.ini = '+' + t.ini; // "2" → "+2"
    if (previo.fotoRevisar && g('img') === '__actual__') t.fotoRevisar = true; // sigue por revisar si no se tocó la foto
    if (!global && /^data:image\//.test(t.img) && g('img') === '__nueva__') { // foto subida en el formulario → Biblioteca de la campaña
      sync.escribir({ [`imagenes/rp${id}`]: conGrupoImg('rp' + id, { nombre: `Retrato de ${nombre}`, tipo: 'retrato', src: t.img, visible: false }) }); t.img = 'rp' + id;
    }
    ui.plFotoNueva = '';
    // Lo genérico lleva su retrato adentro (las imágenes de la Biblioteca son de cada campaña)
    if (global && t.img && !/^data:image\//.test(t.img)) t.img = srcDe(t.img);
    if (!global && /^data:image\//.test(t.img)) { const u = {}; t.img = imgParaCampana(t.img, id, nombre, u); if (Object.keys(u).length) sync.escribir(u); }
    escribirBanco(id, t);
    if (viejo && viejo !== id) escribirBanco(viejo, null);
    ui.editandoPl = null; limpiar('pl-', PL_PERSISTE);
    if (t.grupo) { plegados.delete(`p:${t.grupo}`); ls.set('mesa-plegados', JSON.stringify([...plegados])); }
    aviso(nuevo ? `«${nombre}» quedó en el banco${global ? ' genérico' : ''}` : viejo !== id ? (global ? 'Plantilla guardada como genérica' : 'Plantilla guardada solo en esta campaña') : 'Plantilla guardada');
  },
  'pl-borrar'(d) {
    ui.confirmar = null;
    const t = plDe(d.id); if (!t) return;
    if (ui.editandoPl === d.id) { ui.editandoPl = null; limpiar('pl-', PL_PERSISTE); }
    escribirBanco(d.id, null); aviso(`«${t.nombre}» salió del banco${esGlobal(d.id) ? ' genérico (en todas las campañas)' : ''}; lo que ya está en escena se queda`);
  },
  'pl-ambito'(d) { ui.borradores['pl-ambito'] = d.a; },
  'pl-filtro-foto'(d) { ui.borradores['pl-foto'] = d.f; },
  'pl-vd-quitar'() { delete ui.borradores['pl-vd-min']; delete ui.borradores['pl-vd-max']; },
  'pl-vd-grupo'(d) { ui.borradores['pl-vd-max'] = d.max; delete ui.borradores['pl-vd-min']; aviso(`Banco filtrado: VD ${textoVd(+d.max)} o menos`); },
  'pl-dif'(d) { ui.borradores['pl-dif'] = d.d; },
  'pl-foto-ok'(d) { const t = plDe(d.id); if (!t) return; if (esGlobal(d.id)) syncG.escribir({ [`banco/${d.id}/fotoRevisar`]: null }); else sync.escribir({ [`banco/${d.id}/fotoRevisar`]: null }); aviso(`Foto de ${t.nombre} revisada`); },
  'pl-foto-quitar'(d) {
    ui.confirmar = null; const t = plDe(d.id); if (!t) return;
    const u = { [`banco/${d.id}/img`]: '', [`banco/${d.id}/fotoRevisar`]: null };
    if (esGlobal(d.id)) syncG.escribir(u); else { if (t.img === 'rp' + d.id) u[`imagenes/rp${d.id}`] = null; sync.escribir(u); }
    aviso(`${t.nombre} quedó sin foto`);
  },
  'lote-cancelar'() { ui.lote = null; },
  'lote-conectar'() {
    const l = (ui.lote || []).filter((f) => f.k && plDe(f.k)); if (!l.length) return;
    const hechos = new Set();
    for (const f of l) { if (hechos.has(f.k)) continue; hechos.add(f.k); ponerFotoPl(f.k, f.src, true); }
    ui.lote = null; ui.borradores['pl-foto'] = 'revisar';
    aviso(`${hechos.size} ${hechos.size === 1 ? 'foto conectada' : 'fotos conectadas'}: revísalas aquí y dales ✓`);
  },
  'ib-ambito'(d) { ui.borradores['ib-ambito'] = d.a; },
  'exportar-objetos'() { exportarObjetos(); },
  'ib-nuevo'() { cargarObjBanco('nuevo'); render(); const f = $('#form-objbanco'); if (f) f.scrollIntoView({ block: 'start' }); },
  'ib-editar'(d) { cargarObjBanco(d.id); render(); const f = $('#form-objbanco'); if (f) f.scrollIntoView({ block: 'start' }); },
  'ib-duplicar'(d) { cargarObjBanco(d.id, true); render(); const f = $('#form-objbanco'); if (f) f.scrollIntoView({ block: 'start' }); aviso('Cambia lo que quieras y guárdalo como objeto nuevo'); },
  'ib-cancelar'() { ui.editandoIb = null; limpiar('ib-', IB_PERSISTE); },
  'ib-guardar'() {
    const b = ui.borradores;
    const o = objetoDesdeForm('ib', null); if (!o) return;
    const nuevo = !ui.editandoIb || ui.editandoIb === 'nuevo';
    const global = (b['ib-donde'] || 'campana') === 'global';
    const viejo = nuevo ? null : ui.editandoIb;
    const previo = nuevo ? {} : objBancoDe(viejo) || {};
    const id = !nuevo && esGlobal(viejo) === global ? viejo : (global ? 'g_' : '') + nuevoId('ob');
    const t = { ...o, grupo: String(b['ib-grupo'] || '').trim(), orden: previo.orden || Date.now() };
    escribirObjBanco(id, t);
    if (viejo && viejo !== id) escribirObjBanco(viejo, null);
    ui.editandoIb = null; limpiar('ib-', IB_PERSISTE);
    if (t.grupo) { plegados.delete(`o:${t.grupo}`); ls.set('mesa-plegados', JSON.stringify([...plegados])); }
    aviso(nuevo ? `«${t.nombre}» quedó en el banco${global ? ' genérico' : ''}` : 'Objeto guardado');
  },
  'ib-borrar'(d) {
    ui.confirmar = null;
    const o = objBancoDe(d.id); if (!o) return;
    if (ui.editandoIb === d.id) { ui.editandoIb = null; limpiar('ib-', IB_PERSISTE); }
    escribirObjBanco(d.id, null); aviso(`«${o.nombre}» salió del banco${esGlobal(d.id) ? ' genérico (en todas las campañas)' : ''}; lo que ya tienen los personajes se queda`);
  },
  'ib-mover'(d) {
    const o = objBancoDe(d.id); if (!o) return;
    if (esGlobal(d.id)) { escribirObjBanco(nuevoId('ob'), { ...o, orden: Date.now() }); aviso(`«${o.nombre}» copiado a esta campaña (el genérico se queda)`); }
    else {
      escribirObjBanco('g_' + nuevoId('ob'), { ...o, orden: Date.now() }); escribirObjBanco(d.id, null);
      if (ui.editandoIb === d.id) { ui.editandoIb = null; limpiar('ib-', IB_PERSISTE); }
      aviso(`«${o.nombre}» ahora es genérico: está en todas las campañas`);
    }
  },
  'ib-dar'(d) {
    const pj = ui.borradores['ib-a-' + d.id] || (listaPj()[0] || [])[0];
    darObjeto(pj, d.id, 0, false);
  },
  // Campaña → genérico (se mueve); genérico → campaña (se copia, el genérico se queda)
  'pl-mover'(d) {
    const t = plDe(d.id); if (!t) return;
    if (esGlobal(d.id)) {
      const u = {}; const id = nuevoId('pl'); const x = { ...t, orden: Date.now() };
      x.img = imgParaCampana(t.img, d.id, t.nombre, u); u[`banco/${id}`] = x; sync.escribir(u);
      aviso(`«${t.nombre}» copiada a esta campaña (el genérico se queda)`);
    } else {
      const id = 'g_' + nuevoId('pl'); const x = { ...t, img: srcDe(t.img) || '', orden: Date.now() };
      escribirBanco(id, x); escribirBanco(d.id, null);
      if (ui.editandoPl === d.id) { ui.editandoPl = null; limpiar('pl-', PL_PERSISTE); }
      aviso(`«${t.nombre}» ahora es genérica: está en todas las campañas`);
    }
  },
  'pl-escena'(d) {
    const rapido = d.desde === 'rapido';
    const id = rapido ? (($('#pl-rapido') || {}).value || '') : d.id;
    const el = $(rapido ? '#pl-rapido-cant' : `#pl-cant-${id}`);
    ponerEnEscena(id, parseInt(el && el.value, 10) || 1);
    if (!rapido) delete ui.borradores['pl-cant-' + id];
  },
  'exportar-banco'() { exportarBanco(); },
  'cb-banco'() {
    const id = (($('#cbpl-sel') || {}).value || '');
    const el = $('#cbpl-cant');
    ponerEnEscena(id, parseInt(el && el.value, 10) || 1, 'cbpl', C().activo ? 'combate' : 'prep');
    delete ui.borradores['cbpl-cant'];
  },

  /* PNJ en escena: PV, ataques y tiradas */
  'pr-cant'(d) {
    const p = presencia(d.k); if (!p) return;
    const el = $('#pr-cant-' + d.k); const n = parseInt(el && el.value, 10);
    if (!n || n < 0) { aviso('Escribe una cantidad primero'); if (el) el.focus(); return; }
    const antes = pvPr(p);
    const dano = d.tipo === 'cura' ? Math.max(0, (+p.dano || 0) - n) : Math.min(+p.pvMax, (+p.dano || 0) + n);
    const u = { [`presencias/${d.k}/dano`]: dano };
    const despues = Math.max(0, +p.pvMax - dano);
    if (despues <= 0 && !p.derrotado) { u[`presencias/${d.k}/derrotado`] = true; if (!p.oculto) anotar(u, `${p.nombre} cae`); }
    if (despues > 0 && p.derrotado && d.tipo === 'cura') u[`presencias/${d.k}/derrotado`] = false;
    delete ui.borradores['pr-cant-' + d.k];
    sync.escribir(u);
    aviso(despues <= 0 ? `${p.nombre} cae (0 PV)` : `${p.nombre}: ${despues - antes > 0 ? '+' : '−'}${Math.abs(despues - antes)} PV → ${despues}/${p.pvMax}`);
  },
  'pr-oculto'(d) { const p = presencia(d.k); if (!p) return; const estaba = !!p.oculto; sync.escribir({ [`presencias/${d.k}/oculto`]: !estaba }); aviso(estaba ? `${p.nombre} ya se ve en la mesa` : `${p.nombre} quedó oculto en la mesa`); },
  'pr-atacar'(d) {
    const p = presencia(d.k); const a = p && (p.ataques || [])[+d.i]; if (!a) return;
    const bono = bonoNum(a.bono) ?? 0;
    const r = tirarD20(ui.modoTirada); const total = r.nat + bono;
    const extra = r.nat === 20 ? ' ¡Crítico!' : r.nat === 1 ? ' · 1 natural, falla' : '';
    const dados = r.dados.length > 1 ? `d20 [${r.dados.join(', ')}] con ${ui.modoTirada}` : `d20 [${r.nat}]`;
    registrar(`${p.nombre} · ${a.nombre}: ${total}${extra}`, `${dados} ${bono >= 0 ? '+' : '−'} ${Math.abs(bono)}${r.nat !== 1 ? ` · acierta contra CA ${total} o menos` : ''}`, r.nat === 20 ? 'critico' : r.nat === 1 ? 'pifia' : '');
  },
  'pr-dano-tirar'(d) {
    const p = presencia(d.k); const a = p && (p.ataques || [])[+d.i]; if (!a) return;
    const crit = !!d.crit; const r = tirarExpr(a.dano, crit); if (!r) { aviso('Ese daño no tiene dados'); return; }
    const tipoDano = tipoDeDano(a.dano);
    registrar(`${p.nombre} · ${a.nombre}: ${r.total} de daño${tipoDano ? ' ' + tipoDano : ''}${crit ? ' (crítico)' : ''}`, r.detalle, crit ? 'critico' : '', { total: r.total, k: d.k });
  },
  'modo-tirada'(d) { ui.modoTirada = d.m; },
  'tirada-libre'() {
    const el = $('#tl-expr'); const t = ((el && el.value) || '').trim();
    if (!t) { aviso('Escribe una tirada, por ejemplo 2d6 + 3'); if (el) el.focus(); return; }
    const r = tirarExpr(t); if (!r) { aviso('No entendí la tirada. Prueba con algo como 1d20 + 5'); return; }
    registrar(`${t}: ${r.total}`, r.detalle);
  },
  'tiradas-limpiar'() { ui.tiradas = []; },
  'tirar-pnj'() {
    const hechas = [];
    for (const [k, p] of porOrden(E.presencias)) {
      if (p.derrotado) continue;
      const m = modDe(p.ini); const v = tirarD20().nat + m;
      ui.borradores['ini-pr-' + k] = String(v); hechas.push(`${p.nombre} ${v}`);
    }
    if (hechas.length) registrar('Iniciativa de los PNJ', hechas.join(' · '));
  },

  /* combate compartido */
  'ja-modo'(d) { ui.borradores['ja-modo'] = d.m; },
  'ja-elegir'(d) { ui.borradores['ja-atq'] = String(d.i); for (const k of ['ja-golpe', 'ja-dano', 'ja-crit', 'ja-nat', 'ja-detalle']) delete ui.borradores[k]; },
  'ja-tirar-golpe'(d) {
    const b = ui.borradores; const id = d.id || ui.ver;
    if (d.i != null && b['ja-atq'] !== String(d.i)) { b['ja-atq'] = String(d.i); for (const k of ['ja-dano', 'ja-crit', 'ja-detalle']) delete b[k]; }
    const a = ataquesPj(id, true)[+(b['ja-atq'] ?? 0)]; const bono = a ? bonoNum(a.bono) : null; if (bono == null) return;
    const modo = b['ja-modo'] || 'normal'; const r = tirarD20(modo); const total = r.nat + bono;
    b['ja-golpe'] = String(total); b['ja-nat'] = r.nat;
    if (r.nat === 20) b['ja-crit'] = true; else delete b['ja-crit'];
    b['ja-detalle'] = `${a.nombre}: d20 ${r.dados.length > 1 ? `[${r.dados.join(', ')}] con ${modo}` : `[${r.nat}]`} ${bono >= 0 ? '+' : '−'} ${Math.abs(bono)} = ${total}${r.nat === 20 ? ' · ¡Crítico!' : r.nat === 1 ? ' · 1 natural' : ''}`;
    aviso(`${a.nombre}: ${total} para golpear${r.nat === 20 ? ' ¡Crítico!' : r.nat === 1 ? ' (1 natural)' : ''}`);
    animarD20(id, `${a.nombre} · Golpe`, r, bono, porQueAtaque(id, a, 'golpe'), modo);
  },
  'ja-tirar-dano'(d) {
    const b = ui.borradores; const id = d.id || ui.ver;
    if (d.i != null && b['ja-atq'] !== String(d.i)) { b['ja-atq'] = String(d.i); for (const k of ['ja-golpe', 'ja-nat', 'ja-crit', 'ja-detalle']) delete b[k]; }
    const a = ataquesPj(id, true)[+(b['ja-atq'] ?? 0)]; if (!a) return;
    const crit = !!d.crit || !!b['ja-crit']; const r = tirarExpr(a.dano, crit); if (!r) return;
    b['ja-dano'] = String(r.total); if (crit) b['ja-crit'] = true;
    const previo = b['ja-detalle'] && b['ja-detalle'].startsWith(a.nombre + ':') ? b['ja-detalle'].replace(/ · Daño .*$/, '') : `${a.nombre}:`;
    b['ja-detalle'] = `${previo} · Daño ${r.detalle} = ${r.total}${crit ? ' (crítico)' : ''}`;
    aviso(`${a.nombre}: ${r.total} de daño${crit ? ' (crítico)' : ''}`);
    animarExpr(id, `${a.nombre} · Daño${crit ? ' crítico' : ''}`, r, porQueAtaque(id, a, 'dano'), crit ? { nota: 'Crítico: se tiran el doble de dados; el modificador se suma una vez.' } : {});
  },
  'ja-enviar'(d) {
    const b = ui.borradores; const f = F(d.id);
    const sel = b['ja-atq'] ?? (ataquesPj(d.id, true).length ? '0' : 'otro');
    const a = sel === 'otro' ? null : ataquesPj(d.id, true)[+sel];
    let objetivos;
    if (a && a.salva) objetivos = porOrden(E.presencias).filter(([k, p]) => !p.oculto && !p.derrotado && ($('#jm-' + k) || {}).checked).map(([k]) => k);
    else { const o = ($('#ja-obj') || {}).value || ''; objetivos = presencia(o) ? [o] : []; }
    if (!objetivos.length) { aviso(a && a.salva ? 'Marca a quiénes alcanza' : 'Elige a quién atacas'); if ($('#ja-obj')) $('#ja-obj').focus(); return; }
    const nombreAtq = a ? a.nombre : (($('#ja-otro') || {}).value || '').trim() || 'Ataque';
    const golpe = parseInt(($('#ja-golpe') || {}).value, 10); const dano = parseInt(($('#ja-dano') || {}).value, 10);
    if (!Number.isFinite(golpe) && !Number.isFinite(dano) && !(a && a.salva)) { aviso('Escribe tu tirada para golpear o el daño'); $('#ja-golpe').focus(); return; }
    const critico = !!(($('#ja-crit') || {}).checked);
    const nat = b['ja-nat'] ? +b['ja-nat'] : critico ? 20 : '';
    const u = {};
    // Un conjuro con nivel gasta su espacio al enviarse; si es de concentración, la reemplaza
    if (a && a.conjuro) {
      const c = conjDe(d.id, a.conjuro) || {};
      if (a.nivel) {
        const n = a.nivelEsp; if (espDe(d.id, n) <= 0) { aviso(`No te quedan espacios de nivel ${n}`); return; }
        u[`personajes/${d.id}/estado/espacios/n${n}`] = espDe(d.id, n) - 1;
      }
      if (c.conc) u[`personajes/${d.id}/estado/concentra`] = c.nombre;
    }
    // En el registro de la mesa: la tirada del jugador, con sus números
    const nombresObj = objetivos.map((o) => (presencia(o) || {}).nombre).filter(Boolean).join(', ');
    anotar(u, `${f.nombre} ${a && a.salva ? `lanza ${nombreAtq} sobre ${nombresObj}` : `ataca a ${nombresObj} con ${nombreAtq}`}${Number.isFinite(golpe) ? `: ${golpe} para golpear${nat ? ` (d20 ${nat})` : ''}` : a && a.salva ? `: CD ${a.salva.cd} ${a.salva.attr}` : ''}${Number.isFinite(dano) ? `, ${dano} de daño` : ''}${critico ? ' ¡crítico!' : ''}`, 'pj');
    const reg = (Object.keys(u).find((k) => k.startsWith('combate/registro/') && u[k]) || '').split('/').pop(); // su línea del registro, por si el DM cambia el objetivo
    objetivos.forEach((obj, i) => {
      u[`combate/acciones/${nuevoId('a')}${i}`] = { ts: Date.now() + i, de: d.id, objetivo: obj, ataque: nombreAtq, golpe: Number.isFinite(golpe) ? golpe : '', nat, dano: Number.isFinite(dano) ? dano : '', tipoDano: a ? tipoDeDano(a.dano) : '', critico, ...(reg ? { reg } : {}), ...(a && a.salva ? { salva: a.salva } : {}), ...(a && a.conjuro ? { conjuro: true } : {}) };
    });
    sync.escribir(u);
    for (const k of ['ja-golpe', 'ja-dano', 'ja-crit', 'ja-nat', 'ja-detalle', 'ja-otro']) delete b[k];
    for (const k of Object.keys(b)) if (k.startsWith('jm-')) delete b[k];
    aviso(a && a.conjuro && a.nivel ? `Enviado al DM · gastaste un espacio de nivel ${a.nivelEsp}` : 'Enviado al DM');
  },
  /* libro de conjuros */
  'cj-lanzar'(d) {
    const c = conjDe(d.id, d.c); if (!c) return;
    const b = ui.borradores; const n = nivelConj(d.id, d.c, c);
    const contraEnemigos = !c.cura && (c.tirada || c.dano);
    if (C().activo && contraEnemigos) {
      // En combate se lanza desde el panel Atacar: el espacio se gasta al enviarlo al DM
      const i = ataquesPj(d.id, true).findIndex((x) => x.conjuro === d.c);
      if (i >= 0) { b['ja-atq'] = String(i); for (const k of ['ja-golpe', 'ja-dano', 'ja-crit', 'ja-nat', 'ja-detalle']) delete b[k]; }
      requestAnimationFrame(() => { const p = $('.combate-jugador'); if (p) p.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
      aviso('Elige a quién en el panel Atacar y envíalo al DM');
      return;
    }
    const u = {}; const partes = [];
    if (c.nivel) {
      if (espDe(d.id, n) <= 0) { aviso(`No te quedan espacios de nivel ${n}`); return; }
      u[`personajes/${d.id}/estado/espacios/n${n}`] = espDe(d.id, n) - 1; partes.push(`espacio de nivel ${n}`);
    }
    const previa = S(d.id).concentra;
    if (c.conc) { u[`personajes/${d.id}/estado/concentra`] = c.nombre; if (previa && previa !== c.nombre) partes.push(`dejas de concentrarte en ${previa}`); }
    const expr = exprConj(d.id, c, n); let res = '';
    if (expr) { const r = tirarExpr(expr); if (r) { res = `${c.cura ? 'Curación' : 'Daño'}: ${r.total}`; b['ja-detalle'] = `${c.nombre}: ${r.detalle} = ${r.total}`; if (c.cura && C().activo) { b['ja-cura-cant'] = String(r.total); ui.abiertos.add('cura'); } animarConjuro(d.id, c, r); } }
    if (Object.keys(u).length) sync.escribir(u);
    aviso(`Lanzas ${c.nombre}${partes.length ? ` (${partes.join(', ')})` : ''}${res ? ` · ${res}` : ''}`);
  },
  'cj-atacar'(d) {
    const i = ataquesPj(d.id, true).findIndex((x) => x.conjuro === d.c); if (i < 0) return;
    ACCIONES['ja-tirar-golpe']({ id: d.id, i: String(i) });
  },
  'cj-tirar'(d) {
    const c = conjDe(d.id, d.c); if (!c) return;
    const i = ataquesPj(d.id, true).findIndex((x) => x.conjuro === d.c);
    if (i >= 0 && C().activo) { ACCIONES['ja-tirar-dano']({ id: d.id, i: String(i) }); return; }
    const r = tirarExpr(exprConj(d.id, c, nivelConj(d.id, d.c, c))); if (!r) return;
    ui.borradores['ja-detalle'] = `${c.nombre}: ${r.detalle} = ${r.total}`;
    if (c.cura && C().activo) { ui.borradores['ja-cura-cant'] = String(r.total); ui.abiertos.add('cura'); }
    aviso(`${c.nombre}: ${r.total}${c.cura ? ' de curación' : ' de daño'}`);
    animarConjuro(d.id, c, r);
  },
  'cj-dar'(d) {
    if (!esDM()) return;
    const c = (catalogoConj || []).find((x) => x.nombre === d.n); if (!c) return;
    const { clases, ...copia } = c;
    escribirEstado(d.id, `libro/${nuevoId('cj')}`, { ...copia, orden: Date.now() });
    aviso(`${F(d.id).nombre} aprende ${c.nombre}`);
  },
  'cj-propio'(d) {
    if (!esDM()) return;
    const b = ui.borradores; const g = (k) => String(b[k] ?? '').trim();
    const nombre = g('cjp-nombre'); if (!nombre) { aviso('Ponle nombre al conjuro'); $('#cjp-nombre').focus(); return; }
    const [tiempo = '', alcance = '', duracion = ''] = g('cjp-meta').split('·').map((x) => x.trim());
    const nivel = Math.max(0, Math.min(9, parseInt(g('cjp-nivel'), 10) || 0));
    escribirEstado(d.id, `libro/${nuevoId('cj')}`, { nombre, nivel, escuela: 'Propio', ritual: false, tiempo, alcance, componentes: '', duracion, conc: !!b['cjp-conc'], texto: g('cjp-texto'), mejora: '', tirada: g('cjp-tirada'), salva: g('cjp-salva') || 'DES', dano: g('cjp-dano'), tipo: g('cjp-tipo'), cura: '', sumaMod: false, masNivel: '', mitad: false, propio: true, orden: Date.now() });
    for (const k of Object.keys(b)) if (k.startsWith('cjp-')) delete b[k];
    aviso(`${F(d.id).nombre} aprende ${nombre}`);
  },
  'cj-ajustar'(d) {
    if (!esDM()) return;
    const c = conjDe(d.id, d.c); if (!c) return;
    const v = (k) => (($(`#cja-${k}-${d.c}`) || {}).value || '').trim(); const ch = (k) => !!(($(`#cja-${k}-${d.c}`) || {}).checked);
    const dados = v('dano');
    escribirEstado(d.id, `libro/${d.c}`, { ...c, tirada: v('tir'), salva: v('sal') || 'DES', ...(c.cura ? { cura: dados } : { dano: dados }), tipo: v('tipo'), masNivel: v('mas'), mitad: ch('mitad'), sumaMod: ch('mod') });
    aviso('Conjuro ajustado');
  },
  'cj-quitar'(d) { if (!esDM()) return; ui.confirmar = null; const c = (S(d.id).libro || {})[d.c]; escribirEstado(d.id, `libro/${d.c}`, null); if (c) aviso(`${c.nombre} salió del libro`); },
  'cj-migrar'(d) {
    if (!esDM() || !catalogoConj) return;
    const f = F(d.id); const u = {}; const hechos = []; let i = 0;
    const tiene = new Set(libroDe(d.id).map(([, c]) => norm(c.nombre)));
    for (const x of [...(f.trucos || []).map((c) => ({ ...c, nivel: 0 })), ...(f.conjuros || [])]) {
      if (!x || !x.nombre || tiene.has(norm(x.nombre))) continue;
      const c = catalogoConj.find((y) => norm(y.nombre) === norm(x.nombre));
      let copia;
      if (c) { const { clases, ...resto } = c; copia = resto; } else copia = { nombre: x.nombre, nivel: +x.nivel || 0, escuela: 'Propio', ritual: false, tiempo: '', alcance: '', componentes: '', duracion: '', conc: false, texto: x.texto || '', mejora: '', tirada: '', salva: 'DES', dano: '', tipo: '', cura: '', sumaMod: false, masNivel: '', mitad: false, propio: true };
      u[`personajes/${d.id}/estado/libro/${nuevoId('cj')}${i++}`] = { ...copia, orden: Date.now() + i };
      hechos.push(x.nombre + (c ? '' : ' (propio)'));
    }
    u[`personajes/${d.id}/ficha/trucos`] = []; u[`personajes/${d.id}/ficha/conjuros`] = [];
    sync.escribir(u); aviso(hechos.length ? `Al libro: ${hechos.join(', ')}` : 'Ya estaban en el libro');
  },
  'acc-salva'(d) {
    const x = (C().acciones || {})[d.k]; if (!x || !x.salva) return;
    const p = presencia(x.objetivo);
    const el = $('#svd-' + d.k); const total = parseInt(el && el.value, 10);
    if (!Number.isFinite(total)) { aviso('Escribe el total de la salvación'); if (el) el.focus(); return; }
    ui.borradores['sv-' + d.k] = String(total);
    registrar(`${p ? p.nombre : '¿?'} · salvación de ${NOMBRE_SALVA[x.salva.attr]}: ${total}`, `contra CD ${x.salva.cd}`);
  },
  'inv-clase'(d) { ui.borradores[(d.p || 'inv') + '-clase'] = d.c; },
  'inv-modo'(d) { ui.borradores['inv-modo'] = d.m; },
  'inv-anadir'(d) {
    if (!esDM()) return;
    const b = ui.borradores;
    const o = objetoDesdeForm('inv', F(d.id).clase); if (!o) return;
    const equipado = o.clase !== 'objeto' && (b['inv-equipar'] ?? true);
    const x = { ...o, equipado, orden: Date.now() };
    const u = { [`personajes/${d.id}/estado/objetos/${nuevoId('o')}`]: x };
    if (equipado) Object.assign(u, desequiparIncompatibles(d.id, x));
    sync.escribir(u);
    if (b['inv-albanco']) { const g = b['inv-albanco-donde'] === 'global'; const t = { ...o, orden: Date.now() }; delete t.competente; escribirObjBanco((g ? 'g_' : '') + nuevoId('ob'), t); }
    for (const k of CAMPOS_FORM_OBJ) if (!['clase', 'arma', 'armadura', 'equipar'].includes(k)) delete b['inv-' + k];
    aviso(`${x.nombre} ${equipado ? 'equipado' : 'en la mochila'}${b['inv-albanco'] ? (b['inv-albanco-donde'] === 'global' ? ' y en el banco genérico' : ' y en el banco') : ''}`);
  },
  'inv-dar'(d) {
    if (!esDM()) return;
    const b = ui.borradores; const k = b['inv-banco'] || (listaObjBanco()[0] || [])[0];
    if (darObjeto(d.id, k, parseInt(b['inv-bcant'], 10) || 0, b['inv-equipar'] ?? true)) delete b['inv-bcant'];
  },
  'obj-equipar'(d) {
    if (!esDM()) return;
    const o = (S(d.id).objetos || {})[d.k]; if (!o) return;
    if (!o.equipado && o.clase === 'armadura' && tieneRasgo(F(d.id).rasgos, CAPARAZON)) { aviso('Su caparazón no le deja llevar armadura (el escudo sí)'); return; }
    const u = { [`personajes/${d.id}/estado/objetos/${d.k}/equipado`]: !o.equipado };
    if (!o.equipado) Object.assign(u, desequiparIncompatibles(d.id, o, d.k));
    const poniendo = !o.equipado; // se lee antes de escribir: en el modo demostración el objeto cambia al instante
    sync.escribir(u);
    const av = poniendo ? avisosArmadura(d.id, d.k) : []; if (av.length) aviso(`⚠ ${av[0]}`);
  },
  'obj-comp'(d) { if (!esDM()) return; const o = (S(d.id).objetos || {})[d.k]; if (o) escribirEstado(d.id, `objetos/${d.k}/competente`, !o.competente); },
  'obj-cant'(d) {
if (!esDM()) return;
        const o = (S(d.id).objetos || {})[d.k]; if (!o) return;
    const n = (+o.cantidad || 1) + +d.d;
    if (n <= 0) { ui.confirmar = `borrar-obj-${d.k}`; return; }
    escribirEstado(d.id, `objetos/${d.k}/cantidad`, n);
  },
  'obj-borrar'(d) { if (!esDM()) return; ui.confirmar = null; escribirEstado(d.id, `objetos/${d.k}`, null); },
  'inv-migrar'(d) {
if (!esDM()) return;
        const f = F(d.id); const u = {}; let n = 0; const base = Date.now();
    const armas = [...ARMAS].sort((a, b) => b.nombre.length - a.nombre.length);
    const armaduras = [...ARMADURAS].sort((a, b) => b.nombre.length - a.nombre.length);
    for (const linea of f.equipo || []) {
      const m = String(linea).match(/^\s*(\d+)\s*(?:x|×)?\s*(.*)$/i);
      const cant = m ? Math.max(1, +m[1]) : 1; const texto = (m ? m[2] : String(linea)).trim(); const t = norm(texto);
      const arma = armas.find((a) => t.startsWith(norm(a.nombre)));
      const armd = armaduras.find((a) => t.startsWith(norm(a.nombre)));
      let o;
      if (arma) o = { nombre: arma.nombre, clase: 'arma', cantidad: cant, equipado: false, magia: 0, ref: arma.nombre, dado: arma.dado, tipo: arma.tipo, dist: arma.dist, sutil: arma.sutil, ligera: arma.ligera, versatil: arma.versatil, arrojadiza: arma.arrojadiza, props: arma.props, maestria: arma.maestria, competente: competenteCon(f.clase, arma), extra: '' };
      else if (armd && armd.tipo === 'escudo') o = { nombre: 'Escudo', clase: 'escudo', cantidad: 1, equipado: false, magia: 0, ref: 'Escudo' };
      else if (armd) o = { nombre: armd.nombre, clase: 'armadura', cantidad: 1, equipado: false, magia: 0, ref: armd.nombre, base: armd.base, des: armd.des, tipoArm: armd.tipo, sigilo: !!armd.sigilo, fuerza: armd.fuerza || '' };
      else o = { nombre: texto || String(linea), clase: 'objeto', cantidad: cant, equipado: false, magia: 0, bonoCA: 0, nota: '' };
      o.orden = base + n;
      u[`personajes/${d.id}/estado/objetos/${nuevoId('o')}${n}`] = o; n++;
    }
    u[`personajes/${d.id}/ficha/equipo`] = [];
    sync.escribir(u);
    aviso(`${n} objeto${n === 1 ? '' : 's'} en la mochila. Equipa lo que lleve puesto.`);
  },
  'ja-cancelar'(d) { const x = (C().acciones || {})[d.k]; if (x && x.de === d.id) sync.escribir({ [`combate/acciones/${d.k}`]: null }); },
  'ja-curar'(d) {
    const obj = ($('#ja-cura-obj') || {}).value; const n = parseInt(($('#ja-cura-cant') || {}).value, 10);
    if (!obj || !tienePv(obj)) { aviso('Elige a quién curas'); return; }
    if (!n || n < 0) { aviso('Escribe cuántos PV'); $('#ja-cura-cant').focus(); return; }
    const antes = pvDe(obj); const v = Math.min(+F(obj).pvMax, antes + n);
    const u = { [`personajes/${obj}/estado/pv`]: v };
    anotar(u, `${F(d.id).nombre} cura a ${F(obj).nombre}`);
    delete ui.borradores['ja-cura-cant'];
    sync.escribir(u); aviso(`${F(obj).nombre}: +${v - antes} PV`);
  },
  'acc-aplicar'(d) {
    const x = (C().acciones || {})[d.k]; if (!x) return;
    const p = presencia(x.objetivo); const quien = F(x.de).nombre || 'Alguien'; const visto = nombreVisiblePr(x.objetivo);
    const u = { [`combate/acciones/${d.k}`]: null };
    if (!p) { sync.escribir(u); return; }
    const base = parseInt(($('#ad-' + d.k) || {}).value, 10);
    const n = Math.floor((Number.isFinite(base) ? base : 0) * +d.f);
    const dano = +p.pvMax > 0 ? Math.min(+p.pvMax, (+p.dano || 0) + n) : (+p.dano || 0) + n;
    u[`presencias/${x.objetivo}/dano`] = dano;
    const cae = +p.pvMax > 0 && +p.pvMax - dano <= 0;
    if (cae) u[`presencias/${x.objetivo}/derrotado`] = true;
    anotar(u, `${x.conjuro || x.salva ? `${x.ataque} de ${quien} alcanza a ${visto}` : `${quien} golpea a ${visto}`}${x.critico ? ' con un crítico' : ''}${cae ? ` y ${visto} cae` : ''}`);
    delete ui.borradores['ad-' + d.k]; delete ui.borradores['sv-' + d.k];
    sync.escribir(u);
    aviso(cae ? `${p.nombre} cae` : +p.pvMax > 0 ? `${p.nombre}: −${n} PV → ${Math.max(0, +p.pvMax - dano)}/${p.pvMax}` : `${p.nombre}: +${n} de daño`);
  },
  'acc-fallo'(d) {
    const x = (C().acciones || {})[d.k]; if (!x) return;
    const p = presencia(x.objetivo);
    const u = { [`combate/acciones/${d.k}`]: null };
    if (p) anotar(u, x.salva ? `${nombreVisiblePr(x.objetivo)} resiste ${x.ataque} de ${F(x.de).nombre || 'alguien'}` : `${F(x.de).nombre || 'Alguien'} falla contra ${nombreVisiblePr(x.objetivo)}`);
    delete ui.borradores['ad-' + d.k]; delete ui.borradores['sv-' + d.k];
    sync.escribir(u);
  },
  'tir-aplicar'(d) {
    const x = ui.tiradas.find((t) => t.id === d.t); if (!x || !x.aplicar) return;
    const pj = ($('#ap-' + d.t) || {}).value; if (!pj || !tienePv(pj)) { aviso('Elige a qué personaje'); return; }
    const n = Math.floor(x.aplicar.total * +d.f);
    const r = danoAPj(pj, n); const { u, v } = r;
    anotar(u, `${nombreVisiblePr(x.aplicar.k)} golpea a ${F(pj).nombre}${v <= 0 ? ` y ${F(pj).nombre} cae inconsciente` : ''}`);
    sync.escribir(u);
    x.aplicado = `${F(pj).nombre} (−${n})`;
    aviso(avisoDanoPj(pj, n, r));
  },
  /* creador de personajes */
  'cr-abrir'() { abrirCreador(false); window.scrollTo(0, 0); },
  'cr-abrir-dm'() { abrirCreador(true); window.scrollTo(0, 0); },
  'cr-salir'() { ui.cr = null; aviso('Tu personaje a medias queda guardado en este dispositivo'); window.scrollTo(0, 0); },
  'cr-descartar'() { ui.confirmar = null; ls.set('mesa-creador', ''); ui.cr = null; },
  'cr-especie'(d) { if (ui.cr.especie !== d.n) Object.assign(ui.cr, { especie: d.n, opcionEspecie: '', habEspecie: '' }); const fijas = habilidadesEspecie(); ui.cr.habilidades = ui.cr.habilidades.filter((h) => !fijas.includes(h)); guardarCr(); },
  'cr-opesp'(d) { ui.cr.opcionEspecie = d.n; if (!(habEspecieOpciones() || []).includes(ui.cr.habEspecie)) ui.cr.habEspecie = ''; guardarCr(); },
  'cr-clase'(d) { if (d.n !== 'Brujo' && (fePorId(ui.cr.id.fe) || {}).tipo) ui.cr.id.fe = ''; if (ui.cr.clase !== d.n) Object.assign(ui.cr, { clase: d.n, habilidades: [], trucos: [], conjuros: [], equipoClase: 'A' }); guardarCr(); },
  'cr-trasfondo'(d) {
    if (ui.cr.trasfondo === d.n) return;
    ui.cr.trasfondo = d.n; ui.cr.bono2 = ''; ui.cr.bono1 = ''; ui.cr.equipoTrasfondo = 'A';
    const fijas = habilidadesTrasfondo(); ui.cr.habilidades = ui.cr.habilidades.filter((h) => !fijas.includes(h));
    if (fijas.includes(ui.cr.habEspecie)) ui.cr.habEspecie = '';
    guardarCr();
  },
  'cr-atr'(d) {
    const b = ui.cr.base; const v = b[d.a] + +d.d; if (v < 8 || v > 15) return;
    const g = puntosGastados() - COSTE_PUNTOS[b[d.a]] + COSTE_PUNTOS[v]; if (g > 27) { aviso('No te alcanzan los puntos'); return; }
    b[d.a] = v; guardarCr();
  },
  'cr-sugerido'() { const c = crCla(); if (c && c.estandar) { ui.cr.base = { ...c.estandar }; guardarCr(); aviso('Reparto sugerido aplicado: ajústalo si quieres'); } },
  'cr-bonomodo'(d) { ui.cr.bonoModo = d.m; guardarCr(); },
  'cr-hab'(d) { const l = ui.cr.habilidades; const c = crCla(); const n = c ? c.habilidades.n : 0; const i = l.indexOf(d.h); if (i >= 0) l.splice(i, 1); else if (l.length < n) { l.push(d.h); if (ui.cr.habEspecie === d.h) ui.cr.habEspecie = ''; } guardarCr(); },
  'cr-elec'(d) { alternarEleccion(ui.cr.elec, eleccionesCr(), d.k, d.n); guardarCr(); },
  'sn-elec'(d) { const sn = ui.sn; if (!sn.elec) sn.elec = {}; const f = F(sn.id); alternarEleccion(sn.elec, eleccionesDeSubida(f, claseDeFicha(f), sn.a, sn.mejora, sn), d.k, d.n); guardarSn(); },
  'sn-subclase'(d) { const sn = ui.sn; if (sn.subclase === d.n) return; sn.subclase = d.n; for (const k of Object.keys(sn.elec || {})) if (/^(sub-|maniobras|bestia)/.test(k)) delete sn.elec[k]; sn.trucos = []; sn.conjuros = []; guardarSn(); },
  'cr-habesp'(d) { ui.cr.habEspecie = d.h; guardarCr(); },
  'cr-equipo'(d) { ui.cr[d.c] = d.l; guardarCr(); },
  'cr-truco'(d) { const l = ui.cr.trucos; const max = (lanzadorCr() || {}).trucos || 0; const i = l.indexOf(d.n); if (i >= 0) l.splice(i, 1); else if (l.length < max) l.push(d.n); guardarCr(); },
  'cr-conj'(d) { const l = ui.cr.conjuros; const i = l.indexOf(d.n); if (i >= 0) l.splice(i, 1); else if (l.length < nConjuros1()) l.push(d.n); guardarCr(); },
  'cr-copiar'() {
    const t = descripcionRetrato();
    const hecho = () => aviso('Descripción copiada: pégala en ChatGPT');
    try { navigator.clipboard.writeText(t).then(hecho, () => { const el = $('#cr-prompt'); if (el) { el.select(); document.execCommand('copy'); hecho(); } }); } catch (e) { const el = $('#cr-prompt'); if (el) { el.select(); document.execCommand('copy'); hecho(); } }
  },
  'cr-sin-retrato'() { ui.cr.retratoSrc = ''; guardarCr(); },
  'cr-fe'(d) { ui.cr.id.fe = ui.cr.id.fe === d.n ? '' : d.n; guardarCr(); },
  'fe-abrir'(d) { if (puedeVer(d.id)) { ui.feDe = d.id; window.scrollTo(0, 0); } },
  'fe-cerrar'() { ui.feDe = null; window.scrollTo(0, 0); },
  async 'fe-elegir'(d) {
    if (!puedeVer(d.id) || (d.n && !fePorId(d.n))) return;
    const x = fePorId(d.n); await sync.escribir({ [`personajes/${d.id}/ficha/fe`]: d.n || null }); ui.feDe = null; window.scrollTo(0, 0);
    aviso(x ? `${F(d.id).nombre} ${x.tipo ? 'tiene un pacto con' : 'le reza a'} ${x.nombre}` : 'Sin fe ni patrón');
  },
  'cr-color'(d) { ui.cr.id.color = d.c; guardarCr(); },
  'leer-mas'(d) { if (ui.abiertos.has(d.k)) ui.abiertos.delete(d.k); else ui.abiertos.add(d.k); },
  'cr-paso'(d) {
    const pasos = pasosCr(); const i = Math.min(ui.cr.paso, pasos.length - 1);
    if (+d.d > 0) { const f = faltaEnPaso(pasos[i][0]); if (f) { aviso(f); return; } }
    ui.cr.paso = Math.max(0, Math.min(pasos.length - 1, i + +d.d)); guardarCr();
    requestAnimationFrame(() => { const c = $('.creador'); if (c) window.scrollTo(0, Math.max(0, c.getBoundingClientRect().top + window.scrollY - 70)); });
  },
  'cr-ir'(d) { ui.cr.paso = +d.p; guardarCr(); },
  async 'cr-enviar'() {
    const faltas = pasosCr().map(([k]) => faltaEnPaso(k)).filter(Boolean); if (faltas.length) { aviso(faltas[0]); return; }
    const { ficha, estado } = construirPersonaje(); const cr = ui.cr;
    if (cr.dm) {
      if (!esDM()) return;
      const id = nuevoId('pj'); const u = {};
      if (cr.retratoSrc) { u[`imagenes/rt${id}`] = conGrupoImg('rt' + id, { nombre: `Retrato de ${ficha.nombre}`, tipo: 'retrato', src: cr.retratoSrc, visible: false }); ficha.retrato = 'rt' + id; }
      u[`personajes/${id}`] = { ficha, estado, dm: { secretos: secretosDePasado(cr.pa, ficha.objetivo) } };
      const nHist = entradasDePasado(u, cr.pa, ficha.nombre);
      await sync.escribir(u); avisarEspacio();
      ls.set('mesa-creador', ''); ui.cr = null; aviso(`${ficha.nombre} está en la mesa${nHist ? ` · ${nHist} entrada${nHist === 1 ? '' : 's'} de su pasado en la Historia (sin revelar)` : ''}`);
    } else {
      const id = cr.solicitud || nuevoId('pj');
      await sync.escribir({ [`solicitudes/${id}`]: { ts: Date.now(), ficha, estado, retratoSrc: cr.retratoSrc || '', rechazo: '', pasado: hayPasado(cr.pa) ? cr.pa : null } }); avisarEspacio();
      ui.desbloqueos[id] = ficha.pin; guardarDesbloqueos(); ls.set('mesa-solicitud', id);
      cr.solicitud = id; guardarCr(); ui.cr = null;
      aviso('Enviado al DM. Te avisamos aquí cuando lo apruebe.');
    }
    window.scrollTo(0, 0);
  },
  'sol-cancelar'() { const sid = ls.get('mesa-solicitud'); if (sid) sync.escribir({ [`solicitudes/${sid}`]: null }); ls.set('mesa-solicitud', ''); ui.confirmar = null; aviso('Solicitud cancelada (tu borrador sigue en este dispositivo)'); },
  'sol-aprobar'(d) {
    if (!esDM()) return;
    const s = (E.solicitudes || {})[d.k]; if (!s) return;
    let pin = s.ficha.pin; let nota = '';
    if (pinOcupado(pin, d.k) || listaPj().some(([k]) => k === d.k)) { pin = pinLibre(new Set([...listaPj().map(([, p]) => String(p.ficha.pin)), String((E.campana || {}).pinDM || ''), String((E.campana || {}).pinCampana || '')])); nota = ` Su PIN ya estaba en uso: el nuevo es ${pin}, pásaselo.`; }
    const u = { [`solicitudes/${d.k}`]: null };
    const ficha = { ...s.ficha, pin, retrato: '' };
    if (s.retratoSrc) { u[`imagenes/rt${d.k}`] = conGrupoImg('rt' + d.k, { nombre: `Retrato de ${ficha.nombre}`, tipo: 'retrato', src: s.retratoSrc, visible: false }); ficha.retrato = 'rt' + d.k; }
    u[`personajes/${d.k}`] = { ficha, estado: s.estado || { pv: ficha.pvMax }, dm: { secretos: secretosDePasado(s.pasado || {}, ficha.objetivo) } };
    const nHist = entradasDePasado(u, s.pasado, ficha.nombre);
    sync.escribir(u); aviso(`${ficha.nombre} ya está en la mesa.${nHist ? ` ${nHist} entrada${nHist === 1 ? '' : 's'} de su pasado en la Historia (sin revelar).` : ''}${nota}`);
  },
  'sol-cambios'(d) { if (!esDM()) return; const m = (($('#sol-motivo-' + d.k) || {}).value || '').trim() || 'Revisa tu personaje'; delete ui.borradores['sol-motivo-' + d.k]; sync.escribir({ [`solicitudes/${d.k}/rechazo`]: m }); aviso('Se lo pediste al jugador'); },
  'sol-borrar'(d) { if (!esDM()) return; ui.confirmar = null; sync.escribir({ [`solicitudes/${d.k}`]: null }); },
  'crop-especie'() {
    if (!esDM()) return; const b = ui.borradores; const g = (k) => String(b[k] ?? '').trim();
    const nombre = g('ce-nombre'); if (!nombre) { aviso('Ponle nombre a la especie'); return; }
    const rasgos = lineas(g('ce-rasgos')).map((l) => { const i = l.indexOf(':'); return i > 0 ? { nombre: l.slice(0, i).trim(), texto: l.slice(i + 1).trim() } : { nombre: l, texto: '' }; });
    const k = nuevoId('esp');
    const u = { [`creador/especies/${k}`]: { nombre, tipo: 'humanoide', tamano: g('ce-tamano') || 'Mediano', velocidad: g('ce-vel') || '9 m', descripcion: g('ce-desc'), resumen: g('ce-desc'), rasgos, opciones: [] } };
    if (g('ce-img')) u[`creador/img/e:p-${k}`] = g('ce-img');
    sync.escribir(u); for (const x of Object.keys(b)) if (x.startsWith('ce-')) delete b[x]; aviso(`Especie «${nombre}» lista en el creador`);
  },
  'crop-trasfondo'() {
    if (!esDM()) return; const b = ui.borradores; const g = (k) => String(b[k] ?? '').trim();
    const nombre = g('ct-nombre'); if (!nombre) { aviso('Ponle nombre al trasfondo'); return; }
    const atributos = ATRIBUTOS.filter((a) => b['ct-at-' + a]); if (atributos.length !== 3) { aviso('Marca exactamente 3 atributos'); return; }
    const habilidades = [g('ct-hab1'), g('ct-hab2')].filter(Boolean);
    const k = nuevoId('tra');
    const u = { [`creador/trasfondos/${k}`]: { nombre, atributos, habilidades, dote: g('ct-dote'), herramienta: g('ct-herr'), equipo: g('ct-equipo') ? [{ letra: 'A', texto: g('ct-equipo') }, { letra: 'B', texto: '50 po' }] : [{ letra: 'A', texto: '50 po' }], descripcion: g('ct-desc'), resumen: g('ct-desc') } };
    if (g('ct-img')) u[`creador/img/t:p-${k}`] = g('ct-img');
    sync.escribir(u); for (const x of Object.keys(b)) if (x.startsWith('ct-')) delete b[x]; aviso(`Trasfondo «${nombre}» listo en el creador`);
  },
  'crop-borrar'(d) { if (!esDM()) return; ui.confirmar = null; sync.escribir({ [`creador/${d.c}/${d.k}`]: null, [`creador/img/${d.c === 'especies' ? 'e' : 't'}:p-${d.k}`]: null }); },
  /* subir de nivel */
  'dm-pj'(d) { ui.dmPj = d.id; ui.pistaPara = null; },
  'sub-otorgar'(d) {
    if (!esDM()) return; const f = F(d.id);
    if (subidaDe(d.id)) { aviso(`${f.nombre} ya tiene una subida pendiente`); return; }
    if ((+f.nivel || 1) >= 20) { aviso(`${f.nombre} ya está en el nivel 20`); return; }
    sync.escribir({ [`personajes/${d.id}/subida`]: { a: (+f.nivel || 1) + 1, ts: Date.now(), estado: 'otorgada', rechazo: '' } });
    aviso(`${f.nombre} puede subir a nivel ${(+f.nivel || 1) + 1}: le aparece en su ficha`);
  },
  'sub-otorgar-todos'() {
    if (!esDM()) return; ui.confirmar = null; const u = {}; const nombres = [];
    for (const [id, p] of listaPj()) { if (p.subida || (+p.ficha.nivel || 1) >= 20) continue; u[`personajes/${id}/subida`] = { a: (+p.ficha.nivel || 1) + 1, ts: Date.now(), estado: 'otorgada', rechazo: '' }; nombres.push(p.ficha.nombre); }
    if (!nombres.length) { aviso('Nadie más puede subir ahora'); return; }
    sync.escribir(u); aviso(`Suben de nivel: ${nombres.join(', ')}`);
  },
  'sub-abrir'(d) { if (!puedeVer(d.id)) return; abrirSubida(d.id); window.scrollTo(0, 0); },
  /* subclase (DM) */
  'mae-abrir'(d) { if (!esDM()) return; if (ui.mae && ui.mae.id === d.id) { ui.mae = null; return; } ui.mae = { id: d.id, elec: { maestria: maestriasDe(F(d.id)) } }; },
  'mae-elec'(d) { if (!ui.mae) return; const f = F(ui.mae.id); alternarEleccion(ui.mae.elec, [eleccionMaestria(f, nMaestrias(f))], d.k, d.n); },
  'mae-cerrar'() { ui.mae = null; },
  'mae-guardar'(d) { if (!esDM() || !ui.mae) return; const f = F(d.id); const l = elegidas(ui.mae.elec, eleccionMaestria(f, nMaestrias(f))); sync.escribir({ [`personajes/${d.id}/ficha/maestrias`]: l.length ? l : null }); ui.mae = null; aviso(l.length ? `Maestría: ${l.join(', ')}` : 'Sin maestrías elegidas'); },
  'scl-abrir'(d) { if (!esDM()) return; if (ui.scl && ui.scl.id === d.id) { ui.scl = null; return; } const f = F(d.id); ui.scl = { id: d.id, sub: f.subclase || '', elec: {} }; cargarCreador(); cargarCatalogoConj(); },
  'scl-cerrar'() { ui.scl = null; },
  'scl-elegir'(d) { if (!ui.scl || ui.scl.sub === d.n) return; ui.scl.sub = d.n; ui.scl.elec = {}; },
  'scl-elec'(d) { const st = ui.scl; if (!st) return; const f = F(st.id); const c = claseDeFicha(f); const sc = subclaseDeNombre(c, st.sub); if (!sc) return; const actual = subclaseDeFicha(f, c); alternarEleccion(st.elec, eleccionesSubclase(actual && actual.nombre === sc.nombre ? f : { ...f, rasgos: (f.rasgos || []).filter((r) => !r.sub) }, sc, 1, nivelDe(f)), d.k, d.n); },
  async 'scl-dar'(d) {
    const st = ui.scl; if (!esDM() || !st) return;
    if ((!datosCreador || !catalogoConj) && !(await esperarDatos('scl:' + d.id, () => true))) return;
    if (ui.scl !== st) return; // cerró el panel mientras cargaba
    const u = darSubclase(d.id, ui.scl.sub, ui.scl.elec); if (!u) return;
    sync.escribir(u); aviso(`${F(d.id).nombre} ahora es ${ui.scl.sub}`); ui.scl = null;
  },
  'scl-quitar'(d) { if (!esDM()) return; ui.confirmar = null; const nombre = F(d.id).subclase; sync.escribir(quitarSubclase(d.id)); aviso(`${F(d.id).nombre} ya no tiene subclase (${nombre})`); ui.scl = null; },
  'sn-salir'() { guardarSn(); ui.sn = null; window.scrollTo(0, 0); },
  'sn-tirar'() {
    const sn = ui.sn; const c = claseDeFicha(F(sn.id)); const dado = c ? c.dado : 8;
    const r = 1 + Math.floor(Math.random() * dado); fijarDadoSubida(r);
    aviso(`d${dado}: ${r} → +${sn.pv} PV`);
    const mod = sn.pv - r; const piso = r + modAtr(sn.id, 'CON') + pvExtraPorNivel(F(sn.id).rasgos) < 1;
    animarTirada({ titulo: `PV del nivel ${sn.a}`, color: colorDe(sn.id), dados: [{ caras: dado, valor: r }], mod: piso ? 0 : mod, total: sn.pv, partes: piso ? [] : porQuePV(sn.id), nota: piso ? 'Siempre ganas al menos 1 PV.' : '' });
  },
  'sn-fisico'() {
    const sn = ui.sn; const c = claseDeFicha(F(sn.id)); const dado = c ? c.dado : 8;
    const v = parseInt(($('#sn-fisico') || {}).value, 10);
    // v es el total: dado + CON (+ extras como Aguante enano o Duro). Solo se revisa que sea posible.
    const suma = modAtr(sn.id, 'CON') + pvExtraPorNivel(F(sn.id).rasgos); const min = Math.max(1, 1 + suma); const max = Math.max(1, dado + suma);
    if (!(v >= min && v <= max)) { aviso(`Escribe el total, entre ${min} y ${max} (d${dado}${suma ? ` ${conSigno(suma)}` : ''})`); return; }
    delete ui.borradores['sn-fisico']; Object.assign(sn, { dado: '', pv: v, tirado: true, aMano: true }); guardarSn(); aviso(`+${sn.pv} PV`);
  },
  'sn-modo'(d) { ui.sn.mejora = { modo: d.m, a1: '', a2: '', dote: '', doteTexto: '' }; guardarSn(); },
  'sn-dote'(d) { const x = (datosCreador.dotes || []).find((y) => y.nombre === d.n); ui.sn.mejora.dote = d.n; ui.sn.mejora.a1 = ''; ui.sn.mejora.doteTexto = x ? x.texto : ''; guardarSn(); },
  'sn-truco'(d) { alternarConjSubida('trucos', d.n); },
  'sn-conj'(d) { alternarConjSubida('conjuros', d.n); },
  'sn-paso'(d) {
    const pasos = pasosSubida(); const i = Math.min(ui.sn.paso, pasos.length - 1);
    if (+d.d > 0) { const fa = faltaSubida(pasos[i][0]); if (fa) { aviso(fa); return; } }
    ui.sn.paso = Math.max(0, Math.min(pasos.length - 1, i + +d.d)); guardarSn();
    requestAnimationFrame(() => { const c = $('.subida'); if (c) window.scrollTo(0, Math.max(0, c.getBoundingClientRect().top + window.scrollY - 70)); });
  },
  'sn-ir'(d) { ui.sn.paso = +d.p; guardarSn(); },
  'sn-enviar'() {
    const sn = ui.sn; const pasos = pasosSubida(); const fa = pasos.map(([k]) => faltaSubida(k)).find(Boolean); if (fa) { aviso(fa); return; }
    const c = claseDeFicha(F(sn.id));
    const conSub = !!subclaseDeSubida(F(sn.id), c, sn.a, sn);
    const propuesta = { pv: sn.pv, dado: sn.dado, aMano: !!sn.aMano, subclase: sn.subclase || '', mejora: sn.mejora, elec: sn.elec || {}, trucos: sn.trucos, conjuros: sn.conjuros, rasgos: c ? rasgosDeNivel(c, sn.a, conSub).map((r) => ({ nombre: r.nombre, texto: r.texto })) : [] };
    if (esDM()) aplicarSubida(sn.id, propuesta);
    else { sync.escribir({ [`personajes/${sn.id}/subida/estado`]: 'enviada', [`personajes/${sn.id}/subida/propuesta`]: propuesta, [`personajes/${sn.id}/subida/rechazo`]: '' }); aviso('Enviado al DM para que lo revise'); }
    ls.set('mesa-subida-' + sn.id, ''); ui.sn = null; window.scrollTo(0, 0);
  },
  async 'sub-aprobar'(d) {
    const s = () => subidaDe(d.id); if (!esDM() || !s() || !s().propuesta) return;
    const faltaConj = () => !!(s() && s().propuesta && subclaseDeSubida(F(d.id), claseDeFicha(F(d.id)), s().a, s().propuesta));
    if ((!datosCreador || (!catalogoConj && faltaConj())) && !(await esperarDatos('sub:' + d.id, faltaConj))) return;
    if (esDM() && s() && s().propuesta) aplicarSubida(d.id, s().propuesta);
  },
  'sub-cambios'(d) { if (!esDM()) return; const m = (($('#sub-motivo-' + d.id) || {}).value || '').trim() || 'Revisa tu subida de nivel'; delete ui.borradores['sub-motivo-' + d.id]; sync.escribir({ [`personajes/${d.id}/subida/estado`]: 'cambios', [`personajes/${d.id}/subida/rechazo`]: m }); aviso('Se lo pediste al jugador'); },
  'sub-cancelar'(d) { if (!esDM()) return; ui.confirmar = null; sync.escribir({ [`personajes/${d.id}/subida`]: null }); aviso('Subida cancelada'); },
  /* criaturas: el DM escribe sus dados */
  'na-aplicar'(d) {
    const p = presencia(d.k); const a = p && (p.ataques || [])[+d.i]; if (!a) return;
    const pre = `na-${d.k}-${d.i}`; const pj = ($('#' + pre + '-obj') || {}).value;
    if (pj && pj.startsWith('ms:')) { danarMascota(d, p, a, pre, pj.slice(3)); return; }
    if (!pj || !tienePv(pj)) { aviso('Elige a quién ataca'); return; }
    const total = danoEscrito(pre, partesDano(a.dano)); if (total == null) return; const n = Math.floor(total * +d.f);
    const r = danoAPj(pj, n); const { u, v } = r;
    const golpe = golpeEscrito(pre); const bono = bonoNum(a.bono);
    anotar(u, `${nombreVisiblePr(d.k)} ${bono == null ? `alcanza a ${F(pj).nombre} con ${a.nombre}` : `golpea a ${F(pj).nombre}`}${v <= 0 ? ` y ${F(pj).nombre} cae inconsciente` : ''}`, 'pnj');
    sync.escribir(u);
    registrar(`${p.nombre} · ${a.nombre} → ${F(pj).nombre}: ${n} de daño`, `${Number.isFinite(golpe) ? `${golpe} para golpear · ` : ''}daño ${total}${+d.f < 1 ? ' · mitad' : ''}`);
    delete ui.borradores[pre + '-golpe']; delete ui.borradores[pre + '-dano'];
    aviso(avisoDanoPj(pj, n, r));
  },
  'na-falla'(d) {
    const p = presencia(d.k); const a = p && (p.ataques || [])[+d.i]; if (!a) return;
    const pre = `na-${d.k}-${d.i}`; const pj = ($('#' + pre + '-obj') || {}).value;
    const blanco = pj && pj.startsWith('ms:') ? (mascotaDe(pj.slice(3)) || {}).nombre : F(pj).nombre;
    const u = {}; anotar(u, bonoNum(a.bono) == null ? `${blanco || 'Alguien'} resiste ${a.nombre} de ${nombreVisiblePr(d.k)}` : `${nombreVisiblePr(d.k)} falla contra ${blanco || 'alguien'}`, 'pnj');
    if (Object.keys(u).length) sync.escribir(u);
    const golpe = golpeEscrito(pre);
    registrar(`${p.nombre} · ${a.nombre} → ${blanco || '¿?'}: falla`, Number.isFinite(golpe) ? `${golpe} para golpear` : '');
    delete ui.borradores[pre + '-golpe']; delete ui.borradores[pre + '-dano'];
  },
  /* mascotas */
  'ms-guardar'(d) {
    if (!esDM()) return; const b = ui.borradores; const g = (k) => String(b['ms-' + k] ?? '').trim();
    const nombre = g('nombre'); if (!nombre) { aviso('Ponle nombre a la mascota'); $('#ms-nombre').focus(); return; }
    const previa = mascotaDe(d.id) || {}; const num = (k) => { const v = parseInt(g(k), 10); return Number.isFinite(v) ? v : ''; };
    const pvMax = num('pvMax');
    const m = { ...previa, nombre, especie: g('especie'), img: g('img'), ca: num('ca'), pvMax, pv: previa.pvMax === pvMax && previa.pv != null ? Math.min(previa.pv, pvMax || 0) : pvMax, velocidad: g('velocidad'), ini: g('ini') && /^\d/.test(g('ini')) ? '+' + g('ini') : g('ini'), ataques: textoALista('ataques', g('ataques')), notas: g('notas'), plantilla: g('pl') || previa.plantilla || '' };
    sync.escribir({ [`personajes/${d.id}/mascota`]: m });
    ui.msEdit = null; for (const k of Object.keys(b)) if (k.startsWith('ms-')) delete b[k];
    aviso(`${F(d.id).nombre} tiene a ${nombre}`);
  },
  'ms-editar'(d) {
    const m = mascotaDe(d.id); if (!m) return; const b = ui.borradores;
    Object.assign(b, { 'ms-nombre': m.nombre, 'ms-especie': m.especie || '', 'ms-img': m.img || '', 'ms-ca': m.ca ?? '', 'ms-pvMax': m.pvMax ?? '', 'ms-velocidad': m.velocidad || '', 'ms-ini': m.ini || '', 'ms-ataques': listaATexto('ataques', m.ataques), 'ms-notas': m.notas || '' });
    ui.msEdit = d.id;
  },
  'ms-cancelar'() { ui.msEdit = null; for (const k of Object.keys(ui.borradores)) if (k.startsWith('ms-')) delete ui.borradores[k]; },
  'ms-quitar'(d) {
    if (!esDM()) return; ui.confirmar = null; const m = mascotaDe(d.id);
    const u = { [`personajes/${d.id}/mascota`]: null };
    for (const [pid, x] of Object.entries(C().participantes || {})) if (x.tipo === 'ms' && x.ref === d.id) u[`combate/participantes/${pid}`] = null;
    sync.escribir(u); if (m) aviso(`${m.nombre} ya no acompaña a ${F(d.id).nombre}`);
  },
  'ms-pv'(d) {
    if (!esDM()) return; const m = mascotaDe(d.id); if (!m) return;
    const el = $('#ms-cant-' + d.id); const n = parseInt(el && el.value, 10); if (!n) { aviso('Escribe una cantidad'); return; }
    const v = d.tipo === 'cura' ? Math.min(+m.pvMax, pvMasc(m) + n) : Math.max(0, pvMasc(m) - n);
    delete ui.borradores['ms-cant-' + d.id];
    sync.escribir({ [`personajes/${d.id}/mascota/pv`]: v }); aviso(`${m.nombre}: ${v}/${m.pvMax} PV`);
  },
  /* DM: ajustes */
  'copiar-enlace'() { copiarTexto(enlaceCampana(PARTIDA_ID)); },
  'aj-pc'() {
    const p = ($('#aj-pc').value || '').trim();
    if (!pin4(p)) { aviso('El PIN debe tener 4 números'); $('#aj-pc').focus(); return; }
    if (p === (E.campana || {}).pinDM) { aviso('Usa uno distinto al PIN del DM'); $('#aj-pc').focus(); return; }
    if (listaPj().some(([, q]) => q.ficha.pin === p)) { aviso('Ese PIN ya lo usa un personaje. Elige otro.'); $('#aj-pc').focus(); return; }
    ui.desbloqueos.campana = p; guardarDesbloqueos(); limpiar('aj-pc'); sync.escribir({ 'campana/pinCampana': p }); aviso('PIN de la campaña guardado');
  },
  'aj-pc-quitar'() { ui.confirmar = null; sync.escribir({ 'campana/pinCampana': '' }); aviso('La campaña ya no pide PIN'); },
  'aj-guardar'() {
    sync.escribir({ 'campana/nombre': ($('#aj-nombre').value || '').trim() || 'Mi campaña', 'campana/capitulo': ($('#aj-cap').value || '').trim() });
    limpiar('aj-'); aviso('Campaña guardada');
  },
  'aj-pin'() {
    const p1 = ($('#aj-pin').value || '').trim(); const p2 = ($('#aj-pin2').value || '').trim();
    if (!pin4(p1)) { aviso('El PIN debe tener 4 números'); $('#aj-pin').focus(); return; }
    if (p1 !== p2) { aviso('Los dos PIN no coinciden'); $('#aj-pin2').focus(); return; }
    if (listaPj().some(([, p]) => p.ficha.pin === p1)) { aviso('Ese PIN ya lo usa un personaje'); return; }
    if (p1 === (E.campana || {}).pinCampana) { aviso('Usa uno distinto al PIN de la campaña'); $('#aj-pin').focus(); return; }
    ui.desbloqueos.dm = p1; guardarDesbloqueos(); limpiar('aj-pin'); sync.escribir({ 'campana/pinDM': p1 }); aviso('PIN del DM cambiado');
  },
  async 'borrar-todo'() { ui.confirmar = null; ui.desbloqueos = {}; guardarDesbloqueos(); ui.yo = null; ui.ver = null; ls.set('mesa-yo', ''); ui.borradores = {}; await sync.reiniciar(); location.hash = 'mesa'; aviso('La campaña se borró'); },
};

// Importar y exportar fichas (.json)
const FORMATO = 'mesa-del-dm/personajes';
function pinLibre(usados) {
  for (let i = 0; i < 200; i++) { const p = String(1000 + Math.floor(Math.random() * 9000)); if (!usados.has(p)) return p; }
  return '0000';
}
async function importarFichas(file) {
  let datos;
  try { datos = JSON.parse(await file.text()); } catch (e) { aviso('Ese archivo no es un JSON válido'); return; }
  const lista = Array.isArray(datos) ? datos : datos && datos.personajes;
  if (!Array.isArray(lista) || !lista.length) { aviso('El archivo no trae personajes'); return; }
  const usados = new Set([...listaPj().map(([, p]) => String(p.ficha.pin)), String((E.campana || {}).pinDM || ''), String((E.campana || {}).pinCampana || '')]);
  const nombres = new Set(listaPj().map(([, p]) => norm(p.ficha.nombre)));
  const colores = listaPj().map(([, p]) => p.ficha.color);
  const u = {}; const creados = []; const saltados = []; const pinesNuevos = [];
  lista.forEach((x, i) => {
    const base = (x && x.ficha) || x || {};
    if (!base.nombre) return;
    if (nombres.has(norm(base.nombre))) { saltados.push(base.nombre); return; }
    const id = nuevoId('pj');
    const color = base.color || COLORES.find((c) => !colores.includes(c)) || COLORES[i % COLORES.length];
    colores.push(color);
    const ficha = { ...fichaVacia(color), ...base, color, retrato: '', orden: Date.now() + i };
    ficha.recursos = (ficha.recursos || []).map((r) => ({ ...r, id: r.id || claveSegura(norm(r.nombre).replace(/ /g, '-')), max: +r.max || 1 }));
    let pin = String(ficha.pin || '');
    if (!pin4(pin) || usados.has(pin)) { pin = pinLibre(usados); pinesNuevos.push(ficha.nombre); }
    ficha.pin = pin; usados.add(pin); nombres.add(norm(ficha.nombre));
    if (x.retratoSrc && /^data:image\//.test(x.retratoSrc)) { const rid = 'rt' + id; u[`imagenes/${rid}`] = conGrupoImg(rid, { nombre: `Retrato de ${ficha.nombre}`, tipo: 'retrato', src: x.retratoSrc, visible: false }); ficha.retrato = rid; }
    const pvMax = +ficha.pvMax || 0;
    u[`personajes/${id}`] = { ficha, estado: x.estado || { pv: pvMax, oro: 0, notas: '' }, dm: { secretos: x.secretos || '' } };
    creados.push(ficha.nombre);
  });
  if (!creados.length) { aviso(saltados.length ? `Ya existían: ${saltados.join(', ')}` : 'No se encontró ningún personaje con nombre'); return; }
  await sync.escribir(u);
  avisarEspacio();
  aviso(`Importados: ${creados.join(', ')}${saltados.length ? `. Ya existían: ${saltados.join(', ')}` : ''}${pinesNuevos.length ? '. Revisa sus PIN en cada tarjeta.' : ''}`);
}
function descargar(nombre, texto) {
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([texto], { type: 'application/json' }));
    a.download = nombre;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    return true;
  } catch (e) { aviso('Este navegador no dejó descargar el archivo'); return false; }
}
const slugCampana = () => norm((E.campana || {}).nombre || 'campana').replace(/[^a-z0-9]+/g, '-');

// Entradas de Historia en lote
const FORMATO_HISTORIA = 'mesa-del-dm/historia';
const SECCIONES_ALIAS = { mundo: 'mundo', 'el mundo': 'mundo', pnj: 'pnj', npc: 'pnj', npcs: 'pnj', personaje: 'pnj', personajes: 'pnj', 'personajes no jugadores': 'pnj', 'personaje no jugador': 'pnj', lugar: 'lugares', lugares: 'lugares', objeto: 'objetos', objetos: 'objetos', inscripcion: 'inscripciones', inscripciones: 'inscripciones', misterio: 'misterios', misterios: 'misterios' };
const comoLista = (v) => (Array.isArray(v) ? v.map((x) => String(x).trim()).filter(Boolean) : lineas(v));
const primero = (o, ...ks) => { for (const k of ks) if (o[k] != null && o[k] !== '') return o[k]; return ''; };

async function importarHistoria(file) {
  let datos;
  try { datos = JSON.parse(await file.text()); } catch (e) { aviso('Ese archivo no es un JSON válido'); return; }
  let lista = [];
  if (Array.isArray(datos)) lista = datos;
  else if (datos && Array.isArray(datos.entradas)) lista = datos.entradas;
  else if (datos && typeof datos === 'object') for (const [k, v] of Object.entries(datos)) if (Array.isArray(v) && SECCIONES_ALIAS[norm(k)]) lista.push(...v.map((x) => ({ seccion: k, ...x })));
  if (!lista.length) { aviso('El archivo no trae entradas'); return; }
  const enc = E.enciclopedia || {};
  const u = {}; let nuevas = 0, actualizadas = 0, conImagen = 0, pendientes = 0; const malas = [];
  // grupos por nombre: usa los que existen y crea los que falten
  const gruposPorNombre = new Map(listaGrupos().map(([k, g]) => [norm(g.nombre), k]));
  let ordenGrupo = Math.max(0, ...listaGrupos().map(([, g]) => g.orden || 0));
  const grupoPorNombre = (n) => {
    const nn = norm(n); if (!nn) return '';
    if (!gruposPorNombre.has(nn)) { const k = nuevoId('gr'); gruposPorNombre.set(nn, k); u[`grupos/${k}`] = { nombre: String(n).trim(), orden: ++ordenGrupo }; }
    return gruposPorNombre.get(nn);
  };
  const imagenPorNombre = (n) => (Object.entries(imgs()).find(([, i]) => norm(i.nombre) === norm(n)) || [])[0] || '';
  lista.forEach((x, i) => {
    const cat = SECCIONES_ALIAS[norm(x.seccion || x.section || x.categoria || '')];
    const titulo = String(primero(x, 'titulo', 'nombre', 'title', 'texto_inscripcion')).trim();
    if (!cat || !titulo) { malas.push(titulo || `fila ${i + 1}`); return; }
    const nombreImg = String(primero(x, 'imagen', 'image', 'img')).trim();
    const img = nombreImg ? imagenPorNombre(nombreImg) : '';
    const ent = cat === 'misterios'
      ? { titulo, resuelto: !!x.resuelto }
      : { titulo, sub: String(primero(x, 'sub', 'subtitulo', 'rol', 'estado', 'lugar', 'detalle')), texto: String(primero(x, 'texto', 'descripcion', 'description')), visto: comoLista(x.visto || x.vimos || []), dicho: comoLista(x.dicho || x.dijeron || []), misterio: String(primero(x, 'misterio', 'por_descubrir', 'porDescubrir')), ...(cat === 'mundo' ? { tipo: ['hecho', 'dicho', 'misterio'].includes(x.tipo) ? x.tipo : 'hecho' } : {}) };
    const notas = String(primero(x, 'notasDM', 'notas_dm', 'notasDm', 'notas_del_dm')).trim();
    if (notas) ent.notasDM = notas;
    const nombreGrupo = String(primero(x, 'grupo', 'arco', 'capitulo', 'campana')).trim();
    if (nombreGrupo) ent.grupo = grupoPorNombre(nombreGrupo);
    if (cat !== 'misterios') { if (img) { ent.img = img; conImagen++; } else if (nombreImg) { ent.imgPendiente = nombreImg; pendientes++; } }
    const revelada = x.revelada === true || x.oculto === false;
    const existe = Object.entries(enc[cat] || {}).find(([, y]) => norm(y.titulo) === norm(titulo));
    if (existe) {
      const [id, prev] = existe;
      u[`enciclopedia/${cat}/${id}`] = { ...prev, ...ent, img: ent.img || prev.img || '', oculto: revelada ? false : !!prev.oculto, orden: prev.orden || Date.now() + i };
      if (!ent.imgPendiente && !prev.img && prev.imgPendiente) u[`enciclopedia/${cat}/${id}`].imgPendiente = prev.imgPendiente;
      actualizadas++;
    } else {
      u[`enciclopedia/${cat}/${nuevoId(cat.slice(0, 2))}`] = { img: '', ...ent, oculto: !revelada, orden: Date.now() + i };
      nuevas++;
    }
  });
  if (!nuevas && !actualizadas) { aviso('No se reconoció ninguna entrada. Revisa la «seccion» y el «titulo» de cada una.'); return; }
  await sync.escribir(u);
  const partes = [`${nuevas} nueva${nuevas === 1 ? '' : 's'}`];
  if (actualizadas) partes.push(`${actualizadas} actualizada${actualizadas === 1 ? '' : 's'}`);
  if (pendientes) partes.push(`${pendientes} esperando imagen`);
  if (malas.length) partes.push(`${malas.length} sin sección o título`);
  aviso(`Entradas importadas: ${partes.join(', ')}`);
}

function exportarHistoria() {
  const entradas = [];
  for (const cat of Object.keys(CATEGORIAS)) for (const [, x] of porOrden((E.enciclopedia || {})[cat])) {
    const e = { seccion: cat, titulo: x.titulo };
    if (cat === 'misterios') e.resuelto = !!x.resuelto;
    else Object.assign(e, { sub: x.sub || '', texto: x.texto || '', visto: x.visto || [], dicho: x.dicho || [], misterio: x.misterio || '', imagen: (imgs()[x.img] || {}).nombre || x.imgPendiente || '', ...(cat === 'mundo' ? { tipo: x.tipo || 'hecho' } : {}) });
    if (x.notasDM) e.notasDM = x.notasDM;
    if (grupoDe(x)) e.grupo = E.grupos[x.grupo].nombre;
    e.revelada = !x.oculto;
    entradas.push(e);
  }
  if (descargar(`historia-${slugCampana()}.json`, JSON.stringify({ formato: FORMATO_HISTORIA, version: 1, entradas }, null, 2))) aviso('Entradas exportadas');
}

function exportarFichas() {
  const personajes = listaPj().map(([id, p]) => ({ ficha: p.ficha, estado: p.estado || {}, secretos: secretosDe(id), retratoSrc: srcDe(p.ficha.retrato) || undefined }));
  const texto = JSON.stringify({ formato: FORMATO, version: 1, campana: (E.campana || {}).nombre || '', personajes }, null, 2);
  if (descargar(`personajes-${slugCampana()}.json`, texto)) aviso('Fichas exportadas');
}

/* ---------- Banco de PNJ: tiradas, copias, importar y exportar ---------- */
function registrar(texto, detalle = '', clase = '', aplicar = null) {
  ui.tiradas.unshift({ id: nuevoId('t'), texto, detalle, clase, ts: Date.now(), aplicar });
  ui.tiradas = ui.tiradas.slice(0, 12);
  aviso(texto);
}

// Nombres para n copias: «Bandido» si es el único; si no, «Bandido 1», «Bandido 2»… siguiendo los que ya estén en escena
function nombresCopias(base, n) {
  const re = new RegExp('^' + norm(base).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?: (\\d+))?$');
  let max = 0; let hay = false;
  for (const p of Object.values(E.presencias || {})) { const m = norm(p.nombre).match(re); if (m) { hay = true; max = Math.max(max, m[1] ? +m[1] : 1); } }
  if (!hay && n === 1) return [base];
  return Array.from({ length: n }, (_, i) => `${base} ${max + i + 1}`);
}

// modo: 'escena' (según la casilla de combate), 'prep' (deja su iniciativa tirada en Preparar combate) o 'combate' (entran al combate en curso)
function ponerEnEscena(tid, cant, pre = 'pl', modo = 'escena') {
  const t = plDe(tid);
  if (!t) { aviso('Elige una plantilla del banco'); return; }
  cant = Math.max(1, Math.min(20, cant || 1));
  const b = ui.borradores;
  const oculto = !!b[pre + '-opt-oculto'];
  const tirarPv = !!b[pre + '-opt-tirarpv'] && !!t.dadosPv;
  const alCombate = !!C().activo && modo === 'combate';
  const mod = modDe(t.ini);
  const ini = parseInt(b[pre + '-ini'], 10); // total, con el modificador ya sumado
  if (alCombate && !Number.isFinite(ini)) { aviso(`Escribe la iniciativa total (d20 ${conSigno(mod)})`); const el = $('#' + pre + '-ini'); if (el) el.focus(); return; }
  const u = {}; const base = Date.now(); const inis = [];
  const img = imgParaCampana(t.img, tid, t.nombre, u); // un genérico deja su retrato en esta campaña una vez
  nombresCopias(t.nombre, cant).forEach((nombre, i) => {
    let pvMax = +t.pv || 0;
    if (tirarPv) { const r = tirarExpr(t.dadosPv); if (r) pvMax = Math.max(1, r.total); }
    const k = nuevoId('pr') + i;
    u[`presencias/${k}`] = { nombre, tipo: t.tipo || 'enemigo', img, dano: 0, derrotado: false, orden: base + i, plantilla: tid, pvMax: pvMax || '', ca: t.ca ?? '', ini: t.ini || '', ataques: (t.ataques || []).map((a) => ({ nombre: a.nombre || '', bono: a.bono || '', dano: a.dano || '' })), oculto };
    if (alCombate) { u[`combate/participantes/${nuevoId('c')}${i}`] = { tipo: 'pr', ref: k, nombre, ini, desempate: mod }; inis.push(`${nombre} ${ini}`); }
    else if (modo === 'prep') { if (Number.isFinite(ini)) b['ini-pr-' + k] = String(ini); b['cb-pr-' + k] = true; }
  });
  sync.escribir(u);
  if (inis.length) registrar(`Iniciativa: ${inis.join(' · ')}`, '');
  delete b[pre + '-ini'];
  aviso(`${cant === 1 ? `${t.nombre} está` : `${cant} × ${t.nombre} están`} en escena${oculto ? ' (ocultos en la mesa)' : ''}${alCombate ? ' y en el combate' : modo === 'prep' ? ', listos para el combate' : ''}`);
}

const FORMATO_BANCO = 'mesa-del-dm/banco';
function exportarBanco() {
  const plantillas = filtroAmbito('pl', listaBanco()).map(([, t]) => {
    const x = { ...t, retrato: (imgs()[t.img] || {}).nombre || '' };
    delete x.img; delete x.orden;
    return x;
  });
  if (descargar(`banco-pnj-${slugCampana()}.json`, JSON.stringify({ formato: FORMATO_BANCO, version: 1, plantillas }, null, 2))) aviso('Banco exportado');
}

async function importarBanco(file) {
  let datos;
  try { datos = JSON.parse(await file.text()); } catch (e) { aviso('Ese archivo no es un JSON válido'); return; }
  const lista = Array.isArray(datos) ? datos : datos && (datos.plantillas || datos.pnj || datos.monstruos);
  if (!Array.isArray(lista) || !lista.length) { aviso('El archivo no trae plantillas'); return; }
  const comoTexto = (v, campo) => (Array.isArray(v) ? (campo === 'otros' ? v.map(String) : v) : textoALista(campo === 'acciones' ? 'rasgos' : campo, String(v || '')));
  const imagenPorNombre = (n) => (Object.entries(imgs()).find(([, i]) => norm(i.nombre) === norm(n)) || [])[0] || '';
  const global = ui.borradores['pl-ambito'] === 'global'; // con el filtro en Genéricos, se importa a los genéricos
  const u = {}; let nuevas = 0, actualizadas = 0;
  lista.forEach((x, i) => {
    const nombre = String((x && (x.nombre || x.name)) || '').trim(); if (!nombre) return;
    const existe = listaBanco().filter(([k]) => esGlobal(k) === global).find(([, t]) => norm(t.nombre) === norm(nombre));
    const num = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : ''; };
    const t = {
      nombre, grupo: String(x.grupo || '').trim(), tipo: TIPOS_PRESENCIA[x.tipo] ? x.tipo : 'enemigo', vd: String(x.vd ?? ''), desc: String(x.desc || x.descripcion || ''),
      ca: num(x.ca), caNota: String(x.caNota || ''), dadosPv: String(x.dadosPv || ''), velocidad: String(x.velocidad || ''), ini: String(x.ini ?? x.iniciativa ?? ''),
      atributos: Object.fromEntries(ATRIBUTOS.map((a) => [a, num((x.atributos || {})[a])])),
      otros: Array.isArray(x.otros) ? x.otros.map(String) : lineas(x.otros), ataques: comoTexto(x.ataques, 'ataques'), rasgos: comoTexto(x.rasgos, 'rasgos'), acciones: comoTexto(x.acciones, 'acciones'),
      notas: String(x.notas || x.notasDM || ''),
    };
    t.pv = num(x.pv) || promedio(t.dadosPv) || '';
    const ret = String(x.retrato || x.imagen || '').trim();
    t.img = ret ? imagenPorNombre(ret) : '';
    if (global && t.img) t.img = srcDe(t.img);
    if (existe) { u[`banco/${existe[0]}`] = { ...existe[1], ...t, img: t.img || existe[1].img || '' }; actualizadas++; }
    else { u[`banco/${global ? 'g_' : ''}${nuevoId('pl')}${i}`] = { ...t, orden: Date.now() + i }; nuevas++; }
  });
  if (!nuevas && !actualizadas) { aviso('Ninguna plantilla tenía nombre'); return; }
  await (global ? syncG : sync).escribir(u);
  aviso(`Banco${global ? ' genérico' : ''}: ${nuevas} nueva${nuevas === 1 ? '' : 's'}${actualizadas ? `, ${actualizadas} actualizada${actualizadas === 1 ? '' : 's'}` : ''}`);
}

// Banco de objetos: exportar lo que se ve e importar (a la campaña o, con el filtro en Genéricos, a los genéricos)
const FORMATO_OBJETOS = 'mesa-del-dm/objetos';
function exportarObjetos() {
  const objetos = filtroAmbito('ib', listaObjBanco()).map(([, o]) => { const x = { ...o }; delete x.orden; return x; });
  if (descargar(`objetos-${slugCampana()}.json`, JSON.stringify({ formato: FORMATO_OBJETOS, version: 1, objetos }, null, 2))) aviso('Banco de objetos exportado');
}
// Un objeto importado: si es arma o armadura del SRD (por ref o por nombre) toma sus datos de equipo.js
function objetoImportado(x) {
  const txt = (v) => String(v ?? '').trim();
  const nombre = txt(x.nombre || x.name); if (!nombre) return null;
  const magia = Math.max(0, Math.min(5, parseInt(x.magia ?? x.bono, 10) || 0));
  const comun = { cantidad: Math.max(1, parseInt(x.cantidad, 10) || 1), desc: txt(x.desc || x.descripcion), nota: txt(x.nota || x.rareza), grupo: txt(x.grupo) };
  const buscar = (lista, k) => lista.find((a) => norm(a.nombre) === norm(k));
  let clase = ['arma', 'armadura', 'escudo', 'objeto'].includes(x.clase) ? x.clase : 'objeto';
  if (clase === 'arma') {
    const a = buscar(ARMAS, x.ref || x.base || nombre);
    if (a) return { nombre, propio: txt(x.propio), clase, ...comun, magia, ref: a.nombre, dado: a.dado, tipo: a.tipo, dist: a.dist, sutil: a.sutil, ligera: a.ligera, versatil: a.versatil, arrojadiza: a.arrojadiza, props: a.props, maestria: a.maestria, extra: txt(x.extra) };
    clase = 'objeto';
  }
  if (clase === 'armadura') {
    const a = buscar(ARMADURAS.filter((y) => y.tipo !== 'escudo'), x.ref || x.base || nombre);
    if (a) return { nombre, propio: txt(x.propio), clase, ...comun, cantidad: 1, magia, ref: a.nombre, base: a.base, des: a.des, tipoArm: a.tipo, sigilo: !!a.sigilo, fuerza: a.fuerza || '' };
    clase = 'objeto';
  }
  if (clase === 'escudo') return { nombre, propio: txt(x.propio), clase, ...comun, cantidad: 1, magia, ref: 'Escudo' };
  return { nombre, clase: 'objeto', ...comun, magia: 0, bonoCA: Math.max(0, Math.min(5, parseInt(x.bonoCA, 10) || 0)) };
}
async function importarObjetos(file) {
  let datos;
  try { datos = JSON.parse(await file.text()); } catch (e) { aviso('Ese archivo no es un JSON válido'); return; }
  const lista = Array.isArray(datos) ? datos : datos && (datos.objetos || datos.items);
  if (!Array.isArray(lista) || !lista.length) { aviso('El archivo no trae objetos'); return; }
  const global = ui.borradores['ib-ambito'] === 'global';
  const existentes = listaObjBanco().filter(([k]) => esGlobal(k) === global);
  const u = {}; let nuevos = 0, actualizados = 0; const base = Date.now();
  lista.forEach((x, i) => {
    const o = x && objetoImportado(x); if (!o) return;
    const existe = existentes.find(([, y]) => norm(y.nombre) === norm(o.nombre));
    if (existe) { u[`${global ? 'objetos' : 'bancoObjetos'}/${existe[0]}`] = { ...o, orden: existe[1].orden || base + i }; actualizados++; }
    else { u[`${global ? 'objetos' : 'bancoObjetos'}/${global ? 'g_' : ''}${nuevoId('ob')}${i}`] = { ...o, orden: base + i }; nuevos++; }
  });
  if (!nuevos && !actualizados) { aviso('Ningún objeto tenía nombre'); return; }
  await (global ? syncG : sync).escribir(u);
  aviso(`Objetos${global ? ' genéricos' : ''}: ${nuevos} nuevo${nuevos === 1 ? '' : 's'}${actualizados ? `, ${actualizados} actualizado${actualizados === 1 ? '' : 's'}` : ''}`);
}

// Reduce varias fotos (retrato cuadrado de 512 px) sin bloquear la pantalla
async function leerFotos(files) {
  const r = [];
  for (const f of files) {
    if (!/^image\//.test(f.type)) continue;
    try { r.push({ archivo: f.name, src: await comprimir(f, 'retrato') }); } catch (e) { /* se salta la que no se pudo leer */ }
  }
  return r;
}

const CAMBIOS = {
  async 'pl-lote'(t) {
    const files = [...(t.files || [])]; t.value = ''; if (!files.length) return;
    aviso(`Leyendo ${files.length} ${files.length === 1 ? 'foto' : 'fotos'}…`);
    const fotos = await leerFotos(files);
    if (!fotos.length) { aviso('No pude leer ninguna imagen'); return; }
    const lista = listaBanco();
    ui.lote = fotos.map((f) => { const k = emparejarFoto(f.archivo, lista); return { ...f, k, auto: !!k }; });
    const con = ui.lote.filter((f) => f.k).length;
    render(); const el = $('#lote-fotos'); if (el) el.scrollIntoView({ block: 'start' });
    aviso(`Encontré el PNJ de ${con} de ${fotos.length} ${fotos.length === 1 ? 'foto' : 'fotos'}`);
  },
  'lote-pnj'(t) { const f = (ui.lote || [])[+t.dataset.i]; if (!f) return; f.k = t.value; f.auto = false; render(); },
  async 'pl-foto'(t) {
    const file = t.files && t.files[0]; t.value = ''; if (!file) return;
    const [f] = await leerFotos([file]); if (!f) { aviso('Tiene que ser una imagen'); return; }
    const pl = plDe(t.dataset.id); ponerFotoPl(t.dataset.id, f.src, false); aviso(`Foto de ${pl ? pl.nombre : 'la plantilla'} lista`);
  },
  async 'pl-foto-form'(t) {
    const file = t.files && t.files[0]; t.value = ''; if (!file) return;
    const [f] = await leerFotos([file]); if (!f) { aviso('Tiene que ser una imagen'); return; }
    ui.plFotoNueva = f.src; ui.borradores['pl-img'] = '__nueva__'; render(); aviso('Foto lista: se guarda con la plantilla');
  },
  'ent-cat'() { render(); },
  redibujar() { render(); },
  // El DM pasa el ataque de un jugador a otra criatura: se recalcula la sugerencia y se corrige su línea del registro
  'acc-objetivo'(t) {
    const k = t.dataset.k; const x = (C().acciones || {})[k]; const q = presencia(t.value); if (!esDM() || !x || !q || x.objetivo === t.value) return;
    const antes = (presencia(x.objetivo) || {}).nombre; const ahora = nombreVisiblePr(t.value);
    const u = { [`combate/acciones/${k}/objetivo`]: t.value };
    const linea = x.reg && (C().registro || {})[x.reg];
    if (linea && antes) {
      const [ini, fin] = x.salva ? [` ${x.ataque} sobre `, `: CD ${x.salva.cd} `] : [' ataca a ', ` con ${x.ataque}`];
      const i = linea.texto.indexOf(ini); const j = i < 0 ? -1 : linea.texto.indexOf(fin, i + ini.length);
      if (j > 0) {
        const nombres = linea.texto.slice(i + ini.length, j).split(', '); const n = nombres.findIndex((y) => y === antes || y === 'Alguien oculto');
        if (n >= 0) { nombres[n] = ahora; u[`combate/registro/${x.reg}/texto`] = linea.texto.slice(0, i + ini.length) + nombres.join(', ') + linea.texto.slice(j); }
      }
    }
    delete ui.borradores['sv-' + k]; delete ui.borradores['svd-' + k]; // la salvación era de la otra criatura
    const de = F(x.de).nombre || 'el jugador'; sync.escribir(u); render(); aviso(`El ataque de ${de} va contra ${q.nombre}`);
  },
  'niebla-auto'(t) { const k = mapaActual(); if (k && nieblaDe(k)) sync.escribir({ [`nieblas/${k}/auto`]: t.checked }); },
  'gen-lugar'(t) { const g = genEstado(); if (!g.fuera) g.fuera = new Set(); if (t.checked) g.fuera.delete(t.dataset.k); else g.fuera.add(t.dataset.k); render(); },
  'gen-grupo'(t) { genEstado().grupoHist = t.value; },
  gen(t) {
    const g = genEstado(), k = t.dataset.gen;
    if (t.type === 'checkbox') { g.capas[k] = t.checked; genRedibujar(); return; }
    if (k === 'letra') { g.capas.letra = t.value; genRedibujar(); return; }
    g.P[k] = k === 'km' ? vToKm(+t.value) : k === 'forma' || k === 'tipo' ? t.value : +t.value;
    if (t.type === 'range') genGenerarPronto(); else genGenerar();
  },
  'gen-nuevo-tipo'(t) { genEstado().nuevoTipo = t.value; },
  'gen-nuevo-secreto'(t) { genEstado().nuevoSecreto = t.checked; },
  'gen-hist'(t) {
    const g = genEstado(), h = g.hist[+t.value], c = h && leerCodigo(h.c); if (!c) return;
    g.P = { ...GEN_DEF, ...c.P }; g.estilo = c.estilo; g.pila = []; g.renombres = {}; g.manos = []; g.quitados = []; g.origen = null; g.nombreEditado = false; genGenerar();
  },
  'est-poner'(t) {
    const x = t.dataset.s, id = t.value; t.value = ''; if (!ESTADOS[id] || !puedeEstados(x)) return;
    const ya = leerEstados(guardadosEst(x)).find((e) => e.id === id); // lo que ya había escrito a mano (p. ej. «Envenenada») conserva su clave
    if (ya && !ya.nivel) return;
    sync.escribir({ [`${rutaEstados(x)}/${ya ? ya.k : ESTADOS[id].nombre}`]: ESTADOS[id].niveles ? Math.min(6, (ya ? ya.nivel : 0) + 1) : true });
  },
  'ms-plantilla'(t) { const pl = plDe(t.value); if (!pl) return; const b = ui.borradores; const ui0 = {}; const img = imgParaCampana(pl.img, t.value, pl.nombre, ui0); if (Object.keys(ui0).length) sync.escribir(ui0); Object.assign(b, { 'ms-especie': pl.nombre, 'ms-img': img, 'ms-ca': pl.ca ?? '', 'ms-pvMax': pl.pv ?? '', 'ms-velocidad': pl.velocidad || '', 'ms-ini': pl.ini || '', 'ms-ataques': listaATexto('ataques', pl.ataques), 'ms-notas': (pl.rasgos || []).map((r) => `${r.nombre}: ${r.texto}`).join('\n') }); if (!b['ms-nombre']) b['ms-nombre'] = pl.nombre; render(); },
  'sn-mejora'(t) { if (!ui.sn) return; ui.sn.mejora[t.dataset.c] = t.value; if (ui.sn.mejora.a1 === ui.sn.mejora.a2) ui.sn.mejora.a2 = ''; guardarSn(); render(); },
  'cr-bono'(t) { if (!ui.cr) return; ui.cr[t.dataset.b] = t.value; if (ui.cr.bono1 === ui.cr.bono2) ui.cr.bono1 = ''; guardarCr(); render(); },
  async 'cr-retrato'(t) { const f = t.files && t.files[0]; t.value = ''; if (!f || !ui.cr) return; if (!/^image\//.test(f.type)) { aviso('Tiene que ser una imagen'); return; } try { ui.cr.retratoSrc = await comprimir(f, 'retrato'); guardarCr(); render(); aviso('Retrato listo'); } catch (e) { aviso('No se pudo leer la imagen'); } },
  'alf-pj'(t) { if (!esDM()) return; sync.escribir({ [`personajes/${t.dataset.id}/alfabeto`]: t.value || null }); },
  'cr-ilu'(t) { if (!esDM()) return; sync.escribir({ [`creador/img/${t.dataset.k}`]: t.value || null }); },
  'nivel-conj'(t) { ui.borradores['lz-' + t.dataset.c] = t.value; for (const k of ['ja-dano', 'ja-detalle']) delete ui.borradores[k]; render(); },
  moneda(t) { if (!esDM()) return; const v = Math.max(0, parseInt(t.value, 10) || 0); const u = { [`personajes/${t.dataset.id}/estado/monedas/${t.dataset.k}`]: v }; if (t.dataset.k === 'po') u[`personajes/${t.dataset.id}/estado/oro`] = v; sync.escribir(u); },
  ini(t) { const v = parseInt(t.value, 10); sync.escribir({ [`combate/participantes/${t.dataset.pid}/ini`]: Number.isFinite(v) ? v : '' }); },
  'ent-grupo-form'(t) { ui.borradores['ent-grupo'] = t.value; render(); if (t.value === '__nuevo') { const el = $('#ent-grupo-nuevo'); if (el) el.focus(); } },
  'img-grupo'(t) { sync.escribir({ [`imagenes/${t.dataset.id}/grupo`]: t.value || null }); },
  'ent-grupo'(t) { sync.escribir({ [`enciclopedia/${t.dataset.cat}/${t.dataset.id}/grupo`]: t.value || null }); },
  amb(t) { sync.escribir({ [`ambiente/${t.dataset.campo}`]: t.value }); },
  async importar(t) { const f = t.files && t.files[0]; t.value = ''; if (f) await importarFichas(f); },
  async 'importar-historia'(t) { const f = t.files && t.files[0]; t.value = ''; if (f) await importarHistoria(f); },
  async 'importar-banco'(t) { const f = t.files && t.files[0]; t.value = ''; if (f) await importarBanco(f); },
  async 'importar-objetos'(t) { const f = t.files && t.files[0]; t.value = ''; if (f) await importarObjetos(f); },
};

// Ejecuta una acción y vuelve a dibujar al final, para que los formularios se limpien
// aunque la escritura haya redibujado antes de borrar el borrador.
function ejecutar(fn, datos) {
  let r;
  try { r = fn(datos); } finally { if (!(r && typeof r.then === 'function')) render(); }
  if (r && typeof r.then === 'function') r.finally(() => render());
}

document.addEventListener('click', (ev) => {
  const sm = ev.target.closest('summary'); const en = sm && sm.parentElement;
  if (en && (en.dataset.abrir || '').startsWith('en:')) { if (en.open) ui.abiertos.delete(en.dataset.abrir); else ui.abiertos.add(en.dataset.abrir); }
  const b = ev.target.closest('[data-accion]');
  if (!b) { if (ev.target.id === 'capa') ACCIONES['cerrar-capa'](); return; }
  const fn = ACCIONES[b.dataset.accion];
  if (fn) { ev.preventDefault(); ejecutar(fn, { ...b.dataset }); }
});
document.addEventListener('input', (ev) => {
  const t = ev.target;
  if (t.dataset && 'borrador' in t.dataset && t.id) ui.borradores[t.id] = t.value;
  if (t.dataset && t.dataset.gen && t.type === 'range') { const o = $('#gen-o-' + t.dataset.gen); if (o) o.textContent = genSalida(t.dataset.gen, +t.value); }
  if (t.dataset && 'atqPnj' in t.dataset) actualizarAtaquePnj(t);
  if (t.id === 'ins-txt' || t.id === 'ins-color') { const p = $('#ins-previa'); if (p) p.innerHTML = previaInscripcion(); }
  if (t.id === 'gen-nombre' && ui.gen) { ui.gen.nombre = t.value; ui.gen.nombreEditado = true; }
  if (t.dataset && t.dataset.cr && ui.cr) { const [g, k] = t.dataset.cr.split('.'); ui.cr[g][k] = t.value; guardarCr(); clearTimeout(render.c); render.c = setTimeout(render, 350); }
  if (t.id === 'ja-dano' && ui.borradores['ja-detalle']) ui.borradores['ja-detalle'] = ui.borradores['ja-detalle'].replace(/ · Daño .*$/, ''); // el detalle era de la tirada de la app
  if (t.id === 'ja-golpe') { delete ui.borradores['ja-nat']; delete ui.borradores['ja-detalle']; }
  if (t.dataset && 'filtro' in t.dataset) { clearTimeout(render.f); render.f = setTimeout(render, 160); }
  if (t.dataset && t.dataset.buscar) { ui.reglas[t.dataset.buscar].q = t.value; clearTimeout(render.t); render.t = setTimeout(render, 140); }
  if (t.dataset && t.dataset.notas) { clearTimeout(guardarNotas.t); guardarNotas.t = setTimeout(() => guardarNotas(t.dataset.notas, t.value), 700); }
});
document.addEventListener('change', (ev) => {
  const t = ev.target;
  if (t.dataset && 'borrador' in t.dataset && t.id) ui.borradores[t.id] = t.value;
  if (t.dataset && 'borradorCheck' in t.dataset && t.id) ui.borradores[t.id] = t.checked;
  if (t.dataset && 'atqPnj' in t.dataset) actualizarAtaquePnj(t);
  if (t.dataset && t.dataset.cambio && CAMBIOS[t.dataset.cambio]) CAMBIOS[t.dataset.cambio](t);
});
document.addEventListener('toggle', (ev) => {
  const t = ev.target;
  if (t && t.dataset && (t.dataset.abrir || '').startsWith('en:')) return; // las criaturas se guardan con el clic del DM (abajo): la del turno se abre sola
  if (t && t.dataset && t.dataset.abrir) { if (t.open) ui.abiertos.add(t.dataset.abrir); else ui.abiertos.delete(t.dataset.abrir); return; }
  if (!t || !t.dataset || !t.dataset.plegar) return;
  if (t.open) plegados.delete(t.dataset.plegar); else plegados.add(t.dataset.plegar);
  ls.set('mesa-plegados', JSON.stringify([...plegados]));
}, true);
function guardarNotas(id, valor) { escribirEstado(id, 'notas', valor); }
document.addEventListener('focusout', (ev) => {
  const t = ev.target;
  if (t.dataset && t.dataset.notas) { clearTimeout(guardarNotas.t); guardarNotas(t.dataset.notas, t.value); delete ui.borradores[t.id]; }
});
document.addEventListener('keydown', (ev) => {
  const t = ev.target;
  if (ev.key === 'Enter' && t.dataset && t.dataset.enter) { ev.preventDefault(); ejecutar(ACCIONES[t.dataset.enter], { ...t.dataset }); return; }
  if (ev.key === 'Escape' && !$('#capa').hidden) { ACCIONES['cerrar-capa'](); return; }
  const enPin = (E && !campanaAbierta()) || (['ficha', 'glifos'].includes(ui.ruta) && ui.ver && F(ui.ver).nombre && !puedeVer(ui.ver) && !ui.editandoPj) || (ui.ruta === 'dm' && (E.campana || {}).pinDM && !esDM());
  if (enPin && !/INPUT|TEXTAREA|SELECT/.test(t.tagName)) {
    if (/^\d$/.test(ev.key)) pinTecla(ev.key);
    else if (ev.key === 'Backspace') ACCIONES['pin-borrar']();
  }
});
window.addEventListener('hashchange', irA);

/* ================= INICIO: LISTA DE CAMPAÑAS ================= */
// Sin ?c= en el enlace se ve esta pantalla. No usa el estado de ninguna campaña.
const enlaceCampana = (id, h = '') => `${location.origin}${location.pathname}?c=${encodeURIComponent(id)}${h}`;
async function copiarTexto(t) {
  try { await navigator.clipboard.writeText(t); aviso('Enlace copiado'); }
  catch (e) { window.prompt('Copia este enlace:', t); }
}
function prepararInicio(titulo) {
  document.body.classList.add('inicio');
  $('#titulo-campana').textContent = 'Mesa del DM';
  $('#sub-capitulo').textContent = titulo || 'Campañas';
  document.title = 'Mesa del DM';
}
async function iniciarInicio() {
  prepararInicio();
  const v = $('#vista');
  v.innerHTML = '<section class="panel inicio-caja"><p class="tenue" style="margin:0">Buscando campañas…</p></section>';
  const r = await listarCampanas();
  let ultima = null; try { ultima = localStorage.getItem('mesa-ultima-campana'); } catch (e) { /* nada */ }
  const lista = r.campanas.slice().sort((a, b) => (b.id === ultima) - (a.id === ultima) || a.nombre.localeCompare(b.nombre, 'es'));
  v.innerHTML = `<div class="inicio-caja columna">
    ${r.error ? `<p class="aviso-fijo">${esc(r.error)}</p>` : r.modo === 'demo' ? '<p class="aviso-fijo">Modo de demostración: las campañas viven solo en este navegador.</p>' : ''}
    <section class="panel">
      <h2 class="panel-titulo">Elige la campaña</h2>
      <p class="tenue" style="margin:0 0 12px;font-size:15px">Cada campaña tiene su mesa, sus personajes y su PIN del DM por separado. Dentro, cada jugador abre su personaje con su PIN.</p>
      <ul class="campanas">${lista.map((c) => `<li class="campana-fila">
        <a class="campana-entrar" href="?c=${encodeURIComponent(c.id)}#mesa"><b>${esc(c.nombre)}</b>${c.capitulo ? `<small>${esc(c.capitulo)}</small>` : ''}${c.id === ultima ? '<span class="campana-ultima">La última que abriste</span>' : ''}${!c.configurada ? '<span class="campana-ultima">Falta el PIN del DM</span>' : ''}${c.conPin ? '<span class="campana-ultima">🔒 Pide PIN para entrar</span>' : ''}</a>
        <div class="fila campana-acc"><a class="btn btn-peq" href="?c=${encodeURIComponent(c.id)}#tv">Modo TV</a><button type="button" class="btn btn-peq" data-copiar="${esc(c.id)}">Copiar enlace</button><button type="button" class="btn btn-peq btn-peligro" data-eliminar="${esc(c.id)}">Eliminar</button></div>
        <div class="campana-borrar" id="borrar-${esc(c.id)}" hidden>
          <p><b>¿Eliminar «${esc(c.nombre)}» para siempre?</b> Se borran sus personajes, mapas, Historia, combates y PIN en todas las pantallas. No se puede deshacer. Los bancos genéricos de PNJ y objetos no se tocan.</p>
          ${c.configurada ? `<label class="etq" for="borrar-pin-${esc(c.id)}">PIN del DM de esta campaña</label><input class="campo" type="password" inputmode="numeric" maxlength="4" autocomplete="off" id="borrar-pin-${esc(c.id)}">` : `<label class="etq" for="borrar-pin-${esc(c.id)}">Escribe el nombre de la campaña para confirmar</label><input class="campo" autocomplete="off" id="borrar-pin-${esc(c.id)}" placeholder="${esc(c.nombre)}">`}
          <div class="fila"><button type="button" class="btn btn-peligro" data-eliminar-ya="${esc(c.id)}">Eliminar para siempre</button><button type="button" class="btn" data-eliminar-no="${esc(c.id)}">Cancelar</button></div>
        </div>
      </li>`).join('') || '<li class="tenue">Todavía no hay campañas. Crea la primera abajo.</li>'}</ul>
    </section>
    <section class="panel">
      <h2 class="panel-titulo">Nueva campaña</h2>
      <div class="columna" style="gap:10px">
        <div><label class="etq" for="ini-nombre">Nombre de la campaña</label><input class="campo" style="width:100%" id="ini-nombre" maxlength="60" autocomplete="off"></div>
        <div class="fila"><button type="button" class="btn btn-oro" id="ini-crear">Crear campaña</button></div>
        <p class="tenue" style="margin:0;font-size:14px">Al entrar, el DM pone su PIN. La campaña empieza vacía.</p>
      </div>
    </section>
  </div>`;
  v.querySelectorAll('[data-copiar]').forEach((b) => b.addEventListener('click', () => copiarTexto(enlaceCampana(b.dataset.copiar))));
  // Eliminar una campaña: pide el PIN del DM (o el nombre, si aún no tiene PIN) antes de borrarla para siempre
  const caja = (id) => document.getElementById('borrar-' + id);
  v.querySelectorAll('[data-eliminar]').forEach((b) => b.addEventListener('click', () => { const c = caja(b.dataset.eliminar); c.hidden = !c.hidden; if (!c.hidden) c.querySelector('input').focus(); }));
  v.querySelectorAll('[data-eliminar-no]').forEach((b) => b.addEventListener('click', () => { const c = caja(b.dataset.eliminarNo); c.hidden = true; c.querySelector('input').value = ''; }));
  v.querySelectorAll('[data-eliminar-ya]').forEach((b) => b.addEventListener('click', async () => {
    const id = b.dataset.eliminarYa, c = lista.find((x) => x.id === id), dato = (caja(id).querySelector('input').value || '').trim();
    if (!c) return;
    const ok = c.configurada ? dato === String(c.pinDM) : dato.toLowerCase() === String(c.nombre).trim().toLowerCase();
    if (!ok) { aviso(c.configurada ? 'Ese no es el PIN del DM de esta campaña' : 'Escribe el nombre tal cual para confirmar'); return; }
    b.disabled = true; b.textContent = 'Eliminando…';
    try {
      await eliminarCampana(id, r.modo);
      try { if (localStorage.getItem('mesa-ultima-campana') === id) localStorage.removeItem('mesa-ultima-campana'); } catch (e) { /* nada */ }
      aviso(`«${c.nombre}» se eliminó`); iniciarInicio();
    } catch (e) { console.error(e); aviso('No se pudo eliminar la campaña'); b.disabled = false; b.textContent = 'Eliminar para siempre'; }
  }));
  const crear = async () => {
    const nombre = ($('#ini-nombre').value || '').trim();
    if (!nombre) { aviso('Ponle un nombre a la campaña'); $('#ini-nombre').focus(); return; }
    const b = $('#ini-crear'); b.disabled = true; b.textContent = 'Creando…';
    try { const id = await crearCampana(nombre, r.modo); location.href = `?c=${encodeURIComponent(id)}#dm`; }
    catch (e) { console.error(e); aviso('No se pudo crear la campaña'); b.disabled = false; b.textContent = 'Crear campaña'; }
  };
  $('#ini-crear').addEventListener('click', crear);
  $('#ini-nombre').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { ev.preventDefault(); crear(); } });
}
function vistaNoExiste() {
  prepararInicio('Campaña no encontrada');
  $('#vista').innerHTML = `<section class="panel inicio-caja"><h2 class="panel-titulo">No encontré esa campaña</h2>
    <p style="margin:0 0 12px">El enlace pide la campaña «${esc(CAMPANA_PEDIDA || '')}», que no existe. Revisa el enlace o elige una de la lista.</p>
    <div class="fila"><a class="btn btn-oro" href="./">Ver campañas</a></div></section>`;
}

(async function iniciar() {
  if (!PARTIDA_ID) { if (CAMPANA_PEDIDA) vistaNoExiste(); else iniciarInicio(); return; }
  sync = await crearSync();
  if (sync.noExiste) { vistaNoExiste(); return; }
  try { localStorage.setItem('mesa-ultima-campana', PARTIDA_ID); } catch (e) { /* nada */ }
  sync.on((estado) => { E = estado; render(); });
  E = sync.estado;
  irA();
})();
