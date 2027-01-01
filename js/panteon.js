// Panteón propio de la Mesa del DM: doce dioses en seis parejas, cuatro patrones y el mito de la creación.
// Sirve para todas las campañas. Lo dibuja js/reglas.js como un capítulo más (ids «panteon» y «panteon-<dios>»).
// «secreto» solo se muestra en DM → Reglas: los jugadores no lo ven ni les sale en el buscador.

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- símbolos: trazos originales en 64 × 64, con el color de cada uno ---------- */
const SIMBOLOS = {
  edra: '<path d="M8 33c1 13 9 21 22 23M56 33c-1 13-9 21-22 23"/><path d="M8 33c-2-6 3-8 5-3l4 9c3 4 8 5 13 9v8M56 33c2-6-3-8-5-3l-4 9c-3 4-8 5-13 9v8"/><path class="ll" d="M32 41c-7-5-7-13 0-20 7 7 7 15 0 20z"/><path d="M32 21c0-6 3-10 9-12-1 6-4 10-9 12zM32 23c-1-4-4-7-8-8 0 4 3 7 8 8z"/>',
  ezhur: '<path d="M14 25L11 9l11 7 10-10 10 10 11-7-3 16z"/><path d="M15 30h34"/><path d="M25 58V41h14v17M20 58h24"/><path d="M32 41v-4"/><path class="fino" d="M32 37c3-1 3-3 1-4"/><path class="ll" d="M29 41h6v6a3 3 0 01-6 0z"/>',
  nefira: '<circle class="ll" cx="32" cy="18" r="8"/><path d="M32 2v4M18 6l3 3M46 6l-3 3M14 18h4M46 18h4"/><path d="M26 33h12l2 4H24zM32 26v7"/><path d="M12 39h40c-2 9-9 14-20 14s-18-5-20-14zM52 41c7-3 8 6-3 6M26 53l-3 6h18l-3-6"/>',
  uzmet: '<path d="M32 8v46M22 57h20M26 54h12M10 20l44-8"/><circle cx="32" cy="7" r="2.5"/><path class="fino" d="M10 20L4 38M10 20l6 18M54 12l-6 18M54 12l6 18"/><path d="M2 38h16c-1 5-4 7-8 7s-7-2-8-7zM46 30h16c-1 5-4 7-8 7s-7-2-8-7z"/><ellipse class="ll" cx="10" cy="31" rx="4.5" ry="5.5"/><path class="fino" d="M10 26v11M6 28l-2-2M14 28l2-2"/>',
  ismar: '<path class="fino" d="M12 24c5-8 12-12 20-12s15 4 20 12"/><path d="M5 34c7 11 16 16 27 16s20-5 27-16"/><path d="M13 43l-5 6M23 48l-3 8M41 48l3 8M51 43l5 6M32 50v9"/><path class="ll" d="M32 18l3 9 9 3-9 3-3 9-3-9-9-3 9-3z"/>',
  nyssa: '<path class="ll" d="M32 5C18 5 13 17 14 29c1 14 8 27 18 30z" opacity=".35" stroke="none"/><path d="M32 5c14 0 19 12 18 24-1 14-8 27-18 30-10-3-17-16-18-30C13 17 18 5 32 5z"/><path d="M14 25C7 25 3 30 6 36s-1 9-3 12M14 25c-3 6-1 10-4 16M50 25c7 0 11 5 8 11s1 9 3 12M50 25c3 6 1 10 4 16"/>',
  odelia: '<circle cx="32" cy="12" r="5"/><path d="M32 3v4M29 16L15 51M35 16l14 35"/><path d="M22 36c6 4 14 4 20 0"/><path class="ll" d="M15 51l-3 6 5-4zM49 51l3 6-5-4z"/><path d="M4 59h56"/>',
  vornai: '<path d="M3 44c11 3 15-4 16-13C21 16 32 9 42 13c7 3 9 11 4 15-4 3-10 0-8-5"/><path d="M30 27c-1 9 3 15 12 17"/><path d="M3 55c9 3 14-3 20-3s9 4 15 4 13-5 23-2"/><path d="M50 36v-4a5 5 0 0110 0v4M50 43v1a5 5 0 0010 0v-1" stroke-width="3"/><path class="fino" d="M46 38l-3-1M64 39h-1M55 37v4"/>',
  borgran: '<path d="M13 12h32l7 7v9H13z"/><path d="M27 28h9v31h-9zM27 50h9"/><path class="ll" d="M31 26c-5-2-5-7-1-11 1 3 4 3 4 7 1 1 0 3-3 4z"/><path class="fino" d="M8 9L5 6M7 20H3M9 30l-4 3"/>',
  ruhan: '<path d="M30 57C17 48 9 38 11 12M12 30C8 29 5 26 4 20M14 38c6-2 9-7 9-14M12 22c4-2 6-5 6-10"/><path d="M34 57c13-9 21-19 19-45M52 30c4-1 7-4 8-10M50 38c-6-2-9-7-9-14M52 22c-4-2-6-5-6-10"/><g class="ll"><circle cx="11" cy="10" r="3.2"/><circle cx="4" cy="18" r="2.8"/><circle cx="23" cy="22" r="3.2"/><circle cx="18.5" cy="10" r="2.5"/></g><path d="M28 57h8"/>',
  tyrsa: '<path class="ll" d="M32 4c11 0 17 7 17 17l-2 13-10 4V24h6v-5H21v5h6v14l-10-4-2-13C15 11 21 4 32 4z"/><path d="M32 24v10"/><path d="M19 43h26"/><path class="ll" d="M30 43h4v14h-4z"/><path d="M8 58c6-3 10 0 15-1s12-1 17 0 11-2 16 1"/>',
  lumei: '<path d="M17 59V31c0-8 6-13 15-13s15 5 15 13v28M10 59h44"/><path class="ll" d="M35 26l12 4v29l-12-6z"/><path d="M35 26v27"/><circle class="punto" cx="39" cy="41" r="1.6"/><path class="ll" d="M37 3a7 7 0 100 11 6 6 0 010-11z"/>',
  halmut: '<path d="M32 6C17 6 6 18 6 32s11 26 26 26 26-12 26-26"/><path d="M32 15c-10 0-17 8-17 17s7 17 17 17 17-8 17-17"/><path class="ll" d="M32 32L36 4l4 11 5-4-1 9 14 0-11 6z"/><circle class="ll" cx="32" cy="32" r="4"/>',
  karzha: '<path d="M14 8h30c6 0 6 8 0 8h-2v32M14 8c-6 0-6 8 0 8h4v36c0 6 8 6 8 0v-4h26v4c0 6-4 6-6 6H22"/><path class="fino" d="M24 23h12M24 30h12"/><path class="ll" d="M33 46c-6-2-6-7-2-12 1 3 5 3 5 8 1 2-1 4-3 4z"/>',
  talask: '<path class="ll" d="M32 20l4 11 11 4-11 4-4 11-4-11-11-4 11-4z"/><path class="fino" d="M32 4v8M25 8v6M39 8v6"/><path d="M12 48c4 8 12 12 20 12s16-4 20-12M8 35h3M53 35h3"/>',
  friest: '<path d="M10 24l4-14 9 9 9-14 9 14 9-9 4 14"/><path d="M32 59V33M32 45c-8 0-13-4-14-12 8 0 13 4 14 12zM32 40c7 0 12-4 13-11-7 0-12 4-13 11z"/><path class="ll" d="M32 45c-8 0-13-4-14-12 8 0 13 4 14 12z"/><path d="M20 59c4-4 8-5 12-5s8 1 12 5"/>',
};
export const simbolo = (id) => `<svg class="pn-simbolo" viewBox="0 0 64 64" aria-hidden="true">${SIMBOLOS[id] || ''}</svg>`;

// Retratos de Sergio en img/panteon: <id>.webp (carta), <id>-m.webp (índice) y <id>-c.webp (cara, para elegir fe)
const VER_IMG = '20270101b';
const retrato = (x, tam = '') => `<img class="pn-retrato" src="img/panteon/${x.id}${tam}.webp?v=${VER_IMG}" alt="${tam ? '' : esc(`${x.nombre}, ${x.titulo}`)}" width="${tam ? 420 : 900}" height="${tam ? 630 : 1350}" loading="lazy" decoding="async">`;
export const caraFe = (id) => `<img class="fe-cara" src="img/panteon/${id}-c.webp?v=${VER_IMG}" alt="" width="168" height="168" loading="lazy" decoding="async">`;

/* ---------- los doce ---------- */
const DIOSES = [
  { id: 'edra', nombre: 'Edra', titulo: 'La Partera', dominios: ['Vida', 'Paz'], color: '#8fcf7a', temas: 'Amor, familia, cosecha y curación',
    quien: 'Parió al mundo, y desde entonces no ha dejado de dar a luz. Es una anciana cálida y práctica, con las manos manchadas de tierra. Ha recibido a todo el que ha nacido.',
    simbolo: 'Dos manos abiertas que sostienen una semilla.',
    rezo: 'Con las manos en la tierra o sobre el vientre, diciendo en voz alta el nombre de alguien a quien quieres cuidar.',
    pide: 'Cura a quien lo necesite, comparte tu mesa y no dejes que nadie nazca ni muera solo.',
    ofende: 'Negar ayuda pudiendo darla, dañar a un niño y alargar una vida a costa de otra.',
    favor: 'Olor a pan y a tierra mojada.', sub: ['Dominio de la vida', 'subclase-de-clerigo-dominio-de-la-vida'] },
  { id: 'ezhur', nombre: 'Ezhur', titulo: 'El Rey de las Almas', dominios: ['Sepultura'], color: '#a9b4d6', temas: 'El paso al más allá, los ancestros y la memoria',
    quien: 'Recibe a los que mueren y cuida sus almas como huéspedes de su reino. No hay maldad en él: apaga la luz de quienes viven porque a todos les llega la hora. Mucha gente lo llama «el dios de la muerte».',
    simbolo: 'Una corona sobre una vela apagada.',
    rezo: 'Apagas una llama con los dedos y dices el nombre de quien murió.',
    pide: 'Despide a tus muertos, cumple lo que le prometas a un moribundo y no le temas al final.',
    ofende: 'Los no muertos, robar o atrapar almas y matar a alguien antes de su hora.',
    favor: 'Una llama que se inclina sin que haya viento.' },
  { id: 'nefira', nombre: 'Nefira', titulo: 'La Sacerdotisa de la Lámpara', dominios: ['Luz'], color: '#f2c14e', temas: 'El sol, la verdad, la esperanza y el arte',
    quien: 'Serena y firme, sostiene en alto una lámpara que es el sol. Nunca ha bajado el brazo. Todos la llaman sacerdotisa, pero nadie sabe a quién le sirve.',
    simbolo: 'Una lámpara con un disco solar como llama.',
    rezo: 'Enciendes una luz al amanecer y dices algo verdadero.',
    pide: 'No dejes a nadie a oscuras, di la verdad y resiste un día más.',
    ofende: 'Rendirse, apagar la esperanza de otro y hacer tratos con Uzmet.',
    favor: 'Tu sombra desaparece por un instante.', sub: ['Dominio de la luz', 'subclase-clerigo-dominio-de-la-luz'],
    secreto: 'Es sacerdotisa de **la luz misma**. Ni los demás dioses lo saben. Queda una pregunta para la campaña: ¿qué pasaría si algún día bajara la lámpara?' },
  { id: 'uzmet', nombre: 'Uzmet', titulo: 'El Comerciante de Almas', dominios: ['Muerte'], color: '#b9a13c', temas: 'Las plagas, los no muertos y la ambición',
    quien: 'Cortés, paciente y ricamente vestido. A su alrededor zumban langostas, moscas y escarabajos, que salen a cobrar por él: cada plaga es una cosecha. Lleva la cuenta de todas las muertes que recoge. Los no muertos son almas ya vendidas cuyo cuerpo sigue trabajando para pagar.',
    simbolo: 'Una balanza con un escarabajo en un plato y nada en el otro.',
    rezo: 'Escribes un nombre y una cifra, y dejas que un insecto camine sobre el papel.',
    pide: 'Todo tiene precio: paga tus deudas y trae más cuentas al libro.',
    ofende: 'Los regalos, las deudas perdonadas y que alguien muera sin quedar anotado.',
    favor: 'Un zumbido que solo tú oyes, justo antes de que alguien muera.' },
  { id: 'ismar', nombre: 'Ismar', titulo: 'El Ciego', dominios: ['Conocimiento', 'Arcano'], color: '#6fb7e8', temas: 'La magia, la escritura y la profecía',
    quien: 'Entregó sus ojos a cambio de saberlo todo. La magia es lo que aprendió en esa oscuridad. Ninguna máscara lo engaña, porque no puede verlas.',
    simbolo: 'Un ojo cerrado con una estrella en el párpado.',
    rezo: 'Cierras los ojos y haces una pregunta cuya respuesta te da miedo.',
    pide: 'Busca, aprende, comparte lo que sabes y acepta el precio de saberlo.',
    ofende: 'Quemar libros, fingir que sabes y usar la magia sin entenderla.',
    favor: 'Sabes algo que nadie te contó.',
    secreto: 'El rumor es cierto: Nyssa y él son amantes. Ismar conoce **el verdadero rostro de Nyssa** y nunca se lo ha dicho, porque teme que, al saberlo, ella deje de buscarlo. Como lo sabe todo, también conoce el secreto de Odelia. Y calla.' },
  { id: 'nyssa', nombre: 'Nyssa', titulo: 'La Mil Caras', dominios: ['Engaño'], color: '#d77fc0', temas: 'La suerte, los ladrones, el humor y la libertad',
    quien: 'Ha usado tantos rostros que ya no recuerda el suyo. Es la patrona de quien vive de su ingenio: ladrones, actores, espías y bromistas.',
    simbolo: 'Una máscara sin rasgos.',
    rezo: 'Le cuentas una mentira en voz baja. Si es buena, te escucha.',
    pide: 'Sé quien necesites ser, ríete del poderoso y nunca te dejes encadenar.',
    ofende: 'Delatar a un amigo, las mentiras aburridas y quitarle la máscara a alguien a la fuerza.',
    favor: 'Por un segundo, tu reflejo es el de otra persona.', sub: ['Dominio del engaño', 'subclase-clerigo-dominio-del-engano'],
    secreto: 'Busca a Ismar porque con él no le sirven las máscaras. Se ven **en los eclipses**, cuando la lámpara de Nefira no los alcanza. Por eso cada eclipse trae magia extraña y mentiras que se vuelven ciertas. Se esconden porque, si se supiera, ningún sabio confiaría en él ni ningún ladrón en ella.' },
  { id: 'odelia', nombre: 'Odelia', titulo: 'La Arquitecta', dominios: ['Orden'], color: '#e0d6bd', temas: 'La justicia, los juramentos y el comercio',
    quien: 'Trazó las reglas que el mundo obedece: que las cosas caigan y que al día le siga la noche. Es precisa, elegante y está agotada, porque nunca deja de revisar su obra. Cada promesa rota es una grieta en ella.',
    simbolo: 'Un compás abierto sobre una línea recta.',
    rezo: 'Haces un nudo o trazas una línea mientras dices una promesa.',
    pide: 'Cumple tu palabra, respeta lo pactado y construye algo que dure más que tú.',
    ofende: 'Romper un juramento, la justicia comprada y destruir sin motivo.',
    favor: 'Por un momento, todo a tu alrededor queda perfectamente alineado.',
    secreto: 'La diosa de los juramentos **rompió el primero de todos**. La tregua con Vornai era solo por un tiempo, para que el mundo pudiera nacer, y nunca la soltó. Además le pidió a Borgran que guardara en secreto que forjaba las cadenas. Ese silencio rompió dos vínculos: el suyo con su hermana y el de Borgran con Ruhan.' },
  { id: 'vornai', nombre: 'Vornai', titulo: 'La Encadenada', dominios: ['Tempestad'], color: '#4fc3c0', temas: 'El mar, las tormentas, el cambio y la ira',
    quien: 'Inmensa, apasionada y furiosa, con el pelo como el oleaje. Está atada en el fondo del mar: las olas son su respiración, las tormentas son sus tirones y las costas son sus cadenas. La marea sube cada día porque intenta alcanzar a su hermana.',
    simbolo: 'Una ola que rompe un eslabón.',
    rezo: 'Gritas contra el viento o le regalas al mar algo que te ata.',
    pide: 'Vive con fuerza, no aceptes cadenas y deja que las cosas cambien.',
    ofende: 'Encerrar a alguien, domesticar lo salvaje y tragarse la rabia.',
    favor: 'El viento cambia a tu favor cuando más lo necesitas.',
    secreto: 'Nadie la venció: **aceptó las cadenas por voluntad propia**, como una tregua y solo por un tiempo. Sigue esperando que Odelia cumpla. Si alguien quisiera soltarla, quizás tendría razón.' },
  { id: 'borgran', nombre: 'Borgran', titulo: 'El Herrero de Brasas', dominios: ['Forja'], color: '#ec7a3c', temas: 'Los oficios, el fuego y el trabajo',
    quien: 'Enorme, callado y trabajador, con la barba en llamas y las manos llenas de quemaduras. Habla poco, y todo lo que siente lo pone en lo que fabrica. Suyas son la lámpara de Nefira y la balanza de Uzmet.',
    simbolo: 'Un martillo con una brasa encendida en la cabeza.',
    rezo: 'Haces algo con tus manos y dejas en la pieza un defecto a propósito, en su honor.',
    pide: 'Termina lo que empiezas, enseña tu oficio y repara antes de desechar.',
    ofende: 'El trabajo hecho sin cuidado, robar la obra de otro y explotar a quien trabaja.',
    favor: 'El metal se calienta en tus manos, pero no te quema.',
    secreto: 'Forjó **las cadenas de Vornai**, y para avivar el fuego quemó el primer bosque del mundo. Siempre le pedía permiso a Ruhan antes de tomar un árbol. Esa noche no lo hizo, por vergüenza: Odelia le había pedido que nadie se enterara. Guarda en su fragua una semilla de aquel bosque y nunca se ha atrevido a entregársela.' },
  { id: 'ruhan', nombre: 'Ruhan', titulo: 'El Gran Ciervo', dominios: ['Naturaleza'], color: '#b08d57', temas: 'Las bestias, la caza y las estaciones',
    quien: 'Majestuoso y silencioso, cambia con las estaciones: en primavera lleva flores en la cornamenta, y en invierno es solo hueso y escarcha. No es bueno ni cruel. Es paciente, y tiene buena memoria.',
    simbolo: 'Una cornamenta, mitad florecida y mitad hueso.',
    rezo: 'Pides permiso antes de tomar algo de la tierra y dejas algo a cambio.',
    pide: 'Toma solo lo que necesites, respeta las estaciones y dale una muerte limpia a tu presa.',
    ofende: 'Cazar por diversión, quemar un bosque y tomar sin pedir.',
    favor: 'Los animales dejan de huir de ti.',
    secreto: 'Sabe que Borgran quemó el primer bosque sin pedirle permiso, pero **no sabe para qué**. Cada otoño los árboles toman el color del fuego: es Ruhan recordando a su amigo.' },
  { id: 'tyrsa', nombre: 'Tyrsa', titulo: 'La Generala sin Ejército', dominios: ['Guerra'], color: '#d8574a', temas: 'El valor, la estrategia y la conquista',
    quien: 'Ganó la primera guerra y perdió a todos los suyos. Recuerda el nombre de cada soldado y los lleva grabados en la armadura. No ama la guerra, pero nadie la conoce mejor. Jamás ha dicho contra quién peleó.',
    simbolo: 'Una espada clavada en tierra con un yelmo vacío encima.',
    rezo: 'Antes de pelear, dices el nombre de alguien a quien quieres proteger. Después, el de quienes cayeron, de ambos bandos.',
    pide: 'Pelea solo por algo que valga la pena, no abandones a los tuyos y honra al enemigo vencido.',
    ofende: 'La crueldad, mandar a otros a morir por ambición y olvidar a los caídos.',
    favor: 'Oyes pasos que marchan detrás de ti, y no hay nadie.', sub: ['Dominio de la guerra', 'subclase-clerigo-dominio-de-la-guerra'],
    secreto: 'La primera guerra fue **contra el universo**, para abrirle paso a la tierra. El mundo no nació en un lugar vacío: se lo quitaron a alguien. Lo que quedó de ese enemigo es Halmut. Ella no habla del tema.' },
  { id: 'lumei', nombre: 'Lumei', titulo: 'La Posadera', dominios: ['Crepúsculo'], color: '#a58be8', temas: 'La noche, los sueños, los caminos y el refugio',
    quien: 'Su posada aparece al final de cualquier camino, justo cuando cae la noche. Nadie puede pelear bajo su techo, ni siquiera un dios. Es cálida, bromista y de mirada aguda: nunca pregunta de dónde vienes, pero siempre lo sabe.',
    simbolo: 'Una puerta entreabierta bajo una luna.',
    rezo: 'Al anochecer, dejas un puesto libre en la mesa o una vela en la ventana.',
    pide: 'Abre tu puerta a quien lo necesite, cuida a los que duermen y guía a los perdidos.',
    ofende: 'Romper la hospitalidad, atacar a alguien dormido y negar refugio en una tormenta.',
    favor: 'Encuentras una luz encendida cuando ya no quedaba camino.' },
];

const PAREJAS = [
  { a: 'edra', b: 'ezhur', vinculo: 'El balance', texto: 'Ella siempre está dando a luz, y él apaga la luz de quienes viven. Cada uno jala para su lado. Si ganara Edra, el mundo se desbordaría de vida; si ganara Ezhur, quedaría en silencio. El mundo existe porque ninguno gana.' },
  { a: 'nefira', b: 'uzmet', vinculo: 'La lucha', texto: 'La lucha por la vida contra la lucha por la muerte. Cada persona que sobrevive gracias a la lámpara es una cuenta que Uzmet no pudo cerrar. Ella pelea por un día más; a él le basta con esperar.' },
  { a: 'ismar', b: 'nyssa', vinculo: 'El rumor', texto: 'Lo que es contra lo que parece: él quiere saber y no puede, ella quiere engañarlo y no lo alcanza. En las tabernas se dice que son amantes a escondidas. Los templos de los dos lo niegan.' },
  { a: 'odelia', b: 'vornai', vinculo: 'La tregua', texto: 'Son hermanas. Mientras Vornai estuvo suelta, nada de lo que Odelia construía quedaba en pie. Hubo una tregua, y desde entonces una está encadenada y la otra no puede mirarla. Los marineros les rezan a las dos: a una por el rumbo y a la otra por clemencia.' },
  { a: 'borgran', b: 'ruhan', vinculo: 'La amistad rota', texto: 'Fueron inseparables. Hoy no se hablan, y ninguno de los dos dice por qué. Entre herreros y cazadores todavía se acostumbra pedir permiso antes de cortar un árbol, en memoria de esa amistad.' },
  { a: 'tyrsa', b: 'lumei', vinculo: 'El descanso', texto: 'Cada noche Tyrsa deja la espada en la puerta de la posada, cena en silencio y duerme. Cada mañana vuelve a irse. Lumei siempre le guarda la misma habitación y pone la mesa para todo su ejército. Entre las dos hay una sola pregunta: ¿cuándo se puede dejar de pelear?' },
];

/* ---------- los patrones ---------- */
const PATRONES = [
  { id: 'halmut', nombre: 'Halmut', titulo: 'El Universo Herido', tipo: 'Gran Antiguo', color: '#7f8cf0',
    quien: 'Nadie sabe qué es ni quién lo hirió. Habla como si el mundo ocupara un lugar que es suyo.',
    da: 'Visiones y voces.', cobra: 'Pedazos de tu cordura, para mirar el mundo a través de ti.',
    sub: ['Patrón del Gran Antiguo', 'subclase-brujo-patron-del-gran-antiguo'],
    secreto: 'Es **lo que Tyrsa venció en la primera guerra**: el universo que estaba aquí antes. Quiere su lugar de vuelta, y eso significa que el mundo deje de estar en él.' },
  { id: 'karzha', nombre: 'Karzha', titulo: 'La Recaudadora', tipo: 'Infernal', color: '#e0564b',
    quien: 'Trabajaba para Uzmet hasta que montó su propio negocio: poder a crédito.',
    da: 'Fuego y autoridad.', cobra: 'Favores, siempre en el peor momento.',
    sub: ['Patrón infernal', 'subclase-de-brujo-patron-infernal'] },
  { id: 'talask', nombre: 'Talask', titulo: 'La Chispa', tipo: 'Celestial', color: '#ffdf8a',
    quien: 'Cayó de la lámpara de Nefira. Quiere volver, pero no sabe cómo.',
    da: 'Luz y curación.', cobra: 'Que la lleves adonde haya más oscuridad.',
    sub: ['Patrón celestial', 'subclase-brujo-patron-celestial'] },
  { id: 'friest', nombre: 'Friest', titulo: 'La Reina del Primer Bosque', tipo: 'Archihada', color: '#63c99a',
    quien: 'Reina en un bosque que ya no existe en ningún mapa. Solo se llega a él soñando.',
    da: 'Encanto e ilusiones.', cobra: 'Recuerdos, que planta como árboles.',
    sub: ['Patrón archifeérico', 'subclase-brujo-patron-archifeerico'],
    secreto: 'Es **lo que sobrevivió al incendio de Borgran**, escondido en un sueño. Ella sí sabe quién encendió el fuego.' },
];

const MITO = [
  'Antes del mundo ya estaban los dioses. Hubo una primera guerra, y Tyrsa la ganó, pero de su ejército no volvió nadie. Nunca ha dicho contra quién peleó.',
  'En el silencio que siguió, Edra parió al mundo.',
  'Vornai lo sacudió de alegría o de furia, según quién lo cuente, y nada quedaba en pie.',
  'Entonces las hermanas acordaron una tregua, y Vornai fue encadenada en el fondo del mar. Nadie sabe quién forjó las cadenas.',
  'Odelia trazó las reglas, y el mundo por fin se sostuvo.',
];
const MITO_SECRETO = [
  'Tyrsa peleó **contra el universo** para abrirle un espacio a la tierra. Lo que quedó de él es Halmut.',
  'Edra parió al mundo en ese espacio robado.',
  'Vornai lo sacudió, y nada quedaba en pie.',
  'Odelia le propuso una tregua **por un tiempo**, y Vornai aceptó las cadenas. Borgran las forjó en secreto y quemó el primer bosque para hacerlo. De las cenizas quedó Friest.',
  'Odelia trazó las reglas y **nunca soltó a su hermana**.',
];

const todos = [...DIOSES, ...PATRONES];

/* ---------- la fe de un personaje (ficha.fe = id del dios o del patrón) ---------- */
export const fePorId = (id) => todos.find((x) => x.id === id) || null;
export const DIOSES_FE = DIOSES; export const PATRONES_FE = PATRONES;
// Con qué dios o patrón va una subclase («Dominio de la luz» → Nefira)
export const feDeSubclase = (sub) => todos.find((x) => x.sub && x.sub[0].toLowerCase() === String(sub || '').trim().toLowerCase()) || null;
// Contenido para el panel que sube desde abajo (sin secretos: se abre desde la ficha)
export function panelFe(id) {
  const x = fePorId(id); if (!x) return null;
  const html = carta(x, false).replace(/<h2 class="rg-titulo">.*?<\/h2>/, '')
    .replace(/data-accion="regla-ir" data-id="panteon-(\w+)"/g, 'data-accion="regla" data-t="dios" data-n="$1"')
    .replace(/data-accion="regla-ir"/g, 'data-accion="rp-ir"');
  return { titulo: x.nombre, etq: x.tipo ? 'Patrón' : 'Deidad', concepto: '', cuerpo: html, id: `panteon-${x.id}` };
}

/* ---------- entradas ---------- */
const porId = new Map(todos.map((x) => [`panteon-${x.id}`, x]));
const parejaDe = (x) => PAREJAS.find((p) => p.a === x.id || p.b === x.id);
const dios = (id) => todos.find((x) => x.id === id);
export const esPanteon = (sec) => sec === 'panteon' || porId.has(sec);

// Para el buscador. El secreto va aparte y solo se usa en el panel del DM.
export function entradasPanteon(dm) {
  const e = todos.map((x) => {
    const p = parejaDe(x);
    return { id: `panteon-${x.id}`, titulo: `${x.nombre}, ${x.titulo.replace(/^(La|El) /, (t) => t.toLowerCase())}`, donde: x.tipo ? 'Panteón › Patrones' : 'Panteón › Dioses',
      txt: [x.dominios ? `Dominio: ${x.dominios.join(' y ')}.` : `Patrón ${x.tipo}.`, x.temas && `${x.temas}.`, x.quien, x.simbolo, x.rezo, x.pide, x.ofende, x.favor, x.da, x.cobra, p && p.texto, dm && x.secreto && x.secreto.replace(/\*\*/g, '')].filter(Boolean).join(' ') };
  });
  return [{ id: 'panteon', titulo: 'Panteón: dioses, deidades y patrones', donde: 'Capítulo', txt: ['La creación.', ...MITO, ...(dm ? MITO_SECRETO.map((t) => t.replace(/\*\*/g, '')) : [])].join(' ') }, ...e];
}

/* ---------- vista ---------- */
const ir = (id, clase, dentro) => `<button type="button" class="${clase}" data-accion="regla-ir" data-id="${esc(id)}">${dentro}</button>`;
const negrita = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
const sello = (x) => (x.tipo ? x.tipo : x.dominios.join(' y '));
const ficha = (x) => `<button type="button" class="pn-carta" style="--c:${x.color}" data-accion="regla-ir" data-id="panteon-${x.id}">${retrato(x, '-m')}<span class="pn-nombre">${simbolo(x.id)}${esc(x.nombre)}</span><span class="pn-titulo">${esc(x.titulo)}</span><span class="pn-dom">${esc(sello(x))}</span></button>`;
const secreto = (html) => `<aside class="rg-caja pn-secreto"><p class="rg-caja-t">Solo para el DM</p>${html}</aside>`;
const fila = (et, t) => `<div><dt>${et}</dt><dd>${esc(t)}</dd></div>`;

function indice(dm) {
  const dominios = DIOSES.flatMap((x) => x.dominios.map((d) => [d, x])).sort((a, b) => a[0].localeCompare(b[0], 'es'));
  return `<h2 class="rg-titulo">Panteón</h2>
    <div class="rg-texto"><p>Doce dioses más antiguos que el mundo. Cada uno se entiende por el otro: van en parejas, unidas por un vínculo. Cualquiera puede rezarles, sea clérigo o no.</p></div>
    <p class="pn-etq" id="pn-dominios">¿Qué dominio buscas?</p>
    <div class="pn-chips" role="group" aria-labelledby="pn-dominios">${dominios.map(([d, x]) => `<button type="button" class="pn-chip" style="--c:${x.color}" data-accion="regla-ir" data-id="panteon-${x.id}" aria-label="${esc(`${d}: ${x.nombre}`)}">${esc(d)}</button>`).join('')}</div>
    <div class="pn-parejas">${PAREJAS.map((p) => `<section class="pn-pareja" aria-label="${esc(`${dios(p.a).nombre} y ${dios(p.b).nombre}: ${p.vinculo}`)}" style="--a:${dios(p.a).color};--b:${dios(p.b).color}">${ficha(dios(p.a))}<span class="pn-vinculo">${esc(p.vinculo)}</span>${ficha(dios(p.b))}</section>`).join('')}</div>
    <div class="rg-texto"><h3 class="rg-h">Patrones de los brujos</h3><p>No son dioses y nadie les reza: con ellos se negocia. Cada uno da algo, y cada uno cobra.</p></div>
    <div class="pn-patrones">${PATRONES.map(ficha).join('')}</div>
    <div class="rg-texto"><h3 class="rg-h">Cómo empezó todo</h3><ol class="pn-mito">${MITO.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
    ${dm ? secreto(`<p>Lo que pasó de verdad:</p><ol class="pn-mito">${MITO_SECRETO.map((t) => `<li>${negrita(t)}</li>`).join('')}</ol>`) : ''}</div>`;
}

function carta(x, dm) {
  const p = parejaDe(x); const otro = p && dios(p.a === x.id ? p.b : p.a);
  return `<article class="pn-detalle" style="--c:${x.color}">
    ${retrato(x)}<div class="pn-cuerpo"><header class="pn-cab">${simbolo(x.id)}<div><h2 class="rg-titulo">${esc(x.nombre)}</h2><p class="pn-sub">${esc(x.titulo)}</p><p class="pn-dom">${x.tipo ? `Patrón ${x.tipo === 'Gran Antiguo' ? 'del Gran Antiguo' : x.tipo === 'Archihada' ? 'archihada' : esc(x.tipo.toLowerCase())}` : `${x.dominios.length > 1 ? 'Dominios' : 'Dominio'}: ${esc(sello(x))}`}</p></div></header>
    <div class="rg-texto"><p>${esc(x.quien)}</p>
    <dl class="pn-datos">${x.tipo ? fila('Qué da', x.da) + fila('Qué cobra', x.cobra) : fila('Temas', `${x.temas}.`) + fila('Símbolo', x.simbolo) + fila('Cómo se le reza', x.rezo) + fila('Qué pide', x.pide) + fila('Qué le ofende', x.ofende) + fila('Señal de su favor', x.favor)}</dl>
    ${x.sub ? `<p class="pn-subclase">Subclase de ${x.tipo ? 'brujo' : 'clérigo'}: ${ir(x.sub[1], 'rl', esc(x.sub[0]))}</p>` : ''}
    ${p ? `<h3 class="rg-h">${esc(p.vinculo)}</h3><p>${esc(p.texto)}</p><div class="pn-otro">${ficha(otro)}</div>` : ''}
    ${dm && x.secreto ? secreto(`<p>${negrita(x.secreto)}</p>`) : ''}</div></div></article>`;
}

export function vistaPanteon(sec, { dm, qPrevia }) {
  const x = porId.get(sec);
  const volver = qPrevia ? `<button type="button" data-accion="regla-volver-busqueda">« ${esc(qPrevia)} »</button>` : '';
  const lista = x && (x.tipo ? PATRONES : DIOSES); const k = x ? lista.indexOf(x) : -1;
  const paso = (y, sig) => (y ? ir(`panteon-${y.id}`, 'btn btn-peq', sig ? `${esc(y.nombre)} ▶` : `◀ ${esc(y.nombre)}`) : '<span></span>');
  return `<nav class="rg-migas" aria-label="Ubicación">${ir('', '', 'Índice')}${volver}${x ? ir('panteon', '', 'Panteón') : ''}</nav>
    ${x ? `${carta(x, dm)}<nav class="rg-pasos">${paso(lista[k - 1])}${paso(lista[k + 1], true)}</nav>` : indice(dm)}`;
}
