"""Arma reglas/reglas-extra.json: lo que la pestaña Reglas añade al SRD (habilidades explicadas, conceptos, dotes, trasfondos, especies y subclases fuera del SRD).
Sale de explicaciones.json, trasfondos-extra.json, especies-extra.json y subclases-extra.json. Uso: python3 herramientas/generar_reglas_extra.py reglas"""
import html, json, os, re, sys, unicodedata
D = sys.argv[1] if len(sys.argv) > 1 else 'reglas'
leer = lambda n: json.load(open(os.path.join(D, n), encoding='utf-8'))
slug = lambda t: re.sub(r'[^a-z0-9]+', '-', ''.join(c for c in unicodedata.normalize('NFD', t.lower()) if not unicodedata.combining(c))).strip('-')
e = lambda t: html.escape(t, quote=False)
NOMBRE = {'FUE': 'Fuerza', 'DES': 'Destreza', 'CON': 'Constitución', 'INT': 'Inteligencia', 'SAB': 'Sabiduría', 'CAR': 'Carisma'}
unir = lambda l: l[0] + (' e ' if re.match(r'(?i)h?i', l[1]) else ' y ') + l[1]
PROPIO = ['p', 'Texto de la Mesa del DM: no viene del SRD.', 'propio']
out = []
def poner(cap, padre, nivel, prefijo, titulo, nodos):
    out.append({'cap': cap, 'padre': padre, 'nivel': nivel, 'id': f'{prefijo}-{slug(titulo)}', 'titulo': titulo, 'nodos': nodos})

x = leer('explicaciones.json')
for h in x['habilidades']:
    nodos = [['p', f"<i>Habilidad de {h['atributo']}</i>"], ['p', e(h['texto'])], ['p', '<b>Se usa para:</b>']] + [['li', e(t)] for t in h['ejemplos']]
    if h['ojo']: nodos.append(['p', f"<b>Ojo:</b> {e(h['ojo'])}"])
    poner('como-jugar', 'lista-de-habilidades', 5, 'habilidad', h['nombre'], nodos + [PROPIO])
for c in x['conceptos']:
    poner('glosario-de-reglas', 'definiciones-de-las-reglas', 4, 'concepto', c['nombre'], [['p', p] for p in c['parrafos']] + [PROPIO])

dotes = {}
for t in leer('trasfondos-extra.json')['trasfondos']:
    if t.get('doteTexto'): dotes[t['dote']] = t['doteTexto']
    eq = ', o '.join(f"({q['letra']}) {e(q['texto'])}" for q in t['equipo'])
    poner('origenes-de-personaje', 'descripciones-de-trasfondos', 4, 'trasfondo', t['nombre'], [
        ['p', e(t['descripcion'])],
        ['p', f"<b>Puntuaciones de característica:</b> {', '.join(NOMBRE[a] for a in t['atributos'])} <b>Dote:</b> {e(t['dote'])}", 'meta'],
        ['p', f"<b>Competencias en habilidades:</b> {unir(t['habilidades'])} <b>Competencia con herramientas:</b> {e(t['herramienta'])} <b>Equipo:</b> <i>elige {' o '.join(q['letra'] for q in t['equipo'])}:</i> {eq}", 'meta'],
        PROPIO])
for n, txt in dotes.items():
    poner('dotes', 'dotes-de-origen', 4, 'dote', n, [['p', '<i>Dote de origen</i>'], ['p', e(txt)], PROPIO])

for s in leer('especies-extra.json')['especies']:
    nodos = ([['p', e(s['descripcion'])]] if s.get('descripcion') else []) + [
        ['p', f"<b>Tipo de criatura:</b> {e(s['tipo'])} <b>Tamaño:</b> {e(s['tamano'])}", 'meta'], ['p', f"<b>Velocidad:</b> {e(s['velocidad'])}", 'meta']]
    for k, r in enumerate(s['rasgos']):
        nodos.append(['p', f"<b><i>{e(r['nombre'])}.</i></b> {e(r['texto'])}"])
        if k == 0: nodos += [['p', f"<b>{e(o['nombre'])}.</b> {e(o['texto'])}"] for o in s.get('opciones', [])]
    poner('origenes-de-personaje', 'descripciones-de-las-especies', 4, 'especie', s['nombre'], nodos + [PROPIO])
# Subclases fuera del SRD: van en Clases, tras la del SRD de su clase
def parrafos(t):
    return [['li', e(x[2:])] if x.startswith('• ') else ['p', e(x)] for x in t.split('\n') if x.strip()]
for sc in leer('subclases-extra.json')['subclases']:
    titulo = f"Subclase de {sc['clase'].lower()}: {sc['nombre']}"; base = 'subclase-' + slug(f"{sc['clase']} {sc['nombre']}")
    nodos = [['p', f"<i>{e(sc['lema'])}</i>"], ['p', e(sc['descripcion'])]]
    for r in sc['rasgos']:
        nodos.append(['h', 4, f"Nivel {r['nivel']}: {r['nombre']}", f"{base}-nivel-{r['nivel']}-{slug(r['nombre'])}"])
        if r.get('tablaConjuros'):  # como en el SRD: una tabla «Nivel de X | Conjuros»
            lineas = r['texto'].split('\n'); filas = [l for l in lineas if l.startswith('• Desde el nivel')]
            clase = re.match(r'• Desde el nivel \d+ de (.+?):', filas[0]).group(1)
            nodos += [['p', e(lineas[0])], ['t', r['nombre'], [[1, f'<b>Nivel de {clase}</b>', '<b>Conjuros</b>']] + [[0, re.match(r'• Desde el nivel (\d+)', l).group(1), ', '.join(f'<i>{e(x)}</i>' for x in l.split(': ', 1)[1].rstrip('.').split(', '))] for l in filas]]]
            nodos += parrafos('\n'.join(l for l in lineas[1:] if l not in filas))
        else: nodos += parrafos(r['texto'])
    out.append({'cap': 'clases', 'padre': slug(sc['clase']), 'nivel': 3, 'id': base, 'titulo': titulo, 'nodos': nodos + [['p', 'Resumen propio de la Mesa del DM del Manual del Jugador 2024: no viene del SRD.', 'propio']]})
json.dump({'formato': 'mesa-del-dm/reglas-extra', 'entradas': out}, open(os.path.join(D, 'reglas-extra.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'entradas', file=sys.stderr)
