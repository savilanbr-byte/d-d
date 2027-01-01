// Panel que sube desde abajo con la explicación de un nombre enlazado (dote, conjuro, rasgo, habilidad, estado…).
// Vive fuera de #vista, así que un cambio de otro dispositivo no lo cierra. Cada nivel que se abre es una entrada
// del historial: el botón «atrás» del celular vuelve al anterior y, en el primero, cierra el panel.
import { cargar, reglasListas, reglasConError, resolver, fichaDeRegla } from './reglas.js?v=20270101b';
import { panelFe } from './panteon.js?v=20270101b';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const llano = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const $ = (s) => document.querySelector(s);
const GENERICA = { conj: ['Conjuro', 'Conjuro'], dote: ['Dote', 'Dote'], hab: ['Habilidad', 'Habilidad'], rasgo: ['Rasgo', 'Rasgo'], estado: ['Estado', 'Estado'] };

let pila = []; // [{ t, n, clase, raza, local }] · con t «mod»: { n, titulo, etq, html } ya armado por app.js (por qué se suma un modificador)
let alCerrar = null; let volverA = '';
export const panelAbierto = () => pila.length > 0;

function contenido(x) {
  if (x.t === 'mod') return { titulo: x.titulo, etq: x.etq, concepto: '', cuerpo: x.html, id: '' };
  if (x.t === 'dios') return panelFe(x.n) || { titulo: x.n, etq: '', concepto: '', cuerpo: '<p class="tenue">No está en el panteón.</p>', id: '' };
  const e = resolver(x); const f = e && fichaDeRegla(e);
  const local = String(x.local || '').trim();
  // El texto de la ficha solo se repite si dice algo distinto al de las reglas (una adaptación del DM, o la opción elegida)
  const eleccion = x.t === 'rasgo' && /^(?!dote:).+:\s/i.test(x.n); // p. ej. «Linaje élfico: Alto elfo»
  const distinto = local && (eleccion || !(f && f.texto.includes(llano(local).slice(0, 70))));
  const [etq, concepto] = f ? [f.etq, f.concepto] : GENERICA[x.t] || ['', ''];
  const nombre = x.t === 'rasgo' ? String(x.n).replace(/^Dote:\s*/i, '') : x.n;
  const titulo = x.t === 'id' && f ? f.titulo : x.t === 'dote' || x.t === 'rasgo' || x.t === 'conj' ? nombre : f ? f.titulo : nombre;
  let cuerpo = '';
  if (distinto) cuerpo += f ? `<aside class="rp-local"><p class="rp-local-t">${eleccion ? 'Tu elección' : 'En esta ficha'}</p><p class="pre">${esc(local)}</p></aside><p class="rp-local-t">En las reglas${llano(f.titulo) !== llano(titulo) ? `: ${esc(f.titulo)}` : ''}</p>` : `<p class="pre">${esc(local)}</p>`;
  if (f) cuerpo += f.html;
  else if (!reglasListas() && !reglasConError()) cuerpo += '<p class="tenue">Buscando en las reglas…</p>';
  else if (reglasConError()) cuerpo += '<p class="tenue">No se pudieron cargar las reglas. Revisa la conexión.</p><button type="button" class="btn btn-peq" data-accion="rp-reintentar">Reintentar</button>';
  else if (!local) cuerpo += '<p class="tenue">Esto no está en las reglas de la app. Pregúntale a tu DM.</p>';
  else cuerpo += '<p class="tenue rp-nota">Es propio de tu mesa: no está en las reglas de la app.</p>';
  return { titulo, etq, concepto: concepto && llano(concepto) !== llano(titulo) ? concepto : '', cuerpo, id: f ? f.id : '' };
}

function dibujar() {
  const caja = $('#regla-panel'); const x = pila[pila.length - 1]; if (!x) return;
  const c = contenido(x);
  caja.innerHTML = `<div class="rp-fondo" data-accion="rp-cerrar"></div>
    <section class="rp-caja" role="dialog" aria-modal="true" aria-labelledby="rp-titulo" tabindex="-1">
      <header class="rp-cab"><span class="rp-asa" aria-hidden="true"></span>
        <div class="rp-fila">${pila.length > 1 ? '<button type="button" class="rp-boton" data-accion="rp-atras" aria-label="Volver al anterior">‹</button>' : ''}
          <div class="rp-nombre">${c.etq ? (c.concepto ? `<button type="button" class="rp-etq rl" data-accion="regla" data-t="concepto" data-n="${esc(c.concepto)}">${esc(c.etq)}</button>` : `<span class="rp-etq">${esc(c.etq)}</span>`) : ''}<h2 id="rp-titulo">${esc(c.titulo)}</h2></div>
          <button type="button" class="rp-boton" data-accion="rp-cerrar" aria-label="Cerrar">×</button></div></header>
      <div class="rp-cuerpo rg-texto">${c.cuerpo}</div>
      ${c.id ? `<footer class="rp-pie"><button type="button" class="btn btn-peq" data-accion="rp-ver" data-id="${esc(c.id)}">Ver en Reglas</button></footer>` : ''}
    </section>`;
  $('.rp-cuerpo').scrollTop = x.scroll || 0;
  $('.rp-caja').focus({ preventScroll: true });
}

function fondoQuieto(si) {
  document.body.classList.toggle('rp-abierto', si);
  for (const s of ['.cabecera', '#vista', '.barra-inf']) { const el = $(s); if (el) el.inert = si; }
}

export function abrirRegla(x) {
  const nuevo = !pila.length;
  if (nuevo) volverA = `[data-accion="regla"][data-t="${CSS.escape(x.t)}"][data-n="${CSS.escape(x.n)}"]`;
  const antes = $('.rp-cuerpo'); if (antes && pila.length) pila[pila.length - 1].scroll = antes.scrollTop;
  pila.push(x);
  history.pushState({ rp: pila.length }, '');
  cargar('jugador', () => { if (pila.length) dibujar(); });
  const p = $('#regla-panel');
  p.hidden = false; fondoQuieto(true); dibujar();
  if (nuevo) { p.classList.add('entra'); setTimeout(() => p.classList.remove('entra'), 300); }
}

// Quita el panel sin tocar el historial (al cambiar de pestaña o al volver con «atrás»)
export function ocultarRegla() {
  if (!pila.length) return;
  pila = []; const p = $('#regla-panel'); p.hidden = true; p.innerHTML = ''; fondoQuieto(false);
  const el = volverA && $(`#vista ${volverA}`); if (el) el.focus({ preventScroll: true });
}

export function cerrarRegla(luego) {
  const n = pila.length; if (!n) { if (luego) luego(); return; }
  ocultarRegla(); alCerrar = luego || null;
  history.go(-n);
}

export const accionesRegla = {
  'rp-cerrar'() { cerrarRegla(); },
  'rp-atras'() { history.back(); },
  'rp-ir'(d) { if (d.id) abrirRegla({ t: 'id', n: d.id }); },
  'rp-reintentar'() { cargar('jugador', () => { if (pila.length) dibujar(); }); dibujar(); },
};

window.addEventListener('popstate', (ev) => {
  if (pila.length) {
    const nivel = (ev.state && ev.state.rp) || 0;
    if (!nivel) ocultarRegla(); else if (nivel < pila.length) { pila.length = nivel; dibujar(); }
  }
  if (alCerrar) { const f = alCerrar; alCerrar = null; setTimeout(f, 30); } // después de que el navegador recupere el desplazamiento
});
// Si se recarga la página con el panel abierto, esa entrada del historial ya no significa nada
if (history.state && history.state.rp) history.replaceState(null, '');
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && pila.length) { ev.stopImmediatePropagation(); cerrarRegla(); } }, true);

/* ---------- deslizar hacia abajo para cerrar ---------- */
let gesto = null;
document.addEventListener('touchstart', (ev) => {
  gesto = null;
  const caja = pila.length && ev.touches.length === 1 && ev.target.closest ? ev.target.closest('.rp-caja') : null;
  if (!caja) return;
  const cuerpo = ev.target.closest('.rp-cuerpo');
  if (cuerpo && cuerpo.scrollTop > 0) return; // está leyendo: deja desplazar el texto
  gesto = { caja, x: ev.touches[0].clientX, y: ev.touches[0].clientY, dy: 0, t: Date.now(), activo: false };
}, { passive: true });
document.addEventListener('touchmove', (ev) => {
  if (!gesto) return;
  const dx = ev.touches[0].clientX - gesto.x; const dy = ev.touches[0].clientY - gesto.y;
  if (!gesto.activo) { if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return; if (dy <= 0 || Math.abs(dx) > dy) { gesto = null; return; } gesto.activo = true; }
  ev.preventDefault();
  gesto.dy = Math.max(0, dy); gesto.caja.style.transition = 'none'; gesto.caja.style.transform = `translateY(${gesto.dy}px)`;
}, { passive: false });
const soltar = () => {
  if (!gesto || !gesto.activo) { gesto = null; return; }
  const { caja, dy, t } = gesto; gesto = null;
  if (dy > 110 || (dy > 40 && dy / (Date.now() - t) > 0.5)) cerrarRegla();
  else { caja.style.transition = ''; caja.style.transform = ''; }
};
document.addEventListener('touchend', soltar);
document.addEventListener('touchcancel', soltar);
