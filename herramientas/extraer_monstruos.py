#!/usr/bin/env python3
"""Saca los perfiles de monstruos y animales del SRD 5.2.1 (reglas/reglas-dm.json)
y los deja listos para importar en DM → Banco PNJ (formato mesa-del-dm/banco).

Uso: python3 herramientas/extraer_monstruos.py [salida]
     (por defecto reglas/monstruos-srd.json)
"""
import html
import json
import re
import sys
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ENTRADA = RAIZ / 'reglas' / 'reglas-dm.json'
SALIDA = Path(sys.argv[1]) if len(sys.argv) > 1 else RAIZ / 'reglas' / 'monstruos-srd.json'

ATR = {'Fue': 'FUE', 'Des': 'DES', 'Con': 'CON', 'Int': 'INT', 'Sab': 'SAB', 'Car': 'CAR'}
SALVA_CORTA = {'Fuerza': 'Fue', 'Destreza': 'Des', 'Constitución': 'Con', 'Inteligencia': 'Int', 'Sabiduría': 'Sab', 'Carisma': 'Car'}
SECCION = {'Atributos': 'rasgos', 'Acciones': 'acciones', 'Acciones adicionales': 'adicionales', 'Reacciones': 'reacciones', 'Acciones legendarias': 'legendarias'}
PREFIJO = {'adicionales': 'Acción adicional', 'reacciones': 'Reacción', 'legendarias': 'Legendaria'}
TIPOS = ['Aberración', 'Bestia', 'Celestial', 'Constructo', 'Dragón', 'Elemental', 'Feérico', 'Infernal', 'Gigante', 'Humanoide',
         'Monstruosidad', 'Cieno', 'Planta', 'Muerto viviente', 'Enjambre']


def limpio(t):
    t = re.sub(r'<[^>]+>', '', t)
    return re.sub(r'\s+', ' ', html.unescape(t)).strip()


def tipo_de(desc):
    for t in TIPOS:
        if desc.lower().startswith(t.lower()):
            return 'Enjambre' if t == 'Enjambre' else t
    return desc.split(' ')[0] if desc else 'Otros'


def dano_de(texto):
    """«12 (2d6 + 5) de daño contundente más 3 (1d6) de daño de ácido» → («2d6 + 5 contundente + 1d6 ácido», condicionales)
    El daño extra que depende de algo («… si tiene ventaja») no se suma: se devuelve aparte como texto."""
    partes, condicional = [], []
    for m in re.finditer(r'(\d+)(?:\s*\(([^)]*\d+d\d+[^)]*)\))?\s+de daño(?: de)? ([a-záéíóúñ]+)', texto):
        tras = texto[m.end():m.end() + 12]
        if partes and re.match(r'\s+(si|cuando|mientras|contra)\b', tras):
            fin = texto.find('.', m.end())
            condicional.append('Más ' + texto[m.start():fin if fin > 0 else None].strip() + '.')
            continue
        partes.append(f"{(m.group(2) or m.group(1)).strip()} {m.group(3)}")
    return ' + '.join(partes), ' '.join(condicional)


def accion(nombre, texto_html, seccion):
    """Devuelve (ataque o None, texto para la lista de acciones o None)."""
    texto = limpio(texto_html)
    m = re.search(r'Tirada de ataque [^:]*:\s*([+\-−]\d+)', texto)
    if m and seccion in ('acciones', 'adicionales', 'reacciones', 'legendarias'):
        acierto = texto.split('Acierto:', 1)[1] if 'Acierto:' in texto else ''
        primera = re.split(r'(?<=\.)\s', acierto.strip(), maxsplit=1)
        dano, cond = dano_de(primera[0])
        if dano:
            extra = ' '.join(x for x in (cond, primera[1].strip() if len(primera) > 1 else '') if x)
            return {'nombre': nombre, 'bono': m.group(1).replace('−', '-'), 'dano': dano}, extra
    m = re.search(r'Tirada de salvación de (\w+):\s*CD (\d+)', texto)
    if m and 'Fallo:' in texto:
        fallo = texto.split('Fallo:', 1)[1]
        dano, _ = dano_de(re.split(r'(?<=\.)\s', fallo.strip(), maxsplit=1)[0])
        if dano:
            return {'nombre': nombre, 'bono': f"CD {m.group(2)} {SALVA_CORTA.get(m.group(1), m.group(1)[:3])}", 'dano': dano}, texto
    return None, texto


def monstruos(nodos, origen):
    lista = []
    i = 0
    while i < len(nodos):
        n = nodos[i]
        if n[0] != 'h':
            i += 1
            continue
        # Un perfil = encabezado seguido de su tabla de características antes del siguiente encabezado
        j = i + 1
        bloque = []
        while j < len(nodos) and nodos[j][0] != 'h':
            bloque.append(nodos[j])
            j += 1
        if not any(b[0] == 'car' for b in bloque):
            i = j
            continue
        nombre = n[2]
        t = {'nombre': nombre, 'grupo': '', 'tipo': 'enemigo', 'vd': '', 'desc': '', 'ca': '', 'caNota': '', 'pv': '', 'dadosPv': '',
             'velocidad': '', 'ini': '', 'atributos': {}, 'otros': [], 'ataques': [], 'rasgos': [], 'acciones': [],
             'notas': f'SRD 5.2.1 · {origen}'}
        seccion = None
        ultimo = None  # para pegar párrafos de continuación
        for b in bloque:
            if b[0] == 's':
                seccion = SECCION.get(b[1], 'acciones')
                ultimo = None
                continue
            if b[0] == 'car':
                salvas = []
                for nom, punt, modi, salva in b[1]:
                    t['atributos'][ATR[nom]] = int(punt)
                    if salva != modi:
                        salvas.append(f"{nom} {salva.replace('−', '-')}")
                if salvas:
                    t['otros'].insert(0, 'Salvaciones: ' + ', '.join(salvas))
                continue
            if b[0] != 'p':
                continue
            crudo = b[1]
            if seccion is None:
                txt = limpio(crudo)
                if not t['desc'] and crudo.startswith('<i>') and ':' not in txt:
                    t['desc'] = txt
                    continue
                m = re.match(r'CA:\s*(\d+)\s*(.*?)\s*Iniciativa:\s*([+\-−]\d+)', txt)
                if m:
                    t['ca'] = int(m.group(1))
                    t['caNota'] = m.group(2).strip(' ()')
                    t['ini'] = m.group(3).replace('−', '-')
                    continue
                m = re.match(r'PG:\s*(\d+)\s*(?:\(([^)]*)\))?', txt)
                if m:
                    t['pv'] = int(m.group(1))
                    t['dadosPv'] = (m.group(2) or '').strip()
                    continue
                m = re.match(r'Velocidad:\s*(.*)', txt)
                if m:
                    t['velocidad'] = m.group(1)
                    continue
                m = re.match(r'VD:\s*([\d/]+)\s*(?:\((.*)\))?', txt)
                if m:
                    t['vd'] = m.group(1)
                    if m.group(2):
                        t['otros'].append('Experiencia: ' + m.group(2))
                    continue
                if txt:
                    t['otros'].append(txt)
                continue
            # Dentro de una sección: «Nombre. texto» o continuación del anterior
            m = re.match(r'\s*<b>\s*<i>(.*?)</i>\s*\.?\s*</b>\s*(.*)', crudo, re.S)
            if not m:
                txt = limpio(crudo)
                if not txt:
                    continue
                if ultimo is not None:
                    ultimo['texto'] = (ultimo['texto'] + ' ' + txt).strip()
                else:
                    destino = 'rasgos' if seccion == 'rasgos' else 'acciones'
                    ultimo = {'nombre': PREFIJO.get(seccion, 'Nota'), 'texto': txt}
                    t[destino].append(ultimo)
                continue
            nom = limpio(m.group(1)).rstrip('.').strip()
            if seccion == 'rasgos':
                ultimo = {'nombre': nom, 'texto': limpio(m.group(2))}
                t['rasgos'].append(ultimo)
                continue
            cuerpo = m.group(2)
            etiqueta = f"{PREFIJO[seccion]}: {nom}" if seccion in PREFIJO else nom
            atq, resto = accion(etiqueta, cuerpo, seccion)
            if atq:
                t['ataques'].append(atq)
                ultimo = {'nombre': f'{etiqueta} (efecto)', 'texto': resto} if resto and not resto.startswith('Tirada de salvación') else None
                if resto and resto.startswith('Tirada de salvación'):
                    ultimo = {'nombre': etiqueta, 'texto': resto}
                if ultimo:
                    t['acciones'].append(ultimo)
            else:
                ultimo = {'nombre': etiqueta, 'texto': resto}
                t['acciones'].append(ultimo)
        if not t['pv'] and t['dadosPv']:
            pass
        tipo = tipo_de(t['desc'])
        t['grupo'] = f'SRD · {tipo}'
        lista.append(t)
        i = j
    return lista


def main():
    datos = json.loads(ENTRADA.read_text(encoding='utf-8'))
    caps = {c['titulo']: c['nodos'] for c in datos['capitulos']}
    lista = monstruos(caps['Monstruos de la A a la Z'], 'Monstruos de la A a la Z') + monstruos(caps['Animales'], 'Animales')
    # Nombres repetidos (p. ej. variantes): se distinguen por el VD
    vistos = {}
    for t in lista:
        vistos[t['nombre']] = vistos.get(t['nombre'], 0) + 1
    for t in lista:
        if vistos[t['nombre']] > 1:
            t['nombre'] = f"{t['nombre']} (VD {t['vd']})"
    lista.sort(key=lambda t: t['nombre'])
    salida = {
        'formato': 'mesa-del-dm/banco', 'version': 1,
        'fuente': 'System Reference Document 5.2.1 (SRD 5.2.1), versión en español, de Wizards of the Coast LLC',
        'licencia': 'Creative Commons Attribution 4.0 International (CC-BY-4.0): https://creativecommons.org/licenses/by/4.0/legalcode',
        'atribucion': 'This work includes material from the System Reference Document 5.2.1 ("SRD 5.2.1") by Wizards of the Coast LLC, available at https://www.dndbeyond.com/srd. The SRD 5.2.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.',
        'plantillas': lista,
    }
    SALIDA.write_text(json.dumps(salida, ensure_ascii=False, indent=1), encoding='utf-8')
    print(f'{len(lista)} perfiles → {SALIDA}')


if __name__ == '__main__':
    main()
