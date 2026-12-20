// Animación de las tiradas virtuales: los dados giran un momento y caen en el resultado que la app ya tiró.
// Es solo visual: el resultado se calcula antes, en dados.js, y no cambia aunque la animación se salte o falle.
//
// animarTirada({
//   titulo: 'Espada larga · Golpe',
//   color: '#e8873f',                       // color de la ficha del personaje
//   dados: [{ caras: 20, valor: 17, descartado: false, signo: 1 }],
//   mod: 5,                                 // lo que se suma a los dados
//   total: 22,
//   partes: [{ que: 'Fuerza', n: 3 }, …],   // de dónde sale el modificador
//   estado: 'critico' | 'pifia' | '',
//   nota: 'Ventaja: cuenta el más alto',
//   leyenda: 'd20 con ventaja',             // opcional; si no, se arma con los dados («2d6 + d4»)
// })

const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const conSigno = (n) => (n >= 0 ? '+' : '−') + Math.abs(n);
const MAX_DADOS = 12; // con más (un crítico de Bola de fuego son 16d6) se muestran 12 y «+N»
const DURACION = 950; // ms que giran los dados
const CIERRE = 5000; // ms que queda el resultado antes de cerrarse solo

// Figura de cada dado (viewBox 0 0 100 100): contorno, caras interiores y dónde va el número
const FIGURAS = {
  4: { forma: '<polygon points="50,6 95,90 5,90"/>', caras: '<path d="M50,6 L50,40 M95,90 L72,76 M5,90 L28,76"/><polygon points="50,40 72,76 28,76"/>', y: 64, t: 26 },
  6: { forma: '<rect x="10" y="10" width="80" height="80" rx="14"/>', caras: '', y: 52, t: 42 },
  8: { forma: '<polygon points="50,4 94,50 50,96 6,50"/>', caras: '<polygon points="50,22 76,50 50,78 24,50"/>', y: 52, t: 30 },
  10: { forma: '<polygon points="50,4 93,40 50,96 7,40"/>', caras: '<polygon points="50,20 74,42 50,74 26,42"/>', y: 46, t: 26 },
  12: { forma: '<polygon points="50,5 94,37 77,92 23,92 6,37"/>', caras: '<polygon points="50,24 72,40 64,68 36,68 28,40"/>', y: 55, t: 30 },
  20: { forma: '<polygon points="50,3 91,26 91,74 50,97 9,74 9,26"/>', caras: '<polygon points="50,24 76,68 24,68"/><path d="M50,3 L50,24 M91,26 L76,68 M9,26 L24,68 M50,97 L76,68 M50,97 L24,68 M91,74 L76,68 M9,74 L24,68 M9,26 L50,24 L91,26"/>', y: 57, t: 26 },
};
const figura = (caras) => FIGURAS[caras] || (caras === 100 ? FIGURAS[10] : { forma: '<circle cx="50" cy="50" r="44"/>', caras: '', y: 52, t: 36 });

// Texto oscuro sobre colores claros y blanco sobre oscuros
function tinta(color) {
  const m = String(color || '').match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return '#fff';
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.32 ? '#17131c' : '#fff';
}

function svgDado(caras, valor, color) {
  const f = figura(caras);
  return `<svg viewBox="0 0 100 100" aria-hidden="true" style="--dado:${esc(color)};--tinta:${tinta(color)}">
    <g class="dado-cuerpo">${f.forma}</g><g class="dado-caras">${f.caras}</g>
    <text x="50" y="${f.y}" font-size="${f.t}" class="dado-num">${esc(valor)}</text></svg>`;
}

let abierta = null; // { el, timers }

export function cerrarTirada() {
  if (!abierta) return;
  for (const t of abierta.timers) clearTimeout(t), clearInterval(t);
  const el = abierta.el; abierta = null;
  el.classList.add('saliendo');
  setTimeout(() => el.remove(), 180);
  document.removeEventListener('keydown', teclaCerrar);
}
function teclaCerrar(ev) { if (ev.key === 'Escape') cerrarTirada(); }

export function animarTirada(t) {
  try {
    if (abierta) { for (const x of abierta.timers) clearTimeout(x), clearInterval(x); abierta.el.remove(); abierta = null; }
    const color = t.color || '#c9a24b';
    const todos = t.dados || [];
    const visibles = todos.slice(0, MAX_DADOS);
    const sinMovimiento = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sumaDados = todos.filter((d) => !d.descartado).reduce((s, d) => s + (d.signo < 0 ? -1 : 1) * d.valor, 0);
    const mod = +t.mod || 0;
    // «17 + 5 =» solo si hay algo que sumar; sin modificador basta el total
    const cuenta = todos.length && mod ? `${sumaDados} ${mod > 0 ? '+' : '−'} ${Math.abs(mod)} = ` : '';
    const partes = (t.partes || []).filter((p) => p && +p.n);
    const textoMod = mod ? `${partes.length ? partes.map((p) => `${esc(p.que)} ${conSigno(+p.n)}`).join(' · ') : 'Modificador ' + conSigno(mod)}` : '';
    const leyenda = t.leyenda ?? (() => { // «2d6 + d4» bajo los dados
      const c = {}; for (const d of todos) if (!d.descartado || todos.length <= 2) c[d.caras] = (c[d.caras] || 0) + 1;
      return Object.entries(c).map(([k, n]) => `${n > 1 ? n : ''}d${k}`).join(' + ');
    })();

    const el = document.createElement('div');
    el.className = `tirada-anim${t.estado ? ' ' + t.estado : ''}${sinMovimiento ? ' quieta' : ''}`;
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'false'); el.setAttribute('aria-label', `Tirada: ${t.titulo || ''}`);
    el.innerHTML = `<div class="tirada-caja" style="--dado:${esc(color)}">
      ${t.titulo ? `<div class="tirada-titulo">${esc(t.titulo)}</div>` : ''}
      <div class="tirada-dados${visibles.length > 6 ? ' muchos' : ''}">${visibles.map((d, i) => `<div class="tirada-dado${d.descartado ? ' descartado' : ''}${d.signo < 0 ? ' resta' : ''}" style="--i:${i}" data-caras="${d.caras}" data-valor="${d.valor}">${svgDado(d.caras, sinMovimiento ? d.valor : '', color)}</div>`).join('')}${todos.length > MAX_DADOS ? `<div class="tirada-mas">+${todos.length - MAX_DADOS} dados</div>` : ''}</div>
      ${leyenda ? `<div class="tirada-leyenda">${esc(leyenda)}${mod ? ` ${mod > 0 ? '+' : '−'} ${Math.abs(mod)}` : ''}</div>` : ''}
      <div class="tirada-resultado" aria-live="polite">
        <div class="tirada-cuenta num">${esc(cuenta)}<b class="tirada-total">${esc(t.total)}</b></div>
        ${t.estado === 'critico' ? '<div class="tirada-marca">¡Crítico!</div>' : t.estado === 'pifia' ? '<div class="tirada-marca">1 natural</div>' : ''}
        ${textoMod ? `<div class="tirada-mod"><span class="tirada-mod-etq">Tu modificador ${conSigno(mod)}</span>${partes.length ? `<span class="tirada-partes">${textoMod}</span>` : ''}</div>` : ''}
        ${t.nota ? `<div class="tirada-nota">${esc(t.nota)}</div>` : ''}
      </div>
      <div class="tirada-cerrar">Toca para cerrar</div>
    </div>`;
    document.body.appendChild(el);
    document.addEventListener('keydown', teclaCerrar);
    const timers = []; abierta = { el, timers };

    const fijar = () => {
      for (const x of timers) clearTimeout(x), clearInterval(x);
      timers.length = 0;
      el.querySelectorAll('.tirada-dado').forEach((d) => { d.querySelector('.dado-num').textContent = d.dataset.valor; });
      el.classList.add('cayo');
      timers.push(setTimeout(cerrarTirada, CIERRE));
    };
    // Tocar mientras giran: se ve el resultado; tocar con el resultado: se cierra
    el.addEventListener('click', (ev) => { ev.stopPropagation(); if (el.classList.contains('cayo')) cerrarTirada(); else fijar(); });

    if (sinMovimiento) { fijar(); return; }
    // Mientras giran, los números cambian al azar
    timers.push(setInterval(() => {
      el.querySelectorAll('.tirada-dado').forEach((d) => { d.querySelector('.dado-num').textContent = 1 + Math.floor(Math.random() * (+d.dataset.caras || 6)); });
    }, 70));
    timers.push(setTimeout(fijar, DURACION + Math.min(visibles.length, 6) * 40));
  } catch (e) { console.error('No se pudo animar la tirada', e); }
}
