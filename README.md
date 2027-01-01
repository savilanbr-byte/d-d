# Mesa del DM

Plataforma para llevar una campaña de D&D en la misma mesa: una pantalla central (TV) con el mapa y la narración, el celular de cada jugador con su ficha, y un panel para el Dungeon Master. Todo se sincroniza en vivo con Firebase.

Dirección de la app: https://savilanbr-byte.github.io/d-d/

## Varias campañas

La misma app lleva varias campañas a la vez (Mesa del DM › Campaña › Personaje). Cada campaña tiene su propia mesa, personajes, Historia, banco de PNJ y PIN del DM, y vive en `partidas/<id>` de la base de datos.

- **Lista de campañas:** https://savilanbr-byte.github.io/d-d/ (sin nada más en el enlace). Desde ahí se entra a una campaña, se abre su Modo TV, se copia su enlace o se crea una campaña nueva. Dentro de una campaña, el botón **⇄ Campañas** de arriba (o **DM → Ajustes → Cambiar de campaña**) vuelve a la lista.
- **Enlace directo:** `…/d-d/?c=<id>` abre esa campaña; `…/d-d/?c=<id>#tv` abre su Modo TV. **DM → Ajustes** muestra y copia el enlace para pasárselo al grupo.
- **PIN de la campaña (opcional):** el DM lo pone en **DM → Ajustes → PIN de la campaña** (o al configurar una campaña nueva). Con PIN, cada dispositivo (celulares y TV) lo escribe una vez para entrar; el PIN del DM también abre. Si el DM lo cambia, todos lo tienen que escribir de nuevo. No puede coincidir con el PIN del DM ni con el de un personaje. En la lista sale «🔒 Pide PIN para entrar». Como el resto de los PIN, protege la interfaz, no la base de datos.
- **Eliminar una campaña:** en la lista, **Eliminar** abre una confirmación que pide el **PIN del DM** de esa campaña (o, si todavía no tiene PIN, escribir su nombre). Borra para siempre `partidas/<id>` (personajes, mapas, Historia, combates, PIN) y la quita de la lista; no toca los bancos genéricos. Queda anotada en `partidas/_campanas/borradas`, así una campaña inicial (`mesa`, `la_guarida`) no vuelve a aparecer ni se recrea al abrir su enlace. Distinto de **Borrar toda la campaña** (DM → Ajustes), que la vacía pero la deja en la lista como «Mi campaña».
- **Campaña nueva:** se crea con un nombre; al entrar a **DM**, el DM pone su PIN (y, si quiere, el de la campaña). El id sale del nombre (p. ej. «La Cripta» → `la-cripta`).
- **Ids existentes:** `mesa` (la campaña original de esta app) y `la_guarida`. La lista de las demás está en `partidas/_campanas/lista`. Un enlace con un id que no existe no crea nada: muestra «No encontré esa campaña».
- **En cada celular**, lo guardado (PIN abiertos, personaje propio, borradores) lleva el nombre de la campaña (`mesa-<id>-yo`…), así un mismo dispositivo puede estar en varias campañas. Lo que esta app guardaba antes sin nombre se pasa solo a la campaña `mesa`.

## Bancos genéricos (en todas las campañas)

El **Banco PNJ** y el **banco de Objetos** (DM → Objetos) tienen dos lugares para guardar:

- **Solo en esta campaña:** se borra con «Borrar toda la campaña».
- **🌐 Genérico:** está en todas las campañas y no se borra con ninguna. Vive en `partidas/_global` (`banco/g_…` y `objetos/g_…`).

En los dos bancos: el filtro **Todos / Esta campaña / 🌐 Genéricos**, el campo **Dónde se guarda** del formulario (cambiarlo mueve la plantilla o el objeto), **🌐 Hacer genérica/o** (pasa de la campaña a los genéricos) y **Copiar a esta campaña** (hace una copia local; el genérico se queda). Con el filtro en Genéricos, **Importar** del Banco PNJ carga a los genéricos.

Las plantillas genéricas guardan su retrato adentro (la Biblioteca es de cada campaña). Al ponerlas en escena, el retrato se copia una vez a la Biblioteca de esa campaña (sin revelar).

**Fotos de los PNJ** (DM → Banco PNJ):

- **Fotos en lote:** eliges muchas imágenes a la vez y cada una se conecta sola con el PNJ cuyo nombre coincide con el del archivo (sin importar tildes, mayúsculas, guiones, números ni «retrato de»: `retrato_de-capitan-bandido (2).jpg` → «Capitán bandido»). Antes de conectar se ve la lista para corregir o quitar parejas. Si el nombre está en la campaña y en los genéricos, prefiere el que no tiene foto y, a igualdad, el de la campaña.
- Las fotos conectadas en lote quedan **Por revisar** (marca dorada) hasta que el DM toca **✓ Foto bien**; también se pueden **Quitar** o **Cambiar**.
- Filtro **Todas / Sin foto / Por revisar**.
- **Subir foto / Cambiar foto** en cada PNJ y **Subir foto** en el formulario: sube y conecta en un paso.
- Cada foto se reduce a un retrato cuadrado de 512 px. En las plantillas de la campaña va a la Biblioteca (sin revelar, como «Retrato de …»); en las genéricas, dentro de la plantilla. Lo que ya está en escena desde esa plantilla también cambia de foto.
- Los bancos genéricos solo los descarga el dispositivo donde está abierto el panel del DM (los jugadores y la TV no los necesitan).

**Monstruos del SRD:** `reglas/monstruos-srd.json` trae los 330 perfiles de monstruos y animales del SRD 5.2.1 en español (CA, PG, iniciativa, velocidad, atributos, salvaciones, sentidos, VD, rasgos, ataques con botones y demás acciones), agrupados como «SRD · Bestia», «SRD · Dragón»… Para cargarlos: Banco PNJ → filtro 🌐 Genéricos → Importar a genéricos → ese archivo. Si se importa de nuevo, actualiza los que tengan el mismo nombre. Lo genera `herramientas/extraer_monstruos.py` desde `reglas/reglas-dm.json`.

**Objetos del SRD:** `reglas/objetos-srd.json` trae 417 objetos del SRD 5.2.1 en español: las 38 armas y 13 armaduras y escudos (con sus datos para calcular ataques y CA), 25 herramientas, 81 piezas de equipo de aventureros (con precio y peso) y 262 objetos mágicos (armas y armaduras mágicas con su arma o armadura base y su bono cuando es fijo; anillos, capas o brazales con su bono a la CA; el resto con su descripción y rareza). Para cargarlos: Objetos → filtro 🌐 Genéricos → Importar a genéricos. Lo genera `herramientas/extraer_objetos.py`.

**Formato para importar objetos** (`mesa-del-dm/objetos`): `{ "objetos": [ { "nombre", "clase": "arma|armadura|escudo|objeto", "ref": "Espada larga", "magia": 1, "cantidad", "bonoCA", "nota", "desc", "grupo", "extra" } ] }`. Con `ref` (o el nombre) de un arma o armadura del SRD, la app completa dado, tipo, propiedades o CA. Si se importa de nuevo, actualiza los que tengan el mismo nombre.

**Banco de objetos:** armas y armaduras del SRD (con nombre propio, bono mágico y daño extra), escudos y otros objetos (cantidad, bono a la CA, nota), con descripción que el jugador ve en su inventario y grupo. **Dar** lo pone en la mochila del personaje (la competencia con armas se calcula según su clase). En el inventario de cada personaje, **Añadir al inventario → Del banco de objetos** lo da directo (y puede equiparlo), y al crear uno nuevo se puede marcar **Guardarlo también en el banco** (de la campaña o genérico).

## Primeros pasos

1. **DM:** entra a **DM**. La primera vez pide el nombre de la campaña y crea el PIN del DM.
2. **Personajes:** el DM los crea en **DM → Personajes**, o cada jugador crea el suyo en **Mi personaje → Crear personaje**. Cada ficha tiene su propio PIN.
3. **Imágenes:** el DM sube mapas, retratos e ilustraciones en **DM → Biblioteca**.
4. **A jugar:** la pantalla central va en **Mesa → Modo TV**. Cada jugador abre su ficha en el celular; cuando le toca en combate, su ficha lo avisa (y el celular vibra si lo permite).
   - **Modo TV a pantalla completa:** al pulsar **Modo TV** el navegador pasa a pantalla completa y todo se acomoda al tamaño de esa pantalla, sin barras ni desplazamiento: el mapa (o la ilustración) se encaja entero a la izquierda, respetando su forma (16:9, 4:3…), y a la derecha van el lugar, el ambiente, los relojes, la entrada revelada y el grupo, con una letra que crece o se achica sola para que todo quepa. Si el mapa es más angosto que la pantalla, la columna derecha se queda con el espacio sobrante.
   - En **combate**, arriba sale «Ronda N · Turno de…» y a la derecha el orden de iniciativa con la vida de cada uno (PV de los personajes, salud aproximada de las criaturas, estados) y las últimas tiradas.
   - Los botones **⛶ Pantalla completa** y **Salir del modo TV** aparecen al mover el ratón o tocar la pantalla y se esconden solos (el puntero también). La tecla **F** entra o sale de la pantalla completa. Si abres el enlace `#tv` directamente, pulsa **⛶ Pantalla completa** una vez (el navegador pide un clic para eso). Mientras está en modo TV, la pantalla no se apaga sola donde el navegador lo permite.
   - En una pantalla vertical, el mapa va arriba y la mesa debajo.

## Qué hace cada parte

| Sección | Para qué |
|---|---|
| **Mesa** | Lugar, alerta, mapa con fichas (o una ilustración), iniciativa con la ronda y a quién le toca, ambiente (día, momento, luz, clima, temperatura y sus reglas), relojes de amenaza, el texto de la entrada de Historia cuya imagen se muestra (a la derecha), quién está en escena, y el grupo con PV y estados a lo ancho abajo. |
| **Mi personaje** | Ficha viva: PV y **PG temporales** (los pone el jugador o el DM; el daño los gasta primero, no se suman y se van con el descanso largo), espacios de conjuro, concentración, recursos con usos, estados, ataques (con cuántos da la acción Atacar si hay Ataque adicional), conjuros, pistas privadas, notas, atributos, rasgos y equipo. Se edita con **Editar ficha**. |
| **Historia** | Enciclopedia de la campaña (mundo, personajes no jugadores, lugares, objetos, inscripciones, misterios), galería con las imágenes que el DM ya reveló, pistas del grupo y el diario de cada jugador (lo ven solo él y el DM; el DM ve todos los diarios). |
| **Glifos** | La llave del alfabeto de cada personaje (ver «Glifos»). |
| **Reglas** | Las reglas de jugador del SRD 5.2.1 en español (cómo jugar, creación de personajes, clases, orígenes, dotes, equipo, conjuros y glosario), con índice y buscador, y el **Panteón** propio (ver «Panteón»). |
| **DM → Mesa** | Combate (preparar iniciativa, tirar d20 para enemigos, siguiente turno, rondas), tiradas del DM (ataques con ventaja o desventaja, daño, críticos y tiradas libres; solo las ve el DM), enemigos y aliados en escena (desde el banco o a mano, con PV, daño y curación, ataques para tirar, perfil y opción de ocultarlos de la mesa), ambiente, relojes, pistas del grupo, mapa y fichas, escena y descansos. |
| **DM → Objetos** | Banco de objetos de la campaña y 🌐 genéricos para dar a los personajes (ver «Bancos genéricos»). |
| **DM → Banco PNJ** | Plantillas reutilizables de enemigos, aliados y personajes no jugadores (CA, PV, dados de golpe, iniciativa, atributos, ataques, rasgos, acciones y notas del DM), ordenadas por grupo y con buscador. «A escena» crea copias numeradas (Bandido 1, Bandido 2…) con sus propios PV y estados; pueden llegar ocultas, con PV tirados y, si hay combate, con su iniciativa ya tirada. La mesa y los celulares solo ven su salud aproximada: Ileso, Herido, Malherido o A punto de caer. Importar y exportar en `.json`. **Filtro por VD** (desde / hasta; con el filtro, cada grupo se ordena de menor a mayor VD) y **Encuentro rápido**: con los personajes de la campaña (o los que escribas), su nivel y la dificultad (Baja, Moderada, Alta), calcula el presupuesto de PX del SRD 5.2.1, dice hasta qué VD cabe una criatura sola, da ejemplos con lo que hay en el banco y filtra con un botón. Cada plantilla muestra sus PX. |
| **DM → Personajes** | Crear, editar y borrar fichas, ver cualquier ficha, mandar pistas privadas, anotar secretos del DM (no los ve el jugador) e importar o exportar fichas en un archivo `.json`. |
| **DM → Biblioteca** | Subir imágenes (llegan sin revelar), revelarlas en la Galería o mostrarlas en la mesa (eso también las revela), llenar la Historia una por una o importando un archivo, organizarla en grupos plegables (y ordenar sus entradas con ↑ ↓), y revelar cada entrada cuando el grupo la descubra. **Las imágenes usan los mismos grupos** (arcos, capítulos…): se elige al subir o con el selector de cada imagen, la lista se muestra por grupo y luego por tipo, y **Llevar al grupo de su entrada** ordena de una vez las que usa una entrada que ya tiene grupo. Los jugadores ven la Galería repartida por grupo (las demás, en «Otros»), y los selectores de imagen las agrupan igual. |
| **DM → Reglas** | Las reglas del DM del SRD 5.2.1 (herramientas del juego, objetos mágicos, monstruos y animales). Su buscador encuentra también las reglas de jugador. |
| **DM → Ajustes** | Nombre de la campaña, enlace de la campaña para el grupo, cambiar de campaña, PIN de la campaña, PIN del DM, PINs de los personajes y borrar la campaña. |

## DM → Personajes: vista de cada personaje

- Arriba, una fila con todos los personajes (retrato, clase, nivel, PV y una ✦ si tiene subida de nivel pendiente); al tocar uno se abre su vista.
- **Al centro, su retrato** con la CA en una insignia y la barra de PV; **alrededor, su equipo equipado**: armadura, mano principal, mano secundaria (escudo o segunda arma), otras armas, accesorios y la bolsa de monedas. La × de cada casilla lo pasa a la mochila.
- **Debajo**: iniciativa, velocidad, competencia, percepción pasiva, CD y ataque de conjuro; los seis atributos con modificador grande, puntuación y salvación (resaltada si es competente); las 18 habilidades (resaltadas las competentes); la mochila (con botón Equipar), recursos, magia, rasgos y secretos del DM.
- Botones: Subir de nivel, Ficha completa, Editar, Pista privada, **Subclase** y Borrar.

## Mascotas

- **Solo el DM** da, edita o quita la mascota de un personaje, en DM → Personajes (debajo de las habilidades): desde una plantilla del **banco de PNJ** (se llenan sus datos) o a mano: nombre, especie, CA, PV, velocidad, iniciativa, retrato, ataques y notas. Ahí mismo tiene Daño y Curar.
- El jugador la ve en su ficha (solo lectura) y en la pestaña Combate; el grupo de la Mesa muestra 🐾 con su vida.
- **En combate** tiene su propio turno (al preparar se marca junto a su dueño), el jugador ataca con ella desde su panel Atacar y las criaturas la pueden elegir como objetivo. Con 0 PV queda fuera y se salta su turno. El descanso largo le devuelve la vida.

## Nombres enlazados a las reglas

- Los nombres de **dotes, conjuros, trucos, habilidades, rasgos y estados** llevan un subrayado punteado en la ficha, el libro de conjuros, el creador (y su resumen) y DM → Personajes. Al tocarlos sube un **panel** con la explicación; la etiqueta de arriba (p. ej. «Dote de origen») también se toca y explica qué es. Donde la casilla ya hace algo al tocarla (habilidades y conjuros del creador) y junto a los títulos hay un botón **ⓘ**.
- El panel se cierra deslizando hacia abajo, tocando afuera, con ×, Escape o «atrás». **Ver en Reglas** abre la página completa.
- Si la ficha dice algo distinto a las reglas (una adaptación del DM), el panel muestra primero «En esta ficha» y luego «En las reglas». Lo que no existe en las reglas muestra el texto de la ficha.
- Técnico: `js/panel-regla.js` (panel e historial) y `resolver` / `fichaDeRegla` en `js/reglas.js`. En `js/app.js`, `enlaceRegla(tipo, nombre, de)` y `infoRegla(tipo, nombre)`. Las reglas (unos 230 KB comprimidos) se descargan al tocar el primer enlace.
- `reglas/reglas-extra.json` añade a la pestaña Reglas lo que no está en el SRD: las 18 habilidades explicadas, 4 conceptos (dote, especie, rasgo, trasfondo), 6 dotes, 12 trasfondos, 9 especies y 36 subclases. Se genera con `python3 herramientas/generar_reglas_extra.py reglas` desde `explicaciones.json`, `trasfondos-extra.json`, `especies-extra.json` y `subclases-extra.json`: hay que volver a correrlo si cambia alguno.

## Panteón

Doce dioses y cuatro patrones propios, pensados para cualquier campaña. Están en **Reglas → Panteón**, con su símbolo, dominio, cómo se les reza, qué piden, qué les ofende y la señal de su favor. Van en seis parejas unidas por un vínculo, y el buscador de reglas también los encuentra.

En **DM → Reglas → Panteón** salen además los secretos («Solo para el DM»). Es una cortina, no un candado: el texto está en el código público. Todo vive en `js/panteon.js`; para cambiar un texto basta con editarlo ahí. Los retratos están en `img/panteon/`, en tres tamaños por cada uno: `<id>.webp` (900 × 1350, la carta), `<id>-m.webp` (420 × 630, el índice) y `<id>-c.webp` (168 × 168, la cara). Si cambias uno, sube `VER_IMG`.

**Fe o patrón del personaje.** Se elige en el creador (paso «Fe», o «Patrón o fe» para el brujo) o, si el personaje ya existe, con **Elegir fe** en su ficha o en **Editar ficha**. Siempre es opcional y no cambia ningún número. Se guarda en `ficha.fe` (el id del dios o del patrón) y sale en la cabecera de la ficha, en «Personajes por aprobar» y en DM → Personajes; al tocarlo sube su carta, sin secretos. Al elegir subclase, la que va con su dios o su patrón queda señalada.

## Glifos

Seis alfabetos propios para escribir en español y plantear acertijos de traducción. Cada jugador ve en **Glifos** la llave del alfabeto de su personaje, según su raza:

| Alfabeto | Razas |
|---|---|
| Enano | Enano, Gnomo, Goliat |
| Élfico | Elfo, Firbolg, Goblin |
| Dracónico | Dracónido, Kobold |
| Infernal | Tiefling, Orco |
| Celestial | Aasimar, Genasi |
| Primal | Tabaxi, Tortle, Minotauro, Harengon |
| Común (letras normales) | Humano, Mediano: el jugador elige uno de los seis, una sola vez |

El DM ve qué alfabeto conoce cada personaje, puede cambiarlo (se guarda en `personajes/<id>/alfabeto`) y consultar las seis llaves. Una raza que no está en la tabla queda sin alfabeto hasta que el DM le dé uno.

Debajo de cada glifo va la letra y, entre paréntesis, su sonido en ese alfabeto, en el Alfabeto Fonético Internacional (`FONO_TXT` en `js/glifos.js`), para leer textos en voz alta.

**Inscripciones.** En **DM → Mesa → Inscripción en glifos** el DM escribe en español, elige el alfabeto (y si va sin espacios o de derecha a izquierda), puede cambiar el fondo (nueve materiales), el color de los glifos y el efecto (plano, tallado o con brillo), ve cómo queda y la muestra en la Mesa y la TV en lugar del mapa. Los jugadores también la ven en **Glifos**, encima de su llave. Se guarda en `escena/inscripcion`; el texto en español solo se muestra en el panel del DM. Al poner un mapa o una ilustración, sale de la Mesa.

## Creador de personajes

- **Paso a paso:** Especie → Clase → Trasfondo → Atributos → Habilidades → Equipo → Conjuros (si es lanzador) → Apariencia → Identidad → Tu pasado → Resumen. Cada opción es una tarjeta con su emblema y lo que aporta; no deja avanzar si falta algo.
- **Opciones:** 18 especies (las 9 del SRD 5.2.1 con su linaje o legado, más Aasimar, Firbolg, Genasi, Goblin, Harengon, Kobold, Minotauro, Tabaxi y Tortle), 12 clases (nivel 1) y 16 trasfondos (4 del SRD y los otros 12 del Player's Handbook 2024). Lo que no está en el SRD se edita en `reglas/especies-extra.json` y `reglas/trasfondos-extra.json`, con texto propio. Todo queda en `reglas/creador.json` (se genera con `python3 herramientas/extraer_creador.py reglas/reglas-jugador.json reglas/creador.json`).
- **Atributos por compra de puntos:** 27 puntos, de 8 a 15 (costes del SRD), con el reparto sugerido por clase y los bonos del trasfondo (+2/+1 o +1/+1/+1).
- **Al final la app calcula** PV, CA, iniciativa, salvaciones, habilidades, CD y ataque de conjuro, espacios, recursos de nivel 1, rasgos; el equipo inicial entra al inventario (armas y armaduras equipadas) y los conjuros elegidos al libro.
- **Apariencia:** arma una descripción para pegar en ChatGPT y generar el retrato, que luego se sube.
- **Aprobación:** lo que crea un jugador llega a **DM → Personajes → Personajes por aprobar** (con aviso). El DM aprueba, pide cambios (el jugador ve el motivo y corrige) o descarta. Al aprobarse, el personaje se abre solo en el celular del jugador con su PIN. Lo que crea el DM entra directo. «Ficha a mano» sigue disponible para el DM.
- **Rasgos de especie que la app calcula sola** (`tieneRasgo` en `js/app.js`, por el nombre del rasgo): *Caparazón de tortle* (CA 17 sin armadura; suma el escudo y no deja equipar armadura), *Iniciativa de liebre* del Harengon (+ competencia, también al subir de nivel) los ataques sin armas *Cuernos de minotauro*, *Garras de tortle* y *Garras de gato* (salen en Ataques y en Combate) y el contador de *Revelación celestial* del aasimar, que llega al subir a nivel 3. Quien no tiene cuernos ni garras lleva el **Ataque sin armas** común (1 + FUE, al final de la lista; el monje y la dote Camorrista, arriba con su dado). Si se cambia el nombre de uno de esos rasgos en el JSON, hay que cambiarlo en el código.
- **Habilidad a elegir:** `eligeHabilidad` en una especie (Tortle) o en una de sus opciones (Kobold: Astucia) la pide en el paso Habilidades.
- **Modificadores revisados contra el SRD (16 dic 2026):** la app suma sola la Destreza y el dado de Artes marciales del monje (sin armadura ni escudo), Alerta en la iniciativa, los estilos Tiro con arco (+2) y Defensa (+1 a la CA con armadura), los Golpes radiantes del paladín, la velocidad de bárbaro, explorador y monje, las salvaciones nuevas de monje (14) y pícaro (15) y los +4 del nivel 20. Solo recuerda, porque dependen del momento: Furia, Ataque furtivo, Aura de protección, Aprendiz de mucho, Golpe divino o primordial y Lanzamiento potente.
- **Elecciones** (`eleccionesCr` y `eleccionesDeSubida` en `js/app.js`): dote del humano, Habilidoso, estilo de combate, Pericia, la habilidad extra del bárbaro y el atributo que suben algunas dotes. La pericia no se guarda aparte: se reconoce porque la habilidad ya lleva el doble de la competencia (`esPericia`).
- **Descansos** (`recargaDe`): Furia, Tomar aliento, Canalizar divinidad y Forma salvaje recuperan 1 uso con el corto y todos con el largo; la Inspiración bárdica, con el corto desde el nivel 5.
- **Conjuros corregidos** (`AJUSTES` en `herramientas/extraer_conjuros.py`): `ARREGLOS_CONJ` en `js/app.js` corrige al leerlos los que ya estaban en los libros.
- **Opciones del creador (DM → Personajes):** especies y trasfondos propios del mundo, e ilustraciones de la Biblioteca para cada opción (si no, se usa el emblema de la app).

## Sesión 0 y «Tu pasado»

- **Sesión 0: el mundo entre todos** (DM): en una campaña recién creada aparece arriba de **DM → Mesa** (y siempre en **DM → Biblioteca**, plegable). Seis preguntas que el grupo responde en voz alta: tipo de historia (tono y lo que más quieren hacer), una verdad del mundo, el lugar donde empieza todo, un peligro, un rumor de taberna (con «¿Es verdad?» y nota secreta solo para el DM) y una pregunta sin respuesta. **Pasar a la Historia** crea las entradas **ya reveladas** en el grupo «Sesión 0» (verdad y peligro en Mundo, el rumor como «dicho», el lugar en Lugares, la pregunta en Misterios) y puede poner el lugar como el de la escena. El tono queda guardado en `campana/sesion0`. «Ahora no» la quita de la Mesa.
- **Tu pasado** (paso del creador de personajes, antes del Resumen; todo opcional y **solo lo ve el DM**): hogar y por qué se fue, alguien a quien quiere o le debe algo, alguien que lo busca, un objeto que no vendería, un secreto, qué quiere lograr (va al «Objetivo» de la ficha) y qué sacrificaría, y lo que disfruta o no quiere ver en la mesa. El DM lo ve en «Personajes por aprobar»; al aprobar (o al crear el DM) todo pasa a los **secretos del DM** del personaje, y el hogar, las dos personas y el objeto llegan a la Historia **sin revelar** en el grupo «Pasado de <nombre>» (si ya existe una entrada con ese nombre, se suma a sus notas del DM).

## Subir de nivel

- **El DM otorga el nivel** (por hitos): en DM → Personajes, botón **Subir de nivel** en cada tarjeta o **Subir de nivel a todo el grupo**.
- **El jugador ve en su ficha** «¡Subiste a nivel N!» y un asistente: tira su dado de golpe (en la app o escribe el del dado físico) + CON; ve los rasgos nuevos de su clase según la tabla del SRD y los de su subclase; en los niveles de Mejora de característica elige +2 / +1 +1 o una dote (dones épicos en el 19); si es lanzador, elige trucos y conjuros nuevos de su lista hasta el nivel de espacio que alcanza. El resumen muestra el antes → después.
- **El DM revisa** en «Subidas de nivel por revisar»: aprueba, pide cambios o cancela. Al aprobar se recalculan competencia, salvaciones, habilidades, iniciativa, CD y ataque de conjuro, espacios, recursos (furias, Tomar aliento, puntos de concentración y de hechicería, Canalizar divinidad, Forma salvaje, Imponer las manos, Inspiración bárdica), rasgos e historial de niveles, y la Mesa anuncia «¡X alcanza el nivel N!» durante un minuto. Si el DM hace el asistente desde la ficha, se aplica directo.
- Sin experiencia ni multiclase.

## Subclases

- **48 subclases** (las 4 de cada clase del Manual del Jugador 2024) en `reglas/subclases.json`. Las 12 del SRD 5.2.1 llevan su texto oficial; las otras 36, un resumen propio de la Mesa del DM (`reglas/subclases-extra.json`, que también trae lo que la app calcula de las 12 del SRD y los conjuros de subclase que no están en el SRD). Se regenera con `python3 herramientas/generar_subclases.py reglas`, y la pestaña Reglas con `python3 herramientas/generar_reglas_extra.py reglas` (las 36 aparecen en Clases, junto a la del SRD).
- **Al subir a nivel 3** el asistente añade el paso **Tu subclase**: cuatro cartas con su resumen, sus niveles de rasgos y el detalle de cada rasgo. Si la ficha no tiene subclase y ya pasó el nivel 3, el paso aparece en la siguiente subida y entra todo lo de los niveles alcanzados. Si la ficha trae una subclase escrita a mano que no está en la lista, en el nivel 3 se puede **mantener**.
- **En los niveles siguientes** los «Rasgo de subclase» de la tabla se cambian por los de la subclase.
- **Lo que la app suma sola:** rasgos (marcados con el nombre de la subclase en la ficha), conjuros **siempre preparados** al libro (de su nivel), recursos con sus usos y descanso (dados de superioridad, dados psiónicos —recuperan uno con descanso corto—, Guerrero de los dioses, Luz sanadora, Augurio…), elecciones (maniobras, habilidades, estilo de combate adicional, afinidad elemental, terreno del círculo de la tierra, forma del compañero), CA sin armadura del Colegio de la danza y de la Hechicería dracónica, PV de la Resistencia dracónica, iniciativa del Acechador sombrío, la magia del **Caballero arcano** y del **Embaucador arcano** (tercio de lanzador: trucos, conjuros de mago, espacios, CD) y el **compañero primigenio** del Maestro de bestias como mascota (CA, PV, Golpe de bestia; crece con el nivel).
- **Solo lo recuerda** el texto del rasgo: lo que depende del momento (opciones de furia, crítico mejorado del Campeón, Ira del mar, oleadas de magia salvaje…).
- **DM → Personajes → Subclase**: dar una subclase a cualquier personaje fuera de una subida (entra todo lo de su nivel actual), cambiarla o **quitarla** (borra lo que dio: rasgos marcados, recursos, conjuros siempre preparados, CA, PV, magia). Si la subclase era escrita a mano, al quitarla solo se borra el nombre.
- **Creador:** en el paso Clase se ven las 4 subclases a las que llegará en el nivel 3. En **DM → Personajes → Opciones del creador de personajes → Ilustraciones de las opciones** se puede poner una imagen a cada subclase.

## Inventario y equipo

- En **Mi personaje → Inventario**: solo el DM lo modifica (desde DM → Personajes → Ver ficha); el jugador lo consulta. Monedas (cobre, plata, electro, oro y platino), lo **equipado** y la **mochila**, con cantidades.
- **Añadir al inventario:** armas y armaduras del SRD 5.2.1 (con nombre propio, bono mágico y daño extra opcionales), escudos y otros objetos (con bono a la CA si lo dan).
- **Las armas equipadas** salen solas en **Ataques** con su bono y daño calculados: FUE para cuerpo a cuerpo, DES a distancia, el mayor si es sutil, más la competencia si la tiene (la app la propone según la clase y se puede cambiar) y el bono mágico. Las versátiles agregan la línea a dos manos y las arrojadizas la línea lanzada.
- **La CA** se calcula con la armadura, el escudo y los objetos equipados (solo una armadura y un escudo a la vez). Sin nada equipado se usa la CA escrita en la ficha. «CA sin armadura» en el editor sirve para clases que la cambian.
- **Avisos de armadura** (en la ficha, el inventario y al equipar): armadura o escudo sin competencia según la clase (desventaja en FUE/DES y sin conjuros; el escudo no suma CA) y armadura pesada sin la Fuerza que pide (−3 m). Solo avisan: la app no cambia ningún número. Un rasgo con «Protector» (Orden divina) cuenta como competencia con armadura pesada.
- **Maestría con armas** (bárbaro 2/3/4, guerrero 3/4/5/6, paladín, explorador y pícaro 2): solo las armas elegidas (`ficha.maestrias`) muestran «Maestría: …» al atacar, y la ficha lista las elegidas con enlace a su regla. Se eligen en el creador, en «Elecciones» al subir de nivel (las nuevas o las que falten) y en **DM → Personajes → Maestría** (para cambiarlas tras un descanso largo). El bárbaro, solo armas cuerpo a cuerpo.
- **Pasar al inventario** convierte el «Equipo base» de la ficha en objetos y reconoce las armas y armaduras del SRD.
- Cada ataque tiene **Atacar**, **Daño** y **Crít.**; en combate, lo que se tira queda listo en el panel **Atacar** para enviárselo al DM.

## Libro de conjuros

- **El DM da los conjuros:** en la ficha de cada personaje, **Libro de conjuros → Dar un conjuro** abre el catálogo del SRD 5.2.1 (339 conjuros, `reglas/conjuros.json`), con buscador, filtro por nivel y por clase. También se pueden crear **conjuros propios** del mundo, **ajustar** la tirada o el daño que la app sacó del texto, **quitar** conjuros y **pasar al libro** los que estaban escritos a mano en la ficha.
- **El jugador los lanza:** cada conjuro muestra tiempo, alcance, duración y descripción. **Lanzar** gasta el espacio elegido, marca la concentración (y avisa si reemplaza otra) y tira el daño o la curación. Los trucos suben de daño con el nivel del personaje y los conjuros con espacios más altos suman sus dados extra.
- **En combate:** los conjuros contra enemigos aparecen en el panel **Atacar**. Los de ataque se resuelven como un arma (contra la CA). Los de salvación permiten marcar varios objetivos; al DM le llega uno por objetivo con **Tirar su salvación** (usa el atributo de la plantilla del PNJ), **Todo el daño**, **Mitad** o **Sin daño**. El espacio se gasta al enviarlo. Las curaciones llenan el panel **Curar a un compañero**.
- La CD y el ataque de conjuro salen de «Editar ficha» (si falta uno, se calcula con el otro).
- Para regenerar el catálogo: `python3 herramientas/extraer_conjuros.py reglas/reglas-jugador.json reglas/conjuros.json`.

## Combate (pestaña propia)

- La pestaña **Combate** (junto a Mesa, Mi personaje, Historia, Reglas y DM) **solo aparece mientras hay un combate**. Al empezar, los celulares que estaban en la Mesa o en Mi personaje pasan solos a Combate; al terminar, vuelven a la Mesa. En **modo TV**, durante el combate se ve esta pestaña.
- El DM **prepara** el combate en DM → Mesa: escribe el **total** de iniciativa de cada jugador y de cada criatura, con el modificador ya sumado. Al sumar criaturas del banco, un total para el grupo. El compañero primigenio del maestro de bestias sale desmarcado (actúa en el turno del explorador); se puede marcar.
- **Concentración y daño:** al restar daño a un personaje, el aviso pide la salvación de CON (CD 10 o la mitad del daño, hasta 30). Si cae a 0 PV avisa que pierde la concentración y su ficha lo marca; la quita quien toque «Terminar» (la app no la borra sola).
- **Regla de los dados:** lo que se escribe a mano es siempre el **total, con los modificadores ya sumados**, y la app no le suma nada (junto a cada casilla recuerda qué sumar: «d20 +5», «1d6 + 2»). Lo que se tira con un botón de la app sí lleva los modificadores. Vale para ataques, daño, salvaciones de las criaturas, iniciativa y los PV al subir de nivel.
- **¿Por qué se suma?** En el panel Atacar y en la subida de nivel, el jugador toca «d20 +5» o «1d8 + 3» y sube el panel con cada parte (Fuerza, competencia, magia…) y su porqué. En `js/app.js`: `a.por` en `ataquesDeArma`, `porQueAtaque`, `porQuePV` y `abrirPorQue`. Lo anotado a mano en la ficha se muestra como tal.
- **Tiradas animadas.** Cuando un jugador tira con un botón de la app (golpe, daño y crítico, conjuros, PV al subir de nivel), los dados giran cerca de un segundo y caen en el resultado ya tirado. Son del color de la ficha, con su forma (d4, d6, d8, d10, d12, d20), y muestran la cuenta (17 + 5 = 22) y de dónde sale el modificador (Fuerza +3 · Competencia +2). Con ventaja o desventaja el d20 que no cuenta va tachado; con más de 12 dados se ven 12 y «+N dados». Tocar salta la animación y luego la cierra; se cierra sola a los 5 s. Con «reducir movimiento» del sistema sale el resultado sin animar. Las tiradas escritas a mano no se animan. Módulo `js/animar-dados.js` (`animarTirada`); `tirarExpr` devuelve también `grupos` y `mod`.
- **Todos ven**: turno y ronda en grande, orden de iniciativa, enemigos en escena con su salud aproximada, el mapa, el grupo y **Tiradas y resultados** (las tiradas de los jugadores con sus números; de las criaturas solo «golpea» o «falla»).
- **Cada jugador** ve su estado (PV, CA, concentración, «¡Es tu turno!») y el panel **Atacar** (ataques, conjuros, dados físicos o de la app, enviar al DM, curar a un compañero).
- **El DM** ve la cola de ataques de los jugadores (sugerencia por CA; para salvaciones de las criaturas escribe el total), las **criaturas** con un formulario por ataque: contra quién, el total para golpear (la app lo compara con la CA) y el total de daño; **Golpea**, **Mitad** o **Falla** restan la vida y lo anotan. También turnos, sumar combatientes, terminar el combate y **Tus números** (solo el DM ve el detalle de sus tiradas). Ninguna tirada de criatura es automática.
- **A quién se ataca.** El jugador ve primero las criaturas que están en la iniciativa y aparte las que están **Fuera del combate**. Si hay más de una posible, ninguna sale elegida; solo se elige sola la única rival en combate. En la cola, el DM puede cambiar **Contra** para pasar el ataque a otra criatura: se recalcula la sugerencia y se corrige su línea del registro (`reg` en `combate/acciones/<id>`). A los jugadores, una criatura oculta les sale como «Alguien oculto».
- **Criaturas en el panel del DM.** Primero la del turno (abierta), luego las que siguen según la iniciativa y al final, plegadas, las **Derrotadas y fuera del combate**. Al pasar el turno se cierra la anterior, salvo que el DM la haya abierto. El botón dorado sigue la sugerencia (Falla si el total no alcanza la CA; Mitad o Sin daño en las salvaciones); decide el DM. Al escribir el total solo se actualiza esa tarjeta (`actualizarAtaquePnj`), sin redibujar la vista.
- **Estados oficiales.** Los 15 estados del SRD se eligen de una lista (ya no se escriben) para personajes, criaturas y mascotas. Cansancio lleva nivel (1 a 6, con − y +). La lista avisa si la criatura es inmune según su perfil. **Solo recuerdan: no cambian tiradas, turnos ni PV.**
  - El DM tiene el panel **Estados** en Combate y en DM → Mesa: quién está afectado (primero quien tiene el turno) y qué le hace cada estado, si pierde la concentración por estar incapacitado, y una lista para poner estados a cualquiera. También se ponen en la ficha, en DM → Personajes y en cada criatura.
  - Cada estado tiene su color en toda la app. Todos ven los iconos en el orden de iniciativa y el grupo. En el mapa sale el **nombre del estado en su color** debajo del nombre del personaje (hasta dos y «+N»; primero los que incapacitan); si el mapa se ve pequeño, como en el celular, solo puntos de color. La ficha de quien tiene el turno queda por encima. El jugador lee su efecto en Combate. Tocar el nombre abre la regla completa. Con 0 PV un personaje sale «Inconsciente» solo.
  - Se guardan en `estados/<Nombre>` (`true`, o el nivel en Cansancio). Los textos escritos antes se reconocen si coinciden («Envenenada» → Envenenado); los demás siguen a la vista hasta quitarlos. Módulo `js/estados.js`.
- **Checklist de turno.** Cada jugador ve en Combate qué puede hacer en su turno, leído de su ficha: **moverse**, **acción** (Atacar con su número de ataques, lanzar un conjuro, correr, esquivar…), **acción adicional**, lo que **no gasta acción** (Ataque furtivo, Metamagia, Acción súbita…) y **reacción**. Salen sus rasgos de clase, subclase, especie y dotes, los conjuros de su libro según su tiempo de lanzamiento, el segundo ataque si lleva dos armas ligeras y la poción si tiene una. Toca el nombre para leer la regla.
  - Se marca lo que va usando: los cuadros de arriba (Moverse, Acción, Adicional, Reacción) dicen qué le queda. Marcar otra acción u otra adicional reemplaza la anterior; **Acción súbita** abre una segunda acción. Un rasgo con usos propios (Tomar aliento, Paso estelar…) gasta uno al marcarlo y lo devuelve al desmarcarlo; las reservas (puntos de hechicería o de concentración, Imponer las manos) se ajustan con − y + en «Lo que te queda». Los espacios de conjuro se gastan, como siempre, al lanzar desde Atacar o desde el libro.
  - **¿Terminar el turno?** muestra lo que queda sin usar y recuerda lo que solo se usa en ciertos casos; «Terminar» avisa al DM («Terminó el turno»). La app no cambia de turno sola: eso sigue siendo del DM.
  - Fuera de su turno el jugador ve su **reacción** (se marca y dura hasta el principio de su siguiente turno) y el resto plegado. El DM ve y puede marcar el checklist del personaje que tiene el turno, arriba de su columna.
  - Se guarda en `combate/turnos/<id>` y se borra al terminar el combate. Qué tipo es cada rasgo lo lee `js/turno.js` del texto del rasgo («como acción adicional», «una reacción», «una vez por turno»…), con una lista fija para los rasgos de clase cuyo texto no lo deja claro (`FIJOS`).

## Generador de mapas (DM → Generador)

- Crea mapas al azar a partir de una **semilla**: los mismos ajustes dan siempre el mismo mapa. **Mapa nuevo al azar** inventa otra semilla; **Usar esta semilla** genera con la que escribas.
- **Ancho del mapa** de 30 m a 2000 km. Los botones de escala saltan directo a cada una:
  - **Combate** (30–100 m, por defecto 45 m): mapa para pelear, con casillas de 1,5 m grandes en el TV. Es un acercamiento del paraje de 100 m con la misma semilla, centrado en su lugar principal (el puente, la plaza, la entrada de la mazmorra…): lo que se ve en combate es exactamente una parte de ese paraje.
  - **Paraje** (0,1–1 km): escena para explorar vista desde arriba y a tamaño real, con cuadrícula de 1,5 m. Tipos de escena (los mismos en Combate): puente, vado, encrucijada, aldea, claro del bosque, orilla con muelle, ruinas, puente roto, emboscada en el camino, entrada de mazmorra, granja con cercas y cementerio, al azar o a elección. Los edificios tienen **puerta** hacia el camino o la plaza. Con **Interiores** (en Capas; activado por defecto en Combate) se ven sin tejado, con paredes, ventanas, puerta y muebles: la posada con barra, barriles, mesas, chimenea y escalera; las casas con hogar, mesa y cama; la capilla con bancos y altar; el granero con fardos; el molino con su muela; las casas largas nórdicas con el hogar largo y bancos. Las rocas nunca tapan caminos, puentes ni vados; las piedras sueltas se juntan en pedregales (suelo con grava) y alrededor de los peñascos, y las ciénagas se ven como suelo húmedo con charcos.
  - **Comarca** (1–40 km): aldeas y granjas casa por casa, campos, camino real y puentes.
  - **Región** (40–350 km): ciudades, pueblos, caminos, bosques y montañas.
  - **País** (> 350 km): varios reinos con fronteras y capitales.
- **Controles:** forma (isla, costa, tierra adentro, archipiélago), agua, montañas, temperatura, lluvia, ríos y gente. **Estilos:** Atlas vívido, Pergamino o Nocturno.
- **Ambientación** (qué hay en el mundo; el estilo solo decide cómo se pinta, y se pueden combinar):
  - **Fantasía:** la de siempre.
  - **Nórdico:** de partida más frío (taiga, tundra, glaciares), nombres del norte, jarlazgos, fiordos, túmulos y piedras rúnicas; en los parajes, casas largas con techo de turba, salones, hof y drakkares en el muelle.
  - **Apocalíptico:** de partida más seco, colores de ceniza, bosques muertos, cráteres, lagos muertos y asentamientos en ruinas con poca gente (bastiones, refugios); en los parajes, casas derruidas o quemadas, huesos y aguas turbias.
  - **Steampunk:** la era del vapor. En los mapas grandes, los caminos son líneas de ferrocarril, sale humo sobre las ciudades fabriles, hay fábricas, fundiciones, minas y torres de amarre, y rutas de dirigibles entre las ciudades principales (Metrópolis, Ciudad fabril, Villa minera…; estados como Compañía, Consorcio o Protectorado). En los parajes: vía de tren con puente de hierro remachado donde cruza el río, estación o apeadero con andén, fábrica de ladrillo con chimenea humeante en las aldeas, faroles de gas junto al camino, tejados de pizarra con humo, barcos de vapor de ruedas en el muelle y tabernas («Taberna del Engranaje»). La encrucijada se convierte en **paso a nivel** y la entrada de mazmorra en una **mina** con raíles y vagonetas.
  - **Volcánico:** mundo de lava y magma habitado por **tieflings**. La lava ocupa el lugar del agua (el control se llama **Lava**): mares, lagos y ríos de lava veteada con costra oscura en la orilla y resplandor sobre la tierra cercana, que no se apaga en Nocturno. Suelo de ceniza, basalto y obsidiana, pozas de azufre, árboles calcinados, volcanes humeantes con cráter y colada, fisuras con grietas de lava y cráteres. Nombres infernales («Kazrith», «Mezaroth»), Archiducados, Pactos, Casas y Ciudadelas; asentamientos como Ciudadela, Ciudad-forja, Forja o Poblado; tabernas («Taberna del Azufre») y ganchos propios. En las escenas: ríos y charcas de lava con su resplandor, grietas de lava en el suelo, casas de basalto con tejado de pizarra roja, puentes sobre lava y foso de lava en las ciudadelas; la mazmorra es una cueva con pozas de lava. Escena nueva **Círculo de fuego** (anillo de piedra con cadenas y runas alrededor de una columna de fuego: portal o altar). Lugares a mano nuevos: **Volcán**, **Fisura**, **Portal de fuego** y **Ciudad-forja**.
  - Los sliders siguen funcionando encima de la ambientación (por ejemplo, un nórdico templado o un apocalipsis lluvioso).
- **Mazmorras** (en **Mapa**, elegir **Mazmorra**): cuartos y pasillos en casillas de 1,5 m sobre fondo de roca, sin llenar la pantalla.
  - **Estilos:** **Clásica de piedra** (cuartos rectangulares y pasillos), **Cueva natural** (cámaras y galerías irregulares, charcas), **Cripta / templo** (salas de losas, columnas, sarcófagos) o **Según la ambientación**: Nórdico → **túmulo** (con la cámara del jarl y su barco funerario), Apocalíptico → **búnker** (compuertas de acero, enfermería, sala de control), Steampunk → **mina** (galerías anchas con raíles, vagonetas, sala de máquinas).
  - **Tamaño** de 5 a 24 cuartos; **Agua** para las charcas de las cuevas.
  - **Ligada a la entrada:** en un paraje «Entrada de mazmorra», el botón **Generar su mazmorra →** crea su mazmorra con la misma semilla, y lleva el mismo nombre («Puerta de Tozar» → «Mazmorra de Tozar»). **← Volver a la entrada** regresa al paraje.
  - **Puertas:** normales, cerradas con llave (con herrajes), rejas, arcos, compuertas de acero y **secretas** (en la imagen se ven como pared).
  - **Contenido por cuarto:** muebles según el tipo (cuartel con camastros, almacén con barriles y cajas, prisión con celdas, biblioteca, comedor, cocina, santuario, sala del trono…), escaleras de entrada y de bajada, cofres, antorchas y braseros (con luz, sobre todo en Nocturno).
  - **Solo para el DM:** los **números de cuarto**, las **trampas (T)** y las **puertas secretas (S)** se guardan aparte con los nombres y nunca se ven en la TV, ni con «Nombres en la TV».
  - **Clave del DM:** la tabla de lugares lista cada cuarto con su descripción, puertas especiales (con CD y dónde está la llave), trampas (con CD y daño), cofres con su tesoro y escaleras; **Pasar a la Historia** la guarda como lugares sin revelar.
  - En la mesa, las fichas de los jugadores empiezan junto a la escalera de entrada. Niebla por casillas, acercar y medir funcionan igual que en los parajes.
- **Los nombres van aparte de la imagen** (`imagenes/<id>/nombres`): en la mesa el DM los ve (botón **Aa** para ocultarlos en su pantalla) y la TV y los jugadores no, hasta que el DM pulsa **Nombres en la TV** (`nombresVisibles`). Bajo la niebla tampoco se ven. Los mapas guardados antes llevan los nombres dentro de la imagen.
- **Nocturno con luces:** ventanas encendidas, faroles en la posada, la capilla, la estación, la plaza y los extremos de los puentes, antorchas en la entrada de la mazmorra y en la puerta del cementerio, además de hogueras y del fuego de los interiores.
- **Guardar en la Biblioteca** lo guarda como **imagen de mapa** (JPG de 1920 × 1080, unos 300–500 KB) con su código. El mapa queda fijo aunque el generador cambie después. Luego se usa como cualquier mapa: **Usar en la mesa** y **Mover fichas**.
- En los parajes, la mesa dibuja encima la **cuadrícula de 1,5 m** (botón **Cuadrícula** en DM → Mesa para quitarla o ponerla) y las fichas toman el tamaño de una casilla. Para que se vean grandes en la TV conviene la escala **Combate** (30–60 m); el control de ancho muestra cuántas casillas caben.
- **Abrir en el generador** (en la Biblioteca, en los mapas generados) lo vuelve a cargar con sus ajustes para retocarlo y guardarlo como mapa nuevo.
- **Lugares del mapa → Historia:** debajo del mapa está la lista de lugares con nombre: asentamientos, posadas, molinos, puentes, ruinas, reinos, ríos, lagos, montañas y comarcas naturales. Los marcados pasan a la Historia como entradas de **Lugares sin revelar**, con un texto inicial (tipo, población, rasgos, lengua) que se puede editar. Por defecto van en un grupo con el nombre del mapa. Los que ya existen en la Historia con el mismo nombre se marcan **En la Historia** y no se duplican. Se revelan desde DM → Biblioteca cuando el grupo los descubre.
- **Acercar a un lugar (escalas anidadas):** en la tabla de lugares de un país, una región o una comarca, **Acercar** genera la escala de abajo alrededor de ese lugar (país → región de 200 km, región → comarca de 8–12 km, comarca → paraje de 144 m). El mapa nuevo **hereda** el nombre del lugar, su lengua, su tipo y población, el río que pasa por allí, si es costa, el reino y el clima, la lluvia y el relieve de esa zona. **← Volver** regresa al mapa grande. El ancla va dentro del código del mapa (`mdm4`), así que al reabrirlo desde la Biblioteca sigue igual.
- **Nombres estables:** cada nombre sale de su zona del mapa (no de una secuencia), así que mover un control ya no renombra el mundo (se conserva un 85–98 % de los nombres). Son pronunciables: como mucho 3 sílabas y 2 vocales seguidas, sin sílabas repetidas.
- **Poner lugares a mano** (debajo del mapa): eliges el tipo (castillo, torre, torre de mago, templo, santuario, cueva, mina, campamento, aldea, posada, ruinas o un lugar cualquiera), le das un nombre (o se inventa uno en la lengua de la zona) y haces clic en el mapa. Se dibuja con el estilo del mapa, se rotula siempre y queda fijo aunque toques los controles. En la tabla: **Mover** (y clic en el sitio nuevo), **Quitar**, ✎ y **Acercar**. **Secreto** = no va en la imagen: solo lo ves tú (con «✦»), ni siquiera con «Nombres en la TV». Las **ruinas** que puso el generador se pueden **Quitar** (y **Volver a ponerlas**). Todo se guarda con el mapa y vuelve al reabrirlo.
- **De la Historia al mapa:** en DM → Biblioteca, cada entrada de **Lugares** tiene **📍 Poner en el mapa**. Eliges un mapa del generador (o el que está abierto), se abre en el Generador con el lugar listo y haces clic donde va. El icono sale del título o subtítulo («Fortaleza…» → castillo, «Cueva…» → cueva, «Templo…» → templo…) y, si la entrada aún no está revelada, se pone como **secreto**. **Actualizar «mapa»** reemplaza la imagen del mismo mapa de la Biblioteca (la mesa, la niebla y los enlaces siguen funcionando) y deja la entrada enlazada (`enciclopedia/lugares/<id>/mapa = { img, x, y }`). Desde entonces la entrada tiene **Ver en la mesa** (pone ese mapa en la mesa acercado ×3 a ese punto; la TV ve el mismo encuadre) y **📍 Mover en el mapa**. En la tabla del generador, **Mostrar / Ocultar** cambia si es secreto (por ejemplo, cuando el grupo lo descubre).
- **Acercar a un lugar puesto a mano:** a la región o comarca de abajo, con el lugar ya puesto cerca del centro; desde la comarca, a su escena (un castillo o una torre llevan a la escena **Castillo**, una cueva o una mina a una entrada de mazmorra, un campamento o santuario a un claro, una aldea a una aldea, una posada a una encrucijada).
- **Escena «Castillo»** (paraje y combate): muralla con almenas y torres redondas, puerta entre dos torres con rastrillo hacia el camino, foso con puente levadizo si hay agua, patio de armas con pozo, **torre del homenaje** (con interiores: gran salón con trono, alfombra, mesa larga, chimenea y escalera de caracol), **cuartel** (literas y armero), **establos**, **capilla** y **herrería** (fragua y yunque), y casas fuera de las murallas si hay gente. Nórdico: empalizada de troncos y salón del jarl; Apocalíptico: murallas con brechas y torres caídas. Con poca gente (o desde una «Torre») sale una torre sola con su cerca. **Generar sus mazmorras →** crea las mazmorras bajo el castillo con el mismo nombre. En combate, el encuadre se centra en la puerta.
- **Cambiar un nombre a mano:** ✎ en la tabla. Cambia también donde aparezca dentro de otros nombres («Linar» → «Puente de Linar»), se guarda con el mapa y se recupera al reabrirlo.
- **Tabla de lugares:** pulsar un nombre lo **señala en el mapa**. Cada pueblo y ruina trae **distancia a pie** desde el lugar principal («a 2 días de X por el camino») y un **gancho de aventura** según su tipo, bioma y ambientación; los reinos traen sus **relaciones** con los vecinos (alianza, rivalidad, guerra abierta, vasallaje…), y hay una fila por **camino real** con su largo y días de viaje. El gancho pasa a la Historia en las notas secretas del DM.
- **Viaje:** la escala trae una segunda barra en tiempo a pie (ritmo normal de D&D: unos 38 km al día, 4,8 km por hora). Caminos con **jerarquía** (camino real más grueso, senderos punteados), **atajos** donde la red daba rodeos de más del doble, caminos que **salen del mapa** hacia las tierras vecinas y **pasos de montaña** con nombre donde un camino cruza la sierra. **📏 Medir** también dice el tiempo a pie.
- **Hexágonos de viaje** (comarca, región y país): unos 90 px de lado a lado, de 1 km en la comarca a 1 día de viaje en el país. En el generador se ven con la capa **Hexágonos de viaje**; en la mesa, con el botón **Hexágonos** (`escena/hex`; no van en la imagen).
- **Rótulos para la TV:** por defecto un 30 % más grandes (**Tamaño de los nombres**). Van por orden de importancia y el lugar principal y lo que nombra el título nunca se pierden. Los ríos se rotulan donde haya hueco a lo largo de su curso.
- **Cartela, escala y rosa** se ponen en las esquinas más vacías (no tapan la capital) y la cartela ya no muestra la semilla. **Título del mapa** se puede quitar aparte del marco.
- **Terreno más creíble:** la capital del país es la ciudad mayor y queda cerca del centro de su reino (y del mapa); los títulos de los reinos van con su tamaño (Reino o Principado los grandes, Marca o Señorío los pequeños); los lagos de clima húmedo desaguan por un río; menos lagos sueltos; «Mar interior» solo para los de más de 2500 km²; los ríos de la comarca **serpentean** y no corren en paralelo; sin polvo de islotes; orillas suaves; colinas donde el terreno se quiebra; poblaciones según la Guía del DM en todas las escalas (aldea 60–900, pueblo 1000–6000, ciudad 6000–25 000). En la comarca, el casco del pueblo se ve bajo las casas y las ciudades llevan muralla.
- **Parajes:** con forma «Isla» ya no salen islotes (cuenta como tierra adentro); la posada se llama según la escena («del Puente» solo junto a un puente). **El ancho bajo 1 km se ajusta** para que la casilla de 1,5 m mida píxeles enteros (144 m → 20 px, 45 m → 64 px) y cuadre en un tablero virtual.
- **Más ágil:** los controles esperan a que sueltes (o dejes de pulsar las flechas) antes de generar, el relieve se guarda al cambiar capas o nombres, y **Mapas recientes** guarda los últimos 15 de este dispositivo. **Restablecer** vuelve los controles de terreno a sus valores de partida.
- Los ajustes del generador se recuerdan en este dispositivo. Mientras no se guarda, el mapa no se sube a ningún lado.
- Inspirado en [Azgaar's Fantasy Map Generator](https://github.com/Azgaar/Fantasy-Map-Generator) (licencia MIT). El código del generador es propio.

## Acercar el mapa y medir (Mesa y Combate)

- **El DM acerca y mueve el mapa** con los botones de la esquina: **−** y **+**, **Grupo** (encuadra las fichas de los jugadores) y **Todo** (vuelve al mapa entero). Con el mapa acercado, se arrastra para moverlo; doble clic acerca en ese punto. **La TV y los celulares ven el mismo encuadre** (`escena/vista`), con las fichas, la niebla y la cuadrícula ampliadas.
- **📏 Medir** (en los mapas del generador): se arrastra de un punto a otro y sale la distancia. En los mapas con cuadrícula va de casilla a casilla y cuenta como en 5e: cada casilla, también en diagonal, son 1,5 m («6 casillas · 9 m»); en los demás mapas generados, en metros o kilómetros, con el tiempo a pie («48 km · 1½ días a pie»).
  - La medida del **DM se ve también en la TV** (`escena/regla`) hasta que vuelve a medir o pulsa **Listo**.
  - La de un **jugador** se ve solo en su celular.
- Mover fichas y pintar niebla también funcionan con el mapa acercado.

## Niebla de guerra (DM → Mesa)

- Con un mapa en la mesa, **Cubrir con niebla de guerra** lo tapa en la TV y en los celulares. El DM lo ve con la niebla transparente.
- **Pintar niebla**: arrastra el dedo o el mouse sobre el mapa. Con **Revelar** se descubre la zona y con **Tapar** se vuelve a cubrir. El pincel puede ser **Fino**, **Medio** o **Grueso**. Cada trazo se ve en todas las pantallas al soltarlo.
- **En los parajes del generador** (mapas con cuadrícula de 1,5 m) el pincel puede ir **Por casillas** (lo normal en esos mapas) o **Libre**. Por casillas se revela o se tapa por cuadros enteros de la cuadrícula, con bordes nítidos: **1 cuadro**, **3×3** o **5×5**. Mientras pintas por casillas la cuadrícula se ve aunque esté apagada. En los parajes muy grandes cada cuadro agrupa 5×5 casillas, igual que la cuadrícula que se ve.
- **Deshacer** quita el último trazo; **Tapar todo** vuelve a cubrir el mapa entero; **Quitar la niebla** deja el mapa a la vista de todos.
- Los enemigos, aliados y PNJ que estén bajo la niebla no aparecen en la TV ni en los celulares. Las fichas de los jugadores se ven siempre.
- Opción **Las fichas de los jugadores despejan a su alrededor al moverlas**: al soltar una ficha en «Mover fichas» se revela un círculo a su alrededor (en los parajes del generador, los cuadros de la cuadrícula que quedan a unos 9 m).
- Funciona con cualquier mapa, subido o generado. Cada mapa guarda su propia niebla (`nieblas/<mapa>`), y los trazos ocupan muy poco.

## Creador de personajes: formato de las listas

| Lista | Una línea por elemento |
|---|---|
| Salvaciones y habilidades | `Atletismo +4` |
| Ataques extra (conjuros de ataque y otros; las armas equipadas salen solas) | `Rayo de fuego \| +5 \| 1d10 fuego` |
| Trucos y rasgos | `Nombre: descripción` |
| Conjuros | `1 \| Curar heridas \| descripción` (el primer número es el nivel) |
| Recursos con usos | `Segundo aliento \| 1 \| corto \| detalle opcional` (recarga: corto, largo o ninguna) |
| Equipo | `Cota de malla` |

## Importar fichas

En **DM → Personajes → Importar fichas** se carga un archivo `.json` con este formato. Lo que no se sepa se deja vacío (`""`) y la app lo muestra como pendiente. Si el PIN falta o ya lo usa otro, la app asigna uno nuevo. Si ya existe un personaje con el mismo nombre, no se duplica.

```json
{
  "formato": "mesa-del-dm/personajes",
  "version": 1,
  "personajes": [
    {
      "ficha": { "nombre": "Nombre", "raza": "", "clase": "", "nivel": 1, "pin": "1234", "pvMax": 10,
                 "atributos": { "FUE": 10, "DES": 10, "CON": 10, "INT": 10, "SAB": 10, "CAR": 10 },
                 "rasgos": [{ "nombre": "Rasgo", "texto": "Descripción" }], "hitos": ["Algo que pasó"] },
      "secretos": "Lo que solo sabe el DM"
    }
  ]
}
```

**Exportar fichas** descarga ese mismo archivo con todos los personajes (incluye retratos y secretos), útil como respaldo.

## Importar entradas de Historia

En **DM → Biblioteca → Importar entradas** se carga un `.json` con muchas entradas a la vez. Llegan **sin revelar**, salvo las que digan `"revelada": true`. Si una entrada ya existe (misma sección y título), se actualiza en vez de duplicarse.

- `seccion`: `mundo`, `pnj`, `lugares`, `objetos`, `inscripciones` o `misterios`.
- `titulo` es obligatorio; lo demás es opcional: `sub`, `texto`, `visto` y `dicho` (listas), `misterio`, `tipo` (solo en mundo: `hecho`, `dicho` o `misterio`), `resuelto` (solo en misterios).
- `grupo`: nombre del grupo (arco, capítulo, región…). Si no existe, se crea. Los grupos se ven plegables en la Biblioteca y en la Historia de los jugadores.
- `notasDM`: notas privadas del DM (spoilers, estadísticas, ideas). Solo se ven en DM → Biblioteca, nunca en la Historia de los jugadores, aunque la entrada esté revelada.
- `imagen`: el nombre de una imagen de la Biblioteca. Si todavía no existe, la entrada la espera y se le asigna sola cuando subas una imagen con ese nombre.

```json
{
  "formato": "mesa-del-dm/historia",
  "version": 1,
  "entradas": [
    { "seccion": "pnj", "titulo": "Brolgar", "sub": "Herrero de la aldea", "texto": "Enano tuerto.",
      "visto": ["Tiene una cicatriz de quemadura"], "dicho": ["Dice que conoció al rey"], "imagen": "Brolgar" },
    { "seccion": "misterios", "titulo": "¿Quién apagó el faro?" }
  ]
}
```

**Exportar entradas** descarga ese mismo archivo con todo lo que hay en la Historia.

## Importar el banco de PNJ

En **DM → Banco PNJ → Importar** se carga un archivo `.json` con este formato. Solo el nombre es obligatorio. Si ya hay una plantilla con el mismo nombre, se actualiza. `ataques`, `rasgos` y `acciones` pueden ir como lista o como texto (una por línea, igual que en el formulario). `retrato` es el nombre de un retrato de la Biblioteca. **Exportar** descarga el mismo formato.

```json
{
  "formato": "mesa-del-dm/banco",
  "version": 1,
  "plantillas": [
    {
      "nombre": "Bandido", "grupo": "Caminos", "tipo": "enemigo", "desc": "Humanoide mediano, neutral", "vd": "1/8",
      "ca": 12, "caNota": "armadura de cuero", "pv": 11, "dadosPv": "2d8 + 2", "velocidad": "9 m", "ini": "+1",
      "atributos": { "FUE": 11, "DES": 12, "CON": 12, "INT": 10, "SAB": 10, "CAR": 10 },
      "otros": ["Idiomas: Común"],
      "ataques": [{ "nombre": "Cimitarra", "bono": "+3", "dano": "1d6 + 1 cortante" }],
      "rasgos": [], "acciones": [], "notas": "Huyen si cae el jefe", "retrato": ""
    }
  ]
}
```

## Archivos

| Archivo | Qué tiene |
|---|---|
| `index.html` | La página |
| `config.js` | Conexión con Firebase, campañas que siempre salen en la lista y lectura del `?c=` del enlace |
| `js/datos.js` | Listas fijas y la campaña vacía |
| `js/sync.js` | Sincronización en vivo (Firebase) o de demostración, lista de campañas y crear campaña |
| `js/app.js` | Vistas, creador de personajes y panel del DM |
| `reglas/creador.json` | Clases, especies y trasfondos para el creador de personajes (SRD + extras) |
| `reglas/explicaciones.json`, `reglas/reglas-extra.json` | Textos propios de la pestaña Reglas (el segundo se genera) |
| `js/panel-regla.js` | Panel con la explicación de un nombre enlazado |
| `reglas/especies-extra.json`, `reglas/trasfondos-extra.json` | Especies y trasfondos oficiales que no están en el SRD |
| `reglas/subclases.json`, `reglas/subclases-extra.json`, `herramientas/generar_subclases.py` | Las 48 subclases (se carga con el creador), lo propio que no está en el SRD y el script que las junta |
| `herramientas/extraer_creador.py` | Genera `reglas/creador.json` |
| `reglas/conjuros.json` | Los 339 conjuros del SRD 5.2.1 para el libro de conjuros (se carga solo al dar conjuros) |
| `reglas/monstruos-srd.json`, `herramientas/extraer_monstruos.py` | Los 330 monstruos y animales del SRD 5.2.1 listos para importar al Banco PNJ, y el script que los saca |
| `reglas/objetos-srd.json`, `herramientas/extraer_objetos.py` | 417 objetos del SRD 5.2.1 (armas, armaduras, herramientas, equipo y objetos mágicos) listos para importar a Objetos, y el script que los saca |
| `herramientas/extraer_conjuros.py` | Saca los conjuros de `reglas/reglas-jugador.json` |
| `js/generador.js` | Generador procedural de mapas (paraje, comarca, región y país) |
| `js/equipo.js` | Armas y armaduras del SRD 5.2.1 y competencias por clase |
| `js/dados.js` | Tiradas de dados y salud aproximada de los PNJ |
| `js/panteon.js` | El panteón: dioses, patrones, símbolos y secretos del DM |
| `js/glifos.js` | Los seis alfabetos de glifos y qué raza usa cada uno |
| `js/reglas.js` | Lector de reglas: índice, buscador y dibujo de tablas y perfiles |
| `reglas/reglas-jugador.json`, `reglas/reglas-dm.json` | El SRD 5.2.1 en español convertido a capítulos y secciones |
| `css/estilo.css` | La estética |

## Reglas de Firebase (Realtime Database → Reglas)

```json
{
  "rules": {
    "partidas": {
      "$partida": {
        ".read": true,
        ".write": true
      }
    }
  }
}
```

## Notas

- Los PIN son una cortina entre amigos, no una contraseña: quien sepa usar las herramientas del navegador podría verlos.
- Un dispositivo con el PIN del DM puede abrir todas las fichas sin su PIN.
- **Borrar toda la campaña** (DM → Ajustes) deja la app vacía otra vez, incluido el PIN del DM.

## Reglas y licencia

Las pestañas de reglas usan el documento de referencia del sistema 5.2.1 en español. Esta obra incluye material procedente del documento de referencia del sistema 5.2.1 (“SRD 5.2.1”) de Wizards of the Coast LLC, disponible en https://www.dndbeyond.com/srd. La licencia sobre el SRD 5.2.1 se concede de acuerdo con la licencia internacional de atribución/reconocimiento 4.0 de Creative Commons, disponible en https://creativecommons.org/licenses/by/4.0/legalcode.
