// Alfabetos de glifos para escribir en español (acertijos de traducción).
// Son 27 letras por alfabeto, sin tildes y con Ñ. Los trazos son propios: no usan los oficiales de D&D.
// Cada glifo vive en una caja de 60 x 100. Todos los trazos son originales.
export const ABC='ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';

// INFERNAL: garras. [x1,y1,x2,y2,curva,grosor]; 'd' = brasa (rombo) que solo llevan las vocales.
const g1=[44,5,44,95,-36,10], g2=[16,5,16,95,36,10], daga=[30,3,30,97,0,10], cuL=[30,96,7,6,-12,9], cuR=[30,96,53,6,12,9], tajo=[51,6,9,94,6,10];
const INFERNAL={
 A:[cuL,cuR,'d30,26'], E:[[30,34,30,97,0,11],[12,44,48,44,-10,7],'d30,14'], I:[g1,'d42,50'],
 O:[[22,8,22,92,-22,8],[38,8,38,92,22,8],'d30,50'], U:[[30,4,7,94,-12,9],[30,4,53,94,12,9],'d30,72'],
 B:[daga,[6,26,54,26,14,8]], C:[tajo,[13,22,48,72,-4,7]], D:[g2,[28,34,2,20,0,7],[28,62,2,78,0,7]],
 F:[cuL,cuR,[10,56,50,56,10,7]], G:[daga,[30,24,5,44,-5,7],[30,50,55,70,-5,7]],
 H:[g1,[26,36,56,22,0,7],[26,60,56,76,0,7]], J:[tajo,[30,14,4,52,5,7],[56,48,30,88,5,7]],
 K:[g2,[4,50,56,50,-8,7]], L:[[30,4,7,94,-12,9],[30,4,53,94,12,9],[30,40,30,98,0,9]], M:[g1,[56,22,56,78,-16,8]],
 N:[g1], 'Ñ':[g1,[22,50,58,50,8,7]], P:[daga,[6,72,54,72,-14,8]],
 Q:[g2,[4,22,4,78,16,8]], R:[tajo,[6,14,42,14,-8,7]], S:[g2],
 T:[daga,[30,22,6,8,0,7],[30,46,6,32,0,7],[30,46,54,32,0,7]], V:[tajo], W:[cuL,cuR,[30,58,19,14,-5,6],[30,58,41,14,5,6]],
 X:[tajo,[6,14,42,14,-8,7],[18,86,54,86,8,7]], Y:[daga,[6,26,54,26,14,8],[6,72,54,72,-14,8]],
 Z:[g1,[4,22,44,22,8,7],[4,78,44,78,-8,7]]
};

// ENANO: cincel. Columnas a b c, filas 1 a 5; solo rectas. Las vocales tienen dos pilares.
const ENANO={
 A:'a1a5 c1c5 a1b2 b2c1', E:'a1a5 c1c5 a2c2 a4c4', I:'a1a5 c1c5', O:'a1a5 c1c5 a5b4 b4c5 a1b2 b2c1', U:'a1a5 c1c5 a4c2',
 B:'b1b5 b3a4 b3c4', C:'b1b5 b5c4 b4c3', D:'b1b5 b2c3 a3b4', F:'b1b5 b1a2 a2b3', G:'b1b5 b1c2 c2b3 b3c4', H:'b1b5 b1c2',
 J:'b1b5 a4c2', K:'b1b5 b1a2 b1c2', L:'b1b5 b2c1 b2a1', M:'b1b5 b5a4 b5c4 b1a2 b1c2', N:'b1b5 a2c4', 'Ñ':'b1b5 a2c4 a3c5',
 P:'b1b5 b1a2 b2a3', Q:'b1b5 b3c4 c4b5 b3a4 a4b5', R:'a1c5 c1a5 a1c1', S:'b1b5 b1c2 b2c3', T:'b1b5 b1c2 c2b3 b1a2 a2b3',
 V:'b1b5 b5a4 b4a3', W:'b1b5 a2b3 b3c2 a4b5 b5c4', X:'a1a3 a3c3 c3c5', Y:'b1b5 b5a4 b5c4', Z:'c1c3 c3a3 a3a5'
};

// ÉLFICO: pluma. Un solo trazo que sube o baja; las vocales son cortas y llevan un punto.
const o='M30 36C10 36 10 68 30 68C50 68 50 36 30 36',c='M8 46C16 28 28 34 30 50C32 68 44 72 53 56',u='M12 36C9 76 49 76 48 36',n='M12 68C9 28 51 28 48 68',e='M49 58C38 76 12 70 13 51C14 32 44 32 43 50C42 61 28 60 28 50';
const oA='M30 36C28 18 38 8 55 10',oB='M30 68C32 84 22 95 5 91',cA='M8 46C2 26 14 8 34 9',cB='M53 56C58 76 46 94 25 92',uA='M48 36C48 18 36 8 18 10',uB='M30 66C30 84 40 94 56 88',nA='M30 38C30 20 20 9 4 14',nB='M48 68C48 86 34 95 16 91',eA='M13 51C8 28 18 10 38 8',eB='M49 58C56 78 42 95 18 91';
const ELFICO={
 A:['M30 42C24 52 26 66 40 66','.30,26'], E:[o,'.30,52'], I:[n,'.30,64'], O:[u,'.30,40'], U:[c,'.42,38'],
 B:[c,cA], C:[n,nB], D:[u,uB], F:[e,eB], G:[c,cB], H:[o,oA,oB], J:[e,eA,eB], K:[u,'M30 8L30 66'], L:[n,nA], M:[c,cA,cB],
 N:[c], 'Ñ':[e,eA], P:[u,uA], Q:[n,nA,nB], R:[c,'M34 8C20 30 42 70 26 94'], S:[e], T:[n,'M30 38L30 94'],
 V:[o,'M3 54C18 40 42 64 57 50'], W:[u,uA,uB], X:[o,oB], Y:[c,cB,'M8 46L8 80'], Z:[o,oA]
};

// DRACÓNICO: colmillos. Cuñas [x1,y1,x2,y2] de la cabeza ancha a la punta; 'o' = ojo rasgado, solo en vocales.
const DRACONICO={
 A:['o30,20',[30,38,30,97]], E:['o30,50',[30,2,30,36],[30,98,30,64]], I:['o30,80',[30,3,30,64]],
 O:['o30,50',[3,16,57,16],[57,84,3,84]], U:['o30,20',[8,36,28,97],[52,36,32,97]],
 B:[[8,8,54,48],[54,54,8,94]], C:[[3,18,57,18],[30,34,30,97]], D:[[8,6,54,94],[52,6,6,94]],
 F:[[54,6,8,32],[6,36,52,62],[54,68,8,94]], G:[[8,5,27,95],[52,5,33,95]], H:[[30,3,30,66],[3,82,57,82]],
 J:[[8,6,54,94]], K:[[3,18,57,18],[3,50,57,50],[3,82,57,82]], L:[[26,5,6,95],[34,5,54,95]],
 M:[[3,14,44,14],[50,26,50,96]], N:[[30,4,30,96]], 'Ñ':[[15,4,15,96],[45,4,45,96]],
 P:[[46,4,46,96],[2,30,36,30],[2,68,36,68]], Q:[[15,4,15,96],[45,96,45,4]],
 R:[[10,4,10,58],[30,22,30,78],[50,42,50,96]], S:[[52,8,6,48],[6,54,52,94]],
 T:[[14,4,14,96],[58,30,24,30],[58,68,24,68]], V:[[50,4,50,58],[30,22,30,78],[10,42,10,96]],
 W:[[57,32,3,32],[3,68,57,68]], X:[[30,4,30,96],[4,14,22,46],[56,14,38,46]],
 Y:[[3,50,57,50],[30,2,30,38],[30,98,30,62]], Z:[[30,96,30,4],[4,86,22,54],[56,86,38,54]]
};

// CELESTIAL: constelaciones. trazo | estrella mayor | estrellas menores | halo x,y,r (solo vocales)
const CELESTIAL={
 A:'M30 44L30 90|30,26|30,90|30,26,18', E:'M30 10L30 56|30,74|30,10|30,74,18', I:'|30,50||30,50,22',
 O:'M30 8L30 32M30 68L30 92|30,50|30,8 30,92|30,50,18', U:'M20 45L8 90M40 45L52 90|30,30|8,90 52,90|30,30,18',
 B:'M10 14L50 86M50 14L10 86|30,50|10,14 50,86 50,14 10,86', C:'M8 20L52 20L30 86Z|30,86|8,20 52,20',
 D:'M30 12L52 50L30 88L8 50Z|30,12|52,50 30,88 8,50', F:'M30 10L30 88M8 54Q30 14 52 54|30,88|30,10 8,54 52,54',
 G:'M30 12L30 90M8 46Q30 86 52 46|30,12|30,90 8,46 52,46', H:'M12 12Q56 50 12 88M34 50L54 50|54,50|12,12 12,88',
 J:'M48 12Q4 50 48 88M26 50L6 50|6,50|48,12 48,88', K:'M30 90L30 48M30 48L8 14M30 48L52 14|30,48|30,90 8,14 52,14',
 L:'M16 12Q72 50 16 88|16,12|16,88', M:'M44 12Q-12 50 44 88|44,88|44,12', N:'M50 12L10 36L50 64L10 88|10,88|50,12 10,36 50,64',
 'Ñ':'M30 10L30 90M8 26L52 74|52,74|30,10 30,90 8,26', P:'M10 14L30 86L50 14|30,86|10,14 50,14',
 Q:'M30 14L52 82L8 82Z|30,14|52,82 8,82', R:'M10 12L50 36L10 64L50 88|10,12|50,36 10,64 50,88',
 S:'M10 86L30 14L50 86|30,14|10,86 50,86', T:'M10 12L10 56Q30 100 50 56L50 12|30,78|10,12 50,12',
 V:'M10 88L10 44Q30 0 50 44L50 88|30,22|10,88 50,88', W:'M8 20L52 20M8 80L52 80M30 20L30 80|30,50|8,20 52,20 8,80 52,80',
 X:'M8 88L26 64L20 32L50 12|50,12|8,88 26,64 20,32', Y:'M52 88L34 64L40 32L10 12|10,12|52,88 34,64 40,32',
 Z:'M30 10L30 52L8 88M30 52L52 88|30,52|30,10 8,88 52,88'
};

// PRIMAL: placas de caparazón. Consonantes = cordel | nudos; vocales = huellas de animal (trazos ya dibujados).
const PLACA='M30 0L62 25V75L30 100L-2 75V25Z';
const el=(x,y,a,b,r=0)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" transform="rotate(${r} ${x} ${y})"/>`;
const HUELLA={
 A:'<path d="M30 50C41 50 50 62 48 71C46 79 37 75 30 75C23 75 14 79 12 71C10 62 19 50 30 50Z"/>'+el(11,45,5,8,-22)+el(23,32,5.5,9,-6)+el(37,32,5.5,9,6)+el(49,45,5,8,22), // felino
 E:'<path d="M30 80L30 22M30 64L10 34M30 64L50 34" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/>', // ave
 I:'<path d="M27 22C10 30 8 60 14 78C20 80 26 76 27 70ZM33 22C50 30 52 60 46 78C40 80 34 76 33 70Z"/>', // pezuña
 O:el(30,58,18,20)+[[9,36,-40],[19,27,-20],[30,23,0],[41,27,20],[51,36,40]].map(([x,y,r])=>el(x,y,3.4,8,r)).join(''), // tortuga
 U:el(19,34,6.5,17,-6)+el(41,34,6.5,17,6)+el(30,64,5.5,7)+el(30,82,5,6.5) // liebre
};
const PRIMAL={
 B:'M30 6L30 94|30,50', C:'M2 30C10 72 50 72 58 30|30,61', D:'M30 94L30 54M30 54C24 38 12 32 2 28M30 54C36 38 48 32 58 28|30,54',
 F:'M30 6C30 44 40 62 58 72|33,38', G:'M34 3L34 97M2 28C24 38 24 62 2 72|', H:'M2 26C26 38 26 62 2 74M58 26C34 38 34 62 58 74|',
 J:'M30 6C62 26 44 44 30 50C16 56 -2 74 30 94|44,29 16,71', K:'M2 28L58 72M58 28L2 72|', L:'M2 70C10 28 50 28 58 70|30,39',
 M:'M30 6L30 46M30 46C24 62 12 68 2 72M30 46C36 62 48 68 58 72|30,46', N:'M2 28C36 28 24 72 58 72|', 'Ñ':'M58 28C24 28 36 72 2 72|30,50',
 P:'M58 26C10 34 10 66 58 74|22,50', Q:'M2 28C20 38 30 56 30 94|27,62', R:'M2 26C50 34 50 66 2 74|38,50',
 S:'M30 6C54 12 56 66 30 68C6 68 8 32 28 34C40 36 38 52 28 50|', T:'M30 6C30 30 54 42 50 56C46 68 14 68 10 56C6 42 30 30 30 94|',
 V:'M30 6C30 44 20 62 2 72|27,38', W:'M2 26C14 50 46 50 58 26M2 74C14 50 46 50 58 74|', X:'M2 50L58 50|17,50 43,50',
 Y:'M58 28C40 38 30 56 30 94|33,62', Z:'M30 50C2 40 10 16 30 16C50 16 58 40 30 50C2 60 10 84 30 84C50 84 58 60 30 50|'
};

const f1=v=>+v.toFixed(1);
function garra([x1,y1,x2,y2,b,w]){ // media luna afilada en las dos puntas
  const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy),nx=-dy/L,ny=dx/L,mx=(x1+x2)/2,my=(y1+y2)/2;
  // b>0 curva hacia la derecha cuando el trazo baja
  const q=k=>f1(mx-nx*k)+' '+f1(my-ny*k);
  return `M${x1} ${y1}Q${q(b+w)} ${x2} ${y2}Q${q(b-w)} ${x1} ${y1}Z`;
}
// Devuelve el interior SVG de un glifo; el color sale de currentColor.
export function dibujo(alf,l){
  if(alf==='infernal')return INFERNAL[l].map(p=>{
    if(typeof p==='string'){const[x,y]=p.slice(1).split(',').map(Number);return`<path d="M${x} ${y-11}L${x+8} ${y}L${x} ${y+11}L${x-8} ${y}Z"/>`}
    return`<path d="${garra(p)}"/>`}).join('');
  if(alf==='enano'){const X={a:10,b:30,c:50},d=ENANO[l].split(' ').map(s=>`M${X[s[0]]} ${s[1]*21-13}L${X[s[2]]} ${s[3]*21-13}`).join('');
    return`<path d="${d}" fill="none" stroke="currentColor" stroke-width="7.5" stroke-linecap="square" stroke-linejoin="miter"/>`}
  if(alf==='primal'){const p=PRIMAL[l],b=`<path d="${PLACA}" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="round"/>`;
    if(!p)return b+HUELLA[l];const[t,k]=p.split('|');
    return b+`<path d="${t}" fill="none" stroke="currentColor" stroke-width="6.5" stroke-linejoin="round"/>`+(k?k.split(' ').map(q=>el(...q.split(',').map(Number),8.5,8.5)).join(''):'')}
  if(alf==='draconico')return DRACONICO[l].map(p=>{
    if(typeof p==='string'){const[x,y]=p.slice(1).split(',').map(Number);
      return`<path fill-rule="evenodd" d="M${x-24} ${y}Q${x} ${y-27} ${x+24} ${y}Q${x} ${y+27} ${x-24} ${y}ZM${x} ${y-10}Q${x+8} ${y} ${x} ${y+10}Q${x-8} ${y} ${x} ${y-10}Z"/>`}
    const[x1,y1,x2,y2]=p,dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy),a=dx/L,b=dy/L,w=8.5,P=(k,m)=>f1(x1+a*k-b*m)+' '+f1(y1+b*k+a*m);
    return`<path d="M${P(0,w)}Q${P(7,0)} ${P(0,-w)}Q${P(L*.3,-w*.45)} ${x2} ${y2}Q${P(L*.3,w*.45)} ${P(0,w)}Z"/>`}).join('');
  if(alf==='celestial'){const[t,s,m,o]=CELESTIAL[l].split('|'),[x,y]=s.split(',').map(Number),h=(o||'').split(','),r=11;
    return(t?`<path d="${t}" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>`:'')
     +(o?`<circle cx="${h[0]}" cy="${h[1]}" r="${h[2]}" fill="none" stroke="currentColor" stroke-width="4"/>`:'')
     +(m?m.split(' ').map(q=>`<circle cx="${q.split(',')[0]}" cy="${q.split(',')[1]}" r="5"/>`).join(''):'')
     +`<path d="M${x} ${y-r}Q${x+2.5} ${y-2.5} ${x+r} ${y}Q${x+2.5} ${y+2.5} ${x} ${y+r}Q${x-2.5} ${y+2.5} ${x-r} ${y}Q${x-2.5} ${y-2.5} ${x} ${y-r}Z"/>`}
  const t=ELFICO[l].filter(p=>p[0]!=='.').join(''),pts=ELFICO[l].filter(p=>p[0]==='.').map(p=>{const[x,y]=p.slice(1).split(',').map(Number);return`<path d="M${x} ${y-7}L${x+6} ${y}L${x} ${y+7}L${x-6} ${y}Z"/>`}).join('');
  // pluma de punta ancha: el mismo trazo repetido a lo largo del filo
  return[-2,-1,0,1,2].map(k=>`<path d="${t}" transform="translate(${k*1.1} ${-k*.9})" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>`).join('')+pts;
}

export const ALFABETOS={
 enano:{nombre:'Enano',pista:'las vocales tienen dos pilares',tono:'Voz grave, desde el pecho. Golpea la primera sílaba de cada palabra y corta en seco al final, a ritmo de martillo.'},
 elfico:{nombre:'Élfico',pista:'las vocales llevan un punto',tono:'Voz suave y ligada, casi sin pausas entre palabras. Alarga la penúltima sílaba y deja que el final de la frase suba.'},
 draconico:{nombre:'Dracónico',pista:'las vocales tienen un ojo',tono:'Lento y profundo. Arrastra las eses y las sh, carga la fuerza en la última sílaba y baja la voz al terminar, como una amenaza.'},
 infernal:{nombre:'Infernal',pista:'las vocales llevan una brasa',tono:'Bajo y ronco, casi un susurro. Raspa las j, acentúa la última sílaba y haz una pausa antes de la palabra final.'},
 celestial:{nombre:'Celestial',pista:'las vocales llevan un halo',tono:'Casi cantado. Alarga todas las vocales por igual, sin golpes de voz, y deja que cada frase suba y luego baje como un coro.'},
 primal:{nombre:'Primal',pista:'las vocales son huellas de animales',tono:'Desde la garganta, en impulsos cortos. Empieza fuerte cada palabra, suelta el aire y cierra la frase con un gruñido.'}
};
// Reparto de la mesa (no sigue el canon a propósito). La ficha guarda la raza como texto libre: gana la primera que se mencione.
const RAZAS=[
 ['enano',/enan[oa]|gnom[oa]|goliat/],['elfico',/elf[oa]|firbolg|goblin/],['draconico',/draconid[oa]|kobold/],
 ['infernal',/tiefling|orc[oa]/],['celestial',/aasimar|genasi/],['primal',/tabaxi|tortle|minotaur[oa]|harengon/],['comun',/human[oa]|median[oa]/]
];
// Devuelve un alfabeto, 'comun' (letras normales: elige uno) o '' si la raza no está en el reparto
export function alfabetoDeRaza(raza){
  const t=String(raza||'').split('·')[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  return RAZAS.map(([a,re])=>[t.search(re),a]).filter(([i])=>i>=0).sort((x,y)=>x[0]-y[0]).map((x)=>x[1])[0]||'';
}
// Fonética: cómo suena cada letra en boca de cada pueblo, en el Alfabeto Fonético Internacional (AFI).
// Vocal por vocal y consonante por consonante (la Y es un diptongo), sin repetir sonido dentro de un alfabeto.
const FONO_TXT={
 enano:'A:e B:n C:k D:b E:o F:v G:r H:h I:u J:x K:kː L:ɾ M:d N:m Ñ:ⁿd O:i P:t Q:q R:ɡ S:z T:p U:a V:f W:ɡʷ X:t͡ʃ Y:oi̯ Z:t͡s',
 elfico:'A:o B:m C:ʃ D:s E:i F:f G:j H:h I:a J:ʎ K:t͡ʃ L:n M:v N:ɾ Ñ:ɲ O:u P:w Q:θ R:l S:z T:d U:e V:b W:ʍ X:ð Y:ei̯ Z:ʒ',
 draconico:'A:u B:v C:x D:ɾ E:o F:f G:ɣ H:h I:e J:ɬ K:q L:s M:z N:θ Ñ:ʒ O:a P:k Q:d R:ʃ S:r T:ɡ U:i V:β W:ʍ X:t͡ʃ Y:i̯e Z:t͡s',
 infernal:'A:e B:v C:k D:ɡ E:a F:ʒ G:ɣ H:h I:u J:r K:q L:z M:ɾ N:m Ñ:ŋ O:i P:b Q:t͡ʃ R:χ S:θ T:d U:o V:f W:ɡʷ X:ʃ Y:ui̯ Z:d͡z',
 celestial:'A:ɔ B:v C:s D:n E:a F:ɬ G:ŋ H:h I:e J:ʃ K:t͡s L:m M:l N:ɾ Ñ:ʎ O:o P:d Q:z R:j S:θ T:b U:i V:w W:ʍ X:ð Y:iu̯ Z:ʒ',
 primal:'A:au̯ B:d C:k D:t E:a F:f G:ŋ H:ʔ I:u J:χ K:ǃ L:r M:n N:m Ñ:ɲ O:e P:b Q:q R:h S:ʃ T:ɡ U:o V:w W:ɡʷ X:t͡s Y:ai̯ Z:z'
};
const FONO=Object.fromEntries(Object.entries(FONO_TXT).map(([a,t])=>[a,Object.fromEntries(t.split(' ').map((x)=>x.split(':')))]));
// Los símbolos que no se leen como la letra española
const GUIA_FONO={'ɡ':'g de «gato»','ɣ':'g suave de «lago»','r':'rr de «perro»','ɾ':'r de «pero»','x':'j fuerte, como en España','χ':'j más raspada, en la garganta','h':'j suave, como en Colombia','v':'v del inglés «very»','β':'b suave de «lobo»','z':'s con zumbido, como una abeja','θ':'z de España','ð':'d suave de «nada»','ʃ':'sh de «show»','ʒ':'sh con vibración, como la ll argentina','t͡ʃ':'ch de «chico»','t͡s':'ts de «pizza»','d͡z':'ds con zumbido','ɲ':'ñ de «niño»','ŋ':'n de «tengo»','ʎ':'ll tradicional, casi «li»','j':'i de «hielo»','w':'u de «hueso»','ʍ':'u de «hueso», soplada','ɬ':'l soplada, sin voz','q':'k muy atrás, en la garganta','kː':'k sostenida','ⁿd':'nd en un solo golpe','ɡʷ':'gu de «guapo»','ʔ':'corte de aire, como en «oh-oh»','ǃ':'chasquido de la lengua','ɔ':'o muy abierta','oi̯':'oi de «oigo»','ei̯':'ei de «reina»','ui̯':'ui de «muy»','ai̯':'ai de «baile»','au̯':'au de «causa»','iu̯':'iu de «ciudad»','i̯e':'ie de «pie»'};
export const fonoDe=(alf,l)=>FONO[alf][l]||'';
export const guiaFono=(alf)=>Object.entries(GUIA_FONO).filter(([k])=>Object.values(FONO[alf]).includes(k)).map(([k,t])=>[k,t]);
const memo={};
export const glifo=(alf,l)=>`<svg viewBox="-6 -2 72 104" aria-hidden="true">${dibujo(alf,l)}</svg>`;
export const llaveHtml=(alf)=>memo[alf]||(memo[alf]=`<ul class="gl-losa gl-${alf}" aria-label="Llave del alfabeto ${ALFABETOS[alf].nombre}">${[...ABC].map((l)=>`<li>${glifo(alf,l)}<b>${l} <small>(${FONO[alf][l]})</small></b></li>`).join('')}</ul>`);

/* ---------- inscripciones: un texto en español dibujado en glifos sobre su material ---------- */
// Fondo de la inscripción: su material, la tinta que mejor se lee encima, el efecto habitual y el filo de luz del tallado
export const FONDOS={
 obsidiana:{nombre:'Obsidiana',base:'#0d0a0d',tinta:'#ffc46b',ef:'brillo',luz:'#5a4a52'},
 piedra:{nombre:'Piedra',base:'#8d8f90',tinta:'#26292c',ef:'tallado',luz:'#d2d4d2'},
 vitela:{nombre:'Vitela',base:'#f6f0d9',tinta:'#163f4a',ef:'plano',luz:'#ffffff'},
 oro:{nombre:'Escamas de oro',base:'#c1903c',tinta:'#321a06',ef:'tallado',luz:'#f0d189'},
 cielo:{nombre:'Cielo nocturno',base:'#1c3f8c',tinta:'#fff3cf',ef:'plano',luz:'#7fb4f5'},
 caparazon:{nombre:'Caparazón',base:'#1d2314',tinta:'#f8e8c0',ef:'plano',luz:'#8b9a66'},
 pergamino:{nombre:'Pergamino viejo',base:'#d8bd86',tinta:'#3b2112',ef:'plano',luz:'#f3e2b8'},
 madera:{nombre:'Madera',base:'#7a4e2b',tinta:'#1e1008',ef:'tallado',luz:'#b98a55'},
 hielo:{nombre:'Hielo',base:'#bfe2ee',tinta:'#12405c',ef:'tallado',luz:'#ffffff'}
};
export const FONDO_PROPIO={infernal:'obsidiana',enano:'piedra',elfico:'vitela',draconico:'oro',celestial:'cielo',primal:'caparazon'};
export const EFECTOS={plano:'Tinta plana',tallado:'Tallado',brillo:'Con brillo'};
const rgb=(c)=>[1,3,5].map((i)=>parseInt(c.slice(i,i+2),16));
const lum=(c)=>{const[r,g,b]=rgb(c).map((v)=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4});return .2126*r+.7152*g+.0722*b};
const aclarar=(c,k)=>'#'+rgb(c).map((v)=>Math.round(v+(255-v)*k).toString(16).padStart(2,'0')).join('');
export const colorValido=(c)=>/^#[0-9a-f]{6}$/i.test(String(c||''));
// Lo elegido por el DM; lo vacío (o lo que no se reconoce) es lo propio del alfabeto y del fondo
export function estiloDe({a,fondo,color,ef}){
  const f=Object.hasOwn(FONDOS,fondo||'')?fondo:FONDO_PROPIO[a],F=FONDOS[f],c=colorValido(color)?color:'';
  return{f,propio:!c,color:c||F.tinta,ef:Object.hasOwn(EFECTOS,ef||'')?ef:F.ef};
}
export function contraste(x){const e=estiloDe(x),[m,n]=[lum(e.color),lum(FONDOS[e.f].base)].sort((q,w)=>w-q);return(m+.05)/(n+.05)}
export function limpiar(t){return[...t.normalize('NFC').toUpperCase()].map(c=>c==='Ñ'?c:c.normalize('NFD')[0]).map(c=>ABC.includes(c)?c:/[.,;:]/.test(c)?'·':/\s/.test(c)?' ':'').join('').replace(/ +/g,' ').trim()}
function renglones(t,n){const out=[];let l='';for(let p of t.split(' ')){while(p.length>n){if(l){out.push(l);l=''}out.push(p.slice(0,n));p=p.slice(n)}if((l+' '+p).trim().length>n){out.push(l);l=p}else l=(l+' '+p).trim()}if(l)out.push(l);return out}
let semilla=1;const az=()=>(semilla=(semilla*16807)%2147483647)/2147483647;
const placa=(x,y,k,c,i)=>`<path d="${PLACA}" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${k.toFixed(3)})" fill="${['#4a5731','#53603a','#414d2b'][((c*2+i*5)%3+3)%3]}"/>`;
function material(a,W,H){semilla=77;let s=`<rect width="${W}" height="${H}" fill="${FONDOS[a].base}"/>`;const r=v=>Math.round(v);
 if(a==='obsidiana'){for(let i=0;i<26;i++){const x=az()*W,y=az()*H,d=60+az()*220;s+=`<path d="M${r(x)} ${r(y)}l${r(d)} ${r(-d*az())}l${r(-d*az())} ${r(d)}Z" fill="${i%2?'#fff':'#a13a5a'}" opacity="${(.02+az()*.05).toFixed(3)}"/>`}
  for(let i=0;i<5;i++){let x=az()*W,y=i%2?H:0,p=`M${r(x)} ${y}`;for(let k=0;k<5;k++){x+=az()*70-35;y+=(i%2?-1:1)*(2+az()*7);p+=`L${r(x)} ${r(y)}`}s+=`<path d="${p}" fill="none" stroke="#9a2c14" stroke-width="2.5" opacity=".8"/>`}}
 if(a==='piedra'){for(let i=0;i<W*H/1800;i++)s+=`<circle cx="${r(az()*W)}" cy="${r(az()*H)}" r="${(.6+az()*1.8).toFixed(1)}" fill="${i%3?'#4e5154':'#d5d6d3'}" opacity=".35"/>`;
  s+=`<path d="M0 0H${W}V${H}H0ZM14 14V${H-14}H${W-14}V14Z" fill="#76797b"/><path d="M14 ${H-14}V14H${W-14}" fill="none" stroke="#4f5255" stroke-width="3"/><path d="M14 ${H-14}H${W-14}V14" fill="none" stroke="#c3c5c4" stroke-width="3"/>`}
 if(a==='oro'){for(let f=0,y=-20;y<H+40;y+=34,f++)for(let x=f%2?-34:0;x<W+34;x+=68)s+=`<path d="M${x-34} ${y}Q${x-30} ${y+38} ${x} ${y+52}Q${x+30} ${y+38} ${x+34} ${y}" fill="none" stroke="#8f6420" stroke-width="2" opacity=".45"/>`;
  s+=`<rect x="7" y="7" width="${W-14}" height="${H-14}" fill="none" stroke="#6e4712" stroke-width="5"/><rect x="13" y="13" width="${W-26}" height="${H-26}" fill="none" stroke="#e9c777" stroke-width="2"/>`}
 if(a==='cielo'){for(let i=9;i>0;i--)s+=`<circle cx="${W/2}" cy="${H*1.15}" r="${r(i*W/13)}" fill="#7fb4f5" opacity=".045"/>`;
  s+=`<rect x="12" y="12" width="${W-24}" height="${H-24}" rx="${r(Math.min(70,H/4))}" fill="none" stroke="#f3d98b" stroke-width="2"/>`}
 if(a==='vitela'){s+=`<rect x="12" y="12" width="${W-24}" height="${H-24}" rx="26" fill="none" stroke="#b28a35" stroke-width="2"/>`;
  for(const[x,y,sx,sy]of[[12,12,1,1],[W-12,12,-1,1],[12,H-12,1,-1],[W-12,H-12,-1,-1]])s+=`<g transform="translate(${x} ${y}) scale(${sx} ${sy})" fill="#4f8a62"><rect width="34" height="34" x="-4" y="-4" fill="#f6f0d9"/><path d="M4 4Q34 2 48 24Q18 30 4 4ZM4 4Q2 34 24 48Q30 18 4 4Z"/><circle cx="32" cy="32" r="4" fill="#b28a35"/></g>`}
 if(a==='caparazon'){const k=1.1;for(let i=-1;i*80*k<H+100;i++)for(let c=-1;c*68*k<W+80;c++)s+=placa((c+(i%2?.5:0))*68*k,i*80*k,k,c,i)}
 if(a==='pergamino'){for(let i=0;i<22;i++)s+=`<ellipse cx="${r(az()*W)}" cy="${r(az()*H)}" rx="${r(20+az()*140)}" ry="${r(14+az()*80)}" fill="${i%3?'#a87c3c':'#f1deb0'}" opacity=".13"/>`;
  s+=`<rect width="${W}" height="${H}" fill="none" stroke="#7a4f1f" stroke-width="44" opacity=".22"/><rect width="${W}" height="${H}" fill="none" stroke="#5a3510" stroke-width="16" opacity=".4"/>`}
 if(a==='madera'){const t=Math.max(90,H/4);for(let y=0,i=0;y<H;y+=t,i++){s+=`<rect y="${r(y)}" width="${W}" height="${r(t)}" fill="${i%2?'#6f4525':'#825531'}"/>`;
   for(let v=0;v<7;v++){const h=y+(v+.3+az()*.5)*t/7,o=()=>r(h+az()*14-7);s+=`<path d="M0 ${r(h)}C${r(W*.3)} ${o()} ${r(W*.6)} ${o()} ${W} ${r(h)}" fill="none" stroke="#4a2c14" stroke-width="1.6" opacity=".45"/>`}
   s+=`<path d="M0 ${r(y)}H${W}" stroke="#2e1908" stroke-width="5"/>`}}
 if(a==='hielo'){for(let i=0;i<24;i++){const x=az()*W,y=az()*H,d=70+az()*240;s+=`<path d="M${r(x)} ${r(y)}l${r(d)} ${r(-d*az())}l${r(-d*az())} ${r(d)}Z" fill="${i%2?'#ffffff':'#6fb4d0'}" opacity="${(.12+az()*.14).toFixed(3)}"/>`}
  s+=`<rect width="${W}" height="${H}" fill="none" stroke="#ffffff" stroke-width="18" opacity=".45"/>`}
 return s}
function tinta(e,g){ // e: estilo resuelto · g: glifos ya colocados
 const capa=(c,x='',t=g)=>`<g color="${c}" fill="${c}"${x}>${t}</g>`;
 // El halo engorda también los trazos (enano, élfico…), que traen su propio grosor: si no, solo brillarían los puntos
 const halo=(n)=>g.replace(/stroke-width="([\d.]+)"/g,(_,w)=>`stroke-width="${+w+n}"`);
 if(e.ef==='brillo'){const h=e.propio&&e.f==='obsidiana'?'#ff4a12':e.color,centro=e.propio?e.color:aclarar(e.color,.5);
  return capa(h,` stroke="${h}" stroke-width="13" stroke-linejoin="round" opacity=".16"`,halo(13))+capa(h,` stroke="${h}" stroke-width="5" stroke-linejoin="round" opacity=".4"`,halo(5))+capa(centro)}
 // Tallado: el filo recoge la luz si la tinta es oscura; si es clara, proyecta sombra
 if(e.ef==='tallado')return capa(lum(e.color)>.3?'#000000':FONDOS[e.f].luz,` transform="translate(2 2.4)"${lum(e.color)>.3?' opacity=".55"':''}`)+capa(e.color);
 return capa(e.color)}
// Primal: las letras ocupan placas contiguas y los espacios quedan como placas vacías.
function caparazon(t,W,h,reves,e){
 const k=h*1.12/100,av=68*k,paso=80*k,n=Math.max(3,Math.floor((W-av*1.2)/av)),L=renglones(t,n),f=Math.max(1,L.length),H=Math.round((f+1)*paso+100*k),y0=(H-(f-1)*paso-100*k)/2;
 const pos=(c,i)=>`translate(${(W/2+(c-n/2+(i%2?.25:-.25))*av+4*k).toFixed(1)} ${(y0+i*paso).toFixed(1)}) scale(${k.toFixed(3)})`;
 let b='';if(e.f==='caparazon')for(let i=-2;i<f+2;i++)for(let c=-2;c<n+2;c++)b+=placa(W/2+(c-n/2+(i%2?.25:-.25))*av+4*k,y0+i*paso,k,c,i);
 const g=L.map((l,i)=>{const s=reves?[...l].reverse():[...l],c0=Math.floor((n-s.length)/2);return s.map((c,j)=>c===' '?'':`<g transform="${pos(c0+j,i)}">${c==='·'?'<path d="M30 40L40 50L30 60L20 50Z"/>':dibujo('primal',c)}</g>`).join('')}).join('');
 return{W,H,svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Inscripción en glifos">${b?`<rect width="${W}" height="${H}" fill="${FONDOS.caparazon.base}"/>`:material(e.f,W,H)}${b}${tinta(e,g)}</svg>`}}
export function inscripcion(a,t,W,h,junto,reves,e=estiloDe({a})){
 t=limpiar(t);if(junto)t=t.replace(/ /g,'');
 if(a==='primal')return caparazon(t,W,h,reves,e);
 const k=h/100,av=70*k,m=Math.max(34,h*.62),n=Math.max(3,Math.floor((W-2*m)/av)),L=renglones(t,n),paso=h*1.4,H=Math.round(Math.max(2*m+Math.max(1,L.length)*paso-h*.4,h*2.6)),y0=(H-(L.length*paso-h*.4))/2;
 const g=L.map((l,i)=>{const s=reves?[...l].reverse():[...l],x0=(W-s.length*av)/2;return s.map((c,j)=>c===' '?'':`<g transform="translate(${(x0+j*av+5*k).toFixed(1)} ${(y0+i*paso).toFixed(1)}) scale(${k.toFixed(3)})">${c==='·'?'<path d="M30 42L38 50L30 58L22 50Z"/>':dibujo(a,c)}</g>`).join('')}).join('');
 return{W,H,svg:`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Inscripción en glifos">${material(e.f,W,H)}${tinta(e,g)}</svg>`}}

// Inscripción a la medida: el glifo más grande con el que el conjunto no pasa de «alto» veces el ancho
const hechas=new Map();
export function inscripcionAjustada({a,t,junto,reves,fondo,color,ef},W,alto,hMax,hMin){
  const e=estiloDe({a,fondo,color,ef}),k=JSON.stringify([a,t,!!junto,!!reves,W,e]);
  if(!hechas.has(k)){
    let r;for(let h=hMax;h>=hMin;h-=4){r=inscripcion(a,t,W,h,junto,reves,e);if(r.H/r.W<=alto)break}
    if(hechas.size>30)hechas.clear();hechas.set(k,{svg:r.svg,ar:(r.W/r.H).toFixed(4)});
  }
  return hechas.get(k);
}
