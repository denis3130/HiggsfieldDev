// Le voci e i passi dell'orda. Ogni zombie ha una bocca sola e un tono suo, si lamenta ogni tanto secondo quello che fa, e si fa sentire quando ti arriva alle spalle.
//   const voci = new Voci(suono);     a ogni fotogramma, dopo suono.ascolta(…):  voci.aggiorna(dt, partita.zombie);
//   voci.di(z, 'muore');              agli eventi della partita: 'attacca', 'colpito', 'muore' (il nome del suono senza «z_» e senza il sesso)
//   voci.taci(z);                     si interrompe di colpo: chi muore colpito in testa non grida
//   orda.evento = (id, nome) => voci.evento(id, nome);     passi, mani e tonfi, nel momento giusto dell'animazione
const OGNI = { arriva: [2.5, 7], strappa: [2, 5], scavalca: [1.5, 3], insegue: [1.8, 5] };   // secondi di silenzio fra un lamento e l'altro
const CONTA = { muore: 3, colpito: 2, attacca: 2 };        // un verso copre quello di prima solo se conta almeno quanto lui; i lamenti contano 1
const INSIEME = 5, VICINO = 4;                             // quante bocche insieme · a meno di questi metri si parla comunque
const PASSI = { massimo: 4, ogni: 14, oltre: 14 };         // passi: quanti di fila, quanti al secondo, fino a che distanza; quando sono troppi restano i più vicini

const tra = ([a, b]) => a + (b - a) * Math.random();

export class Voci {
  constructor(suono) { this.suono = suono; this.schede = new Map(); this.passi = 0; }

  scheda(z) {
    let s = this.schede.get(z.id); if (!s) this.schede.set(z.id, s = { tono: (z.tipo === 'primario' ? .8 : 1) * (.9 + .2 * (z.id * .618 % 1)), t: tra([.2, 2.5]), zitto: 9, voce: null, conta: 0 });
    s.z = z; return s;
  }

  di(z, cosa, vol = 1) {
    const s = this.scheda(z), conta = CONTA[cosa] ?? 1; if (s.voce && !s.voce.finita && s.conta > conta) return;
    s.voce = this.suono.suona(`z_${cosa}_${z.sesso}`, { p: () => [z.x, z.y + (z.striscia ? .35 : 1.5), z.z], chi: z.id, tono: s.tono, vol }); s.conta = conta; s.zitto = 0;
  }

  taci(z) { this.scheda(z).voce?.ferma(.06); }

  aggiorna(dt, zombie) {
    const { posto, yaw } = this.suono, parla = s => s.voce && !s.voce.finita; this.passi = Math.min(PASSI.massimo, this.passi + dt * PASSI.ogni);
    const S = zombie.map(z => this.scheda(z)), vivi = S.filter(s => OGNI[s.z.stato]); let bocche = S.filter(parla).length;
    for (const s of vivi) {
      const { z } = s, dx = z.x - posto[0], dz = z.z - posto[2], d = Math.hypot(dx, dz), alleSpalle = z.stato === 'insegue' && d < VICINO && dx * Math.sin(yaw) + dz * Math.cos(yaw) > .4 * d;
      if (parla(s)) continue; s.zitto += dt; s.t -= dt; if (s.t > 0 && !(alleSpalle && s.zitto > 1.3)) continue;
      if (bocche >= INSIEME && d > VICINO) { s.t = tra([.3, 1.2]); continue; }
      this.di(z, lamento(z)); s.t = tra(OGNI[z.stato]) * Math.max(1, vivi.length / 8); bocche++;
    }
    if (this.schede.size > S.length) { const ci = new Set(S); for (const [id, s] of this.schede) if (!ci.has(s)) this.schede.delete(id); }
  }

  evento(id, nome) {
    const s = this.schede.get(id); if (!s) return; const { z } = s, { suono } = this, d = Math.hypot(z.x - suono.posto[0], z.z - suono.posto[2]), p = y => [z.x, z.y + y, z.z];
    if (nome.startsWith('piede')) {
      if (d > PASSI.oltre || this.passi < d / PASSI.oltre * PASSI.massimo) return; this.passi--;
      suono.suona('z_passo', { p: p(.05), vol: z.passo === 'corsa' ? 2 : 1.2 }); // chi corre si sente arrivare
    } else if (nome.startsWith('mano_')) suono.suona('stoffa', { p: p(.05), vol: 2.5, tono: .8 });
    else if (nome === 'mani' || nome === 'afferra') suono.suona('impatto_legno', { p: p(1.1), vol: .3, tono: .75 });
    else if (nome === 'colpo') suono.suona('coltello_fendente', { p: p(1.3), vol: .6, tono: .72 });
    else if (nome === 'tonfo') suono.suona('z_corpo_a_terra', { p: p(.1), vol: .7 });
  }
}

// Che lamento fare: chi corre grida, chi cammina geme, chi aspetta mugugna.
function lamento(z) {
  if (z.striscia || z.velocita < .12 && z.stato !== 'strappa') return 'fermo';
  const rabbia = z.stato === 'strappa' ? .5 : z.stato !== 'insegue' ? 0 : { corsa: .8, medio: .5 }[z.passo] ?? .2; return Math.random() < rabbia ? 'insegue' : 'cammina';
}
