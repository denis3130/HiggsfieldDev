// Suoni veri registrati (CC0, da Freesound: elenco e autori in assets/suoni/licenze.json), suonati con Web Audio.
// Il contesto audio parte al primo tocco o tasto (regola dei browser).
const NOMI = ['colpo', 'tonfo', 'vetro', 'tuono', 'vento', 'scossa', 'riser', 'stoffa', 'parata'];
export class Audio {
  constructor(base = 'assets/suoni/') {
    this.base = base; this.buf = {}; this.ctx = null; this.volume = 0.8; this.ultimo = {};
    const sblocca = () => { this.avvia(); removeEventListener('pointerdown', sblocca); removeEventListener('keydown', sblocca); };
    addEventListener('pointerdown', sblocca); addEventListener('keydown', sblocca);
  }
  async avvia() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)(); this.master = this.ctx.createGain(); this.master.gain.value = this.volume; this.master.connect(this.ctx.destination);
      await Promise.all(NOMI.map(async (n) => { try { const r = await fetch(this.base + n + '.mp3'); this.buf[n] = await this.ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* suono mancante: si gioca senza */ } }));
    } catch { this.ctx = null; }
  }
  suona(nome, volume = 1, velocita = 1) {
    if (!this.ctx || !this.buf[nome]) return;
    const ora = this.ctx.currentTime; if (this.ultimo[nome] && ora - this.ultimo[nome] < 0.03) return; this.ultimo[nome] = ora;
    const s = this.ctx.createBufferSource(); s.buffer = this.buf[nome]; s.playbackRate.value = velocita;
    const g = this.ctx.createGain(); g.gain.value = volume; s.connect(g); g.connect(this.master); s.start();
  }
}
