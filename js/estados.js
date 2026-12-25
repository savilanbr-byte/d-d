/* Estados oficiales (SRD 5.2.1): nombre, color (claro: el texto encima va oscuro), icono y recordatorio corto para el DM. El texto completo sale del glosario (panel de reglas).
   Todo aquí es puro (sin DOM ni estado): js/app.js los dibuja y los guarda.
   Se guardan en «estados/<Nombre>» del personaje, la mascota o la criatura: true, o el nivel (1 a 6) si es Cansancio.
   Solo recuerdan: la app no cambia ninguna tirada. */
const norm = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export const ESTADOS = {
  agarrado: { nombre: 'Agarrado', color: '#e0b080', efecto: 'Velocidad 0. Ataca con desventaja a quien no sea el que lo agarra.', ico: '<path d="M7 12V7.5a1.6 1.6 0 013.2 0V11M10.2 10.5V5.6a1.6 1.6 0 013.2 0V10.5M13.4 10.5V6.8a1.6 1.6 0 013.2 0V14a6 6 0 01-6 6c-3 0-4.5-1.5-5.8-4l-1.3-2.6a1.5 1.5 0 012.6-1.5L7 13.5"/>' },
  apresado: { nombre: 'Apresado', color: '#c08a4a', efecto: 'Velocidad 0. Ataca con desventaja y lo atacan con ventaja. Desventaja en salvaciones de DES.', ico: '<path d="M10 14a4 4 0 010-5.6l2.8-2.8a4 4 0 015.6 5.6L17 12.6M14 10a4 4 0 010 5.6l-2.8 2.8a4 4 0 01-5.6-5.6L7 11.4"/>' },
  asustado: { nombre: 'Asustado', color: '#b58cff', efecto: 'Mientras vea lo que teme: desventaja en ataques y pruebas de característica. No puede acercarse a ello.', ico: '<circle cx="12" cy="12" r="9"/><path d="M8.5 8.5v1.5M15.5 8.5v1.5"/><ellipse cx="12" cy="15.5" rx="2" ry="2.6"/>' },
  aturdido: { nombre: 'Aturdido', color: '#ffd23f', incapacita: true, efecto: 'Sin acciones ni reacciones. Falla las salvaciones de FUE y DES. Lo atacan con ventaja.', ico: '<path d="M12 12a1.5 1.5 0 011.5 1.5c0 2-3.5 2.5-4.7 0C7.3 10.3 10 7.5 13 8c4 .6 5.6 4.5 4 8-1.8 4-7.5 5-11 1.5C2.8 14 3.5 8 7.5 5.3"/>' },
  cansancio: { nombre: 'Cansancio', color: '#b9b24a', niveles: 6, ico: '<rect x="3" y="8" width="15" height="9" rx="2"/><path d="M21 11v3M6.5 11v3"/>' },
  cegado: { nombre: 'Cegado', color: '#c9ced8', efecto: 'No ve: falla lo que dependa de la vista. Ataca con desventaja y lo atacan con ventaja.', ico: '<path d="M3 12s3.5-6 9-6 9 6 9 6-3.5 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.5"/><path d="M4 20L20 4"/>' },
  derribado: { nombre: 'Derribado', color: '#f0853c', efecto: 'Ataca con desventaja. Lo atacan con ventaja a 1,5 m o menos; desde más lejos, con desventaja. Levantarse cuesta media velocidad.', ico: '<path d="M12 3v11M7.5 10l4.5 4.5L16.5 10M4 20h16"/>' },
  ensordecido: { nombre: 'Ensordecido', color: '#7fa8c9', efecto: 'No oye: falla lo que dependa del oído.', ico: '<path d="M4 9.5v5h3.5L12 19V5L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5"/>' },
  envenenado: { nombre: 'Envenenado', color: '#6fcf4a', efecto: 'Desventaja en ataques y pruebas de característica.', ico: '<path d="M12 3s6.5 7 6.5 11.5a6.5 6.5 0 01-13 0C5.5 10 12 3 12 3z"/><path d="M9 14.5a3 3 0 003 3"/>' },
  hechizado: { nombre: 'Hechizado', color: '#ff8ac4', efecto: 'No puede atacar ni dañar a quien lo hechizó, que tiene ventaja en pruebas sociales con él.', ico: '<path d="M12 20S4 15 4 9.3A4.3 4.3 0 0112 7a4.3 4.3 0 018 2.3C20 15 12 20 12 20z"/>' },
  incapacitado: { nombre: 'Incapacitado', color: '#d977dd', incapacita: true, efecto: 'Sin acciones, acciones adicionales ni reacciones. No puede hablar. Desventaja al tirar iniciativa.', ico: '<circle cx="12" cy="12" r="9"/><path d="M5.7 5.7l12.6 12.6"/>' },
  inconsciente: { nombre: 'Inconsciente', color: '#f2675f', incapacita: true, efecto: 'Derribado, sin acciones y velocidad 0. Falla las salvaciones de FUE y DES. Lo atacan con ventaja; a 1,5 m o menos, si aciertan es crítico.', ico: '<path d="M4 6h7l-7 8h7M14 12h6l-6 7h6"/>' },
  invisible: { nombre: 'Invisible', color: '#a8ecf5', efecto: 'Ataca con ventaja y lo atacan con desventaja, salvo quien pueda verlo. Ventaja al tirar iniciativa.', ico: '<circle cx="12" cy="8" r="4" stroke-dasharray="2.5 2.5"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" stroke-dasharray="2.5 2.5"/>' },
  paralizado: { nombre: 'Paralizado', color: '#4fa8ff', incapacita: true, efecto: 'Sin acciones y velocidad 0. Falla las salvaciones de FUE y DES. Lo atacan con ventaja; a 1,5 m o menos, si aciertan es crítico.', ico: '<path d="M13 2L5 13.5h6L10 22l9-12h-6.5z"/>' },
  petrificado: { nombre: 'Petrificado', color: '#a39a8c', incapacita: true, efecto: 'Sin acciones y velocidad 0. Lo atacan con ventaja y falla las salvaciones de FUE y DES. Resiste todo el daño; inmune a envenenado.', ico: '<path d="M8 4h7l5 6-3 9H7l-4-8zM8 4l3 7 9-1M11 11l-4 8M11 11l6 8"/>' },
};
const ALIAS = { agotamiento: 'cansancio', agotado: 'cansancio', restringido: 'apresado' };

// Nombre escrito de cualquier forma (envenenada, Agotamiento) → id oficial, o '' si es propio de la mesa
export function idEstado(n) {
  const k = norm(n);
  return [k, k.replace(/a$/, 'o'), ALIAS[k] || ''].find((x) => Object.hasOwn(ESTADOS, x)) || '';
}
export function efectoEstado(id, nivel = 1) {
  if (id !== 'cansancio') return (ESTADOS[id] || {}).efecto || '';
  if (nivel >= 6) return 'Con 6 niveles, muere.';
  return `−${2 * nivel} a todas las pruebas con d20 y velocidad −${String(1.5 * nivel).replace('.', ',')} m. Con 6 niveles, muere. Un descanso largo quita 1.`;
}
/* Lo guardado → [{ k (clave guardada), id, nombre, nivel, efecto, incapacita }]. Lo que se escribió a mano antes de la lista
   oficial y no coincide con ningún estado sale al final, con id '' y sin efecto. */
export function leerEstados(obj) {
  const l = Object.entries(obj || {}).filter(([, v]) => v).map(([k, v]) => {
    const id = idEstado(k);
    if (!id) return { k, id, nombre: k, nivel: 0, efecto: '', incapacita: false };
    const nivel = ESTADOS[id].niveles ? Math.max(1, Math.min(6, +v || 1)) : 0;
    return { k, id, nombre: ESTADOS[id].nombre, nivel, efecto: efectoEstado(id, nivel), incapacita: !!ESTADOS[id].incapacita };
  });
  return l.sort((a, b) => !a.id - !b.id || a.nombre.localeCompare(b.nombre, 'es'));
}
// Estados a los que es inmune una criatura, según las líneas «Inmunidades: …» de su perfil
export function inmunidadesEstado(otros) {
  const t = norm((Array.isArray(otros) ? otros : [otros]).filter((x) => /^\s*inmun/i.test(x || '')).join(' '));
  return new Set(t.split(/[^a-z]+/).map(idEstado).filter(Boolean));
}
