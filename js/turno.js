/* Checklist de turno: qué puede hacer un personaje en su turno, leído de su ficha.
   Todo aquí es puro (sin DOM ni estado): js/app.js arma el contexto y dibuja.
   Tipos: acc (acción), adi (acción adicional), rea (reacción), lib (no gasta acción: «una vez por turno», «no requiere acción»…). */
const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const clave = (t) => sinTildes(t).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const TIPOS_TURNO = {
  acc: ['Acción', 'una por turno'],
  adi: ['Acción adicional', 'una por turno'],
  lib: ['Sin gastar acción', 'cuando se cumple lo que pide'],
  rea: ['Reacción', 'una por ronda, también en turnos ajenos'],
};

// Patrones sobre el texto sin tildes ni mayúsculas
const PATRONES = [
  ['adi', /(como|con|mediante|usando|gastando) (una |tu )?accion adicional|(llevar a cabo|realizar|usar|hacer|emplear) (una |tu )?accion adicional|accion adicional para|una accion adicional,? (puedes|para)/],
  ['rea', /(llevar a cabo|realizar|usar|hacer|emplear|gastar) (una |tu )?reaccion|(como|con|mediante|usando) (una |tu )?reaccion|reaccion para|una reaccion,? (puedes|para)/],
  ['acc', /(como|con|mediante|usando) (una |la )?accion de (magia|atacar|utilizar|ayudar|influir|buscar|estudiar)|(como|con|mediante) una accion\b(?! adicional)|(llevar a cabo|realizar|usar) (una|la) accion de magia|cuando (lleves|realices|lleves a cabo) la accion de atacar/],
];
const UNA_VEZ = /una vez (en cada uno de tus turnos|por turno|en cada turno|durante cada uno de tus turnos)/;
const SIN_ACCION = /\(no requiere (una )?accion\)|no requiere (ninguna )?accion/;
// Frases que nombran una acción sin que el personaje la use (lo que le pasa a otro, cómo se termina algo…)
const NEGATIVO = /no puedes (llevar a cabo|realizar|usar|hacer) (reacciones|acciones adicionales)|no puede(s)? (llevar a cabo|realizar|usar) (una )?reaccion|que no requiera una reaccion|solo podra (moverse|realizar)|como parte de la accion adicional|cuando uses tu rasgo .{0,30} con una accion adicional|poner fin|desaparecer|repliegues|lo termines/;

// Rasgos de clase que el texto no deja claros: [tipo, frase]. Vacío = no sale en la lista (lo cubre otra fila o no es de combate).
const FIJOS = {
  'ataque-adicional': [], 'dos-ataques-adicionales': [], 'tres-ataques-adicionales': [],
  'accion-subita': [['lib', 'Una acción más en este turno (no sirve para lanzar conjuros). Al marcarla se abre una segunda acción.']],
  'desplazamiento-tactico': [], 'salto-instintivo': [], 'mente-tactica': [], 'golpe-astuto-mejorado': [],
  'castigo-de-paladin': [['adi', 'Castigo divino sin gastar espacio, una vez por descanso largo: justo después de acertar cuerpo a cuerpo.']],
  'concentracion-de-monje': [['adi', 'Ráfaga de golpes (dos ataques sin armas, 1 punto), Defensa paciente o Paso del viento.']],
  'metamagia': [['lib', 'Al lanzar un conjuro, gasta puntos de hechicería para cambiarlo (una opción por conjuro).']],
  'ataque-temerario': [['lib', 'Al hacer tu primer ataque del turno: ventaja en los de Fuerza, pero te atacan con ventaja hasta tu siguiente turno.']],
  'golpe-astuto': [['lib', 'Al hacer daño de Ataque furtivo, cambia dados por un efecto: veneno, tropiezo o retirada.']],
  'golpe-brutal': [['lib', 'Con Ataque temerario: renuncia a la ventaja en un ataque y, si acierta, +1d10 y un efecto.']],
  'indomito': [['lib', 'Repite una salvación fallada sumando tu nivel de guerrero.']],
  'intercesion-divina': [['acc', 'Como acción de magia, lanza un conjuro de clérigo de nivel 5 o menos sin gastar espacio.']],
  'abjurar-de-los-enemigos': [['acc', 'Como acción de magia, gasta Canalizar divinidad para sobrecoger a tus enemigos.']],
  'golpes-taimados': [['lib', 'Al hacer daño de Ataque furtivo: nuevos efectos de Golpe astuto (aturdir, noquear, oscurecer).']],
  'ataque-furtivo': (n) => [['lib', `+${Math.ceil(n / 2)}d6 al acertar, una vez por turno, con arma sutil o a distancia, si tienes ventaja o un aliado a 1,5 m del objetivo.`]],
};

// Recursos que gasta un rasgo, por su nombre o por lo que dice el texto
const RECURSO_POR_NOMBRE = { furia: 'furia', 'tomar-aliento': 'tomar-aliento', 'forma-salvaje': 'forma-salvaje', 'imponer-las-manos': 'imponer-manos', 'inspiracion-bardica': 'inspiracion', 'concentracion-de-monje': 'concentracion', 'fuente-de-magia': 'hechiceria', metamagia: 'hechiceria', 'canalizar-divinidad': 'canalizar', 'castigo-de-paladin': '' };
const RECURSO_POR_TEXTO = [[/uso de (tu rasgo |tu )?canalizar divinidad/, 'canalizar'], [/uso de (tu rasgo |tu )?forma salvaje/, 'forma-salvaje'], [/puntos? de concentracion/, 'concentracion'], [/puntos? de hechiceria/, 'hechiceria'], [/uso de (tu )?inspiracion bardica/, 'inspiracion']];

const oraciones = (texto) => String(texto || '').replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¿¡•])|\s*•\s*/).map((s) => s.trim()).filter(Boolean);
function recortar(o) {
  if (o.length <= 170) return o;
  const c = o.slice(0, 165); return c.slice(0, c.lastIndexOf(' ')).replace(/[,;:]$/, '') + '…';
}
// Primera oración que cumple el patrón (si es muy corta, con la anterior delante)
function frase(texto, re) {
  const os = oraciones(texto);
  const i = os.findIndex((x) => re.test(sinTildes(x)) && !NEGATIVO.test(sinTildes(x)));
  if (i < 0) return '';
  return recortar(os[i].length < 45 && i > 0 ? `${os[i - 1]} ${os[i]}` : os[i]);
}

// [{ t, d }] de un rasgo de la ficha ({ nombre, texto })
export function tiposDeRasgo(r, nivel = 1) {
  if (!r || !r.nombre) return [];
  const k = clave(String(r.nombre).replace(/^dote:\s*/i, ''));
  if (FIJOS[k]) return (typeof FIJOS[k] === 'function' ? FIJOS[k](nivel) : FIJOS[k]).map(([t, d]) => ({ t, d }));
  if (!r.texto) return [];
  const t = sinTildes(r.texto); const res = [];
  for (const [tipo, re] of PATRONES) { if (!re.test(t)) continue; const d = frase(r.texto, re); if (d) res.push({ t: tipo, d }); }
  if (UNA_VEZ.test(t)) { const d = frase(r.texto, UNA_VEZ); if (d) res.push({ t: 'lib', d }); }
  else if (!res.length && SIN_ACCION.test(t)) { const d = frase(r.texto, SIN_ACCION); if (d) res.push({ t: 'lib', d }); }
  // la misma frase no se repite en dos tipos: se queda el primero
  return res.filter((x, i) => res.findIndex((y) => y.d === x.d) === i);
}

// { id, propio }: propio = el recurso es del rasgo mismo (marcarlo puede gastar un uso); si no, solo se muestra
export function recursoDeRasgo(r, recursos) {
  const k = clave(r.nombre); const ids = new Set(recursos.map((x) => x.id));
  const porNombre = recursos.find((x) => clave(x.nombre) === k);
  if (porNombre) return { id: porNombre.id, propio: true };
  if (k in RECURSO_POR_NOMBRE) return { id: ids.has(RECURSO_POR_NOMBRE[k]) ? RECURSO_POR_NOMBRE[k] : '', propio: true };
  const t = sinTildes(r.texto);
  for (const [re, id] of RECURSO_POR_TEXTO) if (re.test(t) && ids.has(id)) return { id, propio: false };
  return { id: '', propio: false };
}

// Tiempo de lanzamiento de un conjuro → tipo
export function tipoDeConjuro(c) {
  const t = sinTildes(c && c.tiempo);
  if (/^accion adicional/.test(t)) return 'adi';
  if (/^reaccion/.test(t)) return 'rea';
  if (/^accion/.test(t) || !t) return 'acc';
  return ''; // 1 minuto o más: no es de combate
}

// Recursos que se cuentan por usos (marcar gasta uno); los demás son reservas de puntos que se ajustan a mano
const RESERVAS = /^(imponer-manos|hechiceria|concentracion)$|^sub-/;
export const gastaUso = (rec) => !!rec && !RESERVAS.test(rec.id) && +rec.max <= 10;

/* Opciones del turno.
   ctx = { nivel, rasgos, recursos [{id, nombre, max, quedan}], conjuros [{k, nombre, nivel, tiempo}], nAtaques, armas [nombres equipados],
           ligeras (n.º de armas ligeras equipadas), mellar (bool), pocion (bool) }
   Devuelve [{ k, t, n, d, de: 'rasgo'|'conj'|'comun', rec, gasta }] */
export function opcionesTurno(ctx) {
  const ops = []; const recursos = ctx.recursos || [];
  const recPor = (id) => recursos.find((x) => x.id === id);
  ops.push({ k: 'atacar', t: 'acc', n: 'Atacar', de: 'comun', d: `${ctx.nAtaques > 1 ? `${ctx.nAtaques} ataques (Ataque adicional); puedes moverte entre uno y otro.` : 'Un ataque.'}${ctx.armas && ctx.armas.length ? ` Con: ${ctx.armas.join(', ')}.` : ''}` });
  const conj = ctx.conjuros || [];
  const deAccion = conj.filter((c) => tipoDeConjuro(c) === 'acc');
  if (deAccion.length) {
    const trucos = deAccion.filter((c) => !+c.nivel).map((c) => c.nombre); const otros = deAccion.filter((c) => +c.nivel).map((c) => c.nombre);
    ops.push({ k: 'conjuro', t: 'acc', n: 'Lanzar un conjuro', de: 'comun', d: [trucos.length ? `Trucos: ${trucos.join(', ')}.` : '', otros.length ? `Con espacio: ${otros.join(', ')}.` : ''].filter(Boolean).join(' ') });
  }
  for (const r of ctx.rasgos || []) {
    if (!r || !r.nombre) continue;
    const tipos = tiposDeRasgo(r, ctx.nivel || 1); if (!tipos.length) continue;
    const { id: recId, propio } = recursoDeRasgo(r, recursos); const rec = recPor(recId);
    for (const x of tipos) ops.push({ k: `r:${clave(r.nombre)}:${x.t}`, t: x.t, n: r.nombre, d: x.d, de: 'rasgo', rec: recId, gasta: propio && x.t !== 'lib' && gastaUso(rec) });
  }
  for (const c of conj) {
    const t = tipoDeConjuro(c); if (t !== 'adi' && t !== 'rea') continue;
    if (ops.some((o) => o.de === 'conj' && o.n === c.nombre)) continue;
    ops.push({ k: `c:${c.k}`, t, n: c.nombre, de: 'conj', d: `${+c.nivel ? `Conjuro de nivel ${c.nivel}: gasta un espacio.` : 'Truco.'} ${String(c.tiempo).replace(/^(Acción adicional|Reacción),?\s*/i, '').replace(/^que (realizas|llevas a cabo) /i, '').replace(/^./, (m) => m.toUpperCase())}`.trim() });
  }
  if ((ctx.ligeras || 0) >= 2) ops.push({ k: 'ligera', t: 'adi', n: 'Segundo ataque con arma ligera', de: 'comun', d: `Con la otra arma ligera, sin sumar el modificador al daño.${ctx.mellar ? ' Con la maestría Mellar va dentro de la acción Atacar y deja libre la adicional.' : ''}` });
  if (ctx.pocion) ops.push({ k: 'pocion', t: 'adi', n: 'Poción de curación', de: 'comun', d: 'Beberla o dársela a alguien a 1,5 m: cura 2d4 + 2.' });
  ops.push({ k: 'oportunidad', t: 'rea', n: 'Ataque de oportunidad', de: 'comun', d: 'Un ataque cuerpo a cuerpo cuando un enemigo sale de tu alcance.' });
  return ops;
}

// Acciones comunes, como botones cortos dentro de «Acción»
export const ACCIONES_COMUNES = [['correr', 'Correr'], ['destrabarse', 'Destrabarse'], ['esquivar', 'Esquivar'], ['ayudar', 'Ayudar'], ['esconderse', 'Esconderse'], ['utilizar', 'Usar un objeto'], ['preparar', 'Preparar'], ['otra', 'Otra']];

/* Estado del turno guardado en combate/turnos/<id>: { t: '<ronda>:<pid del turno>', u: { k: 1 }, rea: { k, hasta: [ronda, posición] }, fin }
   - u vale solo para el turno t: cuando empieza otro turno del personaje se ve vacío.
   - la reacción dura hasta el principio del siguiente turno del personaje (hasta). */
export const marcaTurno = (ronda, pid) => `${ronda}:${pid}`;
export function reaccionUsada(st, ronda, pos) {
  const h = st && st.rea && st.rea.hasta; if (!h) return '';
  return ronda < h[0] || (ronda === h[0] && pos < h[1]) ? st.rea.k : '';
}
// Hasta cuándo dura una reacción usada ahora (ronda, posición del turno actual) si el personaje juega en la posición mia
export const hastaReaccion = (ronda, pos, mia) => (pos < mia ? [ronda, mia] : [ronda + 1, mia]);
