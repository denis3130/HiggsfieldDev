// I piccoli rumori che fanno paura: neon che crepitano quando sfarfallano davvero, gocce nei lavandini, monitor che battono da soli quando torna la corrente,
// lamenti da fuori quando c'è troppo silenzio, il fiato corto dopo una corsa.
//   const a = new Atmosfera({ suono, luci, mappa, verso });  a.riparti();  a.aggiorna(dt, partita);     verso(id) = direzione (x, 0, z) dalla finestra verso dentro
const tra = (a, b) => a + Math.random() * (b - a), uno = v => v[Math.floor(Math.random() * v.length)], limita = (x, a, b) => Math.min(b, Math.max(a, x));

export class Atmosfera {
  constructor({ suono, luci, mappa, verso }) {
    const di = (...nomi) => mappa.arredi.filter(a => nomi.includes(a.modello)).map(a => ({ x: a.x, z: a.z }));
    Object.assign(this, { suono, luci, verso, monitor: di('monitor_parametri'), acqua: di('lavandino', 'tubi_valvole'), finestre: mappa.aperture.filter(a => a.id.startsWith('e_')) });
    // ogni gruppo di neon della luce calcolata ha una lampada sola con quel difetto: il crepitio viene da lì
    this.neon = Object.entries(luci.stanze || {}).flatMap(([id, s]) => (s.neon || []).map(n => ({ n, l: mappa.luci.find(l => l.stanza === id && l.sf > 0 && Math.abs(l.sf - n.sf) < .011), t: -9 }))).filter(x => x.l);
    this.riparti();
  }
  riparti() { this.t = 0; this.tGoccia = 3; this.tBip = 0; this.tLamento = tra(5, 9); this.tFiato = 0; this.sforzo = 0; this.rotti = new Set(); for (const x of this.neon) x.t = -9; }

  aggiorna(dt, P) {
    const S = this.suono, g = P.giocatore, t = this.t += dt, vicini = (v, r) => v.filter(a => Math.hypot(a.x - g.x, a.z - g.z) < r);
    for (const x of this.neon) if (x.n.scatto) { x.n.scatto = false; if (t - x.t > 3.2 && Math.hypot(x.l.x - g.x, x.l.z - g.z) < 13) { x.t = t; S.suona('neon_sfarfallio', { p: [x.l.x, 2.8, x.l.z], vol: tra(.7, 1.1), tono: tra(.94, 1.06) }); } }
    // fiato: si accumula correndo e ci mette qualche secondo a passare
    this.sforzo = limita(this.sforzo + (g.corre ? dt / 3.2 : -dt / 4.5), 0, 1);
    if (this.sforzo > .4 && t > this.tFiato) { S.suona('respiro_corsa', { vol: .45 + .75 * this.sforzo, tono: tra(.97, 1.03) }); this.tFiato = t + 2.35 - .95 * this.sforzo; }
    if (t > this.tGoccia) { const a = uno(vicini(this.acqua, 11)); if (a) S.suona('goccia', { p: [a.x, .7, a.z], vol: tra(.6, 1), tono: tra(.92, 1.08) }); this.tGoccia = t + tra(1.1, 4.2); }
    if (P.corrente && t > this.tBip) { const a = vicini(this.monitor, 8).sort((a, b) => Math.hypot(a.x - g.x, a.z - g.z) - Math.hypot(b.x - g.x, b.z - g.z))[0]; if (a) S.suona('monitor_bip', { p: [a.x, 1.4, a.z], vol: .5 }); this.tBip = t + 1.3; }
    if (t > this.tLamento) { // solo quando non c'è nessuno vicino: se no parlano già loro
      const f = uno(vicini(this.finestre, 24).filter(a => Math.hypot(a.x - g.x, a.z - g.z) > 3.5));
      if (f && !P.zombie.some(z => z.stato !== 'cade' && Math.hypot(z.x - g.x, z.z - g.z) < 9)) { const v = this.verso(f.id); S.suona(`z_fermo_${Math.random() < .6 ? 'm' : 'f'}`, { p: [f.x - v[0] * 3, 1.5, f.z - v[2] * 3], vol: tra(1, 1.5), tono: tra(.88, 1) }); }
      this.tLamento = t + tra(6, 15);
    }
  }

  // l'ultima asse che cede si porta via anche il vetro, una volta sola per finestra
  aperta(id, p) { if (this.rotti.has(id)) return; this.rotti.add(id); this.suono.suona('vetro_rotto', { p, vol: .8, ritardo: .06 }); }
}
