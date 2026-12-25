// La luce del gioco e' la scheda video. Ogni tanto si ferma (il driver riparte, la memoria e' piena, il computer si risveglia): il browser butta via
// l'immagine e la tela resta BIANCA mentre il gioco sotto continua. Qui: la partita si congela, si copre la tela, la luce si riaccende sul posto
// (stessa tela se il browser la ridà, altrimenti una nuova) un gradino piu' leggera, e il gradino che ha retto si ricorda per la volta dopo.
const CHIAVE = 'niumon-luce', V = 1, NOMI = ['bassa', 'media', 'alta', 'ultra'], aspetta = (ms) => new Promise((ok) => setTimeout(ok, ms));
const leggi = () => { try { const m = JSON.parse(localStorage.getItem(CHIAVE)); return m?.v === V ? m : {}; } catch { return {}; } };

export const luce = {
  m: leggi(), pc: !matchMedia('(pointer: coarse)').matches, nato: performance.now(), G: null, lavora: false, buono: 0,
  _salva() { try { localStorage.setItem(CHIAVE, JSON.stringify({ ...this.m, v: V })); } catch { /* senza memoria si riparte prudenti ogni volta */ } },

  // da che gradino si parte: prudenti la prima volta. Su un PC si sale a "alta" dopo una partita filata liscia
  partenza() { return Math.min(this.m.tetto ?? 2, this.pc && this.m.bene ? 2 : 1); },
  recente() { const p = this.m.perse; return !!p?.length && Date.now() - p[p.length - 1] < 3e5; },
  // una riga da leggere (o fotografare): scheda, gradino, quante volte si e' fermata e dove
  riga() { const m = this.m, q = this.G ? NOMI[this.G.dettaglio] : ''; return [m.scheda || 'scheda sconosciuta', q, m.quante ? `luce persa ${m.quante === 1 ? 'una volta' : m.quante + ' volte'} (${m.ultima})` : ''].filter(Boolean).join(' · '); },

  guarda(G) {
    this.G = G; if (!this.m.v) { G.s.p.opz.qualita = 'auto'; this.m.v = V; this._salva(); } const M = G.motore; M.suPersa = () => this._persa(); M.suTornata = () => { this.tornata = true; };
    try { const g = M.r.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'), s = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); this.m.scheda = (s.match(/ANGLE \([^,]*, (.*)\)/)?.[1] || s).replace(/ \(0x[0-9A-Fa-f]+\)| vs_\S+| ps_\S+|, D3D11.*$/g, '').slice(0, 80); } catch { /* non lo dice: pazienza */ }
    // due minuti di gioco vero, svelto e senza intoppi: la prossima volta si prova un gradino in piu'
    setInterval(() => { if (document.hidden || M.perso || G.scena === 'titolo' || this.m.bene || G.fps < 50) return; this.buono += 5; if (this.buono >= 120) { this.m.bene = 1; this._salva(); } }, 5000);
  },

  _conta() { const G = this.G, m = this.m, q = G.dettaglio, ora = Date.now(); m.perse = [...(m.perse || []).filter((x) => ora - x < 3e5), ora]; m.quante = (m.quante || 0) + 1; m.tetto = Math.max(0, Math.min(m.tetto ?? 3, q) - 1); m.bene = 0; m.ultima = `${NOMI[q]}, dopo ${Math.round((performance.now() - this.nato) / 1000)} s`; if (G.s) G.s.p.opz.qualita = 'auto'; this._salva(); },
  _copri(testo) {
    const e = document.createElement('div'); e.id = 'carica'; e.className = 'luce'; e.setAttribute('role', 'status'); const p = document.createElement('p'), s = document.createElement('small'); p.textContent = testo; e.append(p, s); document.body.append(e);
    return { di: (t) => { p.textContent = t; }, riga: () => { s.textContent = this.riga(); }, chiedi: (t) => new Promise((ok) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { b.remove(); ok(); }; e.append(b); b.focus(); }), via: async () => { e.classList.add('via'); await aspetta(500); e.remove(); } };
  },
  // una tela nuova al posto di quella spenta. La vecchia resta sopra, invisibile: e' lei che sente il mouse e le dita
  _telaNuova() { const G = this.G, M = G.motore, prima = M.canvas, n = document.createElement('canvas'); n.setAttribute('aria-hidden', 'true'); n.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none'; try { M.riaccendi(n); } catch { return false; } G.tela.before(n); G.tela.style.opacity = 0; G.tela.style.width = '100%'; G.tela.style.height = '100%'; if (prima !== G.tela) prima.remove(); return true; },

  async _persa() {
    if (this.lavora) return; this.lavora = true; const G = this.G, M = G.motore, C = this._copri('Per un attimo ho perso la luce. Riapro gli occhi.'); G.audio?.zitto(true); try { G.salva(); } catch { /* si salva dopo */ }
    for (;;) {
      this._conta(); this.tornata = false; M.togli(); C.riga(); if (this.m.perse.length > 4) { C.di('La scheda video di questo computer continua a fermarsi. Fai una foto a questa schermata: la riga qui sotto dice perché.'); await C.chiedi('Riprova'); this.m.perse = []; }
      for (let i = 0; i < 25 && !this.tornata; i++) await aspetta(100);   // spesso il browser la ridà da solo
      let nuova = false; for (let i = 0; !this.tornata && !(nuova = this._telaNuova()); i++) { if (i === 3) C.di('La scheda video si sta riprendendo. Riprovo da solo tra poco.'); await aspetta(i < 4 ? 1200 : 4000); }
      try { if (!nuova) M.perso = false; G.valle?.W ? G.imposta(this.m.tetto) : (G.dettaglio = this.m.tetto, G.livelli(G.dettaglio), G.misura()); await M.rimetti(); if (G.luogo) { await M.scalda(G.luogo.scena, G.camera.cam); for (let i = 0; i < 3 && !M.spento(); i++) { G.disegna(); await aspetta(120); } } } catch (e) { console.warn('luce', e); }
      if (!M.spento()) break;
    }
    G.ultimo = performance.now(); this.lavora = false; G.audio?.zitto(document.hidden); await C.via();
  },
};
