// Configuración de la conexión en vivo (Firebase Realtime Database).
// Si FIREBASE_CONFIG es null, la app funciona en modo de demostración:
// guarda la campaña en este navegador y sincroniza solo las pestañas de este dispositivo.

export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyB70rHXb3y-VSSKpY7jsUk6KWjYC4PEud0',
  authDomain: 'mundo-fracturado.firebaseapp.com',
  databaseURL: 'https://mundo-fracturado-default-rtdb.firebaseio.com',
  projectId: 'mundo-fracturado',
  storageBucket: 'mundo-fracturado.firebasestorage.app',
  messagingSenderId: '946978729367',
  appId: '1:946978729367:web:94d747caab84e2361328d2'
};

// Varias campañas en la misma app: cada una vive en partidas/<id> de la base de datos.
// La campaña se elige con el enlace: …/d-d/?c=<id>  (sin ?c= se ve la lista de campañas).
// Estas aparecen siempre en la lista (las que ya existían antes de tener varias campañas).
export const CAMPANAS_INICIALES = ['mesa', 'la_guarida'];

// Letras minúsculas, números, - y _ (máx. 40). No puede empezar con _ (partidas/_campanas es la lista).
export const idCampanaValido = (c) => /^[a-z0-9][a-z0-9_-]{0,39}$/.test(String(c || ''));

let pedida = null;
try { pedida = new URLSearchParams(location.search).get('c'); } catch (e) { /* sin URL */ }
export const CAMPANA_PEDIDA = pedida;
export const PARTIDA_ID = idCampanaValido(pedida) ? pedida : null;
