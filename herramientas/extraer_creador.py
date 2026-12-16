"""Saca del SRD (reglas/reglas-jugador.json) los datos del creador de personajes: clases, especies y trasfondos.
Uso: python3 herramientas/extraer_creador.py reglas/reglas-jugador.json reglas/creador.json"""
import json, re, sys, html
d = json.load(open(sys.argv[1]))
cap = {c['titulo']: c['nodos'] for c in d['capitulos']}
plain = lambda h: re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', '', str(h)))).strip()
ATR = {'fuerza': 'FUE', 'destreza': 'DES', 'constitución': 'CON', 'inteligencia': 'INT', 'sabiduría': 'SAB', 'carisma': 'CAR'}
atrs = lambda t: [ATR[w] for w in re.findall(r'fuerza|destreza|constitución|inteligencia|sabiduría|carisma', t.lower())]

def opciones_equipo(t):
    t = plain(t)
    partes = re.split(r'\(([A-C])\)\s*', t)
    out = []
    for i in range(1, len(partes), 2):
        txt = partes[i + 1].strip().rstrip(';').strip()
        txt = re.sub(r'(,\s*|\s+)o$', '', txt).strip().rstrip(',;').strip()
        out.append({'letra': partes[i], 'texto': txt})
    return out

# ---------- clases ----------
n = cap['Clases']; clases = []
estandar = {}
for x in cap['Creación de personajes']:
    if x[0] == 't' and x[1].startswith('Conjunto estándar'):
        for f in x[2]:
            if f[0] == 0: estandar[plain(f[1])] = dict(zip(['FUE', 'DES', 'CON', 'INT', 'SAB', 'CAR'], [int(v) for v in f[2:8]]))
nombres = [x[2] for x in n if x[0] == 'h' and x[1] == 2]
for nom in nombres:
    i = [k for k, x in enumerate(n) if x[0] == 'h' and x[1] == 2 and x[2] == nom][0]
    j = next((k for k in range(i + 1, len(n)) if n[k][0] == 'h' and n[k][1] == 2), len(n))
    sec = n[i:j]
    basicos = next(x for x in sec if x[0] == 't' and x[1].startswith('Atributos básicos'))
    fila = {plain(f[1]).lower(): f[2] for f in basicos[2] if f[0] == 0}
    hab = plain(fila.get('competencias en habilidades', ''))
    mh = re.match(r'Elige (\w+):\s*(.*)', hab)
    num = {'una': 1, 'dos': 2, 'tres': 3, 'cuatro': 4}
    if mh:
        lista = [s.strip() for s in re.split(r',| o ', mh.group(2)) if s.strip()]
        habil = {'n': num.get(mh.group(1).lower(), 2), 'opciones': lista}
    else:
        m2 = re.match(r'Elige (\w+)(?: habilidades)? cualesquiera', hab, re.I)
        habil = {'n': num.get(m2.group(1).lower(), 3) if m2 else 2, 'opciones': ['*']}
    tabla = next(x for x in sec if x[0] == 't' and x[1].startswith('Rasgos de ') and x[1].lower().startswith('rasgos de ' + nom.lower()[:4]))
    cab = [plain(c) for c in tabla[2][0][1:]]
    f1 = [plain(c) for c in tabla[2][1][1:]]
    col = dict(zip(cab, f1))
    lanz = None
    apt = next((plain(x[1]) for x in sec if x[0] == 'p' and 'Aptitud mágica' in plain(x[1])), '')
    if apt:
        a = atrs(apt.split('.', 1)[1] if '.' in apt else apt)
        g = lambda k: int(col[k]) if col.get(k, '—').isdigit() else 0
        lanz = {'aptitud': a[0] if a else '', 'trucos': g('Trucos'), 'preparados': g('Conjuros preparados'),
                'espacios': g('Espacios de conjuro') if 'Espacios de conjuro' in col else g('1'), 'pacto': 'Espacios de conjuro' in col}
    # Tabla completa de la clase (niveles 1–20) y rasgos por nivel (sin los de la subclase, que maneja el DM)
    tabla_completa = [dict(zip(cab, [plain(c) for c in f[1:]])) for f in tabla[2][1:] if f and f[0] == 0]
    fin_clase = next((k for k, x in enumerate(sec) if x[0] == 'h' and x[1] == 3 and x[2].startswith('Subclase de')), len(sec))
    rasgos_nivel = {}
    for k, x in enumerate(sec[:fin_clase]):
        mn = re.match(r'^Nivel (\d+):\s*(.*)$', x[2]) if x[0] == 'h' else None
        if mn:
            txt = []
            for y in sec[k + 1:fin_clase]:
                if y[0] == 'h': break
                if y[0] in ('p', 'li'): txt.append(plain(y[1]))
                elif y[0] == 't': txt.append(' / '.join(' · '.join(plain(c) for c in f[1:]) for f in y[2] if isinstance(f, list)))
            rasgos_nivel.setdefault(mn.group(1), []).append({'nombre': mn.group(2).strip(), 'texto': ' '.join(txt)})
    rasgos = []
    for k, x in enumerate(sec):
        if x[0] == 'h' and x[2].startswith('Nivel 1:'):
            txt = []
            for y in sec[k + 1:]:
                if y[0] == 'h': break
                if y[0] in ('p', 'li'): txt.append(plain(y[1]))
            rasgos.append({'nombre': x[2].split(':', 1)[1].strip(), 'texto': ' '.join(txt)})
    dado = int(re.search(r'1d(\d+)', plain(fila.get('dado de puntos de golpe', 'd8'))).group(1))
    clases.append({'nombre': nom, 'principal': plain(fila.get('característica principal', '')), 'dado': dado,
        'salvaciones': atrs(plain(fila.get('competencias en tiradas de salvación', ''))), 'habilidades': habil,
        'armas': plain(fila.get('competencias con armas', '')).replace('Amas', 'Armas'), 'armaduras': plain(fila.get('entrenamiento con armaduras', '')),
        'herramientas': plain(fila.get('competencias con herramientas', '')), 'equipo': opciones_equipo(fila.get('equipo inicial', '')),
        'rasgos': rasgos, 'lanzador': lanz, 'estandar': estandar.get(nom, {}), 'nivel1': col, 'tabla': tabla_completa, 'rasgosNivel': rasgos_nivel})

# ---------- trasfondos y especies ----------
o = cap['Orígenes de personaje']
def secciones_h4(desde, hasta):
    i = [k for k, x in enumerate(o) if x[0] == 'h' and x[2] == desde][0]
    j = [k for k, x in enumerate(o) if x[0] == 'h' and x[2] == hasta][0] if hasta else len(o)
    out = []; cur = None
    for x in o[i + 1:j]:
        if x[0] == 'h' and x[1] == 4: cur = [x[2], []]; out.append(cur)
        elif x[0] == 'h': cur = None
        elif cur: cur[1].append(x)
    return out
trasfondos = []
for nom, nodos in secciones_h4('Descripciones de trasfondos', 'Especies de personaje'):
    meta = ' '.join(plain(x[1]) for x in nodos if x[0] == 'p')
    get = lambda k, sig: (re.search(k + r':\s*(.*?)(?=\s*(?:' + sig + r'):|$)', meta) or [None, ''])[1].strip()
    hab = get('Competencias en habilidades', 'Competencia con herramientas|Equipo')
    eq = next((x[1] for x in nodos if x[0] == 'p' and 'Equipo:' in plain(x[1])), '')
    trasfondos.append({'nombre': nom, 'atributos': atrs(get('Puntuaciones de característica', 'Dote')),
        'dote': re.sub(r'\s*\(consulta.*?\)', '', get('Dote', 'Competencias en habilidades')),
        'habilidades': [h.strip() for h in re.split(r' e | y |,', hab) if h.strip()],
        'herramienta': re.sub(r'\s*\(consulta.*?\)', '', get('Competencia con herramientas', 'Equipo')), 'equipo': opciones_equipo(eq.split('</b>', 1)[-1] if eq else '')})
especies = []
for nom, nodos in secciones_h4('Descripciones de las especies', None):
    meta = ' '.join(plain(x[1]) for x in nodos if x[0] == 'p' and len(x) > 2 and x[2] == 'meta')
    get = lambda k, sig: (re.search(k + r':\s*(.*?)(?=\s*(?:' + sig + r'):|$)', meta) or [None, ''])[1].strip()
    rasgos = []; opciones = []; titulo_op = ''
    for x in nodos:
        if x[0] == 'p' and len(x) > 2 and x[2] == 'meta': continue
        if x[0] == 'p':
            h = x[1]; m = re.match(r'^<b><i>(.*?)\.?</i></b>\s*(.*)$', h)
            mo = re.match(r'^<b>([^<]*?)\.</b>\s*(.*)$', h)
            if m: rasgos.append({'nombre': plain(m.group(1)).rstrip('.'), 'texto': plain(m.group(2))})
            elif mo: opciones.append({'nombre': plain(mo.group(1)), 'texto': plain(mo.group(2))})
            elif rasgos and not plain(h).startswith('Como '): rasgos[-1]['texto'] += ' ' + plain(h)
        elif x[0] == 't' and not opciones:
            titulo_op = x[1]
            for f in x[2]:
                if f[0] == 0: opciones.append({'nombre': plain(f[1]), 'texto': plain(f[2]) if len(f) > 2 else ''})
    vel = get('Velocidad', 'XXXX')
    especies.append({'nombre': nom, 'tipo': get('Tipo de criatura', 'Tamaño'), 'tamano': get('Tamaño', 'Velocidad'), 'velocidad': vel,
        'rasgos': rasgos, 'opciones': opciones, 'tituloOpciones': titulo_op})
# ---------- dotes ----------
dn = cap['Dotes']; dotes = []; categoria = ''
for k, x in enumerate(dn):
    if x[0] == 'h' and x[1] == 3 and x[2].startswith('Dotes'): categoria = x[2].replace('Dotes de ', '').replace('Dotes ', '').strip()
    if x[0] == 'h' and x[1] == 4:
        cab_d = ''; txt = []
        for y in dn[k + 1:]:
            if y[0] == 'h': break
            if y[0] == 'p' and not cab_d and plain(y[1]).startswith('Dote'): cab_d = plain(y[1]); continue
            if y[0] in ('p', 'li'): txt.append(plain(y[1]))
        dotes.append({'nombre': x[2], 'categoria': categoria, 'cabecera': cab_d, 'texto': ' '.join(txt), 'repetible': 'Repetible' in ' '.join(txt)})
# Especies fuera del SRD (texto propio de la mesa)
import os
_extra = os.path.join(os.path.dirname(sys.argv[2]), 'especies-extra.json')
if os.path.exists(_extra):
    especies += json.load(open(_extra))['especies']
    especies.sort(key=lambda e: e['nombre'])
# Trasfondos oficiales fuera del SRD (texto propio de la mesa)
_extra_t = os.path.join(os.path.dirname(sys.argv[2]), 'trasfondos-extra.json')
if os.path.exists(_extra_t):
    trasfondos += json.load(open(_extra_t))['trasfondos']
    trasfondos.sort(key=lambda t: t['nombre'])
json.dump({'formato': 'mesa-del-dm/creador', 'fuente': 'SRD 5.2.1 en español (CC-BY-4.0)', 'clases': clases, 'especies': especies, 'trasfondos': trasfondos, 'dotes': dotes},
          open(sys.argv[2], 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(clases), 'clases', len(especies), 'especies', len(trasfondos), 'trasfondos', file=sys.stderr)
