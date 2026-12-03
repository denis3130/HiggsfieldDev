// Ingresso del pacchetto «arene di Cieli in frantumi per Voidrise»: costruisci.mjs lo unisce con js/arene.js e i sette
// moduli delle arene in un file solo (pacchetto/arene_cieli.js), che si carica con un <script> normale dopo three.min.js
// (r128) e mette nella pagina l'oggetto globale VoidriseArene. L'ordine degli import è l'ordine di elenco.
import { ARENE, creaArena, aspettaArena } from '../js/arene.js';
import { THREE } from '../js/stile.js';
import '../js/arene_tetti_saline.js';
import '../js/arene_cascata_rovine.js';
import '../js/arene_deserto_foresta.js';
import '../js/arene_montagne_lanterne.js';
import '../js/arene_caldera_faro.js';
import '../js/arene_neon_abisso.js';
import '../js/arene_cielo_giardino.js';

export const versione = '__VERSIONE__';

/**
 * Le arene nell'ordine del menu: [{ id, nome, descrizione, coloreTema, miniatura }]. miniatura = indirizzo di
 * miniature/<id>.webp accanto al pacchetto (480x300, la camera di Voidrise a 8 m), per le carte del menu.
 */
/* global __VR_CARTELLA__, __VR_RISOLVI__ */
export const elenco = ARENE.map(({ id, nome, descrizione, coloreTema }) => ({
  id, nome, descrizione, coloreTema,
  miniatura: __VR_RISOLVI__(new URL('miniature/' + id + '.webp', __VR_CARTELLA__).href),
}));

/**
 * Crea un'arena. Coordinate in metri come in Voidrise: suolo y = 0, lottatori sul piano z = 0, camera verso -z.
 * Restituisce { id, gruppo, nebbia, sfondo, sfondoHex, luci, pronta, aggiorna(dt, t), impatto(x, y, forza),
 * azzeraImpatti(), dispose() }.
 * - gruppo: da aggiungere alla scena. Le luci dell'arena (per i lottatori) NON sono dentro: sono in `luci`.
 * - nebbia: THREE.Fog da mettere in scene.fog (o null). sfondoHex: colore di pulizia (numero) finché i dipinti arrivano.
 * - pronta: Promise che si risolve quando tutte le immagini dell'arena sono arrivate.
 * - aggiorna(dt, t): a ogni disegno; dt in secondi, t tempo totale in secondi.
 * - impatto(x, y, forza): crepe nell'aria dietro i lottatori, polvere e detriti dove cade chi perde (forza 0..1,
 *   x e y in metri; il K.O. di Cieli usa x del perdente, y + 0,8, forza 1). azzeraImpatti(): via tutto, a ogni partita nuova.
 */
export function crea(id) {
  const a = creaArena(id);
  const luci = [];
  a.gruppo.traverse((o) => { if (o.isLight) luci.push(o); });
  for (const l of luci) l.parent.remove(l);
  let sfondoHex = null;
  if (a.sfondo && a.sfondo.isColor) sfondoHex = a.sfondo.getHex();   // in sRGB, come lo mostra r160
  RADICI.add(a.gruppo);
  return { ...a, luci, sfondoHex, dispose() { RADICI.delete(a.gruppo); a.dispose(); } };
}

/** Aspetta che i dipinti dell'arena siano arrivati (al massimo `ms` millisecondi). */
export function aspetta(arena, ms = 12000) { return aspettaArena(arena, ms); }

// ---- ordine dei pezzi trasparenti, come in r160 ----
// A pari renderOrder three disegna i trasparenti dal più lontano al più vicino. r128 misura la distanza dall'origine
// dell'oggetto, r160 dal centro della sua forma: tanti pezzi delle arene hanno l'origine in (0, 0, 0) e la forma
// lontana, quindi con la misura di r128 l'ordine cambia, e dove due veli trasparenti si sovrappongono il colore viene
// diverso (la foschia in fondo alla strada di Neon). Questo confronto rifà la misura di r160 per i pezzi delle arene e
// lascia quella di r128 per tutto il resto (gli oggetti di Voidrise restano nell'ordine di prima).
// Uso, una volta sola dopo aver creato renderer e camera:  renderer.setTransparentSort(VoidriseArene.ordineTrasparenti(camera))
const RADICI = new Set();          // i gruppi delle arene vive
const DI_ARENA = new WeakMap();    // oggetto → sta dentro un'arena?
function diArena(o) {
  let r = DI_ARENA.get(o);
  if (r === undefined) {
    r = false;
    for (let p = o; p; p = p.parent) if (RADICI.has(p)) { r = true; break; }
    if (r) DI_ARENA.set(o, r);     // il «no» non si ricorda: un oggetto può entrare in un'arena dopo
  }
  return r;
}
// InstancedMesh: r160 usa la sfera che contiene tutte le copie, calcolata la prima volta che la disegna
const SFERE = new WeakMap();
function unisci(s, t, d) {         // Sphere.union di r160 (r128 non sa partire da una sfera vuota)
  if (t.radius < 0) return;
  if (s.radius < 0) { s.copy(t); return; }
  if (s.center.equals(t.center)) { s.radius = Math.max(s.radius, t.radius); return; }
  d.subVectors(t.center, s.center).setLength(t.radius);
  for (const k of [1, -1]) {
    const q = t.center.clone().addScaledVector(d, k), v = q.sub(s.center), l2 = v.lengthSq();
    if (l2 > s.radius * s.radius) { const l = Math.sqrt(l2), m = 0.5 * (l - s.radius); s.center.addScaledVector(v, m / l); s.radius += m; }
  }
}
function centroForma(o) {
  const g = o.geometry;
  if (g.boundingSphere === null) g.computeBoundingSphere();
  if (!o.isInstancedMesh) return g.boundingSphere.center;
  let s = SFERE.get(o);
  if (!s) {
    s = new THREE.Sphere(new THREE.Vector3(), -1);
    const m = new THREE.Matrix4(), t = new THREE.Sphere(), d = new THREE.Vector3();
    for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); unisci(s, t.copy(g.boundingSphere).applyMatrix4(m), d); }
    SFERE.set(o, s);
  }
  return s.center;
}
export function ordineTrasparenti(camera) {
  const ps = new THREE.Matrix4(), v = new THREE.Vector3();
  const z = (it) => {
    const o = it.object;
    if (!o || o.isSprite || !o.geometry || !diArena(o)) return it.z;
    ps.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    return v.copy(centroForma(o)).applyMatrix4(o.matrixWorld).applyMatrix4(ps).z;
  };
  return (a, b) => {                // le stesse chiavi di three (reversePainterSortStable)
    if (a.groupOrder !== b.groupOrder) return a.groupOrder - b.groupOrder;
    if (a.renderOrder !== b.renderOrder) return a.renderOrder - b.renderOrder;
    const za = z(a), zb = z(b);
    if (za !== zb) return zb - za;
    return a.id - b.id;
  };
}
