#!/usr/bin/env python3
"""Saca del SRD 5.2.1 (español) las armas, armaduras, herramientas, equipo de aventureros
y objetos mágicos, listos para importar en DM → Objetos (formato mesa-del-dm/objetos).

Uso: python3 herramientas/extraer_objetos.py [salida]
     (por defecto reglas/objetos-srd.json)
"""
import html
import json
import re
import sys
import unicodedata
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
SALIDA = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / 'reglas' / 'objetos-srd.json'


def lista_js(nombre):
    t = (RAIZ / 'js' / 'equipo.js').read_text(encoding='utf-8')
    i = t.index(f'export const {nombre} = ') + len(f'export const {nombre} = ')
    j = t.index('\n];', i) + 2
    return json.loads(t[i:j])


ARMAS = lista_js('ARMAS')
ARMADURAS = lista_js('ARMADURAS')


def norm(t):
    return unicodedata.normalize('NFD', t.lower()).encode('ascii', 'ignore').decode()


def limpio(t):
    t = re.sub(r'<br\s*/?>', '\n', t)
    t = re.sub(r'<[^>]+>', '', t)
    return re.sub(r'[ \t]*\n[ \t]*', '\n', re.sub(r'[ \t]+', ' ', html.unescape(t))).strip()


def texto_de(nodos):
    """Párrafos, listas y tablas → texto con saltos de línea"""
    partes = []
    for n in nodos:
        if n[0] == 'p':
            partes.append(limpio(n[1]))
        elif n[0] == 'li':
            partes.append('• ' + limpio(n[1] if isinstance(n[1], str) else ' '.join(map(str, n[1]))))
        elif n[0] == 't':
            filas = [' · '.join(limpio(str(c)) for c in f[1:]) for f in n[2]]
            partes.append((limpio(n[1]) + ':\n' if n[1] else '') + '\n'.join(filas))
    return '\n\n'.join(p for p in partes if p)


def arma(a, **extra):
    o = {'clase': 'arma', 'cantidad': 1, 'magia': 0, 'ref': a['nombre'], 'dado': a['dado'], 'tipo': a['tipo'], 'dist': a['dist'],
         'sutil': a['sutil'], 'ligera': a['ligera'], 'versatil': a['versatil'], 'arrojadiza': a['arrojadiza'], 'props': a['props'],
         'maestria': a['maestria'], 'extra': ''}
    o.update(extra)
    return o


def armadura(a, **extra):
    if a['tipo'] == 'escudo':
        o = {'clase': 'escudo', 'cantidad': 1, 'magia': 0, 'ref': 'Escudo'}
    else:
        o = {'clase': 'armadura', 'cantidad': 1, 'magia': 0, 'ref': a['nombre'], 'base': a['base'], 'des': a['des'],
             'tipoArm': a['tipo'], 'sigilo': bool(a.get('sigilo')), 'fuerza': a.get('fuerza') or ''}
    o.update(extra)
    return o


def con_magia(nombre, magia):
    return f'{nombre} +{magia}' if magia else nombre


objetos = []

# ---------- Armas y armaduras comunes ----------
for a in ARMAS:
    datos = ' · '.join(x for x in [a['props'], f"Maestría: {a['maestria']}", a.get('peso'), a.get('precio')] if x and x != '—')
    objetos.append({'nombre': a['nombre'], **arma(a), 'grupo': f"SRD · Armas {'sencillas' if a['cat'] == 'sencilla' else 'marciales'}", 'desc': datos})
for a in ARMADURAS:
    ca = f"CA {a['base']}" + (' + DES' if a['des'] == 'total' else ' + DES (máx. 2)' if a['des'] == 'max2' else '') if a['tipo'] != 'escudo' else '+2 CA'
    datos = ' · '.join(x for x in [ca, f"Armadura {a['tipo']}" if a['tipo'] != 'escudo' else '', 'Desventaja en Sigilo' if a.get('sigilo') else '',
                                    a.get('fuerza') or '', a.get('peso'), a.get('precio')] if x and x != '—')
    objetos.append({'nombre': a['nombre'], **armadura(a), 'grupo': 'SRD · Armaduras y escudos', 'desc': datos})

# ---------- Herramientas y equipo de aventureros ----------
jug = json.loads((RAIZ / 'reglas' / 'reglas-jugador.json').read_text(encoding='utf-8'))
equipo = next(c for c in jug['capitulos'] if c['titulo'] == 'Equipo')['nodos']
pesos = {}
for n in equipo:
    if n[0] == 't':
        for f in n[2]:
            if f[0] == 0 and len(f) >= 4:
                pesos[norm(limpio(str(f[1])))] = limpio(str(f[2]))
seccion = None
i = 0
while i < len(equipo):
    n = equipo[i]
    if n[0] == 'h' and n[1] == 2:
        seccion = n[2]
    if n[0] == 'h' and n[1] == 4 and seccion in ('Herramientas', 'Equipo de aventureros'):
        m = re.match(r'(.*?)\s*\(([^)]*)\)\s*$', n[2])
        nombre, precio = (m.group(1), m.group(2)) if m else (n[2], '')
        j = i + 1
        cuerpo = []
        while j < len(equipo) and equipo[j][0] != 'h':
            if equipo[j][0] != 't':  # la tabla general del capítulo no va dentro de un objeto
                cuerpo.append(equipo[j])
            j += 1
        peso = pesos.get(norm(nombre), '')
        nota = ' · '.join(x for x in [precio, peso] if x and x != '—')
        objetos.append({'nombre': nombre, 'clase': 'objeto', 'cantidad': 1, 'magia': 0, 'bonoCA': 0, 'nota': nota,
                        'grupo': 'SRD · Herramientas' if seccion == 'Herramientas' else 'SRD · Equipo de aventureros', 'desc': texto_de(cuerpo)})
        i = j
        continue
    i += 1

# ---------- Objetos mágicos ----------
dm = json.loads((RAIZ / 'reglas' / 'reglas-dm.json').read_text(encoding='utf-8'))
magicos = next(c for c in dm['capitulos'] if c['titulo'] == 'Objetos mágicos')['nodos']
inicio = next(k for k, n in enumerate(magicos) if n[0] == 'h' and n[1] == 2 and n[2].startswith('Objetos mágicos de la A'))
CATEGORIA = {'Objeto maravilloso': 'Objetos maravillosos', 'Arma': 'Armas mágicas', 'Armadura': 'Armaduras mágicas', 'Poción': 'Pociones',
             'Anillo': 'Anillos', 'Varita': 'Varitas', 'Bastón': 'Bastones', 'Vara': 'Varas y cetros', 'Pergamino': 'Pergaminos'}


def base_de(lista, texto):
    """Primera arma o armadura del SRD nombrada en «Arma (cimitarra, espada larga…)»"""
    t = norm(texto)
    mejor = None
    for a in sorted(lista, key=lambda x: -len(x['nombre'])):
        k = t.find(norm(a['nombre']))
        if k >= 0 and (mejor is None or k < mejor[0]):
            mejor = (k, a)
    return mejor[1] if mejor else None


# El bono de estos depende de algo (variantes, «contra ataques a distancia», zona de luz…): queda solo en la descripción
SIN_BONO_FIJO = {'Defensora', 'Piedra Ioun', 'Vara de la alerta', 'Escudo atrapaflechas'}

i = inicio
while i < len(magicos):
    n = magicos[i]
    if not (n[0] == 'h' and n[1] == 4):
        i += 1
        continue
    nombre = n[2]
    j = i + 1
    cuerpo = []
    while j < len(magicos) and not (magicos[j][0] == 'h' and magicos[j][1] <= 4):
        if not (magicos[j][0] == 'h'):  # los perfiles de criaturas (h5) que trae algún objeto quedan fuera
            cuerpo.append(magicos[j])
        elif magicos[j][0] == 'h':
            break
        j += 1
    i = j
    if not cuerpo or cuerpo[0][0] != 'p':
        continue
    linea = limpio(cuerpo[0][1])
    cat = re.split(r'[ ,(]', linea, maxsplit=1)[0]
    cat = 'Objeto maravilloso' if linea.startswith('Objeto maravilloso') else cat
    if cat not in CATEGORIA:
        continue
    paren = re.match(r'^(?:Arma|Armadura)\s*\(([^)]*)\)', linea)
    tipo_base = paren.group(1) if paren else ''
    rareza = linea.split(',', 1)[1].strip() if ',' in linea else ''
    desc = texto_de(cuerpo[1:])
    nota = rareza[:1].upper() + rareza[1:] if rareza else ''
    grupo = f'SRD · Objetos mágicos · {CATEGORIA[cat]}'
    plus = re.search(r'\+1, \+2 o \+3', nombre)
    if nombre in SIN_BONO_FIJO:
        desc_bono = ''
    else:
        desc_bono = desc
    magia = re.search(r'bonificador de \+(\d) a las tiradas de ataque y de daño', desc_bono)
    if cat == 'Arma':
        a = base_de(ARMAS, tipo_base)
        if a and not plus:
            otras = f'Puede ser: {tipo_base}.\n\n' if ',' in tipo_base or ' o ' in tipo_base else ''
            m = int(magia.group(1)) if magia else 0
            objetos.append({'nombre': nombre, **arma(a, magia=m), 'grupo': grupo, 'desc': (otras + desc).strip(), 'nota': nota})
            continue
    if cat == 'Armadura':
        a = base_de(ARMADURAS, tipo_base)
        if plus and a and a['tipo'] == 'escudo':
            rarezas = re.findall(r'([a-záéíóú ]+?) \(\+(\d)\)', rareza)
            for k in (1, 2, 3):
                r = next((x.strip().removeprefix('o ').strip() for x, v in rarezas if int(v) == k), '')
                objetos.append({'nombre': f'Escudo +{k}', **armadura(a, magia=k), 'grupo': grupo, 'desc': desc, 'nota': r[:1].upper() + r[1:]})
            continue
        if a and not plus:
            mc = re.search(r'bonificador de \+(\d) a la (?:CA|clase de armadura)', desc_bono)
            otras = f'Puede ser: {tipo_base}.\n\n' if ',' in tipo_base or ' o ' in tipo_base else ''
            objetos.append({'nombre': nombre, **armadura(a, magia=int(mc.group(1)) if mc else 0), 'grupo': grupo, 'desc': (otras + desc).strip(), 'nota': nota})
            continue
    ca = re.search(r'bonificador de \+(\d) a la (?:CA|clase de armadura)', desc_bono)
    objetos.append({'nombre': nombre, 'clase': 'objeto', 'cantidad': 1, 'magia': 0, 'bonoCA': int(ca.group(1)) if ca and cat != 'Armadura' else 0,
                    'nota': nota, 'grupo': grupo, 'desc': (f'{tipo_base[:1].upper() + tipo_base[1:]}.\n\n' if tipo_base else '') + desc})

# Nombres repetidos (p. ej. una herramienta y un objeto mágico): se distinguen por el grupo
vistos = {}
for o in objetos:
    vistos[o['nombre']] = vistos.get(o['nombre'], 0) + 1
for o in objetos:
    if vistos[o['nombre']] > 1 and 'mágicos' in o['grupo']:
        o['nombre'] += ' (mágico)'

salida = {
    'formato': 'mesa-del-dm/objetos', 'version': 1,
    'fuente': 'System Reference Document 5.2.1 (SRD 5.2.1), versión en español, de Wizards of the Coast LLC',
    'licencia': 'Creative Commons Attribution 4.0 International (CC-BY-4.0): https://creativecommons.org/licenses/by/4.0/legalcode',
    'atribucion': 'This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.',
    'objetos': objetos,
}
SALIDA.write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
print(f'{len(objetos)} objetos → {SALIDA}')
