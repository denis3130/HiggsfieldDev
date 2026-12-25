// La valle come "luogo" del gioco: stesse domande di un varco (quanto e' alto il terreno, cosa c'e' in mezzo), risposte sue.
import * as THREE from '../../vendor/three.module.min.js';
import { creaMondo } from '../mondo/mondo.js';
import { altezza } from '../mondo/mappa.js';
export async function creaValle(motore, passo) {
  const scena = new THREE.Scene(), W = await creaMondo(scena, motore, passo);
  return {
    id: 'valle', scena, W, sasso: '#8a7a64', polvere: '#c9b490', aperta: true, ora: 17.6, pioggia: 0.05,
    base: (x, z) => W.base(x, z), libera: (p, r) => !!W.ost.risolvi(p, r, altezza(p.x, p.z)),
    // la camera: il terreno la alza, gli alberi no
    vista: () => 1, vede: (a, b) => { const o = W.ost.raggio(a, b, 0.16), t = typeof o === 'number' ? o : o?.t ?? o?.[0] ?? 1; return W.ost.risolvi({ x: b.x, z: b.z }, 0.35, b.y - 0.5) ? 0 : t; }, velato: (a, b) => W.ost.velato(a, b), terreno: (x, z) => Math.max(altezza(x, z), 0),
    entra() {}, esci() {},
    aggiorna(dt, cam, centro) { W.cielo.aggiorna(this.ora, this.pioggia, motore.post.uniforms); W.aggiorna(dt, cam, centro); },
  };
}
