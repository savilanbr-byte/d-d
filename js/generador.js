// Generador procedural de mapas de la Mesa del DM: desde una escena de encuentro (paraje) hasta un país.
// Sin dependencias. Todo sale de una semilla: los mismos parámetros dan siempre el mismo mapa.
// Inspirado en Azgaar's Fantasy Map Generator (MIT): https://github.com/Azgaar/Fantasy-Map-Generator
const W = 384, H = 216, N = W * H, CW = 1920, CH = 1080, SX = CW / W, SY = CH / H;
const DX = [1,-1,0,0,1,1,-1,-1], DY = [0,0,1,-1,1,-1,1,-1], DD = [1,1,1,1,Math.SQRT2,Math.SQRT2,Math.SQRT2,Math.SQRT2];

/* ---------- azar con semilla y ruido ---------- */
function xmur(str){let h=1779033703^str.length;for(let i=0;i<str.length;i++){h=Math.imul(h^str.charCodeAt(i),3432918353);h=h<<13|h>>>19}return()=>{h=Math.imul(h^h>>>16,2246822507);h=Math.imul(h^h>>>13,3266489909);return(h^=h>>>16)>>>0}}
function mulberry(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
const rngOf = (seed, salt) => mulberry(xmur(seed + '|' + salt)());
const pick = (arr, r) => arr[Math.floor(r() * arr.length)];
function perlin(r){
  const p=new Uint16Array(512),gx=new Float32Array(256),gy=new Float32Array(256),q=[];
  for(let i=0;i<256;i++)q.push(i);
  for(let i=255;i>0;i--){const j=Math.floor(r()*(i+1));const t=q[i];q[i]=q[j];q[j]=t}
  for(let i=0;i<512;i++)p[i]=q[i&255];
  for(let i=0;i<256;i++){const a=r()*Math.PI*2;gx[i]=Math.cos(a);gy[i]=Math.sin(a)}
  return (x,y)=>{
    let X=Math.floor(x),Y=Math.floor(y);const xf=x-X,yf=y-Y;X&=255;Y&=255;
    const a=p[X+p[Y]],b=p[X+1+p[Y]],c=p[X+p[Y+1]],d=p[X+1+p[Y+1]];
    const n00=gx[a]*xf+gy[a]*yf,n10=gx[b]*(xf-1)+gy[b]*yf,n01=gx[c]*xf+gy[c]*(yf-1),n11=gx[d]*(xf-1)+gy[d]*(yf-1);
    const u=xf*xf*xf*(xf*(xf*6-15)+10),v=yf*yf*yf*(yf*(yf*6-15)+10);
    const top=n00+(n10-n00)*u,bot=n01+(n11-n01)*u;
    return 1.4*(top+(bot-top)*v);
  };
}
function fbm(nz,x,y,o){let s=0,a=1,f=1,t=0;for(let i=0;i<o;i++){s+=a*nz(x*f,y*f);t+=a;a*=.5;f*=2.03}return s/t}
function ridge(nz,x,y,o){let s=0,a=1,f=1,t=0;for(let i=0;i<o;i++){const n=1-Math.abs(nz(x*f,y*f));s+=a*n*n;t+=a;a*=.5;f*=2.07}return s/t}
const clamp=(v,a,b)=>v<a?a:v>b?b:v;
const sstep=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};

class Heap{
  constructor(){this.k=[];this.v=[]}
  get size(){return this.k.length}
  push(v,k){const K=this.k,V=this.v;let i=K.length;K.push(k);V.push(v);while(i>0){const p=(i-1)>>1;if(K[p]<=k)break;K[i]=K[p];V[i]=V[p];i=p}K[i]=k;V[i]=v}
  pop(){const K=this.k,V=this.v,top=V[0],lk=K.pop(),lv=V.pop(),n=K.length;if(n>0){let i=0;for(;;){const l=2*i+1;if(l>=n)break;const r=l+1,c=(r<n&&K[r]<K[l])?r:l;if(K[c]>=lk)break;K[i]=K[c];V[i]=V[c];i=c}K[i]=lk;V[i]=lv}return top}
}

/* ---------- geometría compartida ---------- */
const px=i=>((i%W)+.5)*SX, py=i=>(((i/W)|0)+.5)*SY;
const jit=(i,s)=>{let h=Math.imul(i^0x9e3779b9,2654435761);h^=h>>>15;h=Math.imul(h,2246822507);h^=h>>>13;return((h>>>0)/4294967296-.5)*s};
function chaikin(p,it){for(let k=0;k<it;k++){if(p.length<3)return p;const q=[p[0]];for(let i=0;i<p.length-1;i++){const a=p[i],b=p[i+1];
  q.push({x:a.x*.75+b.x*.25,y:a.y*.75+b.y*.25,w:a.w*.75+b.w*.25,a:(a.a||0)*.75+(b.a||0)*.25},{x:a.x*.25+b.x*.75,y:a.y*.25+b.y*.75,w:a.w*.25+b.w*.75,a:(a.a||0)*.25+(b.a||0)*.75})}
  q.push(p[p.length-1]);p=q}return p}

/* ---------- nombres ---------- */
const LENGUAS={
  meridional:{n:'meridional',on:['b','c','d','f','g','l','m','n','p','r','s','t','v','br','cr','gr','tr','ll','ch','v','al'],vo:['a','e','i','o','u','a','o','e'],co:['','','','n','r','s','l'],fin:['ia','ar','ena','al','illa','ero','ona','era','ales','oz','eda','uela','avia']},
  nortena:{n:'norteña',on:['k','g','th','dr','h','br','st','v','r','m','sk','b','t','gr','f','w'],vo:['a','e','i','o','u','y','ei','au'],co:['rn','k','th','ld','r','m','nd','g','','','st'],fin:['heim','gard','vik','dal','mund','berg','stad','holm','fell','borg','wald']},
  elfica:{n:'élfica',on:['l','th','s','n','f','r','m','c','v','gl','el','ar','y'],vo:['a','e','i','ae','ia','ie','o','ea'],co:['','','l','n','th','r','s'],fin:['ion','iel','wen','las','rien','dor','nar','thil','ond','ael','ith']},
  desertica:{n:'desértica',on:['z','q','kh','s','sh','h','r','m','n','j','d','b','t'],vo:['a','a','i','u','e','aa'],co:['','r','n','m','h','d','z'],fin:['ar','abad','iz','un','ara','esh','im','ah','isir','ad']},
  enana:{n:'enana',on:['d','k','b','g','th','dur','m','z','gr','br','t','kh'],vo:['a','o','u','e','i'],co:['r','k','n','m','rk','g','d','l'],fin:['dum','grim','hold','zar','rak','dor','mok','gund','bar']}
};
const LENGUAS_EXTRA={
  // los tieflings del mundo de lava: sonidos ásperos e infernales (Kazrith, Mezaroth, Vexira)
  infernal:{n:'infernal',on:['k','z','m','v','x','d','b','r','s','th','dr','kr','az','ak','me','ze','ka'],vo:['a','e','i','o','u','a','e'],co:['r','z','x','k','th','l','m','n','','rr'],fin:['roth','zar','rax','zeth','riel','mira','rys','kul','zos','vek','dith','raz','kash','meus','loth','xis','thar']},
  islena:{n:'isleña',on:['h','sv','v','bj','sk','fr','gl','j','kn','l','r','th','ulf','eir','ing','tor'],vo:['a','e','i','o','u','ö','au','ey','á'],co:['r','ll','nn','rd','g','f','st','','','k'],fin:['ey','nes','by','sund','strand','vatn','hamn','fjord','vik','sted','tun','oy']}
};
const LG=k=>LENGUAS[k]||LENGUAS_EXTRA[k]||LENGUAS.meridional;
// Ambientaciones: qué existe en el mundo (clima de partida, idiomas, nombres, edificios, vegetación). El estilo solo decide cómo se pinta.
const AMBIENTES={
  fantasia:{n:'Fantasía',dCl:0,dLl:0,lenguas:null},
  nordico:{n:'Nórdico',dCl:-.72,dLl:.08,lenguas:['nortena','islena','enana']},
  apocaliptico:{n:'Apocalíptico',dCl:.12,dLl:-.42,lenguas:null},
  steampunk:{n:'Steampunk',dCl:-.06,dLl:.14,lenguas:null},
  // mundo de lava y magma: la lava ocupa el lugar del agua; lo habitan tieflings
  volcanico:{n:'Volcánico',dCl:.32,dLl:-.28,lenguas:['infernal']}
};
const ambDe=P=>AMBIENTES[P.amb]?P.amb:'fantasia';
const TIPO_STEAM={Capital:'Metrópolis',Ciudad:'Ciudad fabril',Pueblo:'Pueblo fabril',Aldea:'Aldea',Caserío:'Caserío',Granja:'Granja'};
// edificios grandes (estación, fábrica): se comprueba una rejilla de 5×5 puntos para que no pisen campos ni agua
const PUNTOS_GRANDES=[-.5,-.25,0,.25,.5].flatMap(u=>[-.5,-.25,0,.25,.5].map(v=>[u,v]));
const TABERNAS=['del Engranaje','de la Caldera','del Vapor','del Fogonero','de la Locomotora','del Remache','del Dirigible'];
const TIPO_VOLC={Capital:'Ciudadela',Ciudad:'Ciudad-forja',Pueblo:'Forja',Aldea:'Poblado',Caserío:'Refugio',Granja:'Granja de ceniza'};
const TABERNAS_VOLC=['del Azufre','de la Brasa','del Cuerno Roto','del Diablillo','de la Ceniza','del Pacto','de las Siete Llamas'];
const TIPO_APOC={Capital:'Bastión',Ciudad:'Ciudad en ruinas',Pueblo:'Asentamiento',Aldea:'Refugio',Caserío:'Refugio',Granja:'Granja fortificada'};
// Nombres que se puedan decir en voz alta: como mucho 3 sílabas y 2 vocales seguidas (salvo «aia», «eya»…),
// sin sílabas repetidas («Thaththedal»), sin 4 consonantes seguidas y sin palabras malsonantes.
const VOCAL='aeiouyáéíóúö';
const VETADOS=['puta','puto','caca','culo','pene','mierda','pedo','nazi','cago','teta','pija','polla','coño','joder','verga','mamon','orto','ojete','pis'];
function pronunciable(s,L){
  if(s.length<4||s.length>10)return false;
  if(/[aeiouyáéíóúö]{4,}/.test(s))return false;
  const v3=s.match(/[aeiouyáéíóúö]{3}/g);if(v3&&v3.some(t=>!/^[aeouáéó][iy][aeouáéó]$/.test(t)))return false;
  if(/(ii|uu|yy|iy|yi|ee|oo|öö)/.test(s))return false;
  if(L.n!=='desértica'&&/aa/.test(s))return false;
  if(/(.{2,})\1/.test(s)||/([^aeiouyáéíóúö])\1[^aeiouyáéíóúö]/.test(s))return false;
  if(/[^aeiouyáéíóúö]{4,}/.test(s)||/^[^aeiouyáéíóúö]{3}/.test(s))return false;
  const sil=(s.match(/[aeiouyáéíóúö]+/g)||[]).length;if(sil<1||sil>3)return false;
  return !VETADOS.some(b=>s.includes(b));
}
// Cada nombre sale de su propia clave (escala, tipo de lugar y zona del mapa): tocar un control no renombra el mundo entero.
// Sin clave se usa el dado en secuencia (r).
function crearNombrador(seed,r){
  const usados=new Set();
  return (L,clave)=>{
    const rr=clave!=null?rngOf(seed,'n|'+clave):r;
    let s='',alt='';
    for(let t=0;t<80;t++){
      s='';const k=rr()<.55?1:2;
      for(let i=0;i<k;i++){s+=pick(L.on,rr)+pick(L.vo,rr);if(i<k-1)s+=pick(L.co,rr)}
      s+=pick(L.fin,rr);
      s=s.replace(/([aeiouy])\1\1/g,'$1$1').replace(/([^aeiouy])\1\1/g,'$1$1');
      if(usados.has(s))continue;
      if(!alt&&s.length>=4&&s.length<=11)alt=s;
      if(pronunciable(s,L)){alt=s;break}
    }
    s=alt||s;usados.add(s);
    return s.charAt(0).toUpperCase()+s.slice(1);
  };
}
// Elección fija por clave (no gasta el dado del mapa): así un control que no toca algo no cambia su nombre
const hpick=(arr,seed,clave)=>arr[Math.floor(rngOf(seed,'p|'+clave)()*arr.length)];
// Zona del mapa (rejilla de 16 × 16 celdas) para las claves de los nombres
const zona=(x,y)=>Math.round(x/16)+','+Math.round(y/16);
// Artículos según el título del reino: «capital de la Marca de X», «en el Reino de X»
const FEM=/^(Marca|Liga|República|Compañía|Gran Compañía|Horda|Hermandad|Confederación|Casa)\b/,PLU=/^(Tierras|Marcas|Islas)\b/;
const delDe=n=>(PLU.test(n)?'de las ':FEM.test(n)?'de la ':'del ')+n;
const enEl=n=>(PLU.test(n)?'en las ':FEM.test(n)?'en la ':'en el ')+n;
// Poblaciones según la Guía del DM y las mismas en todas las escalas
const POB={Granja:[4,14],Caserío:[20,90],Aldea:[60,900],Pueblo:[1000,6000],Ciudad:[6000,25000],Capital:[15000,45000],Metrópoli:[40000,100000]};
const redondeaPob=v=>v>=10000?Math.round(v/1000)*1000:v>=1000?Math.round(v/100)*100:v>=100?Math.round(v/10)*10:Math.round(v);
const pobDe=(tipo,r,k=1)=>{const [a,b]=POB[tipo]||POB.Aldea;return redondeaPob(a+(b-a)*Math.pow(r,1.4)*k)};
// Viaje a pie en D&D: ritmo normal ≈ 38 km al día (24 millas), unos 4,8 km por hora
const KM_DIA=38.4,KM_HORA=4.8;
const fmtViaje=km=>{if(km<.6)return 'unos minutos';const h=km/KM_HORA;if(km<KM_DIA*.75){const hh=Math.max(1,Math.round(h*2)/2);return (hh<1.5?'1 hora':String(hh).replace('.5','½')+' horas')}const d=Math.round(km/KM_DIA*2)/2;return (d===1?'1 día':String(d).replace('.5','½')+' días')};
// Ancla: el lugar del mapa grande al que se acercó el DM («Acercar a este lugar»). Texto 'nombre~lengua~tipo~población~río~costa~reino'
const limpiaAncla=t=>String(t??'').replace(/[~;|]/g,' ').trim();
function leerAncla(s){if(!s)return null;const p=String(s).split('~');if(!p[0])return null;return{nombre:p[0],lengua:p[1]||'',tipo:p[2]||'',pob:+p[3]||0,rio:p[4]||'',costa:p[5]==='1',reino:p[6]||''}}
const anclaTexto=a=>[a.nombre,a.lengua,a.tipo,a.pob||'',a.rio||'',a.costa?'1':'',a.reino||''].map(limpiaAncla).join('~').replace(/~+$/,'');
// Lugares puestos a mano por el DM («Poner lugar»): tipo → nombre, prefijo del nombre y escena a la que lleva «Acercar»
const TIPOS_MANO={castillo:{n:'Castillo',pre:'Castillo de ',esc:'castillo'},torre:{n:'Torre',pre:'Torre de ',esc:'castillo'},mago:{n:'Torre de mago',pre:'Torre del mago ',esc:'castillo'},
  templo:{n:'Templo',pre:'Templo de ',esc:'claro'},santuario:{n:'Santuario',pre:'Santuario de ',esc:'claro'},cueva:{n:'Cueva',pre:'Cueva de ',esc:'mazmorra'},mina:{n:'Mina',pre:'Mina de ',esc:'mazmorra'},
  campamento:{n:'Campamento',pre:'Campamento de ',esc:'claro'},aldea:{n:'Aldea',pre:'',esc:'aldea'},posada:{n:'Posada',pre:'Posada ',esc:'cruce'},ruinas:{n:'Ruinas',pre:'Ruinas de ',esc:'ruinas'},
  volcan:{n:'Volcán',pre:'Volcán ',esc:'mazmorra'},fisura:{n:'Fisura',pre:'Fisura de ',esc:'puente'},portal:{n:'Portal de fuego',pre:'Círculo de Fuego de ',esc:'fuego'},forja:{n:'Ciudad-forja',pre:'Forja de ',esc:'aldea'},marca:{n:'Lugar',pre:'',esc:'azar'}};
const MANO_POR_NOMBRE=Object.fromEntries(Object.entries(TIPOS_MANO).map(([k,t])=>[t.n,k]));
const preMano=(k,amb)=>k==='castillo'?(amb==='volcanico'?'Ciudadela de ':amb==='nordico'?'Fortaleza de ':amb==='apocaliptico'?'Bastión de ':amb==='steampunk'?'Fuerte de ':'Castillo de '):(TIPOS_MANO[k]||TIPOS_MANO.marca).pre;
// Ganchos de aventura: uno por pueblo y por ruina, fijo para cada nombre (material del DM, no se dibuja)
const GANCHOS={
  pueblo:{base:['Buscan quien escolte la carreta del diezmo hasta {otro}.','Un forastero paga en monedas que nadie reconoce y pregunta por las ruinas cercanas.','La feria empieza en tres días y faltan guardias: algo ronda los establos de noche.','Dos familias se disputan el molino; la vieja rencilla está a punto de acabar en sangre.','Desapareció la hija del herrero; la vieron por última vez camino de {otro}.','El templo perdió su reliquia y culpa a la gente de {otro}.','Un recaudador del señor exige un impuesto nuevo que nadie entiende.','Los perros aúllan cada noche hacia el mismo cerro.'],
    rio:['El {rio} baja turbio desde hace una semana y los peces aparecen muertos río abajo.','Un barquero jura que algo grande nada bajo el {rio} al anochecer.'],
    frio:['El paso quedará cerrado por la nieve en pocos días; alguien tiene que llevar medicinas al otro lado.','Encontraron huellas enormes en la nieve, junto a los rediles.'],
    seco:['El pozo se está secando y el zahorí dice que el agua «se la bebe algo» bajo la tierra.','Una caravana no llegó y sus camellos volvieron solos.'],
    humedo:['La ciénaga avanza sobre los campos y trae luces que se mueven de noche.','Una fiebre de los pantanos tiene en cama a medio pueblo.'],
    bosque:['Los leñadores no vuelven a la parte vieja del bosque desde que alguien talló runas en los troncos.','Un cazador vende pieles de un animal que nadie ha visto nunca.'],
    apoc:['El agua potable dura una semana más; dicen que en {otro} queda un filtro que funciona.','Una banda de saqueadores exige tributo cada luna llena.','Alguien emite una señal de radio desde las ruinas, siempre a la misma hora.'],
    volc:['La ciudadela exige el diezmo de obsidiana y esta vez no alcanza: alguien tendrá que bajar a las fisuras.','Un pacto infernal firmado por el abuelo del alcalde vence esta luna.','La lava subió durante la noche y cortó el único camino a {otro}.','Un forastero sin cuernos pide refugio; los tieflings desconfían y él oculta algo.','Las forjas se apagan una a una: algo se está comiendo el fuego.'],
    steam:['La fábrica despidió a medio pueblo y alguien sabotea las calderas.','Un dirigible correo se estrelló cerca y su carga sellada ha desaparecido.','Los mineros hablan de un túnel que no está en ningún plano.']},
  ruina:{base:['Los pastores evitan el lugar desde que desapareció allí un niño.','En luna nueva se ve una luz verde entre los muros.','Un erudito de {otro} paga bien por calcos de sus inscripciones.','Unos bandidos la usan de escondite; hay recompensa por su jefe.','Bajo el suelo hay una cripta sellada con un nombre borrado a cincel.','Un culto ha vuelto a encender el altar.','Un derrumbe reciente dejó al descubierto una escalera que baja.','Un espíritu atado espera a que alguien termine su juramento.'],
    apoc:['Dicen que dentro queda un generador intacto y raciones de antes de la caída.','Las paredes brillan de noche: nadie que haya dormido allí ha vuelto sano.'],
    volc:['Del fondo sale un canto en infernal que solo oyen los tieflings.','La lava de dentro no quema: es otra cosa que brilla.','Un diablo encadenado ofrece un trato a quien lo libere.'],
    steam:['Las máquinas abandonadas a veces se ponen en marcha solas.','La compañía que la cerró paga por que nadie entre; otros pagan más por lo que hay dentro.']}};
function ganchoDe(tipo,nombre,P,c){const G=GANCHOS[tipo];let l=[...G.base];const b=c.bio;
  if(c.amb==='apocaliptico'&&G.apoc)l=[...G.apoc,...G.apoc,...l.slice(0,4)];else if(c.amb==='volcanico'&&G.volc)l=[...G.volc,...G.volc,...l.slice(0,5)];else if(c.amb==='steampunk'&&G.steam)l=[...G.steam,...l];
  if(G.rio&&c.rio)l.push(...G.rio);if(G.frio&&(b<=2||b===12))l.push(...G.frio);if(G.seco&&(b===8||b===3||b===9))l.push(...G.seco);if(G.humedo&&b===7)l.push(...G.humedo);if(G.bosque&&(b===5||b===6||b===2||b===11))l.push(...G.bosque);
  return hpick(l,P.seed,'gancho|'+nombre).replace('{otro}',c.otro||'la ciudad').replace('{rio}',c.rio||'río')}

/* ---------- escala y biomas ---------- */
const ESCALAS={pais:'país',region:'región',comarca:'comarca',lugar:'paraje'};
const escalaDe=km=>km>=350?'pais':km>=40?'region':km>=1?'comarca':'lugar';
// Mapas de combate (< 100 m): son un acercamiento del paraje de 100 m con la misma semilla
const KM_MIN=.03,KM_MAX=2000,KM_BASE_ESCENA=.1;
const nombreEscala=km=>km<KM_BASE_ESCENA?'combate':ESCALAS[escalaDe(km)];
// Por debajo de 1 km el ancho se ajusta a un divisor de 2880 m: así la casilla de 1,5 m mide un número entero de píxeles
// en 1920 px (45 m → 64 px, 144 m → 20 px), y la cuadrícula cuadra al llevar el mapa a un tablero virtual.
const KM_CASILLA=[30,32,36,40,45,48,60,64,72,80,90,96,120,144,160,180,192,240,288,320,360,480,576,720,960].map(m=>m/1000);
const vToKm=v=>{const k=KM_MIN*Math.pow(KM_MAX/KM_MIN,v/100);if(k<1)return KM_CASILLA.reduce((a,b)=>Math.abs(Math.log(b/k))<Math.abs(Math.log(a/k))?b:a);return k<10?Math.round(k*10)/10:k<100?Math.round(k):Math.round(k/10)*10};
const kmToV=km=>Math.round(clamp(Math.log(km/KM_MIN)/Math.log(KM_MAX/KM_MIN)*100,0,100)*4)/4;
const fmtKm=km=>km<1?Math.round(km*1000)+' m':km<10?String(km.toFixed(1)).replace('.',',')+' km':Math.round(km)+' km';
const BIOMAS=['glaciar','tundra','taiga','estepa','pradera','bosque templado','bosque húmedo','ciénaga','desierto','sabana','bosque tropical','selva','roca alpina'];
const BIO_ATLAS=[[220,234,238],[160,148,112],[78,110,62],[186,186,136],[196,212,140],[78,166,84],[56,140,76],[64,128,96],[240,222,156],[208,200,124],[160,200,92],[92,162,58],[150,140,126]];
function bioma(t,m,e,ea){
  if(t<.1)return 0;
  if(ea>.62&&t<.3)return 12;
  if(t<.26)return m<.32?1:2;
  if(t<.62){if(m>.74&&e<.07)return 7;return m<.2?3:m<.44?4:m<.76?5:6}
  if(m>.76&&e<.06)return 7;
  return m<.2?8:m<.38?9:m<.66?10:11;
}

/* ---------- generación del mundo ---------- */
function generar(P){
  if(esMazmorra(P))return generarMazmorra(P);
  if(escalaDe(P.km)==='lugar')return P.km<KM_BASE_ESCENA?encuadrar(generarEscena({...P,km:KM_BASE_ESCENA}),P):generarEscena(P);
  const t0=performance.now(),esc=escalaDe(P.km),local=esc==='comarca'||esc==='lugar';
  const AN=leerAncla(P.ancla),anMano=!!(AN&&MANO_POR_NOMBRE[AN.tipo]);
  const amb=ambDe(P),AMB=AMBIENTES[amb],nord=amb==='nordico',apoc=amb==='apocaliptico',steam=amb==='steampunk',volc=amb==='volcanico';
  const lk=Math.log10(P.km),rf=clamp(lk/2.4,.05,1.2),cellA=(P.km/W)*(P.km/W),mpp=P.km*1000/CW;
  const rT=rngOf(P.seed,'terreno');
  const n1=perlin(rT),n2=perlin(rT),n3=perlin(rT),n4=perlin(rT);
  const A=W/H,side=Math.floor(rT()*4),icx=.5+(rT()-.5)*.14,icy=.5+(rT()-.5)*.14,o1=rT()*200,o2=rT()*200,ph=rT()*6.283,rev=rT()<.5;
  const m=P.mont/100,f=(P.forma==='archi'?1.8:1)*(1.15+.55*(lk+.3));
  // en escalas locales, un valle cruza el mapa y lleva un río que viene de fuera
  const valle=local&&(P.forma==='interior'||P.forma==='costa');
  let tvF=(x,y)=>rev?1-x:x,uvF=(x,y)=>y;
  if(P.forma==='costa'){if(side===0)tvF=(x,y)=>1-x;else if(side===1)tvF=(x,y)=>x;else if(side===2){tvF=(x,y)=>1-y;uvF=(x,y)=>x}else{tvF=(x,y)=>y;uvF=(x,y)=>x}}
  const curva=t=>.5+.12*Math.sin(t*Math.PI*1.4+ph)+.06*fbm(n4,t*2.5+3.3,8.1,2);
  const E0=new Float32Array(N),RG=new Float32Array(N),E=new Float32Array(N),VW=new Float32Array(N);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const nx=x/W,ny=y/H,i=y*W+x;
    const wx=nx*A+.32*fbm(n2,nx*2.3+o1,ny*2.3,3),wy=ny+.32*fbm(n2,nx*2.3+70,ny*2.3+o2,3);
    let e=fbm(n1,wx*f+o1,wy*f+o2,6),s=0;
    const dx=(nx-icx)/.5,dy=(ny-icy)/.5,d2=dx*dx*.85+dy*dy;
    if(P.forma==='isla')s=.5-.95*d2;else if(P.forma==='archi')s=.18-.55*d2;
    else if(P.forma==='costa'){const t=side===0?nx:side===1?1-nx:side===2?ny:1-ny;s=(t-.33)*1.25}else s=.3;
    e=e*.85+s*.75;
    // el fondo del valle baja también hacia el centro: el agua se junta en un solo río en vez de correr en paralelo
    if(valle){const t=tvF(nx,ny),d=Math.abs(uvF(nx,ny)-curva(t)),vw=1-sstep(0,.2,d),piso=.02+.34*(.5-t)+.75*d;e=e*(1-.95*vw)+.95*vw*piso+(1-vw)*.12*(.5-t)+.3*sstep(.1,.5,d);VW[i]=vw}
    E0[i]=e;
    const rg=ridge(n3,wx*f*1.05+o2,wy*f*1.05+o1,4),zona=sstep(.05,.35,fbm(n4,wx*f*.6+o1,wy*f*.6+o2,2)+(m-.5)*.6);
    RG[i]=Math.pow(rg,2.2)*zona;
  }
  // nivel del mar (independiente de las montañas) y altura absoluta
  const ord=Float32Array.from(E0).sort();
  const frac=P.forma==='interior'?P.agua/100*(valle?.03:.28):P.forma==='archi'?Math.min(.9,.42+P.agua/100*.5):P.agua/100;
  const sea=ord[Math.floor(N*frac)],mn=ord[0],mx=ord[N-1];
  for(let i=0;i<N;i++){const e=E0[i];if(e>=sea){const bn=(e-sea)/(mx-sea);E[i]=Math.min(1,.42*Math.pow(bn,1.3)+m*.8*RG[i]*sstep(0,.2,bn))}else E[i]=-(sea-e)/(sea-mn)}

  const comp=(mask)=>{const id=new Int32Array(N).fill(-1),sizes=[],touch=[];let c=0;const st=[];
    for(let i=0;i<N;i++){if(!mask(i)||id[i]>=0)continue;let sz=0,tb=false;st.push(i);id[i]=c;
      while(st.length){const j=st.pop();sz++;const x=j%W,y=(j/W)|0;if(x===0||y===0||x===W-1||y===H-1)tb=true;
        for(let k=0;k<4;k++){const X=x+DX[k],Y=y+DY[k];if(X<0||Y<0||X>=W||Y>=H)continue;const n=Y*W+X;if(id[n]<0&&mask(n)){id[n]=c;st.push(n)}}}
      sizes.push(sz);touch.push(tb);c++}
    return{id,sizes,touch}};
  // sin polvo de islotes ni charcos sueltos (en la comarca se notan mucho más)
  let L=comp(i=>E[i]>=0);
  const minIsla=local?40:7,minAgua=local?30:9;
  for(let i=0;i<N;i++)if(E[i]>=0&&L.sizes[L.id[i]]<minIsla)E[i]=-.03;
  const Wc=comp(i=>E[i]<0);
  const ocean=new Uint8Array(N),lake=new Uint8Array(N);
  for(let i=0;i<N;i++){if(E[i]>=0)continue;const c=Wc.id[i];
    if(P.forma!=='interior'&&Wc.touch[c])ocean[i]=1;else if(Wc.sizes[c]<minAgua)E[i]=.008;else lake[i]=1}
  L=comp(i=>E[i]>=0);
  const land=i=>E[i]>=0;

  // clima: la latitud solo pesa en mapas grandes, la altura solo donde hay relieve de verdad
  const rC=rngOf(P.seed,'clima'),nc=perlin(rC),nr=perlin(rC);
  const T=new Float32Array(N),M=new Float32Array(N),PR=new Float32Array(N);
  const cl=clamp(P.clima/100+AMB.dCl,-1.2,1.2),ll=clamp(P.lluvia/100+AMB.dLl,-1.2,1.2),fromW=rC()<.72,lat=.24*clamp(P.km/240,.02,2.2);
  for(let i=0;i<N;i++){const x=i%W,y=(i/W)|0,el=Math.max(0,E[i]);
    T[i]=.5+.36*cl+lat*(y/H-.5)-.6*rf*el+.07*fbm(nc,x/W*4,y/H*4,3)}
  for(let y=0;y<H;y++){let mo=1+.2*nr(y/H*6,.5),prev=0;
    for(let k=0;k<W;k++){const x=fromW?k:W-1-k,i=y*W+x,e=Math.max(0,E[i]);
      if(!land(i)){mo=Math.min(1.3,mo+.05);PR[i]=.004*mo}
      else{const up=Math.max(0,e-prev);const rain=Math.min(mo,mo*(.006+up*3.2));PR[i]=rain;mo=mo-rain*.92+.0012}
      prev=e}}
  const blur=(a,pass)=>{const b=new Float32Array(N);for(let p=0;p<pass;p++){for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,c=0;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){const X=x+k,Y=y+j;if(X<0||Y<0||X>=W||Y>=H)continue;s+=a[Y*W+X];c++}b[y*W+x]=s/c}a.set(b)}return a};
  blur(PR,4);
  const lp=[];for(let i=0;i<N;i+=3)if(land(i))lp.push(PR[i]);lp.sort((a,b)=>a-b);
  const p90=lp.length?lp[Math.floor(lp.length*.9)]||1e-6:1;
  for(let i=0;i<N;i++){const x=i%W,y=(i/W)|0;M[i]=clamp(.12+.8*PR[i]/p90+.14*fbm(nr,x/W*5+9,y/H*5,3)+.45*ll,0,1.3)}

  // hidrología
  const F=new Float32Array(N),done=new Uint8Array(N),hp=new Heap();
  for(let i=0;i<N;i++){const x=i%W,y=(i/W)|0;
    if(ocean[i]){done[i]=1;F[i]=E[i];let c=false;for(let k=0;k<4;k++){const X=x+DX[k],Y=y+DY[k];if(X>=0&&Y>=0&&X<W&&Y<H&&!ocean[Y*W+X]){c=true;break}}if(c)hp.push(i,E[i])}
    else if(x===0||y===0||x===W-1||y===H-1){if(valle&&tvF(x/W,y/H)<.95)continue;done[i]=1;F[i]=E[i];hp.push(i,E[i])}}
  while(hp.size){const c=hp.pop(),x=c%W,y=(c/W)|0;
    for(let k=0;k<8;k++){const X=x+DX[k],Y=y+DY[k];if(X<0||Y<0||X>=W||Y>=H)continue;const n=Y*W+X;if(done[n])continue;done[n]=1;F[n]=Math.max(E[n],F[c]+1e-5);hp.push(n,F[n])}}
  // lagos en las cuencas cerradas (solo las hondas y grandes: menos lagos y más creíbles)
  {const hondo=new Uint8Array(N);const hU=local?.05:.009;for(let i=0;i<N;i++)if(E[i]>=0&&F[i]-E[i]>hU&&VW[i]<.35)hondo[i]=1;
   const C=comp(i=>hondo[i]===1);
   for(let i=0;i<N;i++)if(hondo[i]&&C.sizes[C.id[i]]>=(local?30:14)){lake[i]=1;E[i]=-Math.min(.5,(F[i]-E[i])*1.5)-(local?.03:.006)}
   L=comp(i=>E[i]>=0)}
  const D=new Int32Array(N).fill(-1);
  for(let i=0;i<N;i++){if(ocean[i])continue;const x=i%W,y=(i/W)|0;let best=-1,bs=0;
    for(let k=0;k<8;k++){const X=x+DX[k],Y=y+DY[k];if(X<0||Y<0||X>=W||Y>=H)continue;const n=Y*W+X;const s=(F[i]-F[n])/DD[k];if(s>bs){bs=s;best=n}}
    D[i]=best}
  const idx=[];for(let i=0;i<N;i++)if(!ocean[i])idx.push(i);
  idx.sort((a,b)=>F[b]-F[a]);
  const acc=new Float32Array(N);
  for(let i=0;i<N;i++)if(!ocean[i])acc[i]=.05+Math.min(1,M[i]);
  let entrada=-1;
  if(valle){let bs=1e9;for(let i=0;i<N;i++){const x=i%W,y=(i/W)|0;if(!(x===0||y===0||x===W-1||y===H-1)||!land(i))continue;
      const t=tvF(x/W,y/H),sc=t*4+Math.abs(uvF(x/W,y/H)-curva(t));if(sc<bs){bs=sc;entrada=i}}
    if(entrada>=0)acc[entrada]+=80*Math.pow(60,P.rios/100)/cellA}
  for(const i of idx){const d=D[i];if(d>=0)acc[d]+=acc[i]}
  const thr=Math.max(400*Math.pow(.06,P.rios/100)*(1-.4*ll),6*Math.pow(.1,P.rios/100)/cellA);
  // todo lago de clima húmedo desagua: su río de salida se dibuja aunque la cuenca sea pequeña (los lagos de tierras secas quedan cerrados)
  {const LC=comp(i=>lake[i]===1);const mejor=new Map(),hum=new Map();
   for(let i=0;i<N;i++){const c=LC.id[i];if(c<0)continue;const h=hum.get(c)||[0,0];h[0]+=M[i];h[1]++;hum.set(c,h);if(!mejor.has(c)||acc[i]>acc[mejor.get(c)])mejor.set(c,i)}
   for(const [c,i0] of mejor){const h=hum.get(c);if(h[1]<9||h[0]/h[1]<.4)continue;
     let i=i0,g=0;const obj=thr*1.15;
     while(i>=0&&g++<3000&&!ocean[i]){if(!lake[i]&&acc[i]>obj)break;acc[i]=Math.max(acc[i],obj);i=D[i]}}}
  const isR=new Uint8Array(N);for(let i=0;i<N;i++)if(!ocean[i]&&acc[i]>thr)isR[i]=1;
  const hasUp=new Uint8Array(N);for(let i=0;i<N;i++)if(isR[i]&&D[i]>=0&&isR[D[i]])hasUp[D[i]]=1;
  const heads=[];for(let i=0;i<N;i++)if(isR[i]&&!hasUp[i])heads.push(i);
  heads.sort((a,b)=>F[b]-F[a]);
  const vis=new Uint8Array(N),rios=[];
  for(const h of heads){const path=[h];vis[h]=1;let i=h,fin='';
    for(let g=0;g<4000;g++){const j=D[i];if(j<0){fin='borde';break}path.push(j);if(ocean[j]){fin='mar';break}if(vis[j]){fin='union';break}vis[j]=1;i=j}
    if(path.length>2){let mxA=0;for(const c of path)if(acc[c]>mxA&&!ocean[c])mxA=acc[c];rios.push({path,fin,mxA,entra:h===entrada})}}
  let accMax=1;for(const r of rios)accMax=Math.max(accMax,r.mxA);
  // ancho del río: el mayor entre el ancho cartográfico y el real (≈ 2,5·√cuenca en m)
  const fR=.65+.8*P.rios/100,anchoPx=i=>{const q=Math.sqrt(Math.min(1,acc[i]/accMax));const cart=(local?.9+1.6*q:esc==='pais'?.6+2.8*q:.8+3.8*q)*fR;return Math.max(cart,1.2*Math.sqrt(acc[i]*cellA)/mpp)};
  // en la comarca los ríos serpentean (meandros) en vez de ir rectos como canales
  const nMe=local?perlin(rngOf(P.seed,'meandro')):null;
  const trazosR=rios.map((r,ri)=>{let pts=r.path.map(i=>({x:px(i)+jit(i,SX*.7),y:py(i)+jit(i+77,SY*.7),w:anchoPx(i),a:E[i]<0&&!ocean[i]?1:0}));
    if(nMe&&pts.length>20){const n=pts.length,q=pts.map(p=>({...p}));
      for(let j=0;j<n;j++){if(pts[j].a)continue;const a=pts[Math.max(0,j-3)],b=pts[Math.min(n-1,j+3)],tx=b.x-a.x,ty=b.y-a.y,l=Math.hypot(tx,ty)||1;
        const fade=Math.min(1,j/8,(n-1-j)/8),o=SX*(3.4+pts[j].w/SX*.8)*fade*nMe(j/10+ri*7.31,ri*3.17+.5);q[j].x+=-ty/l*o;q[j].y+=tx/l*o}
      pts=q}
    if(r.fin==='borde'){const a=pts[pts.length-1],b=pts[pts.length-2]||a;pts.push({x:a.x+(a.x-b.x)*3,y:a.y+(a.y-b.y)*3,w:a.w,a:0})}
    if(r.entra){const a=pts[0],b=pts[1]||a;pts.unshift({x:a.x+(a.x-b.x)*3,y:a.y+(a.y-b.y)*3,w:a.w,a:0})}else pts[0].w=.4;
    let mw=0;for(const p of pts)mw=Math.max(mw,p.w);const pasos=Math.min(40,Math.round((mw/SX)*(mw/SX)/10));
    for(let k=0;k<pasos;k++){const q=pts.map(p=>({...p}));for(let j=1;j<pts.length-1;j++){q[j].x=(pts[j-1].x+pts[j].x+pts[j+1].x)/3;q[j].y=(pts[j-1].y+pts[j].y+pts[j+1].y)/3}pts=q}
    return chaikin(pts,3)});
  const rioM=new Uint8Array(N),rwC=new Float32Array(N);
  for(const pts of trazosR)for(const p of pts){if(p.a>.4)continue;const h=p.w/2/SX,cx0=p.x/SX-.5,cy0=p.y/SY-.5,r=Math.ceil(h+.8);
    for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){const X=Math.round(cx0)+k,Y=Math.round(cy0)+j;if(X<0||Y<0||X>=W||Y>=H)continue;if((X-cx0)*(X-cx0)+(Y-cy0)*(Y-cy0)>(h+.7)*(h+.7))continue;const n=Y*W+X;if(ocean[n]||lake[n])continue;rioM[n]=1;if(h>rwC[n])rwC[n]=h}}
  // con meandros, el río de verdad es el dibujado: los puentes y las casas se guían por él
  if(nMe)for(let i=0;i<N;i++)if(!lake[i]&&!ocean[i])isR[i]=rioM[i];
  rios.forEach((r,k)=>{r.traza=trazosR[k]});
  const wet=new Float32Array(N);for(let i=0;i<N;i++)wet[i]=(isR[i]||lake[i]||rioM[i])?1:0;blur(wet,3);
  for(let i=0;i<N;i++)M[i]=clamp(M[i]+.35*wet[i],0,1.3);
  const B=new Uint8Array(N);
  for(let i=0;i<N;i++)if(land(i))B[i]=bioma(T[i],M[i],E[i],E[i]*rf);
  const GM=new Float32Array(N);
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const e=k=>Math.max(0,E[k]);GM[y*W+x]=Math.hypot(e(y*W+Math.min(W-1,x+1))-e(y*W+Math.max(0,x-1)),e(Math.min(H-1,y+1)*W+x)-e(Math.max(0,y-1)*W+x))/2}

  // utilidades de caminos
  const adj=(i,fn)=>{const x=i%W,y=(i/W)|0;for(let k=0;k<8;k++){const X=x+DX[k],Y=y+DY[k];if(X<0||Y<0||X>=W||Y>=H)continue;if(fn(Y*W+X))return true}return false};
  const road=new Uint8Array(N),caminos=[],rutas=[],caminosInfo=[];
  const astar=(a,b,modo)=>{const g=new Float32Array(N).fill(Infinity),from=new Int32Array(N).fill(-1),cl=new Uint8Array(N),h=new Heap();
    const bx=b%W,by=(b/W)|0,hf=i=>Math.hypot(i%W-bx,((i/W)|0)-by)*(modo==='mar'?1:.3);
    g[a]=0;h.push(a,hf(a));
    while(h.size){const c=h.pop();if(c===b)break;if(cl[c])continue;cl[c]=1;const x=c%W,y=(c/W)|0;
      for(let k=0;k<8;k++){const X=x+DX[k],Y=y+DY[k];if(X<0||Y<0||X>=W||Y>=H)continue;const n=Y*W+X;if(cl[n])continue;
        let w;
        if(modo==='mar'){if(!ocean[n]&&n!==b)continue;w=1+(adj(n,land)?2:0)}
        else{if(!land(n))continue;w=1+Math.abs(E[n]-E[c])*55+Math.max(0,E[n]-.45)*7+((isR[n]||rioM[n])?5+rwC[n]*4:0)+(jit(n*7+3,1)+.5)*.9;if(road[n])w*=.3}
        const ng=g[c]+w*DD[k];if(ng<g[n]){g[n]=ng;from[n]=c;h.push(n,ng+hf(n))}}}
    if(from[b]<0&&a!==b)return null;const p=[];let c=b;while(c>=0){p.push(c);if(c===a)break;c=from[c]}return p.reverse()};
  const unir=(nodos)=>{const grupos=new Map();
    nodos.forEach((t,j)=>{const g=L.id[t.i];if(g<0)return;if(!grupos.has(g))grupos.set(g,[]);grupos.get(g).push(j)});
    const dist2=(a,b)=>Math.hypot(nodos[a].x-nodos[b].x,nodos[a].y-nodos[b].y);
    for(const g of grupos.values()){if(g.length<2)continue;
      const inT=new Set([g[0]]),edges=[];
      while(inT.size<g.length){let best=null,bd=1e9;for(const a of inT)for(const b of g){if(inT.has(b))continue;const d=dist2(a,b);if(d<bd){bd=d;best=[a,b]}}inT.add(best[1]);edges.push(best)}
      if(g.includes(0)&&!nodos[0].gate){const near=g.filter(j=>j!==0&&!nodos[j].gate).sort((a,b)=>dist2(a,0)-dist2(b,0)).slice(0,2);
        for(const j of near)if(!edges.some(e=>(e[0]===0&&e[1]===j)||(e[0]===j&&e[1]===0)))edges.push([0,j])}
      edges.sort((a,b)=>dist2(a[0],a[1])-dist2(b[0],b[1]));
      for(const [a,b] of edges){const p=astar(nodos[a].i,nodos[b].i,'tierra');if(p){caminos.push(p);caminosInfo.push({a:nodos[a],b:nodos[b]});for(const c of p)road[c]=1}}}
    return grupos};

  // puertas: caminos que entran y salen del mapa (escalas locales)
  const rS=rngOf(P.seed,'pueblos'),rG=rngOf(P.seed,'caminos');
  const gates=[];
  if(local){
    const borde=[];for(let i=0;i<N;i++){const x=i%W,y=(i/W)|0;if((x===0||y===0||x===W-1||y===H-1)&&land(i)&&!rioM[i]&&!lake[i])borde.push(i)}
    let ladoA,ladoB,along;
    if(valle){ladoA=i=>uvF((i%W)/W,((i/W)|0)/H)<.02;ladoB=i=>uvF((i%W)/W,((i/W)|0)/H)>.97;along=i=>tvF((i%W)/W,((i/W)|0)/H)}
    else if(rG()<.6){ladoA=i=>i%W===0;ladoB=i=>i%W===W-1;along=i=>((i/W)|0)/H}
    else{ladoA=i=>((i/W)|0)===0;ladoB=i=>((i/W)|0)===H-1;along=i=>(i%W)/W}
    const tObj=.35+rG()*.3;
    const elegir=fn=>{let b=-1,bs=1e9;for(const i of borde){if(!fn(i))continue;const s=Math.abs(along(i)-tObj)+E[i]*.6;if(s<bs){bs=s;b=i}}return b};
    const ga=elegir(ladoA),gb=elegir(ladoB);
    if(ga>=0&&gb>=0)for(const i of[ga,gb])gates.push({i,x:i%W,y:(i/W)|0,gate:true});
  }

  // candidatos para asentamientos
  // el azar de cada candidato va por celda (no en secuencia): cambiar el agua o los ríos no reordena todos los pueblos
  const cand=[];let landN=0;const hSem=xmur(P.seed+'|cand')()|0;
  for(let i=0;i<N;i++){if(!land(i))continue;landN++;const x=i%W,y=(i/W)|0;if(x<6||y<6||x>W-7||y>H-7||E[i]<.004||rioM[i])continue;
    let sl=0;for(let k=0;k<4;k++){const n=(y+DY[k])*W+x+DX[k];sl=Math.max(sl,Math.abs(E[n]-E[i]))}
    let s=1-sl*28-Math.max(0,E[i]-.42)*2.6-Math.abs(T[i]-.56)*1.4-Math.abs(M[i]-.62)*.5;
    const riv=adj(i,n=>isR[n]||rioM[n]),port=adj(i,n=>ocean[n]),lk2=adj(i,n=>lake[n]);
    if(riv)s+=.32+.1*Math.log(1+acc[i]/thr);if(port)s+=.45;if(lk2)s+=.3;
    const b=B[i];if(b===0||b===12)s-=2;if(b===8||b===1)s-=.5;if(b===7)s-=.45;
    s+=jit(i^hSem,.35);cand.push({i,s,riv,port,lk:lk2})}
  cand.sort((a,b)=>b.s-a.s);
  const towns=[];let minD=1;
  if(esc==='lugar'){
    // paraje: primero el camino que cruza el río, luego el caserío junto a él
    if(gates.length===2){const p=astar(gates[0].i,gates[1].i,'tierra');if(p){caminos.push(p);for(const c of p)road[c]=1;
      let b=-1,bs=1e9;for(const c of p){if(rioM[c]||!land(c))continue;const x=c%W,y=(c/W)|0;const s=Math.hypot(x-W/2,y-H/2)/W+(adj(c,n=>rioM[n])?.25:0)+E[c]*.5;if(s<bs){bs=s;b=c}}
      if(b>=0)towns.push({i:b,x:b%W,y:(b/W)|0,s:1,riv:adj(b,n=>rioM[n]),port:adj(b,n=>ocean[n]),lk:adj(b,n=>lake[n])})}}
    if(!towns.length&&cand.length){const c=cand[0];towns.push({...c,x:c.i%W,y:(c.i/W)|0})}
  }else{
    const nObj=esc==='pais'?Math.round(P.pueblos*1.8):esc==='comarca'?Math.max(2,Math.round(P.pueblos*.7)):P.pueblos;
    minD=Math.sqrt(landN/nObj)*.62;
    for(let pass=0;pass<6&&towns.length<nObj;pass++){
      for(const c of cand){if(towns.length>=nObj)break;const x=c.i%W,y=(c.i/W)|0;
        if(towns.some(t=>Math.hypot(t.x-x,t.y-y)<minD))continue;towns.push({...c,x,y})}
      minD*=.8}
  }
  // el lugar principal: bien puesto y hacia el centro del mapa, nunca pegado al borde
  const margen=t=>Math.min(t.x/W,1-t.x/W,t.y/H,1-t.y/H);
  if(esc!=='lugar'&&towns.length>1){let b=0,bs=-1e9;towns.forEach((t,k)=>{const s=t.s-1.1*Math.hypot(t.x/W-.5,(t.y/H-.5)*H/W)-(margen(t)<.1?1.5:0);if(s>bs){bs=s;b=k}});if(b)towns.unshift(towns.splice(b,1)[0])}
  // tipos y población según la escala (rangos de la Guía del DM, iguales en todas las escalas)
  const nT=towns.length;
  towns.forEach((t,k)=>{const r=rS(),q=nT>1?k/(nT-1):0;
    if(esc==='pais'){t.tipo=k===0?'Capital':q<.25?'Ciudad':'Pueblo';t.pob=k===0?pobDe('Metrópoli',r):pobDe(t.tipo,r)}
    else if(esc==='region'){t.tipo=k===0?'Ciudad':q<=.32?'Pueblo':'Aldea';t.pob=pobDe(t.tipo,r,k===0?.75:1)}
    else if(esc==='comarca'){t.tipo=k===0?'Aldea':q<=.4?'Caserío':'Granja';t.pob=k===0?pobDe('Aldea',.3+r*.7):pobDe(t.tipo,r)}
    else{t.casas=4+P.pueblos*2;t.tipo=t.casas>24?'Aldea':'Caserío';t.pob=Math.round(t.casas*(4+r*2))}});
  // «Acercar a este lugar»: el lugar principal hereda nombre, tipo y población del mapa grande
  if(AN&&!anMano&&towns[0]&&esc!=='lugar'){const t=towns[0],tA=AN.tipo;
    if(esc==='comarca'&&/^(Ciudad|Capital|Metrópoli|Pueblo)$/.test(tA)){t.tipo=tA==='Pueblo'?'Pueblo':'Ciudad';t.tipoTxt=tA==='Pueblo'?undefined:tA}
    else if(esc==='comarca'&&/^(Caserío|Granja)$/.test(tA))t.tipo='Caserío';
    else if(esc==='region'&&/^(Capital|Metrópoli)$/.test(tA))t.tipo='Capital';
    if(AN.pob>0)t.pob=AN.pob}

  // reinos (escala país): crecen desde sus capitales; montañas y ríos frenan la expansión
  let estados=null;
  const rN=rngOf(P.seed,'nombres'),nom=crearNombrador(P.seed,rN);
  let centros=towns.length?[towns[0]]:[];
  const kC=esc==='pais'?clamp(Math.round(nT/7),2,6):clamp(Math.round(nT/5),1,3);
  const lejosDe=(cs,t)=>Math.min(...cs.map(c=>Math.hypot(c.x-t.x,c.y-t.y)));
  while(centros.length<kC&&centros.length<nT){let best=null,bd=-1;
    for(const t of towns){if(centros.includes(t))continue;const d=lejosDe(centros,t)*(margen(t)<.08?.55:1);if(d>bd){bd=d;best=t}}centros.push(best)}
  const crecer=(cs)=>{const st=new Int8Array(N).fill(-1),g=new Float32Array(N).fill(Infinity),clo=new Uint8Array(N),h=new Heap();
    cs.forEach((c,j)=>{g[c.i]=0;st[c.i]=j;h.push(c.i,0)});
    while(h.size){const c=h.pop();if(clo[c])continue;clo[c]=1;const x=c%W,y=(c/W)|0;
      for(let k=0;k<8;k++){const X=x+DX[k],Y=y+DY[k];if(X<0||Y<0||X>=W||Y>=H)continue;const n=Y*W+X;if(!land(n)||clo[n])continue;
        const ng=g[c]+(1+E[n]*10+(isR[n]?2:0))*DD[k];if(ng<g[n]){g[n]=ng;st[n]=st[c];h.push(n,ng)}}}
    for(let i=0;i<N;i++)if(land(i)&&st[i]<0){let b=0,bd=1e9;cs.forEach((c,j)=>{const d=Math.hypot(c.x-i%W,c.y-((i/W)|0));if(d<bd){bd=d;b=j}});st[i]=b}
    return st};
  if(esc==='pais'&&centros.length>1){
    let st=crecer(centros);
    // la capital es un buen lugar cerca del centro de su reino, no un puerto en el borde del mapa
    for(let it=0;it<3;it++){
      const nuevos=centros.map((c,j)=>{let sx=0,sy=0,n=0;for(let i=0;i<N;i++)if(st[i]===j){sx+=i%W;sy+=(i/W)|0;n++}
        if(!n)return c;sx/=n;sy/=n;const R=Math.max(8,Math.sqrt(n/Math.PI));let b=c,bs=-1e9;
        for(const t of towns){if(st[t.i]!==j||(t!==c&&centros.includes(t)))continue;const sc=t.s-1.4*Math.hypot(t.x-sx,t.y-sy)/R-(margen(t)<.08?2:0);if(sc>bs){bs=sc;b=t}}return b});
      if(nuevos.every((c,j)=>c===centros[j]))break;centros=nuevos;st=crecer(centros)}
    estados={st,lista:centros.map((c,j)=>({j,cap:c,celdas:0}))};
    for(let i=0;i<N;i++)if(st[i]>=0)estados.lista[st[i]].celdas++;
    // la mayor ciudad es la capital del reino más grande
    const orden=[...estados.lista].sort((a,b)=>b.celdas-a.celdas),mayor=orden[0],viejo=towns[0];
    towns.splice(towns.indexOf(mayor.cap),1);towns.unshift(mayor.cap);
    orden.forEach((e,k)=>{e.rango=orden.length>1?k/(orden.length-1):0;const c=e.cap;c.tipo='Capital';c.pob=e===mayor?pobDe('Metrópoli',.35+.65*rS()):pobDe('Capital',.25+.75*(1-e.rango)*(.7+.3*rS()))});
    if(viejo!==mayor.cap&&!centros.includes(viejo)){viejo.tipo='Ciudad';viejo.pob=pobDe('Ciudad',.6+.4*rS())}
    centros=[mayor.cap,...centros.filter(c=>c!==mayor.cap)];estados.lista.sort((a,b)=>(a===mayor?-1:b===mayor?1:0));
    st=crecer(centros);estados.st=st;estados.lista.forEach((e,j)=>{e.j=j;e.celdas=0});for(let i=0;i<N;i++)if(st[i]>=0)estados.lista[st[i]].celdas++;
  }
  // lenguas por zonas fijas de la semilla (no dependen de dónde caen los pueblos): retocar el terreno no cambia el idioma de cada zona
  const lenguas=[];const pool=AMB.lenguas||Object.keys(LENGUAS);
  const rZ=rngOf(P.seed,'culturas'),zonasC=Array.from({length:esc==='pais'?5:esc==='region'?3:2},()=>({x:(.1+.8*rZ())*W,y:(.1+.8*rZ())*H}));
  const zonaDe=(x,y)=>{let b=0,bd=1e9;zonasC.forEach((c,j)=>{const d=Math.hypot(c.x-x,c.y-y);if(d<bd){bd=d;b=j}});return b};
  const zAncla=AN&&towns[0]&&(LENGUAS[AN.lengua]||LENGUAS_EXTRA[AN.lengua])?zonaDe(towns[0].x,towns[0].y):-1;
  zonasC.forEach((c,j)=>{if(j===zAncla){lenguas.push(AN.lengua);return}
    const ci=Math.floor(c.y)*W+Math.floor(c.x);let opts=pool.filter(p=>!lenguas.includes(p));
    if(T[ci]<.62)opts=opts.filter(p=>p!=='desertica');if(Math.max(0,E[ci])<.3&&P.mont<60)opts=opts.filter(p=>p!=='enana');
    if(!opts.length)opts=pool.filter(p=>p!=='desertica'||T[ci]>=.62);if(!opts.length)opts=pool;lenguas.push(hpick(opts,P.seed,esc+'|lengua|'+j))});
  // en el país, cada reino habla la lengua de la zona de su capital
  const culturaDe=(x,y)=>{if(estados){const s=estados.st[y*W+x];if(s>=0){const c=estados.lista[s].cap;return zonaDe(c.x,c.y)}}return zonaDe(x,y)};
  const lenguaK=(x,y)=>lenguas[culturaDe(x,y)]||pool[0];
  const lenguaEn=(x,y)=>LG(lenguaK(x,y));
  // con ancla, el lugar principal se llama como en el mapa grande (se reserva primero para que nadie más lo use)
  for(const t of towns){t.cult=culturaDe(t.x,t.y);const lk=lenguaK(t.x,t.y);t.lenguaK=lk;t.lengua=LG(lk).n;
    t.nombre=t===towns[0]&&AN&&!anMano?AN.nombre:nom(LG(lk),esc+'|t|'+zona(t.x,t.y))}
  const nomEn=(x,y,clave)=>nom(lenguaEn(x,y),esc+'|'+clave+'|'+zona(x,y));
  if(estados){const mayor=estados.lista[0];
    const pre=volc?[['Archiducado de ','Dominio de '],['Señorío Infernal de ','Casa de ','Pacto de ','Ciudadela de ','Clan de ','Marca Ardiente de ']]:nord?[['Alto Reino de ','Reino de '],['Reino de ','Jarlazgo de ','Tierras del Jarl de ','Clan de ']]:apoc?[['Dominio de ','Imperio Caído de '],['Bastión de ','Feudo de ','Hermandad de ','Horda de ','Tierras del Señor de la Guerra de ']]:steam?[['Imperio de ','Gran Compañía de '],['República de ','Ducado de ','Liga de ','Consorcio de ','Compañía de ','Protectorado de ']]:[['Imperio de ','Reino de '],['Reino de ','Principado de ','Ducado de ','Condado de ','Marca de ','Señorío de ']];
    // el título va con el tamaño: los reinos grandes son Reino o Principado; los pequeños, Marca o Señorío
    for(const e of estados.lista){const cl0='reino|'+zona(e.cap.x,e.cap.y);
      if(e===mayor){e.nombre=(AN&&AN.reino&&esc==='pais'?'':hpick(pre[0],P.seed,cl0))+e.cap.nombre;continue}
      const l=pre[1],k=clamp(Math.round(e.rango*(l.length-1)+(rngOf(P.seed,cl0)()-.5)*2),0,l.length-1);e.nombre=l[k]+e.cap.nombre}
    // vecinos y relaciones entre reinos (material para el DM)
    const fr=new Map();for(let i=0;i<N;i++){const a=estados.st[i];if(a<0)continue;for(const n of[i+1,i+W]){if(n>=N||(n===i+1&&(i+1)%W===0))continue;const b=estados.st[n];if(b>=0&&b!==a){const k=a<b?a+','+b:b+','+a;fr.set(k,(fr.get(k)||0)+1)}}}
    const REL=['alianza','rivalidad','tregua frágil','comercio','disputa fronteriza','guerra abierta','matrimonio entre casas','desconfianza'];
    estados.lista.forEach(e=>{e.rel=[]});
    for(const [k,n] of fr){if(n<4)continue;const [a,b]=k.split(',').map(Number),ea=estados.lista[a],eb=estados.lista[b];
      let tipo=hpick(REL,P.seed,'rel|'+ea.cap.nombre+'|'+eb.cap.nombre);
      if(tipo==='alianza'&&Math.abs(ea.celdas-eb.celdas)>Math.max(ea.celdas,eb.celdas)*.6)tipo='vasallaje';
      ea.rel.push({con:eb,tipo});eb.rel.push({con:ea,tipo})}}

  // red de caminos: camino real entre los lugares importantes, senderos hacia los pequeños
  if(esc!=='lugar')unir(esc==='comarca'?[...towns,...gates]:towns);
  const importante=n=>n&&(n.gate||n.salida||n===towns[0]||/^(Capital|Ciudad|Pueblo)$/.test(n.tipo)||(esc==='comarca'&&n.tipo==='Aldea'));
  // atajos: si por la red hay que dar un rodeo de más del doble, se abre un camino directo (como mucho 4)
  if(esc!=='lugar'&&towns.length>2){const kmR=(o)=>{const g=new Float32Array(N).fill(Infinity),h=new Heap();g[o]=0;h.push(o,0);
      while(h.size){const c=h.pop(),x=c%W,y=(c/W)|0;for(let k=0;k<8;k++){const X=x+DX[k],Y=y+DY[k];if(X<0||Y<0||X>=W||Y>=H)continue;const n=Y*W+X;if(!road[n])continue;const ng=g[c]+DD[k];if(ng<g[n]){g[n]=ng;h.push(n,ng)}}}return g};
    const pares=[];for(let a=0;a<towns.length;a++){const g=kmR(towns[a].i);for(let b=a+1;b<towns.length;b++){const ta=towns[a],tb=towns[b];if(L.id[ta.i]!==L.id[tb.i])continue;const d=Math.hypot(ta.x-tb.x,ta.y-tb.y);if(d>W*.3)continue;const rd=g[tb.i];if(rd>d*2.1)pares.push({a:ta,b:tb,d,rd,q:rd/d})}}
    pares.sort((p,q)=>q.q-p.q);let hechos=0;
    for(const pr of pares){if(hechos>=4)break;const p=astar(pr.a.i,pr.b.i,'tierra');if(!p)continue;let l=0;for(let j=1;j<p.length;j++)l+=Math.hypot(p[j]%W-p[j-1]%W,((p[j]/W)|0)-((p[j-1]/W)|0));
      if(l>pr.rd*.65)continue;caminos.push(p);caminosInfo.push({a:pr.a,b:pr.b});for(const c of p)road[c]=1;hechos++}}
  // en región y país, los caminos también salen del mapa hacia las tierras vecinas
  const salidas=[];
  if(esc==='region'||esc==='pais'){
    const grandes=towns.filter(t=>t.tipo!=='Aldea'),LADOS=[['oeste',i=>i%W===0],['este',i=>i%W===W-1],['norte',i=>((i/W)|0)===0],['sur',i=>((i/W)|0)===H-1]];
    const cand2=[];
    for(const [lado,fn] of LADOS){let b=-1,bs=1e9,bt=null;
      for(let i=0;i<N;i++){if(!fn(i)||!land(i)||lake[i]||rioM[i])continue;const x=i%W,y=(i/W)|0;
        for(const t of grandes){if(L.id[t.i]!==L.id[i])continue;const d=Math.hypot(t.x-x,t.y-y)+E[i]*40;if(d<bs){bs=d;b=i;bt=t}}}
      if(b>=0)cand2.push({lado,i:b,d:bs,t:bt})}
    cand2.sort((a,b)=>a.d-b.d);
    const nS=esc==='pais'?3:2+(hpick([0,1],P.seed,'salidas'));
    for(const c of cand2.slice(0,nS)){if(c.d>W*.42)continue;const p=astar(c.i,c.t.i,'tierra');if(!p)continue;p.reverse();
      const nodo={i:c.i,x:c.i%W,y:(c.i/W)|0,salida:c.lado};caminos.push(p);caminosInfo.push({a:c.t,b:nodo,salida:c.lado});for(const q of p)road[q]=1;salidas.push({...nodo,desde:c.t})}}
  const caminosTipo=caminosInfo.map(ci=>importante(ci.a)&&importante(ci.b)?'real':'sendero');
  if(esc==='pais'||esc==='region'){
    const grupos=new Map();towns.forEach((t,j)=>{const g=L.id[t.i];if(!grupos.has(g))grupos.set(g,[]);grupos.get(g).push(j)});
    const puertos=[];for(const g of grupos.values()){const pj=g.find(j=>towns[j].port);if(pj!==undefined)puertos.push(pj)}
    if(puertos.length>1){
      const mar=j=>{const t=towns[j];for(let k=0;k<8;k++){const n=(t.y+DY[k])*W+t.x+DX[k];if(ocean[n])return n}return -1};
      const inT=new Set([puertos[0]]);
      while(inT.size<puertos.length){let best=null,bd=1e9;
        for(const a of inT)for(const b of puertos){if(inT.has(b))continue;const d=Math.hypot(towns[a].x-towns[b].x,towns[a].y-towns[b].y);if(d<bd){bd=d;best=[a,b]}}
        inT.add(best[1]);const sa=mar(best[0]),sb=mar(best[1]);
        if(sa>=0&&sb>=0){const p=astar(sa,sb,'mar');if(p)rutas.push([towns[best[0]].i,...p,towns[best[1]].i])}}}
  }
  // distancias por el camino desde el lugar principal (en días u horas a pie)
  const kmCel=P.km/W;
  if(towns.length&&esc!=='lugar'){const g=new Float32Array(N).fill(Infinity),h=new Heap(),o=towns[0].i;g[o]=0;h.push(o,0);
    while(h.size){const c=h.pop(),x=c%W,y=(c/W)|0;for(let k=0;k<8;k++){const X=x+DX[k],Y=y+DY[k];if(X<0||Y<0||X>=W||Y>=H)continue;const n=Y*W+X;if(!road[n])continue;const ng=g[c]+DD[k]*kmCel;if(ng<g[n]){g[n]=ng;h.push(n,ng)}}}
    for(const t of towns){if(t===towns[0])continue;const recta=Math.hypot(t.x-towns[0].x,t.y-towns[0].y)*kmCel;
      if(Number.isFinite(g[t.i])){t.km=g[t.i];t.viaje='a '+fmtViaje(t.km)+' de '+towns[0].nombre+' por el camino'}
      else{t.km=recta*1.3;t.viaje=(L.id[t.i]!==L.id[towns[0].i]?'a '+fmtViaje(recta)+' de '+towns[0].nombre+' por mar':'a '+fmtViaje(recta*1.3)+' de '+towns[0].nombre+' campo a través')}}
    for(const s0 of salidas)s0.km=Number.isFinite(g[s0.i])?g[s0.i]:0}
  // los caminos que llegan al borde siguen fuera del mapa (no se cortan en seco)
  const caminosPx=caminos.map((p,k)=>{const q=chaikin(p.map(i=>({x:px(i)+jit(i+5,SX*.4),y:py(i)+jit(i+9,SY*.4),w:1})),3);const ci=caminosInfo[k];
    if(ci&&(ci.salida||(ci.b&&ci.b.gate)||(ci.a&&ci.a.gate))&&q.length>3){const fin=ci.a&&ci.a.gate?0:q.length-1,a=q[fin],b=q[fin?fin-3:3],l=Math.hypot(a.x-b.x,a.y-b.y)||1,e={x:a.x+(a.x-b.x)/l*40,y:a.y+(a.y-b.y)/l*40,w:1};if(fin)q.push(e);else q.unshift(e)}
    return q});
  const roadPx=esc==='pais'?1.6:Math.max(2.2,5/mpp);

  // puentes donde un camino cruza un río
  const puentes=[];
  if(esc!=='pais')caminos.forEach((p,pi)=>{const pts=caminosPx[pi],n=p.length;let k=0;
    while(k<n){if(isR[p[k]]||rioM[p[k]]){const s0=k;let mw=0;while(k<n&&(isR[p[k]]||rioM[p[k]])){mw=Math.max(mw,rwC[p[k]]);k++}
        const ia=Math.max(0,s0-1),ib=Math.min(n-1,k),ma=Math.round(ia*(pts.length-1)/Math.max(1,n-1)),mb=Math.round(ib*(pts.length-1)/Math.max(1,n-1));
        const a=pts[ma],b=pts[mb];if(a&&b&&Math.hypot(b.x-a.x,b.y-a.y)>2)puentes.push({x0:a.x,y0:a.y,x1:b.x,y1:b.y,cel:p[Math.floor((s0+k)/2)]})}
      else k++}});

  // casas, campos y lugares especiales (escalas locales)
  const casas=[],campos=[],especiales=[];
  if(local&&towns.length){
    const rHas=new Uint8Array(N),rAng=new Float32Array(N);
    for(const p of caminos)for(let k=0;k<p.length;k++){const a=p[Math.max(0,k-2)],b=p[Math.min(p.length-1,k+2)];rAng[p[k]]=Math.atan2(((b/W)|0)-((a/W)|0),(b%W)-(a%W));rHas[p[k]]=1}
    const angCerca=(X,Y,rad)=>{const x=Math.floor(X/SX),y=Math.floor(Y/SY);let best=null,bd=1e9;for(let j=-rad;j<=rad;j++)for(let k=-rad;k<=rad;k++){const XX=x+k,YY=y+j;if(XX<0||YY<0||XX>=W||YY>=H)continue;const n=YY*W+XX;if(rHas[n]){const d=k*k+j*j;if(d<bd){bd=d;best=rAng[n]}}}return best};
    const celda=(X,Y)=>{const x=Math.floor(X/SX),y=Math.floor(Y/SY);return(x<1||y<1||x>=W-1||y>=H-1)?-1:y*W+x};
    const seco=(X,Y,conCamino)=>{const i=celda(X,Y);return i>=0&&E[i]>.002&&!rioM[i]&&!lake[i]&&!ocean[i]&&(conCamino||!road[i])};
    const choca=(X,Y,r)=>casas.some(c=>Math.hypot(c.x-X,c.y-Y)<r+c.r)||campos.some(c=>Math.hypot(c.x-X,c.y-Y)<r+c.r*.55);
    const dimCasa=(k=1)=>{const w2=Math.max(4.6,(9+rS()*6)/mpp)*k,h2=Math.max(3.3,(6+rS()*3)/mpp)*k;return{w:w2,h:h2,r:Math.max(w2,h2)*.62+Math.max(1,2/mpp)}};
    const poner=(X,Y,ang,tipo,k)=>{const d=dimCasa(k);if(!seco(X,Y,false)||!seco(X+Math.cos(ang)*d.w/2,Y+Math.sin(ang)*d.w/2,false)||choca(X,Y,d.r))return null;const c={x:X,y:Y,ang,...d,tipo};casas.push(c);return c};
    for(const t of towns){
      const X0=px(t.i),Y0=py(t.i);
      const n=esc==='lugar'?t.casas:t.tipo==='Ciudad'?130:t.tipo==='Pueblo'?clamp(Math.round(t.pob/30),40,95):t.tipo==='Aldea'?clamp(Math.round(t.pob/6),6,40):t.tipo==='Caserío'?clamp(Math.round(t.pob/6),3,12):2;
      const R=Math.max(8,Math.sqrt(n)*(t.tipo==='Ciudad'?22:30)/mpp);t.R=R;
      if(esc==='comarca'&&n>=6)t.casco={x:X0,y:Y0,R:R*1.05,muralla:t.tipo==='Ciudad'};
      let hechas=0;
      if(esc==='lugar'&&caminosPx.length){
        const pts=caminosPx[0];const paso=Math.max(4,14/mpp);let acu=0,lado=1;
        for(let k=1;k<pts.length&&hechas<n;k++){const a=pts[k-1],b=pts[k];acu+=Math.hypot(b.x-a.x,b.y-a.y);if(acu<paso)continue;acu=0;
          if(Math.hypot(b.x-X0,b.y-Y0)>R*1.25)continue;const ang=Math.atan2(b.y-a.y,b.x-a.x);lado=-lado;if(rS()<.22)continue;
          const d0=roadPx/2+Math.max(2,4/mpp)+Math.max(2.6,7/mpp)/2;
          if(poner(b.x-Math.sin(ang)*d0*lado,b.y+Math.cos(ang)*d0*lado,ang,'casa',1))hechas++}}
      for(let tries=0;tries<n*40&&hechas<n;tries++){const a=rS()*Math.PI*2,rr=R*Math.sqrt(rS())*(esc==='lugar'?1.4:1);const X=X0+Math.cos(a)*rr,Y=Y0+Math.sin(a)*rr;
        const ang=angCerca(X,Y,3);if(poner(X,Y,(ang===null?rS()*Math.PI:ang)+(rS()-.5)*.25,'casa',1))hechas++}
      // campos de cultivo alrededor
      const nf=esc==='lugar'?6+Math.round(P.pueblos/3):t.tipo==='Aldea'?9:t.tipo==='Caserío'?5:3;let fc=0;
      for(let tries=0;tries<nf*40&&fc<nf;tries++){const fw=Math.max(5,(70+rS()*140)/mpp),fh=Math.max(4,(40+rS()*80)/mpp),rr=Math.max(fw,fh)*.62;
        const a=rS()*Math.PI*2,dd=R*1.1+rr+rS()*R*1.8;const X=X0+Math.cos(a)*dd,Y=Y0+Math.sin(a)*dd;
        const i=celda(X,Y);if(i<0||![3,4,9,5,10].includes(B[i])||((B[i]===5||B[i]===10)&&rS()<.6))continue;
        const ang=angCerca(X,Y,4),an=(ang===null?Math.floor(rS()*4)*Math.PI/2+(rS()-.5)*.4:ang+(rS()-.5)*.2);
        const ca=Math.cos(an),sa=Math.sin(an);let ok=true;
        for(const [u,v] of[[0,0],[.5,.5],[-.5,.5],[.5,-.5],[-.5,-.5]]){const XX=X+ca*u*fw-sa*v*fh,YY=Y+sa*u*fw+ca*v*fh;if(!seco(XX,YY,false)){ok=false;break}}
        if(!ok||campos.some(c=>Math.hypot(c.x-X,c.y-Y)<(rr+c.r)*.82)||casas.some(c=>Math.hypot(c.x-X,c.y-Y)<rr*.75+c.r))continue;
        campos.push({x:X,y:Y,w:fw,h:fh,ang:an,r:rr,col:Math.floor(rS()*4)});fc++}
    }
    const t0n=towns[0],X0=px(t0n.i),Y0=py(t0n.i),R0=t0n.R;
    // posada junto al camino y molino junto al río
    if(caminosPx.length&&esc==='lugar'){let best=null,bd=1e9;
      const ref=puentes.length?{x:(puentes[0].x0+puentes[0].x1)/2,y:(puentes[0].y0+puentes[0].y1)/2}:{x:X0,y:Y0};
      for(const p of caminosPx[0]){const d=Math.hypot(p.x-ref.x,p.y-ref.y);if(d<bd&&d>Math.max(14,20/mpp)){bd=d;best=p}}
      if(best){for(let k=0;k<12;k++){const a=rS()*Math.PI*2,dd=roadPx/2+Math.max(6,12/mpp);const c=poner(best.x+Math.cos(a)*dd,best.y+Math.sin(a)*dd,rS()*Math.PI,'posada',1.7);
        if(c){especiales.push({tipo:nord?'Salón':apoc?'Refugio':steam?'Taberna':'Posada',nombre:steam?'Taberna '+pick(TABERNAS,rN):nord?'Salón '+pick(['del Cuervo','del Lobo','del Hidromiel','del Oso','de la Runa','del Vado'],rN):apoc?'Refugio '+pick(['del Puente','de la Ceniza','del Último Fuego','de los Huesos','del Cuervo'],rN):'Posada '+pick(['del Puente','del Vado','del Camino','de la Encrucijada','del Cuervo','del Jabalí'],rN),x:c.x,y:c.y,rasgos:'junto al camino'});break}}}}
    if(!volc&&(towns.some(t=>t.riv)||esc==='lugar')){let best=-1,bd=1e9;
      for(let i=0;i<N;i++){if(rioM[i]||!land(i)||road[i]||!adj(i,n=>rioM[n]))continue;const d=Math.hypot(px(i)-X0,py(i)-Y0);if(d<bd&&d>R0*.4&&d<R0*3.5){bd=d;best=i}}
      if(best>=0){const c=poner(px(best),py(best),rS()*Math.PI,'molino',1.4);if(c)especiales.push({tipo:'Molino',nombre:(steam?'Molino de vapor de ':'Molino de ')+t0n.nombre,x:c.x,y:c.y,rasgos:'a orillas del río'})}}
    if(esc==='comarca'&&gates.length&&caminosPx.length){const pts=caminosPx[0],p=pts[Math.floor(pts.length*.3)];
      for(let k=0;k<12;k++){const a=rS()*Math.PI*2,c=poner(p.x+Math.cos(a)*(roadPx+5),p.y+Math.sin(a)*(roadPx+5),rS()*Math.PI,'posada',1.5);
        if(c){especiales.push({tipo:nord?'Salón':apoc?'Refugio':steam||volc?'Taberna':'Posada',nombre:volc?'Taberna '+hpick(TABERNAS_VOLC,P.seed,'posada'):steam?'Taberna '+hpick(TABERNAS,P.seed,'posada'):nord?'Salón '+hpick(['del Camino','del Jarl','del Cuervo','del Oso','de la Loba'],P.seed,'posada'):apoc?'Refugio '+hpick(['del Camino','de la Ceniza','del Último Fuego','de la Loba'],P.seed,'posada'):'Posada '+hpick(['del Camino','del Cuervo','del Jabalí','de la Loba','del Caminante','de la Herradura'],P.seed,'posada'),x:c.x,y:c.y,rasgos:'en el camino real'});break}}}
  }

  let sitioAncla=null;
  if(anMano){let b=null,bs=1e9;for(const c of cand){const x=c.i%W,y=(c.i/W)|0;if(road[c.i]||towns.some(t=>Math.hypot(t.x-x,t.y-y)<10))continue;let mojado=false;for(let j=-3;j<=3&&!mojado;j++)for(let k=-3;k<=3;k++){const X=x+k,Y=y+j;if(X>=0&&Y>=0&&X<W&&Y<H&&(rioM[Y*W+X]||lake[Y*W+X]||ocean[Y*W+X])){mojado=true;break}}if(mojado)continue;const sc=Math.hypot(x-W/2,(y-H/2)*1.3)-c.s*12;if(sc<bs){bs=sc;b=c.i}}
    if(b!=null)sitioAncla={x:px(b),y:py(b)}}
  // ruinas y lugares olvidados
  const ruinas=[];
  const nR=esc==='pais'?2+Math.floor(rS()*4):esc==='region'?1+Math.floor(rS()*3):esc==='comarca'?1+Math.floor(rS()*2):(rS()<.6?1:0);
  const tiposR=volc?(local?['Fisura','Cráter','Forja abandonada','Portal de fuego']:['Fisura','Cráter','Portal de fuego','Forja abandonada']):nord?(local?['Túmulo','Piedra rúnica','Hof','Fortín']:['Túmulo','Piedra rúnica','Fortín','Hof']):apoc?(local?['Ruinas','Cráter','Torre','Osario']:['Ruinas','Cráter','Fuerte','Torre']):steam?(local?['Fábrica','Mina','Torre de amarre','Fundición']:['Fábrica','Mina','Fundición','Torre de amarre']):local?['Ruinas','Túmulo','Santuario','Torre']:['Ruinas','Torre','Fuerte','Santuario'];
  const NOMR={Ruinas:'Ruinas de ',Torre:'Torre de ',Fuerte:'Fuerte ',Túmulo:'Túmulo de ',Santuario:'Santuario de ','Piedra rúnica':'Piedra rúnica de ',Hof:'Hof de ',Fortín:'Fortín de ',Cráter:'Cráter de ',Osario:'Osario de ',Fábrica:'Fábrica de ',Mina:'Mina de ',Fundición:'Fundición de ','Torre de amarre':'Torre de amarre de ',Fisura:'Fisura de ','Forja abandonada':'Forja abandonada de ','Portal de fuego':'Portal de fuego de '};
  const md=local?18:minD;
  const rc=cand.filter(c=>E[c.i]>.03&&!road[c.i]).map(c=>({...c,r:rS()+(B[c.i]===5||B[c.i]===2||E[c.i]>.3?.4:0)})).sort((a,b)=>b.r-a.r);
  for(const c of rc){if(ruinas.length>=nR)break;const x=c.i%W,y=(c.i/W)|0;
    if(towns.some(t=>Math.hypot(t.x-x,t.y-y)<md*.9)||ruinas.some(t=>Math.hypot(t.x-x,t.y-y)<md*1.5)||casas.some(h=>Math.hypot(h.x-px(c.i),h.y-py(c.i))<30))continue;
    const tipo=hpick(tiposR,P.seed,esc+'|ruina|'+zona(x,y)),base=nomEn(x,y,'ruina');
    const cerca=[...towns].sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
    ruinas.push({i:c.i,x,y,tipo,nombre:NOMR[tipo]+base,viaje:cerca?'a '+fmtViaje(Math.hypot(cerca.x-x,cerca.y-y)*kmCel*1.3)+' de '+cerca.nombre+', campo a través':''})}

  // pasos de montaña: donde un camino cruza la sierra (región y país)
  if(esc==='region'||esc==='pais'){const pasos=[];
    caminos.forEach((p,k)=>{let b=-1,be=.33;for(const c of p)if(E[c]>be){be=E[c];b=c}if(b<0)return;const x=b%W,y=(b/W)|0;
      if(pasos.some(q=>Math.hypot(q.x-x,q.y-y)<30)||towns.some(t=>Math.hypot(t.x-x,t.y-y)<10))return;pasos.push({x,y,i:b,k})});
    pasos.sort((a,b)=>E[b.i]-E[a.i]).slice(0,2).forEach(q=>{const nm='Paso de '+nomEn(q.x,q.y,'paso');especiales.push({tipo:'Paso de montaña',nombre:nm,x:px(q.i),y:py(q.i),i:q.i,rasgos:caminosTipo[q.k]==='real'?'el camino real cruza la sierra':'un sendero cruza la sierra',pasoMonte:true})})}

  // rasgos geográficos con nombre
  const rasgos=[];
  const centroDe=(cells)=>{let sx=0,sy=0;for(const c of cells){sx+=c%W;sy+=(c/W)|0}sx/=cells.length;sy/=cells.length;let b=cells[0],bd=1e9;for(const c of cells){const d=Math.hypot(c%W-sx,((c/W)|0)-sy);if(d<bd){bd=d;b=c}}return b};
  const grupoCeldas=(mask,minSz)=>{const C=comp(mask),out=new Map();for(let i=0;i<N;i++){const c=C.id[i];if(c>=0&&C.sizes[c]>=minSz){if(!out.has(c))out.set(c,[]);out.get(c).push(i)}}return[...out.values()].sort((a,b)=>b.length-a.length)};
  const dist=new Float32Array(N);for(let i=0;i<N;i++)dist[i]=land(i)?0:1e6;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(x>0)dist[i]=Math.min(dist[i],dist[i-1]+1);if(y>0){dist[i]=Math.min(dist[i],dist[i-W]+1);if(x>0)dist[i]=Math.min(dist[i],dist[i-W-1]+1.414);if(x<W-1)dist[i]=Math.min(dist[i],dist[i-W+1]+1.414)}}
  for(let y=H-1;y>=0;y--)for(let x=W-1;x>=0;x--){const i=y*W+x;if(x<W-1)dist[i]=Math.min(dist[i],dist[i+1]+1);if(y<H-1){dist[i]=Math.min(dist[i],dist[i+W]+1);if(x<W-1)dist[i]=Math.min(dist[i],dist[i+W+1]+1.414);if(x>0)dist[i]=Math.min(dist[i],dist[i+W-1]+1.414)}}
  const cx=i=>i%W,cy=i=>(i/W)|0;
  {let b=-1,bd=0;for(let i=0;i<N;i++){const x=i%W,y=(i/W)|0;if(ocean[i]&&dist[i]>bd&&x>30&&x<W-30&&y>20&&y<H-20){bd=dist[i];b=i}}
    if(b>=0&&bd>8){const pre=volc?(local?'Bahía de Lava de ':esc==='pais'?'Océano de Magma de ':'Mar de Fuego de '):nord&&local?'Fiordo de ':apoc?(local?'Aguas Negras de ':'Mar Muerto de '):esc==='lugar'?'Ensenada de ':esc==='comarca'?'Bahía de ':P.forma==='archi'?'Mar de las Islas de ':esc==='pais'?'Océano de ':'Mar de ';rasgos.push({tipo:'mar',i:b,txt:pre+nomEn(cx(b),cy(b),'mar'),k:'mar'})}}
  // lagos: «Mar interior» solo para los enormes (más de 2500 km²); en la comarca, laguna si es pequeño
  grupoCeldas(i=>lake[i]===1,22).slice(0,2).forEach(c=>{const i=centroDe(c),km2=c.length*cellA,base=nomEn(cx(i),cy(i),'lago');
    const txt=volc?(km2>2500?'Mar de Magma de ':km2<(local?.3:15)?'Charca de Lava de ':'Lago de Lava de ')+base:apoc?(km2>2500?'Mar Muerto de ':km2>(local?.3:30)?'Lago Muerto de ':'Charca Negra de ')+base:km2>2500?'Mar interior de '+base:km2<(local?.3:15)?'Laguna de '+base:'Lago '+base;
    rasgos.push({tipo:'lago',i,txt,k:'agua',km2})});
  const preM=volc?(local?['Lomas de Ceniza de ','Peñas de Basalto de ','Cono de ']:['Volcanes de ','Picos Ardientes de ','Cordillera de Ceniza de ','Montes de Fuego de ']):steam?(local?['Lomas del Carbón de ','Peñas de ','Cerro del Hierro de ']:['Montes del Hierro de ','Sierra del Carbón de ','Cordillera de ']):apoc?(local?['Lomas Quemadas de ','Peñas Rotas de ']:['Cumbres Rotas de ','Montes Quemados de ','Picos de Ceniza de ']):nord?(local?['Lomas de ','Peñas de ','Altos de ']:['Montes ','Cumbres de ','Picos Helados de ','Cordillera de ']):esc==='lugar'?['Cerro ','Loma de ','Peñas de ']:esc==='comarca'?['Lomas de ','Peñas de ','Altos de ']:['Montes ','Picos de ','Cordillera de ','Sierra de '];
  grupoCeldas(i=>E[i]>.36,30).slice(0,esc==='pais'?3:2).forEach(c=>{const i=centroDe(c);rasgos.push({tipo:'montes',i,txt:hpick(preM,P.seed,esc+'|montes|'+zona(cx(i),cy(i)))+nomEn(cx(i),cy(i),'montes'),k:'monte'})});
  const familias=volc?[{f:b=>b===5||b===6||b===2||b===10||b===11,n:['Bosque Calcinado de ','Tocones de '],min:110,max:1},{f:b=>b===8||b===9,n:['Llanos de Ceniza de ','Dunas de Ceniza de '],min:60,max:1},{f:b=>b===3||b===4,n:['Campos de Obsidiana de ','Basaltos de '],min:180,max:2},{f:b=>b===7,n:['Pozas de Azufre de '],min:35,max:1},{f:b=>b===1||b===0||b===12,n:['Páramo de Escoria de '],min:80,max:1}]
    :apoc?[{f:b=>b===5||b===6,n:['Bosque Muerto de ','Arboleda Seca de '],min:110,max:2},{f:b=>b===2,n:['Pinares Secos de '],min:110,max:1},{f:b=>b===10||b===11,n:['Espesura Marchita de '],min:110,max:1},{f:b=>b===8,n:['Yermo de ','Páramo de Ceniza de '],min:60,max:1},{f:b=>b===7,n:['Ciénaga Pútrida de '],min:35,max:1},{f:b=>b===3||b===4||b===9,n:['Llanos Calcinados de ','Páramo de '],min:260,max:1}]
    :nord?[{f:b=>b===5||b===6,n:['Bosque de ','Fronda de '],min:110,max:2},{f:b=>b===2,n:['Taiga de ','Pinares de '],min:110,max:2},{f:b=>b===1,n:['Tundra de ','Brezales de '],min:80,max:1},{f:b=>b===0,n:['Glaciar de ','Hielos de '],min:60,max:1},{f:b=>b===7,n:['Turberas de '],min:35,max:1},{f:b=>b===3||b===4||b===9,n:['Páramos de ','Brezales de '],min:260,max:1}]
    :[{f:b=>b===5||b===6,n:local?['Bosque de ','Arboleda de ']:['Bosque de ','Fronda de '],min:110,max:2},{f:b=>b===2,n:['Taiga de ','Pinares de '],min:110,max:1},{f:b=>b===10||b===11,n:['Selva de ','Espesura de '],min:110,max:1},{f:b=>b===8,n:['Desierto de ','Arenas de '],min:60,max:1},{f:b=>b===7,n:['Ciénagas de ','Marjal de '],min:35,max:1},{f:b=>b===3||b===4||b===9,n:local?['Prado de ','Campos de ']:['Llanos de ','Praderas de '],min:260,max:1}];
  for(const fa of familias)grupoCeldas(i=>land(i)&&fa.f(B[i]),fa.min).slice(0,fa.max).forEach(c=>{const i=centroDe(c);rasgos.push({tipo:'region',i,txt:hpick(fa.n,P.seed,esc+'|reg|'+zona(cx(i),cy(i)))+nomEn(cx(i),cy(i),'reg'),k:'region'})});
  // ríos con nombre: el que entra por el valle primero; con ancla, el río del mapa grande conserva su nombre
  const riosN=[...rios].filter(r=>r.path.length>28).sort((a,b)=>(b.entra?1e9:0)+b.mxA-(a.entra?1e9:0)-a.mxA).slice(0,esc==='pais'?3:2);
  riosN.forEach((r,k)=>{const f=r.path[r.path.length-1];r.nombre=k===0&&AN&&AN.rio&&(r.entra||!valle)?AN.rio:(volc?'Río de Lava ':'Río ')+nomEn(cx(f),cy(f),'rio')});
  if(puentes.length&&local){const pb=puentes[0];pb.nombre='Puente de '+(towns[0]?towns[0].nombre:nomEn(cx(pb.cel),cy(pb.cel),'puente'));
    especiales.unshift({tipo:'Puente',nombre:pb.nombre,x:(pb.x0+pb.x1)/2,y:(pb.y0+pb.y1)/2,rasgos:riosN[0]?'sobre el '+riosN[0].nombre:'sobre el río',puente:true})}
  for(const t of towns){const rs=[];if(t===towns[0]&&esc!=='lugar')rs.push(esc==='pais'?'capital '+delDe(estados?estados.lista[0].nombre:'reino'):esc==='region'?(AN&&AN.reino?(/^(Capital|Metrópoli)$/.test(AN.tipo)?'capital '+delDe(AN.reino):enEl(AN.reino)):'capital'):'el lugar más grande de la comarca');
    else if(estados&&t.tipo==='Capital')rs.push('capital '+delDe(estados.lista[estados.st[t.i]].nombre));
    else if(estados)rs.push(enEl(estados.lista[estados.st[t.i]].nombre));
    if(t.port)rs.push('puerto');
    if(t.riv){const rn=riosN.find(r=>r.path.some(c=>Math.abs(c%W-t.x)<=2&&Math.abs(((c/W)|0)-t.y)<=2));rs.push(rn?'a orillas del '+rn.nombre:'junto a un río')}
    if(t.lk){const lg=rasgos.filter(r=>r.tipo==='lago').sort((a,b)=>Math.hypot(a.i%W-t.x,((a.i/W)|0)-t.y)-Math.hypot(b.i%W-t.x,((b.i/W)|0)-t.y))[0];
      rs.push(lg?(/^Laguna|^Charca/.test(lg.txt)?'junto a la '+lg.txt[0].toLowerCase()+lg.txt.slice(1):/^Mar /.test(lg.txt)?'a orillas del '+lg.txt[0].toLowerCase()+lg.txt.slice(1):'a orillas del '+lg.txt.replace(/^Lago /,'lago ')):'junto a un lago')}
    if(esc==='lugar')rs.push(t.casas+' casas');
    rs.push(BIOMAS[B[t.i]]);rs.push('lengua '+t.lengua);t.rasgos=rs;
    if(steam){t.tipoTxt=t.tipo==='Pueblo'&&E[t.i]>.3?'Villa minera':TIPO_STEAM[t.tipo]||t.tipo;const q=Math.round(t.pob*1.6);t.pob=redondeaPob(q)}
    if(volc)t.tipoTxt=TIPO_VOLC[t.tipo]||t.tipo;
    if(apoc){t.tipoTxt=t===towns[0]&&esc!=='pais'?'Bastión':TIPO_APOC[t.tipo]||t.tipo;t.pob=redondeaPob(Math.max(3,Math.round(t.pob*.25)))}}
  // el título nombra algo que está en el mapa (el reino mayor, la ciudad principal o el río del valle)
  const capital=towns[0],base0=capital?capital.nombre:nomEn(W>>1,H>>1,'titulo'),tp=k=>hpick(k,P.seed,'titulo|'+esc);
  let titulo;
  if(AN&&AN.reino&&esc==='region')titulo=AN.reino;
  else if(volc){if(esc==='pais')titulo=tp(['Las Tierras Ardientes de ','El Dominio Infernal de ','Los Reinos de Ceniza de '])+base0;
    else if(esc==='region')titulo=capital?tp(['Dominio de ','Tierras Ardientes de ','Señorío de '])+base0:'Tierras de fuego';
    else titulo=(valle&&riosN[0]?'Valle del '+riosN[0].nombre:'Comarca de '+base0)}
  else if(apoc){if(esc==='pais')titulo=tp(['Las Tierras Rotas de ','Los Yermos de ','Lo que queda de '])+base0;
    else if(esc==='region')titulo=capital?tp(['Dominio de ','Yermos de ','Tierras Rotas de ','Feudo de '])+base0:'Tierras baldías';
    else titulo=(valle&&riosN[0]?'Valle Muerto del '+riosN[0].nombre:'Restos de '+base0)}
  else if(nord&&esc!=='comarca'){if(esc==='pais')titulo=tp(['Tierras del Norte de ','Los Reinos Helados de ','Los Fiordos de '])+base0;
    else titulo=capital?tp(['Jarlazgo de ','Tierras de ','Reino de '])+base0:'Tierras heladas'}
  else if(steam&&esc!=='comarca'){if(esc==='pais')titulo=tp(['El Imperio del Vapor de ','Las Tierras Industriales de ','La Confederación de '])+base0;
    else titulo=capital?tp(['Compañía de ','Distrito de ','Ducado de '])+base0:'Tierras del vapor'}
  else if(esc==='pais')titulo=(P.forma==='isla'?tp(['Isla de ','Los Reinos de ']):P.km>=800?tp(['Los Reinos de ','Tierras de ']):tp(['Tierras de ','Los Reinos de ']))+base0;
  else if(esc==='region')titulo=capital?tp(['Reino de ','Tierras de ','Marcas de ','Principado de ','Señorío de '])+base0:'Tierras salvajes';
  else if(esc==='comarca')titulo=(valle&&riosN[0]?'Valle del '+riosN[0].nombre:'Comarca de '+base0);
  else titulo=puentes.length&&especiales[0]&&especiales[0].puente?especiales[0].nombre:'Paraje de '+base0;
  if(estados)estados.lista.forEach(e=>{const cells=[];for(let i=0;i<N;i++)if(estados.st[i]===e.j)cells.push(i);e.centro=cells.length?centroDe(cells):e.cap.i});
  // ganchos de aventura (material para el DM; se pasan a la Historia como notas secretas)
  for(const t of towns)t.gancho=ganchoDe('pueblo',t.nombre,P,{bio:B[t.i],otro:(towns.find(o=>o!==t&&o.tipo!=='Granja')||{}).nombre,rio:riosN[0]&&riosN[0].nombre,amb});
  for(const r of ruinas)r.gancho=ganchoDe('ruina',r.nombre,P,{bio:B[r.i],otro:capital&&capital.nombre,amb});
  // caminos con nombre y distancia (los reales, para la tabla)
  const caminosN=[];
  if(esc==='region'||esc==='pais')caminosInfo.forEach((ci,k)=>{if(caminosTipo[k]!=='real')return;const kmC=caminos[k].reduce((s,c,j)=>j?s+Math.hypot(c%W-caminos[k][j-1]%W,((c/W)|0)-((caminos[k][j-1]/W)|0))*kmCel:0,0);
    const a=ci.a&&ci.a.nombre,b=ci.salida?'el '+ci.salida:ci.b&&ci.b.nombre;if(!a||!b)return;caminosN.push({nombre:ci.salida?'Camino de '+a+' hacia el '+ci.salida:'Camino de '+a+' a '+b,km:kmC,viaje:fmtViaje(kmC),salida:!!ci.salida})});
  // posiciones en px (para resaltar en el mapa desde la tabla)
  for(const t of towns){t.px=px(t.i);t.py=py(t.i)}for(const r of ruinas){r.px=px(r.i);r.py=py(r.i)}for(const r of rasgos){r.px=px(r.i);r.py=py(r.i)}
  for(const r of riosN){const q=r.traza[Math.floor(r.traza.length*.45)]||{x:px(r.path[0]),y:py(r.path[0])};r.px=q.x;r.py=q.y}
  if(estados)for(const e of estados.lista){e.px=px(e.centro);e.py=py(e.centro)}
  let nAgua=0;for(let i=0;i<N;i++)if(ocean[i]||lake[i])nAgua++;
  return{P,amb,esc,local,mpp,rf,trazosR,E,T,M,B,GM,ocean,lake,acc,isR,rioM,rwC,thr,rios,accMax,anchoPx,towns,caminos,caminosPx,caminosTipo,caminosN,salidas,roadPx,puentes,rutas,ruinas,casas,campos,especiales,rasgos,riosN,titulo,dist,road,estados,sitioAncla,aguaReal:Math.round(nAgua/N*100),kmCel,ms:Math.round(performance.now()-t0)};
}

/* ---------- escena de encuentro (paraje, < 1 km): vista cenital a tamaño real ---------- */
function catmull(pts,n){const out=[];for(let i=0;i<pts.length-1;i++){const p0=pts[Math.max(0,i-1)],p1=pts[i],p2=pts[i+1],p3=pts[Math.min(pts.length-1,i+2)];
  for(let k=0;k<n;k++){const t=k/n,t2=t*t,t3=t2*t;out.push({x:.5*(2*p1.x+(-p0.x+p2.x)*t+(2*p0.x-5*p1.x+4*p2.x-p3.x)*t2+(-p0.x+3*p1.x-3*p2.x+p3.x)*t3),y:.5*(2*p1.y+(-p0.y+p2.y)*t+(2*p0.y-5*p1.y+4*p2.y-p3.y)*t2+(-p0.y+3*p1.y-3*p2.y+p3.y)*t3)})}}
  out.push({...pts[pts.length-1]});return out}
function distSeg(px0,py0,ax,ay,bx,by){const dx=bx-ax,dy=by-ay,l=dx*dx+dy*dy;let t=l?((px0-ax)*dx+(py0-ay)*dy)/l:0;t=t<0?0:t>1?1:t;const x=ax+dx*t-px0,y=ay+dy*t-py0;return Math.sqrt(x*x+y*y)}
function distPoly(L,x,y){let b=1e9;for(let i=0;i<L.length-1;i++){const d=distSeg(x,y,L[i].x,L[i].y,L[i+1].x,L[i+1].y);if(d<b)b=d}return b}
const normalesDe=L=>L.map((p,i)=>{const a=L[Math.max(0,i-1)],b=L[Math.min(L.length-1,i+1)];const dx=b.x-a.x,dy=b.y-a.y,l=Math.hypot(dx,dy)||1;return{x:-dy/l,y:dx/l}});
const offsetDe=(L,N,d)=>L.map((p,i)=>({x:p.x+N[i].x*d,y:p.y+N[i].y*d}));
function enPoligono(P,x,y){let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if(((a.y>y)!==(b.y>y))&&(x<(b.x-a.x)*(y-a.y)/(b.y-a.y)+a.x))c=!c}return c}
function puntoEn(L,frac){let tot=0;const ac=[0];for(let i=1;i<L.length;i++){tot+=Math.hypot(L[i].x-L[i-1].x,L[i].y-L[i-1].y);ac.push(tot)}
  const objetivo=frac*tot;let k=1;while(k<L.length-1&&ac[k]<objetivo)k++;const a=L[k-1],b=L[k],t=(objetivo-ac[k-1])/Math.max(1e-6,ac[k]-ac[k-1]);return{x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,ang:Math.atan2(b.y-a.y,b.x-a.x),k}}
function cruces(A,B){const out=[];for(let i=0;i<A.length-1;i++){const a=A[i],b=A[i+1];for(let j=0;j<B.length-1;j++){const c=B[j],d=B[j+1];
  const den=(b.x-a.x)*(d.y-c.y)-(b.y-a.y)*(d.x-c.x);if(!den)continue;const t=((c.x-a.x)*(d.y-c.y)-(c.y-a.y)*(d.x-c.x))/den,u=((c.x-a.x)*(b.y-a.y)-(c.y-a.y)*(b.x-a.x))/den;
  if(t>=0&&t<=1&&u>=0&&u<=1)out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,ang:Math.atan2(b.y-a.y,b.x-a.x)})}}return out}
const TIPOS_ESCENA={puente:'Puente',vado:'Vado',cruce:'Encrucijada',aldea:'Aldea',claro:'Claro del bosque',orilla:'Orilla y muelle',ruinas:'Ruinas',puente_roto:'Puente roto',emboscada:'Emboscada en el camino',mazmorra:'Entrada de mazmorra',granja:'Granja con cercas',cementerio:'Cementerio',castillo:'Castillo',fuego:'Círculo de fuego'};

// Suelo rocoso de la escena (0–1) en coordenadas del paraje (u, v de 0 a 1); lo usan la generación y el dibujo
const rocosoEn=(nz2,nz3,m,u,v)=>m>.15?sstep(.3,.42,fbm(nz3,u*2.6+7,v*2.6*.5625+7,4)+.25*fbm(nz2,u*16+5,v*.5625*16,3))*clamp((m-.15)*1.6,0,1):0;
// Distancia al agua y a los caminos en una rejilla de 480×270, y máscara del mar
function rejillasEscena(aguas,caminos,orillaW,enMar){
  const LW=480,LH=270,S4=CW/LW,muestra=(Lp,n)=>{const st=Math.max(1,Math.floor(Lp.length/n));const o=[];for(let i=0;i<Lp.length;i+=st)o.push(Lp[i]);o.push(Lp[Lp.length-1]);return o};
  const aS=aguas.map(a=>({L:muestra(a.L,60),h:a.w/2+orillaW})),cS=caminos.map(c=>({L:muestra(c.L,60),h:c.w/2}));
  const dA=new Float32Array(LW*LH),dC=new Float32Array(LW*LH),mM=new Uint8Array(LW*LH);
  for(let j=0;j<LH;j++)for(let i=0;i<LW;i++){const x=(i+.5)*S4,y=(j+.5)*S4,k=j*LW+i;let a=1e9,c=1e9;for(const s of aS)a=Math.min(a,distPoly(s.L,x,y)-s.h);for(const s of cS)c=Math.min(c,distPoly(s.L,x,y)-s.h);dA[k]=a;dC[k]=c;mM[k]=enMar(x,y)?1:0}
  return{LW,LH,S4,dA,dC,mM};
}
// Mapa de combate: recorta el paraje de 100 m alrededor de su lugar principal y lo amplía al ancho pedido.
// Todo el mundo de la escena se pasa a las coordenadas nuevas (posiciones y medidas en píxeles).
function encuadrar(w,P){
  const k=KM_BASE_ESCENA/P.km,vw=CW/k,vh=CH/k,f=w.foco||{x:CW/2,y:CH/2};
  const ox=clamp(f.x-vw/2,0,CW-vw),oy=clamp(f.y-vh/2,0,CH-vh);
  const hecho=new WeakSet(),una=o=>o&&typeof o==='object'&&!hecho.has(o)&&(hecho.add(o),true);
  const pt=q=>{if(una(q)){q.x=(q.x-ox)*k;q.y=(q.y-oy)*k}};
  const linea=L=>{if(una(L))for(const q of L)pt(q)};
  const cosa=(o,largos=['R','w','d','len','largo','grosor','rioW','lado'])=>{if(!una(o))return;
    if(typeof o.x==='number'&&typeof o.y==='number'){o.x=(o.x-ox)*k;o.y=(o.y-oy)*k}
    for(const c of largos)if(typeof o[c]==='number')o[c]*=k;
    if(Array.isArray(o.pts)){if(Array.isArray(o.pts[0])){if(una(o.pts))for(const a of o.pts){a[0]*=k;a[1]*=k}}else linea(o.pts)}
    if(o.L)linea(o.L);if(o.fin)pt(o.fin);if(o.puerta)pt(o.puerta);
    if(o.roto&&typeof o.roto==='object'&&una(o.roto)){o.roto.a*=k;o.roto.b*=k}
    if(o.chim&&una(o.chim)){o.chim.u*=k;o.chim.v*=k;o.chim.R*=k}};
  for(const g of['aguas','caminos','pasos','estanques','campos','edif','extras','arboles','arbustos','juncos','matas','rocas','especiales'])for(const o of w[g]||[])cosa(o);
  for(const c of w.cercas||[])linea(c.pts);
  for(const mz of w.marismas||[])cosa(mz,['rx','ry']);
  if(w.claro)cosa(w.claro,['rx','ry']);
  if(w.plaza)cosa(w.plaza);
  if(w.castillo)cosa(w.castillo,['R','grosor','gate']);
  if(w.fuego)cosa(w.fuego,['R']);
  for(const g of[w.mar,w.lago])if(g)linea(g.pts);
  // fuera del encuadre no se dibuja nada
  const dentro=(o,mg=0)=>o.x>-mg&&o.y>-mg&&o.x<CW+mg&&o.y<CH+mg;
  for(const g of['arboles','arbustos','juncos','matas','rocas'])w[g]=w[g].filter(o=>dentro(o,(o.R||0)*1.6+20));
  w.edif=w.edif.filter(b=>dentro(b,b.R+20));
  w.especiales=w.especiales.filter(e=>dentro(e,-20));
  if(w.towns.length&&!w.plaza&&w.edif.filter(b=>b.tipo==='casa').length<2)w.towns=[];
  w.orillaW*=k;w.mpp=P.km*1000/CW;const mpp=w.mpp;w.mt=v=>v/mpp;
  Object.assign(w,rejillasEscena(w.aguas,w.caminos,w.orillaW,w.enMar));
  w.P=P;w.recorte={x:ox/CW,y:oy/CH,f:1/k};
  return w;
}
// La posada se llama según lo que hay en la escena: «del Puente» solo junto a un puente, «del Vado» junto a un vado…
function nombresPosada(tipo,nord,apoc){
  const l=nord?['del Cuervo','del Lobo','del Hidromiel','del Oso','de la Runa','del Jarl']:apoc?['de la Ceniza','del Último Fuego','de los Huesos','del Cuervo']:['del Camino','del Cuervo','del Jabalí','de la Loba','del Caminante','de la Herradura'];
  if(tipo==='puente'||tipo==='puente_roto')l.push(...(apoc?['del Puente','del Puente']:['del Puente','del Puente','del Pontón']));
  else if(tipo==='vado')l.push('del Vado','del Vado','de las Piedras');
  else if(tipo==='cruce')l.push(...(apoc?['del Cruce']:['de la Encrucijada','de la Encrucijada','de los Cuatro Vientos']));
  else if(tipo==='orilla')l.push('del Barquero','del Barquero','de la Red');
  return l}
function generarEscena(P0){
  // En una escena de 100–300 m, «Isla» no convierte el paraje en un islote: cuenta como tierra adentro (o costa si el lugar del mapa grande era un puerto)
  const AN=leerAncla(P0.ancla),P={...P0,forma:P0.forma==='isla'?(AN&&AN.costa?'costa':'interior'):P0.forma};
  const t0=performance.now(),mpp=P.km*1000/CW,mt=v=>v/mpp;
  const r=rngOf(P.seed,'escena'),rN=rngOf(P.seed,'nombres'),nom=crearNombrador(P.seed,rN);
  const nz=perlin(r),nz2=perlin(r),nz3=perlin(r);
  const amb=ambDe(P),AMB=AMBIENTES[amb],nord=amb==='nordico',apoc=amb==='apocaliptico',steam=amb==='steampunk',volc=amb==='volcanico';
  const m=P.mont/100,cl=clamp(P.clima/100+AMB.dCl,-1.2,1.2),ll=clamp(P.lluvia/100+AMB.dLl,-1.2,1.2),ag=P.agua/100,gente=clamp((P.pueblos-3)/21,0,1);
  const L0=LG(pick((AMB.lenguas||Object.keys(LENGUAS)).filter(k=>(cl>.35||k!=='desertica')&&(m>.45||k!=='enana')),rN)),L=AN&&(LENGUAS[AN.lengua]||LENGUAS_EXTRA[AN.lengua])?LG(AN.lengua):L0;
  const dens=clamp(.5+.55*ll-.75*Math.max(0,cl-.35)-.35*m,.02,.95);
  let tipo=P.tipo&&TIPOS_ESCENA[P.tipo]?P.tipo:null;
  {const op=[['puente',P.rios>10?3:0],['vado',P.rios>10?2:0],['cruce',2],['claro',dens>.25?2.2:.3],['orilla',P.forma!=='isla'?.8+3*ag:0],['aldea',.4+2.6*gente],['ruinas',apoc?2.5:1.3],
      ['puente_roto',P.rios>10?(apoc?2.5:1.2):0],['emboscada',dens>.2?1.8:.6],['mazmorra',.8+1.4*m],['granja',apoc?.3:.4+1.6*gente],['cementerio',apoc?1.8:1],['fuego',volc?2.2:0]];
    const tot=op.reduce((s,o)=>s+o[1],0);let q=r()*tot;const auto=op.find(o=>(q-=o[1])<=0)[0];if(!tipo)tipo=auto}
  const X={x:CW*(.4+.2*r()),y:CH*(.4+.2*r())},lejos=Math.hypot(CW,CH)*.85;
  const atraves=(p,a,jit,dIn=0,soloMitad=false)=>{const T={x:Math.cos(a),y:Math.sin(a)},Nn={x:-T.y,y:T.x},mid=dIn+Math.min(CW,CH)*.26,j=()=>(r()-.5)*jit;
    const pts=[{x:p.x-T.x*lejos+Nn.x*j()*lejos*.5,y:p.y-T.y*lejos+Nn.y*j()*lejos*.5},{x:p.x-T.x*mid+Nn.x*j()*mid,y:p.y-T.y*mid+Nn.y*j()*mid}];
    if(dIn)pts.push({x:p.x-T.x*dIn,y:p.y-T.y*dIn});pts.push({x:p.x,y:p.y});
    if(!soloMitad){if(dIn)pts.push({x:p.x+T.x*dIn,y:p.y+T.y*dIn});pts.push({x:p.x+T.x*mid+Nn.x*j()*mid,y:p.y+T.y*mid+Nn.y*j()*mid},{x:p.x+T.x*lejos+Nn.x*j()*lejos*.5,y:p.y+T.y*lejos+Nn.y*j()*lejos*.5})}
    return catmull(pts,30)};
  const curso=(lateral)=>{const horiz=r()<.62,inv=r()<.5,c=[];for(let k=0;k<5;k++){const a=-.12+k/4*1.24,b=lateral+(r()-.5)*(k===0||k===4?.4:.22);c.push(horiz?{x:(inv?1-a:a)*CW,y:b*CH}:{x:b*CW,y:(inv?1-a:a)*CH})}return{L:catmull(c,30),fin:c[4],horiz}};
  const aguas=[],caminos=[],pasos=[];let rioP=null,canal=false;
  // agua principal
  if(tipo==='puente'||tipo==='vado'||tipo==='puente_roto'){const c=curso(.5);let w=mt(2+38*Math.pow(P.rios/100,1.4));if(tipo==='vado')w=clamp(w,mt(4),mt(14));
    if(P.forma==='isla')w=Math.min(w,mt(5));if(P.forma==='archi'){w=Math.max(w,mt(18));canal=true}
    rioP={L:c.L,w:clamp(w,5,CH*.36),fin:c.fin,horiz:c.horiz,principal:true};aguas.push(rioP)}
  else if(P.rios>=25&&r()<.45+.5*P.rios/100){const c=curso(r()<.5?.22:.78);rioP={L:c.L,w:clamp(mt(1+3.5*P.rios/100),4,60),fin:c.fin,horiz:c.horiz,arroyo:true};aguas.push(rioP)}
  const orillaW=Math.max(3,mt(1.2+r()*1.6));
  // mar
  let mar=null;
  if(P.forma==='costa'||P.forma==='archi'){const lado=rioP?(rioP.horiz?(rioP.fin.x>CW/2?'der':'izq'):(rioP.fin.y>CH/2?'abajo':'arriba')):pick(['der','izq','abajo','arriba'],r),f=.9-.32*ag;
    const borde=s=>f+.05*fbm(nz3,s*3.2,1.7,3),pts=[];
    for(let k=-2;k<=102;k++){const s=k/100;if(lado==='der')pts.push({x:CW*borde(s),y:s*CH});else if(lado==='izq')pts.push({x:CW*(1-borde(s)),y:s*CH});else if(lado==='abajo')pts.push({x:s*CW,y:CH*borde(s)});else pts.push({x:s*CW,y:CH*(1-borde(s))})}
    const e=300;if(lado==='der')pts.push({x:CW+e,y:CH+e},{x:CW+e,y:-e});else if(lado==='izq')pts.push({x:-e,y:CH+e},{x:-e,y:-e});else if(lado==='abajo')pts.push({x:CW+e,y:CH+e},{x:-e,y:CH+e});else pts.push({x:CW+e,y:-e},{x:-e,y:-e});
    mar={tipo:'borde',pts,lado}}
  else if(P.forma==='isla'){const rx=CW/2*(.9-.22*ag),ry=CH/2*(.86-.25*ag),loop=[];
    for(let k=0;k<180;k++){const a=k/180*Math.PI*2,c=Math.cos(a),s=Math.sin(a);const rho=1/Math.pow(Math.pow(Math.abs(c)/rx,4)+Math.pow(Math.abs(s)/ry,4),.25)*(1+.1*fbm(nz3,c*1.4+3,s*1.4+3,3));loop.push({x:CW/2+c*rho,y:CH/2+s*rho})}
    mar={tipo:'isla',pts:loop}}
  // lago de la orilla (si no hay mar)
  let lago=null;
  if(tipo==='orilla'&&!mar){const lado=pick(['arriba','abajo','izq','der'],r),f=.24+.3*ag,pts=[],borde=s=>f+.07*fbm(nz3,s*2.6+9,4.2,3);
    for(let k=-2;k<=102;k++){const s=k/100;if(lado==='arriba')pts.push({x:s*CW,y:CH*borde(s)});else if(lado==='abajo')pts.push({x:s*CW,y:CH*(1-borde(s))});else if(lado==='izq')pts.push({x:CW*borde(s),y:s*CH});else pts.push({x:CW*(1-borde(s)),y:s*CH})}
    const e=300;if(lado==='arriba')pts.push({x:CW+e,y:-e},{x:-e,y:-e});else if(lado==='abajo')pts.push({x:CW+e,y:CH+e},{x:-e,y:CH+e});else if(lado==='izq')pts.push({x:-e,y:CH+e},{x:-e,y:-e});else pts.push({x:CW+e,y:CH+e},{x:CW+e,y:-e});
    lago={pts,lado}}
  const orillaDe=lago||mar;
  const enMar=(x,y)=>(mar&&(mar.tipo==='borde'?enPoligono(mar.pts,x,y):!enPoligono(mar.pts,x,y)))||(lago&&enPoligono(lago.pts,x,y));
  // caminos según el tipo
  let plaza=null,claro=null,muelle=null,pasoPrincipal=null;
  const ancho=Math.max(5,mt(4.2)),sendero=Math.max(4,mt(1.7));
  if(rioP&&rioP.principal){const cr=puntoEn(rioP.L,.4+.2*r()),a=cr.ang+Math.PI/2,d0=rioP.w/2+orillaW+mt(5);
    const L2=atraves({x:cr.x,y:cr.y},a,.5,d0);caminos.push({L:L2,w:ancho});
    pasoPrincipal={x:cr.x,y:cr.y,ang:a,len:rioP.w+2*orillaW+mt(4),w:ancho+Math.max(4,mt(1.6)),tipo:tipo==='vado'?'vado':(P.pueblos>=14||r()<.35)?'piedra':'madera',rioW:rioP.w};pasos.push(pasoPrincipal);
    if(tipo==='puente_roto'){const g=clamp(mt(3+3*r()),18,rioP.w*.75),c0=(r()-.5)*Math.max(0,rioP.w*.5-g);pasoPrincipal.roto={a:c0-g/2,b:c0+g/2,s:Math.floor(r()*1e6)}}
    if(steam&&pasoPrincipal.tipo!=='vado')pasoPrincipal.tipo='hierro'}
  else if(tipo==='cruce'||tipo==='aldea'){const a=r()*Math.PI;caminos.push({L:atraves(X,a,.4),w:ancho});caminos.push({L:atraves(X,a+Math.PI/2+(r()-.5)*.9,.4),w:ancho*.9});
    if(tipo==='aldea')plaza={x:X.x,y:X.y,R:clamp(mt(9+gente*10),40,CH*.2)}}
  else if(tipo==='claro'){claro={x:X.x,y:X.y,rx:clamp(mt(26+14*r()),170,CW*.34),ry:clamp(mt(19+10*r()),130,CH*.34)};caminos.push({L:atraves(X,r()*Math.PI,.7),w:sendero,sendero:true})}
  else if(tipo==='ruinas'){caminos.push({L:atraves(X,r()*Math.PI*2,.6,0,true),w:sendero,sendero:true})}
  else if(tipo==='emboscada'||tipo==='granja'){caminos.push({L:atraves(X,r()*Math.PI,tipo==='emboscada'?.5:.3),w:ancho})}
  else if(tipo==='orilla'){const lado=(lago||mar).lado,hz=lado==='arriba'||lado==='abajo';
    const pr=hz?{x:X.x,y:lado==='arriba'?CH*.66:CH*.34}:{x:lado==='izq'?CW*.66:CW*.34,y:X.y};
    if(!enMar(pr.x,pr.y))caminos.push({L:atraves(pr,hz?0:Math.PI/2,.25),w:ancho});
    // muelle: desde la orilla más cercana al centro hacia el agua
    const dir=lado==='arriba'?{x:0,y:-1}:lado==='abajo'?{x:0,y:1}:lado==='izq'?{x:-1,y:0}:{x:1,y:0};
    let b={x:X.x,y:X.y};for(let k=0;k<400&&!enMar(b.x,b.y);k++){b={x:b.x+dir.x*4,y:b.y+dir.y*4}}
    const largo=clamp(mt(14+10*r()),60,CH*.3);muelle={x:b.x-dir.x*mt(2),y:b.y-dir.y*mt(2),ang:Math.atan2(dir.y,dir.x),largo,w:Math.max(8,mt(2.6))};
    const ini={x:muelle.x-dir.x*mt(4),y:muelle.y-dir.y*mt(4)};const fin=caminos.length?puntoEn(caminos[0].L,.5):null;
    if(fin){let best=caminos[0].L[0],bd=1e9;for(const q of caminos[0].L){const d=Math.hypot(q.x-ini.x,q.y-ini.y);if(d<bd){bd=d;best=q}}caminos.push({L:catmull([best,{x:(best.x+ini.x)/2+(r()-.5)*30,y:(best.y+ini.y)/2+(r()-.5)*30},ini],16),w:sendero,sendero:true})}}
  // Steampunk: vía del tren. En la encrucijada el segundo camino es la vía (paso a nivel); en otras escenas cruza el mapa
  let via=null;
  if(steam&&tipo==='cruce'&&caminos[1]){via=caminos[1];const L1=via.L,k1=Math.floor(L1.length/2),a1=Math.atan2(L1[Math.min(L1.length-1,k1+3)].y-L1[Math.max(0,k1-3)].y,L1[Math.min(L1.length-1,k1+3)].x-L1[Math.max(0,k1-3)].x);
    via.L=atraves(X,a1,.08);via.via=true;via.w=Math.max(6,mt(3.4))}
  else if(steam&&['puente','vado','puente_roto','aldea','granja','orilla'].includes(tipo)){
    const ref0=pasoPrincipal||X,vw=Math.max(6,mt(3.4)),cam0=caminos.find(c=>!c.sendero);
    const angRio=(L,q)=>{let b=0,bd=1e9;L.forEach((p0,i)=>{const d=Math.hypot(p0.x-q.x,p0.y-q.y);if(d<bd){bd=d;b=i}});const a=L[Math.max(0,b-1)],c=L[Math.min(L.length-1,b+1)];return Math.atan2(c.y-a.y,c.x-a.x)};
    for(let t=0;t<24&&!via;t++){const a=r()*Math.PI,d=(plaza?plaza.R+mt(10+r()*14):mt(22+r()*30))*(r()<.5?1:-1),p={x:ref0.x-Math.sin(a)*d,y:ref0.y+Math.cos(a)*d};
      const L=atraves(p,a,.25),dentro=L.filter(q=>q.x>-20&&q.y>-20&&q.x<CW+20&&q.y<CH+20);
      if(dentro.length<10||dentro.some(q=>enMar(q.x,q.y)))continue;
      if(plaza&&dentro.some(q=>Math.hypot(q.x-plaza.x,q.y-plaza.y)<plaza.R+vw))continue;
      if(cam0&&dentro.filter(q=>distPoly(cam0.L,q.x,q.y)<cam0.w/2+vw/2+mt(6)).length>4)continue;
      if(pasoPrincipal&&distPoly(L,pasoPrincipal.x,pasoPrincipal.y)<pasoPrincipal.len/2+mt(14))continue;
      let ok=true;for(const a0 of aguas){const cr=cruces(L,a0.L);if(cr.length>1||cr.some(q=>Math.abs(Math.sin(q.ang-angRio(a0.L,q)))<.6))ok=false}
      if(ok){via={L,w:vw,via:true};caminos.push(via)}}}
  // bloques: zonas sin vegetación ni edificios al azar (peñasco de la mazmorra, campos, cementerio)
  const bloques=[],fijos=[];
  const bloque=(pts)=>{let cx=0,cy=0;for(const q of pts){cx+=q.x;cy+=q.y}cx/=pts.length;cy/=pts.length;let R=0;for(const q of pts)R=Math.max(R,Math.hypot(q.x-cx,q.y-cy));const b={pts,cx,cy,R,borde:[...pts,pts[0]]};bloques.push(b);return b};
  const enBloque=(x,y,mg=0)=>bloques.some(b=>Math.hypot(x-b.cx,y-b.cy)<b.R+mg&&(enPoligono(b.pts,x,y)||(mg>0&&distPoly(b.borde,x,y)<mg)));
  const rectPts=(cx,cy,ang,w2,d2)=>{const c=Math.cos(ang),s2=Math.sin(ang);return[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>({x:cx+c*u*w2/2-s2*v*d2/2,y:cy+s2*u*w2/2+c*v*d2/2}))};
  const fueraMapa=(pts,mg)=>pts.some(q=>q.x<mg||q.y<mg||q.x>CW-mg||q.y>CH-mg);
  const dentroAgua=pts=>pts.some(q=>enMar(q.x,q.y)||aguas.some(a=>distPoly(a.L,q.x,q.y)<a.w/2+orillaW+mt(2)));
  const sobreCamino=(pts,mg)=>{const cx=pts.reduce((t,q)=>t+q.x,0)/pts.length,cy=pts.reduce((t,q)=>t+q.y,0)/pts.length,ext=[...pts,{x:cx,y:cy}];for(let i=0;i<pts.length;i++){const a=pts[i],b=pts[(i+1)%pts.length];for(let k=0;k<=4;k++)ext.push({x:a.x+(b.x-a.x)*k/4,y:a.y+(b.y-a.y)*k/4})}return caminos.some(c=>ext.some(q=>distPoly(c.L,q.x,q.y)<c.w/2+mg))};
  let entrada=null,recinto=null;const campos=[],cercas=[];
  if(tipo==='mazmorra'){
    // peñasco con la entrada mirando al sendero
    let a,Rr,C,pts;const ph=r()*20;
    for(let t=0;t<40;t++){a=r()*Math.PI*2;Rr=clamp(mt(13+9*r()),140,CH*.32)*(t>20?.75:1);const B0=t?{x:CW*(.25+.5*r()),y:CH*(.25+.5*r())}:X;C={x:B0.x+Math.cos(a)*Rr*.85,y:B0.y+Math.sin(a)*Rr*.85};pts=[];
      for(let k=0;k<48;k++){const q=k/48*Math.PI*2,rho=Rr*(1+.28*fbm(nz3,Math.cos(q)*1.2+ph,Math.sin(q)*1.2+ph,3));pts.push({x:C.x+Math.cos(q)*rho,y:C.y+Math.sin(q)*rho*.82})}
      if(!dentroAgua(pts.filter((q,i)=>i%3===0))){X.x=B0.x;X.y=B0.y;break}}
    bloque(pts);let E={x:C.x,y:C.y};const dir={x:-Math.cos(a),y:-Math.sin(a)};for(let k=0;k<600&&enPoligono(pts,E.x,E.y);k++)E={x:E.x+dir.x*3,y:E.y+dir.y*3};
    entrada={x:E.x-dir.x*Math.max(10,mt(1.2)),y:E.y-dir.y*Math.max(10,mt(1.2)),ang:a,w:clamp(mt(4.2),34,140),pts};
    caminos.push({L:atraves({x:E.x+dir.x*mt(1),y:E.y+dir.y*mt(1)},a,.6,0,true),w:sendero,sendero:true})}
  if(steam&&entrada)caminos[caminos.length-1].via='estrecha';
  if(tipo==='cementerio'){
    const a=r()*Math.PI,cw=clamp(mt(24+10*r()),170,CW*.42),cd=clamp(mt(17+8*r()),130,CH*.46),s0=r()<.5?1:-1,nx=-Math.sin(a)*s0,ny=Math.cos(a)*s0,off=cd/2+mt(5);
    for(let t=0;t<40;t++){const q=rectPts(X.x,X.y,a,cw*1.15,cd*1.15);if(!dentroAgua(q.concat(q.map((p0,i)=>({x:(p0.x+q[(i+1)%4].x)/2,y:(p0.y+q[(i+1)%4].y)/2}))))&&!fueraMapa(q,30))break;X.x=CW*(.25+.5*r());X.y=CH*(.25+.5*r())}
    caminos.push({L:atraves({x:X.x+nx*off,y:X.y+ny*off},a,.25),w:sendero*1.3,sendero:true});
    const pts=rectPts(X.x,X.y,a,cw,cd);bloque(pts.map(q=>({x:X.x+(q.x-X.x)*1.06,y:X.y+(q.y-X.y)*1.06})));
    recinto={x:X.x,y:X.y,ang:a,w:cw,d:cd,pts,puerta:{x:X.x+nx*cd/2,y:X.y+ny*cd/2},nx,ny,grosor:Math.max(6,mt(.7))}}
  // castillo: muralla con torres, puerta hacia el camino, foso si hay agua; dentro, torre del homenaje y patio
  // (con ancla «Torre» o poca gente: solo una torre con su cerca)
  let castillo=null;
  if(tipo==='castillo'){
    const sola=(AN&&/^Torre/.test(AN.tipo))||gente<.12,empal=nord,Rc=sola?clamp(mt(10+gente*8),110,CH*.24):clamp(mt(20+gente*16),190,CH*.4);
    const nV=empal?16:sola?4:4+Math.floor(r()*3),ph=r()*Math.PI*2,jit=Array.from({length:nV},()=>[(r()-.5)*.35,.86+.26*r()]);
    const forma=c=>jit.map(([da,k],i)=>{const a=ph+i/nV*Math.PI*2+(empal?0:da),rr=Rc*(empal?.95+.1*k-.1:k);return{x:c.x+Math.cos(a)*rr,y:c.y+Math.sin(a)*rr*.9}});
    let C={x:X.x,y:X.y},pts=forma(C);
    for(let t=0;t<50;t++){const c=t?{x:CW*(.3+.4*r()),y:CH*(.32+.36*r())}:C,L=forma(c),mu=L.concat(L.map((q,i)=>({x:(q.x+L[(i+1)%nV].x)/2,y:(q.y+L[(i+1)%nV].y)/2})),[c]);
      if(!dentroAgua(mu)&&!fueraMapa(L,50)){C=c;pts=L;break}}
    X.x=C.x;X.y=C.y;
    // la puerta, en el lado que mira hacia donde llega el camino
    const aG=r()*Math.PI*2;let lado=0,bd=1e9;pts.forEach((a,i)=>{const b=pts[(i+1)%nV],mx=(a.x+b.x)/2,my=(a.y+b.y)/2,d=Math.abs(((Math.atan2(my-C.y,mx-C.x)-aG)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI);if(d<bd){bd=d;lado=i}});
    const A=pts[lado],B=pts[(lado+1)%nV],puerta={x:(A.x+B.x)/2,y:(A.y+B.y)/2},nl=Math.hypot(puerta.x-C.x,puerta.y-C.y)||1,nx=(puerta.x-C.x)/nl,ny=(puerta.y-C.y)/nl;
    const grosor=empal?Math.max(6,mt(.8)):Math.max(9,mt(2)),gate=Math.max(sola?18:26,mt(sola?2.4:3.6));
    const foso=!empal&&!sola&&!apoc&&ag>.38;
    const salida=foso?Rc*.2+mt(6):mt(2);
    caminos.push({L:atraves({x:puerta.x+nx*(grosor/2+mt(.5)),y:puerta.y+ny*(grosor/2+mt(.5))},Math.atan2(ny,nx)+Math.PI,.35,0,true),w:sola?sendero*1.3:ancho});
    bloque(pts.map(q=>({x:C.x+(q.x-C.x)*1.08,y:C.y+(q.y-C.y)*1.08})));
    castillo={x:C.x,y:C.y,R:Rc,pts,ladoP:lado,puerta,nx,ny,grosor,gate,sola,empal,foso,salida};
    if(foso){const k=1+(mt(4.5)+grosor)/Rc,loop=pts.map(q=>({x:C.x+(q.x-C.x)*k,y:C.y+(q.y-C.y)*k}));const L=catmull([...loop,loop[0],loop[1]],10).slice(0,-10);
      const fo={L:[...L,L[0]],w:Math.max(12,mt(3.4)),foso:true};aguas.push(fo);castillo.fosoL=fo}}
  // círculo de fuego: anillo de piedra y cadenas con una columna de fuego en el centro (portal o altar)
  let fuego=null;
  if(tipo==='fuego'){const R=clamp(mt(8+gente*5),90,CH*.24);
    for(let t=0;t<40;t++){const c=t?{x:CW*(.3+.4*r()),y:CH*(.3+.4*r())}:{x:X.x,y:X.y},ring=Array.from({length:16},(_,k)=>({x:c.x+Math.cos(k/16*Math.PI*2)*R*1.15,y:c.y+Math.sin(k/16*Math.PI*2)*R*1.15}));
      if(!dentroAgua(ring)&&!fueraMapa(ring,30)){X.x=c.x;X.y=c.y;break}}
    fuego={x:X.x,y:X.y,R};bloque(Array.from({length:20},(_,k)=>({x:X.x+Math.cos(k/20*Math.PI*2)*R*1.08,y:X.y+Math.sin(k/20*Math.PI*2)*R*1.08})));
    const a0=r()*Math.PI*2;caminos.push({L:atraves({x:X.x+Math.cos(a0)*R*1.15,y:X.y+Math.sin(a0)*R*1.15},a0+Math.PI,.5,0,true),w:sendero,sendero:true})}
  if(tipo==='granja'){
    const cam=caminos[0];
    for(let t=0;t<80&&campos.length<2+Math.round(gente*2);t++){const f=.15+.7*r(),p=puntoEn(cam.L,f),s0=r()<.5?1:-1,w2=clamp(mt(22+22*r()),130,CW*.3),d2=clamp(mt(16+16*r()),100,CH*.32),off=cam.w/2+mt(3)+d2/2;
      const cx=p.x-Math.sin(p.ang)*off*s0,cy=p.y+Math.cos(p.ang)*off*s0,pts=rectPts(cx,cy,p.ang,w2,d2);
      if(fueraMapa(pts,-40)||dentroAgua(pts)||sobreCamino(pts,mt(1))||pts.concat([{x:cx,y:cy}]).some(q=>Math.hypot(q.x-X.x,q.y-X.y)<mt(16)))continue;
      if(bloques.some(b=>pts.some(q=>enPoligono(b.pts,q.x,q.y))||enPoligono(pts,b.cx,b.cy)))continue;
      campos.push({x:cx,y:cy,ang:p.ang,w:w2,d:d2,pts,cultivo:pick(apoc?['barbecho','barbecho','trigo']:['trigo','huerta','barbecho','trigo','pasto'],r)});bloque(pts);cercas.push({pts:[...pts,pts[0]]})}}
  // vados donde un camino cruza un arroyo
  if(castillo&&castillo.fosoL){const c=caminos[caminos.length-1];for(const q of cruces(c.L,castillo.fosoL.L)){pasos.push({x:q.x,y:q.y,ang:q.ang,len:castillo.fosoL.w+2*orillaW+mt(2),w:c.w+mt(1),tipo:'madera',levadizo:true,rioW:castillo.fosoL.w});break}}
  for(const a of aguas)if(!a.principal&&!a.foso)for(const c of caminos){for(const q of cruces(c.L,a.L))pasos.push(c.via?{x:q.x,y:q.y,ang:q.ang,len:a.w+2*orillaW+mt(3),w:c.w+mt(1),tipo:'hierro',via:c.via,rioW:a.w}:{x:q.x,y:q.y,ang:q.ang,len:a.w+2*orillaW+mt(2),w:c.w+mt(1),tipo:'vado',rioW:a.w})}
  if(via&&rioP&&rioP.principal)for(const q of cruces(via.L,rioP.L))pasos.push({x:q.x,y:q.y,ang:q.ang,len:rioP.w+2*orillaW+mt(4),w:via.w+mt(1.2),tipo:'hierro',via:true,rioW:rioP.w});
  // rejillas de distancia
  const {LW,LH,S4,dA,dC,mM}=rejillasEscena(aguas,caminos,orillaW,enMar);
  const idxL=(x,y)=>{const i=clamp(Math.floor(x/S4),0,LW-1),j=clamp(Math.floor(y/S4),0,LH-1);return j*LW+i};
  // estanques y marismas (Agua)
  const estanques=[],marismas=[];
  if(tipo!=='orilla'||!lago){const n=Math.round(ag*4.6);
    for(let t=0;t<150&&estanques.length<n;t++){const R=clamp(mt(4+r()*(8+22*ag)),22,CH*.2),x=R+r()*(CW-2*R),y=R+r()*(CH-2*R),k=idxL(x,y);
      if(dA[k]<R+mt(4)||dC[k]<R+mt(3)||mM[k]||(bloques.length&&enBloque(x,y,R+mt(4)))||(plaza&&Math.hypot(x-plaza.x,y-plaza.y)<plaza.R+R+mt(6))||estanques.some(e=>Math.hypot(e.x-x,e.y-y)<e.R+R+mt(6)))continue;
      const pts=[],ph=r()*10;for(let q=0;q<28;q++){const a=q/28*Math.PI*2,rr=R*(1+.28*fbm(nz2,Math.cos(a)*1.3+ph,Math.sin(a)*1.3,3));pts.push({x:x+Math.cos(a)*rr,y:y+Math.sin(a)*rr*.8})}
      estanques.push({x,y,R,pts})}}
  {const n=Math.round(ag*ag*7+(ll>.5?2:0));for(let t=0;t<80&&marismas.length<n;t++){const rx=clamp(mt(6+r()*14),30,CW*.2),ry=rx*(.4+.4*r()),x=r()*CW,y=r()*CH,k=idxL(x,y);if(dC[k]<rx*.6||mM[k]||(bloques.length&&enBloque(x,y,rx)))continue;marismas.push({x,y,rx,ry,a:r()*Math.PI})}}
  const enEstanque=(x,y,mg=0)=>estanques.some(e=>Math.hypot(e.x-x,e.y-y)<e.R*1.3+mg&&(mg>0||enPoligono(e.pts,x,y)));
  const seco=(x,y,mg)=>{if(x<-20||y<-20||x>CW+20||y>CH+20)return false;const k=idxL(x,y);return dA[k]>mg&&!mM[k]&&!enEstanque(x,y,mg)&&!(bloques.length&&enBloque(x,y,mg))};
  const libreCam=(x,y,mg)=>dC[idxL(x,y)]>mg;
  // estructuras
  const edif=[],choca=(x,y,R)=>edif.some(b=>Math.hypot(b.x-x,b.y-y)<b.R+R)||pasos.some(p=>Math.hypot(p.x-x,p.y-y)<p.len/2+R);
  const crear=(tipoE,x,y,ang,wM,dM,extra={})=>{const wpx=Math.max(8,mt(wM)),dpx=Math.max(6,mt(dM)),R=Math.max(wpx,dpx)*.62+Math.max(3,mt(1.2));
    if(x<R||y<R||x>CW-R||y>CH-R)return null;
    for(const [u,v] of(tipoE==='estacion'||tipoE==='fabrica'?PUNTOS_GRANDES:[[0,0],[.5,.5],[-.5,.5],[.5,-.5],[-.5,-.5]])){const X2=x+Math.cos(ang)*u*wpx-Math.sin(ang)*v*dpx,Y2=y+Math.sin(ang)*u*wpx+Math.cos(ang)*v*dpx;if(!seco(X2,Y2,mt(1))||!libreCam(X2,Y2,1))return null}
    if(choca(x,y,R)||(plaza&&Math.hypot(x-plaza.x,y-plaza.y)<plaza.R*.85+R*.4))return null;const b={tipo:tipoE,x,y,w:wpx,d:dpx,ang,R,...extra};edif.push(b);return b};
  const junto=(cam,frac,lado,tipoE,wM,dM,extra)=>{const p=puntoEn(cam.L,frac),dpx=Math.max(6,mt(dM)),off=cam.w/2+Math.max(4,mt(2+r()*2.5))+dpx/2;return crear(tipoE,p.x-Math.sin(p.ang)*off*lado,p.y+Math.cos(p.ang)*off*lado,p.ang,wM,dM,extra)};
  const fracCerca=(cam,pt)=>{let b=0,bd=1e9;cam.L.forEach((q,i)=>{const d=Math.hypot(q.x-pt.x,q.y-pt.y);if(d<bd){bd=d;b=i}});return b/(cam.L.length-1)};
  const largoDe=cam=>{let t=0;for(let i=1;i<cam.L.length;i++)t+=Math.hypot(cam.L[i].x-cam.L[i-1].x,cam.L[i].y-cam.L[i-1].y);return t};
  const nCasasObj=tipo==='castillo'?(castillo&&!castillo.sola&&gente>.45?Math.round((gente-.3)*10):0):tipo==='aldea'?5+Math.round(gente*16):(tipo==='claro'||tipo==='ruinas'||tipo==='mazmorra'||tipo==='cementerio')?(gente>.6?1:0):(tipo==='emboscada'||tipo==='puente_roto')?0:tipo==='granja'?Math.round(gente*3):Math.round(gente*14);
  const casaDim=()=>[14+r()*8,6+r()*1.5];
  const ref=pasoPrincipal||X,principal=caminos.find(c=>!c.sendero)||caminos[0];
  const intentar=(tipoE,wM,dM,dmin,dmax,extra)=>{if(!principal)return null;const f0=fracCerca(principal,ref),Lt=largoDe(principal);
    for(let t=0;t<40;t++){const d=(dmin+r()*(dmax-dmin))*(r()<.5?1:-1),f=clamp(f0+mt(d)/Lt,0,1);const b=junto(principal,f,r()<.5?1:-1,tipoE,wM,dM,extra);if(b)return b}return null};
  if(tipo==='puente'&&gente>.12)intentar('caseta',4.5,4,(rioP.w*mpp)/2+5,(rioP.w*mpp)/2+9);
  let granjaCasa=null,granero=null;
  if(tipo==='granja'){for(let t=0;t<120&&!granjaCasa;t++){granjaCasa=junto(principal,clamp(fracCerca(principal,X)+(r()-.5)*(t<60?.12:.5),0,1),r()<.5?1:-1,'casa',nord?18:12,nord?7:8)}
    for(let t=0;t<80&&!granjaCasa;t++){const a=r()*Math.PI*2,d=mt(8+r()*20);granjaCasa=crear('casa',X.x+Math.cos(a)*d,X.y+Math.sin(a)*d,r()*Math.PI,nord?18:12,nord?7:8)}
    if(granjaCasa){granjaCasa.principal=true;for(let t=0;t<80&&!granero;t++){const a=granjaCasa.ang+(r()<.5?0:Math.PI/2)+(r()<.5?0:Math.PI),d=granjaCasa.R+mt(9+r()*6),gx=granjaCasa.x+Math.cos(a)*d,gy=granjaCasa.y+Math.sin(a)*d;granero=crear('granero',gx,gy,granjaCasa.ang+(r()<.5?0:Math.PI/2),15,10)}}}
  if(castillo){const cs=castillo,C={x:cs.x,y:cs.y},nV=cs.pts.length,dentro=(x,y,R)=>enPoligono(cs.pts,x,y)&&cs.pts.every((a,i)=>distPoly([a,cs.pts[(i+1)%nV]],x,y)>R+cs.grosor);
    const libreE=(x,y,R)=>dentro(x,y,R)&&!edif.some(b=>Math.hypot(b.x-x,b.y-y)<b.R+R+mt(1))&&Math.hypot(x-cs.puerta.x,y-cs.puerta.y)>R+cs.gate;
    // un edificio cabe si sus cuatro esquinas quedan dentro, separadas del muro, y no pisa a otro ni tapa la puerta
    const poner=(tipoE,x,y,ang,wM,dM,extra={})=>{const wpx=Math.max(10,mt(wM)),dpx=Math.max(8,mt(dM)),R=Math.max(wpx,dpx)*.6,esq=rectPts(x,y,ang,wpx,dpx),mg=cs.grosor/2+mt(.6);
      if(!esq.every(q=>enPoligono(cs.pts,q.x,q.y)&&cs.pts.every((a,i)=>distPoly([a,cs.pts[(i+1)%nV]],q.x,q.y)>mg)))return null;
      if(edif.some(b=>rectPts(b.x,b.y,b.ang,b.w+mt(2),b.d+mt(2)).some(q=>enPoligono(esq,q.x,q.y))||esq.some(q=>enPoligono(rectPts(b.x,b.y,b.ang,b.w+mt(2),b.d+mt(2)),q.x,q.y)))||Math.hypot(x-cs.puerta.x,y-cs.puerta.y)<R+cs.gate)return null;
      const b={tipo:tipoE,x,y,w:wpx,d:dpx,ang,R,...extra};edif.push(b);return b};
    const aP=Math.atan2(cs.ny,cs.nx),hk=cs.sola?(nord?11:9):(nord?16:13)+gente*3;
    // la torre del homenaje, al fondo (o en el centro si es una torre sola)
    let keep=null;for(let t=0;t<30&&!keep;t++){const f=cs.sola?0:(.3-t*.008)*cs.R,x=C.x-cs.nx*f+(t?(r()-.5)*mt(3):0),y=C.y-cs.ny*f+(t?(r()-.5)*mt(3):0);keep=poner('torre',x,y,aP,nord?hk*1.5:hk,hk,{principal:true})}
    if(!keep){keep={tipo:'torre',x:C.x,y:C.y,w:Math.max(10,mt(hk)),d:Math.max(10,mt(hk)),ang:aP,R:Math.max(10,mt(hk))*.6,principal:true};edif.push(keep)}
    cs.keep=keep;
    if(!cs.sola){
      // junto a las murallas: cuartel, establos, capilla y herrería, de espaldas al muro
      const lista=[['cuartel',nord?18:16,7],['granero',14,8,{establo:true}],[nord?'capilla':'capilla',10,7],['herreria',8,7]];
      const lados=cs.pts.map((a,i)=>i).filter(i=>i!==cs.ladoP).sort(()=>r()-.5);let li=0;
      for(const [tE,wM,dM,ex] of lista){let hecho=null;for(let t=0;t<lados.length*6&&!hecho;t++){const i=lados[(li+t)%lados.length],a=cs.pts[i],b=cs.pts[(i+1)%nV],f=.25+.5*r(),qx=a.x+(b.x-a.x)*f,qy=a.y+(b.y-a.y)*f,ang=Math.atan2(b.y-a.y,b.x-a.x);
          let ix=C.x-qx,iy=C.y-qy;const l=Math.hypot(ix,iy)||1;ix/=l;iy/=l;const d=cs.grosor/2+Math.max(8,mt(dM))/2+mt(1.2);hecho=poner(tE,qx+ix*d,qy+iy*d,ang,wM,dM,ex||{})}li++}
      if(gente>.55)for(let t=0;t<20;t++){const a=r()*Math.PI*2,d=cs.R*(.25+.3*r()),x=C.x+Math.cos(a)*d,y=C.y+Math.sin(a)*d;if(libreE(x,y,mt(2))){cs.pozo={x,y};break}}}}
  if(['puente','vado','cruce'].includes(tipo)&&gente>.25)intentar('posada',15,10,10,35);
  if(tipo==='cruce'){const p=caminos[0];const f=fracCerca(p,X);for(let t=0;t<30;t++){const a=r()*Math.PI*2,d=Math.max(ancho*1.4,mt(5));const x=X.x+Math.cos(a)*d,y=X.y+Math.sin(a)*d;if(libreCam(x,y,2)&&seco(x,y,0)){edif.push({tipo:'poste',x,y,ang:a,w:6,d:6,R:8});break}}}
  let molino=null;
  if(rioP&&!canal&&!volc&&gente>.4&&P.rios>=15){for(let t=0;t<30&&!molino;t++){const q=puntoEn(rioP.L,clamp(.2+.6*r(),0,1));if(Math.hypot(q.x-ref.x,q.y-ref.y)<mt(12)||Math.hypot(q.x-ref.x,q.y-ref.y)>mt(80))continue;
    const s=r()<.5?1:-1,nx=-Math.sin(q.ang)*s,ny=Math.cos(q.ang)*s,dpx=Math.max(7,mt(7)),off=rioP.w/2+orillaW+dpx/2+Math.max(2,mt(.8));
    molino=crear('molino',q.x+nx*off,q.y+ny*off,q.ang,10,7,{rx:-nx,ry:-ny})}}
  if(tipo==='aldea'){for(let t=0;t<80;t++){const a=r()*Math.PI*2,d=plaza.R+mt(6+r()*8);if(crear('capilla',plaza.x+Math.cos(a)*d,plaza.y+Math.sin(a)*d,a+Math.PI/2,13,8))break}
    if(steam)for(let t=0;t<120;t++){const a=r()*Math.PI*2,d=plaza.R+mt(16+r()*(t<60?14:40));if(crear('fabrica',plaza.x+Math.cos(a)*d,plaza.y+Math.sin(a)*d,a+Math.PI/2,26,16))break}const nAnillo=Math.round(nCasasObj*.6);for(let k=0,t=0;k<nAnillo&&t<nAnillo*12;t++){const a=r()*Math.PI*2,dd=nord?casaDim():null,dM=nord?dd[1]:6+r()*2.5,d=plaza.R+mt(dM/2+2+r()*3);if(crear('casa',plaza.x+Math.cos(a)*d,plaza.y+Math.sin(a)*d,a+Math.PI/2,nord?dd[0]:8+r()*5,dM))k++}
    }
  for(let t=0,hechas=0;t<nCasasObj*30&&edif.filter(b=>b.tipo==='casa').length<nCasasObj;t++){
    const c=caminos[Math.floor(r()*caminos.length)];if(!c||c.sendero&&tipo!=='orilla'||c.via){if(!principal)break;continue}
    const f0=fracCerca(c,plaza||ref),Lt=largoDe(c),d=(8+r()*(20+nCasasObj*7))*(r()<.5?1:-1);if(nord){const dd=casaDim();junto(c,clamp(f0+mt(d)/Lt,0,1),r()<.5?1:-1,'casa',dd[0],dd[1])}else junto(c,clamp(f0+mt(d)/Lt,0,1),r()<.5?1:-1,'casa',8+r()*5,6+r()*2.5)}
  if(tipo==='claro'&&nCasasObj)for(let t=0;t<40;t++){const a=r()*Math.PI*2;if(crear('cabaña',claro.x+Math.cos(a)*claro.rx*.7,claro.y+Math.sin(a)*claro.ry*.7,a,7,5))break}
  // estación o apeadero junto a la vía
  if(via&&via.via===true&&gente>.12){const f0=fracCerca(via,plaza||ref),Lt=largoDe(via);
    for(let t=0;t<60;t++){const lado=r()<.5?1:-1,f=clamp(f0+mt((r()-.5)*(t<30?50:140))/Lt,.08,.92),b=junto(via,f,lado,'estacion',20,11);if(b){b.ladoVia=lado;break}}}
  // elementos especiales del tipo
  const extras=[];let rasgoTipo='';
  if(castillo){const cs=castillo,nV=cs.pts.length,Rt=cs.empal?Math.max(9,mt(1.6)):Math.max(14,mt(cs.sola?2:2.8));
    extras.push({tipo:'muralla',pts:cs.pts,puerta:cs.puerta,ladoP:cs.ladoP,nx:cs.nx,ny:cs.ny,grosor:cs.grosor,gate:cs.gate,madera:cs.empal,brechas:apoc?cs.pts.map((a,i)=>i).filter(i=>i!==cs.ladoP&&r()<.4):[],R:1});
    cs.pts.forEach((q,i)=>{if(cs.empal&&i%4)return;extras.push({tipo:'torreon',x:q.x,y:q.y,R:Rt,madera:cs.empal,rota:apoc&&r()<.35})});
    const A=cs.pts[cs.ladoP],B=cs.pts[(cs.ladoP+1)%nV],ux=(B.x-A.x)/Math.hypot(B.x-A.x,B.y-A.y),uy=(B.y-A.y)/Math.hypot(B.x-A.x,B.y-A.y);
    for(const sg of[-1,1])extras.push({tipo:'torreon',x:cs.puerta.x+ux*sg*(cs.gate/2+Rt*.8),y:cs.puerta.y+uy*sg*(cs.gate/2+Rt*.8),R:Rt*.85,madera:cs.empal,puerta:true});
    if(cs.pozo)extras.push({tipo:'pozo',x:cs.pozo.x,y:cs.pozo.y})}
  if(fuego){extras.push({tipo:'anillo',x:fuego.x,y:fuego.y,R:fuego.R,sd:Math.floor(r()*1e6)});extras.push({tipo:'columna',x:fuego.x,y:fuego.y,R:fuego.R*.62})}
  // volcánico: grietas de lava en el suelo (sin gastar el azar de las demás ambientaciones)
  if(volc){const n=2+Math.round(m*5);let hechas=0;for(let t=0;t<n*25&&hechas<n;t++){const x=r()*CW,y=r()*CH,R=clamp(mt(2.5+r()*4),30,180);
      if(!seco(x,y,R*.6)||!libreCam(x,y,R*.7)||edif.some(b=>Math.hypot(b.x-x,b.y-y)<b.R+R)||extras.some(e=>Math.hypot(e.x-x,e.y-y)<(e.R||30)+R))continue;extras.push({tipo:'grieta',x,y,R,sd:Math.floor(r()*1e6)});hechas++}}
  if(tipo==='claro'){const q0=r();if(AN&&/Campamento/.test(AN.tipo)?true:AN&&/Santuario|Templo/.test(AN.tipo)?false:q0<.62){const n=2+Math.round(gente*4+r()*2),R=Math.max(mt(5),40);extras.push({tipo:'fogata',x:claro.x,y:claro.y});
      for(let k=0;k<n;k++){const a=k/n*Math.PI*2+r()*.4,x=claro.x+Math.cos(a)*R*1.4,y=claro.y+Math.sin(a)*R*1.4;if(libreCam(x,y,4))edif.push({tipo:'tienda',x,y,ang:a+Math.PI/2,w:Math.max(12,mt(3.2)),d:Math.max(10,mt(2.6)),R:Math.max(12,mt(3.2))*.7})}
      for(let k=0;k<3;k++){const a=r()*Math.PI*2;extras.push({tipo:'tronco',x:claro.x+Math.cos(a)*R*.6,y:claro.y+Math.sin(a)*R*.6,ang:a+Math.PI/2})}rasgoTipo='campamento'}
    else{const n=7+Math.floor(r()*6),R=Math.max(mt(6),50);for(let k=0;k<n;k++){const a=k/n*Math.PI*2;extras.push({tipo:'menhir',x:claro.x+Math.cos(a)*R,y:claro.y+Math.sin(a)*R,ang:a,roto:r()<.25})}extras.push({tipo:'altar',x:claro.x,y:claro.y});rasgoTipo='círculo de piedras'}}
  if(tipo==='ruinas'){const R=clamp(mt(6+4*r()),55,CH*.2);extras.push({tipo:'torre',x:X.x,y:X.y,R,gaps:[r()*6.28,r()*6.28],grosor:Math.max(6,mt(1.3))});
    for(let k=0;k<3+Math.floor(r()*3);k++){const a=r()*Math.PI*2,d=R*(1.8+r()*1.6);extras.push({tipo:'muro',x:X.x+Math.cos(a)*d,y:X.y+Math.sin(a)*d,ang:a+Math.PI/2+(r()-.5)*.5,largo:Math.max(50,mt(6+r()*10)),grosor:Math.max(7,mt(1))})}rasgoTipo='torre en ruinas'}
  if(muelle){extras.push({tipo:'muelle',...muelle});const nb=1+Math.floor(r()*2+gente*2);for(let k=0;k<nb;k++){const s=k%2?1:-1,d=muelle.largo*(.35+.5*r()),x=muelle.x+Math.cos(muelle.ang)*d-Math.sin(muelle.ang)*s*(muelle.w/2+Math.max(10,mt(1.6))),y=muelle.y+Math.sin(muelle.ang)*d+Math.cos(muelle.ang)*s*(muelle.w/2+Math.max(10,mt(1.6)));extras.push({tipo:'barca',x,y,ang:muelle.ang+(r()-.5)*.3,largo:Math.max(18,mt(nord?8:steam?10:4.5)),drakkar:nord,vapor:steam})}rasgoTipo='muelle'}
  if(plaza)extras.push({tipo:'pozo',x:plaza.x,y:plaza.y});
  if(pasoPrincipal&&pasoPrincipal.roto){const pr=pasoPrincipal,ca=Math.cos(pr.ang),sa=Math.sin(pr.ang),mid=(pr.roto.a+pr.roto.b)/2,gap=pr.roto.b-pr.roto.a;
    for(let k=0;k<6+Math.floor(r()*5);k++){const u=mid+(r()-.5)*gap*1.2,v=(r()<.5?1:-1)*(pr.w*.3+r()*Math.max(mt(10),rioP.w*1.2)),x=pr.x+ca*u-sa*v,y=pr.y+sa*u+ca*v;
      if(distPoly(rioP.L,x,y)<rioP.w/2-4)extras.push({tipo:pr.tipo==='piedra'?'cascote':pr.tipo==='hierro'?'viga':'tabla',x,y,ang:r()*Math.PI,largo:Math.max(10,mt(1.2+r()*1.8))})}}
  if(tipo==='emboscada'){const c=principal,f0=fracCerca(c,X),Lt=largoDe(c),pt=puntoEn(c.L,clamp(f0+mt(10+r()*8)/Lt*(r()<.5?1:-1),.05,.95)),pc=puntoEn(c.L,f0);
    extras.push({tipo:'arbolcaido',x:pt.x,y:pt.y,ang:pt.ang+Math.PI/2+(r()-.5)*.5,largo:c.w*1.9+mt(3),R:c.w});
    const s0=r()<.5?1:-1,cx=pc.x-Math.sin(pc.ang)*c.w*.25*s0,cy=pc.y+Math.cos(pc.ang)*c.w*.25*s0;extras.push({tipo:'carrovolcado',x:cx,y:cy,ang:pc.ang+(r()-.5)*.9,R:mt(2.5)});
    for(let k=0;k<4+Math.floor(r()*4);k++){const a=r()*Math.PI*2,d=mt(1.5+r()*4);extras.push({tipo:'caja',x:cx+Math.cos(a)*d,y:cy+Math.sin(a)*d,ang:r()*Math.PI,lado:Math.max(6,mt(.6+r()*.4))})}
    for(let k=0;k<10;k++){const a=r()*Math.PI*2,d=mt(1+r()*6);extras.push({tipo:'flecha',x:cx+Math.cos(a)*d,y:cy+Math.sin(a)*d,ang:r()*Math.PI*2})}}
  if(entrada){extras.push({tipo:'penasco',pts:entrada.pts,x:entrada.x,y:entrada.y,R:1});extras.push({tipo:'entrada',...entrada,R:entrada.w});
    if(steam){const ox=-Math.cos(entrada.ang),oy=-Math.sin(entrada.ang),d=entrada.w*.9+mt(2);extras.push({tipo:'vagoneta',x:entrada.x+ox*d,y:entrada.y+oy*d,ang:entrada.ang,R:Math.max(8,mt(1))});
      for(let k=0;k<3+Math.floor(r()*3);k++){const a=entrada.ang+Math.PI+(r()<.5?1:-1)*(.7+r()*.6),dd=entrada.w*(1+r()*1.6);extras.push({tipo:'caja',x:entrada.x+Math.cos(a)*dd,y:entrada.y+Math.sin(a)*dd,ang:r()*Math.PI,lado:Math.max(6,mt(.7+r()*.4))})}}
    else{const n=Math.round(2+4*r());for(let k=0;k<n;k++){const a=entrada.ang+Math.PI+(r()-.5)*1.6,d=entrada.w*(1+r()*2.5);extras.push({tipo:'huesos',x:entrada.x+Math.cos(a)*d,y:entrada.y+Math.sin(a)*d,ang:r()*Math.PI})}}}
  if(recinto){const rc=recinto,ca=Math.cos(rc.ang),sa=Math.sin(rc.ang),filas=Math.max(2,Math.floor(rc.d/Math.max(22,mt(2.6)))),cols=Math.max(3,Math.floor(rc.w/Math.max(16,mt(1.9)))),lw=Math.max(7,mt(.75)),ld=Math.max(11,mt(1.6));
    extras.push({tipo:'tapia',...rc,R:1});
    const vPuerta=(rc.nx*(-sa)+rc.ny*ca)>0?1:-1,mz=r()<.8?{u:(r()<.5?-.3:.3),v:-vPuerta*.24}:null;
    for(let i=0;i<filas;i++)for(let j=0;j<cols;j++){const u=-.42+.84*(j+.5)/cols,v=-.4+.8*(i+.5)/filas;if(Math.abs(u)<.06||r()<.18)continue;if(mz&&Math.abs(u-mz.u)<.17&&Math.abs(v-mz.v)<.22)continue;
      const x=rc.x+ca*u*rc.w-sa*v*rc.d+(r()-.5)*2,y=rc.y+sa*u*rc.w+ca*v*rc.d+(r()-.5)*2;extras.push({tipo:'tumba',x,y,ang:rc.ang+Math.PI/2+(r()-.5)*.12,w:lw,d:ld,forma:pick(nord?['losa','estela','estela','runa']:['losa','losa','cruz','estela'],r),rota:apoc&&r()<.4})}
    if(mz){const x=rc.x+ca*mz.u*rc.w-sa*mz.v*rc.d,y=rc.y+sa*mz.u*rc.w+ca*mz.v*rc.d;extras.push({tipo:'mausoleo',x,y,ang:rc.ang,w:Math.max(30,mt(5)),d:Math.max(24,mt(4)),R:Math.max(30,mt(5))*.7})}
    for(let k=0;k<2+Math.floor(r()*4);k++){const u=(r()<.5?-1:1)*.46,v=-.42+.84*r(),x=rc.x+ca*u*rc.w-sa*v*rc.d,y=rc.y+sa*u*rc.w+ca*v*rc.d;fijos.push({x,y,R:clamp(mt(2),8,60),c:apoc?'muerto':'cipres',v:r()})}}
  if(campos.length){if(granero){const n=2+Math.floor(r()*3);for(let k=0,t=0;k<n&&t<40;t++){const a=r()*Math.PI*2,d=granero.R+mt(3+r()*4),x=granero.x+Math.cos(a)*d,y=granero.y+Math.sin(a)*d;if(seco(x,y,mt(1))&&libreCam(x,y,mt(1))&&!choca(x,y,mt(1.5))){extras.push({tipo:'almiar',x,y,R:Math.max(8,mt(1.6))});k++}}
      for(let t=0;t<90;t++){const a=t<20?granero.ang+(r()<.5?Math.PI/2:-Math.PI/2)+(r()<.5?0:Math.PI):r()*Math.PI*2,d=granero.R+mt(9+r()*(t<20?2:14)),cx=granero.x+Math.cos(a)*d,cy=granero.y+Math.sin(a)*d,w2=Math.max(60,mt(12)),d2=Math.max(46,mt(9)),pts=rectPts(cx,cy,granero.ang,w2,d2);
        if(fueraMapa(pts,10)||dentroAgua(pts)||pts.some(q=>enEstanque(q.x,q.y,mt(2))||!seco(q.x,q.y,0))||sobreCamino(pts,mt(1))||pts.some(q=>enBloque(q.x,q.y,0))||edif.some(b=>pts.some(q=>Math.hypot(q.x-b.x,q.y-b.y)<b.R))||enBloque(cx,cy,0)||extras.some(e=>e.tipo==='almiar'&&enPoligono(pts,e.x,e.y)))continue;
        bloque(pts);cercas.push({pts:[...pts,pts[0]],corral:true});const na=3+Math.floor(r()*5);for(let k=0;k<na;k++)extras.push({tipo:'animal',x:cx+(r()-.5)*w2*.7,y:cy+(r()-.5)*d2*.7,ang:r()*Math.PI*2,R:Math.max(5,mt(.7)),c:pick(nord?['oveja','oveja','vaca']:['oveja','vaca','cerdo'],r)});break}}
    if(granjaCasa){const a=granjaCasa.ang+Math.PI/2,x=granjaCasa.x+Math.cos(a)*(granjaCasa.d/2+mt(4)),y=granjaCasa.y+Math.sin(a)*(granjaCasa.d/2+mt(4));if(seco(x,y,0)&&libreCam(x,y,2))extras.push({tipo:'pozo',x,y})}}
  if(apoc){const nk=2+Math.floor(r()*4);for(let t=0;t<120&&extras.filter(e=>e.tipo==='crater').length<nk;t++){const R=clamp(mt(3+r()*7),24,CH*.13),x=r()*CW,y=r()*CH;if(!seco(x,y,R)||!libreCam(x,y,R*.6)||edif.some(b=>Math.hypot(b.x-x,b.y-y)<b.R+R)||extras.some(e=>e.R&&e.x!=null&&Math.hypot(e.x-x,e.y-y)<e.R+R))continue;extras.push({tipo:'crater',x,y,R})}
    for(let k=0;k<6+Math.floor(r()*8);k++){const x=r()*CW,y=r()*CH;if(seco(x,y,0))extras.push({tipo:'huesos',x,y,ang:r()*Math.PI})}
    for(const b of edif)if(b.tipo!=='tienda'&&b.tipo!=='poste'){b.ruina=r()<.75;b.quemada=r()<.45}}
  const posada=edif.find(b=>b.tipo==='posada');
  if(posada){const x=posada.x+Math.cos(posada.ang)*(posada.w/2+mt(3)),y=posada.y+Math.sin(posada.ang)*(posada.w/2+mt(3));if(seco(x,y,0)&&!choca(x,y,mt(2)))extras.push({tipo:'carro',x,y,ang:posada.ang+.3})}
  // faroles de gas a lo largo del camino principal
  if(steam&&principal&&!principal.sendero&&!principal.via&&!['emboscada','claro','ruinas'].includes(tipo)){const Lt=largoDe(principal),st=Math.max(40,mt(16));let lado=1;
    for(let sd=st/2;sd<Lt;sd+=st){lado=-lado;const p=puntoEn(principal.L,sd/Lt),off=principal.w/2+Math.max(4,mt(.9)),x=p.x-Math.sin(p.ang)*off*lado,y=p.y+Math.cos(p.ang)*off*lado;
      if(x<10||y<10||x>CW-10||y>CH-10||!seco(x,y,0)||choca(x,y,Math.max(4,mt(1))))continue;extras.push({tipo:'farola',x,y,R:Math.max(7,mt(.8))})}}
  // vegetación y rocas (Lluvia, Clima, Montañas)
  const conif=clamp(.45-cl*1.1,0,1),calido=cl>.4,palmas=calido&&ll>-.1;
  const enClaro=(x,y,R)=>claro&&((x-claro.x)/(claro.rx+R))**2+((y-claro.y)/(claro.ry+R))**2<1;
  const ocupado=(x,y,R)=>!seco(x,y,R*.3)||(bloques.length>0&&enBloque(x,y,R*.9))||!libreCam(x,y,R*.6)||edif.some(b=>Math.hypot(b.x-x,b.y-y)<b.R+R*.7)||extras.some(e=>Math.hypot(e.x-x,e.y-y)<(e.R||e.largo/2||mt(2))+R)||pasos.some(p=>Math.hypot(x-p.x,y-p.y)<p.len/2+R)||(plaza&&Math.hypot(x-plaza.x,y-plaza.y)<plaza.R+R)||enClaro(x,y,R*.5);
  const arboles=[],R0=clamp(mt(3.2),5,140),paso=R0*1.5,dn=tipo==='claro'?Math.max(dens,.85):tipo==='emboscada'?Math.max(dens,.78):dens;
  for(let y=-R0;y<CH+R0;y+=paso)for(let x=-R0;x<CW+R0;x+=paso){const X2=x+(r()-.5)*paso*.9,Y2=y+(r()-.5)*paso*.9;
    const bos=fbm(nz2,X2/CW*2.4,Y2/CH*2.4,3),p=sstep(.5-dn,.78-dn,bos)*.95+.03*dn;if(r()>p)continue;
    const R=R0*(.7+r()*.75);if(ocupado(X2,Y2,R))continue;const q=r();arboles.push({x:X2,y:Y2,R:palmas&&q<.6?R*.9:R,c:q<conif?'conifera':palmas&&q<.6?'palmera':calido&&ll<0?'acacia':'frondoso',v:r()})}
  if(apoc)for(const t of arboles)if(r()<.72){t.c='muerto';t.R*=.85}
  if(volc){for(let q=arboles.length-1;q>=0;q--)if(q%3)arboles.splice(q,1);for(const t of arboles){t.c='muerto';t.R*=.8}}
  arboles.push(...fijos);
  const rocas=[],nRoc=Math.round(3+230*Math.pow(m,1.6)),bigN=Math.round(22*m*m)+(tipo==='ruinas'?6:0);
  for(let t=0;t<(nRoc+bigN)*6&&rocas.length<nRoc+bigN;t++){const big=rocas.length<bigN,R=clamp(mt(big?2.5+r()*5:.4+r()*1.4),3,big?220:70);
    const x=tipo==='ruinas'&&big?X.x+(r()-.5)*CW*.3:r()*CW,y=tipo==='ruinas'&&big?X.y+(r()-.5)*CH*.4:r()*CH;
    if(r()<.1&&rioP){const k=idxL(x,y);if(dA[k]>0||dA[k]<-orillaW-rioP.w*.3)continue}else if(ocupado(x,y,R))continue;
    const pts=[];const nl=big?12:9;for(let k=0;k<nl;k++){const a=k/nl*Math.PI*2+r()*.3;pts.push([Math.cos(a)*R*(.7+r()*.35),Math.sin(a)*R*(.55+r()*.35)])}rocas.push({x,y,R,pts,big})}
  // Rocas: ninguna encima de un camino, un puente o un vado, y las piedras sueltas solo en suelo rocoso o junto a un peñasco.
  // Se quitan al final para no cambiar el azar del resto del mapa.
  {const grandes=rocas.filter(q=>q.big),mg=Math.max(2,mt(.4));
    for(let i=rocas.length-1;i>=0;i--){const q=rocas[i];
      if(!libreCam(q.x,q.y,q.R+mg)||pasos.some(p=>Math.hypot(q.x-p.x,q.y-p.y)<p.len/2+q.R+mg)){rocas.splice(i,1);continue}
      if(q.big)continue;
      const junto=grandes.some(g=>Math.hypot(g.x-q.x,g.y-q.y)<g.R*2.4+q.R),h=((Math.sin(q.x*12.9898+q.y*78.233)*43758.5453)%1+1)%1;
      if(!junto&&rocosoEn(nz2,nz3,m,q.x/CW,q.y/CH)<.3&&h>.15)rocas.splice(i,1)}}
  const arbustos=[],nAr=Math.round(20+140*dn*(calido&&ll<0?.5:1));for(let t=0;t<nAr*4&&arbustos.length<nAr;t++){const R=clamp(mt(.8+r()*1.3),3,60),x=r()*CW,y=r()*CH;if(!ocupado(x,y,R))arbustos.push({x,y,R})}
  const juncos=[];if(ll>-.5){for(const a of aguas){if(canal)continue;for(let k=0;k<a.L.length;k+=2){if(r()>.25+.4*Math.max(0,ll))continue;const p=a.L[k],q=a.L[Math.min(a.L.length-1,k+1)],an=Math.atan2(q.y-p.y,q.x-p.x),s=r()<.5?1:-1,d=a.w/2+orillaW*(.3+r()*.8);if(pasos.some(pp=>Math.hypot(pp.x-p.x,pp.y-p.y)<pp.w*1.2))continue;juncos.push({x:p.x-Math.sin(an)*d*s,y:p.y+Math.cos(an)*d*s,R:Math.max(3,mt(.7+r()*.6))})}}
    for(const e of estanques)for(let k=0;k<e.pts.length;k+=2)if(r()<.6)juncos.push({x:e.pts[k].x,y:e.pts[k].y,R:Math.max(3,mt(.7+r()*.6))});
    for(const mz of marismas)for(let k=0;k<12;k++){const a=r()*6.28,d=Math.sqrt(r());juncos.push({x:mz.x+Math.cos(a)*mz.rx*d,y:mz.y+Math.sin(a)*mz.ry*d,R:Math.max(3,mt(.7+r()*.6))})}}
  const matas=[];for(let t=0;t<Math.round(200+500*Math.max(.1,dn));t++){const x=r()*CW,y=r()*CH;if(seco(x,y,2)&&libreCam(x,y,2))matas.push({x,y,a:r()*Math.PI})}
  // nombres
  const lugar=AN?AN.nombre:nom(L,'escena|lugar'),nRio=rioP?(AN&&AN.rio&&!canal&&!rioP.arroyo?AN.rio:(canal?(volc?'Canal de Lava de ':'Estrecho de '):rioP.arroyo?(volc?'Reguero de Lava ':'Arroyo '):volc?'Río de Lava ':'Río ')+nom(L,'escena|rio')):null,nLago=lago?(volc?'Lago de Lava ':'Lago ')+nom(L,'escena|lago'):null;
  const especiales=[];
  if(pasoPrincipal)especiales.push({tipo:pasoPrincipal.tipo==='vado'?'Vado':'Puente',nombre:(pasoPrincipal.tipo==='vado'?'Vado de ':'Puente de ')+lugar,x:pasoPrincipal.x,y:pasoPrincipal.y,rasgos:(pasoPrincipal.tipo==='vado'?'paso de piedras':pasoPrincipal.tipo==='piedra'?'de piedra':pasoPrincipal.tipo==='hierro'?'de hierro remachado':'de madera')+(nRio?', sobre el '+nRio:''),paso:true});
  if(tipo==='cruce'&&steam)especiales.push({tipo:'Paso a nivel',nombre:'Paso a nivel de '+lugar,x:X.x,y:X.y,rasgos:'el camino cruza la vía del tren; poste con indicaciones',paso:true});
  else if(tipo==='cruce')especiales.push({tipo:'Encrucijada',nombre:'Encrucijada de '+lugar,x:X.x,y:X.y,rasgos:'dos caminos se cruzan; poste con indicaciones',paso:true});
  if(tipo==='claro')especiales.push({tipo:rasgoTipo==='campamento'?'Campamento':'Círculo de piedras',nombre:(rasgoTipo==='campamento'?'Campamento del ':'Piedras de ')+(rasgoTipo==='campamento'?'Claro':lugar),x:claro.x,y:claro.y,rasgos:rasgoTipo==='campamento'?'tiendas alrededor de una fogata':'menhires antiguos alrededor de un altar',paso:true});
  if(tipo==='ruinas')especiales.push({tipo:'Ruinas',nombre:(nord?'Fortín de ':'Torre de ')+lugar,x:X.x,y:X.y,rasgos:'torre derruida y muros caídos',paso:true});
  if(pasoPrincipal&&pasoPrincipal.roto)especiales[0]={...especiales[0],tipo:'Puente roto',nombre:'Puente roto de '+lugar,rasgos:'el tramo central se derrumbó'+(nRio?'; cruzaba el '+nRio:'')};
  if(tipo==='emboscada'){const c=extras.find(e=>e.tipo==='carrovolcado');especiales.push({tipo:'Paso',nombre:'Paso de '+lugar,x:c.x,y:c.y,rasgos:'camino estrecho entre árboles; un árbol caído y un carro volcado cortan el paso',paso:true})}
  if(entrada)especiales.push(steam?{tipo:'Mina',nombre:'Mina de '+lugar,x:entrada.x,y:entrada.y,rasgos:'bocamina con raíles y vagonetas que entran en el peñasco',paso:true}:{tipo:'Mazmorra',nombre:(nord?'Túmulo de ':apoc?'Búnker de ':'Puerta de ')+lugar,x:entrada.x,y:entrada.y,rasgos:'escaleras de piedra que bajan bajo el peñasco',paso:true});
  if(recinto){especiales.push({tipo:'Cementerio',nombre:'Cementerio de '+lugar,x:recinto.x,y:recinto.y,rasgos:'tapia de piedra'+(extras.some(e=>e.tipo==='mausoleo')?', tumbas y un mausoleo':' y tumbas'),paso:true});const mz=extras.find(e=>e.tipo==='mausoleo');if(mz){mz.nombre='Cripta de los '+nom(L,'escena|cripta');especiales.push({tipo:'Cripta',nombre:mz.nombre,x:mz.x,y:mz.y,rasgos:'mausoleo de piedra'})}}
  if(fuego)especiales.push({tipo:'Círculo de fuego',nombre:'Círculo de Fuego de '+lugar,x:fuego.x,y:fuego.y,rasgos:(volc?'anillo de basalto y cadenas con runas infernales':'anillo de piedra y cadenas con runas')+' alrededor de una columna de fuego: portal o altar, tú decides',paso:true});
  let nomCast='';
  if(castillo){const cs=castillo;nomCast=(cs.sola?(AN&&/mago/i.test(AN.tipo)?'Torre del mago ':'Torre de '):volc?'Ciudadela de ':nord?'Fortaleza de ':apoc?'Bastión de ':steam?'Fuerte de ':'Castillo de ')+lugar;
    especiales.push({tipo:cs.sola?'Torre':volc?'Ciudadela':nord?'Fortaleza':apoc?'Bastión':steam?'Fuerte':'Castillo',nombre:nomCast,x:cs.x,y:cs.y,rasgos:(cs.empal?'empalizada de troncos con torres de madera':apoc?'murallas con brechas y torres medio caídas':cs.sola?'torre de piedra con su cerca':'muralla de piedra con '+cs.pts.length+' torres')+(cs.foso?', foso y puente levadizo':'')+'; la puerta mira al camino',paso:true});
    if(!cs.sola)especiales.push({tipo:'Puerta',nombre:'Puerta de '+lugar,x:cs.puerta.x,y:cs.puerta.y,rasgos:'cuerpo de guardia entre dos torres'+(cs.foso?', tras el puente levadizo':'')})}
  if(granjaCasa){granjaCasa.nombre='Granja de '+lugar;especiales.push({tipo:'Granja',nombre:granjaCasa.nombre,x:granjaCasa.x,y:granjaCasa.y,rasgos:(campos.length===1?'un campo cercado':campos.length+' campos cercados')+(granero?', granero':'')+(cercas.some(c=>c.corral)?' y corral':'')})}
  if(muelle)especiales.push({tipo:'Muelle',nombre:'Muelle de '+lugar,x:muelle.x+Math.cos(muelle.ang)*muelle.largo/2,y:muelle.y+Math.sin(muelle.ang)*muelle.largo/2,rasgos:'muelle de madera con barcas'+(nLago?', en el '+nLago:'')});
  for(const b of edif){if(b.tipo==='posada'){b.nombre=volc?'Taberna '+hpick(TABERNAS_VOLC,P.seed,'posada'):steam?'Taberna '+hpick(TABERNAS,P.seed,'posada'):(nord?'Salón ':apoc?'Refugio ':'Posada ')+hpick(nombresPosada(tipo,nord,apoc),P.seed,'posada');especiales.push({tipo:steam||volc?'Taberna':nord?'Salón':apoc?'Refugio':'Posada',nombre:b.nombre,x:b.x,y:b.y,rasgos:'junto al camino'})}
    else if(b.tipo==='molino'){b.nombre=(steam?'Molino de vapor de ':'Molino de ')+lugar;especiales.push({tipo:'Molino',nombre:b.nombre,x:b.x,y:b.y,rasgos:'rueda en el río'})}
    else if(b.tipo==='caseta'){b.nombre='Caseta del portazgo';especiales.push({tipo:'Portazgo',nombre:b.nombre,x:b.x,y:b.y,rasgos:'cobra el paso del puente'})}
    else if(b.tipo==='capilla'){b.nombre=(nord?'Hof de ':'Capilla de ')+lugar;especiales.push({tipo:nord?'Hof':'Capilla',nombre:b.nombre,x:b.x,y:b.y,rasgos:nord?'templo de madera junto a la plaza':'junto a la plaza'})}
    else if(b.tipo==='fabrica'){b.nombre='Fábrica de '+lugar;especiales.push({tipo:'Fábrica',nombre:b.nombre,x:b.x,y:b.y,rasgos:'naves de ladrillo y una chimenea humeante'})}
    else if(b.tipo==='estacion'){b.nombre=(tipo==='aldea'?'Estación de ':'Apeadero de ')+lugar;especiales.push({tipo:'Estación',nombre:b.nombre,x:b.x,y:b.y,rasgos:'andén junto a la vía del tren'})}
    else if(b.tipo==='torre'&&castillo){b.nombre=castillo.sola?nomCast:nord?'Salón del jarl':'Torre del homenaje';if(!castillo.sola)especiales.push({tipo:nord?'Salón del jarl':'Torre del homenaje',nombre:b.nombre,x:b.x,y:b.y,rasgos:nord?'gran salón con el trono del jarl y el hogar':'gran salón con el trono, chimenea y escalera a las almenas'})}
    else if(b.tipo==='cuartel'){b.nombre='Cuartel';especiales.push({tipo:'Cuartel',nombre:b.nombre,x:b.x,y:b.y,rasgos:'literas de la guardia y armero'})}
    else if(b.tipo==='herreria'){b.nombre='Herrería';especiales.push({tipo:'Herrería',nombre:b.nombre,x:b.x,y:b.y,rasgos:'fragua, yunque y armas a medio hacer'})}
    else if(b.tipo==='granero'&&b.establo){b.nombre='Establos';especiales.push({tipo:'Establos',nombre:b.nombre,x:b.x,y:b.y,rasgos:'caballos de la guardia y heno'})}
    else if(b.tipo==='cabaña'){b.nombre='Cabaña del leñador';especiales.push({tipo:'Cabaña',nombre:b.nombre,x:b.x,y:b.y,rasgos:'al borde del claro'})}}
  const nCasas=edif.filter(b=>b.tipo==='casa').length;
  const techo=volc||steam?'pizarra':nord?'turba':cl<-.35?'pizarra':(cl>.4&&ll<0)?'adobe':r()<.55?'teja':'paja';
  const towns=(nCasas>=2||plaza)&&tipo!=='granja'?[{nombre:lugar,tipo:AN&&/^(Ciudad|Capital|Metrópoli|Pueblo)$/.test(AN.tipo)?'Arrabal':nCasas>=10?'Aldea':'Caserío',tipoTxt:apoc?'Asentamiento en ruinas':volc?'Poblado tiefling':undefined,pob:apoc?Math.max(2,Math.round(nCasas*1.5)):Math.max(4,nCasas*5),rasgos:[nCasas===1?'1 casa':nCasas+' casas',nRio?'cerca del '+nRio:'tierra adentro',apoc?'casas en ruinas':volc?'casas de basalto con tejados de pizarra roja':techo==='paja'?'tejados de paja':techo==='teja'?'tejados de teja':techo==='pizarra'?'tejados de pizarra':techo==='turba'?'casas largas con techo de turba':'casas de adobe','lengua '+L.n]}]:[];
  const titulo=fuego?'Círculo de Fuego de '+lugar:castillo?nomCast:((apoc&&tipo==='aldea'?'Restos de ':{puente:'Puente de ',vado:'Vado de ',cruce:steam?'Paso a nivel de ':'Encrucijada de ',aldea:AN&&/^(Ciudad|Capital|Metrópoli|Pueblo)$/.test(AN.tipo)?'Arrabal de ':nCasas>=10?'Aldea de ':'Caserío de ',claro:'Claro de ',orilla:volc?'Orilla de Lava de ':'Muelle de ',ruinas:'Ruinas de ',puente_roto:'Puente roto de ',emboscada:'Paso de ',mazmorra:nord?'Túmulo de ':apoc?'Búnker de ':steam?'Mina de ':'Colina de ',granja:'Granja de ',cementerio:'Cementerio de '}[tipo])+lugar);
  if(volc){for(let q=extras.length-1;q>=0;q--)if(extras[q].tipo==='barca')extras.splice(q,1);juncos.length=0}
  const ppal=especiales.find(e=>e.paso),mc=muelle&&{x:muelle.x+Math.cos(muelle.ang)*muelle.largo*.3,y:muelle.y+Math.sin(muelle.ang)*muelle.largo*.3};
  const foco=fuego?{x:fuego.x,y:fuego.y}:castillo?(castillo.sola?{x:castillo.x,y:castillo.y}:{x:castillo.puerta.x*.7+castillo.x*.3,y:castillo.puerta.y*.7+castillo.y*.3}):plaza?{x:plaza.x,y:plaza.y}:pasoPrincipal?{x:pasoPrincipal.x,y:pasoPrincipal.y}:ppal?{x:ppal.x,y:ppal.y}:granjaCasa?{x:granjaCasa.x,y:granjaCasa.y}:mc||{x:X.x,y:X.y};
  return{P,amb,esc:'lugar',escena:true,tipo,mpp,foco,campos,cercas,mt,cl,ll,m,ag,dens:dn,nz,nz2,nz3,aguas,canal,orillaW,caminos,pasos,mar,lago,plaza,claro,estanques,marismas,edif,extras,arboles,rocas,arbustos,juncos,matas,techo,
    dA,dC,LW,LH,S4,towns,especiales,ruinas:[],B:[],nRio,nLago,lugar,enMar,titulo,castillo,fuego,ms:Math.round(performance.now()-t0)};
}

function dibujarEscena(w,estilo,capas){
  const t0=performance.now(),S=ESTILOS[estilo],{mt,cl,ll,m}=w;
  const perg=estilo==='pergamino',noche=estilo==='noche',apoc=w.amb==='apocaliptico',nord=w.amb==='nordico',steam=w.amb==='steampunk',volc=w.amb==='volcanico';
  const tAmb=c=>apoc?mix(ceniza(c,.55),[140,124,100],.12):steam?mix(ceniza(c,.2),[124,112,98],.1):volc?mix(ceniza(c,.85),[78,72,72],.45):c;
  const tone=c=>{c=tAmb(c);return perg?mix([236,224,190],c,.22):noche?mix([24,34,40],c,.34):c};
  const css=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`;
  const tinta=perg?'#3a2817':noche?'rgba(205,222,236,.7)':'rgba(38,30,22,.8)';
  const sombra=perg?'rgba(80,60,30,.18)':noche?'rgba(0,0,0,.35)':'rgba(20,30,10,.28)';
  const sdx=Math.max(2,mt(.9)),sdy=Math.max(2,mt(.9));
  ctx.setLineDash([]);ctx.lineCap='round';ctx.lineJoin='round';try{ctx.letterSpacing='0px'}catch(e){}
  // paleta del suelo según temperatura y lluvia
  const nieveC=[236,240,245],tundra=[150,156,128],templado=[116,160,78],frondoso=[78,136,60],seco=[180,166,98],arenaD=[224,198,138];
  let base=cl<-.5?mix(tundra,nieveC,clamp((-cl-.5)/.4,0,1)):cl<0?mix(templado,tundra,-cl/.5*.85):cl<.5?mix(templado,seco,cl/.5*.8):mix(mix(templado,seco,.8),arenaD,clamp((cl-.5)/.4,0,1));
  const nieve=clamp((-cl-.45)/.35,0,1),desierto=clamp((cl-.55)/.35,0,1)*clamp(.6-ll,0,1);
  if(ll>0)base=mix(base,frondoso,ll*.65*(1-nieve)*(1-desierto*.5));else base=mix(base,seco,-ll*.6*(1-nieve));
  const claro=mix(base,[214,222,150],.4),oscuro=mix(base,[50,90,46],.42),tierra=desierto>.3?[196,160,110]:[156,128,90],humedo=nieve>.5?[205,215,225]:[78,128,70],roca=[150,146,138];
  // el suelo sigue al recorte del mapa de combate: así combina con el paraje de 100 m del que sale
  const {LW,LH,S4,dA,nz,nz2,nz3}=w,rec=w.recorte||{x:0,y:0,f:1},U=i=>rec.x+i/LW*rec.f,V=j=>rec.y+j/LH*rec.f,img=new ImageData(LW,LH),d=img.data,Hh=new Float32Array(LW*LH),rkA=new Float32Array(LW*LH),amp=.6+6*m;
  for(let j=0;j<LH;j++)for(let i=0;i<LW;i++)Hh[j*LW+i]=fbm(nz3,U(i)*2.6+7,V(j)*2.6*.5625+7,4)*amp;
  for(let j=0;j<LH;j++)for(let i=0;i<LW;i++){const k=j*LW+i,x=U(i),y=V(j)*.5625,px0=(i+.5)*S4,py0=(j+.5)*S4;
    const n=fbm(nz,x*7,y*7,4),n2=fbm(nz2,x*16+5,y*16,3);
    // manchas de hierba suaves: antes eran muy oscuras y parecían sombras de nubes o agujeros
    let c=mix(base,claro,sstep(.05,.45,n)*.32);c=mix(c,oscuro,sstep(-.05,-.45,n)*.18);
    const dt=.36-.32*Math.max(0,-ll)-.2*desierto-(apoc?.14:0);c=mix(c,tierra,sstep(dt,dt+.14,n2)*.42);
    const rk=rocosoEn(nz2,nz3,m,U(i),V(j));rkA[k]=rk;if(rk>0)c=mix(c,roca,rk*.32)
    const dw=dA[k];if(dw<mt(9)&&!w.canal)c=mix(c,humedo,(1-Math.max(0,dw)/mt(9))*.45);
    for(const mz of w.marismas){const ca=Math.cos(mz.a),sa=Math.sin(mz.a),dx=px0-mz.x,dy=py0-mz.y,u=(dx*ca+dy*sa)/mz.rx,v=(-dx*sa+dy*ca)/mz.ry,q=u*u+v*v;if(q<1.4)c=mix(c,tone([96,122,72]),sstep(1.4,.5,q+.25*n)*.5)}
    if(w.plaza){const q=Math.hypot(px0-w.plaza.x,py0-w.plaza.y)/w.plaza.R;if(q<1.15)c=mix(c,tierra,sstep(1.15,.85,q+.15*n2))}
    if(w.castillo&&enPoligono(w.castillo.pts,px0,py0))c=mix(c,tierra,.55+.2*sstep(-.3,.3,n2)); // patio de armas de tierra pisada
    if(w.claro){const q=((px0-w.claro.x)/w.claro.rx)**2+((py0-w.claro.y)/w.claro.ry)**2;if(q<1.2)c=mix(c,claro,sstep(1.2,.6,q)*.4)}
    const gx=(Hh[j*LW+Math.min(LW-1,i+1)]-Hh[j*LW+Math.max(0,i-1)]),gy=(Hh[Math.min(LH-1,j+1)*LW+i]-Hh[Math.max(0,j-1)*LW+i]);
    const s=clamp(1+(-gx-gy)*.7,.9,1.08);c=tone(c);d[k*4]=c[0]*s;d[k*4+1]=c[1]*s;d[k*4+2]=c[2]*s;d[k*4+3]=255}
  const off=document.createElement('canvas');off.width=LW;off.height=LH;off.getContext('2d').putImageData(img,0,0);
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(off,0,0,CW,CH);
  {const im=ctx.getImageData(0,0,CW,CH),q=im.data,g=perg?12:6,vig=perg?.34:noche?.3:.1;
    for(let yy=0;yy<CH;yy++)for(let xx=0;xx<CW;xx++){const o=(yy*CW+xx)*4,gr=((((xx*73856093)^(yy*19349663))>>>0)%997/997-.5)*g,vx=xx/CW-.5,vy=yy/CH-.5,vg=1-vig*Math.pow(Math.min(1,(vx*vx+vy*vy)*2.2),1.6);
      q[o]=(q[o]+gr)*vg;q[o+1]=(q[o+1]+gr)*vg;q[o+2]=(q[o+2]+gr)*vg}
    ctx.putImageData(im,0,0)}
  ctx.strokeStyle=perg?'rgba(70,55,30,.35)':noche?'rgba(140,170,150,.18)':css(mix(oscuro,[30,60,30],.4),.35);ctx.lineWidth=Math.max(1,mt(.08));
  // grava: piedrecitas sobre el suelo rocoso, para que se lea como pedregal y no como una mancha gris
  if(m>.15){const st=Math.max(7,mt(.7)),rr=mulberry(7331),gc=css(tone([118,114,106]),.8),gl=css(tone([196,192,182]),.7);
    for(let y=st/2;y<CH;y+=st)for(let x=st/2;x<CW;x+=st){const X2=x+(rr()-.5)*st,Y2=y+(rr()-.5)*st,R=Math.max(2.2,mt(.12+rr()*.2)),q=rr();
      const ki=clamp(Math.floor(Y2/S4),0,LH-1)*LW+clamp(Math.floor(X2/S4),0,LW-1);if(rkA[ki]<.3||q>rkA[ki]*1.1||dA[ki]<R||(w.dC&&w.dC[ki]<R))continue;
      ctx.beginPath();ctx.ellipse(X2,Y2,R,R*.75,q*3,0,Math.PI*2);ctx.fillStyle=gc;ctx.fill();ctx.beginPath();ctx.ellipse(X2-R*.25,Y2-R*.25,R*.45,R*.32,q*3,0,Math.PI*2);ctx.fillStyle=gl;ctx.fill()}}
  const lm=Math.max(3,mt(.35));
  for(const t of w.matas){ctx.beginPath();for(const a of[-.5,0,.5]){ctx.moveTo(t.x,t.y);ctx.lineTo(t.x+Math.sin(a+t.a*.2)*lm,t.y-Math.cos(a)*lm)}ctx.stroke()}
  // campos de cultivo
  for(const f of w.campos||[]){ctx.save();ctx.beginPath();f.pts.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.clip();
    const fondo={trigo:[206,178,96],huerta:[116,90,62],barbecho:[146,112,78],pasto:[132,170,86]}[f.cultivo],surco={trigo:[176,146,70],huerta:[78,128,58],barbecho:[118,88,58],pasto:[154,190,104]}[f.cultivo];
    ctx.fillStyle=css(tone(fondo));ctx.fillRect(f.x-f.w,f.y-f.w,f.w*2,f.w*2);ctx.translate(f.x,f.y);ctx.rotate(f.ang);
    const sp=Math.max(5,mt(f.cultivo==='pasto'?2.2:.9));ctx.strokeStyle=css(tone(surco),f.cultivo==='pasto'?.5:.85);ctx.lineWidth=Math.max(1.5,sp*(f.cultivo==='huerta'?.45:.3));
    if(f.cultivo==='huerta'){ctx.setLineDash([Math.max(3,sp*.5),Math.max(2,sp*.35)])}
    for(let y=-f.d/2+sp/2;y<f.d/2;y+=sp){ctx.beginPath();ctx.moveTo(-f.w/2,y);ctx.lineTo(f.w/2,y);ctx.stroke()}ctx.setLineDash([]);ctx.restore()}
  // agua
  const hielo=nieve>.6;
  // en Volcánico el agua es lava: brilla igual de día que de noche (no se apaga con el tono del estilo)
  const lv=c=>perg?tone(c):c;
  const agua=volc?lv([244,112,24]):tone(hielo?[150,180,205]:apoc?[100,116,76]:steam?[84,120,142]:[72,132,188]),aguaH=volc?lv([255,204,80]):tone(hielo?[120,155,185]:apoc?[74,90,56]:steam?[58,90,116]:[48,98,160]),barro=volc?lv([46,28,24]):tone(nieve>.5?[205,210,215]:desierto>.3?[214,190,140]:[146,120,86]),arena=volc?lv([46,28,24]):tone([224,206,160]),marA=volc?lv([232,96,20]):tone(apoc?[74,94,80]:[60,116,176]),marH=volc?lv([255,190,70]):tone(apoc?[54,72,62]:[40,86,150]);
  const trazar=L=>{ctx.beginPath();L.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y))};
  const pol=(P2,cerrar=true)=>{ctx.beginPath();P2.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));if(cerrar)ctx.closePath()};
  const lineasAgua=(L,ancho,col)=>{const N=normalesDe(L);ctx.strokeStyle=col;ctx.lineWidth=Math.max(1,ancho/70);ctx.setLineDash([Math.max(14,mt(5)),Math.max(18,mt(7))]);
    for(const f of[-.34,-.16,.06,.24,.38]){ctx.lineDashOffset=f*97;trazar(offsetDe(L,N,f*ancho));ctx.stroke()}ctx.setLineDash([]);ctx.lineDashOffset=0};
  // charcos en las ciénagas (posiciones fijas según la ciénaga, sin tocar el azar del mapa)
  for(const mz of w.marismas){const rr=mulberry(Math.floor(mz.a*1e6)+17),ca=Math.cos(mz.a),sa=Math.sin(mz.a),n=clamp(Math.round(mz.rx*mz.ry/(mt(2.6)*mt(2.6))),3,14);
    for(let k=0;k<n;k++){const a=rr()*Math.PI*2,dd=Math.sqrt(rr())*.62,u=Math.cos(a)*dd*mz.rx,v=Math.sin(a)*dd*mz.ry,x=mz.x+u*ca-v*sa,y=mz.y+u*sa+v*ca,R=Math.max(4,Math.min(mz.ry*.4,mt(.6+rr()*1.3)));if(dA[clamp(Math.floor(y/S4),0,LH-1)*LW+clamp(Math.floor(x/S4),0,LW-1)]<R*1.5)continue;
      ctx.beginPath();ctx.ellipse(x,y,R*1.4,R,mz.a+(rr()-.5),0,Math.PI*2);ctx.fillStyle=css(barro,.55);ctx.fill();ctx.beginPath();ctx.ellipse(x,y,R*1.2,R*.8,mz.a+(rr()-.5)*.6,0,Math.PI*2);ctx.fillStyle=css(volc?tone([206,182,62]):agua,.85);ctx.fill()}}
  for(const e of w.estanques){pol(e.pts);ctx.strokeStyle=css(barro);ctx.lineWidth=w.orillaW*2;ctx.stroke();pol(e.pts);ctx.fillStyle=css(agua);ctx.fill();ctx.strokeStyle=css(aguaH,.6);ctx.lineWidth=2;ctx.stroke();
    if(!hielo&&!volc){const rr=mulberry(Math.floor(e.x*7+e.y));for(let k=0;k<Math.round(e.R/12);k++){const a=rr()*6.28,dd=rr()*e.R*.6,x=e.x+Math.cos(a)*dd,y=e.y+Math.sin(a)*dd*.8,R=Math.max(3,mt(.5));
      ctx.beginPath();ctx.arc(x,y,R,.4,Math.PI*2);ctx.lineTo(x,y);ctx.closePath();ctx.fillStyle=css(tone([90,150,70]),.9);ctx.fill()}}}
  if(volc){ctx.save();ctx.globalCompositeOperation=perg?'source-over':'screen';for(const a of w.aguas){trazar(a.L);ctx.strokeStyle='rgba(255,110,30,.22)';ctx.lineWidth=a.w+w.orillaW*2+Math.max(18,mt(5));ctx.stroke()}for(const e of w.estanques){pol(e.pts);ctx.strokeStyle='rgba(255,110,30,.2)';ctx.lineWidth=Math.max(18,mt(5));ctx.stroke()}ctx.restore()}
  for(const a of w.aguas){const cA=w.canal?marA:agua,cH=w.canal?marH:aguaH,cO=w.canal?arena:barro;
    trazar(a.L);ctx.strokeStyle=css(mix(cO,[60,45,30],.35));ctx.lineWidth=a.w+w.orillaW*2+3;ctx.stroke();
    trazar(a.L);ctx.strokeStyle=css(cO);ctx.lineWidth=a.w+w.orillaW*2;ctx.stroke();
    trazar(a.L);ctx.strokeStyle=css(cA);ctx.lineWidth=a.w;ctx.stroke();
    trazar(a.L);ctx.strokeStyle=css(cH,.55);ctx.lineWidth=a.w*.5;ctx.stroke();
    if(a.w>14)lineasAgua(a.L,a.w,perg?'rgba(60,70,80,.35)':apoc?'rgba(160,176,120,.22)':'rgba(235,245,255,.32)')}
  const aguaGrande=(pts,tipoM,colA,colH)=>{const cam=()=>{ctx.beginPath();if(tipoM==='isla')ctx.rect(-400,-400,CW+800,CH+800);pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()};
    const regla=tipoM==='isla'?'evenodd':'nonzero',costa=()=>{ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));if(tipoM==='isla')ctx.closePath()};
    costa();ctx.strokeStyle=css(tipoM==='lago'?barro:arena);ctx.lineWidth=Math.max(14,mt(tipoM==='lago'?3:9))*2;ctx.stroke();
    cam();ctx.fillStyle=css(colA);ctx.fill(regla);
    ctx.save();cam();ctx.clip(regla);const sp=Math.max(9,mt(3));
    for(let k=4;k>=1;k--){costa();ctx.strokeStyle=perg?'rgba(70,60,45,.35)':'rgba(230,242,255,.3)';ctx.lineWidth=2*k*sp+2;ctx.stroke();costa();ctx.strokeStyle=css(mix(colA,colH,k/5));ctx.lineWidth=2*k*sp-1;ctx.stroke()}
    costa();ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=Math.max(3,mt(.8));ctx.stroke();ctx.restore();
    costa();ctx.strokeStyle=perg?'rgba(58,40,23,.7)':'rgba(30,50,70,.45)';ctx.lineWidth=1.6;ctx.stroke()};
  if(w.lago)aguaGrande(w.lago.pts,'lago',agua,aguaH);
  if(w.mar)aguaGrande(w.mar.pts,w.mar.tipo,marA,marH);
  // caminos (recortados a tierra firme)
  const tierraC=tone(nieve>.5?[196,190,180]:desierto>.3?[206,176,128]:[178,148,104]);
  ctx.save();if(w.mar||w.lago){ctx.beginPath();if(!(w.mar&&w.mar.tipo==='isla'))ctx.rect(-400,-400,CW+800,CH+800);for(const g of[w.mar,w.lago])if(g){g.pts.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath()}ctx.clip('evenodd')}
  for(const c of w.caminos){if(c.via!==true)continue;trazar(c.L);ctx.strokeStyle=css(tone([84,80,76]),.6);ctx.lineWidth=c.w+Math.max(3,mt(.8));ctx.stroke();trazar(c.L);ctx.strokeStyle=css(tone([150,144,134]));ctx.lineWidth=c.w;ctx.stroke()}
  for(const c of w.caminos){if(c.via===true)continue;trazar(c.L);ctx.strokeStyle=css(mix(tierraC,[60,50,30],.35),.5);ctx.lineWidth=c.w+Math.max(3,mt(1.2));ctx.stroke()}
  for(const c of w.caminos){if(c.via===true)continue;trazar(c.L);ctx.strokeStyle=css(tierraC);ctx.lineWidth=c.w;ctx.stroke()}
  for(const c of w.caminos)if(!c.sendero&&!c.via){const N=normalesDe(c.L);ctx.strokeStyle=css(mix(tierraC,[70,50,30],.4),.55);ctx.lineWidth=Math.max(1,mt(.22));ctx.setLineDash([Math.max(10,mt(7)),Math.max(3,mt(1.2))]);for(const f of[-.24,.24]){trazar(offsetDe(c.L,N,f*c.w));ctx.stroke()}ctx.setLineDash([])}
  if(w.ll>.45)for(const c of w.caminos){if(c.via)continue;const rr=mulberry(c.L.length*31);for(let k=0;k<6;k++){const p=c.L[Math.floor(rr()*c.L.length)],R=Math.max(4,mt(.6+rr()*.8));ctx.beginPath();ctx.ellipse(p.x,p.y,R*1.4,R,rr()*3,0,Math.PI*2);ctx.fillStyle=css(agua,.55);ctx.fill()}}
  // vías: traviesas y raíles (también la vía estrecha de la mina)
  const acero=css(tone([66,68,74])),brillo=css(tone([186,190,198]),.8),madera=css(tone([104,74,48]));
  const traviesas=(L,sp,tw,lw)=>{ctx.strokeStyle=madera;ctx.lineWidth=lw;ctx.beginPath();let pos=0,next=sp/2;
    for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],L2=Math.hypot(b.x-a.x,b.y-a.y);if(!L2)continue;const nx=-(b.y-a.y)/L2,ny=(b.x-a.x)/L2;
      while(next<=pos+L2){const t=(next-pos)/L2,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;ctx.moveTo(x-nx*tw/2,y-ny*tw/2);ctx.lineTo(x+nx*tw/2,y+ny*tw/2);next+=sp}pos+=L2}ctx.stroke()};
  const railes=(L,gw,lw)=>{const N=normalesDe(L);for(const s0 of[-1,1]){trazar(offsetDe(L,N,s0*gw));ctx.strokeStyle=acero;ctx.lineWidth=lw;ctx.stroke();trazar(offsetDe(L,N,s0*gw-lw*.3));ctx.strokeStyle=brillo;ctx.lineWidth=Math.max(.6,lw*.35);ctx.stroke()}};
  for(const c of w.caminos){if(!c.via)continue;const est=c.via==='estrecha';
    traviesas(c.L,Math.max(4,mt(est?.8:.65)),est?Math.max(5,mt(1.3)):Math.max(8,mt(2.6)),Math.max(2,mt(est?.18:.24)));
    railes(c.L,est?Math.max(2,mt(.45)):Math.max(3,mt(.72)),Math.max(1.5,mt(est?.1:.14)))}
  ctx.restore();
  // peñasco de la mazmorra
  for(const e of w.extras){if(e.tipo!=='penasco')continue;const P2=e.pts,cx=P2.reduce((t,q)=>t+q.x,0)/P2.length,cy=P2.reduce((t,q)=>t+q.y,0)/P2.length;
    pol(P2.map(q=>({x:q.x+sdx*3,y:q.y+sdy*3})));ctx.fillStyle=sombra;ctx.fill();
    const rocaA=tone(nieve>.5?[176,180,186]:[138,132,122]),rocaC=tone(nieve>.5?[226,230,236]:[176,170,158]),rocaO=tone([96,92,86]);
    const Rm=Math.max(...P2.map(q=>Math.hypot(q.x-cx,q.y-cy)));
    pol(P2);ctx.fillStyle=css(mix(rocaA,[60,56,52],.35));ctx.fill();
    const capa=(t,col)=>{ctx.beginPath();P2.forEach((q,i)=>{const x=cx+(q.x-cx)*t-Rm*.04*(1-t)*6,y=cy+(q.y-cy)*t-Rm*.04*(1-t)*6;i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fillStyle=col;ctx.fill()};
    capa(.9,css(rocaA));const g=ctx.createRadialGradient(cx-Rm*.35,cy-Rm*.35,Rm*.1,cx,cy,Rm);g.addColorStop(0,css(rocaC));g.addColorStop(1,css(rocaA));capa(.78,g);capa(.5,css(mix(rocaC,[255,255,255],.08),.6));
    ctx.save();pol(P2);ctx.clip();const rr=mulberry(Math.floor(cx*3+cy));
    for(let k=0;k<P2.length;k++){const q=P2[k],dx=q.x-cx,dy=q.y-cy,L2=Math.hypot(dx,dy),ux=dx/L2,uy=dy/L2,lado=(ux+uy)>0;if(rr()<.25)continue;const largo=Rm*(lado?.16:.08)*(.6+rr()*.6);
      ctx.beginPath();ctx.moveTo(q.x,q.y);ctx.lineTo(q.x-ux*largo,q.y-uy*largo);ctx.strokeStyle=css(rocaO,lado?.75:.4);ctx.lineWidth=Math.max(1.5,mt(.2));ctx.stroke()}
    for(let k=0;k<26;k++){const a=rr()*6.28,d=rr()*Rm*.6,x=cx+Math.cos(a)*d,y=cy+Math.sin(a)*d*.8,L2=Math.max(8,mt(1+rr()*2.5)),b=rr()*6.28;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(b)*L2,y+Math.sin(b)*L2);ctx.lineTo(x+Math.cos(b+.6)*L2*1.5,y+Math.sin(b+.6)*L2*1.5);ctx.strokeStyle=css(rocaO,.45);ctx.lineWidth=Math.max(1,mt(.1));ctx.stroke()}
    if(nieve>.3){capa(.45,'rgba(240,244,248,.75)')}
    ctx.restore();pol(P2);ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(2,mt(.3));ctx.stroke()}
  for(const e of w.extras){if(e.tipo!=='entrada')continue;const W2=e.w;ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);
    ctx.save();pol(e.pts.map(q=>{const dx=q.x-e.x,dy=q.y-e.y,c=Math.cos(-e.ang),s2=Math.sin(-e.ang);return{x:dx*c-dy*s2,y:dx*s2+dy*c}}));ctx.clip();
    const fondo=ctx.createLinearGradient(0,0,W2*1.6,0);fondo.addColorStop(0,'rgba(40,34,30,1)');fondo.addColorStop(1,'rgba(4,4,6,1)');ctx.fillStyle=fondo;ctx.fillRect(-W2*.05,-W2*.42,W2*1.7,W2*.84);
    if(steam){const gw=Math.max(2,mt(.45));ctx.strokeStyle='rgba(120,90,60,.8)';ctx.lineWidth=Math.max(2,mt(.18));for(let x=0;x<W2*1.4;x+=Math.max(4,mt(.8))){ctx.beginPath();ctx.moveTo(x,-gw*1.6);ctx.lineTo(x,gw*1.6);ctx.stroke()}
      for(const s0 of[-1,1]){const g2=ctx.createLinearGradient(0,0,W2*1.4,0);g2.addColorStop(0,'rgba(190,194,200,.95)');g2.addColorStop(1,'rgba(60,62,66,0)');ctx.strokeStyle=g2;ctx.lineWidth=Math.max(1.5,mt(.1));ctx.beginPath();ctx.moveTo(-W2*.1,s0*gw);ctx.lineTo(W2*1.4,s0*gw);ctx.stroke()}
      ctx.fillStyle='rgba(120,96,64,.9)';for(const s0 of[-1,1])ctx.fillRect(0,s0*W2*.42-Math.max(2,mt(.15)),W2*1.2,Math.max(4,mt(.3)))}
    else{const nE=6;for(let k=0;k<nE;k++){const x=k*W2*1.5/nE,c=Math.round(150-k*22);ctx.fillStyle=`rgba(${c},${c-6},${c-14},${.9-k*.12})`;ctx.fillRect(x,-W2*.4,W2*1.5/nE*.82,W2*.8)}}
    ctx.restore();const pil=Math.max(6,W2*.2);ctx.fillStyle=css(tone([186,180,168]));ctx.strokeStyle=tinta;ctx.lineWidth=1.4;
    for(const s0 of[-1,1]){ctx.fillRect(-pil*.6,s0*W2*.5-pil/2,pil*1.3,pil);ctx.strokeRect(-pil*.6,s0*W2*.5-pil/2,pil*1.3,pil)}
    ctx.fillStyle=css(tone([166,160,148]));ctx.fillRect(-pil*.25,-W2*.5,pil*.5,W2);ctx.strokeRect(-pil*.25,-W2*.5,pil*.5,W2);ctx.restore();
    if(noche||true){const g=ctx.createRadialGradient(e.x,e.y,0,e.x,e.y,W2*1.3);g.addColorStop(0,'rgba(0,0,0,.25)');g.addColorStop(1,'rgba(0,0,0,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(e.x,e.y,W2*1.3,0,Math.PI*2);ctx.fill()}}
  // cercas de campos y corrales
  for(const c of w.cercas||[]){const col=css(tone([126,92,58])),pts=c.pts;ctx.strokeStyle=css(tone([60,44,28]),.35);ctx.lineWidth=Math.max(2,mt(.25));trazar(pts.map(q=>({x:q.x+sdx*.5,y:q.y+sdy*.5})));ctx.stroke();
    ctx.strokeStyle=col;ctx.lineWidth=Math.max(1.6,mt(.16));trazar(pts);ctx.stroke();const st=Math.max(10,mt(2.4)),ps=Math.max(3,mt(.3));ctx.fillStyle=css(tone([92,64,40]));
    for(let i=0;i<pts.length-1;i++){const a=pts[i],b=pts[i+1],L2=Math.hypot(b.x-a.x,b.y-a.y),n=Math.max(1,Math.round(L2/st));for(let k=0;k<n;k++){const x=a.x+(b.x-a.x)*k/n,y=a.y+(b.y-a.y)*k/n;ctx.fillRect(x-ps/2,y-ps/2,ps,ps)}}}
  // vados
  for(const p of w.pasos)if(p.tipo==='vado'){ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.ang);ctx.fillStyle=css(mix(agua,[220,230,235],.35),.75);ctx.fillRect(-p.len/2,-p.w/2,p.len,p.w);
    const rr=mulberry(Math.floor(p.x+p.y*3)),n=Math.max(4,Math.round(p.len/Math.max(10,mt(1.1))));for(let k=0;k<n;k++){const x=-p.len/2+(k+.5)*p.len/n,y=(rr()-.5)*p.w*.5,R=Math.max(4,mt(.45+rr()*.25));
      ctx.beginPath();ctx.ellipse(x+2,y+2,R,R*.8,0,0,Math.PI*2);ctx.fillStyle='rgba(0,0,0,.25)';ctx.fill();ctx.beginPath();ctx.ellipse(x,y,R,R*.8,rr(),0,Math.PI*2);ctx.fillStyle=css(tone([170,164,150]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.stroke()}
    ctx.strokeStyle='rgba(255,255,255,.5)';ctx.lineWidth=Math.max(1,mt(.12));for(const s of[-1,1]){ctx.beginPath();ctx.moveTo(-p.len/2,s*p.w*.45);ctx.quadraticCurveTo(0,s*p.w*.6,p.len/2,s*p.w*.45);ctx.stroke()}ctx.restore()}
  // juncos, rocas y arbustos
  ctx.lineWidth=Math.max(1,mt(.1));
  for(const j of w.juncos){ctx.strokeStyle=perg?'rgba(58,40,23,.6)':css(tone([70,110,50]),.85);ctx.beginPath();for(const a of[-.6,-.25,0,.3,.6]){ctx.moveTo(j.x,j.y);ctx.lineTo(j.x+Math.sin(a)*j.R*1.4,j.y-Math.cos(a)*j.R*1.4)}ctx.stroke()}
  for(const k of w.rocas){const pth=(dx,dy,s)=>{ctx.beginPath();k.pts.forEach((p,i)=>i?ctx.lineTo(k.x+dx+p[0]*s,k.y+dy+p[1]*s):ctx.moveTo(k.x+dx+p[0]*s,k.y+dy+p[1]*s));ctx.closePath()};
    pth(sdx*(k.big?1.6:.8),sdy*(k.big?1.6:.8),1);ctx.fillStyle=sombra;ctx.fill();pth(0,0,1);ctx.fillStyle=css(tone(nieve>.5?[176,180,186]:[150,146,138]));ctx.fill();
    pth(-k.R*.15,-k.R*.15,.62);ctx.fillStyle=css(tone(nieve>.5?[236,240,245]:[186,182,174]));ctx.fill();
    if(k.big){ctx.strokeStyle=css(tone([110,106,100]),.7);ctx.lineWidth=Math.max(1,k.R/30);for(let q=0;q<3;q++){const a=q*2.1+k.x;ctx.beginPath();ctx.moveTo(k.x+Math.cos(a)*k.R*.1,k.y+Math.sin(a)*k.R*.1);ctx.lineTo(k.x+Math.cos(a)*k.R*.6,k.y+Math.sin(a)*k.R*.5);ctx.stroke()}}
    pth(0,0,1);ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(1,k.R/14);ctx.stroke()}
  for(const b of w.arbustos){ctx.beginPath();ctx.ellipse(b.x+sdx*.6,b.y+sdy*.6,b.R*1.1,b.R*.9,0,0,Math.PI*2);ctx.fillStyle=sombra;ctx.fill();
    for(const [dx,dy,s] of[[-.4,.1,.7],[.4,.15,.7],[0,-.3,.75]]){ctx.beginPath();ctx.arc(b.x+dx*b.R,b.y+dy*b.R,b.R*s,0,Math.PI*2);ctx.fillStyle=css(tone(desierto>.3?[140,140,80]:[70,116,58]));ctx.fill();if(perg){ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.stroke()}}}
  // muelle, barcas, ruinas, menhires, fogata
  const hueso=(x,y,a,L2)=>{ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.strokeStyle=css(tone([232,226,206]));ctx.lineWidth=Math.max(2,L2*.18);ctx.beginPath();ctx.moveTo(-L2/2,0);ctx.lineTo(L2/2,0);ctx.stroke();ctx.fillStyle=css(tone([232,226,206]));for(const s0 of[-1,1])for(const t of[-1,1]){ctx.beginPath();ctx.arc(s0*L2/2,t*L2*.1,L2*.12,0,Math.PI*2);ctx.fill()}ctx.restore()};
  // grietas de lava (Volcánico): suelo chamuscado con grietas brillantes
  for(const e of w.extras){if(e.tipo!=='grieta')continue;const rr=mulberry(e.sd),R=e.R;
    const g=ctx.createRadialGradient(e.x,e.y,0,e.x,e.y,R*1.4);g.addColorStop(0,perg?'rgba(150,70,30,.4)':'rgba(255,130,40,.5)');g.addColorStop(.5,perg?'rgba(90,50,30,.25)':'rgba(110,30,12,.4)');g.addColorStop(1,'rgba(40,20,14,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(e.x,e.y,R*1.4,0,Math.PI*2);ctx.fill();
    const rama=(x0,y0,a,L,wd,n)=>{let x=x0,y=y0;const pts=[[x,y]];for(let q=0;q<n;q++){a+=(rr()-.5)*.8;x+=Math.cos(a)*L/n;y+=Math.sin(a)*L/n;pts.push([x,y])}
      for(const [col,k] of[[perg?'#3a2010':'#3a1408',1.9],[perg?'#a4401c':'#ff7a1a',1],[perg?'#c86a30':'#ffd060',.4]]){ctx.beginPath();pts.forEach(([px2,py2],i)=>i?ctx.lineTo(px2,py2):ctx.moveTo(px2,py2));ctx.strokeStyle=col;ctx.lineWidth=wd*k;ctx.stroke()}return[x,y,a]};
    ctx.lineCap='round';ctx.lineJoin='round';for(let q=0;q<4;q++){const a=rr()*Math.PI*2,[ex,ey,ea]=rama(e.x,e.y,a,R*(.6+rr()*.5),Math.max(4,R*.12),5);if(rr()<.75)rama(ex,ey,ea+(rr()-.5)*1.4,R*.45,Math.max(2.5,R*.07),4)}
    ctx.beginPath();ctx.ellipse(e.x,e.y,R*.32,R*.24,rr()*3,0,Math.PI*2);ctx.fillStyle=perg?'#b0501e':'#ff9a2a';ctx.fill();ctx.beginPath();ctx.ellipse(e.x,e.y,R*.16,R*.12,0,0,Math.PI*2);ctx.fillStyle=perg?'#d0803a':'#ffe08a';ctx.fill()}
  // círculo de fuego: anillo de piedra con cadenas y runas y una columna de fuego en el centro
  for(const e of w.extras){if(e.tipo==='anillo'){const R=e.R,rr=mulberry(e.sd),gr=Math.max(6,mt(.6));
      ctx.beginPath();ctx.arc(e.x,e.y,R,0,Math.PI*2);ctx.strokeStyle=css(tone(volc?[58,50,50]:[120,112,100]));ctx.lineWidth=gr*2.2;ctx.stroke();ctx.strokeStyle=tinta;ctx.lineWidth=1.4;ctx.beginPath();ctx.arc(e.x,e.y,R+gr*1.1,0,Math.PI*2);ctx.stroke();ctx.beginPath();ctx.arc(e.x,e.y,R-gr*1.1,0,Math.PI*2);ctx.stroke();
      const nR=Math.max(12,Math.round(R*2*Math.PI/Math.max(26,mt(2.2))));ctx.fillStyle=perg?'#8a3a1a':'#ff9a3a';ctx.font=`700 ${Math.max(10,Math.round(gr*1.5))}px serif`;ctx.textAlign='center';ctx.textBaseline='middle';const RUN='ᛉᛟᛞᛗᛚᛜᚦᚱᚷᛃᛇᛈ';
      for(let k=0;k<nR;k++){const a=k/nR*Math.PI*2;ctx.save();ctx.translate(e.x+Math.cos(a)*R,e.y+Math.sin(a)*R);ctx.rotate(a+Math.PI/2);ctx.fillText(RUN[Math.floor(rr()*RUN.length)],0,0);ctx.restore()}ctx.textBaseline='alphabetic';
      ctx.strokeStyle=css(tone([92,90,94]));ctx.lineWidth=Math.max(2,mt(.12));for(let k=0;k<6;k++){const a=k/6*Math.PI*2+rr()*.3,x0=e.x+Math.cos(a)*(R-gr),y0=e.y+Math.sin(a)*(R-gr),x1=e.x+Math.cos(a)*R*.66,y1=e.y+Math.sin(a)*R*.66;ctx.setLineDash([Math.max(3,mt(.25)),Math.max(2,mt(.15))]);ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke()}ctx.setLineDash([])}
    else if(e.tipo==='columna'){const R=e.R,rr=mulberry(Math.floor(e.x*3+e.y));const g0=ctx.createRadialGradient(e.x,e.y,0,e.x,e.y,R*1.05);g0.addColorStop(0,'#fff0a8');g0.addColorStop(.3,'#ffc040');g0.addColorStop(.7,'#f06a18');g0.addColorStop(1,'rgba(200,50,10,0)');ctx.fillStyle=g0;ctx.beginPath();ctx.arc(e.x,e.y,R*1.05,0,Math.PI*2);ctx.fill();
      ctx.save();ctx.globalCompositeOperation=perg?'source-over':'screen';const g=ctx.createRadialGradient(e.x,e.y,0,e.x,e.y,R*1.9);g.addColorStop(0,'rgba(255,200,90,.6)');g.addColorStop(.5,'rgba(255,110,30,.35)');g.addColorStop(1,'rgba(160,40,10,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(e.x,e.y,R*1.9,0,Math.PI*2);ctx.fill();ctx.restore();
      for(let k=0;k<26;k++){const a=rr()*Math.PI*2,d=Math.sqrt(rr())*R*.9,x=e.x+Math.cos(a)*d,y=e.y+Math.sin(a)*d,L=R*(.25+rr()*.35);ctx.beginPath();ctx.moveTo(x-L*.18,y+L*.3);ctx.quadraticCurveTo(x+L*.2,y,x+(rr()-.5)*L*.3,y-L*.6);ctx.quadraticCurveTo(x-L*.05,y-L*.1,x+L*.18,y+L*.3);ctx.closePath();ctx.fillStyle=k%3?'rgba(255,186,60,.75)':'rgba(255,236,150,.85)';ctx.fill()}}}
  // castillo: muralla (piedra con almenas, empalizada de troncos o con brechas) y torreones
  const piedraC=tone(apoc?[150,140,128]:[168,162,150]),piedraO=tone(apoc?[112,104,94]:[128,122,112]),maderaC=tone([132,96,60]);
  for(const e of w.extras){if(e.tipo!=='muralla')continue;const P2=e.pts,n=P2.length,g=e.grosor,tramos=[];
    for(let i=0;i<n;i++){const a=P2[i],b=P2[(i+1)%n],L2=Math.hypot(b.x-a.x,b.y-a.y),ux=(b.x-a.x)/L2,uy=(b.y-a.y)/L2,mx=(a.x+b.x)/2,my=(a.y+b.y)/2;
      const hueco=i===e.ladoP?e.gate:e.brechas.includes(i)?Math.max(20,L2*.22):0;
      if(hueco){const c0=i===e.ladoP?.5:.35+((i*37)%30)/100;const hx=a.x+(b.x-a.x)*c0,hy=a.y+(b.y-a.y)*c0;tramos.push([a,{x:hx-ux*hueco/2,y:hy-uy*hueco/2}],[{x:hx+ux*hueco/2,y:hy+uy*hueco/2},b])}else tramos.push([a,b])}
    ctx.lineCap='butt';
    for(const [a,b] of tramos){ctx.beginPath();ctx.moveTo(a.x+sdx*1.6,a.y+sdy*1.6);ctx.lineTo(b.x+sdx*1.6,b.y+sdy*1.6);ctx.strokeStyle=sombra;ctx.lineWidth=g+4;ctx.stroke()}
    for(const [a,b] of tramos){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=tinta;ctx.lineWidth=g+2.5;ctx.stroke();ctx.strokeStyle=css(e.madera?maderaC:piedraC);ctx.lineWidth=g;ctx.stroke()}
    for(const [a,b] of tramos){const L2=Math.hypot(b.x-a.x,b.y-a.y);if(L2<2)continue;const ux=(b.x-a.x)/L2,uy=(b.y-a.y)/L2;
      if(e.madera){const st=Math.max(5,mt(.4));ctx.fillStyle=css(tone([104,74,46]));for(let d=st/2;d<L2;d+=st){ctx.beginPath();ctx.arc(a.x+ux*d,a.y+uy*d,g*.42,0,Math.PI*2);ctx.fill()}}
      else{// almenas: por fuera del adarve
        const st=Math.max(6,mt(1)),ox=-uy,oy=ux,cx0=(a.x+b.x)/2-e.pts.reduce((t,q)=>t+q.x,0)/n,cy0=(a.y+b.y)/2-e.pts.reduce((t,q)=>t+q.y,0)/n,sg=ox*cx0+oy*cy0>0?1:-1;
        ctx.fillStyle=css(piedraO);for(let d=st*.25;d<L2-st*.5;d+=st){const x=a.x+ux*d+ox*sg*g*.3,y=a.y+uy*d+oy*sg*g*.3;ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(uy,ux));ctx.fillRect(0,-g*.2,st*.5,g*.4);ctx.restore()}
        ctx.strokeStyle=css(piedraO,.6);ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(a.x-ox*sg*g*.1,a.y-oy*sg*g*.1);ctx.lineTo(b.x-ox*sg*g*.1,b.y-oy*sg*g*.1);ctx.stroke()}}
    // rastrillo de la puerta (levantado: una reja fina en el umbral)
    {const a=P2[e.ladoP],b=P2[(e.ladoP+1)%n],L2=Math.hypot(b.x-a.x,b.y-a.y),ux=(b.x-a.x)/L2,uy=(b.y-a.y)/L2,p=e.puerta;ctx.strokeStyle=css(tone([60,56,52]));ctx.lineWidth=Math.max(2,mt(.12));ctx.setLineDash([Math.max(3,mt(.25)),Math.max(3,mt(.25))]);ctx.beginPath();ctx.moveTo(p.x-ux*e.gate/2,p.y-uy*e.gate/2);ctx.lineTo(p.x+ux*e.gate/2,p.y+uy*e.gate/2);ctx.stroke();ctx.setLineDash([])}
    ctx.lineCap='round'}
  for(const e of w.extras){if(e.tipo!=='torreon')continue;const R=e.R;
    ctx.beginPath();ctx.arc(e.x+sdx*2,e.y+sdy*2,R*1.04,0,Math.PI*2);ctx.fillStyle=sombra;ctx.fill();
    ctx.beginPath();ctx.arc(e.x,e.y,R,0,Math.PI*2);ctx.fillStyle=css(e.madera?maderaC:e.rota?piedraO:piedraC);ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(1.6,mt(.12));ctx.stroke();
    if(e.madera){ctx.strokeStyle=css(tone([96,68,42]));ctx.lineWidth=1;for(let k=-2;k<=2;k++){ctx.beginPath();ctx.moveTo(e.x-R*.85,e.y+k*R*.32);ctx.lineTo(e.x+R*.85,e.y+k*R*.32);ctx.stroke()}continue}
    if(e.rota){const rr=mulberry(Math.floor(e.x*7+e.y*3));for(let k=0;k<6;k++){ctx.beginPath();ctx.arc(e.x+(rr()-.5)*R*1.6,e.y+(rr()-.5)*R*1.6,Math.max(2,R*.18),0,Math.PI*2);ctx.fillStyle=css(piedraC);ctx.fill()}continue}
    if(capas.interiores!=null?!!capas.interiores:w.P.km<KM_BASE_ESCENA){ctx.beginPath();ctx.arc(e.x,e.y,R*.72,0,Math.PI*2);ctx.fillStyle=css(tone([150,144,134]));ctx.fill();ctx.strokeStyle=css(piedraO);ctx.lineWidth=1;for(let k=0;k<8;k++){const a=k/8*Math.PI*2;ctx.beginPath();ctx.moveTo(e.x+Math.cos(a)*R*.18,e.y+Math.sin(a)*R*.18);ctx.lineTo(e.x+Math.cos(a+.5)*R*.7,e.y+Math.sin(a+.5)*R*.7);ctx.stroke()}ctx.beginPath();ctx.arc(e.x,e.y,R*.18,0,Math.PI*2);ctx.fillStyle=css(piedraO);ctx.fill();continue} // escalera de caracol
    const nA=Math.max(8,Math.round(R*2*Math.PI/Math.max(8,mt(1))));ctx.fillStyle=css(piedraO);for(let k=0;k<nA;k+=2){const a0=k/nA*Math.PI*2,a1=(k+1)/nA*Math.PI*2;ctx.beginPath();ctx.arc(e.x,e.y,R*.98,a0,a1);ctx.arc(e.x,e.y,R*.72,a1,a0,true);ctx.closePath();ctx.fill()}
    ctx.beginPath();ctx.arc(e.x,e.y,R*.55,0,Math.PI*2);ctx.fillStyle=css(mix(piedraC,[255,255,255],.12));ctx.fill();ctx.strokeStyle=css(piedraO);ctx.lineWidth=1;ctx.stroke()}
  for(const e of w.extras){
    if(e.tipo==='crater'){const g=ctx.createRadialGradient(e.x,e.y,e.R*.1,e.x,e.y,e.R*1.25);g.addColorStop(0,'rgba(28,24,20,.75)');g.addColorStop(.7,'rgba(70,60,50,.45)');g.addColorStop(1,'rgba(70,60,50,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(e.x,e.y,e.R*1.25,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.arc(e.x,e.y,e.R,0,Math.PI*2);ctx.strokeStyle=css(tone([170,160,140]),.55);ctx.lineWidth=Math.max(3,e.R*.12);ctx.stroke();ctx.beginPath();ctx.arc(e.x,e.y,e.R*1.08,Math.PI*.9,Math.PI*1.9);ctx.strokeStyle='rgba(255,255,255,.18)';ctx.lineWidth=Math.max(2,e.R*.06);ctx.stroke();
      const rr=mulberry(Math.floor(e.x+e.y*7));for(let k=0;k<10;k++){const a=rr()*6.28,d=e.R*(1.05+rr()*.5),R=Math.max(2,e.R*.06*(.5+rr()));ctx.beginPath();ctx.arc(e.x+Math.cos(a)*d,e.y+Math.sin(a)*d,R,0,Math.PI*2);ctx.fillStyle=css(tone([120,112,100]));ctx.fill()}}
    else if(e.tipo==='huesos'){const L2=Math.max(6,mt(.5));hueso(e.x,e.y,e.ang,L2);hueso(e.x+L2*.2,e.y+L2*.15,e.ang+1.2,L2*.8);ctx.beginPath();ctx.arc(e.x-L2*.5,e.y-L2*.3,L2*.28,0,Math.PI*2);ctx.fillStyle=css(tone([236,230,212]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=.7;ctx.stroke()}
    else if(e.tipo==='tabla'||e.tipo==='cascote'||e.tipo==='viga'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);if(e.tipo==='viga'){const h=e.largo*.16;ctx.fillStyle=css(tone([82,84,90]));ctx.fillRect(-e.largo/2,-h/2,e.largo,h);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(-e.largo/2,-h/2,e.largo,h);ctx.fillStyle=css(tone([170,120,80]),.7);for(let x=-e.largo/2+h;x<e.largo/2;x+=h*1.4){ctx.beginPath();ctx.arc(x,0,Math.max(1,h*.16),0,Math.PI*2);ctx.fill()}}
      else if(e.tipo==='tabla'){ctx.fillStyle=css(tone([136,98,62]));ctx.fillRect(-e.largo/2,-e.largo*.12,e.largo,e.largo*.24);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(-e.largo/2,-e.largo*.12,e.largo,e.largo*.24)}
      else{ctx.beginPath();for(let k=0;k<6;k++){const a=k/6*6.28,rr2=e.largo*.4*(.7+((k*37)%5)/10);k?ctx.lineTo(Math.cos(a)*rr2,Math.sin(a)*rr2):ctx.moveTo(Math.cos(a)*rr2,Math.sin(a)*rr2)}ctx.closePath();ctx.fillStyle=css(tone([166,160,148]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.stroke()}
      ctx.strokeStyle='rgba(255,255,255,.4)';ctx.lineWidth=1;ctx.beginPath();ctx.arc(0,0,e.largo*.6,.2,1.4);ctx.stroke();ctx.restore()}
    else if(e.tipo==='arbolcaido'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);const L2=e.largo,A=Math.max(10,mt(1.05));ctx.fillStyle=sombra;ctx.fillRect(-L2/2+sdx,-A/2+sdy,L2,A);
      ctx.fillStyle=css(tone([112,80,50]));ctx.fillRect(-L2/2,-A/2,L2,A);ctx.strokeStyle=css(tone([80,56,34]));ctx.lineWidth=1;for(let x=-L2/2+A;x<L2/2;x+=A*1.3){ctx.beginPath();ctx.moveTo(x,-A/2);ctx.lineTo(x+A*.6,A/2);ctx.stroke()}
      ctx.strokeStyle=tinta;ctx.lineWidth=1.2;ctx.strokeRect(-L2/2,-A/2,L2,A);ctx.beginPath();ctx.arc(-L2/2,0,A*.5,0,Math.PI*2);ctx.fillStyle=css(tone([196,160,110]));ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(-L2/2,0,A*.22,0,Math.PI*2);ctx.stroke();
      const hj=apoc?null:[tone([60,110,52]),tone([90,140,70])];for(let k=0;k<7;k++){const a=(k/7-.5)*2.2,d=A*(1.5+(k%3)*.6),x=L2/2+Math.cos(a)*d*.6,y=Math.sin(a)*d;
        if(hj){ctx.beginPath();ctx.arc(x,y,A*1.1,0,Math.PI*2);ctx.fillStyle=css(hj[k%2],.92);ctx.fill()}else{ctx.beginPath();ctx.moveTo(L2/2,0);ctx.lineTo(x+A,y);ctx.strokeStyle=css(tone([96,80,62]));ctx.lineWidth=Math.max(2,A*.25);ctx.stroke()}}ctx.restore()}
    else if(e.tipo==='carrovolcado'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);const L2=Math.max(26,mt(3.4)),A=Math.max(16,mt(1.8));ctx.fillStyle=sombra;ctx.fillRect(-L2/2+sdx*1.4,-A/2+sdy*1.4,L2,A);
      ctx.fillStyle=css(tone([110,78,48]));ctx.fillRect(-L2/2,-A/2,L2,A);ctx.strokeStyle=css(tone([80,56,34]));ctx.lineWidth=Math.max(1,mt(.08));for(let x=-L2/2+L2/6;x<L2/2;x+=L2/6){ctx.beginPath();ctx.moveTo(x,-A/2);ctx.lineTo(x,A/2);ctx.stroke()}
      ctx.strokeStyle=tinta;ctx.lineWidth=1.4;ctx.strokeRect(-L2/2,-A/2,L2,A);ctx.strokeStyle=css(tone([60,44,30]));ctx.lineWidth=Math.max(2,mt(.2));ctx.beginPath();ctx.moveTo(-L2*.3,-A/2);ctx.lineTo(-L2*.3,A/2);ctx.moveTo(L2*.3,-A/2);ctx.lineTo(L2*.3,A/2);ctx.moveTo(L2/2,0);ctx.lineTo(L2/2+L2*.45,A*.25);ctx.stroke();
      const rw=Math.max(7,mt(.55));for(const [x,y] of[[-L2*.3,-A/2-rw*.2],[L2*.3,A/2+rw*.3]]){ctx.beginPath();ctx.arc(x,y,rw,0,Math.PI*2);ctx.fillStyle=css(tone([96,68,42]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1.2;ctx.stroke();for(let k=0;k<6;k++){const a=k/6*6.28;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*rw,y+Math.sin(a)*rw);ctx.stroke()}}ctx.restore()}
    else if(e.tipo==='caja'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);const l=e.lado;ctx.fillStyle=sombra;ctx.fillRect(-l/2+2,-l/2+2,l,l);ctx.fillStyle=css(tone([170,128,80]));ctx.fillRect(-l/2,-l/2,l,l);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(-l/2,-l/2,l,l);ctx.beginPath();ctx.moveTo(-l/2,-l/2);ctx.lineTo(l/2,l/2);ctx.moveTo(l/2,-l/2);ctx.lineTo(-l/2,l/2);ctx.stroke();ctx.restore()}
    else if(e.tipo==='flecha'){const L2=Math.max(7,mt(.7));ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);ctx.strokeStyle=css(tone([70,52,34]));ctx.lineWidth=Math.max(1,mt(.05));ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(L2,0);ctx.stroke();ctx.strokeStyle=css(tone([220,220,210]));ctx.beginPath();ctx.moveTo(L2,0);ctx.lineTo(L2+L2*.25,-L2*.12);ctx.moveTo(L2,0);ctx.lineTo(L2+L2*.25,L2*.12);ctx.stroke();ctx.restore()}
    else if(e.tipo==='tapia'){const P2=e.pts,g=e.grosor,gate=Math.max(16,mt(2.6));ctx.save();ctx.beginPath();P2.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.closePath();ctx.fillStyle=css(tone([92,120,70]),.25);ctx.fill();ctx.restore();
      const lados=[];for(let i=0;i<4;i++){const a=P2[i],b=P2[(i+1)%4],mx=(a.x+b.x)/2,my=(a.y+b.y)/2,L2=Math.hypot(b.x-a.x,b.y-a.y),ux=(b.x-a.x)/L2,uy=(b.y-a.y)/L2;
        if(Math.hypot(mx-e.puerta.x,my-e.puerta.y)<2){lados.push([a,{x:mx-ux*gate/2,y:my-uy*gate/2}],[{x:mx+ux*gate/2,y:my+uy*gate/2},b])}else lados.push([a,b])}
      ctx.lineCap='square';for(const [a,b] of lados){ctx.beginPath();ctx.moveTo(a.x+sdx,a.y+sdy);ctx.lineTo(b.x+sdx,b.y+sdy);ctx.strokeStyle=sombra;ctx.lineWidth=g+2;ctx.stroke()}
      for(const [a,b] of lados){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle=tinta;ctx.lineWidth=g+2.4;ctx.stroke();ctx.strokeStyle=css(tone([170,164,150]));ctx.lineWidth=g;ctx.stroke()}
      if(apoc){const rr=mulberry(Math.floor(e.x));for(let k=0;k<3;k++){const [a,b]=lados[Math.floor(rr()*lados.length)],t=rr(),x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t;ctx.beginPath();ctx.arc(x,y,g*1.1,0,Math.PI*2);ctx.fillStyle=css(tone([120,140,90]));ctx.fill()}}
      ctx.lineCap='round';for(const s0 of[-1,1]){const L2=Math.hypot(P2[1].x-P2[0].x,P2[1].y-P2[0].y);const c=Math.cos(e.ang),s2=Math.sin(e.ang),px0=e.puerta.x+c*s0*gate/2,py0=e.puerta.y+s2*s0*gate/2,ps=g*1.6;ctx.fillStyle=css(tone([190,184,170]));ctx.fillRect(px0-ps/2,py0-ps/2,ps,ps);ctx.strokeStyle=tinta;ctx.lineWidth=1.2;ctx.strokeRect(px0-ps/2,py0-ps/2,ps,ps)}}
    else if(e.tipo==='tumba'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang+(e.rota?.5:0));const a=e.w,b=e.d,piedra=css(tone([186,182,172])),osc=css(tone([150,146,136]));ctx.fillStyle=sombra;
      if(e.forma==='cruz'){ctx.fillRect(-a*.18+2,-b/2+2,a*.36,b);ctx.fillRect(-a/2+2,-b*.25+2,a,a*.3);ctx.fillStyle=piedra;ctx.fillRect(-a*.18,-b/2,a*.36,b);ctx.fillRect(-a/2,-b*.25,a,a*.3);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(-a*.18,-b/2,a*.36,b);ctx.strokeRect(-a/2,-b*.25,a,a*.3)}
      else if(e.forma==='losa'){ctx.fillRect(-a/2+2,-b/2+2,a,b);ctx.fillStyle=css(tone([120,104,80]),.6);ctx.fillRect(-a/2,-b/2,a,b);ctx.fillStyle=piedra;ctx.fillRect(-a/2+1,-b/2,a-2,b*.28);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(-a/2,-b/2,a,b);ctx.strokeRect(-a/2+1,-b/2,a-2,b*.28)}
      else{ctx.beginPath();ctx.moveTo(-a/2+2,b*.15+2);ctx.lineTo(-a/2+2,-b*.2+2);ctx.arc(2,-b*.2+2,a/2,Math.PI,0);ctx.lineTo(a/2+2,b*.15+2);ctx.closePath();ctx.fill();ctx.beginPath();ctx.moveTo(-a/2,b*.15);ctx.lineTo(-a/2,-b*.2);ctx.arc(0,-b*.2,a/2,Math.PI,0);ctx.lineTo(a/2,b*.15);ctx.closePath();ctx.fillStyle=e.forma==='runa'?osc:piedra;ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.stroke();
        if(e.forma==='runa'){ctx.beginPath();ctx.moveTo(0,-b*.3);ctx.lineTo(0,b*.05);ctx.moveTo(0,-b*.2);ctx.lineTo(a*.25,-b*.32);ctx.moveTo(0,-b*.08);ctx.lineTo(-a*.25,-b*.2);ctx.strokeStyle=css(tone([220,200,150]));ctx.stroke()}}
      if(e.rota){ctx.strokeStyle=tinta;ctx.lineWidth=.8;ctx.beginPath();ctx.moveTo(-a*.3,-b*.1);ctx.lineTo(0,b*.05);ctx.lineTo(a*.2,-b*.15);ctx.stroke()}ctx.restore()}
    else if(e.tipo==='mausoleo'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);ctx.fillStyle=sombra;ctx.fillRect(-e.w/2+sdx*1.6,-e.d/2+sdy*1.6,e.w,e.d);ctx.fillStyle=css(tone([176,170,158]));ctx.fillRect(-e.w/2,-e.d/2,e.w,e.d);
      ctx.fillStyle=css(tone([150,144,132]));ctx.fillRect(-e.w/2+e.w*.1,-e.d/2+e.d*.1,e.w*.8,e.d*.8);ctx.fillStyle=css(tone([196,190,178]));ctx.fillRect(-e.w/2+e.w*.18,-e.d/2+e.d*.18,e.w*.64,e.d*.64);ctx.strokeStyle=tinta;ctx.lineWidth=1.3;ctx.strokeRect(-e.w/2,-e.d/2,e.w,e.d);ctx.strokeRect(-e.w/2+e.w*.18,-e.d/2+e.d*.18,e.w*.64,e.d*.64);
      ctx.beginPath();ctx.moveTo(-e.w/2,-e.d/2);ctx.lineTo(-e.w/2+e.w*.18,-e.d/2+e.d*.18);ctx.moveTo(e.w/2,-e.d/2);ctx.lineTo(e.w/2-e.w*.18,-e.d/2+e.d*.18);ctx.moveTo(-e.w/2,e.d/2);ctx.lineTo(-e.w/2+e.w*.18,e.d/2-e.d*.18);ctx.moveTo(e.w/2,e.d/2);ctx.lineTo(e.w/2-e.w*.18,e.d/2-e.d*.18);ctx.stroke();ctx.restore()}
    else if(e.tipo==='almiar'){ctx.beginPath();ctx.arc(e.x+sdx,e.y+sdy,e.R,0,Math.PI*2);ctx.fillStyle=sombra;ctx.fill();ctx.beginPath();ctx.arc(e.x,e.y,e.R,0,Math.PI*2);ctx.fillStyle=css(tone([214,184,106]));ctx.fill();ctx.strokeStyle=css(tone([160,128,60]));ctx.lineWidth=Math.max(1,e.R*.08);
      ctx.beginPath();for(let k=0;k<=40;k++){const a=k/40*Math.PI*6,rr2=e.R*k/40;k?ctx.lineTo(e.x+Math.cos(a)*rr2,e.y+Math.sin(a)*rr2):ctx.moveTo(e.x,e.y)}ctx.stroke();ctx.beginPath();ctx.arc(e.x,e.y,e.R,0,Math.PI*2);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.stroke()}
    else if(e.tipo==='animal'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);const R=e.R,col={oveja:[236,232,220],vaca:[120,86,60],cerdo:[226,170,160]}[e.c];ctx.beginPath();ctx.ellipse(1.5,1.5,R*1.3,R*.8,0,0,Math.PI*2);ctx.fillStyle=sombra;ctx.fill();
      ctx.beginPath();ctx.ellipse(0,0,R*1.3,R*.8,0,0,Math.PI*2);ctx.fillStyle=css(tone(col));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=.8;ctx.stroke();if(e.c==='vaca'){ctx.beginPath();ctx.arc(-R*.3,-R*.15,R*.35,0,Math.PI*2);ctx.fillStyle=css(tone([236,232,224]));ctx.fill()}
      ctx.beginPath();ctx.ellipse(R*1.35,0,R*.45,R*.35,0,0,Math.PI*2);ctx.fillStyle=css(tone(e.c==='oveja'?[60,56,52]:col));ctx.fill();ctx.stroke();ctx.restore()}
    else if(e.tipo==='muelle'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);ctx.fillStyle='rgba(10,20,30,.35)';ctx.fillRect(sdx,-e.w/2+sdy*1.5,e.largo,e.w);ctx.fillStyle=css(tone([150,110,70]));ctx.fillRect(0,-e.w/2,e.largo,e.w);
      ctx.strokeStyle=css(tone([110,78,48]));ctx.lineWidth=1;const tb=Math.max(3,mt(.3));for(let x=tb;x<e.largo;x+=tb){ctx.beginPath();ctx.moveTo(x,-e.w/2);ctx.lineTo(x,e.w/2);ctx.stroke()}
      const ps=Math.max(4,mt(.35));ctx.fillStyle=css(tone([86,58,36]));for(let x=0;x<=e.largo;x+=Math.max(14,mt(2.5))){ctx.fillRect(x-ps/2,-e.w/2-ps/2,ps,ps);ctx.fillRect(x-ps/2,e.w/2-ps/2,ps,ps)}ctx.strokeStyle=tinta;ctx.lineWidth=1.4;ctx.strokeRect(0,-e.w/2,e.largo,e.w);ctx.restore()}
    else if(e.tipo==='farola'){const R=e.R,gl=ctx.createRadialGradient(e.x,e.y,0,e.x,e.y,R*(noche?9:4.5));gl.addColorStop(0,noche?'rgba(255,214,140,.6)':'rgba(255,224,150,.42)');gl.addColorStop(1,'rgba(255,200,120,0)');ctx.fillStyle=gl;ctx.beginPath();ctx.arc(e.x,e.y,R*(noche?9:4.5),0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.arc(e.x+sdx*.5,e.y+sdy*.5,R*.7,0,Math.PI*2);ctx.fillStyle=sombra;ctx.fill();ctx.beginPath();ctx.arc(e.x,e.y,R*.62,0,Math.PI*2);ctx.fillStyle=css(tone([46,46,50]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.stroke();
      ctx.beginPath();ctx.arc(e.x,e.y,R*.3,0,Math.PI*2);ctx.fillStyle='#ffe2a0';ctx.fill()}
    else if(e.tipo==='vagoneta'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);const L2=Math.max(12,mt(1.6)),A=Math.max(8,mt(1));ctx.fillStyle=sombra;ctx.fillRect(-L2/2+sdx,-A/2+sdy,L2,A);
      ctx.fillStyle=css(tone([70,72,78]));ctx.fillRect(-L2/2-A*.12,-A/2-A*.12,A*.3,A*.3);ctx.fillRect(L2/2-A*.18,-A/2-A*.12,A*.3,A*.3);ctx.fillRect(-L2/2-A*.12,A/2-A*.18,A*.3,A*.3);ctx.fillRect(L2/2-A*.18,A/2-A*.18,A*.3,A*.3);
      ctx.fillStyle=css(tone([112,104,96]));ctx.fillRect(-L2/2,-A/2,L2,A);ctx.strokeStyle=tinta;ctx.lineWidth=1.2;ctx.strokeRect(-L2/2,-A/2,L2,A);
      const rr=mulberry(Math.floor(e.x+e.y));for(let k=0;k<7;k++){ctx.beginPath();ctx.arc((rr()-.5)*L2*.7,(rr()-.5)*A*.6,Math.max(1.5,A*.2),0,Math.PI*2);ctx.fillStyle=css(tone(k%2?[52,48,46]:[86,80,72]));ctx.fill()}ctx.restore()}
    else if(e.tipo==='barca'&&e.vapor){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);const L2=e.largo,A=L2*.3;const casco=()=>{ctx.beginPath();ctx.moveTo(-L2/2,-A/2);ctx.lineTo(L2*.28,-A/2);ctx.quadraticCurveTo(L2*.5,-A*.25,L2/2,0);ctx.quadraticCurveTo(L2*.5,A*.25,L2*.28,A/2);ctx.lineTo(-L2/2,A/2);ctx.closePath()};
      ctx.save();ctx.translate(sdx*.6,sdy*.6);casco();ctx.fillStyle='rgba(10,20,30,.3)';ctx.fill();ctx.restore();
      const pw=L2*.2,ph=A*.32;for(const s0 of[-1,1]){ctx.fillStyle=css(tone([120,40,34]));ctx.fillRect(-pw/2,s0>0?A/2-2:-A/2-ph+2,pw,ph);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(-pw/2,s0>0?A/2-2:-A/2-ph+2,pw,ph);ctx.strokeStyle=css(tone([60,40,30]));for(let x=-pw/2+pw/6;x<pw/2;x+=pw/6){ctx.beginPath();ctx.moveTo(x,s0>0?A/2-2:-A/2+2);ctx.lineTo(x,s0>0?A/2+ph-2:-A/2-ph+2);ctx.stroke()}}
      casco();ctx.fillStyle=css(tone([48,46,48]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1.3;ctx.stroke();
      ctx.save();ctx.scale(.9,.78);casco();ctx.fillStyle=css(tone([156,120,84]));ctx.fill();ctx.restore();ctx.strokeStyle=css(tone([120,90,60]));ctx.lineWidth=1;for(let y=-A*.3;y<=A*.3;y+=A*.15){ctx.beginPath();ctx.moveTo(-L2*.42,y);ctx.lineTo(L2*.3,y);ctx.stroke()}
      ctx.fillStyle=css(tone([226,220,206]));ctx.fillRect(-L2*.36,-A*.26,L2*.36,A*.52);ctx.strokeStyle=tinta;ctx.strokeRect(-L2*.36,-A*.26,L2*.36,A*.52);
      const cR=Math.max(3,A*.18);ctx.beginPath();ctx.arc(L2*.08,0,cR,0,Math.PI*2);ctx.fillStyle=css(tone([30,30,32]));ctx.fill();ctx.lineWidth=Math.max(1,cR*.35);ctx.strokeStyle=css(tone([170,50,40]));ctx.stroke();ctx.restore()}
    else if(e.tipo==='barca'&&e.drakkar){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);const L2=e.largo,A=L2*.22;const casco=()=>{ctx.beginPath();ctx.moveTo(-L2/2,0);ctx.bezierCurveTo(-L2*.3,-A*.75,L2*.3,-A*.75,L2/2,0);ctx.bezierCurveTo(L2*.3,A*.75,-L2*.3,A*.75,-L2/2,0);ctx.closePath()};
      ctx.save();ctx.translate(sdx*.6,sdy*.6);casco();ctx.fillStyle='rgba(10,20,30,.3)';ctx.fill();ctx.restore();casco();ctx.fillStyle=css(tone([120,82,48]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1.3;ctx.stroke();
      ctx.save();ctx.scale(.86,.62);casco();ctx.fillStyle=css(tone([170,128,82]));ctx.fill();ctx.restore();ctx.strokeStyle=css(tone([110,78,48]));ctx.lineWidth=1;for(let x=-L2*.32;x<=L2*.32;x+=L2/9){ctx.beginPath();ctx.moveTo(x,-A*.3);ctx.lineTo(x,A*.3);ctx.stroke()}
      const esc=[[180,50,40],[230,200,90],[60,90,150]];const n=7;for(const s0 of[-1,1])for(let k=0;k<n;k++){const x=-L2*.33+k*L2*.66/(n-1),y=s0*A*.42*(1-Math.pow(x/(L2*.5),2)*.6),R=Math.max(2.5,A*.13);ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.fillStyle=css(tone(esc[(k+(s0>0?1:0))%3]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=.8;ctx.stroke()}
      ctx.strokeStyle=css(tone([96,66,40]));ctx.lineWidth=Math.max(2,A*.12);ctx.beginPath();ctx.moveTo(L2/2,0);ctx.quadraticCurveTo(L2/2+A*.5,-A*.1,L2/2+A*.2,-A*.4);ctx.moveTo(-L2/2,0);ctx.quadraticCurveTo(-L2/2-A*.5,A*.1,-L2/2-A*.25,A*.35);ctx.stroke();
      ctx.fillStyle=css(tone([196,170,130]),.85);ctx.fillRect(-A*.08,-A*.55,A*.16,A*1.1);ctx.restore()}
    else if(e.tipo==='barca'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);const L2=e.largo,A=L2*.36;const casco=()=>{ctx.beginPath();ctx.moveTo(-L2/2,0);ctx.quadraticCurveTo(-L2*.2,-A/2*1.25,L2/2,0);ctx.quadraticCurveTo(-L2*.2,A/2*1.25,-L2/2,0);ctx.closePath()};
      ctx.save();ctx.translate(sdx*.6,sdy*.6);casco();ctx.fillStyle='rgba(10,20,30,.3)';ctx.fill();ctx.restore();casco();ctx.fillStyle=css(tone([132,92,56]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1.2;ctx.stroke();
      ctx.save();ctx.scale(.78,.6);casco();ctx.fillStyle=css(tone([176,140,96]));ctx.fill();ctx.restore();ctx.strokeStyle=css(tone([110,78,48]));ctx.beginPath();ctx.moveTo(-L2*.05,-A*.32);ctx.lineTo(-L2*.05,A*.32);ctx.moveTo(L2*.15,-A*.26);ctx.lineTo(L2*.15,A*.26);ctx.stroke();ctx.restore()}
    else if(e.tipo==='torre'){const g=e.grosor;ctx.beginPath();ctx.arc(e.x+sdx*1.6,e.y+sdy*1.6,e.R+g/2,0,Math.PI*2);ctx.fillStyle=sombra;ctx.fill();
      ctx.beginPath();ctx.arc(e.x,e.y,e.R-g/2,0,Math.PI*2);ctx.fillStyle=css(tone([140,128,108]),.55);ctx.fill();
      ctx.lineCap='butt';ctx.strokeStyle=css(tone([164,158,146]));ctx.lineWidth=g;const gp=.45;let a0=e.gaps[0]+gp/2;const cortes=[e.gaps[0],e.gaps[1]].sort((a,b)=>a-b);
      const arcos=[[cortes[0]+gp/2,cortes[1]-gp/2],[cortes[1]+gp/2,cortes[0]+Math.PI*2-gp/2]];for(const [a,b] of arcos){if(b<=a)continue;ctx.beginPath();ctx.arc(e.x,e.y,e.R,a,b);ctx.stroke()}
      ctx.strokeStyle=tinta;ctx.lineWidth=1.3;for(const [a,b] of arcos){if(b<=a)continue;for(const rr of[e.R-g/2,e.R+g/2]){ctx.beginPath();ctx.arc(e.x,e.y,rr,a,b);ctx.stroke()}}ctx.lineCap='round';
      const rr=mulberry(Math.floor(e.x));for(let k=0;k<14;k++){const a=rr()*6.28,d=rr()*e.R*.8,R=Math.max(3,g*(.2+rr()*.3));ctx.beginPath();ctx.arc(e.x+Math.cos(a)*d,e.y+Math.sin(a)*d,R,0,Math.PI*2);ctx.fillStyle=css(tone([150,144,134]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=.8;ctx.stroke()}}
    else if(e.tipo==='muro'){ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);ctx.fillStyle=sombra;ctx.fillRect(-e.largo/2+sdx,-e.grosor/2+sdy,e.largo,e.grosor);const tramos=[[-.5,-.12],[.02,.5]];
      for(const [a,b] of tramos){ctx.fillStyle=css(tone([164,158,146]));ctx.fillRect(e.largo*a,-e.grosor/2,e.largo*(b-a),e.grosor);ctx.strokeStyle=tinta;ctx.lineWidth=1.2;ctx.strokeRect(e.largo*a,-e.grosor/2,e.largo*(b-a),e.grosor)}ctx.restore()}
    else if(e.tipo==='menhir'){const L2=Math.max(10,mt(1.6)),A=Math.max(6,mt(.8));ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang+(e.roto?1.2:0));ctx.fillStyle=sombra;ctx.fillRect(-A/2+sdx*1.4,-L2/2+sdy*1.4,A,L2);ctx.fillStyle=css(tone([158,154,146]));ctx.fillRect(-A/2,-L2/2,A,L2);ctx.fillStyle=css(tone([190,186,178]));ctx.fillRect(-A/2,-L2/2,A*.45,L2);ctx.strokeStyle=tinta;ctx.lineWidth=1.2;ctx.strokeRect(-A/2,-L2/2,A,L2);if(nord){ctx.strokeStyle=css(tone([232,206,140]));ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,-L2*.35);ctx.lineTo(0,L2*.3);ctx.moveTo(0,-L2*.2);ctx.lineTo(A*.3,-L2*.32);ctx.moveTo(0,L2*.05);ctx.lineTo(-A*.3,-L2*.07);ctx.stroke()}ctx.restore()}
    else if(e.tipo==='altar'){const R=Math.max(10,mt(1.4));ctx.fillStyle=sombra;ctx.fillRect(e.x-R+sdx,e.y-R*.6+sdy,R*2,R*1.2);ctx.fillStyle=css(tone([170,166,156]));ctx.fillRect(e.x-R,e.y-R*.6,R*2,R*1.2);ctx.strokeStyle=tinta;ctx.lineWidth=1.3;ctx.strokeRect(e.x-R,e.y-R*.6,R*2,R*1.2)}
    else if(e.tipo==='tronco'){const L2=Math.max(14,mt(2.2)),A=Math.max(5,mt(.45));ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);ctx.fillStyle=sombra;ctx.fillRect(-L2/2+sdx*.6,-A/2+sdy*.6,L2,A);ctx.fillStyle=css(tone([120,84,52]));ctx.fillRect(-L2/2,-A/2,L2,A);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(-L2/2,-A/2,L2,A);ctx.restore()}
    else if(e.tipo==='fogata'){const R=Math.max(8,mt(.8));if(noche||true){const g=ctx.createRadialGradient(e.x,e.y,0,e.x,e.y,R*(noche?8:4));g.addColorStop(0,noche?'rgba(255,170,80,.5)':'rgba(255,170,80,.25)');g.addColorStop(1,'rgba(255,150,60,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(e.x,e.y,R*(noche?8:4),0,Math.PI*2);ctx.fill()}
      for(let k=0;k<9;k++){const a=k/9*6.28;ctx.beginPath();ctx.arc(e.x+Math.cos(a)*R,e.y+Math.sin(a)*R,R*.28,0,Math.PI*2);ctx.fillStyle=css(tone([140,136,128]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=.8;ctx.stroke()}
      ctx.beginPath();ctx.arc(e.x,e.y,R*.7,0,Math.PI*2);ctx.fillStyle='#e8742a';ctx.fill();ctx.beginPath();ctx.arc(e.x,e.y,R*.35,0,Math.PI*2);ctx.fillStyle='#ffd36b';ctx.fill()}}
  // puentes
  for(const p of w.pasos){if(p.tipo==='vado')continue;ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.ang);
    if(p.roto){const rr=mulberry(p.roto.s),H2=p.w*1.2,borde=(x0,dir)=>{const q=[];for(let k=0;k<=8;k++){q.push({x:x0+dir*(rr()-.2)*Math.max(4,mt(.6)),y:-H2+k*2*H2/8})}return q};
      const izq=borde(p.roto.a,1),der=borde(p.roto.b,-1);
      ctx.beginPath();izq.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));[...der].reverse().forEach(q=>ctx.lineTo(q.x,q.y));ctx.closePath();
      // en el hueco se vuelve a pintar el río tal cual (tapa el camino que pasa por debajo)
      ctx.save();ctx.clip();ctx.rotate(-p.ang);ctx.translate(-p.x,-p.y);
      for(const a of w.aguas){const cA=w.canal?marA:agua,cH=w.canal?marH:aguaH;trazar(a.L);ctx.strokeStyle=css(cA);ctx.lineWidth=a.w;ctx.stroke();trazar(a.L);ctx.strokeStyle=css(cH,.55);ctx.lineWidth=a.w*.5;ctx.stroke();
        if(a.w>14)lineasAgua(a.L,a.w,perg?'rgba(60,70,80,.35)':apoc?'rgba(160,176,120,.22)':'rgba(235,245,255,.32)')}
      ctx.restore();
      ctx.beginPath();ctx.rect(-p.len,-H2*2,p.len*2,H2*4);izq.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));[...der].reverse().forEach(q=>ctx.lineTo(q.x,q.y));ctx.closePath();ctx.clip('evenodd')}
    ctx.fillStyle='rgba(10,20,30,.35)';ctx.fillRect(-p.len/2+sdx,-p.w/2+sdy*1.6,p.len,p.w);
    if(p.tipo==='hierro'){const ab=Math.max(4,mt(1.6)),tr=Math.max(7,mt(1.4)),hierro=tone([70,72,80]),hierroL=tone([128,132,140]);
      ctx.fillStyle=css(tone([164,158,146]));ctx.fillRect(-p.len/2-ab,-p.w/2-tr-ab*.4,ab*1.6,p.w+2*tr+ab*.8);ctx.fillRect(p.len/2-ab*.6,-p.w/2-tr-ab*.4,ab*1.6,p.w+2*tr+ab*.8);
      ctx.strokeStyle=tinta;ctx.lineWidth=1.2;ctx.strokeRect(-p.len/2-ab,-p.w/2-tr-ab*.4,ab*1.6,p.w+2*tr+ab*.8);ctx.strokeRect(p.len/2-ab*.6,-p.w/2-tr-ab*.4,ab*1.6,p.w+2*tr+ab*.8);
      ctx.fillStyle=css(p.via?tone([96,92,88]):tone([126,98,70]));ctx.fillRect(-p.len/2,-p.w/2,p.len,p.w);
      if(p.via){const L=[{x:-p.len/2,y:0},{x:p.len/2,y:0}],pv=p.via==='estrecha';traviesas(L,Math.max(4,mt(pv?.8:.65)),pv?Math.max(5,mt(1.3)):Math.max(8,mt(2.6)),Math.max(2,mt(pv?.18:.24)));railes(L,pv?Math.max(2,mt(.45)):Math.max(3,mt(.72)),Math.max(1.5,mt(pv?.1:.14)))}
      else{ctx.strokeStyle=css(tone([96,72,50]));ctx.lineWidth=Math.max(1,mt(.06));const tb=Math.max(3,mt(.32));for(let x=-p.len/2+tb;x<p.len/2;x+=tb){ctx.beginPath();ctx.moveTo(x,-p.w/2);ctx.lineTo(x,p.w/2);ctx.stroke()}}
      for(const s0 of[-1,1]){const y0=s0>0?p.w/2:-p.w/2-tr;ctx.fillStyle=css(hierro,.55);ctx.fillRect(-p.len/2,y0,p.len,tr);
        ctx.strokeStyle=css(hierro);ctx.lineWidth=Math.max(1.5,tr*.22);ctx.strokeRect(-p.len/2,y0,p.len,tr);ctx.beginPath();const pz=Math.max(tr*1.2,mt(2));
        for(let x=-p.len/2,k=0;x<p.len/2-1;x+=pz,k++){const x2=Math.min(p.len/2,x+pz);ctx.moveTo(x,k%2?y0:y0+tr);ctx.lineTo(x2,k%2?y0+tr:y0)}ctx.lineWidth=Math.max(1,tr*.14);ctx.stroke();
        ctx.strokeStyle=css(hierroL,.7);ctx.lineWidth=Math.max(.8,tr*.08);ctx.beginPath();ctx.moveTo(-p.len/2,y0+1);ctx.lineTo(p.len/2,y0+1);ctx.stroke();
        ctx.fillStyle=css(tone([200,170,120]),.8);for(let x=-p.len/2+pz/2;x<p.len/2;x+=pz/2){ctx.beginPath();ctx.arc(x,y0+tr/2,Math.max(.8,tr*.1),0,Math.PI*2);ctx.fill()}}
      ctx.strokeStyle=tinta;ctx.lineWidth=1.5;ctx.strokeRect(-p.len/2,-p.w/2-tr,p.len,p.w+2*tr);ctx.restore();continue}
    const piedra=p.tipo==='piedra',colP=tone(piedra?[176,170,158]:[150,110,70]),colB=tone(piedra?[150,144,132]:[120,84,52]),ab=Math.max(4,mt(1.6));
    ctx.fillStyle=css(tone([164,158,146]));ctx.fillRect(-p.len/2-ab,-p.w/2-ab*.4,ab*1.6,p.w+ab*.8);ctx.fillRect(p.len/2-ab*.6,-p.w/2-ab*.4,ab*1.6,p.w+ab*.8);
    ctx.strokeStyle=tinta;ctx.lineWidth=1.2;ctx.strokeRect(-p.len/2-ab,-p.w/2-ab*.4,ab*1.6,p.w+ab*.8);ctx.strokeRect(p.len/2-ab*.6,-p.w/2-ab*.4,ab*1.6,p.w+ab*.8);
    ctx.fillStyle=css(colP);ctx.fillRect(-p.len/2,-p.w/2,p.len,p.w);ctx.strokeStyle=css(colB);ctx.lineWidth=Math.max(1,mt(.06));
    if(piedra){const bl=Math.max(6,mt(.9)),fil=Math.max(4,mt(.55));for(let y=-p.w/2,f=0;y<p.w/2;y+=fil,f++){ctx.beginPath();ctx.moveTo(-p.len/2,y);ctx.lineTo(p.len/2,y);ctx.stroke();for(let x=-p.len/2+(f%2?bl/2:0);x<p.len/2;x+=bl){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,Math.min(p.w/2,y+fil));ctx.stroke()}}}
    else{const tb=Math.max(3,mt(.32));for(let x=-p.len/2+tb;x<p.len/2;x+=tb){ctx.beginPath();ctx.moveTo(x,-p.w/2);ctx.lineTo(x,p.w/2);ctx.stroke()}}
    const bar=Math.max(2,mt(piedra?.45:.18));ctx.fillStyle=css(piedra?tone([196,190,178]):tone([104,72,44]));ctx.fillRect(-p.len/2,-p.w/2,p.len,bar);ctx.fillRect(-p.len/2,p.w/2-bar,p.len,bar);
    if(!piedra){const ps=Math.max(3,mt(.28)),st=Math.max(10,mt(2));for(let x=-p.len/2;x<=p.len/2;x+=st){ctx.fillStyle=css(tone([86,58,36]));ctx.fillRect(x-ps/2,-p.w/2-ps*.2,ps,ps*1.4);ctx.fillRect(x-ps/2,p.w/2-ps*1.2,ps,ps*1.4)}}
    ctx.strokeStyle=tinta;ctx.lineWidth=1.5;ctx.strokeRect(-p.len/2,-p.w/2,p.len,p.w);ctx.restore()}
  // edificios y tiendas
  const roofCol=volc&&w.techo==='pizarra'?[112,56,48]:{teja:[170,86,58],paja:[198,168,104],pizarra:[104,108,118],adobe:[196,150,104],turba:[104,122,70]}[w.techo];
  // Interiores (sin tejado): por defecto en los mapas de combate. Puertas: en el lado que mira al camino o a la plaza.
  const inter=capas.interiores!=null?!!capas.interiores:w.P.km<KM_BASE_ESCENA,CON_INTERIOR={casa:1,posada:1,capilla:1,granero:1,caseta:1,'cabaña':1,molino:1,torre:1,cuartel:1,herreria:1};
  const ladoPuerta=b=>{let best=null,bd=1e18;for(const c of w.caminos){if(c.via)continue;for(let i=0;i<c.L.length;i+=2){const q=c.L[i],d=(q.x-b.x)**2+(q.y-b.y)**2;if(d<bd){bd=d;best=q}}}
    if(w.plaza&&(b.tipo==='capilla'||!best||Math.hypot(w.plaza.x-b.x,w.plaza.y-b.y)-w.plaza.R<Math.sqrt(bd)))best={x:w.plaza.x,y:w.plaza.y};
    const h=((Math.sin(b.ang*7919+b.w/b.d*31)*43758.5453)%1+1)%1;if(!best)return{s:'y',sg:1,u:0,h};
    const dx=best.x-b.x,dy=best.y-b.y,c=Math.cos(b.ang),sn=Math.sin(b.ang),lx=dx*c+dy*sn,ly=-dx*sn+dy*c;
    return Math.abs(ly)/(b.d/2)>=Math.abs(lx)/(b.w/2)*.8?{s:'y',sg:Math.sign(ly)||1,u:(h-.5)*b.w*.36,h}:{s:'x',sg:Math.sign(lx)||1,u:(h-.5)*b.d*.3,h}};
  const mdO=[118,82,50],mdC=[156,116,74];
  const puertaFuera=(b,P2)=>{const dw=Math.max(5,mt(1.3)),dd=Math.max(2.5,mt(.4)),st=Math.max(2,mt(.45));
    const r=P2.s==='y'?[P2.u-dw/2,P2.sg>0?b.d/2:-b.d/2-dd,dw,dd]:[P2.sg>0?b.w/2:-b.w/2-dd,P2.u-dw/2,dd,dw];
    const e=P2.s==='y'?[P2.u-dw*.65,P2.sg>0?b.d/2+dd:-b.d/2-dd-st,dw*1.3,st]:[P2.sg>0?b.w/2+dd:-b.w/2-dd-st,P2.u-dw*.65,st,dw*1.3];
    ctx.fillStyle=css(tone([176,170,158]));ctx.fillRect(...e);ctx.fillStyle=css(tone(mdO));ctx.fillRect(...r);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(...r)};
  // muebles (coordenadas del edificio, centro en 0,0; medidas en metros)
  const M=v=>Math.max(1.5,mt(v)),borde=(lw=1)=>{ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(1,mt(.05))*lw;ctx.stroke()};
  const caja=(x,y,lw,ld,col,a=0)=>{ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.beginPath();ctx.rect(-M(lw)/2,-M(ld)/2,M(lw),M(ld));ctx.fillStyle=css(tone(col));ctx.fill();borde();ctx.restore()};
  const disco=(x,y,r,col)=>{ctx.beginPath();ctx.arc(x,y,M(r),0,Math.PI*2);ctx.fillStyle=css(tone(col));ctx.fill();borde()};
  let fuegoEn=null;const hogar=(x,y,lw,ld,a=0)=>{fuegoEn={x,y,r:Math.max(lw,ld)};caja(x,y,lw,ld,[150,144,136],a);ctx.save();ctx.translate(x,y);ctx.rotate(a);const g=ctx.createRadialGradient(0,0,0,0,0,M(Math.max(lw,ld))*.45);g.addColorStop(0,'#ffd36b');g.addColorStop(.5,'#e8742a');g.addColorStop(1,'rgba(120,40,10,.9)');ctx.fillStyle=g;ctx.fillRect(-M(lw)*.32,-M(ld)*.32,M(lw)*.64,M(ld)*.64);ctx.restore()};
  const cama=(x,y,a)=>{caja(x,y,2,1.1,[150,110,70],a);ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.fillStyle=css(tone([142,54,48]));ctx.fillRect(-M(2)*.5+M(.55),-M(1.1)*.42,M(1.35),M(1.1)*.84);ctx.fillStyle=css(tone([232,226,210]));ctx.fillRect(-M(2)*.5+M(.1),-M(1.1)*.32,M(.4),M(1.1)*.64);ctx.restore()};
  const mesaR=(x,y,n,rr)=>{for(let k=0;k<n;k++){const a=k/n*Math.PI*2+rr()*.5;disco(x+Math.cos(a)*M(.9),y+Math.sin(a)*M(.9),.22,mdC)}disco(x,y,.55,mdO)};
  const barril=(x,y)=>{disco(x,y,.32,[128,88,52]);ctx.beginPath();ctx.arc(x,y,M(.2),0,Math.PI*2);ctx.strokeStyle=css(tone([70,60,50]));ctx.lineWidth=Math.max(1,mt(.05));ctx.stroke()};
  const fardo=(x,y,a)=>{caja(x,y,1.1,.6,[214,186,104],a);ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.strokeStyle=css(tone([168,136,64]));ctx.lineWidth=Math.max(1,mt(.05));for(const f of[-.25,.25]){ctx.beginPath();ctx.moveTo(M(1.1)*f,-M(.3));ctx.lineTo(M(1.1)*f,M(.3));ctx.stroke()}ctx.restore()};
  function dibujarInterior(b,P2){const mpp=w.mpp;
    const t=b.tipo==='torre'?Math.max(7,mt(1)):Math.max(4,mt(.4)),W2=b.w/2,D2=b.d/2,rr=mulberry(Math.floor(P2.h*1e6)+3),piedra=b.tipo==='capilla'||b.tipo==='torre'||b.tipo==='herreria',tierra=b.tipo==='granero';
    // suelo
    const suelo=piedra?[170,164,152]:tierra?[150,124,84]:[150,112,72];ctx.fillStyle=css(tone(suelo));ctx.fillRect(-W2,-D2,b.w,b.d);
    ctx.strokeStyle=css(mix(tone(suelo),[0,0,0],.22),.55);ctx.lineWidth=1;
    if(piedra){const st=M(1);for(let x=-W2;x<W2;x+=st){ctx.beginPath();ctx.moveTo(x,-D2);ctx.lineTo(x,D2);ctx.stroke()}for(let y=-D2;y<D2;y+=st){ctx.beginPath();ctx.moveTo(-W2,y);ctx.lineTo(W2,y);ctx.stroke()}}
    else if(!tierra){const st=M(.3);for(let y=-D2+st;y<D2;y+=st){ctx.beginPath();ctx.moveTo(-W2,y);ctx.lineTo(W2,y);ctx.stroke()}}
    const iW=W2-t,iD=D2-t,puertaEn=(x,y,mg)=>P2.s==='y'?Math.abs(x-P2.u)<M(1)+mg&&Math.sign(y)===P2.sg&&Math.abs(y)>iD-M(1.4)-mg:Math.abs(y-P2.u)<M(1)+mg&&Math.sign(x)===P2.sg&&Math.abs(x)>iW-M(1.4)-mg;
    const ex=P2.s==='x'?-P2.sg:(rr()<.5?1:-1); // extremo sin puerta para el hogar
    if((b.tipo==='casa'||b.tipo==='posada')&&nord){ // casa larga: hogar largo en el centro y bancos a lo largo de las paredes
      hogar(0,0,Math.max(1.5,(iW*2)*mpp*.55),1,0);for(const sg of[-1,1])for(let x=-iW+M(.6);x<iW-M(.6);x+=M(1.6)){const y=sg*(iD-M(.3));if(!puertaEn(x,y,M(.4)))caja(x,y,1.5,.5,mdC)}
      if(b.tipo==='posada')for(let k=0;k<3;k++)barril(ex*(iW-M(.5)),(k-1)*M(.75))}
    else if(b.tipo==='posada'){
      if(P2.s==='y'){const bx=-ex*(iW-M(1.7));caja(bx,-iD*.1,.6,(iD*2)*mpp*.62,[96,64,40]);for(let k=0;k<4;k++)barril(-ex*(iW-M(.55)),-iD*.6+k*M(.8))}
      else{const sy=P2.u>0?-1:1,by=sy*(iD-M(1.7));caja(-iW*.15,by,(iW*2)*mpp*.45,.6,[96,64,40]);for(let k=0;k<4;k++)barril(-iW*.45+k*M(.8),sy*(iD-M(.55)))} // barra junto a la pared larga si la puerta está en un extremo
      hogar(ex*(iW-M(.5)),0,1,1.8);
      const x0=ex>0?-iW+M(3.2):-iW+M(1.6),x1=ex>0?iW-M(2.4):iW-M(3.2);
      const barraY=P2.s==='x'?(P2.u>0?-1:1)*(iD-M(1.7)):null;for(let x=x0;x<=x1;x+=M(2.6))for(let y=-iD+M(1.4);y<=iD-M(1.4);y+=M(2.6)){if(puertaEn(x,y,M(.6))||(barraY!=null&&Math.abs(y-barraY)<M(1.6)&&Math.abs(x+iW*.15)<iW*.5+M(.8))||rr()<.18)continue;mesaR(x+(rr()-.5)*M(.4),y+(rr()-.5)*M(.4),3+Math.floor(rr()*2),rr)}
      caja(ex*(iW-M(.9)),(P2.s==='y'?-P2.sg:1)*(iD-M(1.3)),1.6,2.4,[120,90,60]);ctx.save();ctx.translate(ex*(iW-M(.9)),(P2.s==='y'?-P2.sg:1)*(iD-M(1.3)));ctx.strokeStyle=tinta;ctx.lineWidth=1;for(let k=-2;k<=2;k++){ctx.beginPath();ctx.moveTo(-M(.8),k*M(.45));ctx.lineTo(M(.8),k*M(.45));ctx.stroke()}ctx.restore()} // escalera
    else if(b.tipo==='casa'||b.tipo==='cabaña'){
      hogar(ex*(iW-M(.45)),0,.8,1.4);const yc=(P2.s==='y'?-P2.sg:1)*(iD-M(.6));cama(-ex*(iW-M(1.1)),yc,0);caja(-ex*(iW-M(2.5)),yc,.8,.5,[96,66,42]);
      caja(ex*iW*.15,P2.s==='y'?P2.sg*M(.2):0,1.6,.9,mdO);for(const sx of[-1,1])disco(ex*iW*.15+sx*M(1.1),P2.s==='y'?P2.sg*M(.2):0,.22,mdC)}
    else if(b.tipo==='capilla'){
      const ax=ex*(iW-M(1)),gap=M(.7);caja(ax,0,.8,1.8,[214,206,190]);ctx.fillStyle=css(tone([150,40,40]));ctx.fillRect(ax-M(.12),-M(.7),M(.24),M(1.4));
      for(const sy of[-1,1])disco(ax,sy*M(1.2),.1,[250,220,140]);
      for(let x=ax-ex*M(1.8);ex>0?x>-iW+M(1.2):x<iW-M(1.2);x-=ex*M(1.1))for(const sg of[-1,1]){const len=Math.max(.6,(iD-gap-M(.4))*mpp),y=sg*(gap+M(len)/2);if(!puertaEn(x,y,M(.3)))caja(x,y,.4,len,mdC)}}
    else if(b.tipo==='granero'){
      for(let k=0;k<Math.round(b.w*b.d/(M(1.6)*M(1.6))*.35);k++){const x=(rr()-.5)*(iW*2-M(1.2)),y=(rr()-.5)*(iD*2-M(1.2));if(!puertaEn(x,y,M(.8)))fardo(x,y,rr()<.5?0:Math.PI/2)}
      ctx.strokeStyle=css(tone(mdO));ctx.lineWidth=Math.max(2,mt(.12));for(let x=-iW+M(2.4);x<iW;x+=M(2.4)){const y0=(P2.s==='y'?-P2.sg:1)*iD;ctx.beginPath();ctx.moveTo(x,y0);ctx.lineTo(x,y0*(1-M(2.4)/iD));ctx.stroke()}}
    else if(b.tipo==='torre'){// gran salón: alfombra de la puerta al trono, mesa larga, chimenea y escalera de caracol
      const ay=P2.s==='y',sg=P2.sg,iA=ay?iD:iW,iC=ay?iW:iD,Q=(c,a)=>ay?[c,a]:[a,c];
      ctx.fillStyle=css(tone([140,40,42]),.85);if(ay)ctx.fillRect(P2.u-M(.9),-iA,M(1.8),iA*2);else ctx.fillRect(-iA,P2.u-M(.9),iA*2,M(1.8));
      const [tx,ty]=Q(0,-sg*(iA-M(1.3)));caja(tx,ty,1.6,1.6,[110,74,40]);caja(tx,ty,1.1,1.1,[200,160,60]);
      const largo=Math.max(2,iA*2*mpp*.45),[lx,ly]=Q(iC*.45,0);caja(lx,ly,ay?1.1:largo,ay?largo:1.1,mdO);
      for(let k=-2;k<=2;k++)for(const s2 of[-1,1]){const [x,y]=Q(iC*.45+s2*M(.9),k*M(largo)*.2);disco(x,y,.22,mdC)}
      const [hx,hy]=Q(-(iC-M(.5)),0);hogar(hx,hy,ay?.9:2,ay?2:.9);
      const [sx,sy]=Q(iC-M(1.3),-sg*(iA-M(1.3)));disco(sx,sy,1.1,[150,144,136]);ctx.strokeStyle=tinta;ctx.lineWidth=1;for(let k=0;k<8;k++){const a=k/8*Math.PI*2;ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx+Math.cos(a)*M(1.1),sy+Math.sin(a)*M(1.1));ctx.stroke()}}
    else if(b.tipo==='cuartel'){const yb=iD-M(.65);for(let x=-iW+M(1.2);x<iW-M(1);x+=M(1.7))for(const sg of[-1,1]){if(!puertaEn(x,sg*yb,M(.6)))cama(x,sg*yb,Math.PI/2)}
      caja(0,0,2.2,.9,mdO);for(const sx of[-1,1])disco(sx*M(1.5),0,.22,mdC);for(let k=0;k<4;k++)caja(ex*(iW-M(.4)),(k-1.5)*M(.6),.3,.5,[120,120,126])}
    else if(b.tipo==='herreria'){hogar(ex*(iW-M(.9)),0,1.4,1.6);caja(ex*(iW-M(2.6)),0,.9,.45,[70,70,76]);caja(ex*(iW-M(2.6)),0,.5,.3,[110,110,118]);barril(-ex*(iW-M(.6)),-iD+M(.6));barril(-ex*(iW-M(.6)),iD-M(.6));
      for(let k=0;k<3;k++)caja(-ex*iW*.2+k*M(.5),(P2.s==='y'?-P2.sg:1)*(iD-M(.4)),.15,.9,[150,150,160],.2)}
    else if(b.tipo==='molino'){disco(0,0,1.3,[168,164,156]);disco(0,0,.25,[90,86,80]);for(let k=0;k<4;k++)caja(ex*(iW-M(.6)),-iD+M(.6)+k*M(.8),.7,.5,[196,180,140],rr()*.4)}
    else{caja(0,0,1.2,.7,mdO);disco(M(1),0,.22,mdC);caja(-ex*(iW-M(.5)),0,.8,.5,[96,66,42])}
    // paredes, ventanas y puerta
    ctx.strokeStyle=css(tone(piedra?[120,116,108]:nord?[92,72,50]:[104,84,62]));ctx.lineWidth=t;ctx.strokeRect(-W2+t/2,-D2+t/2,b.w-t,b.d-t);
    ctx.fillStyle=css(tone([170,206,226]),.9);for(const sg of[-1,1])for(const f of[-.28,.28]){const x=f*b.w;if(P2.s==='y'&&sg===P2.sg&&Math.abs(x-P2.u)<M(2))continue;ctx.fillRect(x-M(.5),sg*(D2-t*.75)-t*.18,M(1),t*.36)}
    const dw=M(1.5),dlen=dw*.92,st=M(.6),hoja=css(tone([84,56,34]));
    if(P2.s==='y'){const y=P2.sg*(D2-t/2);ctx.fillStyle=css(tone([176,170,158]));ctx.fillRect(P2.u-dw*.65,P2.sg>0?D2:-D2-st,dw*1.3,st);ctx.fillStyle=css(tone(suelo));ctx.fillRect(P2.u-dw/2,y-t/2-1,dw,t+2);
      ctx.strokeStyle=hoja;ctx.lineWidth=Math.max(3,mt(.14));ctx.beginPath();ctx.moveTo(P2.u-dw/2,y);ctx.lineTo(P2.u-dw/2+Math.cos(1.1)*dlen,y-P2.sg*Math.sin(1.1)*dlen);ctx.stroke()}
    else{const x=P2.sg*(W2-t/2);ctx.fillStyle=css(tone([176,170,158]));ctx.fillRect(P2.sg>0?W2:-W2-st,P2.u-dw*.65,st,dw*1.3);ctx.fillStyle=css(tone(suelo));ctx.fillRect(x-t/2-1,P2.u-dw/2,t+2,dw);
      ctx.strokeStyle=hoja;ctx.lineWidth=Math.max(3,mt(.14));ctx.beginPath();ctx.moveTo(x,P2.u-dw/2);ctx.lineTo(x-P2.sg*Math.sin(1.1)*dlen,P2.u-dw/2+Math.cos(1.1)*dlen);ctx.stroke()}
    if(noche&&fuegoEn){const R=M(fuegoEn.r)*3.2,g=ctx.createRadialGradient(fuegoEn.x,fuegoEn.y,0,fuegoEn.x,fuegoEn.y,R);g.addColorStop(0,'rgba(255,190,110,.42)');g.addColorStop(1,'rgba(255,170,90,0)');ctx.save();ctx.beginPath();ctx.rect(-W2,-D2,b.w,b.d);ctx.clip();ctx.fillStyle=g;ctx.fillRect(-W2,-D2,b.w,b.d);ctx.restore()}
    ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(1.2,mt(.06));ctx.strokeRect(-W2,-D2,b.w,b.d)}
  for(const b of w.edif){if(b.tipo==='poste')continue;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.ang);ctx.fillStyle=sombra;ctx.fillRect(-b.w/2+sdx*1.4,-b.d/2+sdy*1.4,b.w,b.d);ctx.restore()}
  for(const b of w.edif){
    if(b.tipo==='poste'){const R=Math.max(3,mt(.2)),L2=Math.max(12,mt(1.2));ctx.strokeStyle=css(tone([110,78,48]));ctx.lineWidth=Math.max(3,mt(.25));for(const a of[b.ang,b.ang+2.2,b.ang-1.9]){ctx.beginPath();ctx.moveTo(b.x,b.y);ctx.lineTo(b.x+Math.cos(a)*L2,b.y+Math.sin(a)*L2);ctx.stroke()}ctx.beginPath();ctx.arc(b.x,b.y,R*1.3,0,Math.PI*2);ctx.fillStyle=css(tone([86,58,36]));ctx.fill();continue}
    if(noche&&b.tipo!=='tienda'&&b.ruina){const g=ctx.createRadialGradient(b.x,b.y,0,b.x,b.y,b.R*2);g.addColorStop(0,'rgba(255,210,140,.28)');g.addColorStop(1,'rgba(255,190,110,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(b.x,b.y,b.R*2,0,Math.PI*2);ctx.fill()}
    ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.ang);
    if(b.ruina&&b.tipo!=='tienda'){const g=Math.max(3,mt(.45)),rr=mulberry(Math.floor(b.x*13+b.y));ctx.fillStyle=css(tone(b.quemada?[70,62,56]:[150,138,118]));ctx.fillRect(-b.w/2,-b.d/2,b.w,b.d);
      for(let k=0;k<Math.round(b.w*b.d/Math.max(60,mt(1)*mt(1)*3));k++){const x=(rr()-.5)*b.w*.85,y=(rr()-.5)*b.d*.85,R=Math.max(2,mt(.25+rr()*.3));ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.fillStyle=css(tone(b.quemada?[40,36,34]:[176,168,154]));ctx.fill()}
      if(b.quemada){ctx.strokeStyle=css(tone([30,26,24]));ctx.lineWidth=Math.max(2,mt(.3));for(let k=0;k<3;k++){ctx.beginPath();ctx.moveTo((rr()-.5)*b.w,(rr()-.5)*b.d);ctx.lineTo((rr()-.5)*b.w,(rr()-.5)*b.d);ctx.stroke()}}
      const lados=[[-1,-1,1,-1],[1,-1,1,1],[1,1,-1,1],[-1,1,-1,-1]];ctx.lineCap='butt';
      for(const [a1,b1,a2,b2] of lados){const t0=rr()*.35,t1=.55+rr()*.45;const x1=a1*b.w/2+(a2-a1)*b.w/2*t0,y1=b1*b.d/2+(b2-b1)*b.d/2*t0,x2=a1*b.w/2+(a2-a1)*b.w/2*t1,y2=b1*b.d/2+(b2-b1)*b.d/2*t1;
        if(rr()<.15)continue;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.strokeStyle=tinta;ctx.lineWidth=g+2;ctx.stroke();ctx.strokeStyle=css(tone([176,168,152]));ctx.lineWidth=g;ctx.stroke()}
      ctx.lineCap='round';ctx.restore();continue}
    if(b.tipo==='torre'&&!inter){const pc=tone(apoc?[146,136,124]:[164,158,146]),po=tone(apoc?[108,100,90]:[124,118,108]),W2=b.w/2,D2=b.d/2,st=Math.max(6,mt(1.1)),t=Math.max(5,mt(.9));
      ctx.fillStyle=css(pc);ctx.fillRect(-W2,-D2,b.w,b.d);ctx.strokeStyle=css(po,.6);ctx.lineWidth=1;const lo=Math.max(6,mt(1.2));for(let x=-W2+lo;x<W2;x+=lo){ctx.beginPath();ctx.moveTo(x,-D2+t);ctx.lineTo(x,D2-t);ctx.stroke()}for(let y=-D2+lo;y<D2;y+=lo){ctx.beginPath();ctx.moveTo(-W2+t,y);ctx.lineTo(W2-t,y);ctx.stroke()}
      ctx.fillStyle=css(po);for(let x=-W2;x<W2-1;x+=st){ctx.fillRect(x,-D2,st*.55,t*.7);ctx.fillRect(x,D2-t*.7,st*.55,t*.7)}for(let y=-D2;y<D2-1;y+=st){ctx.fillRect(-W2,y,t*.7,st*.55);ctx.fillRect(W2-t*.7,y,t*.7,st*.55)}
      ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(1.6,mt(.14));ctx.strokeRect(-W2,-D2,b.w,b.d);ctx.strokeRect(-W2+t,-D2+t,b.w-2*t,b.d-2*t);
      const tr=Math.max(5,mt(1.3));ctx.beginPath();ctx.arc(W2-t-tr,-D2+t+tr,tr,0,Math.PI*2);ctx.fillStyle=css(po);ctx.fill();ctx.stroke();
      ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(1.5,mt(.1));ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(0,-Math.max(10,mt(2.2)));ctx.stroke();ctx.fillStyle=apoc?'#3a3430':nord?'#2f4f7a':'#a3262a';ctx.beginPath();ctx.moveTo(0,-Math.max(10,mt(2.2)));ctx.lineTo(Math.max(9,mt(1.8)),-Math.max(8,mt(1.8)));ctx.lineTo(0,-Math.max(6,mt(1.4)));ctx.closePath();ctx.fill();
      ctx.restore();continue}
    if(b.tipo==='fabrica'){const lad=tone([150,72,54]),n=Math.max(3,Math.round(b.w/Math.max(10,mt(4)))),bw=b.w/n;ctx.fillStyle=css(lad);ctx.fillRect(-b.w/2,-b.d/2,b.w,b.d);
      for(let k=0;k<n;k++){const x=-b.w/2+k*bw,g2=ctx.createLinearGradient(x,0,x+bw,0);g2.addColorStop(0,css(tone([76,80,88])));g2.addColorStop(.62,css(tone([120,124,132])));g2.addColorStop(.64,css(tone([170,196,210]),.9));g2.addColorStop(1,css(tone([150,176,192]),.9));ctx.fillStyle=g2;ctx.fillRect(x+1,-b.d/2+1,bw-1,b.d-2);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x,-b.d/2);ctx.lineTo(x,b.d/2);ctx.stroke()}
      ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(1.4,mt(.14));ctx.strokeRect(-b.w/2,-b.d/2,b.w,b.d);
      const cR=Math.max(5,mt(1.2)),cx=b.w/2+cR*.4,cy=-b.d/2+cR*1.6;ctx.beginPath();ctx.arc(cx+sdx*1.6,cy+sdy*1.6,cR,0,Math.PI*2);ctx.fillStyle=sombra;ctx.fill();ctx.beginPath();ctx.arc(cx,cy,cR,0,Math.PI*2);ctx.fillStyle=css(lad);ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1.3;ctx.stroke();
      ctx.beginPath();ctx.arc(cx,cy,cR*.55,0,Math.PI*2);ctx.fillStyle='rgba(20,18,18,.9)';ctx.fill();b.chim={u:cx,v:cy,R:cR};ctx.restore();continue}
    if(b.tipo==='estacion'){const lv=-(b.ladoVia||1),pl=Math.min(b.d*.42,Math.max(6,mt(4))),y0=lv>0?b.d/2-pl:-b.d/2,yb=lv>0?-b.d/2:-b.d/2+pl,db=b.d-pl;
      ctx.fillStyle=css(tone([186,180,168]));ctx.fillRect(-b.w/2,y0,b.w,pl);ctx.strokeStyle=css(tone([140,134,122]));ctx.lineWidth=1;for(let x=-b.w/2+Math.max(4,mt(1));x<b.w/2;x+=Math.max(4,mt(1))){ctx.beginPath();ctx.moveTo(x,y0);ctx.lineTo(x,y0+pl);ctx.stroke()}
      ctx.fillStyle=css(tone([226,200,90]),.9);ctx.fillRect(-b.w/2,lv>0?b.d/2-Math.max(1.5,mt(.25)):-b.d/2,b.w,Math.max(1.5,mt(.25)));
      const rc2=tone([92,96,106]);ctx.fillStyle=css(mix(rc2,[255,255,255],.14));ctx.fillRect(-b.w/2,yb,b.w,db/2);ctx.fillStyle=css(mix(rc2,[0,0,0],.18));ctx.fillRect(-b.w/2,yb+db/2,b.w,db/2);
      ctx.strokeStyle=css(mix(rc2,[0,0,0],.25),.5);ctx.lineWidth=1;for(let x=-b.w/2+Math.max(3,mt(.45));x<b.w/2;x+=Math.max(3,mt(.45))){ctx.beginPath();ctx.moveTo(x,yb);ctx.lineTo(x,yb+db);ctx.stroke()}
      ctx.strokeStyle=css(tone([120,60,40]));ctx.lineWidth=Math.max(1.5,mt(.2));ctx.beginPath();ctx.moveTo(-b.w/2,yb+db/2);ctx.lineTo(b.w/2,yb+db/2);ctx.stroke();
      const rl=Math.max(4,mt(.9));ctx.beginPath();ctx.arc(0,yb+db/2,rl,0,Math.PI*2);ctx.fillStyle=css(tone([236,230,212]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.stroke();ctx.beginPath();ctx.moveTo(0,yb+db/2);ctx.lineTo(0,yb+db/2-rl*.7);ctx.moveTo(0,yb+db/2);ctx.lineTo(rl*.5,yb+db/2);ctx.stroke();
      ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(1.2,mt(.12));ctx.strokeRect(-b.w/2,yb,b.w,db);ctx.strokeRect(-b.w/2,-b.d/2,b.w,b.d);ctx.restore();continue}
    const P2=b.tipo==='tienda'?null:ladoPuerta(b);
    if(inter&&CON_INTERIOR[b.tipo]){dibujarInterior(b,P2);ctx.restore();continue}
    const rc=b.tipo==='caseta'?tone([150,146,138]):b.tipo==='tienda'?tone([206,190,150]):b.tipo==='capilla'?tone(nord?roofCol:[140,136,130]):b.tipo==='granero'?tone(w.techo==='turba'?roofCol:[150,72,52]):tone(b.tipo==='molino'||b.tipo==='cabaña'?[132,104,74]:b.quemada?[60,52,48]:roofCol);
    if(b.tipo==='molino'&&b.rx!==undefined){const ca=Math.cos(-b.ang),sa=Math.sin(-b.ang),ly=b.rx*sa+b.ry*ca,s=Math.sign(ly)||1,ww=Math.max(9,mt(3.6)),th=Math.max(4,mt(1));
      ctx.fillStyle=css(tone([110,78,50]));ctx.fillRect(-ww/2,s*(b.d/2)+(s>0?0:-th),ww,th);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(-ww/2,s*(b.d/2)+(s>0?0:-th),ww,th);
      for(let x=-ww/2;x<=ww/2;x+=Math.max(3,ww/7)){ctx.beginPath();ctx.moveTo(x,s*b.d/2);ctx.lineTo(x,s*(b.d/2+th));ctx.stroke()}}
    if(b.tipo==='caseta'){ctx.fillStyle=css(rc);ctx.fillRect(-b.w/2,-b.d/2,b.w,b.d)}
    else{ctx.fillStyle=css(mix(rc,[255,255,255],.14));ctx.fillRect(-b.w/2,-b.d/2,b.w,b.d/2);ctx.fillStyle=css(mix(rc,[0,0,0],.18));ctx.fillRect(-b.w/2,0,b.w,b.d/2);
      ctx.strokeStyle=css(mix(rc,[0,0,0],.4));ctx.lineWidth=Math.max(1,mt(.18));ctx.beginPath();ctx.moveTo(-b.w/2,0);ctx.lineTo(b.w/2,0);ctx.stroke();
      if(b.tipo!=='tienda'){
        if(w.techo==='teja'||w.techo==='pizarra'){ctx.strokeStyle=css(mix(rc,[0,0,0],.25),.5);ctx.lineWidth=1;const st=Math.max(3,mt(.45));for(let x=-b.w/2+st;x<b.w/2;x+=st){ctx.beginPath();ctx.moveTo(x,-b.d/2);ctx.lineTo(x,b.d/2);ctx.stroke()}}
        if(w.techo==='turba'&&b.tipo!=='capilla'){const rr=mulberry(Math.floor(b.x+b.y*5));ctx.fillStyle=css(mix(rc,[150,170,90],.4),.7);for(let k=0;k<Math.round(b.w*b.d/30);k++){ctx.beginPath();ctx.arc((rr()-.5)*b.w*.95,(rr()-.5)*b.d*.95,Math.max(1.5,mt(.18)),0,Math.PI*2);ctx.fill()}}
        if(w.techo==='paja'){ctx.strokeStyle=css(mix(rc,[0,0,0],.2),.4);ctx.lineWidth=1;const st=Math.max(2,mt(.3));for(let y=-b.d/2+st;y<b.d/2;y+=st){ctx.beginPath();ctx.moveTo(-b.w/2,y);ctx.lineTo(b.w/2,y);ctx.stroke()}}
        if(b.tipo==='capilla'&&nord){ctx.strokeStyle=css(tone([170,130,70]));ctx.lineWidth=Math.max(2,mt(.3));for(const s0 of[-1,1]){ctx.beginPath();ctx.moveTo(s0*b.w/2,0);ctx.quadraticCurveTo(s0*(b.w/2+mt(1.2)),-mt(.6),s0*(b.w/2+mt(.6)),-mt(1.4));ctx.stroke()}}
        else if(b.tipo==='capilla'){ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(2,mt(.25));const c2=Math.max(6,mt(1.2));ctx.beginPath();ctx.moveTo(b.w*.36-c2,0);ctx.lineTo(b.w*.36+c2,0);ctx.moveTo(b.w*.36,-c2*.7);ctx.lineTo(b.w*.36,c2*.7);ctx.stroke()}
        else if(b.tipo==='granero'){ctx.fillStyle=css(tone([90,62,40]));const pw=b.w*.18;ctx.fillRect(-pw/2,b.d/2-Math.max(3,mt(.5)),pw,Math.max(3,mt(.5)))}
        else if(w.techo==='turba'){const ch=Math.max(4,mt(.9));ctx.beginPath();ctx.arc(0,0,ch*.6,0,Math.PI*2);ctx.fillStyle='rgba(40,34,30,.85)';ctx.fill()}
        else{const ch=Math.max(3,mt(.8));ctx.fillStyle=css(tone([120,100,90]));ctx.fillRect(b.w*.22,-b.d*.38,ch,ch);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(b.w*.22,-b.d*.38,ch,ch)}}}
    ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(1.2,mt(.12));ctx.strokeRect(-b.w/2,-b.d/2,b.w,b.d);if(P2&&b.tipo!=='granero')puertaFuera(b,P2);ctx.restore()}
  for(const e of w.extras){if(e.tipo==='pozo'){const R=Math.max(5,mt(.9));ctx.beginPath();ctx.arc(e.x+sdx*.6,e.y+sdy*.6,R*1.1,0,Math.PI*2);ctx.fillStyle=sombra;ctx.fill();ctx.beginPath();ctx.arc(e.x,e.y,R,0,Math.PI*2);ctx.fillStyle=css(tone([170,164,152]));ctx.fill();ctx.strokeStyle=tinta;ctx.lineWidth=1.2;ctx.stroke();ctx.beginPath();ctx.arc(e.x,e.y,R*.55,0,Math.PI*2);ctx.fillStyle=css(tone([40,60,80]));ctx.fill()}
    else if(e.tipo==='carro'){const L2=Math.max(8,mt(3)),A=Math.max(5,mt(1.6));ctx.save();ctx.translate(e.x,e.y);ctx.rotate(e.ang);ctx.fillStyle=sombra;ctx.fillRect(-L2/2+sdx,-A/2+sdy,L2,A);ctx.fillStyle=css(tone([150,110,70]));ctx.fillRect(-L2/2,-A/2,L2,A);ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.strokeRect(-L2/2,-A/2,L2,A);
      ctx.fillStyle=css(tone([60,45,30]));const rw2=Math.max(2,mt(.25));ctx.fillRect(-L2*.2-rw2*1.5,-A/2-rw2,rw2*3,rw2);ctx.fillRect(-L2*.2-rw2*1.5,A/2,rw2*3,rw2);ctx.restore()}}
  // árboles
  const arb=[...w.arboles].sort((a,b)=>a.y-b.y);
  for(const t of arb){ctx.beginPath();ctx.ellipse(t.x+t.R*.42,t.y+t.R*.42,t.R*1.02,t.R*.92,0,0,Math.PI*2);ctx.fillStyle=sombra;ctx.fill()}
  const hoja=[tone([46,94,48]),tone([70,126,62]),tone([110,160,84])],pino=[tone([30,72,52]),tone([48,98,66])],aca=[tone([110,128,60]),tone([140,156,82])],palma=[tone([56,110,52]),tone([96,150,70])];
  for(const t of arb){const {x,y,R}=t;
    if(t.c==='muerto'){ctx.strokeStyle=css(tone([104,88,70]));ctx.lineCap='round';const n=5+Math.floor(t.v*3);for(let k=0;k<n;k++){const a=k/n*Math.PI*2+t.v*6,L2=R*(.75+.3*Math.sin(k*2.3+t.v*9));ctx.lineWidth=Math.max(1.5,R*.13);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*L2,y+Math.sin(a)*L2);ctx.stroke();
        ctx.lineWidth=Math.max(1,R*.07);ctx.beginPath();ctx.moveTo(x+Math.cos(a)*L2*.55,y+Math.sin(a)*L2*.55);ctx.lineTo(x+Math.cos(a+.5)*L2*.95,y+Math.sin(a+.5)*L2*.95);ctx.stroke()}
      ctx.beginPath();ctx.arc(x,y,Math.max(2,R*.16),0,Math.PI*2);ctx.fillStyle=css(tone([86,70,54]));ctx.fill();continue}
    if(t.c==='cipres'){ctx.beginPath();ctx.arc(x,y,R*.62,0,Math.PI*2);ctx.fillStyle=css(tone([34,70,48]));ctx.fill();if(perg){ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.stroke()}ctx.beginPath();ctx.arc(x-R*.15,y-R*.15,R*.32,0,Math.PI*2);ctx.fillStyle=css(tone([56,100,66]));ctx.fill();continue}
    if(t.c==='conifera'){const star=(Rr,c)=>{ctx.beginPath();for(let k=0;k<18;k++){const a=k/18*Math.PI*2+t.v,rr=k%2?Rr*.62:Rr;k?ctx.lineTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr):ctx.moveTo(x+Math.cos(a)*rr,y+Math.sin(a)*rr)}ctx.closePath();ctx.fillStyle=css(c);ctx.fill()};
      star(R*.92,pino[0]);if(perg){ctx.strokeStyle=tinta;ctx.lineWidth=1;ctx.stroke()}star(R*.58,pino[1]);if(nieve>.3)star(R*.34,[235,240,245]);ctx.beginPath();ctx.arc(x,y,Math.max(1.5,R*.08),0,Math.PI*2);ctx.fillStyle=css(tone([80,60,40]));ctx.fill()}
    else if(t.c==='palmera'){ctx.strokeStyle=css(palma[0]);ctx.lineCap='round';for(let k=0;k<7;k++){const a=k/7*Math.PI*2+t.v*6;ctx.lineWidth=Math.max(2,R*.32);ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+Math.cos(a+.3)*R*.6,y+Math.sin(a+.3)*R*.6,x+Math.cos(a)*R,y+Math.sin(a)*R);ctx.stroke()}
      ctx.strokeStyle=css(palma[1]);for(let k=0;k<7;k++){const a=k/7*Math.PI*2+t.v*6+.25;ctx.lineWidth=Math.max(1.5,R*.16);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+Math.cos(a)*R*.75,y+Math.sin(a)*R*.75);ctx.stroke()}
      ctx.beginPath();ctx.arc(x,y,Math.max(2,R*.14),0,Math.PI*2);ctx.fillStyle=css(tone([110,84,50]));ctx.fill()}
    else{const c=t.c==='acacia'?aca:hoja,Rr=t.c==='acacia'?R*1.1:R;ctx.beginPath();ctx.arc(x,y,Rr,0,Math.PI*2);ctx.fillStyle=css(c[0]);ctx.fill();if(perg){ctx.strokeStyle=tinta;ctx.lineWidth=Math.max(1,R/16);ctx.stroke()}
      for(let k=0;k<5;k++){const a=k/5*Math.PI*2+t.v*6;ctx.beginPath();ctx.arc(x+Math.cos(a)*Rr*.42,y+Math.sin(a)*Rr*.42,Rr*.5,0,Math.PI*2);ctx.fillStyle=css(c[1],.85);ctx.fill()}
      ctx.beginPath();ctx.arc(x-Rr*.28,y-Rr*.28,Rr*.42,0,Math.PI*2);ctx.fillStyle=css(t.c==='acacia'?aca[1]:hoja[2],.75);ctx.fill();
      if(nieve>.3){ctx.beginPath();ctx.arc(x-Rr*.2,y-Rr*.25,Rr*.4,0,Math.PI*2);ctx.fillStyle='rgba(240,244,248,.85)';ctx.fill()}}}
  // humo de chimeneas, fábricas y barcos de vapor
  if(steam){const rw=mulberry(Math.floor(w.edif.length*97+(w.caminos[0]?w.caminos[0].L[0].x:7))),viento=rw()*Math.PI*2,vx=Math.cos(viento),vy=Math.sin(viento);
    const pluma=(x,y,R0,n,a0)=>{for(let k=n-1;k>=0;k--){const t=k/(n-1||1),R=R0*(1+t*2.2),d=R0*k*1.5,wob=Math.sin(k*1.7+x)*R0*.6;ctx.beginPath();ctx.arc(x+vx*d-vy*wob,y+vy*d+vx*wob,R,0,Math.PI*2);const a=a0*(1-t*.75);ctx.fillStyle=noche?`rgba(170,178,192,${a*.7})`:perg?`rgba(130,112,90,${a*.7})`:`rgba(226,222,216,${a})`;ctx.fill();ctx.strokeStyle=noche?`rgba(10,14,20,${a*.4})`:`rgba(70,66,62,${a*.4})`;ctx.lineWidth=1;ctx.stroke()}};
    for(const b of w.edif){if(b.ruina)continue;const c=Math.cos(b.ang),s2=Math.sin(b.ang);
      if(b.chim){pluma(b.x+c*b.chim.u-s2*b.chim.v,b.y+s2*b.chim.u+c*b.chim.v,b.chim.R*1.1,9,.75);continue}
      if((b.tipo==='casa'||b.tipo==='posada')&&((Math.floor(b.x*7+b.y*3))%2===0)){const ch=Math.max(3,mt(.8)),u=b.w*.22+ch/2,v=-b.d*.38+ch/2;pluma(b.x+c*u-s2*v,b.y+s2*u+c*v,Math.max(4,mt(.7)),6,.6)}}
    for(const e of w.extras)if(e.tipo==='barca'&&e.vapor)pluma(e.x+Math.cos(e.ang)*e.largo*.08,e.y+Math.sin(e.ang)*e.largo*.08,Math.max(4,e.largo*.07),8,.7)}
  // Luces de noche: ventanas encendidas, faroles en la posada, la estación y los puentes, antorchas en la mazmorra y el cementerio
  if(noche){const luz=(x,y,R,a)=>{const g=ctx.createRadialGradient(x,y,0,x,y,R);g.addColorStop(0,`rgba(255,196,120,${a})`);g.addColorStop(.35,`rgba(255,180,100,${a*.45})`);g.addColorStop(1,'rgba(255,170,90,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.fill()};
    const faroles=[],ventanas=[],LUZ_EN=['casa','posada','capilla','molino','cabaña','estacion','fabrica','caseta','torre','cuartel','herreria'];
    for(const b of w.edif){if(b.ruina||!LUZ_EN.includes(b.tipo))continue;const c=Math.cos(b.ang),sn=Math.sin(b.ang),P2=ladoPuerta(b),L=(u,v)=>({x:b.x+u*c-v*sn,y:b.y+u*sn+v*c});
      if(!(inter&&CON_INTERIOR[b.tipo]))for(const sg of[-1,1])for(const f of[-.28,.28]){if(P2.s==='y'&&sg===P2.sg&&Math.abs(f*b.w-P2.u)<M(2))continue;ventanas.push({b,f,sg,q:L(f*b.w,sg*(b.d/2+M(.7)))})}
      if(b.tipo==='posada'||b.tipo==='estacion'||b.tipo==='capilla')faroles.push(P2.s==='y'?L(P2.u+M(1.2),P2.sg*(b.d/2+M(.5))):L(P2.sg*(b.w/2+M(.5)),P2.u+M(1.2)))}
    for(const p of w.pasos){if(p.tipo==='vado'||p.via)continue;const c=Math.cos(p.ang),sn=Math.sin(p.ang);for(const e of[-1,1])faroles.push({x:p.x+c*e*(p.len/2+M(.6))-sn*e*(p.w/2+M(.3)),y:p.y+sn*e*(p.len/2+M(.6))+c*e*(p.w/2+M(.3))})}
    for(const e of w.extras){if(e.tipo==='entrada'){const nx=-Math.sin(e.ang),ny=Math.cos(e.ang);for(const sg of[-1,1])faroles.push({x:e.x+nx*sg*e.w*.75,y:e.y+ny*sg*e.w*.75,fuego:true})}
      if(e.tipo==='tapia'&&e.puerta){const tx=-e.ny,ty=e.nx,gate=Math.max(16,mt(2.6));for(const sg of[-1,1])faroles.push({x:e.puerta.x+tx*sg*(gate*.5+e.grosor),y:e.puerta.y+ty*sg*(gate*.5+e.grosor),fuego:true})}}
    if(w.plaza)faroles.push({x:w.plaza.x+M(1.6),y:w.plaza.y});
    ctx.save();ctx.globalCompositeOperation='screen';
    for(const v of ventanas)luz(v.q.x,v.q.y,M(3),.42);
    for(const f of faroles)luz(f.x,f.y,M(f.fuego?6:7),f.fuego?.6:.5);
    ctx.restore();
    for(const v of ventanas){const b=v.b;ctx.save();ctx.translate(b.x,b.y);ctx.rotate(b.ang);ctx.fillStyle='#ffd98a';ctx.fillRect(v.f*b.w-M(.55),v.sg*b.d/2-Math.max(1.5,mt(.13)),M(1.1),Math.max(3,mt(.26)));ctx.restore()}
    for(const f of faroles){const r0=Math.max(2.5,mt(.2));ctx.beginPath();ctx.arc(f.x,f.y,r0*1.6,0,Math.PI*2);ctx.fillStyle='rgba(30,24,20,.9)';ctx.fill();ctx.beginPath();ctx.arc(f.x,f.y,r0,0,Math.PI*2);ctx.fillStyle=f.fuego?'#ff9a3c':'#ffe6a8';ctx.fill()}}
  // cuadrícula de combate
  if(capas.grid){let st=mt(1.5),et5=false;if(st<6){st*=5;et5=true}ctx.strokeStyle=noche?'rgba(220,235,255,.13)':perg?'rgba(58,40,23,.16)':'rgba(20,20,20,.13)';ctx.lineWidth=1;ctx.beginPath();
    for(let x=0;x<=CW;x+=st){ctx.moveTo(Math.round(x)+.5,0);ctx.lineTo(Math.round(x)+.5,CH)}for(let y=0;y<=CH;y+=st){ctx.moveTo(0,Math.round(y)+.5);ctx.lineTo(CW,Math.round(y)+.5)}ctx.stroke();w.cuad=et5?'7,5 m':'1,5 m'}
  else w.cuad=null;
  // marco y etiquetas
  const et=etiquetador();
  marcoYCartela(w,S,estilo,et,capas);
  if(capas.nombres){
    for(const b of w.edif)et.reservar(b.x-b.R,b.y-b.R,b.x+b.R,b.y+b.R);
    for(const e of w.extras)if(e.tipo==='mausoleo'||e.tipo==='carrovolcado'||e.tipo==='entrada'||e.tipo==='vagoneta'){const R=e.R||30;et.reservar(e.x-R,e.y-R,e.x+R,e.y+R)}
    for(const p of w.pasos){const ca=Math.abs(Math.cos(p.ang)),sa=Math.abs(Math.sin(p.ang)),hx=(p.len*ca+p.w*sa)/2,hy=(p.len*sa+p.w*ca)/2;et.reservar(p.x-hx,p.y-hy,p.x+hx,p.y+hy)}
    for(const e of w.especiales){const b=w.edif.find(x=>x.nombre===e.nombre),g=e.paso?Math.max(30,(w.pasos[0]?Math.max(w.pasos[0].len,w.pasos[0].w)/2:30)+16):(b?b.R:14)+8;
      const f=e.paso?'italic 600 24px Alegreya,Georgia,serif':'italic 19px Alegreya,Georgia,serif';
      const q=et.poner(e.nombre,e.x,e.y,f,e.paso?1:.5,[[g,8,'left'],[-g,8,'right'],[0,-g,'center'],[0,g+20,'center'],[g*1.5,8,'left'],[-g*1.5,8,'right'],[0,-g*1.6,'center'],[0,g*1.6+20,'center']],e.paso||w.titulo.includes(e.nombre));if(q)texto(e.nombre,q,S.lab,S.halo,e.paso?5:4.5)}
    const casas=w.edif.filter(b=>b.tipo==='casa');
    if(casas.length>=3){const cx=w.plaza?w.plaza.x:casas.reduce((s,b)=>s+b.x,0)/casas.length,cy=w.plaza?w.plaza.y:casas.reduce((s,b)=>s+b.y,0)/casas.length,t=w.lugar.toUpperCase();
      const q=et.poner(t,cx,cy,'700 28px Alegreya,Georgia,serif',4,[[0,8,'center'],[0,-40,'center'],[0,48,'center'],[60,0,'left'],[-60,0,'right'],[0,-90,'center'],[0,100,'center']],true);if(q)texto(t,q,S.lab,S.halo,6)}
    if(w.nLago){let b=null;for(let k=0;k<40&&!b;k++){const x=CW*(.2+.6*((k*37)%40)/40),y=CH*(.15+.7*((k*23)%40)/40);if(w.lago&&enPoligono(w.lago.pts,x,y))b={x,y}}
      if(b){const q=et.poner(w.nLago,b.x,b.y,'italic 30px Alegreya,Georgia,serif',6,[[0,0,'center'],[0,40,'center'],[0,-40,'center']]);if(q)texto(w.nLago,q,S.labMar,S.haloMar,5)}}
    for(const a of w.aguas){const nm=w.nRio;if(!nm)break;for(const f of[.18,.82,.3,.7]){const q=puntoEn(a.L,f);let ang=q.ang;if(ang>Math.PI/2)ang-=Math.PI;if(ang<-Math.PI/2)ang+=Math.PI;
      const size=clamp(Math.round(a.w*.42),16,30),off=a.w>40?0:-(a.w/2+w.orillaW+12),cx0=q.x-Math.sin(ang)*off,cy0=q.y+Math.cos(ang)*off;
      if(cx0<60||cy0<60||cx0>CW-60||cy0>CH-60||w.enMar(q.x,q.y))continue;
      ctx.font=`italic ${size}px Alegreya,Georgia,serif`;try{ctx.letterSpacing='3px'}catch(e){}const wd=ctx.measureText(nm).width,hx=Math.abs(Math.cos(ang))*wd/2+8,hy=Math.abs(Math.sin(ang))*wd/2+size*.7;
      const box={x0:cx0-hx,y0:cy0-hy,x1:cx0+hx,y1:cy0+hy};if(!et.libreCaja(box))continue;et.reservar(box.x0,box.y0,box.x1,box.y1);
      textoGirado(nm,cx0,cy0,ang,a.w>40?S.labMar:S.labRio,a.w>40?S.haloMar:S.halo,4,'middle');break}break}
  }
  try{ctx.letterSpacing='0px'}catch(e){}ctx.textBaseline='alphabetic';
  return Math.round(performance.now()-t0);
}

/* ---------- mazmorras ---------- */
// P.tipo = 'dg' (según la ambientación) | 'dg-clasica' | 'dg-cueva' | 'dg-cripta'. Tamaño: P.pueblos (3–24). Agua: P.agua.
// Misma semilla, ambientación, clima y montañas que el paraje «Entrada de mazmorra» → mismo nombre de lugar.
const ESTILOS_MAZMORRA={auto:'Según la ambientación',clasica:'Clásica de piedra',cueva:'Cueva natural',cripta:'Cripta / templo'};
const esMazmorra=P=>/^dg/.test(String((P&&P.tipo)||''));
const VARIANTES_MAZ={clasica:'Mazmorra',cripta:'Cripta',cueva:'Cueva',tumulo:'Túmulo',bunker:'Búnker',mina:'Mina'};
const CUARTOS_MAZ={
  clasica:{entrada:'Entrada',ppal:'Sala del trono',tesoro:'Cámara del tesoro',lista:['Sala de guardia','Cuartel','Almacén','Comedor','Cocina','Prisión','Armería','Biblioteca','Santuario','Pozo']},
  cripta:{entrada:'Vestíbulo',ppal:'Cámara del señor',tesoro:'Cámara del tesoro',lista:['Osario','Sala de sarcófagos','Capilla','Columbario','Sala de ofrendas','Santuario']},
  cueva:{entrada:'Boca de la cueva',ppal:'Guarida',tesoro:'Escondrijo',lista:['Galería','Cámara húmeda','Nido','Gruta de hongos','Lago subterráneo','Grieta','Galería']},
  tumulo:{entrada:'Corredor de piedra',ppal:'Cámara del jarl',tesoro:'Cámara del tesoro',lista:['Cámara funeraria','Sala de ofrendas','Osario','Sala de las runas','Santuario']},
  bunker:{entrada:'Entrada blindada',ppal:'Sala de control',tesoro:'Cámara acorazada',lista:['Dormitorio','Almacén de víveres','Armería','Enfermería','Sala del generador','Sala sellada','Comedor']},
  mina:{entrada:'Bocamina',ppal:'Veta madre',tesoro:'Polvorín',lista:['Galería de extracción','Taller','Depósito de carbón','Pozo de ventilación','Sala de máquinas','Almacén']}
};
// [muebles, descripción]
const DESC_MAZ={
  'Entrada':['entrada','escaleras que suben a la superficie; polvo y huellas recientes en el suelo'],
  'Sala del trono':['trono','un trono de piedra al fondo, entre columnas, con una alfombra raída'],
  'Cámara del tesoro':['tesoro','cofres y monedas esparcidas por el suelo'],
  'Sala de guardia':['guardia','una mesa con dados y jarras, y un armero en la pared'],
  'Cuartel':['camastros','camastros alineados, mantas sucias y arcones'],
  'Almacén':['almacen','barriles y cajas apilados, algunos rotos'],
  'Comedor':['comedor','mesas largas con bancos y restos de comida'],
  'Cocina':['cocina','un hogar con un caldero, una mesa de trabajo y barriles'],
  'Prisión':['prision','celdas con rejas a lo largo de una pared y cadenas en el suelo'],
  'Armería':['armeria','estantes con armas oxidadas y un soporte de armadura'],
  'Biblioteca':['biblioteca','estanterías con libros podridos y un atril'],
  'Santuario':['altar','un altar con velas consumidas, una estatua y dos braseros'],
  'Pozo':['pozo','un pozo profundo en el centro; abajo se oye agua'],
  'Vestíbulo':['entrada','escaleras que bajan desde la superficie entre dos estatuas'],
  'Cámara del señor':['sarcofago_grande','un gran sarcófago tallado sobre un estrado, rodeado de columnas'],
  'Osario':['huesos','huesos apilados contra las paredes y calaveras en hornacinas'],
  'Sala de sarcófagos':['sarcofagos','sarcófagos de piedra en filas'],
  'Capilla':['capilla','bancos de piedra frente a un altar'],
  'Columbario':['nichos','nichos con urnas a lo largo de las paredes'],
  'Sala de ofrendas':['ofrendas','mesas de ofrendas con cuencos y monedas ennegrecidas'],
  'Boca de la cueva':['entrada','la luz de fuera entra por la boca; suelo húmedo y resbaladizo'],
  'Guarida':['guarida','un lecho de huesos y pieles; aquí vive algo grande'],
  'Escondrijo':['tesoro','un hueco escondido con un cofre viejo'],
  'Galería':['galeria','una galería con estalagmitas'],
  'Cámara húmeda':['charca','una charca de agua fría; gotas caen del techo'],
  'Nido':['nido','un nido de ramas, huesos y cáscaras de huevo'],
  'Gruta de hongos':['hongos','hongos luminosos cubren el suelo y las paredes'],
  'Lago subterráneo':['lago','un lago oscuro ocupa media cámara'],
  'Grieta':['grieta','una grieta en el suelo deja salir aire caliente'],
  'Corredor de piedra':['entrada','losas de piedra y runas en las jambas de la entrada'],
  'Cámara del jarl':['drakkar','un barco funerario con escudos en la borda; el jarl yace dentro'],
  'Cámara funeraria':['sarcofagos','tumbas de piedra con espadas sobre las tapas'],
  'Sala de las runas':['runas','piedras rúnicas en círculo'],
  'Entrada blindada':['entrada','una compuerta de acero entreabierta y escaleras de cemento'],
  'Sala de control':['control','consolas apagadas, pantallas rotas y una silla giratoria'],
  'Cámara acorazada':['tesoro','una cámara acorazada con taquillas y cajas fuertes'],
  'Dormitorio':['literas','literas metálicas y taquillas abiertas'],
  'Almacén de víveres':['almacen','cajas de raciones y bidones'],
  'Enfermería':['enfermeria','camillas y vitrinas rotas'],
  'Sala del generador':['maquina','un generador oxidado que todavía zumba'],
  'Sala sellada':['sellada','una sala sellada desde dentro; nadie la ha abierto en años'],
  'Bocamina':['entrada','la boca de la mina, con raíles que entran desde fuera'],
  'Veta madre':['veta','una veta de mineral brillante en la pared del fondo'],
  'Polvorín':['tesoro','cajas de pólvora y una caja fuerte'],
  'Galería de extracción':['galeria','picos abandonados y una vagoneta volcada'],
  'Taller':['taller','bancos de trabajo y herramientas colgadas'],
  'Depósito de carbón':['carbon','montones de carbón y sacos'],
  'Pozo de ventilación':['pozo','un pozo vertical por el que baja aire frío'],
  'Sala de máquinas':['maquina','una máquina de vapor con calderas y manómetros']
};
const TRAMPAS_MAZ=['Foso oculto: Sabiduría (Percepción) CD 13 para notarlo; Destreza CD 13 o cae 3 m (1d6 contundente)',
  'Dardos envenenados: Sabiduría (Percepción) CD 13; Destreza CD 13 o 1d4 perforante y 2d6 de veneno',
  'Placa de presión: cae una losa del techo; Destreza CD 14 o 2d10 contundente',
  'Runa de fuego: Inteligencia (Investigación) CD 14 para verla; Destreza CD 13 o 3d6 de fuego (mitad si la supera)',
  'Red que cae del techo: Destreza CD 12 o queda apresado (Fuerza CD 10 para soltarse)',
  'Gas adormecedor: Constitución CD 13 o queda inconsciente 1 minuto',
  'Hoja oscilante: Destreza CD 14 o 2d8 cortante'];
const TESOROS_MAZ=['2d6 × 10 po y una gema de 50 po','3d6 × 10 pp y un cáliz de plata (25 po)','1d6 × 10 po y una poción de curación',
  'un objeto mágico menor a elección del DM y 4d6 po','joyas por valor de 100 po','una bolsa con 5d6 po y una llave oxidada','un pergamino de conjuro de nivel 1 y 2d10 po'];

function generarMazmorra(P){
  const t0=performance.now(),r=rngOf(P.seed,'mazmorra'),rN=rngOf(P.seed,'nombres'),nom=crearNombrador(P.seed,rN),AN=leerAncla(P.ancla);
  const amb=ambDe(P),AMB=AMBIENTES[amb],nord=amb==='nordico',apoc=amb==='apocaliptico',steam=amb==='steampunk',volc=amb==='volcanico';
  const m=P.mont/100,cl=clamp(P.clima/100+AMB.dCl,-1.2,1.2);
  const L0=LG(pick((AMB.lenguas||Object.keys(LENGUAS)).filter(k=>(cl>.35||k!=='desertica')&&(m>.45||k!=='enana')),rN)),L=AN&&(LENGUAS[AN.lengua]||LENGUAS_EXTRA[AN.lengua])?LG(AN.lengua):L0;
  const lugar=AN?AN.nombre:nom(L,'escena|lugar');
  let base=String(P.tipo).slice(3);
  if(!ESTILOS_MAZMORRA[base]||base==='auto')base=nord?'cripta':apoc?'clasica':steam||volc?'cueva':pick(['clasica','clasica','cueva','cripta'],r);
  const variante=base==='cripta'&&nord?'tumulo':base==='clasica'&&apoc?'bunker':base==='cueva'&&steam?'mina':base;
  const organica=base==='cueva'&&variante!=='mina',rugosa=base==='cueva';
  const g=clamp((P.pueblos-3)/21,0,1),nObj=Math.round(5+g*19),cols=Math.round(30+g*28),rows=Math.round(cols*.5),ag=P.agua/100;
  const G=new Uint8Array(cols*rows),id=(x,y)=>y*cols+x,en=(x,y)=>x>=0&&y>=0&&x<cols&&y<rows;
  const rooms=[],enl=[],vias=[];
  // --- cuartos ---
  if(!organica){
    const cabe=(x,y,w,h,pad)=>x-1>=1&&y-1>=1&&x+w+1<=cols-1&&y+h+1<=rows-1&&!rooms.some(q=>x<q.x+q.w+pad&&x+w+pad>q.x&&y<q.y+q.h+pad&&y+h+pad>q.y);
    const impar=variante==='cripta'||variante==='tumulo';
    for(let t=0;t<nObj*90&&rooms.length<nObj;t++){
      let w,h;
      if(rooms.length===1){w=7+Math.floor(r()*3);h=5+Math.floor(r()*3)}
      else if(impar){w=3+2*Math.floor(r()*3);h=3+2*Math.floor(r()*3)}
      else if(variante==='bunker'){w=4+Math.floor(r()*5);h=3+Math.floor(r()*4)}
      else{w=3+Math.floor(r()*6);h=3+Math.floor(r()*5)}
      if(impar){w|=1;h|=1}
      if(rooms.length===0){w=Math.max(w,impar?5:4);h=Math.max(h,3)}
      const x=rooms.length===0?Math.floor(cols/2-w/2+(r()-.5)*cols*.4):1+Math.floor(r()*(cols-w-2)),y=rooms.length===0?rows-h-2:1+Math.floor(r()*(rows-h-2));
      if(cabe(x,y,w,h,variante==='mina'?3:2))rooms.push({x,y,w,h})}
    for(const q of rooms)for(let y=q.y;y<q.y+q.h;y++)for(let x=q.x;x<q.x+q.w;x++)G[id(x,y)]=1;
  }else{
    for(let t=0;t<nObj*90&&rooms.length<nObj;t++){
      const R=rooms.length===1?2.8+r()*1.6:1.7+r()*(1.3+g*1.6),ry=R*(.7+r()*.45),x=rooms.length===0?cols/2+(r()-.5)*cols*.4:R+2+r()*(cols-2*R-4),y=rooms.length===0?rows-ry-2.2:ry+2+r()*(rows-2*ry-4);
      if(x-R<1.5||x+R>cols-1.5||y-ry<1.5||y+ry>rows-1.5)continue;
      if(rooms.some(c=>Math.hypot(c.cx-x,(c.cy-y)*1.3)<c.R+R+2.2))continue;
      rooms.push({cx:x,cy:y,R,ry,x:Math.floor(x-R),y:Math.floor(y-ry),w:Math.ceil(2*R),h:Math.ceil(2*ry),ph:r()*10})}
  }
  const cen=q=>q.cx!=null?{x:Math.floor(q.cx),y:Math.floor(q.cy)}:{x:q.x+(q.w>>1),y:q.y+(q.h>>1)};
  // --- enlaces: árbol mínimo y algunos lazos ---
  if(rooms.length>1){const dentro=new Set([0]);
    while(dentro.size<rooms.length){let b=null;for(const i of dentro)for(let j=0;j<rooms.length;j++){if(dentro.has(j))continue;const a=cen(rooms[i]),c=cen(rooms[j]),d=Math.abs(a.x-c.x)+Math.abs(a.y-c.y);if(!b||d<b.d)b={i,j,d}}dentro.add(b.j);enl.push({a:b.i,b:b.j,lazo:false})}
    for(let k=0;k<Math.round(rooms.length*.18);k++){const i=Math.floor(r()*rooms.length);let b=null;
      for(let j=0;j<rooms.length;j++){if(j===i||enl.some(e=>(e.a===i&&e.b===j)||(e.a===j&&e.b===i)))continue;const a=cen(rooms[i]),c=cen(rooms[j]),d=Math.abs(a.x-c.x)+Math.abs(a.y-c.y);if(!b||d<b.d)b={j,d}}
      if(b&&b.d<cols*.6)enl.push({a:i,b:b.j,lazo:true})}}
  // --- pasillos ---
  if(!organica){const cw=variante==='mina'?2:1;
    const cavar=(x,y)=>{for(let dy=0;dy<cw;dy++)for(let dx=0;dx<cw;dx++){const X=x+dx,Y=y+dy;if(X>0&&Y>0&&X<cols-1&&Y<rows-1&&G[id(X,Y)]===0)G[id(X,Y)]=2}};
    for(const e of enl){const a=cen(rooms[e.a]),b=cen(rooms[e.b]);let x=a.x,y=a.y;const camino=[{x,y}];
      const pX=()=>{while(x!==b.x){cavar(x,y);x+=Math.sign(b.x-x)}camino.push({x,y})},pY=()=>{while(y!==b.y){cavar(x,y);y+=Math.sign(b.y-y)}camino.push({x,y})};
      if(r()<.5){pX();pY()}else{pY();pX()}cavar(x,y);if(variante==='mina')vias.push(camino.map(q=>({x:q.x+1,y:q.y+1})))}
  }else{
    const nz=perlin(r);
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const px=x+.5,py=y+.5;
      for(const c of rooms){const dx=(px-c.cx)/c.R,dy=(py-c.cy)/c.ry,a=Math.atan2(dy,dx),k=1+.28*nz(Math.cos(a)*1.3+c.ph,Math.sin(a)*1.3+c.ph);if(dx*dx+dy*dy<k*k){G[id(x,y)]=1;break}}}
    const tunel=(a,b)=>{const pts=[a];for(let k=1;k<3;k++){const t=k/3;pts.push({x:a.x+(b.x-a.x)*t+(r()-.5)*4,y:a.y+(b.y-a.y)*t+(r()-.5)*4})}pts.push(b);
      const L2=catmull(pts,12),wd=.75+r()*.6;for(const q of L2)for(let y=Math.floor(q.y-2);y<=q.y+2;y++)for(let x=Math.floor(q.x-2);x<=q.x+2;x++)if(x>0&&y>0&&x<cols-1&&y<rows-1&&Math.hypot(x+.5-q.x,y+.5-q.y)<wd&&G[id(x,y)]===0)G[id(x,y)]=2;return L2};
    for(const e of enl){const a=rooms[e.a],b=rooms[e.b];tunel({x:a.cx,y:a.cy},{x:b.cx,y:b.cy})}
    // suavizado (autómata celular), sin cerrar los pasos
    for(let it=0;it<2;it++){const H=G.slice();for(let y=1;y<rows-1;y++)for(let x=1;x<cols-1;x++){let n=0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&H[id(x+dx,y+dy)])n++;
      if(!H[id(x,y)]&&n>=5)G[id(x,y)]=2;else if(H[id(x,y)]===1&&n<=2)G[id(x,y)]=0}}
    // agua: charcas en algunas cámaras
    for(let i=1;i<rooms.length;i++){const c=rooms[i];if(r()>ag*.7)continue;c.agua=true;for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){if(G[id(x,y)]!==1)continue;const dx=(x+.5-c.cx-c.R*.15)/(c.R*.55),dy=(y+.5-c.cy)/(c.ry*.5);if(dx*dx+dy*dy<1)G[id(x,y)]=3}}
  }
  // borde de roca y solo lo que se alcanza desde la entrada
  for(let x=0;x<cols;x++){G[id(x,0)]=0;G[id(x,rows-1)]=0}for(let y=0;y<rows;y++){G[id(0,y)]=0;G[id(cols-1,y)]=0}
  {const e0=cen(rooms[0]),vis=new Uint8Array(cols*rows),pila=[[e0.x,e0.y]];vis[id(e0.x,e0.y)]=1;
    while(pila.length){const [x,y]=pila.pop();for(const [dx,dy] of[[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Y=y+dy;if(en(X,Y)&&!vis[id(X,Y)]&&G[id(X,Y)]){vis[id(X,Y)]=1;pila.push([X,Y])}}}
    for(let k=0;k<G.length;k++)if(!vis[k])G[k]=0}
  // --- puertas (mazmorras de cuartos): un hueco de un pasillo en el borde de un cuarto ---
  const puertas=[];
  if(!organica){const cw=variante==='mina'?2:1;
    rooms.forEach((q,ri)=>{const lados=[['n',q.y-1,0,1],['s',q.y+q.h,0,1],['o',q.x-1,1,0],['e',q.x+q.w,1,0]];
      for(const [lado,fija,vx] of lados){const n=vx?q.h:q.w,cel=k=>lado==='n'||lado==='s'?{x:q.x+k,y:fija}:{x:fija,y:q.y+k};let k=0;
        while(k<n){const c=cel(k);if(!en(c.x,c.y)||G[id(c.x,c.y)]!==2){k++;continue}let k2=k;while(k2+1<n){const c2=cel(k2+1);if(G[id(c2.x,c2.y)]!==2)break;k2++}
          if(k2-k+1<=cw){const c0=cel(k);puertas.push({x:c0.x,y:c0.y,lado,ancho:k2-k+1,cuarto:ri,tipo:'normal'})}k=k2+1}}})}
  // --- grafo y tipos de cuarto ---
  const vec=rooms.map(()=>[]);for(const e of enl){vec[e.a].push(e.b);vec[e.b].push(e.a)}
  const prof=rooms.map(()=>-1);prof[0]=0;{const cola=[0];while(cola.length){const i=cola.shift();for(const j of vec[i])if(prof[j]<0){prof[j]=prof[i]+1;cola.push(j)}}}
  const T=CUARTOS_MAZ[variante],area=q=>q.cx!=null?q.R*q.ry:q.w*q.h;
  let ppal=1;const punt=i=>area(rooms[i])*(1+prof[i]*.35);rooms.forEach((q,i)=>{if(i&&punt(i)>punt(ppal))ppal=i}); // la sala principal: grande y lejos de la entrada
  if(rooms.length<2)ppal=0;
  const hojas=rooms.map((q,i)=>i).filter(i=>i&&i!==ppal&&vec[i].length===1);
  const tesoroI=hojas.length?hojas[Math.floor(r()*hojas.length)]:-1;
  const lista=[...T.lista];for(let i=lista.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[lista[i],lista[j]]=[lista[j],lista[i]]}
  let li=0;rooms.forEach((q,i)=>{q.nombre=i===0?T.entrada:i===ppal?T.ppal:i===tesoroI?T.tesoro:lista[li++%lista.length];
    if(organica&&q.agua&&!['Cámara húmeda','Lago subterráneo'].includes(q.nombre)&&i!==0&&i!==ppal&&i!==tesoroI)q.nombre=r()<.5?'Cámara húmeda':'Lago subterráneo';
    q.kind=(DESC_MAZ[q.nombre]||['vacio',''])[0]});
  // orden de numeración: por profundidad desde la entrada
  const orden=rooms.map((q,i)=>i).sort((a,b)=>prof[a]-prof[b]||a-b);orden.forEach((i,k)=>{rooms[i].num=k+1});
  // tipos de puerta
  for(const d of puertas){const q=rooms[d.cuarto];const e=enl.find(x=>x.a===d.cuarto||x.b===d.cuarto);
    if(variante==='bunker'){d.tipo=r()<.2?'cerrada':'compuerta';}
    else if(q.kind==='prision')d.tipo='reja';
    else if(d.cuarto===tesoroI)d.tipo=r()<.5?'secreta':'cerrada';
    else if(d.cuarto===ppal)d.tipo=r()<.4?'cerrada':'normal';
    else if(d.cuarto===0)d.tipo='arco';
    else{const q2=r();d.tipo=q2<.3?'arco':q2<.85?'normal':'cerrada'}
    if(variante==='mina')d.tipo=r()<.15?'cerrada':'arco'}
  // una sola puerta por hueco: si dos cuartos comparten el mismo hueco, gana la más restrictiva (no pasa con pasillos de 1 casilla)
  // llaves: la de cada puerta cerrada está en un cuarto menos profundo
  const notas=rooms.map(()=>[]);
  for(const d of puertas){if(d.tipo!=='cerrada')continue;const q=rooms[d.cuarto],c=rooms.map((x,i)=>i).filter(i=>i!==d.cuarto&&prof[i]<prof[d.cuarto]&&i!==0);
    if(c.length&&r()<.6){const k=c[Math.floor(r()*c.length)];d.llave=rooms[k].num;notas[k].push(`la llave de la puerta cerrada del cuarto ${q.num}`)}}
  // escaleras
  const escaleras=[];{const q=rooms[0],c=cen(q);escaleras.push(organica?{x:c.x,y:Math.min(rows-2,Math.floor(q.cy+q.ry*.5)),sube:true}:{x:c.x,y:q.y+q.h-1,sube:true});
    if(g>.35&&rooms.length>3){const q2=rooms[ppal],c2=cen(q2);escaleras.push(organica?{x:Math.floor(q2.cx+q2.R*.45),y:c2.y,sube:false}:{x:q2.x+q2.w-1,y:q2.y,sube:false})}}
  // trampas: en pasillos y cuartos
  const trampas=[];const celdas=t=>{const o=[];for(let y=1;y<rows-1;y++)for(let x=1;x<cols-1;x++)if(G[id(x,y)]===t)o.push({x,y});return o};
  {const pas=celdas(2),cua=celdas(1),nT=Math.round(rooms.length*.35+.5);
    for(let k=0;k<nT*10&&trampas.length<nT;k++){const pool=r()<.6&&pas.length?pas:cua,c=pool[Math.floor(r()*pool.length)];if(!c)continue;
      if(trampas.some(t=>Math.abs(t.x-c.x)+Math.abs(t.y-c.y)<4)||puertas.some(d=>Math.abs(d.x-c.x)+Math.abs(d.y-c.y)<2)||escaleras.some(s=>Math.abs(s.x-c.x)+Math.abs(s.y-c.y)<2))continue;
      trampas.push({x:c.x,y:c.y,txt:pick(TRAMPAS_MAZ,r)})}}
  // a qué cuarto pertenece una casilla (para la clave)
  const cuartoDe=(x,y)=>{let b=-1,bd=1e9;rooms.forEach((q,i)=>{const c=cen(q),d=Math.abs(c.x-x)+Math.abs(c.y-y);if(d<bd){bd=d;b=i}});return b};
  // --- muebles ---
  const muebles=[],ocup=new Uint8Array(cols*rows);
  const libre=(x,y,w=1,h=1)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){if(!en(i,j)||G[id(i,j)]!==1||ocup[id(i,j)])return false;if(puertas.some(d=>Math.abs(d.x-i)+Math.abs(d.y-j)<=1)||escaleras.some(s=>s.x===i&&s.y===j))return false}return true};
  const poner=(k,x,y,w=1,h=1,extra={})=>{if(!libre(x,y,w,h))return false;for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)ocup[id(i,j)]=1;muebles.push({k,x,y,w,h,...extra});return true};
  const suelto=(k,n,q,extra)=>{for(let t=0,c=0;t<n*12&&c<n;t++){const x=q.x+Math.floor(r()*q.w),y=q.y+Math.floor(r()*q.h);if(poner(k,x,y,1,1,typeof extra==='function'?extra():extra))c++}};
  const pared=(k,q,n,lado)=>{let c=0;for(let t=0;t<n*8&&c<n;t++){const s=lado||pick(['n','s','o','e'],r),x=s==='o'?q.x:s==='e'?q.x+q.w-1:q.x+Math.floor(r()*q.w),y=s==='n'?q.y:s==='s'?q.y+q.h-1:q.y+Math.floor(r()*q.h);if(poner(k,x,y,1,1,{lado:s}))c++}};
  rooms.forEach((q,i)=>{const k=q.kind,c=cen(q),R=organica?q:null;
    if(organica){const sq={x:Math.floor(q.cx-q.R*.6),y:Math.floor(q.cy-q.ry*.6),w:Math.max(1,Math.ceil(q.R*1.2)),h:Math.max(1,Math.ceil(q.ry*1.2))};
      if(k==='guarida'){poner('lecho',c.x-1,c.y-1,2,2);suelto('huesos',4,sq)}
      else if(k==='nido')poner('nido',c.x-1,c.y-1,2,2)||poner('nido',c.x,c.y);
      else if(k==='hongos')suelto('hongo',6+Math.round(q.R*2),sq);
      else if(k==='galeria')suelto('estalagmita',3+Math.round(q.R),sq);
      else if(k==='grieta')muebles.push({k:'grieta',x:q.cx-q.R*.6,y:q.cy,w:q.R*1.2,h:.4,libre:true});
      else if(k==='veta')pared('cristal',q,4);
      else if(k==='carbon')suelto('carbon',4,sq);
      else if(k==='taller'||k==='maquina')poner(k==='maquina'?'maquina':'banco_trabajo',c.x-1,c.y,2,1);
      else if(k==='pozo')poner('pozo',c.x,c.y);
      if(k==='tesoro'||i===ppal&&r()<.6)poner('cofre',c.x,c.y)||suelto('cofre',1,sq);
      if(i!==0&&k!=='grieta'&&k!=='hongos')suelto('estalagmita',Math.round(q.R*.6),sq);
      return}
    const cx=c.x,ix=q.x+1,iy=q.y+1,iw=Math.max(1,q.w-2),ih=Math.max(1,q.h-2);
    if(k==='trono'){poner('trono',cx,q.y,1,1,{lado:'n'});poner('alfombra',cx,q.y+1,1,Math.max(1,q.h-2));for(let y=q.y+1;y<q.y+q.h-1;y+=2){poner('columna',q.x+1,y);poner('columna',q.x+q.w-2,y)}poner('brasero',cx-1,q.y);poner('brasero',cx+1,q.y)}
    else if(k==='guardia'){poner('mesa',ix,iy,2,1);suelto('banqueta',2,{x:ix,y:iy+1,w:2,h:1});pared('armero',q,1,'n')}
    else if(k==='camastros'){for(let x=q.x;x<q.x+q.w;x+=2){poner('camastro',x,q.y,1,2);poner('camastro',x,q.y+q.h-2,1,2)}suelto('cofre_pequeno',1,q)}
    else if(k==='almacen'){pared('barril',q,3+Math.round(q.w*q.h/8));pared('caja',q,2+Math.round(q.w*q.h/10))}
    else if(k==='comedor'){for(let y=q.y+1;y<q.y+q.h-1;y+=3){poner('mesa',ix,y,Math.max(2,iw),1);for(let x=ix;x<ix+Math.max(2,iw);x++){poner('banco',x,y-1);poner('banco',x,y+1)}}}
    else if(k==='cocina'){poner('hogar',cx,q.y,1,1,{lado:'n'});poner('mesa',ix,iy+1,2,1);pared('barril',q,2)}
    else if(k==='prision'){for(let x=q.x;x<q.x+q.w;x++)poner('celda',x,q.y,1,2);muebles.push({k:'rejas',x:q.x,y:q.y+2,w:q.w,h:0,libre:true});suelto('cadenas',2,{x:q.x,y:q.y+2,w:q.w,h:Math.max(1,q.h-2)})}
    else if(k==='armeria'){pared('estante',q,Math.round((q.w+q.h)/2));poner('maniqui',cx,c.y)}
    else if(k==='biblioteca'){pared('estanteria',q,q.w+q.h);poner('atril',cx,c.y)}
    else if(k==='altar'||k==='capilla'){poner('altar',cx,q.y,1,1,{lado:'n'});poner('brasero',cx-1,q.y);poner('brasero',cx+1,q.y);if(k==='capilla')for(let y=q.y+2;y<q.y+q.h-1;y+=1){if(cx-1>q.x)poner('banco',cx-2,y,2,1)||poner('banco',cx-1,y);if(cx+1<q.x+q.w-1)poner('banco',cx+1,y,2,1)||poner('banco',cx+1,y)}else poner('estatua',cx,q.y+1)}
    else if(k==='pozo')poner('pozo',cx,c.y);
    else if(k==='sarcofago_grande'){poner('estrado',cx-1,c.y-1,3,3);muebles.push({k:'sarcofago',x:cx,y:c.y-1,w:1,h:2,libre:true,grande:true});for(let y=q.y;y<q.y+q.h;y+=2){poner('columna',q.x,y);poner('columna',q.x+q.w-1,y)}}
    else if(k==='huesos'){pared('huesos',q,2*(q.w+q.h)/3);suelto('calavera',3,q)}
    else if(k==='sarcofagos'){for(let x=q.x+1;x<q.x+q.w-1;x+=2)for(let y=q.y+1;y<q.y+q.h-1;y+=3)poner('sarcofago',x,y,1,2)}
    else if(k==='nichos')pared('nicho',q,q.w+q.h);
    else if(k==='ofrendas'){poner('mesa',ix,iy,Math.min(2,iw),1);suelto('cuenco',3,q);suelto('monedas',2,q)}
    else if(k==='drakkar'){const vert=q.h>q.w,b2=vert?{x:c.x-1,y:q.y+1,w:3,h:q.h-2}:{x:q.x+1,y:c.y-1,w:q.w-2,h:3};muebles.push({k:'drakkar',...b2,vert,libre:true});for(let x=b2.x;x<b2.x+b2.w;x++)for(let y=b2.y;y<b2.y+b2.h;y++)if(en(x,y))ocup[id(x,y)]=1;pared('brasero',q,2)}
    else if(k==='runas'){const n=6+Math.floor(r()*3),Rr=Math.min(q.w,q.h)/2-.8;for(let j=0;j<n;j++){const a=j/n*Math.PI*2;muebles.push({k:'piedra_runa',x:c.x+.5+Math.cos(a)*Rr-.5,y:c.y+.5+Math.sin(a)*Rr-.5,w:1,h:1,libre:true})}}
    else if(k==='control'){pared('consola',q,Math.round(q.w*.8),'n');poner('silla',cx,q.y+1)}
    else if(k==='literas'){for(let x=q.x;x<q.x+q.w;x+=2)poner('litera',x,q.y,1,2);pared('taquilla',q,3,'s')}
    else if(k==='enfermeria'){for(let x=q.x;x<q.x+q.w;x+=2)poner('camilla',x,q.y,1,2);pared('vitrina',q,2,'s')}
    else if(k==='maquina'){poner('maquina',cx-1,c.y-1,3,2)||poner('maquina',cx-1,c.y,2,1);pared('caldera',q,2)}
    else if(k==='veta')pared('cristal',q,4,'n');
    else if(k==='taller'){pared('banco_trabajo',q,3);suelto('caja',2,q)}
    else if(k==='carbon')suelto('carbon',4,q);
    else if(k==='galeria'){suelto('caja',2,q);poner('vagoneta',cx,c.y)}
    else if(k==='sellada')suelto('huesos',2,q);
    else if(k==='entrada'){if(variante==='cripta'||variante==='tumulo'){poner('estatua',q.x,q.y+q.h-1);poner('estatua',q.x+q.w-1,q.y+q.h-1)}}
    if(k==='tesoro'){suelto('cofre',2+Math.floor(r()*2),q);suelto('monedas',3,q)}
    else if(i===ppal&&r()<.6)suelto('cofre',1,q);
    else if(i&&r()<.15)suelto('cofre',1,q);
    if(variante!=='mina'&&r()<.7)pared('antorcha',q,q.w*q.h>20?2:1)});
  if(variante==='mina'){const pas=celdas(2);for(let k=0;k<Math.round(pas.length/40);k++){const c=pas[Math.floor(r()*pas.length)];if(c&&!ocup[id(c.x,c.y)])muebles.push({k:'farol_mina',x:c.x,y:c.y,w:1,h:1,libre:true})}}
  // --- clave del DM ---
  const especiales=rooms.map((q,i)=>({q,i})).sort((a,b)=>a.q.num-b.q.num).map(({q,i})=>{
    const desc=[(DESC_MAZ[q.nombre]||['',''])[1]];
    const ps=puertas.filter(d=>d.cuarto===i&&d.tipo!=='arco'&&d.tipo!=='normal'&&d.tipo!=='compuerta');
    for(const d of ps)desc.push(d.tipo==='secreta'?'se entra por una puerta secreta (Sabiduría (Percepción) CD 15 para encontrarla)':d.tipo==='reja'?'reja de hierro (Fuerza CD 20 para levantarla)':`puerta cerrada con llave (Destreza CD 15 con herramientas de ladrón, o Fuerza CD 18 para forzarla)${d.llave?`; la llave está en el cuarto ${d.llave}`:''}`);
    const tr=trampas.filter(t=>cuartoDe(t.x,t.y)===i);for(const t of tr)desc.push('trampa — '+t.txt);
    const nc=muebles.filter(x=>x.k==='cofre'&&cuartoDe(x.x,x.y)===i).length;if(nc)desc.push(`${nc===1?'un cofre':nc+' cofres'}: ${pick(TESOROS_MAZ,r)}`);
    for(const e of escaleras)if(cuartoDe(e.x,e.y)===i&&!(i===0&&e.sube))desc.push(e.sube?'escaleras que suben':'escaleras que bajan a un nivel inferior');
    if(i===0)desc.push(`sale a la ${nord?'colina del túmulo':apoc?'superficie, junto al búnker':steam?'boca de la mina':'superficie'} de ${lugar}`);
    for(const n of notas[i])desc.push(n);
    return{tipo:'Cuarto',nombre:`${q.num}. ${q.nombre} (${lugar})`,rasgos:desc.filter(Boolean).join('; '),x:0,y:0}});
  // encaje en el lienzo: casilla entera de píxeles y origen múltiplo de la casilla (la cuadrícula de la mesa empieza en 0,0)
  const cel=Math.floor(Math.min(CW/(cols+2),(CH-160)/(rows+1))),ox=cel*Math.floor((CW/cel-cols)/2),oy=cel*Math.max(Math.ceil(150/cel),Math.floor((CH/cel-rows)/2)),mpp=1.5/cel;
  const titulo=(variante==='tumulo'?'Túmulo de ':variante==='bunker'?'Búnker de ':variante==='mina'?'Mina de ':variante==='cueva'?'Cueva de ':variante==='cripta'?'Cripta de ':'Mazmorra de ')+lugar;
  return{P:{...P,km:+(CW*mpp/1000).toFixed(5)},cel,ox,oy,mpp,mt:v=>v/mpp,amb,mazmorra:true,escena:true,esc:'mazmorra',tipo:'dg-'+base,base,variante,organica,rugosa,cols,rows,G,rooms,enl,puertas,escaleras,trampas,muebles,vias,lugar,titulo,
    towns:[],especiales,ruinas:[],rasgos:[],riosN:[],B:[],ms:Math.round(performance.now()-t0)};
}

// Marca solo para el DM (números de cuarto, trampas, puertas secretas): con registro, se anota con dm:true y nunca se muestra en la TV
function textoDM(txt,x,y,font,color,halo,hw){ctx.font=font;try{ctx.letterSpacing='0px'}catch(e){}
  if(registro){registro.push({t:txt,x:+x.toFixed(1),y:+y.toFixed(1),f:font,c:color,h:halo||'',hw:hw||4,al:'center',bl:'middle',ls:'0px',a:0,dm:true});return}
  ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';if(halo){ctx.strokeStyle=halo;ctx.lineWidth=hw||4;ctx.strokeText(txt,x,y)}ctx.fillStyle=color;ctx.fillText(txt,x,y);ctx.textBaseline='alphabetic'}
function dibujarMazmorra(w,estilo,capas){
  const t0=performance.now(),{G,cols,rows,cel:C,ox,oy,variante:v}=w,id=(x,y)=>y*cols+x,en=(x,y)=>x>=0&&y>=0&&x<cols&&y<rows,X=x=>ox+x*C,Y=y=>oy+y*C;
  const perg=estilo==='pergamino',noche=estilo==='noche',apoc=w.amb==='apocaliptico',nord=w.amb==='nordico',volc=w.amb==='volcanico',S=estiloAmb(ESTILOS[estilo],w.amb);
  const css=(c,a=1)=>`rgba(${c[0]|0},${c[1]|0},${c[2]|0},${a})`,rr=rngOf(w.P.seed,'dibujo-mazmorra'),nz=perlin(rr);
  const tAmb=c=>apoc?mix(ceniza(c,.5),[140,124,100],.1):volc?mix(ceniza(c,.6),[96,70,62],.3):c,tone=c=>{c=tAmb(c);return perg?mix([246,238,214],c,.25):noche?mix([22,26,34],c,.45):c};
  const sueloBase={clasica:[178,170,156],bunker:[164,166,164],cripta:[200,194,182],tumulo:[176,168,150],cueva:[156,140,114],mina:[150,126,96]}[v]||[178,170,156];
  const roca=perg?[236,224,192]:noche?[10,12,16]:tAmb(nord?[56,58,60]:[54,49,44]),tinta=perg?[70,50,30]:noche?[0,0,0]:[24,21,19],pared=perg?[44,30,18]:noche?[6,7,10]:[26,22,20];
  const suelo=tone(sueloBase),linea=mix(suelo,[0,0,0],perg?.22:.2),agua=volc?(perg?tone([236,120,50]):[244,110,24]):tone(apoc?[98,112,76]:[64,112,150]),lw=Math.max(3,C*.16);
  ctx.setLineDash([]);ctx.lineCap='round';ctx.lineJoin='round';try{ctx.letterSpacing='0px'}catch(e){}
  // roca de fondo con textura
  ctx.fillStyle=css(roca);ctx.fillRect(0,0,CW,CH);
  {const LW=240,LH=135,o=document.createElement('canvas');o.width=LW;o.height=LH;const oc=o.getContext('2d'),img=oc.createImageData(LW,LH),d=img.data;
    for(let j=0;j<LH;j++)for(let i=0;i<LW;i++){const n=fbm(nz,i/LW*9,j/LH*5,4),k=(j*LW+i)*4,f=perg?1+n*.06:1+n*.35;d[k]=roca[0]*f;d[k+1]=roca[1]*f;d[k+2]=roca[2]*f;d[k+3]=255}
    oc.putImageData(img,0,0);ctx.imageSmoothingEnabled=true;ctx.drawImage(o,0,0,CW,CH)}
  const piso=(x,y)=>en(x,y)&&G[id(x,y)]>0;
  // rayado de la roca junto a las paredes (como en los mapas de mazmorra clásicos)
  {ctx.strokeStyle=css(tinta,perg?.75:noche?.6:.45);ctx.lineWidth=Math.max(1,C*.045);ctx.lineCap='round';
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){if(piso(x,y))continue;let cerca=false;for(let dy=-1;dy<=1&&!cerca;dy++)for(let dx=-1;dx<=1;dx++)if(piso(x+dx,y+dy)){cerca=true;break}
      if(!cerca)continue;const a=rr()*Math.PI,n=3+Math.floor(rr()*2),px=X(x)+C/2,py=Y(y)+C/2,ca=Math.cos(a),sa=Math.sin(a);ctx.beginPath();
      for(let k=0;k<n;k++){const o=(k-(n-1)/2)*C*.2;ctx.moveTo(px-sa*o-ca*C*.32,py+ca*o-sa*C*.32);ctx.lineTo(px-sa*o+ca*C*.32,py+ca*o+sa*C*.32)}ctx.stroke()}}
  // suelo
  const mascara=document.createElement('canvas');mascara.width=CW;mascara.height=CH;const mk=mascara.getContext('2d');
  if(!w.rugosa){
    mk.fillStyle='#fff';for(let y=0;y<rows;y++)for(let x=0;x<cols;x++)if(G[id(x,y)])mk.fillRect(X(x)-1,Y(y)-1,C+2,C+2);
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){const t=G[id(x,y)];if(!t)continue;let c=suelo;
      if((v==='cripta'||v==='tumulo')&&t===1&&(x+y)%2)c=mix(suelo,[0,0,0],.07);ctx.fillStyle=css(c);ctx.fillRect(X(x),Y(y),C+.5,C+.5)}
    ctx.strokeStyle=css(linea,.55);ctx.lineWidth=1;
    for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){if(!G[id(x,y)])continue;const px=X(x),py=Y(y);
      if(v==='bunker'){if((x+y)%2===0){ctx.strokeRect(px+.5,py+.5,C-1,C-1);ctx.fillStyle=css(linea,.6);for(const [a,b] of[[.15,.15],[.85,.15],[.15,.85],[.85,.85]]){ctx.beginPath();ctx.arc(px+a*C,py+b*C,Math.max(1,C*.03),0,Math.PI*2);ctx.fill()}}}
      else{ctx.strokeRect(px+.5,py+.5,C-1,C-1);if(rr()<.35){ctx.beginPath();const h=rr()<.5;ctx.moveTo(px+(h?0:C*(.3+rr()*.4)),py+(h?C*(.3+rr()*.4):0));ctx.lineTo(px+(h?C:C*(.3+rr()*.4)),py+(h?C*(.3+rr()*.4):C));ctx.stroke()}}}
  }else{
    // suelo de roca natural: máscara suavizada con bordes irregulares
    const W2=cols*C,H2=rows*C,m=document.createElement('canvas');m.width=cols;m.height=rows;const mc=m.getContext('2d'),mi=mc.createImageData(cols,rows);
    for(let k=0;k<cols*rows;k++){mi.data[k*4]=G[k]>0?255:0;mi.data[k*4+1]=G[k]===3?255:0;mi.data[k*4+3]=255}mc.putImageData(mi,0,0);
    const u=document.createElement('canvas');u.width=W2;u.height=H2;const uc=u.getContext('2d');uc.imageSmoothingEnabled=true;uc.imageSmoothingQuality='high';uc.drawImage(m,0,0,W2,H2);
    const src=uc.getImageData(0,0,W2,H2).data,out=uc.createImageData(W2,H2),o=out.data,pc=pared,sc=suelo,ac=agua,ac2=mix(agua,[0,0,0],.25);
    for(let j=0;j<H2;j++)for(let i=0;i<W2;i++){const k=(j*W2+i)*4,f=src[k]/255,n=nz(i/C*.55+3,j/C*.55+7)*.16+nz(i/C*2.2,j/C*2.2)*.05,th=.5+n;
      if(f<th-.1)continue;let c;
      if(f<th)c=pc;else{const wa=src[k+1]/255;const g2=1+nz(i/C*1.7+11,j/C*1.7)*.1;c=wa>.5+n*.5?(wa<.62+n*.5?ac2:ac):[sc[0]*g2,sc[1]*g2,sc[2]*g2];if(f<th+.08&&wa<=.5)c=mix(c,[0,0,0],.22)}
      o[k]=c[0];o[k+1]=c[1];o[k+2]=c[2];o[k+3]=255}
    uc.putImageData(out,0,0);ctx.drawImage(u,ox,oy);mk.drawImage(u,ox,oy)}
  // paredes de las mazmorras de cuartos (y sombra hacia dentro)
  const paredes=[];if(!w.rugosa){for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){if(!piso(x,y))continue;
    if(!piso(x,y-1))paredes.push([X(x),Y(y),X(x+1),Y(y),0,1]);if(!piso(x,y+1))paredes.push([X(x),Y(y+1),X(x+1),Y(y+1),0,-1]);
    if(!piso(x-1,y))paredes.push([X(x),Y(y),X(x),Y(y+1),1,0]);if(!piso(x+1,y))paredes.push([X(x+1),Y(y),X(x+1),Y(y+1),-1,0])}}
  const secretas=w.puertas.filter(d=>d.tipo==='secreta');
  const huecoPuerta=d=>{const L=d.ancho;return d.lado==='n'?[X(d.x),Y(d.y+1),X(d.x+L),Y(d.y+1)]:d.lado==='s'?[X(d.x),Y(d.y),X(d.x+L),Y(d.y)]:d.lado==='o'?[X(d.x+1),Y(d.y),X(d.x+1),Y(d.y+L)]:[X(d.x),Y(d.y),X(d.x),Y(d.y+L)]};
  ctx.lineCap='square';ctx.strokeStyle='rgba(0,0,0,.22)';ctx.lineWidth=lw*1.6;
  ctx.beginPath();for(const [a,b,c,d,nx,ny] of paredes){ctx.moveTo(a+nx*lw*.9,b+ny*lw*.9);ctx.lineTo(c+nx*lw*.9,d+ny*lw*.9)}ctx.stroke();
  ctx.strokeStyle=css(pared);ctx.lineWidth=lw;ctx.beginPath();for(const [a,b,c,d] of paredes){ctx.moveTo(a,b);ctx.lineTo(c,d)}
  for(const d of secretas){const [a,b,c,e]=huecoPuerta(d);ctx.moveTo(a,b);ctx.lineTo(c,e)}ctx.stroke();ctx.lineCap='round';
  // vías de la mina
  if(v==='mina'&&w.vias.length){const P2=L=>L.map(q=>({x:X(q.x),y:Y(q.y)}));
    for(const L0 of w.vias){const L=P2(L0),N=normalesDe(L);ctx.strokeStyle=css(tone([104,74,48]));ctx.lineWidth=Math.max(2,C*.12);ctx.lineCap='butt';
      let pos=0;for(let i=1;i<L.length;i++){const a=L[i-1],b=L[i],d=Math.hypot(b.x-a.x,b.y-a.y);for(let s2=(C*.35-pos%(C*.35));s2<d;s2+=C*.35){const t=s2/d,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t,nx=-(b.y-a.y)/d,ny=(b.x-a.x)/d;ctx.beginPath();ctx.moveTo(x-nx*C*.32,y-ny*C*.32);ctx.lineTo(x+nx*C*.32,y+ny*C*.32);ctx.stroke()}pos+=d}
      for(const s0 of[-1,1]){const T2=offsetDe(L,N,s0*C*.2);ctx.strokeStyle=css(tone([90,92,98]));ctx.lineWidth=Math.max(1.5,C*.06);ctx.beginPath();T2.forEach((q,i)=>i?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.stroke()}ctx.lineCap='round'}}
  // puertas
  const madera=tone([128,88,52]),hierro=tone([70,72,78]);
  for(const d of w.puertas){if(d.tipo==='secreta')continue;const [a,b,c,e]=huecoPuerta(d),hz=b===e,L=hz?c-a:e-b,g2=Math.max(3,C*.2);
    ctx.save();ctx.translate(a,b);if(!hz)ctx.rotate(Math.PI/2);
    const marco=()=>{ctx.fillStyle=css(pared);ctx.fillRect(-lw*.5,-lw*.9,lw,lw*1.8);ctx.fillRect(L-lw*.5,-lw*.9,lw,lw*1.8)};
    if(d.tipo==='arco'){marco()}
    else if(d.tipo==='reja'){ctx.strokeStyle=css(hierro);ctx.lineWidth=Math.max(2,C*.06);ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(L,0);for(let x=C*.15;x<L;x+=C*.18){ctx.moveTo(x,-g2*.6);ctx.lineTo(x,g2*.6)}ctx.stroke();marco()}
    else if(d.tipo==='compuerta'){ctx.fillStyle=css(tone([120,124,130]));ctx.fillRect(0,-g2/2,L,g2);ctx.save();ctx.beginPath();ctx.rect(0,-g2/2,L,g2);ctx.clip();ctx.strokeStyle=css(tone([214,180,60]));ctx.lineWidth=g2*.35;for(let x=-L;x<L*2;x+=g2*1.2){ctx.beginPath();ctx.moveTo(x,g2);ctx.lineTo(x+g2*1.2,-g2);ctx.stroke()}ctx.restore();ctx.strokeStyle=css(pared);ctx.lineWidth=1.5;ctx.strokeRect(0,-g2/2,L,g2);marco()}
    else{ctx.fillStyle=css(madera);ctx.fillRect(lw*.3,-g2/2,L-lw*.6,g2);ctx.strokeStyle=css(pared);ctx.lineWidth=1.5;ctx.strokeRect(lw*.3,-g2/2,L-lw*.6,g2);
      ctx.strokeStyle=css(mix(madera,[0,0,0],.35));ctx.lineWidth=1;for(let x=lw*.3+C*.2;x<L-lw*.3;x+=C*.2){ctx.beginPath();ctx.moveTo(x,-g2/2);ctx.lineTo(x,g2/2);ctx.stroke()}
      if(d.tipo==='cerrada'){ctx.strokeStyle=css(hierro);ctx.lineWidth=Math.max(2,C*.07);for(const f of[.3,.7]){ctx.beginPath();ctx.moveTo(L*f,-g2/2);ctx.lineTo(L*f,g2/2);ctx.stroke()}ctx.beginPath();ctx.arc(L/2,0,Math.max(2,C*.07),0,Math.PI*2);ctx.fillStyle=css(tone([200,170,80]));ctx.fill()}
      marco()}
    ctx.restore()}
  // escaleras
  for(const e of w.escaleras){const px=X(e.x),py=Y(e.y),n=5;for(let k=0;k<n;k++){const t=k/n;ctx.fillStyle=css(mix(suelo,e.sube?[255,255,255]:[0,0,0],(e.sube?1-t:t)*.45));ctx.fillRect(px,py+t*C,C,C/n+.5)}
    ctx.strokeStyle=css(pared);ctx.lineWidth=1.2;for(let k=1;k<n;k++){ctx.beginPath();ctx.moveTo(px,py+k*C/n);ctx.lineTo(px+C,py+k*C/n);ctx.stroke()}ctx.lineWidth=2;ctx.strokeRect(px,py,C,C)}
  // muebles
  const P_=(it)=>({x:X(it.x),y:Y(it.y),w:it.w*C,h:it.h*C,cx:X(it.x)+it.w*C/2,cy:Y(it.y)+it.h*C/2});
  const rectM=(x,y,wd,ht,col,lwd=1.2)=>{ctx.fillStyle=css(tone(col));ctx.fillRect(x,y,wd,ht);ctx.strokeStyle=css(pared);ctx.lineWidth=lwd;ctx.strokeRect(x,y,wd,ht)};
  const circ=(x,y,R,col)=>{ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.fillStyle=css(tone(col));ctx.fill();ctx.strokeStyle=css(pared);ctx.lineWidth=1.2;ctx.stroke()};
  const luces=[];
  for(const it of w.muebles){const p=P_(it),k=it.k,m=C*.12;
    if(k==='mesa'){rectM(p.x+m,p.y+m*1.5,p.w-2*m,p.h-3*m,[132,92,56])}
    else if(k==='banco'){rectM(p.x+m,p.y+C*.32,p.w-2*m,C*.36,[150,110,70])}
    else if(k==='banqueta'){circ(p.cx,p.cy,C*.2,[150,110,70])}
    else if(k==='camastro'||k==='litera'||k==='camilla'){rectM(p.x+m,p.y+m,p.w-2*m,p.h-2*m,k==='litera'?[120,124,130]:k==='camilla'?[214,214,206]:[120,90,60]);ctx.fillStyle=css(tone(k==='camilla'?[160,200,214]:[150,60,50]));ctx.fillRect(p.x+m*2,p.y+p.h*.32,p.w-4*m,p.h*.6-m);ctx.fillStyle=css(tone([232,226,210]));ctx.fillRect(p.x+m*2,p.y+m*2,p.w-4*m,p.h*.18)}
    else if(k==='barril'||k==='caldera'){circ(p.cx,p.cy,C*.36,k==='caldera'?[110,112,118]:[128,88,52]);ctx.beginPath();ctx.arc(p.cx,p.cy,C*.22,0,Math.PI*2);ctx.strokeStyle=css(tone([60,50,40]));ctx.lineWidth=1;ctx.stroke()}
    else if(k==='caja'||k==='taquilla'||k==='vitrina'){rectM(p.x+m,p.y+m,p.w-2*m,p.h-2*m,k==='caja'?[160,120,74]:[120,126,132]);ctx.beginPath();ctx.moveTo(p.x+m,p.y+m);ctx.lineTo(p.x+p.w-m,p.y+p.h-m);ctx.moveTo(p.x+p.w-m,p.y+m);ctx.lineTo(p.x+m,p.y+p.h-m);ctx.strokeStyle=css(pared,.5);ctx.lineWidth=1;ctx.stroke()}
    else if(k==='cofre'||k==='cofre_pequeno'){const s=k==='cofre'?.62:.48;rectM(p.cx-C*s/2,p.cy-C*s*.35,C*s,C*s*.7,[150,96,44]);ctx.fillStyle=css(tone([214,176,70]));ctx.fillRect(p.cx-C*s/2,p.cy-C*.03,C*s,C*.06);ctx.fillRect(p.cx-C*.05,p.cy-C*s*.35,C*.1,C*s*.7)}
    else if(k==='monedas'){for(let q=0;q<6;q++){ctx.beginPath();ctx.arc(p.cx+(rr()-.5)*C*.6,p.cy+(rr()-.5)*C*.6,C*.06,0,Math.PI*2);ctx.fillStyle=css(tone([232,196,80]));ctx.fill()}}
    else if(k==='columna'){circ(p.cx,p.cy,C*.34,[170,166,158]);ctx.beginPath();ctx.arc(p.cx-C*.08,p.cy-C*.08,C*.16,0,Math.PI*2);ctx.fillStyle=css(tone([200,196,188]));ctx.fill()}
    else if(k==='trono'){rectM(p.x+C*.15,p.y+C*.08,C*.7,C*.8,[120,40,40]);rectM(p.x+C*.25,p.y+C*.25,C*.5,C*.5,[210,170,70])}
    else if(k==='alfombra'){ctx.fillStyle=css(tone([140,40,44]),.85);ctx.fillRect(p.x+C*.18,p.y,p.w-C*.36,p.h);ctx.strokeStyle=css(tone([214,176,70]),.8);ctx.lineWidth=1.5;ctx.strokeRect(p.x+C*.24,p.y+2,p.w-C*.48,p.h-4)}
    else if(k==='brasero'||k==='hogar'){circ(p.cx,p.cy,C*.3,[110,104,98]);const g=ctx.createRadialGradient(p.cx,p.cy,0,p.cx,p.cy,C*.24);g.addColorStop(0,'#ffd36b');g.addColorStop(1,'#d8541c');ctx.beginPath();ctx.arc(p.cx,p.cy,C*.2,0,Math.PI*2);ctx.fillStyle=g;ctx.fill();luces.push({x:p.cx,y:p.cy,R:C*3})}
    else if(k==='antorcha'){const lado=it.lado,dx=lado==='o'?-.42:lado==='e'?.42:0,dy=lado==='n'?-.42:lado==='s'?.42:0,x=p.cx+dx*C,y=p.cy+dy*C;circ(x,y,C*.1,[90,70,50]);ctx.beginPath();ctx.arc(x,y,C*.07,0,Math.PI*2);ctx.fillStyle='#ffb347';ctx.fill();luces.push({x,y,R:C*2.6})}
    else if(k==='farol_mina'){ctx.beginPath();ctx.arc(p.cx,p.cy,C*.1,0,Math.PI*2);ctx.fillStyle='#ffe6a8';ctx.fill();luces.push({x:p.cx,y:p.cy,R:C*2.4})}
    else if(k==='altar'){rectM(p.x+C*.08,p.y+C*.12,C*.84,C*.6,[214,206,190]);ctx.fillStyle=css(tone([150,40,40]));ctx.fillRect(p.cx-C*.1,p.y+C*.12,C*.2,C*.6)}
    else if(k==='estatua'||k==='maniqui'){circ(p.cx,p.cy,C*.3,[150,148,144]);circ(p.cx,p.cy-C*.05,C*.14,[190,188,184])}
    else if(k==='pozo'){circ(p.cx,p.cy,C*.42,[160,154,144]);ctx.beginPath();ctx.arc(p.cx,p.cy,C*.27,0,Math.PI*2);ctx.fillStyle='rgba(8,10,14,.95)';ctx.fill()}
    else if(k==='sarcofago'){const g2=it.grande?1.25:1;ctx.save();ctx.translate(p.cx,p.cy);ctx.scale(g2,g2);rectM(-p.w/2+m,-p.h/2+m,p.w-2*m,p.h-2*m,it.grande?[196,186,160]:[168,162,150]);ctx.strokeStyle=css(pared,.6);ctx.beginPath();ctx.moveTo(0,-p.h/2+m*2);ctx.lineTo(0,p.h/2-m*2);ctx.moveTo(-p.w*.2,-p.h*.18);ctx.lineTo(p.w*.2,-p.h*.18);ctx.stroke();ctx.restore()}
    else if(k==='estrado'){ctx.fillStyle=css(mix(suelo,[255,255,255],.12));ctx.fillRect(p.x,p.y,p.w,p.h);ctx.strokeStyle=css(pared,.6);ctx.lineWidth=1.5;ctx.strokeRect(p.x+2,p.y+2,p.w-4,p.h-4)}
    else if(k==='huesos'||k==='calavera'){for(let q=0;q<(k==='huesos'?4:1);q++){const x=p.cx+(rr()-.5)*C*.5,y=p.cy+(rr()-.5)*C*.5;if(k==='calavera'){circ(x,y,C*.12,[226,220,204])}else{ctx.save();ctx.translate(x,y);ctx.rotate(rr()*3);ctx.fillStyle=css(tone([226,220,204]));ctx.fillRect(-C*.18,-C*.03,C*.36,C*.06);ctx.restore()}}}
    else if(k==='nicho'){ctx.fillStyle=css(mix(suelo,[0,0,0],.35));ctx.fillRect(p.x+m,p.y+m,p.w-2*m,p.h-2*m);circ(p.cx,p.cy,C*.12,[170,140,100])}
    else if(k==='cuenco'){circ(p.cx,p.cy,C*.13,[176,150,110])}
    else if(k==='celda'){ctx.fillStyle=css(mix(suelo,[0,0,0],.12));ctx.fillRect(p.x,p.y,p.w,p.h);ctx.strokeStyle=css(pared);ctx.lineWidth=lw*.6;ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x,p.y+p.h);ctx.stroke()}
    else if(k==='rejas'){ctx.strokeStyle=css(hierro);ctx.lineWidth=Math.max(2,C*.06);ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(p.x+p.w,p.y);for(let x=p.x+C*.12;x<p.x+p.w;x+=C*.2){ctx.moveTo(x,p.y-C*.12);ctx.lineTo(x,p.y+C*.12)}ctx.stroke()}
    else if(k==='cadenas'){ctx.strokeStyle=css(hierro);ctx.lineWidth=1.5;for(let q=0;q<4;q++){ctx.beginPath();ctx.ellipse(p.x+C*(.2+q*.17),p.cy,C*.08,C*.05,0,0,Math.PI*2);ctx.stroke()}}
    else if(k==='estante'||k==='estanteria'||k==='armero'||k==='consola'||k==='banco_trabajo'||k==='nicho'){const lado=it.lado||'n',hz=lado==='n'||lado==='s',th=C*.3,x=hz?p.x+m:lado==='o'?p.x+m:p.x+p.w-m-th,y=hz?(lado==='n'?p.y+m:p.y+p.h-m-th):p.y+m;
      const col=k==='estanteria'?[110,74,44]:k==='consola'?[80,90,100]:k==='banco_trabajo'?[140,104,66]:[120,104,90];rectM(x,y,hz?p.w-2*m:th,hz?th:p.h-2*m,col);
      if(k==='estanteria'){for(let q=0;q<5;q++){ctx.fillStyle=css(tone(pick([[150,40,40],[40,70,130],[60,110,60],[170,140,60]],rr)));ctx.fillRect(hz?x+C*.1+q*C*.15:x+C*.05,hz?y+C*.05:y+C*.1+q*C*.15,hz?C*.1:th-C*.1,hz?th-C*.1:C*.1)}}
      if(k==='consola'){ctx.fillStyle=noche?'#7fffd4':'rgba(120,220,200,.9)';ctx.fillRect(x+th*.2,y+th*.2,Math.max(3,(hz?p.w-2*m:th)*.4),th*.3);if(noche)luces.push({x:p.cx,y:p.cy,R:C*1.5,col:'120,255,220'})}}
    else if(k==='atril'||k==='silla'){rectM(p.cx-C*.2,p.cy-C*.15,C*.4,C*.3,k==='silla'?[60,60,66]:[120,84,50])}
    else if(k==='maquina'){rectM(p.x+m,p.y+m,p.w-2*m,p.h-2*m,[96,100,108]);for(let q=0;q<Math.max(1,it.w-1);q++)circ(p.x+C*(.6+q),p.cy,C*.25,[150,110,60]);ctx.strokeStyle=css(tone([170,120,70]));ctx.lineWidth=Math.max(2,C*.08);ctx.beginPath();ctx.moveTo(p.x+m,p.y+C*.3);ctx.lineTo(p.x+p.w-m,p.y+C*.3);ctx.stroke()}
    else if(k==='cristal'){ctx.fillStyle=css(tone([140,200,230]),.9);ctx.strokeStyle=css(pared);ctx.lineWidth=1;for(let q=0;q<3;q++){const x=p.cx+(q-1)*C*.22,y=p.cy;ctx.beginPath();ctx.moveTo(x,y-C*.3);ctx.lineTo(x+C*.1,y);ctx.lineTo(x,y+C*.12);ctx.lineTo(x-C*.1,y);ctx.closePath();ctx.fill();ctx.stroke()}luces.push({x:p.cx,y:p.cy,R:C*1.4,col:'140,210,255'})}
    else if(k==='carbon'){for(let q=0;q<5;q++)circ(p.cx+(rr()-.5)*C*.5,p.cy+(rr()-.5)*C*.5,C*.14,[40,38,38])}
    else if(k==='vagoneta'){rectM(p.x+C*.12,p.y+C*.2,C*.76,C*.6,[110,90,70]);ctx.fillStyle=css(tone([60,58,56]));ctx.fillRect(p.x+C*.2,p.y+C*.28,C*.6,C*.44)}
    else if(k==='estalagmita'){circ(p.cx+(rr()-.5)*C*.3,p.cy+(rr()-.5)*C*.3,C*(.16+rr()*.14),[150,140,124])}
    else if(k==='hongo'){const x=p.cx+(rr()-.5)*C*.4,y=p.cy+(rr()-.5)*C*.4;ctx.beginPath();ctx.arc(x,y,C*.13,0,Math.PI*2);ctx.fillStyle=noche?'#8affc8':css(tone([150,210,170]));ctx.fill();luces.push({x,y,R:C*1.1,col:'120,255,190'})}
    else if(k==='lecho'||k==='nido'){ctx.beginPath();ctx.ellipse(p.cx,p.cy,p.w*.45,p.h*.4,0,0,Math.PI*2);ctx.fillStyle=css(tone(k==='nido'?[120,96,64]:[130,108,80]));ctx.fill();ctx.strokeStyle=css(tone([80,62,40]));ctx.lineWidth=1.5;for(let q=0;q<10;q++){const a=rr()*6.28,b=a+(rr()-.5)*1.5;ctx.beginPath();ctx.moveTo(p.cx+Math.cos(a)*p.w*.35,p.cy+Math.sin(a)*p.h*.3);ctx.lineTo(p.cx+Math.cos(b)*p.w*.4,p.cy+Math.sin(b)*p.h*.35);ctx.stroke()}}
    else if(k==='grieta'){ctx.strokeStyle='rgba(10,8,6,.9)';ctx.lineWidth=Math.max(2,C*.12);ctx.beginPath();for(let q=0;q<=8;q++){const x=p.x+p.w*q/8,y=p.y+(rr()-.5)*C*.5;q?ctx.lineTo(x,y):ctx.moveTo(x,y)}ctx.stroke();luces.push({x:p.cx,y:p.cy,R:C*2,col:'255,120,60'})}
    else if(k==='piedra_runa'){rectM(p.cx-C*.18,p.cy-C*.3,C*.36,C*.6,[150,150,146]);ctx.strokeStyle=css(tone([210,180,110]));ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(p.cx,p.cy-C*.2);ctx.lineTo(p.cx,p.cy+C*.18);ctx.moveTo(p.cx,p.cy-C*.1);ctx.lineTo(p.cx+C*.1,p.cy-C*.18);ctx.stroke()}
    else if(k==='drakkar'){ctx.save();if(it.vert){ctx.translate(p.cx,p.cy);ctx.rotate(Math.PI/2);ctx.translate(-p.cx,-p.cy)}const L=it.vert?p.h:p.w,H=(it.vert?p.w:p.h)*.7,x0=p.cx-L/2,y0=p.cy;ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo(x0+L*.15,y0-H/2,x0+L*.5,y0-H/2);ctx.quadraticCurveTo(x0+L*.85,y0-H/2,x0+L,y0);ctx.quadraticCurveTo(x0+L*.85,y0+H/2,x0+L*.5,y0+H/2);ctx.quadraticCurveTo(x0+L*.15,y0+H/2,x0,y0);ctx.closePath();ctx.fillStyle=css(tone([120,84,50]));ctx.fill();ctx.strokeStyle=css(pared);ctx.lineWidth=2;ctx.stroke();
      for(let q=1;q<6;q++){for(const s0 of[-1,1])circ(x0+L*q/6,y0+s0*H*.42,C*.18,q%2?[170,50,40]:[220,190,90])}rectM(x0+L*.42,y0-C*.3,L*.16,C*.6,[200,190,170]);ctx.restore()}
  }
  // luces
  // luces (solo sobre el suelo: no se escapan por la roca)
  if(luces.length&&!perg){const lz=document.createElement('canvas');lz.width=CW;lz.height=CH;const lc=lz.getContext('2d');
    for(const l of luces){const g=lc.createRadialGradient(l.x,l.y,0,l.x,l.y,l.R),c=l.col||'255,186,110',a=noche?.6:.2;g.addColorStop(0,`rgba(${c},${a})`);g.addColorStop(1,`rgba(${c},0)`);lc.fillStyle=g;lc.beginPath();lc.arc(l.x,l.y,l.R,0,Math.PI*2);lc.fill()}
    lc.globalCompositeOperation='destination-in';lc.drawImage(mascara,0,0);ctx.save();ctx.globalCompositeOperation='screen';ctx.drawImage(lz,0,0);ctx.restore()}
  // cuadrícula de vista previa
  if(capas.grid){ctx.strokeStyle=noche?'rgba(220,235,255,.12)':perg?'rgba(58,40,23,.16)':'rgba(255,255,255,.1)';ctx.lineWidth=1;ctx.beginPath();for(let x=0;x<=CW;x+=C){ctx.moveTo(Math.round(x)+.5,0);ctx.lineTo(Math.round(x)+.5,CH)}for(let y=0;y<=CH;y+=C){ctx.moveTo(0,Math.round(y)+.5);ctx.lineTo(CW,Math.round(y)+.5)}ctx.stroke();w.cuad='1,5 m'}else w.cuad=null;
  // marco y marcas del DM (números de cuarto, trampas y puertas secretas)
  const et=etiquetador();marcoYCartela(w,S,estilo,et,capas);
  if(capas.nombres){const fN=Math.round(clamp(C*.55,15,28)),fM=Math.round(clamp(C*.5,13,24));
    for(const q of w.rooms){const c=q.cx!=null?{x:ox+q.cx*C,y:oy+q.cy*C}:{x:X(q.x+q.w/2),y:Y(q.y+q.h/2)};textoDM(String(q.num),c.x,c.y,`700 ${fN}px Alegreya,Georgia,serif`,'#7a1d14','rgba(255,250,235,.92)',Math.max(5,fN*.4))}
    for(const t of w.trampas)textoDM('T',X(t.x)+C/2,Y(t.y)+C/2,`700 ${fM}px "Alegreya Sans",sans-serif`,'#c0392b','rgba(255,240,200,.9)',4);
    for(const d of secretas){const [a,b,c,e]=huecoPuerta(d);textoDM('S',(a+c)/2,(b+e)/2,`700 ${fM}px "Alegreya Sans",sans-serif`,'#1f5fa8','rgba(255,250,235,.92)',4)}}
  try{ctx.letterSpacing='0px'}catch(e){}ctx.textBaseline='alphabetic';
  return Math.round(performance.now()-t0);
}

/* ---------- estilos ---------- */
const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const rgb=c=>`rgb(${c[0]|0},${c[1]|0},${c[2]|0})`;
const ESTILOS={
  atlas:{id:'atlas',deep:[44,82,148],shallow:[112,164,214],lake:[92,150,208],coast:[34,44,60],coastA:.8,rip:[235,244,255],ripA:[.22,.11,.05],ripSp:2.3,shade:.6,grain:4,vig:.12,
    bio:BIO_ATLAS,rock:[156,144,128],cont:[90,70,40],contA:.22,
    estPal:[[214,80,80],[70,110,214],[226,170,50],[110,180,80],[170,90,200],[50,170,170]],estA:.16,front:[110,30,90],frontA:.8,labEst:'rgba(92,30,72,.78)',
    rio:'#3b78c4',orilla:'rgba(30,50,80,.55)',camino:'#8a5530',caminoDash:[9,6],caminoW:2.2,caminoFill:'#e0cb9c',caminoBorde:'#8a6a44',ruta:'rgba(240,248,255,.75)',
    puente:'#d8cdb8',casa:'#b4553a',casaTecho:'#7a3424',campos:['#d9c77a','#b9cf7a','#c9a66a','#a5c27f'],campoBorde:'rgba(90,70,40,.55)',roca:'#a49b8e',
    mLight:'#d4c3a1',mDark:'#9a8463',mLine:'#5c4732',snow:'#fbfdff',hill:'#cbbd96',
    arbol:'#2f7d3c',arbolLuz:'#53a65a',pino:'#2b5c34',selva:'#2c7628',selvaLuz:'#5aab3a',tronco:'#5a4632',pantano:'#2f6b52',duna:'#c9a95f',
    pueblo:'atlas',tinta:'#241d18',
    lab:'#201a16',halo:'rgba(255,255,255,.82)',labF:'#3e3226',labMar:'#e6f0fb',haloMar:'rgba(22,52,100,.55)',labRio:'#1f4f8c',
    cartF:'rgba(255,255,255,.88)',cartL:'#2b2b2b',marco:'#1c2532',rosa:['#1c2532','#c8493a','#ffffff']},
  pergamino:{id:'pergamino',deep:[188,194,186],shallow:[206,208,192],lake:[198,204,192],coast:[66,46,28],coastA:.95,rip:[92,70,44],ripA:[.5,.3,.16],ripSp:2.1,shade:.4,grain:10,vig:.38,
    bio:BIO_ATLAS.map(c=>mix([232,216,178],c,.2)),rock:[206,190,158],cont:[110,80,50],contA:.3,
    estPal:[[180,90,60],[90,110,150],[170,140,70],[110,140,90],[140,90,130],[90,140,140]],estA:.07,front:[120,40,20],frontA:.75,labEst:'rgba(110,40,20,.7)',
    rio:'#3e5875',orilla:'rgba(58,40,23,.7)',camino:'#5b3f24',caminoDash:[1,6],caminoW:2.6,caminoFill:'#ead9b2',caminoBorde:'#5b3f24',ruta:'rgba(70,50,30,.55)',
    puente:'#efe3c3',casa:'#8a6a48',casaTecho:'#3a2817',campos:['#e3d3a2','#d7d4a6','#dcc596','#cfd0a0'],campoBorde:'rgba(58,40,23,.6)',roca:'#d6c8a6',
    mLight:'#eddfbd',mDark:'#eddfbd',mLine:'#4a3623',snow:'#f4ead2',hill:'#e8dab6',
    arbol:'#e5d7ae',arbolLuz:'#e5d7ae',pino:'#e5d7ae',selva:'#e5d7ae',selvaLuz:'#e5d7ae',tronco:'#4a3623',pantano:'#4a3623',duna:'#7a5a36',
    pueblo:'tinta',tinta:'#3a2817',
    lab:'#33231a',halo:'rgba(236,224,192,.88)',labF:'#4a3623',labMar:'#3d4e63',haloMar:'rgba(222,216,190,.85)',labRio:'#3e5875',
    cartF:'#efe3c3',cartL:'#3a2817',marco:'#3a2817',rosa:['#3a2817','#8c2f1c','#efe3c3']},
  noche:{id:'noche',deep:[9,16,31],shallow:[22,42,70],lake:[24,48,78],coast:[160,196,230],coastA:.85,rip:[130,170,215],ripA:[.32,.17,.08],ripSp:2.3,shade:.7,grain:4,vig:.3,
    bio:BIO_ATLAS.map(c=>mix([40,52,56],c,.3)),rock:[78,84,90],cont:[150,180,200],contA:.2,
    estPal:[[200,90,110],[90,130,220],[220,180,90],[110,190,140],[180,120,220],[90,190,200]],estA:.1,front:[230,180,210],frontA:.6,labEst:'rgba(235,200,225,.7)',
    rio:'#6b9ad6',orilla:'rgba(160,196,230,.55)',camino:'#cdb07c',caminoDash:[6,6],caminoW:1.8,caminoFill:'#5f5a50',caminoBorde:'#cdb07c',ruta:'rgba(160,200,240,.45)',
    puente:'#8d8a84',casa:'#3a3f46',casaTecho:'#ffd98f',campos:['#3c4a3c','#4a4a36','#36463e','#444a3a'],campoBorde:'rgba(160,190,200,.35)',roca:'#5a6470',
    mLight:'#4a5864',mDark:'#28323c',mLine:'#b6c6d6',snow:'#e6eef7',hill:'#38454e',
    arbol:'#34504a',arbolLuz:'#4f7068',pino:'#2e4a44',selva:'#2f5040',selvaLuz:'#4c7258',tronco:'#9ab0b0',pantano:'#7fa3a0',duna:'#8a8068',
    pueblo:'luz',tinta:'#e9dfc6',
    lab:'#f1e9d6',halo:'rgba(6,12,24,.85)',labF:'#b4c6d4',labMar:'#8eb0d8',haloMar:'rgba(6,12,24,.7)',labRio:'#8db6e6',
    cartF:'rgba(8,15,28,.86)',cartL:'#9fb4c8',marco:'#9fb4c8',rosa:['#9fb4c8','#e0b766','#0b1424']}
};

// El estilo (cómo se pinta) se ajusta a la ambientación (qué hay): el apocalipsis apaga los colores, el norte los enfría
const lum=c=>c[0]*.3+c[1]*.59+c[2]*.11;
const ceniza=(c,t)=>{const l=lum(c);return mix(c,[l*1.04+10,l*.98+5,l*.88],t)};
const hexA=(h)=>{const n=parseInt(h.slice(1),16);return[(n>>16)&255,(n>>8)&255,n&255]};
const aHex=c=>'#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');
function estiloAmb(S,amb){
  if(amb==='apocaliptico'){const t=S.id==='atlas'?.62:.4,col=(h,k=t)=>aHex(ceniza(hexA(h),k));
    return{...S,bio:S.bio.map(c=>mix(ceniza(c,t),[150,132,104],S.id==='atlas'?.18:.06)),deep:mix(S.deep,[52,62,52],t*.7),shallow:mix(S.shallow,[96,104,84],t*.7),lake:mix(S.lake,[84,96,70],t*.8),rock:ceniza(S.rock,t),
      arbol:col(S.arbol,.8),arbolLuz:col(S.arbolLuz,.8),pino:col(S.pino,.8),selva:col(S.selva,.8),selvaLuz:col(S.selvaLuz,.8),rio:col(S.rio,.55),campos:S.campos.map(h=>col(h,.7)),casa:col(S.casa,.75),casaTecho:col(S.casaTecho,.6),caminoDash:[4,10]}}
  if(amb==='steampunk'){const at=S.id==='atlas';return{...S,bio:S.bio.map(c=>mix(c,[156,142,116],at?.16:.05)),deep:mix(S.deep,[58,68,72],at?.28:.1),shallow:mix(S.shallow,[122,130,124],at?.28:.1),lake:mix(S.lake,[100,114,114],at?.3:.1),
    rio:at?'#4c6f8c':S.rio,casa:at?'#8e3f2c':S.casa,casaTecho:at?'#43464e':S.casaTecho,puente:at?'#8d9098':S.puente}}
  // volcánico: la lava ocupa el lugar del agua (brilla también de noche) y el suelo es ceniza, basalto y obsidiana
  if(amb==='volcanico'){const pg=S.id==='pergamino',nc=S.id==='noche',tn=c=>pg?mix([232,216,178],c,.42):nc?mix([30,30,36],c,.6):c;
    const ash=[[96,92,92],[112,104,98],[82,78,78],[128,116,104],[104,98,92],[76,72,72],[70,66,68],[110,102,74],[136,122,104],[118,106,92],[86,80,76],[78,72,72],[62,58,60]];
    return{...S,lava:true,bio:ash.map(tn),rock:tn([66,62,62]),cont:pg?[110,70,40]:[30,20,18],contA:.18,
      deep:pg?[176,72,40]:[150,28,10],lake:pg?[214,104,52]:[236,96,18],shallow:pg?[236,160,86]:[255,196,64],coast:pg?[90,40,20]:[34,12,8],coastA:.9,rip:[255,226,140],ripA:[0,0,0],
      rio:pg?'#d0682e':'#ff7a1a',orilla:pg?'rgba(90,40,20,.7)':'rgba(56,14,6,.85)',labRio:pg?'#8a3a1a':nc?'#ffb070':'#8a2a0e',labMar:nc?'#ffd29a':'#fff1d6',haloMar:'rgba(90,20,6,.7)',
      arbol:pg?S.arbol:'#3c3634',arbolLuz:pg?S.arbolLuz:'#524a46',pino:pg?S.pino:'#36302e',selva:pg?S.selva:'#3c3634',selvaLuz:pg?S.selvaLuz:'#524a46',tronco:pg?S.tronco:'#2a2422',pantano:'#8e7e3a',duna:pg?S.duna:'#7a7068',
      mLight:pg?S.mLight:nc?'#4c4648':'#7a726e',mDark:pg?S.mDark:nc?'#2a2628':'#4a4442',hill:pg?S.hill:nc?'#3c3638':'#6a625e',
      casa:pg?S.casa:'#4a2e2a',casaTecho:pg?S.casaTecho:nc?'#ff9a4a':'#a2321e',campos:['#5e4e3e','#6c5c44','#544638','#625444'],caminoFill:pg?S.caminoFill:'#8a7a6a',puente:pg?S.puente:'#6a625c',camino:pg?S.camino:nc?'#e0a070':'#5a3a2a'}}
  if(amb==='nordico')return{...S,bio:S.bio.map(c=>mix(c,[214,224,232],S.id==='atlas'?.08:.03)),casa:S.id==='atlas'?'#6e5a3e':S.casa,casaTecho:S.id==='atlas'?'#5d6b3c':S.casaTecho};
  return S;
}

/* ---------- dibujo ---------- */
let cv=null, ctx=null;
// Icono de un lugar puesto a mano, dibujado con la tinta del estilo (s ≈ medio ancho en px)
function iconoMano(k,x,y,s,S){
  const ink=S.id==='noche'?'#e9dfc6':S.tinta||'#241d18',fill=S.id==='noche'?'#3c3a38':S.id==='pergamino'?'#efe3c3':'#f3e9d2',osc=S.id==='noche'?'#0c1018':'#2a2420';
  ctx.save();ctx.translate(x,y);ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash([]);ctx.strokeStyle=ink;ctx.fillStyle=fill;ctx.lineWidth=Math.max(1.6,s/7);const u=s/12;
  const P=(pts,cerrar=true)=>{ctx.beginPath();pts.forEach(([a,b],i)=>i?ctx.lineTo(a*u,b*u):ctx.moveTo(a*u,b*u));if(cerrar)ctx.closePath()};
  const sombra=()=>{ctx.save();ctx.globalAlpha=.25;ctx.fillStyle='#000';ctx.beginPath();ctx.ellipse(1.5*u,9*u,13*u,3.2*u,0,0,Math.PI*2);ctx.fill();ctx.restore()};
  sombra();
  if(k==='castillo'){P([[-13,9],[-13,-9],[-10,-9],[-10,-6],[-7,-6],[-7,-9],[-4,-9],[-4,-3],[4,-3],[4,-9],[7,-9],[7,-6],[10,-6],[10,-9],[13,-9],[13,9]]);ctx.fill();ctx.stroke();
    P([[-2.6,9],[-2.6,3],[0,.6],[2.6,3],[2.6,9]]);ctx.fillStyle=osc;ctx.fill();ctx.beginPath();ctx.moveTo(0,-3*u);ctx.lineTo(0,-15*u);ctx.stroke();P([[0,-15],[7,-13],[0,-11]]);ctx.fillStyle='#b3302c';ctx.fill()}
  else if(k==='torre'){P([[-6,9],[-6,-12],[-3.5,-12],[-3.5,-9.5],[-1,-9.5],[-1,-12],[1,-12],[1,-9.5],[3.5,-9.5],[3.5,-12],[6,-12],[6,9]]);ctx.fill();ctx.stroke();ctx.fillStyle=osc;ctx.fillRect(-1.4*u,-5*u,2.8*u,4*u);P([[-2,9],[-2,4],[0,2.5],[2,4],[2,9]]);ctx.fill()}
  else if(k==='mago'){P([[-5,9],[-5,-4],[5,-4],[5,9]]);ctx.fill();ctx.stroke();P([[-7,-4],[0,-17],[7,-4]]);ctx.fillStyle=S.id==='noche'?'#6a5aa0':'#5b4a8f';ctx.fill();ctx.stroke();
    ctx.fillStyle='#ffd76a';ctx.beginPath();for(let q=0;q<10;q++){const a=q*Math.PI/5-Math.PI/2,rr=(q%2?1.1:2.6)*u;ctx.lineTo(rr*Math.cos(a),-10*u+rr*Math.sin(a))}ctx.closePath();ctx.fill();ctx.fillStyle=osc;ctx.fillRect(-1.2*u,0,2.4*u,3.5*u)}
  else if(k==='templo'){P([[-12,-3],[0,-11],[12,-3]]);ctx.fill();ctx.stroke();P([[-12,9],[12,9],[12,6.5],[-12,6.5]]);ctx.fill();ctx.stroke();for(const cx of[-8,-2.7,2.7,8]){ctx.beginPath();ctx.moveTo(cx*u,-3*u);ctx.lineTo(cx*u,6.5*u);ctx.lineWidth=Math.max(2,s/5);ctx.stroke()}}
  else if(k==='santuario'){for(let q=0;q<7;q++){const a=q/7*Math.PI*2;ctx.beginPath();ctx.ellipse(Math.cos(a)*9*u,Math.sin(a)*6*u,1.9*u,3*u,0,0,Math.PI*2);ctx.fill();ctx.stroke()}ctx.beginPath();ctx.arc(0,0,2.4*u,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill()}
  else if(k==='cueva'||k==='mina'){ctx.beginPath();ctx.moveTo(-14*u,9*u);ctx.quadraticCurveTo(-8*u,-12*u,0,-11*u);ctx.quadraticCurveTo(9*u,-11*u,14*u,9*u);ctx.closePath();ctx.fillStyle=S.id==='noche'?'#4a5864':S.mLight||'#d4c3a1';ctx.fill();ctx.stroke();
    P([[-5,9],[-5,2],[0,-3],[5,2],[5,9]]);ctx.fillStyle=osc;ctx.fill();if(k==='mina'){ctx.beginPath();ctx.moveTo(-9*u,-1*u);ctx.lineTo(9*u,-12*u);ctx.moveTo(9*u,-1*u);ctx.lineTo(-9*u,-12*u);ctx.lineWidth=Math.max(2,s/6);ctx.stroke()}}
  else if(k==='campamento'){P([[-12,9],[-3,-9],[6,9]]);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(-3*u,-9*u);ctx.lineTo(-3*u,9*u);ctx.stroke();ctx.beginPath();ctx.arc(10*u,6*u,3*u,0,Math.PI*2);ctx.fillStyle='#e8742a';ctx.fill();ctx.beginPath();ctx.arc(10*u,6*u,1.4*u,0,Math.PI*2);ctx.fillStyle='#ffd36b';ctx.fill()}
  else if(k==='aldea'){for(const [dx,dy,k2] of[[-7,2,.85],[5,4,.8],[-1,-5,1]]){ctx.save();ctx.translate(dx*u,dy*u);ctx.scale(k2,k2);P([[-5,6],[-5,-1],[0,-6],[5,-1],[5,6]]);ctx.fillStyle=fill;ctx.fill();ctx.stroke();ctx.restore()}}
  else if(k==='posada'){P([[-9,9],[-9,-2],[0,-10],[9,-2],[9,9]]);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(9*u,0);ctx.lineTo(15*u,0);ctx.stroke();ctx.fillStyle='#b98a3a';ctx.fillRect(11*u,1*u,4*u,4.5*u);ctx.strokeRect(11*u,1*u,4*u,4.5*u);ctx.fillStyle=osc;ctx.fillRect(-2*u,3*u,4*u,6*u)}
  else if(k==='volcan'){P([[-14,9],[-4,-9],[4,-9],[14,9]]);ctx.fillStyle=S.id==='noche'?'#3c3638':'#6e6662';ctx.fill();ctx.stroke();ctx.beginPath();ctx.ellipse(0,-9*u,4.2*u,1.8*u,0,0,Math.PI*2);ctx.fillStyle='#ff8a24';ctx.fill();ctx.stroke();
    ctx.strokeStyle='#ff7a1a';ctx.lineWidth=Math.max(2,s/6);ctx.beginPath();ctx.moveTo(1.5*u,-8*u);ctx.quadraticCurveTo(5*u,-1*u,3.5*u,7*u);ctx.stroke();for(let q=0;q<3;q++){ctx.beginPath();ctx.arc((q*2.5)*u,(-13-q*3.4)*u,(1.8+q*.9)*u,0,Math.PI*2);ctx.fillStyle='rgba(90,86,86,.55)';ctx.fill()}}
  else if(k==='fisura'){const g=ctx.createRadialGradient(0,0,0,0,0,14*u);g.addColorStop(0,'rgba(255,140,40,.6)');g.addColorStop(1,'rgba(120,30,10,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,14*u,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#ffb23a';ctx.lineWidth=Math.max(2,s/5);ctx.beginPath();ctx.moveTo(-12*u,-4*u);ctx.lineTo(-5*u,0);ctx.lineTo(-1*u,-3*u);ctx.lineTo(4*u,2*u);ctx.lineTo(12*u,0);ctx.moveTo(-1*u,-3*u);ctx.lineTo(1*u,-10*u);ctx.moveTo(4*u,2*u);ctx.lineTo(3*u,9*u);ctx.stroke()}
  else if(k==='portal'){ctx.beginPath();ctx.arc(0,0,11*u,0,Math.PI*2);ctx.lineWidth=Math.max(2.5,s/4);ctx.stroke();const g=ctx.createRadialGradient(0,0,0,0,0,9*u);g.addColorStop(0,'#ffe08a');g.addColorStop(.6,'#ff8a24');g.addColorStop(1,'rgba(200,60,20,.2)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,8.5*u,0,Math.PI*2);ctx.fill()}
  else if(k==='forja'){for(const [dx,dy,k2] of[[-7,3,.85],[6,4,.8],[0,-4,1]]){ctx.save();ctx.translate(dx*u,dy*u);ctx.scale(k2,k2);ctx.beginPath();ctx.arc(0,3*u,6*u,Math.PI,0);ctx.closePath();ctx.fillStyle=fill;ctx.fill();ctx.stroke();ctx.restore()}
    ctx.fillStyle=osc;ctx.fillRect(6*u,-12*u,2.6*u,8*u);ctx.strokeRect(6*u,-12*u,2.6*u,8*u);ctx.beginPath();ctx.arc(8*u,-14*u,2*u,0,Math.PI*2);ctx.fillStyle='rgba(255,120,40,.8)';ctx.fill()}
  else if(k==='ruinas'){ctx.lineWidth=Math.max(2,s/5);ctx.beginPath();ctx.moveTo(-9*u,9*u);ctx.lineTo(-9*u,-7*u);ctx.moveTo(9*u,9*u);ctx.lineTo(9*u,-2*u);ctx.moveTo(-12*u,-8*u);ctx.lineTo(2*u,-10*u);ctx.moveTo(-13*u,9*u);ctx.lineTo(13*u,9*u);ctx.moveTo(-2*u,9*u);ctx.lineTo(-2*u,2*u);ctx.stroke()}
  else{ctx.lineWidth=Math.max(2,s/6);ctx.beginPath();ctx.moveTo(-4*u,9*u);ctx.lineTo(-4*u,-13*u);ctx.stroke();P([[-4,-13],[10,-9],[-4,-5]]);ctx.fillStyle='#b3302c';ctx.fill();ctx.stroke()}
  ctx.restore()}
// Lugares a mano: icono en el mapa y nombre (siempre visible). Los secretos van solo en la capa del DM (nunca en la imagen).
function dibujarManos(w,S,et,F,conNombres){
  if(!w.manos||!w.manos.length)return;const AL='px Alegreya,Georgia,serif',s=w.escena||w.mazmorra?F(16):F(13);
  for(const m of w.manos){const k=TIPOS_MANO[m.tipo]?m.tipo:'marca',sec=!!m.secreto;
    if(sec&&registro){if(conNombres){soloDM=true;ctx.font=`italic 700 ${F(19)}${AL}`;try{ctx.letterSpacing='.5px'}catch(e){}texto('✦ '+m.nombre,{x:m.x-F(8),y:m.y+F(6)},'#7a1d14','rgba(255,250,235,.92)',F(5));soloDM=false}continue}
    if(sec){ctx.save();ctx.setLineDash([6,5]);ctx.strokeStyle='#c0392b';ctx.lineWidth=2.4;ctx.beginPath();ctx.arc(m.x,m.y-s*.1,s*1.55,0,Math.PI*2);ctx.stroke();ctx.restore()}
    iconoMano(k,m.x,m.y,s,S);et.reservar(m.x-s*1.25,m.y-s*1.5,m.x+s*1.25,m.y+s*1)}
  if(!conNombres)return;
  for(const m of w.manos){if(m.secreto&&registro)continue;const g=s*1.3,font=`italic 700 ${F(19)}${AL}`;
    const p=et.poner(m.nombre,m.x,m.y,font,.5,[[g,F(6),'left'],[-g,F(6),'right'],[0,-g-F(6),'center'],[0,g+F(16),'center'],[g,-g,'left'],[-g,-g,'right']],true);if(p)texto(m.nombre,p,S.lab||'#201a16',S.halo||'rgba(255,255,255,.82)',F(4.5))}}

// El relieve pintado (lo más lento) se guarda por estilo: cambiar una capa o los nombres no lo vuelve a calcular
function raster(w,S){
  const clave=S.id+'|'+w.amb;
  if(w._ras&&w._ras.clave===clave){ctx.putImageData(w._ras.img,0,0);return}
  const {B,lake,dist,rf,GM,local,estados}=w;
  // altura suavizada (3×3) para dibujar: orillas y lindes sin escalones al ampliar en la TV
  const E=new Float32Array(N);{const E0=w.E;for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,c=0;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){const X=x+k,Y=y+j;if(X<0||Y<0||X>=W||Y>=H)continue;const f=(j?1:2)*(k?1:2);s+=E0[Y*W+X]*f;c+=f}E[y*W+x]=s/c}}
  const LR=new Float32Array(N),LG=new Float32Array(N),LB=new Float32Array(N),SH=new Float32Array(N),LK=new Float32Array(N),has=new Uint8Array(N);
  for(let i=0;i<N;i++){LK[i]=lake[i];if(w.E[i]<0)continue;
    let c=S.bio[B[i]];const ea=w.E[i]*rf;if(B[i]!==0&&ea>.38)c=mix(c,S.rock,Math.min(1,(ea-.38)/.42)*.7);
    LR[i]=c[0];LG[i]=c[1];LB[i]=c[2];has[i]=1}
  for(let p=0;p<3;p++){const nh=has.slice();for(let i=0;i<N;i++){if(has[i])continue;const x=i%W,y=(i/W)|0;let r=0,g=0,b=0,c=0;
    for(let k=0;k<8;k++){const X=x+DX[k],Y=y+DY[k];if(X<0||Y<0||X>=W||Y>=H)continue;const n=Y*W+X;if(has[n]){r+=LR[n];g+=LG[n];b+=LB[n];c++}}
    if(c){LR[i]=r/c;LG[i]=g/c;LB[i]=b/c;nh[i]=1}}has.set(nh)}
  const lx=-.62,ly=-.62,lz=.48;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;
    const e=k=>Math.max(0,E[k]);
    const dx=(e(y*W+Math.min(W-1,x+1))-e(y*W+Math.max(0,x-1)))*9,dy=(e(Math.min(H-1,y+1)*W+x)-e(Math.max(0,y-1)*W+x))*9;
    const l=Math.hypot(dx,dy,1);SH[i]=((-dx*lx-dy*ly+lz)/l-lz)}
  {const b=new Float32Array(N);for(let y=0;y<H;y++)for(let x=0;x<W;x++){let s=0,c=0;for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++){const X=x+k,Y=y+j;if(X<0||Y<0||X>=W||Y>=H)continue;s+=SH[Y*W+X];c++}b[y*W+x]=s/c}SH.set(b)}
  let dL=null;if(S.lava){dL=new Float32Array(N);for(let i=0;i<N;i++)dL[i]=w.E[i]<0?0:1e6;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=y*W+x;if(x>0)dL[i]=Math.min(dL[i],dL[i-1]+1);if(y>0){dL[i]=Math.min(dL[i],dL[i-W]+1);if(x>0)dL[i]=Math.min(dL[i],dL[i-W-1]+1.414);if(x<W-1)dL[i]=Math.min(dL[i],dL[i-W+1]+1.414)}}
    for(let y=H-1;y>=0;y--)for(let x=W-1;x>=0;x--){const i=y*W+x;if(x<W-1)dL[i]=Math.min(dL[i],dL[i+1]+1);if(y<H-1){dL[i]=Math.min(dL[i],dL[i+W]+1);if(x<W-1)dL[i]=Math.min(dL[i],dL[i+W+1]+1.414);if(x>0)dL[i]=Math.min(dL[i],dL[i+W-1]+1.414)}}}
  const img=ctx.createImageData(CW,CH),d=img.data,mask=new Uint8Array(CW*CH),spx=estados?new Uint8Array(CW*CH):null;
  const ixA=new Int32Array(CW),txA=new Float32Array(CW),iyA=new Int32Array(CH),tyA=new Float32Array(CH);
  for(let p=0;p<CW;p++){const f=clamp((p+.5)/SX-.5,0,W-1.001);ixA[p]=f|0;txA[p]=f-(f|0)}
  for(let p=0;p<CH;p++){const f=clamp((p+.5)/SY-.5,0,H-1.001);iyA[p]=f|0;tyA[p]=f-(f|0)}
  const rn=mulberry(7),vt=new Float32Array(64*64);for(let i=0;i<vt.length;i++)vt[i]=rn()*2-1;
  const vn=(x,y)=>{const X=Math.floor(x),Y=Math.floor(y),fx=x-X,fy=y-Y,a=vt[(Y&63)*64+(X&63)],b=vt[(Y&63)*64+((X+1)&63)],c=vt[((Y+1)&63)*64+(X&63)],e=vt[((Y+1)&63)*64+((X+1)&63)];const u=fx*fx*(3-2*fx),v=fy*fy*(3-2*fy);return a+(b-a)*u+(c-a)*v+(a-b-c+e)*u*v};
  const sp=S.ripSp,ra=S.ripA,hw=.11,CL=22,st=estados?estados.st:null,pal=S.estPal;
  for(let yy=0;yy<CH;yy++){const iy=iyA[yy],ty=tyA[yy];
    for(let xx=0;xx<CW;xx++){const ix=ixA[xx],tx=txA[xx];
      const i00=iy*W+ix,i10=i00+1,i01=i00+W,i11=i01+1;
      const w00=(1-tx)*(1-ty),w10=tx*(1-ty),w01=(1-tx)*ty,w11=tx*ty;
      let e=E[i00]*w00+E[i10]*w10+E[i01]*w01+E[i11]*w11;
      e+=.011*vn(xx/7,yy/7)+.006*vn(xx/2.5+40,yy/2.5);
      let r,g,b;const o=(yy*CW+xx)*4;
      if(e>=0){mask[yy*CW+xx]=1;
        const qx=clamp((xx+.5)/SX-.5+1.3*vn(xx/11+90,yy/11+13),0,W-1.001),qy=clamp((yy+.5)/SY-.5+1.3*vn(xx/11+31,yy/11+77),0,H-1.001);
        const jx=qx|0,jy=qy|0,ux=qx-jx,uy=qy-jy,j00=jy*W+jx,j10=j00+1,j01=j00+W,j11=j01+1,v00=(1-ux)*(1-uy),v10=ux*(1-uy),v01=(1-ux)*uy,v11=ux*uy;
        r=LR[j00]*v00+LR[j10]*v10+LR[j01]*v01+LR[j11]*v11;g=LG[j00]*v00+LG[j10]*v10+LG[j01]*v01+LG[j11]*v11;b=LB[j00]*v00+LB[j10]*v10+LB[j01]*v01+LB[j11]*v11;
        if(st){const sid=st[Math.round(qy)*W+Math.round(qx)];if(sid>=0){spx[yy*CW+xx]=sid+1;const c=pal[sid%pal.length],a=S.estA;r+=(c[0]-r)*a;g+=(c[1]-g)*a;b+=(c[2]-b)*a}}
        const s=clamp(1+S.shade*1.5*(SH[i00]*w00+SH[i10]*w10+SH[i01]*w01+SH[i11]*w11),.7,1.22);r*=s;g*=s;b*=s;
        if(dL){const dd=dL[i00]*w00+dL[i10]*w10+dL[i01]*w01+dL[i11]*w11,a=.62*Math.exp(-dd/1.25);if(a>.01){r+=(200-r)*a;g+=(72-g)*a;b+=(28-b)*a}}
        if(local){const gm=Math.max(1e-4,GM[i00]*w00+GM[i10]*w10+GM[i01]*w01+GM[i11]*w11),v=e*CL,fl=Math.floor(v),fr=v-fl,dd=Math.min(fr,1-fr)/(CL*gm/SX);
          if(dd<.9&&e>.01){const lev=fr<.5?fl:fl+1,a=S.contA*(lev%5===0?1.8:1)*(1-dd/.9);r+=(S.cont[0]-r)*a;g+=(S.cont[1]-g)*a;b+=(S.cont[2]-b)*a}}}
      else{const dd0=dist[i00]*w00+dist[i10]*w10+dist[i01]*w01+dist[i11]*w11,dp=.7*sstep(0,15,dd0)+.3*sstep(0,.8,-e),lk=LK[i00]*w00+LK[i10]*w10+LK[i01]*w01+LK[i11]*w11;
        if(S.lava){// lava veteada: bandas que se retuercen entre rojo oscuro, naranja y amarillo; costra oscura en la orilla
          const qx=xx+38*vn(xx/160+3,yy/160+9),qy=yy+38*vn(xx/160+41,yy/160+17),f=vn(qx/95+11,qy/95+5)*2.4+vn(qx/34+70,qy/34+3)*.75+.25*vn(xx/11,yy/11),t=.5+.5*Math.sin(f*2.6),c=t<.5?mix(S.deep,S.lake,t*2):mix(S.lake,S.shallow,(t-.5)*2),cr=sstep(1.6,0,dd0)*.6;
          r=c[0]+(50-c[0])*cr;g=c[1]+(18-c[1])*cr;b=c[2]+(10-c[2])*cr}
        else{r=S.shallow[0]+(S.deep[0]-S.shallow[0])*dp;g=S.shallow[1]+(S.deep[1]-S.shallow[1])*dp;b=S.shallow[2]+(S.deep[2]-S.shallow[2])*dp;
        if(lk>0){r+=(S.lake[0]-r)*lk;g+=(S.lake[1]-g)*lk;b+=(S.lake[2]-b)*lk}}
        if(!S.lava)for(let k=0;k<3;k++){const t=Math.abs(dd0-(k+1)*sp+.4);if(t<hw*1.6){const a=ra[k]*(t<hw?1:1-(t-hw)/(hw*.6));r+=(S.rip[0]-r)*a;g+=(S.rip[1]-g)*a;b+=(S.rip[2]-b)*a}}}
      const gr=(((xx*73856093)^(yy*19349663))>>>0)%997/997-.5;r+=gr*S.grain;g+=gr*S.grain;b+=gr*S.grain;
      const vx=xx/CW-.5,vy=yy/CH-.5,vg=1-S.vig*Math.pow(Math.min(1,(vx*vx+vy*vy)*2.2),1.6);
      d[o]=r*vg;d[o+1]=g*vg;d[o+2]=b*vg;d[o+3]=255}}
  const ca=S.coastA,cc=S.coast;
  for(let yy=1;yy<CH-1;yy++)for(let xx=1;xx<CW-1;xx++){const p=yy*CW+xx;const m=mask[p];
    const edge=mask[p-1]!==m||mask[p+1]!==m||mask[p-CW]!==m||mask[p+CW]!==m;if(!edge)continue;
    const a=m?ca:ca*.45,o=p*4;d[o]+=(cc[0]-d[o])*a;d[o+1]+=(cc[1]-d[o+1])*a;d[o+2]+=(cc[2]-d[o+2])*a}
  if(spx){const fc=S.front,fa=S.frontA;
    for(let yy=1;yy<CH-1;yy++)for(let xx=1;xx<CW-1;xx++){const p=yy*CW+xx,s=spx[p];if(!s)continue;
      const r1=spx[p+1],d1=spx[p+CW];if((r1&&r1!==s)||(d1&&d1!==s)){for(const q of[p,p+1,p+CW]){const o=q*4;d[o]+=(fc[0]-d[o])*fa;d[o+1]+=(fc[1]-d[o+1])*fa;d[o+2]+=(fc[2]-d[o+2])*fa}}}}
  ctx.putImageData(img,0,0);w._ras={clave,img};
}

function iconos(w,S,veda){
  const {E,B,T,GM,esc,mpp,local}=w,r=rngOf(w.P.seed,'iconos'),list=[];
  const libre=i=>!veda[i]&&E[i]>=0;
  const celdaDe=(fx,fy)=>{const X=Math.round(fx),Y=Math.round(fy);return(X<0||Y<0||X>=W||Y>=H)?-1:Y*W+X};
  let gCol=1;{const v=[];for(let i=0;i<N;i+=3)if(E[i]>.06&&E[i]<.36)v.push(GM[i]);v.sort((a,b)=>a-b);if(v.length)gCol=v[Math.floor(v.length*.7)]}
  if(esc!=='lugar'){
    const step=esc==='comarca'?6.5:esc==='pais'?3.6:4.4,s0=esc==='comarca'?24:esc==='pais'?10:16,s1=esc==='comarca'?24:esc==='pais'?14:24;
    for(let y=1;y<H-1;y+=step)for(let x=1;x<W-1;x+=step){const fx=x+(r()-.5)*step*.7,fy=y+(r()-.5)*step*.7,i=celdaDe(fx,fy);
      if(i<0||!libre(i))continue;const e=E[i],q=r();
      if(e>.36&&q<.85)list.push({t:'m',x:fx*SX,y:fy*SY,s:s0+s1*Math.min(1,(e-.36)/.45),nieve:T[i]<.24&&w.amb!=='volcanico'});
      // colinas donde el terreno se quiebra (pendiente), no en las mesetas llanas: así el mapa dice dónde cuesta andar
      else if(e>.06&&e<=.36&&GM[i]>gCol&&q<(esc==='comarca'?.32:esc==='pais'?.3:.5))list.push({t:'h',x:fx*SX,y:fy*SY,s:(esc==='comarca'?11:7)+5*r()})}}
  if(local){// rocas donde la pendiente es fuerte
    const rs=Math.max(3,5/mpp),step=Math.max(1.4,rs*3/SX);
    for(let y=1;y<H-1;y+=step)for(let x=1;x<W-1;x+=step){const fx=x+(r()-.5)*step,fy=y+(r()-.5)*step,i=celdaDe(fx,fy);
      if(i<0||!libre(i))continue;const pend=GM[i]*SX;if(!((pend>.09&&r()<.55)||(E[i]>.3&&r()<.12)))continue;
      const s=Math.min(14,Math.max(3,(2+r()*6)/mpp)),pts=[];for(let k=0;k<6;k++){const a=k/6*Math.PI*2+r()*.5;pts.push([Math.cos(a)*s*(.7+r()*.35),Math.sin(a)*s*(.55+r()*.3)])}
      list.push({t:'r',x:fx*SX,y:fy*SY,s,pts})}}
  let step,size;
  if(esc==='pais'){step=3.4;size=()=>3+r()}
  else if(esc==='region'){step=2.6;size=()=>5+2.5*r()}
  else{const sp=clamp(9/mpp/1.56,4,28);step=Math.max(2.2,sp*1.9/SX);size=()=>clamp((6+r()*7)/mpp/1.56,4,32)}
  const pm=esc==='pais'?.6:1;
  for(let y=1;y<H-1;y+=step)for(let x=1;x<W-1;x+=step){const fx=x+(r()-.5)*step*.8,fy=y+(r()-.5)*step*.8,i=celdaDe(fx,fy);
    if(i<0||!libre(i)||(!local&&E[i]>.36))continue;const b=B[i],q=r()/pm;
    if((b===5&&q<.7)||(b===6&&q<.85))list.push({t:'a',x:fx*SX,y:fy*SY,s:size()});
    else if(b===2&&q<.8)list.push({t:'p',x:fx*SX,y:fy*SY,s:size()*1.1});
    else if((b===11&&q<.9)||(b===10&&q<.6))list.push({t:'s',x:fx*SX,y:fy*SY,s:size()});
    else if((b===9||b===4)&&q<(local?.06:.1)*(b===4?.5:1))list.push({t:'a',x:fx*SX,y:fy*SY,s:size()*.85});
    else if(b===7&&q<.5)list.push({t:'c',x:fx*SX,y:fy*SY,s:Math.max(6,size()*.9)});
    else if(b===8&&q<.16)list.push({t:'d',x:fx*SX,y:fy*SY,s:Math.max(9,size()*1.6)})}
  if(w.amb==='volcanico'){const vivos=list.filter(k=>k.t==='a'||k.t==='p'||k.t==='s');for(const k of vivos){if(r()<.55)k.t='x';else k.t='t'}
    for(let q=list.length-1;q>=0;q--)if(list[q].t==='x')list.splice(q,1);
    for(const k of list)if(k.t==='m'&&k.s>(esc==='comarca'?34:esc==='pais'?17:28)&&r()<.4)k.volcan=true;
    const nf=esc==='pais'?18:esc==='region'?14:9,dist=w.dist;let hechas=0;
    for(let t=0;t<nf*30&&hechas<nf;t++){const x=3+r()*(W-6),y=3+r()*(H-6),i=celdaDe(x,y);if(i<0||!libre(i)||E[i]>.4)continue;list.push({t:'f',x:x*SX,y:y*SY,s:(esc==='comarca'?20:esc==='pais'?11:15)*(.7+r()*.7),sd:Math.floor(r()*1e6)});hechas++}
    const nk=esc==='pais'?5:esc==='region'?4:2;for(let t=0;t<nk*20;t++){const x=2+r()*(W-4),y=2+r()*(H-4),i=celdaDe(x,y);if(i<0||!libre(i)||E[i]>.4)continue;list.push({t:'k',x:x*SX,y:y*SY,s:(esc==='comarca'?14:esc==='pais'?7:10)*(.7+r()*.8)});if(list.filter(q=>q.t==='k').length>=nk)break}}
  if(w.amb==='apocaliptico'){for(const k of list)if((k.t==='a'||k.t==='p'||k.t==='s')&&r()<.72)k.t='t';
    const nk=esc==='pais'?16:esc==='region'?12:7;for(let t=0;t<nk*20&&nk>0;t++){const x=2+r()*(W-4),y=2+r()*(H-4),i=celdaDe(x,y);if(i<0||!libre(i)||E[i]>.4)continue;list.push({t:'k',x:x*SX,y:y*SY,s:(esc==='comarca'?10:esc==='pais'?5:7)*(.6+r()*.9)});if(list.filter(q=>q.t==='k').length>=nk)break}}
  list.sort((a,b)=>a.y-b.y);
  ctx.lineJoin='round';ctx.lineCap='round';ctx.setLineDash([]);
  const perg=S.id==='pergamino',apoc=w.amb==='apocaliptico';
  for(const k of list){const {x,y,s}=k;
    if(k.t==='m'){const w2=s*.62;ctx.beginPath();ctx.moveTo(x-w2,y);ctx.lineTo(x,y-s);ctx.lineTo(x+w2*.12,y);ctx.closePath();ctx.fillStyle=S.mLight;ctx.fill();
      ctx.beginPath();ctx.moveTo(x,y-s);ctx.lineTo(x+w2,y);ctx.lineTo(x+w2*.12,y);ctx.closePath();ctx.fillStyle=S.mDark;ctx.fill();
      if(perg){ctx.strokeStyle=S.mLine;ctx.lineWidth=1;for(let h=1;h<4;h++){const t=h/4;ctx.beginPath();ctx.moveTo(x+w2*t*.9,y-s*(1-t)+1);ctx.lineTo(x+w2*t*.9-s*.12,y-1);ctx.stroke()}}
      if(k.nieve){ctx.beginPath();ctx.moveTo(x-w2*.3,y-s*.7);ctx.lineTo(x,y-s);ctx.lineTo(x+w2*.3,y-s*.7);ctx.lineTo(x+w2*.12,y-s*.62);ctx.lineTo(x-w2*.05,y-s*.74);ctx.closePath();ctx.fillStyle=S.snow;ctx.fill()}
      ctx.beginPath();ctx.moveTo(x-w2,y);ctx.lineTo(x,y-s);ctx.lineTo(x+w2,y);ctx.strokeStyle=S.mLine;ctx.lineWidth=1.6;ctx.stroke();
      if(k.volcan){// volcán: cráter con lava, una colada y una columna de humo
        const cw=w2*.32;ctx.beginPath();ctx.ellipse(x,y-s*.9,cw,cw*.42,0,0,Math.PI*2);ctx.fillStyle=perg?'#a4401c':'#ff8a24';ctx.fill();ctx.strokeStyle=S.mLine;ctx.lineWidth=1.2;ctx.stroke();
        ctx.strokeStyle=perg?'#a4401c':'#ff7a1a';ctx.lineWidth=Math.max(1.6,s/14);ctx.beginPath();ctx.moveTo(x+cw*.3,y-s*.88);ctx.quadraticCurveTo(x+w2*.35,y-s*.45,x+w2*.2,y-s*.05);ctx.stroke();
        for(let q=0;q<4;q++){ctx.beginPath();ctx.arc(x+q*s*.12,y-s*(1.08+q*.2),s*(.1+q*.05),0,Math.PI*2);ctx.fillStyle=perg?'rgba(90,70,50,.35)':S.id==='noche'?'rgba(150,140,140,.35)':'rgba(70,66,66,.45)';ctx.fill()}}}
    else if(k.t==='f'){// fisura: suelo chamuscado con grietas de lava
      const rr=mulberry(k.sd),g=ctx.createRadialGradient(x,y,0,x,y,s*1.5);g.addColorStop(0,perg?'rgba(140,60,30,.45)':'rgba(255,120,40,.55)');g.addColorStop(.55,perg?'rgba(90,50,30,.25)':'rgba(120,30,10,.35)');g.addColorStop(1,'rgba(60,20,10,0)');ctx.fillStyle=g;ctx.beginPath();ctx.arc(x,y,s*1.5,0,Math.PI*2);ctx.fill();
      const rama=(x0,y0,a,L,wd,n)=>{let px=x0,py=y0;ctx.beginPath();ctx.moveTo(px,py);for(let q=0;q<n;q++){a+=(rr()-.5)*.9;px+=Math.cos(a)*L/n;py+=Math.sin(a)*L/n;ctx.lineTo(px,py)}ctx.lineWidth=wd;ctx.stroke();return[px,py,a]};
      ctx.strokeStyle=perg?'#7a2e14':'#ffb23a';ctx.lineCap='round';for(let q=0;q<4;q++){const a=rr()*Math.PI*2,[ex,ey,ea]=rama(x,y,a,s*(.6+rr()*.6),Math.max(1.4,s/7),4);if(rr()<.7)rama(ex,ey,ea+(rr()-.5)*1.4,s*.4,Math.max(1,s/12),3)}
      ctx.beginPath();ctx.arc(x,y,s*.28,0,Math.PI*2);ctx.fillStyle=perg?'#a4401c':'#ffd060';ctx.fill()}
    else if(k.t==='h'){ctx.beginPath();ctx.arc(x,y,s,Math.PI,2*Math.PI);ctx.fillStyle=S.hill;ctx.fill();ctx.strokeStyle=S.mLine;ctx.lineWidth=1.3;ctx.stroke()}
    else if(k.t==='r'){ctx.beginPath();ctx.ellipse(x,y,s*.9,s*.65,k.pts[0][0]*.05,0,Math.PI*2);ctx.fillStyle=S.roca;ctx.globalAlpha=.8;ctx.fill();ctx.globalAlpha=1;ctx.beginPath();ctx.ellipse(x-s*.2,y-s*.15,s*.45,s*.3,0,0,Math.PI*2);ctx.fillStyle='rgba(255,255,255,.25)';ctx.fill()}
    else if(k.t==='a'||k.t==='s'){const c=k.t==='a'?S.arbol:S.selva,l=k.t==='a'?S.arbolLuz:S.selvaLuz;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-s*.9);ctx.strokeStyle=S.tronco;ctx.lineWidth=Math.max(1.2,s/5);ctx.stroke();
      ctx.beginPath();ctx.arc(x,y-s*1.25,s*.78,0,Math.PI*2);ctx.fillStyle=c;ctx.fill();
      if(perg){ctx.strokeStyle=S.mLine;ctx.lineWidth=Math.max(1,s/7);ctx.stroke()}
      else{if(s>9){ctx.strokeStyle='rgba(0,0,0,.25)';ctx.lineWidth=1;ctx.stroke()}ctx.beginPath();ctx.arc(x-s*.22,y-s*1.45,s*.34,0,Math.PI*2);ctx.fillStyle=l;ctx.fill()}}
    else if(k.t==='p'){ctx.beginPath();ctx.moveTo(x,y-s*2);ctx.lineTo(x+s*.62,y-s*.2);ctx.lineTo(x-s*.62,y-s*.2);ctx.closePath();ctx.fillStyle=S.pino;ctx.fill();
      if(perg||s>9){ctx.strokeStyle=perg?S.mLine:'rgba(0,0,0,.25)';ctx.lineWidth=1.1;ctx.stroke()}
      ctx.beginPath();ctx.moveTo(x,y-s*.2);ctx.lineTo(x,y+1);ctx.strokeStyle=S.tronco;ctx.lineWidth=Math.max(1.2,s/6);ctx.stroke()}
    else if(k.t==='c'){ctx.strokeStyle=S.pantano;ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(x-s,y);ctx.lineTo(x+s,y);for(const a of[-.5,0,.5]){ctx.moveTo(x+a*s,y);ctx.lineTo(x+a*s*1.6,y-s*.9)}ctx.stroke()}
    else if(k.t==='t'){ctx.strokeStyle=S.tronco;ctx.lineWidth=Math.max(1,s/6);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-s*1.7);ctx.moveTo(x,y-s*.9);ctx.lineTo(x-s*.55,y-s*1.5);ctx.moveTo(x,y-s*1.15);ctx.lineTo(x+s*.5,y-s*1.75);ctx.moveTo(x-s*.3,y-s*1.25);ctx.lineTo(x-s*.45,y-s*1.85);ctx.stroke()}
    else if(k.t==='k'){ctx.beginPath();ctx.ellipse(x,y,s,s*.8,0,0,Math.PI*2);ctx.fillStyle=perg?'rgba(70,50,30,.25)':'rgba(30,24,18,.35)';ctx.fill();ctx.strokeStyle=perg?S.mLine:'rgba(220,210,190,.55)';ctx.lineWidth=Math.max(1,s/7);ctx.beginPath();ctx.ellipse(x,y,s,s*.8,0,Math.PI*1.05,Math.PI*1.95);ctx.stroke()}
    else if(k.t==='d'){ctx.strokeStyle=S.duna;ctx.lineWidth=1.4;ctx.beginPath();ctx.moveTo(x-s,y);ctx.quadraticCurveTo(x-s*.2,y-s*.55,x+s*.2,y-s*.1);ctx.quadraticCurveTo(x+s*.6,y+s*.1,x+s,y);ctx.stroke()}
  }
}

function etiquetador(){
  const cajas=[];
  const libre=(b)=>b.x0>24&&b.y0>24&&b.x1<CW-24&&b.y1<CH-24&&!cajas.some(c=>b.x0<c.x1&&b.x1>c.x0&&b.y0<c.y1&&b.y1>c.y0);
  return{
    reservar:(x0,y0,x1,y1)=>cajas.push({x0,y0,x1,y1}),
    libreCaja:libre,
    // forzar: si no hay hueco, se pone igual donde menos tape (el nombre principal nunca se pierde)
    poner(txt,x,y,font,ls,offs,forzar){ctx.font=font;try{ctx.letterSpacing=ls+'px'}catch(e){}
      const wd=ctx.measureText(txt).width,h=parseInt(font.match(/(\d+)px/)[1],10);let mejor=null,mc=1e18;
      for(const [ox,oy,al] of offs){let lx=al==='left'?x+ox:al==='right'?x+ox-wd:x+ox-wd/2;const b={x0:lx-5,y0:y+oy-h*.86-3,x1:lx+wd+5,y1:y+oy+h*.32+3};
        if(libre(b)){cajas.push(b);return{x:lx,y:y+oy,wd}}
        if(forzar){const dx=Math.max(0,28-b.x0,b.x1-(CW-28)),dy=Math.max(0,28-b.y0,b.y1-(CH-28));lx+=b.x0<28?dx:-dx;const yy=y+oy+(b.y0<28?dy:-dy);const bb={x0:lx-5,y0:yy-h*.86-3,x1:lx+wd+5,y1:yy+h*.32+3};
          let c=0;for(const q of cajas){const ix=Math.min(bb.x1,q.x1)-Math.max(bb.x0,q.x0),iy=Math.min(bb.y1,q.y1)-Math.max(bb.y0,q.y0);if(ix>0&&iy>0)c+=ix*iy}if(c<mc){mc=c;mejor={b:bb,x:lx,y:yy}}}}
      if(mejor){cajas.push(mejor.b);return{x:mejor.x,y:mejor.y,wd}}
      return null}
  };
}
// Nombres aparte: con capas.registro (una lista), los nombres no se pintan en el mapa sino que se anotan ahí
// (texto, posición en px del lienzo, letra, colores, alineación y giro) para dibujarlos encima en la mesa solo a quien deba verlos.
let registro=null,soloDM=false;
const anotar=(txt,x,y,color,halo,hw,al,bl,a)=>registro.push({t:txt,x:+x.toFixed(1),y:+y.toFixed(1),f:ctx.font,c:color,h:halo||'',hw:hw||4,al,bl,ls:ctx.letterSpacing||'0px',a:a?+a.toFixed(4):0,...(soloDM?{dm:true}:{})});
function textoGirado(txt,x,y,ang,color,halo,hw,base){if(registro){anotar(txt,x,y,color,halo,hw,'center',base||'alphabetic',ang);return}
  ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.textAlign='center';ctx.textBaseline=base||'alphabetic';ctx.lineJoin='round';ctx.strokeStyle=halo;ctx.lineWidth=hw||4;ctx.strokeText(txt,0,0);ctx.fillStyle=color;ctx.fillText(txt,0,0);ctx.restore()}
function texto(txt,p,color,halo,hw){ctx.textAlign='left';ctx.textBaseline='alphabetic';ctx.lineJoin='round';
  if(registro){anotar(txt,p.x,p.y,color,halo,hw,'left','alphabetic',0);return}
  if(halo){ctx.strokeStyle=halo;ctx.lineWidth=hw||4;ctx.strokeText(txt,p.x,p.y)}ctx.fillStyle=color;ctx.fillText(txt,p.x,p.y)}
function rect(x,y,w,h,ang){ctx.save();ctx.translate(x,y);ctx.rotate(ang);ctx.beginPath();ctx.rect(-w/2,-h/2,w,h);ctx.restore()}

function dibujar(w,estilo,capas){
  if(w.mazmorra)return dibujarMazmorra(w,estilo,capas);
  if(w.escena)return dibujarEscena(w,estilo,capas);
  const S=estiloAmb(ESTILOS[estilo],w.amb),t0=performance.now(),{towns,rios,E,ocean,isR,rioM,road,esc,local,mpp}=w,apoc=w.amb==='apocaliptico',steam=w.amb==='steampunk';
  ctx.setLineDash([]);try{ctx.letterSpacing='0px'}catch(e){}
  raster(w,S);
  // campos de cultivo
  ctx.globalAlpha=.45;for(const f of w.campos){rect(f.x,f.y,f.w,f.h,f.ang);ctx.fillStyle=S.campos[f.col];ctx.fill()}ctx.globalAlpha=1;
  for(const f of w.campos){
    if(f.w>40){ctx.save();ctx.translate(f.x,f.y);ctx.rotate(f.ang);ctx.beginPath();ctx.rect(-f.w/2,-f.h/2,f.w,f.h);ctx.clip();ctx.strokeStyle='rgba(80,60,30,.12)';ctx.lineWidth=1;const sp=Math.max(5,3/mpp);
      for(let y=-f.h/2+sp/2;y<f.h/2;y+=sp){ctx.beginPath();ctx.moveTo(-f.w/2,y);ctx.lineTo(f.w/2,y);ctx.stroke()}ctx.restore()}}
  // casco de los pueblos de la comarca: suelo pisado bajo las casas, para que se lean desde el sofá
  for(const t of towns){const c=t.casco;if(!c)continue;const col=S.id==='noche'?'150,140,120':S.id==='pergamino'?'150,120,80':'190,160,110',g=ctx.createRadialGradient(c.x,c.y,c.R*.15,c.x,c.y,c.R);
    g.addColorStop(0,`rgba(${col},${S.id==='noche'?.3:.5})`);g.addColorStop(.75,`rgba(${col},${S.id==='noche'?.18:.3})`);g.addColorStop(1,`rgba(${col},0)`);ctx.fillStyle=g;ctx.beginPath();ctx.arc(c.x,c.y,c.R,0,Math.PI*2);ctx.fill()}
  // zona vedada para iconos
  const veda=new Uint8Array(N);
  const marca=(i,r)=>{const x=i%W,y=(i/W)|0;for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++){const X=x+k,Y=y+j;if(X>=0&&Y>=0&&X<W&&Y<H)veda[Y*W+X]=1}};
  const marcaPx=(X,Y,R)=>{const r=Math.ceil(R/SX);marca(Math.floor(Y/SY)*W+Math.floor(X/SX),r)};
  const rr=Math.max(1,Math.ceil(w.roadPx/2/SX));
  for(let i=0;i<N;i++){if(isR[i]||rioM[i])marca(i,local?0:1);if(capas.caminos&&road[i])marca(i,rr)}
  if(!local)for(const t of towns)marca(t.i,4);
  for(const r of w.ruinas)marca(r.i,local?2:3);
  for(const c of w.casas)marcaPx(c.x,c.y,c.r+2);
  for(const f of w.campos)marcaPx(f.x,f.y,f.r*.8);
  if(capas.relieve)iconos(w,S,veda);
  // ríos: los anchos se dibujan como agua con orillas
  ctx.lineCap='round';ctx.lineJoin='round';ctx.setLineDash([]);
  const trazos=w.trazosR;
  const agua=rgb(S.lake),anchos=[];
  for(const pts of trazos){let tramo=[];const cerrar=()=>{if(tramo.length>1)anchos.push(tramo);tramo=[]};
    for(let k=0;k<pts.length;k++){const a=pts[k];if(a.a>.4||a.w<3.2){cerrar();continue}tramo.push({p:a,k,pts})}cerrar();
    for(let k=0;k<pts.length-1;k++){const a=pts[k],b=pts[k+1];if(a.a>.4||b.a>.4)continue;const wd=(a.w+b.w)/2;if(wd>=3.2)continue;
      ctx.strokeStyle=S.rio;ctx.lineWidth=wd;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}}
  const camino=tr=>{ctx.beginPath();tr.forEach(({p},j)=>j?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y))};
  const anchoDe=tr=>{const v=tr.map(q=>q.p.w).sort((a,b)=>a-b);return v[Math.floor(v.length/2)]};
  if(S.lava){ctx.save();ctx.globalCompositeOperation=S.id==='pergamino'?'source-over':'screen';for(const pts of trazos){ctx.beginPath();pts.forEach((p,k)=>k?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.strokeStyle='rgba(255,110,30,.22)';ctx.lineWidth=14;ctx.stroke()}ctx.restore()}
  for(const tr of anchos){camino(tr);ctx.strokeStyle=S.orilla;ctx.lineWidth=anchoDe(tr)+3;ctx.stroke()}
  for(const tr of anchos){camino(tr);ctx.strokeStyle=agua;ctx.lineWidth=anchoDe(tr);ctx.stroke()}
  // caminos, rutas y puentes
  if(capas.caminos){
    const rp=w.roadPx,banda=rp>=3.2;
    const trazar=pts=>{ctx.beginPath();pts.forEach((q,k)=>k?ctx.lineTo(q.x,q.y):ctx.moveTo(q.x,q.y));ctx.stroke()};
    if(banda){const tipos=w.caminosTipo||[],anch=k=>(tipos[k]||'real')==='real'?rp:Math.max(2.4,rp*.55);ctx.setLineDash([]);ctx.strokeStyle=S.caminoBorde;w.caminosPx.forEach((q,k)=>{ctx.lineWidth=anch(k)+2;trazar(q)});ctx.strokeStyle=S.caminoFill;w.caminosPx.forEach((q,k)=>{ctx.lineWidth=anch(k);trazar(q)})}
    else if(steam){ctx.strokeStyle=S.id==='noche'?'#d8ccb0':S.tinta;ctx.setLineDash([]);ctx.lineWidth=esc==='pais'?1.4:1.8;w.caminosPx.forEach(trazar);ctx.lineCap='butt';ctx.lineWidth=esc==='pais'?5:6.5;ctx.setLineDash([1.3,esc==='pais'?6:8]);w.caminosPx.forEach(trazar);ctx.setLineDash([]);ctx.lineCap='round'}
    else{// camino real: trazo largo y más grueso; sendero: fino y punteado
      const tipos=w.caminosTipo||[],de=t=>w.caminosPx.filter((_,k)=>(tipos[k]||'real')===t),base=esc==='pais'?S.caminoW*.75:S.caminoW;
      ctx.strokeStyle=S.camino;ctx.globalAlpha=.85;ctx.lineWidth=base*.75;ctx.setLineDash(S.caminoDash.map(v=>v*.7));de('sendero').forEach(trazar);ctx.globalAlpha=1;
      ctx.lineWidth=base*1.35;ctx.setLineDash(S.id==='pergamino'?[]:[S.caminoDash[0]*1.6,S.caminoDash[1]*.6]);de('real').forEach(trazar)}
    if(steam&&banda&&w.caminosPx[0]){const L0=w.caminosPx[0],L=offsetDe(L0,normalesDe(L0),rp/2+Math.max(7,4/mpp));ctx.strokeStyle=S.id==='noche'?'#d8ccb0':S.tinta;ctx.setLineDash([]);ctx.lineWidth=1.8;trazar(L);ctx.lineCap='butt';ctx.lineWidth=7;ctx.setLineDash([1.3,8]);trazar(L);ctx.setLineDash([]);ctx.lineCap='round'}
    ctx.strokeStyle=S.ruta;ctx.lineWidth=1.8;ctx.setLineDash([3,9]);
    for(const p of w.rutas)trazar(chaikin(p.map(i=>({x:px(i),y:py(i),w:1})),4));
    ctx.setLineDash([]);
    for(const b of w.puentes){const ang=Math.atan2(b.y1-b.y0,b.x1-b.x0),len=Math.hypot(b.x1-b.x0,b.y1-b.y0)+(local?Math.max(4,3/mpp):4),wd=banda?rp+Math.max(3,2.5/mpp):5,mx2=(b.x0+b.x1)/2,my2=(b.y0+b.y1)/2;
      rect(mx2,my2,len,wd,ang);ctx.fillStyle=S.puente;ctx.fill();ctx.strokeStyle=S.tinta;ctx.lineWidth=local?Math.max(1.2,Math.min(2.5,.8/mpp)):1.2;ctx.stroke();
      if(local&&wd>8){ctx.save();ctx.translate(mx2,my2);ctx.rotate(ang);ctx.lineWidth=Math.max(1,wd/12);for(const s of[-1,1]){ctx.beginPath();ctx.moveTo(-len/2+2,s*(wd/2-ctx.lineWidth));ctx.lineTo(len/2-2,s*(wd/2-ctx.lineWidth));ctx.stroke()}ctx.restore()}}}
  // casas
  for(const c of w.casas){rect(c.x,c.y,c.w,c.h,c.ang);ctx.fillStyle=S.casa;ctx.fill();ctx.strokeStyle=S.tinta;ctx.lineWidth=Math.max(.7,Math.min(1.6,c.w/14));ctx.stroke();
    if(c.w>9){ctx.save();ctx.translate(c.x,c.y);ctx.rotate(c.ang);ctx.beginPath();ctx.moveTo(-c.w/2+1,0);ctx.lineTo(c.w/2-1,0);ctx.strokeStyle=S.casaTecho;ctx.lineWidth=Math.max(1,c.h/8);ctx.stroke();ctx.restore()}
    if(c.tipo==='molino'){ctx.beginPath();ctx.arc(c.x+Math.cos(c.ang+Math.PI/2)*(c.h/2+c.h*.35),c.y+Math.sin(c.ang+Math.PI/2)*(c.h/2+c.h*.35),c.h*.45,0,Math.PI*2);ctx.fillStyle=S.puente;ctx.fill();ctx.strokeStyle=S.tinta;ctx.stroke()}}
  for(const t of towns){const c=t.casco;if(!c||!c.muralla)continue;const R=c.R*.92;ctx.setLineDash([]);ctx.strokeStyle=S.tinta;ctx.lineWidth=Math.max(3,8/mpp);ctx.beginPath();ctx.arc(c.x,c.y,R,0,Math.PI*2);ctx.stroke();
    ctx.fillStyle=S.puente;for(let k=0;k<12;k++){const a=k/12*Math.PI*2,tx=c.x+Math.cos(a)*R,ty=c.y+Math.sin(a)*R,tr=Math.max(3.5,10/mpp);ctx.beginPath();ctx.arc(tx,ty,tr,0,Math.PI*2);ctx.fill();ctx.lineWidth=1.4;ctx.stroke()}}
  // pasos de montaña: un paréntesis invertido «)(» sobre el camino
  for(const e of w.especiales){if(!e.pasoMonte)continue;ctx.strokeStyle=S.id==='noche'?'#e9dfc6':S.tinta;ctx.lineWidth=2.4;ctx.setLineDash([]);for(const sg of[-1,1]){ctx.beginPath();ctx.arc(e.x+sg*11,e.y,9,sg<0?-Math.PI/3:Math.PI*2/3,sg<0?Math.PI/3:Math.PI*4/3);ctx.stroke()}}
  // asentamientos (escalas grandes)
  if(!local)for(const t of towns){const x=px(t.i),y=py(t.i),cap=t===towns[0],capE=t.tipo==='Capital',pu=t.tipo==='Pueblo'||t.tipo==='Ciudad';
    const k=esc==='pais'?(cap?9:capE?7:t.tipo==='Ciudad'?5:3.4):(cap?8.5:pu?6:4);
    if(S.pueblo==='atlas'){ctx.beginPath();ctx.arc(x,y,k,0,Math.PI*2);ctx.fillStyle=apoc?'#cdc2b0':'#fff';ctx.fill();ctx.lineWidth=cap||capE?2.6:2;ctx.strokeStyle=S.tinta;ctx.stroke();
      if(cap||capE){ctx.beginPath();ctx.arc(x,y,k*.42,0,Math.PI*2);ctx.fillStyle=S.tinta;ctx.fill()}
      if(apoc){ctx.beginPath();ctx.moveTo(x-k*.9,y-k*.3);ctx.lineTo(x-k*.2,y+k*.1);ctx.lineTo(x+k*.3,y-k*.4);ctx.lineTo(x+k*.9,y+k*.2);ctx.strokeStyle=S.tinta;ctx.lineWidth=1.2;ctx.stroke()}}
    else if(S.pueblo==='tinta'){ctx.strokeStyle=S.tinta;ctx.fillStyle='#efe3c3';ctx.lineWidth=1.6;const z=k/8.5;
      if(cap||capE){ctx.beginPath();ctx.moveTo(x-10*z,y+7*z);ctx.lineTo(x-10*z,y-7*z);ctx.lineTo(x-6*z,y-7*z);ctx.lineTo(x-6*z,y-4*z);ctx.lineTo(x-2*z,y-4*z);ctx.lineTo(x-2*z,y-7*z);ctx.lineTo(x+2*z,y-7*z);ctx.lineTo(x+2*z,y-4*z);ctx.lineTo(x+6*z,y-4*z);ctx.lineTo(x+6*z,y-7*z);ctx.lineTo(x+10*z,y-7*z);ctx.lineTo(x+10*z,y+7*z);ctx.closePath();ctx.fill();ctx.stroke();ctx.fillStyle=S.tinta;ctx.fillRect(x-2.5*z,y+1*z,5*z,6*z)}
      else if(pu){ctx.beginPath();ctx.moveTo(x-k,y+k*.8);ctx.lineTo(x-k,y-k*.2);ctx.lineTo(x,y-k*1.2);ctx.lineTo(x+k,y-k*.2);ctx.lineTo(x+k,y+k*.8);ctx.closePath();ctx.fill();ctx.stroke()}
      else{ctx.beginPath();ctx.arc(x,y,k*.9,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.arc(x,y,1.2,0,Math.PI*2);ctx.fillStyle=S.tinta;ctx.fill()}}
    else{const R=k*3.4,gr=ctx.createRadialGradient(x,y,0,x,y,R);gr.addColorStop(0,'rgba(255,214,150,.75)');gr.addColorStop(1,'rgba(255,190,110,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(x,y,R,0,Math.PI*2);ctx.fill();
      ctx.beginPath();ctx.arc(x,y,k*.58,0,Math.PI*2);ctx.fillStyle='#ffe7b8';ctx.fill()}}
  else if(S.pueblo==='luz')for(const c of w.casas){const R=Math.max(6,c.w*1.6),gr=ctx.createRadialGradient(c.x,c.y,0,c.x,c.y,R);gr.addColorStop(0,'rgba(255,214,150,.35)');gr.addColorStop(1,'rgba(255,190,110,0)');ctx.fillStyle=gr;ctx.beginPath();ctx.arc(c.x,c.y,R,0,Math.PI*2);ctx.fill()}
  const sR=local?Math.max(1,Math.min(2.2,.5/mpp+1)):1;
  // Steampunk: humo sobre las ciudades
  if(steam){const tint=S.id==='noche'?'176,184,198':S.id==='pergamino'?'130,112,90':'222,218,212',borde=S.id==='noche'?'20,24,30':S.id==='pergamino'?'58,40,23':'70,66,64';
    const humo=(x,y,R0,n,a0,sd)=>{const rr=mulberry(sd);for(let k=n-1;k>=0;k--){const t=k/(n-1||1),R=R0*(1+t*1.8),a=a0*(1-t*.7);ctx.beginPath();ctx.arc(x+k*R0*1.3+(rr()-.5)*R0,y-k*R0*.7+(rr()-.5)*R0*.6,R,0,Math.PI*2);ctx.fillStyle=`rgba(${tint},${a})`;ctx.fill();ctx.strokeStyle=`rgba(${borde},${a*.45})`;ctx.lineWidth=1;ctx.stroke()}};
    if(!local)towns.forEach((t,k)=>{if(t.tipo==='Aldea'||t.tipo==='Caserío'||t.tipo==='Granja')return;const big=k===0||t.tipo==='Capital'||t.tipo==='Ciudad';humo(px(t.i)+5,py(t.i)-8,big?6:4,big?7:5,big?.7:.55,t.i)});
    else w.casas.forEach((c,k)=>{if(k%4===0)humo(c.x,c.y,Math.max(3,c.w*.3),5,.55,k+7)})}
  // Steampunk: rutas de dirigibles entre las ciudades principales
  if(steam&&!local&&towns.length>2){const prin=[towns[0],...towns.slice(1).filter(t=>t.tipo!=='Aldea'&&t.tipo!=='Caserío'&&t.tipo!=='Granja').sort((p,q)=>q.pob-p.pob).slice(0,4)];const a=towns[0];
    const dest=[...prin.slice(1)].sort((p,q)=>Math.hypot(q.x-a.x,q.y-a.y)-Math.hypot(p.x-a.x,p.y-a.y)).slice(0,esc==='pais'?2:1);
    const tinta2=S.id==='noche'?'rgba(220,210,190,.75)':S.id==='pergamino'?'rgba(58,40,23,.6)':'rgba(60,40,30,.6)';
    dest.forEach((b,j)=>{const x0=px(a.i),y0=py(a.i),x1=px(b.i),y1=py(b.i),mx=(x0+x1)/2-(y1-y0)*.18,my=(y0+y1)/2+(x1-x0)*.18;
      ctx.strokeStyle=tinta2;ctx.lineWidth=2.2;ctx.lineCap='round';ctx.setLineDash([.1,8]);ctx.beginPath();ctx.moveTo(x0,y0);ctx.quadraticCurveTo(mx,my,x1,y1);ctx.stroke();ctx.setLineDash([]);
      const t=.42+j*.16,qx=(1-t)*(1-t)*x0+2*(1-t)*t*mx+t*t*x1,qy=(1-t)*(1-t)*y0+2*(1-t)*t*my+t*t*y1,dx=2*(1-t)*(mx-x0)+2*t*(x1-mx),dy=2*(1-t)*(my-y0)+2*t*(y1-my),ang=Math.atan2(dy,dx),L2=esc==='pais'?54:62;
      ctx.save();ctx.translate(qx+10,qy+14);ctx.rotate(ang);ctx.beginPath();ctx.ellipse(0,0,L2/2,L2*.17,0,0,Math.PI*2);ctx.fillStyle='rgba(0,0,0,.18)';ctx.fill();ctx.restore();
      ctx.save();ctx.translate(qx,qy);ctx.rotate(ang);
      ctx.fillStyle=S.id==='noche'?'#6b5b4b':'#a14d32';for(const s0 of[-1,1]){ctx.beginPath();ctx.moveTo(-L2*.36,0);ctx.lineTo(-L2*.56,s0*L2*.22);ctx.lineTo(-L2*.46,0);ctx.closePath();ctx.fill()}
      const g2=ctx.createLinearGradient(0,-L2*.18,0,L2*.18);g2.addColorStop(0,S.id==='noche'?'#c7b8a0':'#efe0c0');g2.addColorStop(1,S.id==='noche'?'#7b6c58':'#b89a6c');ctx.beginPath();ctx.ellipse(0,0,L2/2,L2*.17,0,0,Math.PI*2);ctx.fillStyle=g2;ctx.fill();ctx.strokeStyle=S.tinta;ctx.lineWidth=1.3;ctx.stroke();
      ctx.lineWidth=.8;for(const f of[-.25,0,.25]){ctx.beginPath();ctx.moveTo(f*L2,-L2*.16);ctx.quadraticCurveTo(f*L2+L2*.02,0,f*L2,L2*.16);ctx.stroke()}
      ctx.fillStyle='#5a3a26';ctx.fillRect(-L2*.12,L2*.13,L2*.24,L2*.08);ctx.restore()})}
  for(const r of w.ruinas){const x=px(r.i),y=py(r.i);
    if(steam){const z=sR*1.35,col=S.id==='noche'?'#d6cbb4':S.tinta,fondo=S.id==='noche'?'#3c3a38':S.id==='pergamino'?'#efe3c3':'#d9c3a0';ctx.strokeStyle=col;ctx.fillStyle=fondo;ctx.lineWidth=1.5*z;ctx.setLineDash([]);
      if(r.tipo==='Fábrica'||r.tipo==='Fundición'){ctx.beginPath();ctx.moveTo(x-10*z,y+6*z);ctx.lineTo(x-10*z,y-2*z);for(let k=0;k<3;k++){ctx.lineTo(x-10*z+k*6*z,y-6*z);ctx.lineTo(x-4*z+k*6*z,y-2*z)}ctx.lineTo(x+8*z,y+6*z);ctx.closePath();ctx.fill();ctx.stroke();
        ctx.beginPath();ctx.rect(x+4*z,y-14*z,3.4*z,10*z);ctx.fill();ctx.stroke();ctx.fillStyle=S.id==='noche'?'rgba(170,176,190,.45)':'rgba(90,86,88,.4)';for(let k=0;k<3;k++){ctx.beginPath();ctx.arc(x+7*z+k*4*z,y-17*z-k*3*z,(2+k*1.2)*z,0,Math.PI*2);ctx.fill()}
        if(r.tipo==='Fundición'){ctx.beginPath();ctx.arc(x-3*z,y+2*z,2*z,0,Math.PI*2);ctx.fillStyle='#e8742a';ctx.fill()}}
      else if(r.tipo==='Mina'){ctx.beginPath();ctx.moveTo(x-8*z,y+6*z);ctx.lineTo(x,y-10*z);ctx.lineTo(x+8*z,y+6*z);ctx.moveTo(x-5*z,y);ctx.lineTo(x+5*z,y);ctx.stroke();ctx.beginPath();ctx.arc(x,y-8*z,3.2*z,0,Math.PI*2);ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(x-9*z,y+6*z);ctx.lineTo(x+9*z,y+6*z);ctx.stroke()}
      else{ctx.beginPath();ctx.moveTo(x-4*z,y+7*z);ctx.lineTo(x-1.5*z,y-6*z);ctx.lineTo(x+1.5*z,y-6*z);ctx.lineTo(x+4*z,y+7*z);ctx.closePath();ctx.fill();ctx.stroke();ctx.beginPath();ctx.ellipse(x+6*z,y-10*z,7*z,2.6*z,0,0,Math.PI*2);ctx.fillStyle=S.id==='noche'?'#c7b8a0':'#efe0c0';ctx.fill();ctx.stroke();ctx.beginPath();ctx.moveTo(x+1.5*z,y-6*z);ctx.lineTo(x+2*z,y-9*z);ctx.stroke()}
      continue}
    ctx.strokeStyle=S.id==='noche'?'#c9d6e2':S.tinta;ctx.lineWidth=1.8*sR;ctx.setLineDash([]);
    ctx.beginPath();ctx.moveTo(x-6*sR,y+5*sR);ctx.lineTo(x-6*sR,y-4*sR);ctx.moveTo(x+6*sR,y+5*sR);ctx.lineTo(x+6*sR,y-1*sR);ctx.moveTo(x-8*sR,y-5*sR);ctx.lineTo(x+1*sR,y-6*sR);ctx.moveTo(x-9*sR,y+5*sR);ctx.lineTo(x+9*sR,y+5*sR);ctx.stroke()}
  // marco, rosa, escala y cartela (en las esquinas más vacías)
  const et=etiquetador(),fz=capas.letra==='normal'?1:1.3,F=n=>Math.round(n*fz),AL='px Alegreya,Georgia,serif';
  marcoYCartela(w,S,estilo,et,capas);
  if(!capas.nombres)dibujarManos(w,S,et,F,false);
  // etiquetas, por orden de importancia: lo que nombra el título y el lugar principal nunca se pierden
  if(capas.nombres){
    if(!local)towns.forEach((t,k)=>{const x=px(t.i),y=py(t.i),r=k===0?10:t.tipo==='Capital'?9:t.tipo==='Aldea'||(esc==='pais'&&t.tipo==='Pueblo')?5:7;et.reservar(x-r,y-r,x+r,y+r)});
    for(const c of w.casas)et.reservar(c.x-c.w*.5,c.y-c.w*.5,c.x+c.w*.5,c.y+c.w*.5);
    const enTitulo=n=>!!n&&w.titulo.includes(n);
    const rotRio=(r,forzar)=>{const L0=r.traza||r.path.map(i=>({x:px(i),y:py(i)}));if(L0.length<8)return;const font=`italic ${F(18)}${AL}`;ctx.font=font;try{ctx.letterSpacing='2px'}catch(e){}const wd=ctx.measureText(r.nombre).width;let alt=null;
      for(const f of[.45,.35,.55,.25,.65,.18,.75]){const k=Math.floor(L0.length*f),a=L0[Math.max(0,k-6)],b=L0[Math.min(L0.length-1,k+6)],q=L0[k];if(!q||q.a>.4)continue;
        let ang=Math.atan2(b.y-a.y,b.x-a.x);if(ang>Math.PI/2)ang-=Math.PI;if(ang<-Math.PI/2)ang+=Math.PI;if(Math.abs(ang)>1.25)continue;
        const off=(q.w||3)/2+F(14),cx0=q.x+Math.sin(ang)*off,cy0=q.y-Math.cos(ang)*off,hx=Math.abs(Math.cos(ang))*wd/2+8,hy=Math.abs(Math.sin(ang))*wd/2+F(12);
        const box={x0:cx0-hx,y0:cy0-hy,x1:cx0+hx,y1:cy0+hy};if(box.x0<30||box.y0<30||box.x1>CW-30||box.y1>CH-30)continue;
        if(!alt)alt={cx0,cy0,ang,box};if(!et.libreCaja(box))continue;et.reservar(box.x0,box.y0,box.x1,box.y1);ctx.font=font;textoGirado(r.nombre,cx0,cy0,ang,S.labRio,S.halo,F(4));return}
      if(forzar&&alt){et.reservar(alt.box.x0,alt.box.y0,alt.box.x1,alt.box.y1);ctx.font=font;textoGirado(r.nombre,alt.cx0,alt.cy0,alt.ang,S.labRio,S.halo,F(4))}};
    const rotPueblo=(t,k)=>{const x=px(t.i),y=py(t.i),cap=k===0,capE=t.tipo==='Capital';
      const grande=cap||capE||(esc==='region'&&t.tipo==='Pueblo')||t.tipo==='Ciudad'||(local&&(k===0||t.tipo==='Pueblo'));
      const f=cap?`700 ${F(27)}${AL}`:grande?`700 ${F(21)}${AL}`:`500 ${F(17)}${AL}`;
      const txt=(cap&&!local)?t.nombre.toUpperCase():t.tipo==='Granja'?'Granja '+t.nombre:t.nombre;
      const g=local?Math.max(14,(t.R||10)*.85+8):F(cap?16:grande?12:9),h=F(cap?27:grande?21:17)*.35;
      const offs=[[g,h,'left'],[-g,h,'right'],[0,-g-4,'center'],[0,g+F(20),'center'],[g*.8,-g*.8,'left'],[-g*.8,-g*.8,'right'],[g*.8,g*.8+F(12),'left'],[-g*.8,g*.8+F(12),'right'],[g*1.6,h,'left'],[-g*1.6,h,'right'],[0,-g*1.7,'center'],[0,g*1.7+F(20),'center']];
      const p=et.poner(txt,x,y,f,cap&&!local?3:.5,offs,cap||capE||enTitulo(t.nombre));if(p)texto(txt,p,S.lab,S.halo,F(cap?6:4.5))};
    // 1) lugar principal y río del título
    if(towns[0])rotPueblo(towns[0],0);
    dibujarManos(w,S,et,F,true);
    for(const r of w.riosN)if(enTitulo(r.nombre))rotRio(r,true);
    // 2) reinos y capitales
    if(w.estados)for(const e of w.estados.lista){const txt=e.nombre.toUpperCase();const p=et.poner(txt,px(e.centro),py(e.centro),`700 ${F(24)}${AL}`,F(8),[[0,0,'center'],[0,-34,'center'],[0,34,'center'],[0,-68,'center'],[0,68,'center'],[-80,0,'center'],[80,0,'center']]);if(p)texto(txt,p,S.labEst,S.halo,F(5))}
    towns.forEach((t,k)=>{if(k&&t.tipo==='Capital')rotPueblo(t,k)});
    // 3) mares y lagos grandes
    const rasgo=(f)=>{const x=px(f.i),y=py(f.i);let font,col,halo,ls,txt=f.txt;
      if(f.k==='mar'){font=`italic 500 ${F(34)}${AL}`;col=S.labMar;halo=S.haloMar;ls=8}
      else if(f.k==='agua'){font=`italic ${F(20)}${AL}`;col=S.labRio;halo=S.halo;ls=2}
      else if(f.k==='monte'){font=`700 ${F(17)}${AL}`;col=S.labF;halo=S.halo;ls=5;txt=txt.toUpperCase()}
      else{font=`italic ${F(22)}${AL}`;col=S.labF;halo=S.halo;ls=4}
      const p=et.poner(txt,x,y,font,ls,[[0,0,'center'],[0,-28,'center'],[0,28,'center'],[0,-56,'center'],[0,56,'center'],[-90,0,'center'],[90,0,'center']],enTitulo(f.txt));
      if(p)texto(txt,p,col,halo,F(f.k==='mar'?5:4))};
    for(const f of w.rasgos)if(f.k==='mar'||f.k==='agua')rasgo(f);
    // 4) los demás pueblos, de mayor a menor
    towns.map((t,k)=>[t,k]).filter(([t,k])=>k&&t.tipo!=='Capital').sort((a,b)=>(b[0].pob||0)-(a[0].pob||0)).forEach(([t,k])=>rotPueblo(t,k));
    // 5) lugares especiales (puentes, posadas, pasos de montaña), 6) sierras y comarcas naturales, 7) ruinas, 8) los demás ríos
    for(const e of w.especiales){const g=e.puente?Math.max(18,w.roadPx*2):e.pasoMonte?24:12;const p=et.poner(e.nombre,e.x,e.y,`italic ${F(17)}${AL}`,.5,[[0,-g,'center'],[0,g+F(14),'center'],[g,5,'left'],[-g,5,'right']],enTitulo(e.nombre));if(p)texto(e.nombre,p,S.lab,S.halo,F(4))}
    for(const f of w.rasgos)if(f.k!=='mar'&&f.k!=='agua')rasgo(f);
    for(const r of w.ruinas){const p=et.poner(r.nombre,px(r.i),py(r.i),`italic ${F(16)}${AL}`,.5,[[13,6,'left'],[-13,6,'right'],[0,-14,'center'],[0,F(26),'center']]);if(p)texto(r.nombre,p,S.lab,S.halo,F(4))}
    for(const r of w.riosN)if(!enTitulo(r.nombre))rotRio(r,false);
  }
  try{ctx.letterSpacing='0px'}catch(e){}
  return Math.round(performance.now()-t0);
}
// Hexágonos para viajes por casillas (hexcrawl): unos 90 px de lado a lado; de 1 km en la comarca a 1 día de viaje en el país
const HEX_KM=[1,1.5,2,3,5,8,10,15,20,KM_DIA,60,100];
function hexDe(w){if(!w||w.escena||w.mazmorra||w.ciudad||!w.P)return null;const kp=w.P.km/CW,km=HEX_KM.reduce((a,b)=>Math.abs(b/kp-90)<Math.abs(a/kp-90)?b:a);return{km,ancho:km/w.P.km}}
function dibujarHex(w,S,et){const h=hexDe(w);if(!h)return;const a=h.ancho*CW,R=a/Math.sqrt(3),dx=a,dy=R*1.5;
  ctx.save();ctx.strokeStyle=S.id==='noche'?'rgba(220,235,255,.22)':S.id==='pergamino'?'rgba(58,40,23,.3)':'rgba(20,24,30,.26)';ctx.lineWidth=1.2;ctx.setLineDash([]);ctx.beginPath();
  for(let j=-1,y=0;y<CH+R*2;j++,y=j*dy)for(let i=-1,x=0;x<CW+a;i++,x=i*dx+(j&1?a/2:0)){for(let k=0;k<6;k++){const an=Math.PI/6+k*Math.PI/3,X=x+Math.cos(an)*R,Y=y+Math.sin(an)*R;if(k)ctx.lineTo(X,Y);else ctx.moveTo(X,Y)}ctx.closePath()}
  ctx.stroke();ctx.restore();w.hex=h}
// Lo que no conviene tapar: el lugar principal, pueblos, lugares con nombre (y en escenas, el lugar de la acción)
function puntosDe(w){const L=[];
  if(w.mazmorra){for(const q of w.rooms||[])L.push({x:w.ox+(q.x+q.w/2)*w.cel,y:w.oy+(q.y+q.h/2)*w.cel,p:3})}
  else if(w.escena){for(const e of w.especiales||[])L.push({x:e.x,y:e.y,p:e.paso?8:3});for(const b of w.edif||[])L.push({x:b.x,y:b.y,p:1});if(w.plaza)L.push({x:w.plaza.x,y:w.plaza.y,p:6});if(w.foco)L.push({x:w.foco.x,y:w.foco.y,p:10})}
  else{(w.towns||[]).forEach((t,k)=>L.push({x:px(t.i),y:py(t.i),p:k===0?14:t.tipo==='Capital'?8:t.tipo==='Ciudad'||t.tipo==='Pueblo'?4:2}));for(const e of w.especiales||[])L.push({x:e.x,y:e.y,p:2});for(const r of w.ruinas||[])L.push({x:px(r.i),y:py(r.i),p:2});for(const r of w.rasgos||[])L.push({x:px(r.i),y:py(r.i),p:1});for(const c of w.casas||[])L.push({x:c.x,y:c.y,p:.15})}
  return L}
function marcoYCartela(w,S,estilo,et,capas){
  const marco=!!capas.marco,cartela=capas.cartela!==undefined?!!capas.cartela:marco;
  if(capas.hex&&!w.escena&&!w.mazmorra)dibujarHex(w,S,et);else w.hex=hexDe(w);
  if(!marco&&!cartela)return;
  ctx.setLineDash([]);try{ctx.letterSpacing='0px'}catch(e){}
  if(marco){ctx.strokeStyle=S.marco;ctx.lineWidth=4;ctx.strokeRect(12,12,CW-24,CH-24);ctx.lineWidth=1.2;ctx.strokeRect(21,21,CW-42,CH-42);
    if(estilo==='pergamino'){ctx.lineWidth=1;for(let x=60;x<CW-40;x+=60){ctx.beginPath();ctx.moveTo(x,12);ctx.lineTo(x,21);ctx.moveTo(x,CH-12);ctx.lineTo(x,CH-21);ctx.stroke()}for(let y=60;y<CH-40;y+=60){ctx.beginPath();ctx.moveTo(12,y);ctx.lineTo(21,y);ctx.moveTo(CW-12,y);ctx.lineTo(CW-21,y);ctx.stroke()}}}
  // medidas de cada pieza
  ctx.font='700 40px Alegreya,Georgia,serif';const tw=ctx.measureText(w.titulo).width;ctx.font='italic 18px Alegreya,Georgia,serif';
  const escN=w.mazmorra?'mazmorra':w.escena?nombreEscala(w.P.km):ESCALAS[w.esc];
  const sub=escN.charAt(0).toUpperCase()+escN.slice(1)+' · '+fmtKm(w.P.km)+' de ancho'+(w.hex&&capas.hex?' · hexágono de '+(w.hex.km===KM_DIA?'1 día de viaje':fmtKm(w.hex.km)):'')+(w.cuad?' · cuadrícula de '+w.cuad:''),sw=ctx.measureText(sub).width,bw=Math.max(tw,sw)+64,bh=96;
  const kmpx=w.P.km/CW,obj=CW*.16*kmpx,nice=[.005,.01,.02,.025,.05,.1,.2,.25,.5,1,2,2.5,5,10,20,25,50,100,200,250,500].reduce((a,b)=>Math.abs(b-obj)<Math.abs(a-obj)?b:a),len=nice/kmpx;
  // segunda barra: tiempo de viaje a pie (horas en la comarca, días en región y país)
  let viaje=null;if(!w.escena&&!w.mazmorra){const dias=w.P.km>=60;const op=dias?[.5,1,2,3,5,10,20,30]:[.25,.5,1,2,3,4,6,8];const u=dias?KM_DIA:KM_HORA;
    const v=op.reduce((a,b)=>Math.abs(b*u/kmpx-len)<Math.abs(a*u/kmpx-len)?b:a),lv=v*u/kmpx;if(lv>40&&lv<CW*.4)viaje={len:lv,txt:dias?(v===.5?'½ día':v===1?'1 día':String(v).replace('.5','½')+' días')+' a pie':(v<1?Math.round(v*60)+' min':v===1?'1 hora':v+' horas')+' a pie'}}
  ctx.font='italic 17px Alegreya,Georgia,serif';const ew=Math.max(len+96,viaje?viaje.len+ctx.measureText(viaje.txt).width+44:0),eh=viaje?92:58;
  // esquinas más vacías: primero la cartela, luego la escala y la rosa
  const pts=puntosDe(w),M=40;
  const caja=(c,wd,ht)=>c==='tl'?{x:M,y:M}:c==='tr'?{x:CW-M-wd,y:M}:c==='bl'?{x:M,y:CH-M-ht}:{x:CW-M-wd,y:CH-M-ht};
  const coste=(b,wd,ht)=>{let c=0;for(const q of pts)if(q.x>b.x-30&&q.x<b.x+wd+30&&q.y>b.y-30&&q.y<b.y+ht+30)c+=q.p;
    if(w.E&&!w.escena){let tierra=0,n=0;for(let yy=b.y;yy<b.y+ht;yy+=12)for(let xx=b.x;xx<b.x+wd;xx+=12){const i=Math.min(H-1,Math.floor(yy/SY))*W+Math.min(W-1,Math.floor(xx/SX));n++;if(w.E[i]>=0)tierra++}c+=n?tierra/n*2:0}return c};
  const libres=['tl','tr','bl','br'],elegir=(wd,ht,pref)=>{let b=null,bc=1e9;for(const c of libres){const k=caja(c,wd,ht),v=coste(k,wd,ht)+(pref&&!pref.includes(c)?.6:0);if(v<bc){bc=v;b=c}}libres.splice(libres.indexOf(b),1);return caja(b,wd,ht)};
  if(cartela){const b=elegir(bw,bh,['tl','tr']);
    ctx.fillStyle=S.cartF;ctx.fillRect(b.x,b.y,bw,bh);ctx.strokeStyle=S.cartL;ctx.lineWidth=2;ctx.strokeRect(b.x,b.y,bw,bh);ctx.lineWidth=1;ctx.strokeRect(b.x+6,b.y+6,bw-12,bh-12);
    ctx.textAlign='left';ctx.fillStyle=S.id==='noche'?S.lab:S.marco;ctx.font='700 40px Alegreya,Georgia,serif';ctx.fillText(w.titulo,b.x+32,b.y+52);
    ctx.font='italic 18px Alegreya,Georgia,serif';ctx.fillText(sub,b.x+32,b.y+80);et.reservar(b.x-10,b.y-10,b.x+bw+10,b.y+bh+10)}
  if(marco){const b=elegir(ew,eh,['bl','br']),x0=b.x+14,y0=b.y+36;
    ctx.fillStyle=S.cartF;ctx.fillRect(b.x,b.y,ew,eh);ctx.strokeStyle=S.cartL;ctx.lineWidth=1;ctx.strokeRect(b.x,b.y,ew,eh);
    for(let k=0;k<4;k++){ctx.fillStyle=k%2?S.cartF:S.marco;ctx.fillRect(x0+k*len/4,y0,len/4,7)}ctx.strokeStyle=S.marco;ctx.strokeRect(x0,y0,len,7);
    ctx.font='500 17px "Alegreya Sans",sans-serif';ctx.fillStyle=S.id==='noche'?S.lab:S.marco;ctx.textAlign='left';ctx.fillText('0',x0-4,y0-8);ctx.fillText(fmtKm(nice),x0+len-12,y0-8);
    if(viaje){const y1=y0+34;ctx.strokeStyle=S.marco;ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x0,y1);ctx.lineTo(x0+viaje.len,y1);ctx.moveTo(x0,y1-6);ctx.lineTo(x0,y1+6);ctx.moveTo(x0+viaje.len,y1-6);ctx.lineTo(x0+viaje.len,y1+6);ctx.stroke();
      ctx.font='italic 17px Alegreya,Georgia,serif';ctx.fillText(viaje.txt,x0+viaje.len+10,y1+6)}
    et.reservar(b.x-10,b.y-10,b.x+ew+10,b.y+eh+10);
    const r=elegir(170,170),R=58;rosa(r.x+85,r.y+92,R,S);et.reservar(r.x,r.y,r.x+170,r.y+170)}
}
function rosa(x,y,R,S){const [l,ac,f]=S.rosa;ctx.save();ctx.translate(x,y);ctx.setLineDash([]);
  ctx.beginPath();ctx.arc(0,0,R*.78,0,Math.PI*2);ctx.strokeStyle=l;ctx.lineWidth=1.2;ctx.stroke();ctx.beginPath();ctx.arc(0,0,R*.68,0,Math.PI*2);ctx.stroke();
  for(let k=0;k<8;k++){const a=k*Math.PI/4,big=k%2===0,len=big?R:R*.55,wd=big?R*.16:R*.11;
    for(const s of[-1,1]){ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(Math.cos(a-Math.PI/2)*len,Math.sin(a-Math.PI/2)*len);ctx.lineTo(Math.cos(a-Math.PI/2+s*Math.PI/2)*wd,Math.sin(a-Math.PI/2+s*Math.PI/2)*wd);ctx.closePath();
      ctx.fillStyle=k===0&&s<0?ac:s<0?l:f;ctx.fill();ctx.strokeStyle=l;ctx.lineWidth=1;ctx.stroke()}}
  ctx.font='700 20px Alegreya,Georgia,serif';try{ctx.letterSpacing='0px'}catch(e){}ctx.textAlign='center';ctx.fillStyle=l;ctx.fillText('N',0,-R-8);ctx.restore()}


/* ---------- API del módulo ---------- */
export const VERSION_GENERADOR = '3';
export const NOMBRES_ESTILO = { atlas: 'Atlas vívido', pergamino: 'Pergamino', noche: 'Nocturno' };
export const NOMBRES_AMBIENTE = Object.fromEntries(Object.entries(AMBIENTES).map(([k, a]) => [k, a.n]));
export const generarMapa = (P) => generar(P);
// Dibuja el mundo en el lienzo dado (1920×1080) y devuelve los milisegundos que tardó
export function dibujarMapa(lienzo, mundo, estilo, capas) {
  cv = lienzo; ctx = lienzo.getContext('2d'); registro = capas && Array.isArray(capas.registro) ? capas.registro : null;
  try {
    const ms = dibujar(mundo, estilo, capas);
    if ((mundo.escena || mundo.mazmorra) && mundo.manos && mundo.manos.length) { const fz = capas.letra === 'normal' ? 1 : 1.15; dibujarManos(mundo, estiloAmb(ESTILOS[estilo] || ESTILOS.atlas, mundo.amb), etiquetador(), (n) => Math.round(n * fz), !!capas.nombres); }
    return ms;
  } finally { registro = null; soloDM = false; try { ctx.letterSpacing = '0px'; } catch (e) { /* */ } }
}
// Lugares a mano: lista [{ id, tipo, nombre, x, y (0–1), secreto }] → se dibujan con el mapa
export function ponerManos(mundo, lista) { if (mundo) mundo.manos = (lista || []).map((m) => ({ ...m, x: m.x * CW, y: m.y * CH })); }
export const TIPOS_LUGAR_MANO = Object.fromEntries(Object.entries(TIPOS_MANO).map(([k, t]) => [k, t.n]));
// Nombre sugerido para un lugar puesto a mano, en la lengua del sitio (el pueblo más cercano)
export function nombreLugarMano(mundo, tipo, fx, fy, n) {
  const w = mundo || {}, P = w.P || { seed: 'mano' }, x = fx * W, y = fy * H;
  const cerca = (w.towns || []).filter((t) => t.lenguaK).sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
  const L = LG(cerca ? cerca.lenguaK : ((AMBIENTES[w.amb] || {}).lenguas || ['meridional'])[0]);
  const base = crearNombrador(P.seed, null)(L, 'mano|' + tipo + '|' + zona(x, y) + '|' + (n || 0));
  if (tipo === 'posada') return 'Posada ' + hpick(nombresPosada('', w.amb === 'nordico', w.amb === 'apocaliptico'), P.seed, 'mano|' + zona(x, y) + n);
  return preMano(tipo, w.amb) + base;
}
// Casilla de 1,5 m como fracción del ancho del mapa (solo en parajes)
// Hexágono de viaje (región, país, comarca): { km, ancho } con ancho = lado a lado como fracción del ancho del mapa
export const hexMapa = (mundo) => hexDe(mundo);
export const casillaDe = (mundo) => (mundo && mundo.escena ? (1.5 / mundo.mpp) / CW : null);
// Código del mapa: mdm4;forma;agua;montañas;clima;lluvia;ríos;pueblos;km;estilo;tipo;ambientación;ancla;semilla
export const codigoMapa = (P, estilo) => ['mdm4', P.forma, P.agua, P.mont, P.clima, P.lluvia, P.rios, P.pueblos, P.km, estilo, P.tipo || 'azar', ambDe(P), String(P.ancla || '').replace(/;/g, ' '), P.seed].join(';');
export function leerCodigo(texto) {
  let p = String(texto || '').trim().split(';');
  // mdm1: sin tipo de escena; mdm2: sin ambientación; mdm3: sin ancla; mdm4: forma…estilo;tipo;ambientación;ancla;semilla
  if (p[0] === 'mdm1' && p.length >= 11) p = ['mdm4', ...p.slice(1, 10), 'azar', 'fantasia', '', ...p.slice(10)];
  else if (p[0] === 'mdm2' && p.length >= 12) p = ['mdm4', ...p.slice(1, 11), 'fantasia', '', ...p.slice(11)];
  else if (p[0] === 'mdm3' && p.length >= 13) p = ['mdm4', ...p.slice(1, 12), '', ...p.slice(12)];
  else if (p[0] !== 'mdm4' || p.length < 14) return null;
  const n = (v, d) => (Number.isFinite(+v) ? +v : d);
  return { P: { forma: p[1], agua: n(p[2], 42), mont: n(p[3], 55), clima: n(p[4], 0), lluvia: n(p[5], 0), rios: n(p[6], 50), pueblos: n(p[7], 11), km: n(p[8], 240), tipo: p[10], amb: AMBIENTES[p[11]] ? p[11] : 'fantasia', ancla: p[12] || '', seed: p.slice(13).join(';') }, estilo: ESTILOS[p[9]] ? p[9] : 'atlas' };
}
// «Acercar a este lugar»: parámetros del mapa de la escala de abajo centrado en un lugar del mapa actual.
// Hereda nombre, lengua, tipo, población, río, costa y reino, y ajusta clima, lluvia, montañas y agua a lo que hay allí.
// ref = { t: 'town' | 'esp' | 'ruina', k: índice }
export function acercarA(P, w, ref) {
  if (!w || w.escena || w.mazmorra || w.ciudad) return null;
  const destino = { pais: 'region', region: 'comarca', comarca: 'lugar' }[w.esc]; if (!destino) return null;
  const lista = ref.t === 'town' ? w.towns : ref.t === 'esp' ? w.especiales : ref.t === 'ruina' ? w.ruinas : ref.t === 'mano' ? w.manos : null, it = lista && lista[ref.k];
  if (!it) return null;
  const i = it.i != null ? it.i : Math.min(H - 1, Math.max(0, Math.floor(it.y / SY))) * W + Math.min(W - 1, Math.max(0, Math.floor(it.x / SX)));
  const x = i % W, y = (i / W) | 0, AMB = AMBIENTES[w.amb] || AMBIENTES.fantasia;
  const cerca = it.tipo && w.towns.includes(it) ? it : [...w.towns].sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0] || {};
  const r5 = (v) => clamp(Math.round(v / 5) * 5, -100, 100);
  const junto = (m) => { for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const X = x + k, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H && m[Y * W + X]) return true; } return false; };
  const riv = junto(w.isR) || junto(w.rioM), port = junto(w.ocean), lk = junto(w.lake);
  const rio = riv ? ((w.riosN || []).find((r) => r.path.some((c) => Math.abs(c % W - x) <= 3 && Math.abs(((c / W) | 0) - y) <= 3)) || {}).nombre || '' : '';
  const e = Math.max(0, w.E[i]);
  const base = (n) => String(n).replace(/^.*\s(?:de la|de las|de los|del|de)\s/, '').replace(/^(Fuerte|Montes|Río)\s/, '');
  const km0 = ref.t === 'mano' ? (TIPOS_MANO[it.tipo] ? it.tipo : 'marca') : null, sinPre = (n) => { const p = preMano(km0, w.amb); return p && n.startsWith(p) ? n.slice(p.length) : base(n); };
  const nombre = ref.t === 'mano' ? (km0 === 'aldea' || km0 === 'marca' ? it.nombre : sinPre(it.nombre)) : ref.t === 'town' ? it.nombre : ref.t === 'ruina' ? base(it.nombre) : it.puente || it.pasoMonte ? base(it.nombre) : cerca.nombre || base(it.nombre);
  const reino = w.estados ? (w.estados.lista[w.estados.st[i]] || {}).nombre || '' : '';
  const An = { nombre, lengua: cerca.lenguaK || '', tipo: ref.t === 'town' ? it.tipo : ref.t === 'mano' ? TIPOS_MANO[km0].n : '', pob: ref.t === 'town' ? it.pob : 0, rio, costa: port, reino };
  const Q = { ...P, km: destino === 'region' ? 200 : destino === 'comarca' ? (/^(Ciudad|Capital)$/.test(it.tipo) ? 12 : 8) : 0.144, tipo: 'azar' };
  Q.clima = r5(((w.T[i] - 0.5) / 0.36 - AMB.dCl) * 100);
  Q.lluvia = r5(((w.M[i] - (riv || lk ? 0.25 : 0) - 0.62) / 0.45 - AMB.dLl) * 100);
  Q.mont = e > 0.3 ? 80 : e > 0.18 ? 62 : e > 0.08 ? 45 : 25;
  Q.forma = port ? 'costa' : 'interior';
  Q.rios = riv ? Math.max(P.rios, 60) : Math.min(P.rios, 40);
  Q.agua = lk ? 60 : port ? 38 : Math.min(P.agua, 42);
  if (destino === 'lugar') {
    const t = it.tipo;
    Q.tipo = ref.t === 'mano' ? TIPOS_MANO[km0].esc : ref.t === 'town' ? (t === 'Granja' ? 'granja' : 'aldea') : ref.t === 'ruina' ? (/Portal/.test(t) ? 'fuego' : /Fisura/.test(t) ? 'puente' : /Túmulo|Mina|Osario|Hof|Cráter/.test(t) ? 'mazmorra' : /Santuario|Piedra/.test(t) ? 'claro' : 'ruinas')
      : /Castillo|Fortaleza|Bastión|Fuerte/.test(t) ? 'castillo' : /Puente/.test(t) ? 'puente' : /Molino/.test(t) ? 'vado' : /Posada|Salón|Taberna|Refugio/.test(t) ? 'cruce' : 'azar';
    if (ref.t === 'mano') Q.pueblos = km0 === 'torre' || km0 === 'mago' ? 3 : km0 === 'castillo' || km0 === 'aldea' || km0 === 'forja' ? 16 : P.pueblos;
    if (Q.tipo === 'puente' && w.amb === 'volcanico') Q.rios = Math.max(Q.rios, 60);
    else Q.pueblos = ref.t === 'town' ? (t === 'Aldea' || t === 'Pueblo' || t === 'Ciudad' ? 18 : t === 'Caserío' ? 9 : 6) : P.pueblos;
    if (Q.tipo === 'puente' || Q.tipo === 'vado') Q.rios = Math.max(Q.rios, 45);
  }
  Q.ancla = anclaTexto(An); Q.seed = `${String(P.seed).split(' › ')[0]} › ${it.nombre}`;
  return { P: Q, destino, nombre: it.nombre, mano: ref.t === 'mano' && destino !== 'lugar' ? { tipo: km0, nombre: it.nombre, secreto: !!it.secreto } : null };
}
export { ESTILOS_MAZMORRA, esMazmorra, ESCALAS, escalaDe, nombreEscala, KM_MIN, KM_BASE_ESCENA, vToKm, kmToV, fmtKm, fmtViaje, KM_DIA, KM_HORA, TIPOS_ESCENA, BIOMAS, CW as ANCHO_MAPA, CH as ALTO_MAPA };
