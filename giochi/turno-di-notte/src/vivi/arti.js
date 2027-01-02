// Spalla, gomito, polso e dita delle persone vive: dato dove sta la mano e come è girata, il braccio la raggiunge piegandosi come un braccio vero.
// Una mano si dice con: p (polso), f (verso delle nocche), n (dorso). Tutto nel riferimento del personaggio: guarda verso +z, la sua sinistra è +x.
import * as THREE from '../../lib/three/three.module.js';

const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), M = new THREE.Matrix4();
const S = V(), T = V(), E = V(), d = V(), u = V(), h = V(), d1 = V(), d2 = V(), v = V(), w = V(), qU = Q(), qF = Q(), qH = Q(), q = Q(), r = Q(), D = Q(), A = Q();

// terna con Y lungo `y` e X lungo `x` (raddrizzato)
export function terna(y, x, out = Q()) { const X = v.copy(x).addScaledVector(y, -x.dot(y)).normalize(), Z = w.crossVectors(X, y); return out.setFromRotationMatrix(M.makeBasis(X, y, Z)); }
// terna di una mano: nocche, dorso
export function ternaMano(f, n, out = Q()) { const N = v.copy(n).addScaledVector(f, -n.dot(f)).normalize(), C = w.crossVectors(f, N); return out.setFromRotationMatrix(M.makeBasis(f, N, C)); }

export class Arti {
  constructor(sch) {
    const { indice: i, W0, P0 } = sch, p = n => V().fromArray(P0, i[`Bip01 ${n}`] * 3), g = n => Q().fromArray(W0, i[`Bip01 ${n}`] * 4); this.t = sch.t;
    this.lati = ['L', 'R'].map(l => {
      const s = p(`${l} UpperArm`), e = p(`${l} Forearm`), m = p(`${l} Hand`), a = e.clone().sub(s), b = m.clone().sub(e), cerniera = V().crossVectors(a, b).normalize(), L1 = a.length(), L2 = b.length(); a.normalize(); b.normalize();
      const f = p(`${l} Finger2`).sub(m), largo = f.length(); f.normalize(); const pollice = p(`${l} Finger1`).sub(p(`${l} Finger4`)); pollice.addScaledVector(f, -pollice.dot(f)).normalize(); const n = l === 'R' ? V().crossVectors(f, pollice) : V().crossVectors(pollice, f);
      const inv = q => q.clone().invert(); // riposo → quello che serve: orientamento dell'osso dentro la sua terna
      return { l, destra: l === 'R', segno: l === 'R' ? -1 : 1, iS: i[`Bip01 ${l} UpperArm`], iG: i[`Bip01 ${l} Forearm`], iM: i[`Bip01 ${l} Hand`], L1, L2, largo, braccio: inv(terna(a, cerniera)).multiply(g(`${l} UpperArm`)), avambraccio: inv(terna(b, cerniera)).multiply(g(`${l} Forearm`)), mano: inv(ternaMano(f, n)).multiply(g(`${l} Hand`)),
        neutra: inv(g(`${l} Forearm`)).multiply(g(`${l} Hand`)), R0: inv(ternaMano(f, n)),
        dita: [0, 1, 2, 3, 4].map(k => { const a = `${l} Finger${k}`, b = `${a}1`; return { i0: i[`Bip01 ${a}`], i1: i[`Bip01 ${b}`], e: p(b).sub(p(a)).normalize(), q0: g(a), q1: g(b) }; }) };
    });
  }

  // Come sta adesso la mano del lato `l` (0 sinistra, 1 destra): { p, f, n, q }
  mano(W, P, l, out) { const k = this.lati[l]; out.p.fromArray(P, k.iM * 3); out.q.fromArray(W, k.iM * 4).multiply(q.copy(k.mano).invert()); return out; } // q: terna della mano

  // Porta la mano in (p, terna). `polo`: da che parte sta il gomito; `k`: quanto (0 = com'era nella registrazione).
  raggiungi(W, P, l, p, tm, polo, k = 1) {
    const o = this.lati[l], { iS, iG, iM, L1, L2 } = o; if (k <= 0) return;
    S.fromArray(P, iS * 3); T.copy(p); d.subVectors(T, S); let D0 = d.length(); d.divideScalar(D0 || 1); const max = (L1 + L2) * .992, min = Math.abs(L1 - L2) + .07;
    if (D0 > max) { const s = Math.min(D0 - max, .055); S.addScaledVector(d, s * k); D0 -= s; if (D0 > max) { T.copy(S).addScaledVector(d, max); D0 = max; } } else if (D0 < min) { T.copy(S).addScaledVector(d, min); D0 = min; } // la spalla si allunga un po' per arrivarci
    const x = (L1 * L1 - L2 * L2 + D0 * D0) / (2 * D0), alto = Math.sqrt(Math.max(0, L1 * L1 - x * x)); u.copy(polo).addScaledVector(d, -polo.dot(d)).normalize(); E.copy(S).addScaledVector(d, x).addScaledVector(u, alto);
    d1.subVectors(E, S).normalize(); d2.subVectors(T, E).normalize(); h.crossVectors(d1, d2); if (h.lengthSq() < 1e-5) h.crossVectors(u, d); h.normalize();
    terna(d1, h, qU).multiply(o.braccio); terna(d2, h, qF).multiply(o.avambraccio); qH.copy(tm).multiply(o.mano);
    // il polso gira: metà della torsione la fa l'avambraccio
    q.copy(qF).multiply(o.neutra).invert().premultiply(qH); let t = 2 * Math.atan2(q.x * d2.x + q.y * d2.y + q.z * d2.z, q.w); if (t > Math.PI) t -= 2 * Math.PI; else if (t < -Math.PI) t += 2 * Math.PI; qF.premultiply(r.setFromAxisAngle(d2, t * .55));
    const metti = (i, y) => { if (k < 1) y.slerp(q.fromArray(W, i * 4), 1 - k); y.toArray(W, i * 4); }; metti(iS, qU); metti(iG, qF); metti(iM, qH); S.toArray(P, iS * 3); this.segue(W, P, iS, iG); this.segue(W, P, iG, iM);
  }

  // posizione di un osso dal suo padre
  segue(W, P, padre, osso) { v.fromArray(this.t, osso * 3).applyQuaternion(q.fromArray(W, padre * 4)).add(w.fromArray(P, padre * 3)).toArray(P, osso * 3); }

  // Chiude le dita: `dita` = per ognuno il verso delle due parti, [lungo f, lungo n, verso il pollice]. Con `k` < 1 a metà strada con quelle della registrazione.
  stringi(W, P, l, dita, k = 1) {
    const o = this.lati[l]; if (!dita || k <= 0) { this.seguono(W, P, l); return; } this.mano(W, P, l, MANO); const tm = MANO.q; D.copy(tm).multiply(o.R0);
    const verso = ([a, b, c]) => d.set(a, b, o.destra ? -c : c).normalize().applyQuaternion(tm); // terza colonna = nocche × dorso: a sinistra è dalla parte del pollice, a destra al contrario
    o.dita.forEach((x, n) => {
      const [a, b] = dita[n]; verso(a); u.copy(x.e).applyQuaternion(D); A.setFromUnitVectors(u, d).multiply(D); q.copy(A).multiply(x.q0); if (k < 1) q.slerp(r.fromArray(W, x.i0 * 4), 1 - k); q.toArray(W, x.i0 * 4);
      u.copy(x.e).applyQuaternion(A); verso(b); q.setFromUnitVectors(u, d).multiply(A).multiply(x.q1); if (k < 1) q.slerp(r.fromArray(W, x.i1 * 4), 1 - k); q.toArray(W, x.i1 * 4);
    }); this.seguono(W, P, l);
  }
  seguono(W, P, l) { const o = this.lati[l]; for (const x of o.dita) { this.segue(W, P, o.iM, x.i0); this.segue(W, P, x.i0, x.i1); } }
}
const MANO = { p: V(), q: Q() };
