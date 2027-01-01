// Reglas: lector del SRD 5.2.1 en español (CC-BY-4.0), con índice y buscador.
// Los datos viven en reglas/reglas-jugador.json y reglas/reglas-dm.json y se cargan al abrir la pestaña.
// reglas/reglas-extra.json añade lo que no está en el SRD (habilidades explicadas, dotes, trasfondos y especies).
// También resuelve los nombres enlazados en el resto de la app (resolver, fichaDeRegla), que se ven en js/panel-regla.js.

import { esPanteon, entradasPanteon, vistaPanteon } from './panteon.js?v=20270101b';

export const ATRIBUCION = 'Esta obra incluye material procedente del documento de referencia del sistema 5.2.1 (“SRD 5.2.1”) de Wizards of the Coast LLC, disponible en https://www.dndbeyond.com/srd. La licencia sobre el SRD 5.2.1 se concede de acuerdo con la licencia internacional de atribución/reconocimiento 4.0 de Creative Commons, disponible en https://creativecommons.org/licenses/by/4.0/legalcode.';

const datos = { jugador: null, dm: null };
const cargando = {};
const errores = {};
const entradas = new Map(); // id -> entrada (capítulo o encabezado)
const cache = new Map();

const quitarTildes = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const norm = (s) => quitarTildes(String(s || '').toLowerCase());
const plano = (h) => String(h || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function textoNodo(n) {
  switch (n[0]) {
    case 'p': case 'li': return plano(n[1]);
    case 's': case 'k': return n[1];
    case 't': return [n[1], ...n[2].map((f) => f.slice(1).map(plano).join(' '))].join(' ');
    case 'c': return [n[1], ...n[2].map(textoNodo)].join(' ');
    default: return '';
  }
}

function indexar(grupo, d) {
  d.capitulos.forEach((cap) => {
    const ns = cap.nodos;
    const primeraH = ns.findIndex((n) => n[0] === 'h');
    entradas.set(cap.id, { id: cap.id, grupo, cap, i: -1, fin: ns.length, propioFin: primeraH < 0 ? ns.length : primeraH, nivel: 1, titulo: cap.titulo, tn: norm(cap.titulo), txt: ns.slice(0, primeraH < 0 ? ns.length : primeraH).map(textoNodo).join(' ') });
    ns.forEach((n, i) => {
      if (n[0] !== 'h') return;
      let fin = ns.length, propioFin = ns.length;
      for (let j = i + 1; j < ns.length; j++) {
        if (ns[j][0] !== 'h') continue;
        if (propioFin === ns.length) propioFin = j;
        if (ns[j][1] <= n[1]) { fin = j; break; }
      }
      const txt = ns.slice(i + 1, propioFin).map(textoNodo).join(' ');
      entradas.set(n[3], { id: n[3], grupo, cap, i, fin, propioFin, nivel: n[1], titulo: n[2], tn: norm(n[2]), txt });
    });
  });
  for (const e of entradas.values()) if (!e.txtN) e.txtN = norm(e.txt);
}

const pedir = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); });

// Mete cada entrada propia bajo su encabezado del SRD, en orden alfabético con sus hermanas
function sumarExtra(d, extra) {
  for (const x of extra.entradas || []) {
    const cap = d.capitulos.find((c) => c.id === x.cap); if (!cap) continue;
    const ns = cap.nodos; const p = ns.findIndex((n) => n[0] === 'h' && n[3] === x.padre); if (p < 0) continue;
    let en = ns.length;
    for (let j = p + 1; j < ns.length; j++) {
      if (ns[j][0] !== 'h') continue;
      if (ns[j][1] <= ns[p][1] || (ns[j][1] === x.nivel && ns[j][2].localeCompare(x.titulo, 'es') > 0)) { en = j; break; }
    }
    ns.splice(en, 0, ['h', x.nivel, x.titulo, x.id], ...x.nodos);
  }
}

// En las subclases, los rasgos van agrupados por nivel: «Nivel 3 de bárbaro» y debajo cada rasgo de ese nivel
// (el SRD los trae como «Nivel 3: Frenesí», «Nivel 6: …»). El id de cada rasgo no cambia.
function agruparSubclases(d) {
  const cap = d.capitulos.find((c) => c.id === 'clases'); if (!cap) return;
  const out = []; let sub = null; let clase = ''; let nivel = null;
  for (const n of cap.nodos) {
    if (n[0] === 'h' && n[1] <= 3) { const m = n[1] === 3 && n[2].match(/^Subclase de (\S+):/); sub = m ? n[3] : null; clase = m ? m[1] : ''; nivel = null; out.push(n); continue; }
    const m = sub && n[0] === 'h' && n[1] === 4 && n[2].match(/^Nivel (\d+): (.+)$/);
    if (m) { if (m[1] !== nivel) { nivel = m[1]; out.push(['h', 4, `Nivel ${m[1]} de ${clase}`, `${sub}-nivel-${m[1]}`]); } out.push(['h', 5, m[2], n[3]]); continue; }
    out.push(n);
  }
  cap.nodos = out;
}

export function cargar(grupo, alListo) {
  if (datos[grupo]) return;
  if (cargando[grupo]) { cargando[grupo].push(alListo); return; }
  cargando[grupo] = [alListo];
  Promise.all([pedir(`reglas/reglas-${grupo}.json`), grupo === 'jugador' ? pedir('reglas/reglas-extra.json?v=20270101b').catch(() => ({})) : {}])
    .then(([d, extra]) => { sumarExtra(d, extra); if (grupo === 'jugador') agruparSubclases(d); indexar(grupo, d); datos[grupo] = d; errores[grupo] = false; })
    .catch(() => { errores[grupo] = true; })
    .finally(() => { const l = cargando[grupo]; delete cargando[grupo]; new Set(l).forEach((f) => f()); });
}

/* ---------- dibujo de bloques ---------- */
function htmlTabla(n) {
  const [, titulo, filas, grupos] = n;
  const ncol = Math.max(...filas.map((f) => (f[0] === 2 ? 1 : f.length - 1)));
  let cab = '';
  if (grupos && grupos.length) {
    const [ini, ancho, et] = grupos[0];
    cab += `<tr>${ini ? `<th colspan="${ini}"></th>` : ''}<th colspan="${ancho}" class="rg-grupo">${esc(et)}</th>${ncol - ini - ancho > 0 ? `<th colspan="${ncol - ini - ancho}"></th>` : ''}</tr>`;
  }
  const cuerpo = filas.map((f) => {
    if (f[0] === 2) return `<tr class="rg-fila-grupo"><td colspan="${ncol}">${f[1]}</td></tr>`;
    const tag = f[0] === 1 ? 'th' : 'td';
    return `<tr>${f.slice(1).map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
  });
  const nCab = filas.findIndex((f) => f[0] !== 1);
  const cabFilas = cuerpo.slice(0, Math.max(0, nCab));
  const resto = cuerpo.slice(Math.max(0, nCab));
  return `<figure class="rg-tabla">${titulo ? `<figcaption>${esc(titulo)}</figcaption>` : ''}<div class="rg-desliza"><table>${cab || cabFilas.length ? `<thead>${cab}${cabFilas.join('')}</thead>` : ''}<tbody>${resto.join('')}</tbody></table></div></figure>`;
}

function htmlCar(n) {
  return `<table class="rg-car"><thead><tr><th></th><th>Punt.</th><th>Mod.</th><th>Salv.</th><th></th><th>Punt.</th><th>Mod.</th><th>Salv.</th></tr></thead><tbody>${[0, 1, 2].map((r) => `<tr>${[n[1][r], n[1][r + 3]].map((x) => (x ? `<th>${esc(x[0])}</th><td>${esc(x[1])}</td><td>${esc(x[2])}</td><td>${esc(x[3])}</td>` : '<td colspan="4"></td>')).join('')}</tr>`).join('')}</tbody></table>`;
}

function htmlNodos(ns, nivelBase) {
  let h = '', enLista = false;
  for (const n of ns) {
    if (n[0] !== 'li' && enLista) { h += '</ul>'; enLista = false; }
    switch (n[0]) {
      case 'h': { const k = Math.min(6, 3 + n[1] - nivelBase); h += `<h${k} class="rg-h rg-n${n[1]}" id="rg-${esc(n[3])}">${esc(n[2])}</h${k}>`; break; }
      case 'p': h += `<p${n[2] ? ` class="rg-${n[2]}"` : ''}>${n[1]}</p>`; break;
      case 'li': if (!enLista) { h += '<ul class="rg-ul">'; enLista = true; } h += `<li>${n[1]}</li>`; break;
      case 's': h += `<p class="rg-s">${esc(n[1])}</p>`; break;
      case 'k': h += `<p class="rg-k">${esc(n[1])}</p>`; break;
      case 't': h += htmlTabla(n); break;
      case 'c': h += `<aside class="rg-caja">${n[1] ? `<p class="rg-caja-t">${esc(n[1])}</p>` : ''}${htmlNodos(n[2], nivelBase)}</aside>`; break;
      case 'car': h += htmlCar(n); break;
      default: break;
    }
  }
  if (enLista) h += '</ul>';
  return h;
}

function hijos(e) {
  const ns = e.cap.nodos;
  const desde = e.i + 1, hasta = e.fin;
  let min = 99;
  for (let j = desde; j < hasta; j++) if (ns[j][0] === 'h') min = Math.min(min, ns[j][1]);
  const out = [];
  for (let j = desde; j < hasta; j++) if (ns[j][0] === 'h' && ns[j][1] === min) out.push(entradas.get(ns[j][3]));
  return out;
}

function padres(e) {
  const out = [];
  if (e.i < 0) return out;
  out.push(entradas.get(e.cap.id));
  const ns = e.cap.nodos;
  let nivel = e.nivel;
  const cadena = [];
  for (let j = e.i - 1; j >= 0; j--) {
    if (ns[j][0] === 'h' && ns[j][1] < nivel) { cadena.unshift(entradas.get(ns[j][3])); nivel = ns[j][1]; }
  }
  return out.concat(cadena);
}

function hermanos(e) {
  if (e.i < 0) {
    const caps = datos[e.grupo].capitulos;
    const k = caps.indexOf(e.cap);
    return [caps[k - 1] && entradas.get(caps[k - 1].id), caps[k + 1] && entradas.get(caps[k + 1].id)];
  }
  const p = padres(e).pop();
  const lista = p ? hijos(p) : [];
  const k = lista.findIndex((x) => x.id === e.id);
  return [lista[k - 1], lista[k + 1]];
}

function htmlEntrada(e) {
  if (cache.has(e.id)) return cache.get(e.id);
  const ns = e.cap.nodos;
  let h;
  const sub = ns.slice(e.i + 1, e.fin);
  const peso = sub.reduce((s, n) => s + JSON.stringify(n).length, 0);
  const hs = hijos(e);
  if (e.i >= 0 && peso < 16000) {
    h = htmlNodos(sub, e.nivel);
  } else {
    h = htmlNodos(ns.slice(e.i + 1, e.propioFin), e.nivel);
    if (hs.length) {
      const muchos = hs.length > 14;
      h += `<nav class="rg-hijos${muchos ? ' rejilla' : ''}" aria-label="Contenido">${hs.map((x) => `<button type="button" class="rg-enlace" data-accion="regla-ir" data-id="${esc(x.id)}">${esc(x.titulo)}</button>`).join('')}</nav>`;
    }
  }
  cache.set(e.id, h);
  return h;
}

/* ---------- búsqueda ---------- */
// El panteón propio (js/panteon.js) se busca junto con las reglas; sus secretos, solo en el panel del DM
const panteon = {};
const delPanteon = (dm) => panteon[dm] || (panteon[dm] = entradasPanteon(dm).map((e) => ({ ...e, nivel: 2, tn: norm(e.titulo), txtN: norm(e.txt) })));

function buscar(q, grupos) {
  const qn = norm(q).trim();
  if (qn.length < 2) return [];
  const toks = qn.split(/\s+/).filter(Boolean);
  const res = [];
  for (const e of [...entradas.values(), ...delPanteon(grupos.includes('dm'))]) {
    if (e.grupo && !grupos.includes(e.grupo)) continue;
    let s = 0;
    if (e.tn === qn) s = 300;
    else if (e.tn.startsWith(qn)) s = 200;
    else if (e.tn.includes(qn)) s = 150;
    else if (toks.every((t) => e.tn.includes(t))) s = 100;
    else if (e.txtN.includes(qn)) s = 30;
    else if (toks.every((t) => e.txtN.includes(t) || e.tn.includes(t))) s = 10;
    if (s) res.push([s - e.nivel, e]);
  }
  res.sort((a, b) => b[0] - a[0]);
  return res.slice(0, 60).map(([s, e]) => {
    let frag = '';
    if (s < 100) {
      const k = e.txtN.indexOf(e.txtN.includes(qn) ? qn : toks.find((t) => e.txtN.includes(t)));
      if (k >= 0) {
        const a = Math.max(0, k - 50), b = Math.min(e.txt.length, k + qn.length + 70);
        frag = (a > 0 ? '…' : '') + esc(e.txt.slice(a, k)) + '<mark>' + esc(e.txt.slice(k, k + qn.length)) + '</mark>' + esc(e.txt.slice(k + qn.length, b)) + (b < e.txt.length ? '…' : '');
      }
    }
    return { e, frag };
  });
}

/* ---------- vista ---------- */
export function vista(clave, est, alListo) {
  // clave: 'jugador' (todos) o 'dm' (panel del DM: capítulos del DM, busca en todo)
  const grupos = clave === 'dm' ? ['dm', 'jugador'] : ['jugador'];
  grupos.forEach((g) => cargar(g, alListo));
  const listos = grupos.every((g) => datos[g]);
  const pie = `<p class="rg-pie">${esc(ATRIBUCION)}</p>`;
  if (grupos.some((g) => errores[g])) return `<section class="panel"><p>No se pudieron cargar las reglas. Revisa la conexión y vuelve a abrir la pestaña.</p></section>`;
  if (!listos) return `<section class="panel rg"><p class="tenue">Cargando reglas…</p></section>`;
  const buscador = `<div class="rg-busca"><label class="sr" for="rq-${clave}">Buscar en las reglas</label>
    <input class="campo" id="rq-${clave}" type="search" placeholder="${clave === 'dm' ? 'Buscar monstruo, objeto, regla, dios…' : 'Buscar regla, conjuro, clase, dios…'}" autocomplete="off" data-buscar="${clave}" value="${esc(est.q || '')}"></div>`;
  const propio = (est.q || '').trim().length < 2 && esPanteon(est.sec); // el panteón no es del SRD
  let cuerpo;
  if ((est.q || '').trim().length >= 2) {
    const r = buscar(est.q, grupos);
    cuerpo = r.length
      ? `<p class="tenue rg-cuenta">${r.length === 60 ? 'Más de 60' : r.length} resultado${r.length === 1 ? '' : 's'}</p><ul class="rg-resultados">${r.map(({ e, frag }) => `<li><button type="button" data-accion="regla-ir" data-id="${esc(e.id)}" data-desde-busqueda="1"><span class="rg-r-t">${esc(e.titulo)}</span><span class="rg-r-c">${esc(e.donde || padres(e).map((p) => p.titulo).join(' › ') || 'Capítulo')}${clave === 'dm' && e.grupo === 'jugador' ? ' · reglas de jugador' : ''}</span>${frag ? `<span class="rg-r-f">${frag}</span>` : ''}</button></li>`).join('')}</ul>`
      : '<p class="tenue">Nada coincide con esa búsqueda.</p>';
  } else if (esPanteon(est.sec)) {
    cuerpo = vistaPanteon(est.sec, { dm: clave === 'dm', qPrevia: est.qPrevia });
  } else if (est.sec && entradas.has(est.sec)) {
    const e = entradas.get(est.sec);
    const migas = padres(e);
    const [ant, sig] = hermanos(e);
    cuerpo = `<nav class="rg-migas" aria-label="Ubicación"><button type="button" data-accion="regla-ir" data-id="">Índice</button>${est.qPrevia ? `<button type="button" data-accion="regla-volver-busqueda">« ${esc(est.qPrevia)} »</button>` : ''}${migas.map((p) => `<button type="button" data-accion="regla-ir" data-id="${esc(p.id)}">${esc(p.titulo)}</button>`).join('')}</nav>
      <article class="rg-texto"><h2 class="rg-titulo">${esc(e.titulo)}</h2>${htmlEntrada(e)}</article>
      <nav class="rg-pasos">${ant ? `<button type="button" class="btn btn-peq" data-accion="regla-ir" data-id="${esc(ant.id)}">◀ ${esc(ant.titulo)}</button>` : '<span></span>'}${sig ? `<button type="button" class="btn btn-peq" data-accion="regla-ir" data-id="${esc(sig.id)}">${esc(sig.titulo)} ▶</button>` : ''}</nav>`;
  } else {
    const caps = datos[clave].capitulos;
    cuerpo = `<div class="rg-caps">${caps.map((c) => `<button type="button" class="rg-cap" data-accion="regla-ir" data-id="${esc(c.id)}"><span class="rg-cap-t">${esc(c.titulo)}</span><span class="rg-cap-n">${c.nodos.filter((n) => n[0] === 'h' && n[1] === 2).length || c.nodos.filter((n) => n[0] === 'h').length} apartados</span></button>`).join('')}<button type="button" class="rg-cap" data-accion="regla-ir" data-id="panteon"><span class="rg-cap-t">Panteón</span><span class="rg-cap-n">${clave === 'dm' ? 'Con los secretos del DM' : '12 dioses y 4 patrones'}</span></button></div>
      ${clave === 'dm' ? '<p class="tenue" style="font-size:14px">El buscador también encuentra las reglas de jugador.</p>' : ''}`;
  }
  return `<section class="panel rg" id="rg-panel">
    <h2 class="panel-titulo">${clave === 'dm' ? 'Reglas del DM' : 'Reglas'} <span class="extra">${propio ? 'Panteón propio' : 'SRD 5.2.1'}</span></h2>
    ${buscador}${cuerpo}${propio ? '' : pie}</section>`;
}

/* ---------- nombres enlazados desde el resto de la app ---------- */
const CAP = { conjuros: 'conjuros', dotes: 'dotes', clases: 'clases', origenes: 'origenes-de-personaje', glosario: 'glosario-de-reglas' };
const ALIAS = { agotamiento: 'cansancio', agotado: 'cansancio', arcanos: 'conocimiento arcano', restringido: 'apresado' };
const tituloLimpio = (t) => String(t).replace(/^Nivel \d+:\s*/, '').replace(/\s*\[[^\]]*\]$/, '').replace(/\s*\([^)]*\)$/, '');
const masculino = (n) => n.replace(/a$/, 'o'); // envenenada → envenenado
let nombres = null; // «tipo|nombre» → entrada
const rasgosEspecie = new Map(); // id de la especie → [entradas virtuales, una por rasgo]

function prepararNombres() {
  if (nombres || !datos.jugador) return !!nombres;
  nombres = new Map();
  const poner = (t, e) => { const k = `${t}|${norm(tituloLimpio(e.titulo))}`; if (!nombres.has(k)) nombres.set(k, e); };
  for (const e of entradas.values()) {
    if (e.grupo !== 'jugador' || e.i < 0) continue;
    const sup = () => { const l = padres(e); return l[l.length - 1].id; };
    if (e.id.startsWith('habilidad-')) poner('hab', e);
    else if (e.cap.id === CAP.conjuros && e.nivel === 4 && /^<i>.*(Truco|nivel \d)/i.test((e.cap.nodos[e.i + 1] || [])[1] || '')) poner('conj', e);
    else if (e.cap.id === CAP.dotes && e.nivel === 4) poner('dote', e);
    else if (e.cap.id === CAP.glosario && e.nivel === 4) { poner('concepto', e); if (/\[estado\]$/.test(e.titulo)) poner('estado', e); }
    else if (e.cap.id === CAP.origenes && e.nivel === 4) {
      const s = sup();
      if (s === 'descripciones-de-trasfondos') poner('trasfondo', e);
      else if (s === 'descripciones-de-las-especies') {
        poner('especie', e);
        // cada «Rasgo. texto» de la especie se puede ver por separado (no sale en el buscador)
        const ns = e.cap.nodos; const l = [];
        for (let j = e.i + 1; j < e.fin; j++) {
          const m = ns[j][0] === 'p' && String(ns[j][1]).match(/^<b><i>(.*?)\.?<\/i><\/b>/);
          if (l.length && !l[l.length - 1].hasta && (m || ns[j][2] === 'propio')) l[l.length - 1].hasta = j;
          if (m) l.push({ id: e.id, virtual: true, cap: e.cap, especie: e.titulo, desde: j, titulo: plano(m[1]) });
        }
        if (l.length && !l[l.length - 1].hasta) l[l.length - 1].hasta = e.fin;
        rasgosEspecie.set(e.id, l);
      }
    }
  }
  return true;
}

// Rasgo de clase o de especie. La clase y la raza de la ficha ayudan a no confundir rasgos con el mismo nombre.
function rasgo(n, clase, raza) {
  const cn = norm(clase); const rn = norm(raza).split(/[^a-z]+/).filter(Boolean); // por palabras: «Semielfo» no es «Elfo»
  const enNivel = (e) => /^Nivel \d+:/.test(e.titulo) || (e.nivel === 5 && /^Nivel \d+ de /.test((padres(e).slice(-1)[0] || {}).titulo || '')); // rasgo de clase o de subclase
  const deClase = [...entradas.values()].filter((e) => e.grupo === 'jugador' && e.cap.id === CAP.clases && enNivel(e) && norm(tituloLimpio(e.titulo)) === n);
  const claseDe = (e) => (padres(e).find((p) => p.nivel === 2) || {}).titulo || '';
  const mia = cn && deClase.find((e) => cn.startsWith(norm(claseDe(e)).slice(0, -1)));
  if (mia) return mia;
  const especies = [...rasgosEspecie.entries()]; const prop = especies.filter(([id]) => { const x = norm(entradas.get(id).titulo); return rn.some((w) => w === x || masculino(w) === x); });
  const base = n.split(':')[0].trim(); const singular = (t) => t.split(' ').map((w) => w.replace(/s$/, '')).join(' ');
  for (const [, l] of prop) { const x = l.find((v) => norm(v.titulo) === n) || (n.includes(':') && l.find((v) => singular(base).startsWith(singular(norm(v.titulo))) || singular(norm(v.titulo)).startsWith(singular(base)))) || (n.includes(':') && l.find((v) => norm(v.titulo).split(' ').pop() === base.split(' ').pop())); if (x) return x; }
  // sin clase ni raza que coincidan: solo si no hay duda
  const otros = especies.flatMap(([, l]) => l.filter((v) => norm(v.titulo) === n));
  if (!cn && deClase.length === 1) return deClase[0];
  if (!rn.length && otros.length === 1) return otros[0];
  return null;
}

export const reglasListas = () => prepararNombres();
export const reglasConError = () => !!errores.jugador;

// t: conj, dote, hab, rasgo, estado, concepto, trasfondo, especie o id · n: nombre → entrada o null
export function resolver({ t, n, clase, raza }) {
  if (!prepararNombres()) return null;
  if (t === 'id') return entradas.get(n) || null;
  let k = norm(n).trim();
  if (t === 'rasgo') {
    const d = k.match(/^dote:\s*(.*)$/); if (d) return resolver({ t: 'dote', n: d[1] });
    return rasgo(k, clase, raza);
  }
  if (t === 'dote') k = k.replace(/\s*\(.*\)$/, '');
  return nombres.get(`${t}|${k}`) || (ALIAS[k] && nombres.get(`${t}|${ALIAS[k]}`)) || (t === 'estado' && nombres.get(`estado|${masculino(k)}`)) || null;
}

// Etiqueta del panel: qué es esto, y el concepto que lo explica
function etiqueta(e) {
  const l = e.virtual ? [] : padres(e); const sup = l[l.length - 1] || {};
  if (e.virtual) return [`Rasgo de ${e.especie.toLowerCase()}`, 'Rasgo'];
  if (nombres.get(`hab|${norm(e.titulo)}`) === e) return ['Habilidad', 'Habilidad'];
  if (nombres.get(`conj|${norm(e.titulo)}`) === e) return /Truco/i.test((e.cap.nodos[e.i + 1] || [])[1] || '') ? ['Truco', 'Truco'] : ['Conjuro', 'Conjuro'];
  if (e.cap.id === CAP.dotes && e.nivel === 4) return [sup.titulo ? sup.titulo.replace(/^Dotes/, 'Dote').replace(/generales$/, 'general') : 'Dote', 'Dote'];
  if (e.cap.id === CAP.clases && /^Nivel \d+:/.test(e.titulo)) { const c = (l.find((p) => p.nivel === 2) || {}).titulo || ''; return [`Rasgo de ${c.toLowerCase()} · ${e.titulo.match(/^Nivel \d+/)[0].toLowerCase()}`, 'Rasgo']; }
  if (/\[estado\]$/.test(e.titulo)) return ['Estado', 'Estado'];
  if (nombres.get(`trasfondo|${norm(e.titulo)}`) === e) return ['Trasfondo', 'Trasfondo'];
  if (nombres.get(`especie|${norm(e.titulo)}`) === e) return ['Especie', 'Especie'];
  return [e.i < 0 ? 'Reglas' : e.cap.titulo, ''];
}

// Lo que necesita el panel para mostrar una entrada
export function fichaDeRegla(e) {
  const [etq, concepto] = etiqueta(e);
  const ns = e.cap.nodos;
  const html = e.virtual
    ? htmlNodos(ns.slice(e.desde, e.hasta).map((n, k) => (k ? n : [n[0], n[1].replace(/^<b><i>.*?<\/i><\/b>\s*/, ''), ...n.slice(2)])), 4)
    : htmlEntrada(e);
  const txt = e.virtual ? ns.slice(e.desde, e.hasta).map(textoNodo).join(' ').replace(/^[^.]*\.\s*/, '') : ns.slice(e.i + 1, e.fin).map(textoNodo).join(' ');
  return { id: e.id, titulo: e.virtual ? e.titulo : tituloLimpio(e.titulo), etq, concepto, html: html.replace(/data-accion="regla-ir"/g, 'data-accion="rp-ir"').replace(/ id="rg-/g, ' id="rp-'), texto: norm(txt).replace(/\s+/g, ' ') };
}
