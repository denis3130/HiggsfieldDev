// I suoni del gioco nuovo: stessa orchestra della valle, ma chi decide cosa suonare e' il Sistema. Dentro i varchi le pareti rimandano l'eco.
import { Audio } from '../audio.js';
import { luogoIn } from '../mondo/mappa.js';

const lim = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), BRANI = { quiete: 'ninna', cripta: 'cripta' };

// il motore dei suoni guarda il gioco da qui
const occhi = (g) => { const niente = { attivo: false }, serena = { attiva: false }, terra = { inAria: false }, vuota = { lista: [] }, s = { get ora() { return g.valle?.ora ?? 17.6; }, storia: { quiete: true } }, vista = { get cam() { return g.camera?.cam; } }; return { boss: niente, volo: terra, selv: vuota, s, vista, mondo: { cielo: { get notte() { const h = g.valle?.ora ?? 12; return h > 20.4 || h < 5; } } }, get lotta() { return g.inLotta ? { attiva: true } : serena; }, get eroe() { return g.eroe; }, get stato() { return g.scena === 'titolo' ? 'titolo' : 'gioca'; }, get zona() { const p = g.eroe?.pos; return p && g.luogo === g.valle ? luogoIn(p.x, p.z) : null; }, get oraTitolo() { return g.valle?.ora; } }; };

export class Suono extends Audio {
  constructor(g) { super(occhi(g)); this.g = g; this.primo = 'occhio'; this.pronta = 'caccia'; }   // pronta: la musica di lotta, sempre gia' in memoria
  posto() {
    const g = this.g; if (g.scena === 'titolo') return 'occhio'; if (g.brano) return BRANI[g.brano] || g.brano; if (g.inLotta) { const b = g.nemici.find((n) => n.boss && n.desto && !n.morto); return b ? 'guardiano' : 'caccia'; } if (g.luogo !== g.valle) return 'cripta'; const z = this.G.zona; if (z) this.ultimoPosto = z; return this.G.mondo.cielo.notte ? 'notte' : this.ultimoPosto === 'cerchio' ? 'altopiano' : this.ultimoPosto;
  }
  intorno() {
    const g = this.g, q = this.q; if (g.luogo === g.valle) return super.intorno(); q.giorno = q.notte = q.pioggia = q.cascata = q.su = 0; q.bosco = 1; q.balze = q.alto = q.cerchio = false; q.volo = 0.24; const E = g.eroe.pos; q.acqua = 0.10; let d = 1e9; for (const b of g.luogo.fuochi || []) d = Math.min(d, Math.hypot(b.x - E.x, b.z - E.z)); q.fuoco = d > 60 ? 0 : 0.75 / (1 + (d / 5) ** 2);
  }
  canti() { if (this.g.luogo === this.g.valle) super.canti(); else this.tC = 4; }
  // l'eco delle pareti: una stanza grande di pietra, fatta di riflessi sempre piu' deboli e scuri
  sblocca() {
    super.sblocca(); const c = this.ctx; if (!c || this.riv) return; const n = Math.floor(c.sampleRate * 2.1), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const d = b.getChannelData(k); let y = 0; for (let i = 0; i < n; i++) { const t = i / n, a = 0.5 - 0.44 * t; y += ((Math.random() * 2 - 1) - y) * a; d[i] = y * (1 - t) ** 3.2 * (i < 500 ? i / 500 : 1); } for (const [ms, v] of [[17, 0.5], [29, 0.42], [41, 0.35], [59, 0.28], [83, 0.2]]) d[Math.floor(c.sampleRate * (ms + k * 3.1) / 1000)] += v; }
    const v = this.riv = c.createConvolver(); v.buffer = b; this.gRiv = c.createGain(); this.gRiv.gain.value = 0; this.gEff.connect(this.gRiv); this.gRiv.connect(v); v.connect(this.tutto);
  }
  aggiorna(dt) {
    super.aggiorna(dt); const c = this.ctx, g = this.g; if (!c || c.state !== 'running' || !this.gRiv) return; const dentro = g.luogo !== g.valle && g.scena !== 'titolo' ? 0.34 : 0; if (dentro !== this.dentro) { this.dentro = dentro; this.dolce(this.gRiv.gain, dentro, 0.4); }
    // quando il tempo rallenta la musica finisce sott'acqua
    const lento = !this.menu && lim(g.kTutti * g.kLoro) < 0.6; if (lento !== this.lento) { this.lento = lento; this.dolce(this.fMus.frequency, lento ? 520 : this.menu ? 620 : 20000, lento ? 0.03 : 0.25); }
  }
}
