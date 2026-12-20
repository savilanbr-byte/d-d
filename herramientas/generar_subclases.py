"""Arma reglas/subclases.json: las 48 subclases de D&D 2024 (4 por clase).
Las 12 del SRD 5.2.1 salen de reglas-jugador.json (texto oficial, CC-BY-4.0).
Las otras 36 vienen de subclases-extra.json, con texto propio de la Mesa del DM.
Uso: python3 herramientas/generar_subclases.py reglas"""
import html, json, os, re, sys, unicodedata
D = sys.argv[1] if len(sys.argv) > 1 else 'reglas'
leer = lambda n: json.load(open(os.path.join(D, n), encoding='utf-8'))
plano = lambda h: html.unescape(re.sub(r'<[^>]+>', '', h)).strip()
cap = lambda t: t[:1].upper() + t[1:]
CLASES = {'bárbaro': 'Bárbaro', 'bardo': 'Bardo', 'brujo': 'Brujo', 'clérigo': 'Clérigo', 'druida': 'Druida', 'explorador': 'Explorador',
          'guerrero': 'Guerrero', 'hechicero': 'Hechicero', 'mago': 'Mago', 'monje': 'Monje', 'paladín': 'Paladín', 'pícaro': 'Pícaro'}

def conjuros_de_filas(filas):
    """Filas «nivel → conjuros» de una tabla del SRD → {"3": [...], ...}"""
    r = {}
    for f in filas:
        if f[0] != 0: continue
        m = re.match(r'\s*(\d+)', plano(f[1]))
        if m: r[m.group(1)] = [cap(plano(x)) for x in re.findall(r'<i>(.*?)</i>', f[2])]
    return r

def texto_nodos(ns):
    partes = []
    for n in ns:
        if n[0] in ('p', 'li'):
            t = plano(n[1])
            partes.append(('• ' if n[0] == 'li' else '') + t)
        elif n[0] == 't':
            partes.append(n[1] + ': ' + ' / '.join(' · '.join(plano(c) for c in f[1:]) for f in n[2] if f[0] == 0))
        elif n[0] == 'k':
            partes.append(n[1] + ':')
    return '\n'.join(p for p in partes if p)

def srd():
    ns = next(c for c in leer('reglas-jugador.json')['capitulos'] if c['id'] == 'clases')['nodos']
    out = []
    for i, n in enumerate(ns):
        if n[0] != 'h' or n[1] != 3: continue
        m = re.match(r'Subclase de (\S+): (.+)', n[2])
        if not m: continue
        fin = next((j for j in range(i + 1, len(ns)) if ns[j][0] == 'h' and ns[j][1] <= 3), len(ns))
        cuerpo = ns[i + 1:fin]
        primera = next((j for j, x in enumerate(cuerpo) if x[0] == 'h'), len(cuerpo))
        intro = [plano(x[1]) for x in cuerpo[:primera] if x[0] in ('p', 'li')]
        sc = {'clase': CLASES[m.group(1).lower()], 'nombre': m.group(2)[0].upper() + m.group(2)[1:], 'srd': True, 'id': n[3],
              'lema': intro[0] if intro else '', 'descripcion': '\n'.join(intro[1:]), 'rasgos': [], 'conjuros': {}}
        hs = [j for j, x in enumerate(cuerpo) if x[0] == 'h' and x[1] == 4]
        for k, j in enumerate(hs):
            h = cuerpo[j]; sig = hs[k + 1] if k + 1 < len(hs) else len(cuerpo)
            mm = re.match(r'Nivel (\d+): (.+)', h[2])
            if not mm: continue
            nodos = cuerpo[j + 1:sig]
            if re.match(r'(?i)conjuros', mm.group(2)):
                tablas = [x for x in nodos if x[0] == 't']
                if len(tablas) == 1: sc['conjuros'] = conjuros_de_filas(tablas[0][2])
                elif not tablas:  # tabla escrita como párrafos «3 <i>…</i>, <i>…</i>»
                    for x in nodos:
                        if x[0] == 'p' and len(x) > 2 and x[2] == 'meta':
                            mt = re.match(r'\s*(\d+)\s', plano(x[1]))
                            if mt: sc['conjuros'][mt.group(1)] = [cap(plano(y)) for y in re.findall(r'<i>(.*?)</i>', x[1])]
                else:  # varias tablas (círculo de la tierra): una por terreno
                    sc['conjurosOpcion'] = {'k': 'terreno', 'titulo': 'Terreno', 'ops': {t[1].replace('Terreno ', '').capitalize(): conjuros_de_filas(t[2]) for t in tablas}}
            sc['rasgos'].append({'nivel': int(mm.group(1)), 'nombre': mm.group(2), 'texto': texto_nodos(nodos), 'regla': h[3]})
        out.append(sc)
    return out

extra = leer('subclases-extra.json')
lista = srd()
datos_srd = {s['nombre']: s for s in extra.get('srd', [])}  # resumen, recursos, elecciones… de las del SRD
for s in lista:
    s.update({k: v for k, v in datos_srd.get(s['nombre'], {}).items() if k != 'nombre'})
slug = lambda t: re.sub(r'[^a-z0-9]+', '-', ''.join(c for c in unicodedata.normalize('NFD', t.lower()) if not unicodedata.combining(c))).strip('-')
lista += [{**s, 'srd': False, 'id': slug(f"subclase de {s['clase']}: {s['nombre']}")} for s in extra['subclases']]
orden = list(CLASES.values())
lista.sort(key=lambda s: (orden.index(s['clase']), not s['srd'], s['nombre']))
json.dump({'formato': 'mesa-del-dm/subclases', 'fuente': 'SRD 5.2.1 (CC-BY-4.0) para las marcadas srd; el resto, resumen propio de la Mesa del DM del Manual del Jugador 2024',
           'subclases': lista, 'conjurosExtra': extra.get('conjurosExtra', {})}, open(os.path.join(D, 'subclases.json'), 'w', encoding='utf-8'), ensure_ascii=False, separators=(',', ':'))
print(len(lista), 'subclases', file=sys.stderr)
