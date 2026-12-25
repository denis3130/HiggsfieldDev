// Collega le mani al gioco: i tasti che aprono, richiamano e saltano, le opzioni, il mouse che si libera quando c'e' una finestra.
const QUALITA = { bassa: 0, media: 1, alta: 2, ultra: 3 };
export function collega(G, S) {
  const I = G.in, s = G.s, u = () => G.ui; let era = false;
  G.salva = () => { const p = s.p; if (!p.sveglio || G.scena === 'titolo') return; if (G.luogo === G.valle && !S.penale && !G.filmato && !G.eroe.morto) { p.x = +G.eroe.pos.x.toFixed(1); p.z = +G.eroe.pos.z.toFixed(1); p.giro = +G.eroe.giro.toFixed(2); } s.salva(); };
  // quello che si tocca nelle opzioni si sente e si vede subito
  const opz = (nome) => { const o = s.p.opz; if (!nome || nome === 'musica' || nome === 'effetti') G.audio?.volumi(o.musica, o.effetti); I.sens = o.sens; I.invertiY = !!o.invertiY; if ((!nome && o.qualita !== 'auto') || nome === 'qualita') { G.motore.scala = o.qualita === 'auto' ? G.motore.scala : 1; const q = QUALITA[o.qualita] ?? G.dettaglio; if (q !== G.dettaglio || nome) G.imposta(q); } };
  s.su('opz', (x) => opz(x.nome)); opz();
  G.comandi = (dt) => {
    const w = u(); if (!w) return; const occ = w.occupata; if (occ !== era) { era = occ; I.attivo = !occ; if (occ) I.sblocca(); else I.riprendi(); G.audio?.smorza?.(!!w.aperto); } G.bot?.(dt); if (occ) return;
    if (G.filmato) { if (S.saltabile && (I.premuto('pausa') || I.premuto('azione'))) { I.mangia('pausa', 'azione'); S.salta(); } return; } if (G.eroe.morto) return;
    if (I.premuto('menu')) { I.mangia('menu'); w.menu(s.p.missione && s.p.punti < 1 && !s.p.fatte.includes('occhi') ? 'missioni' : 'stato'); return; } if (I.premuto('pausa')) { I.mangia('pausa'); w.menu('opzioni'); return; }
    if (I.premuto('azione')) { I.mangia('azione'); S.azione(); } if (I.premuto('niumon')) { I.mangia('niumon'); S.niumon(); }
  };
}
