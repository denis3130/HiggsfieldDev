// Suoni: registrazioni vere (assets/suoni, autori in LICENZE.md), 20 voci fisse, distanza e lato semplici, un poco di chiostro attorno.
// I tempi, le varianti e i volumi stanno in assets/suoni/suoni.json (li scrive strumenti/effetti/suoni.py).
const VOCI = 20, VICINO = 4.5;                     // la camera sta a circa 4 m dal cavaliere: fino a li' il volume e' pieno
const caso = (a, b) => a + Math.random() * (b - a);

export function creaSuoni({ base = '' } = {}) {
  const cartella = base + 'assets/suoni/';
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  const S = new Map();                             // nome -> { dati, buffer[], attacco[], ultimo, quando }
  const voci = [], cicli = new Map();
  let ctx = null, tutto = null, effetti = null, coda = null, vol = 0.9, pronto = false, ambienteAcceso = false, prossimaGoccia = 0, prossimaCampana = 0;
  let ox = 0, oy = 0, oz = 0, dx = 1, dz = 0;      // dove si ascolta e che lato e' la destra

  // i file si scaricano subito, si decodificano al primo tocco
  const scarico = !AC ? Promise.resolve() : fetch(cartella + 'suoni.json').then((r) => r.json()).then((J) => Promise.all(Object.entries(J).map(async ([nome, d]) => {
    const s = { dati: d, grezzi: [], buffer: [], attacco: [], ultimo: -1, quando: -1 }; S.set(nome, s);
    s.grezzi = await Promise.all(d.file.map((f) => fetch(cartella + f).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null)));
  }))).catch(() => {});

  // riverbero di un cortile di pietra: coda corta e scura
  function chiostro() {
    const n = Math.floor(ctx.sampleRate * 1.7), b = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c); let lp = 0;
      for (let i = 0; i < n; i++) { const t = i / n, k = 0.55 - 0.47 * Math.sqrt(t); lp += (Math.random() * 2 - 1 - lp) * k; d[i] = lp * Math.pow(1 - t, 3.2) * (i < ctx.sampleRate * 0.012 ? 0 : 1); }
    }
    return b;
  }
  function monta() {
    tutto = ctx.createGain(); tutto.gain.value = vol;
    const freno = ctx.createDynamicsCompressor(); freno.threshold.value = -12; freno.knee.value = 10; freno.ratio.value = 5; freno.attack.value = 0.003; freno.release.value = 0.16;
    tutto.connect(freno).connect(ctx.destination);
    effetti = ctx.createGain(); effetti.gain.value = 1.35; effetti.connect(tutto);
    coda = ctx.createConvolver(); coda.buffer = chiostro(); const g = ctx.createGain(); g.gain.value = 0.55; coda.connect(g).connect(effetti);
    for (let i = 0; i < VOCI; i++) {
      const v = { src: null, g: ctx.createGain(), f: ctx.createBiquadFilter(), p: ctx.createStereoPanner ? ctx.createStereoPanner() : null, m: ctx.createGain(), fine: 0, forza: 0, ciclo: false };
      v.f.type = 'lowpass'; v.g.connect(v.f); const u = v.p ? v.f.connect(v.p) : v.f; u.connect(effetti); u.connect(v.m); v.m.connect(coda); voci.push(v);
    }
  }
  const decodifica = (a) => new Promise((ok) => { const p = ctx.decodeAudioData(a, ok, () => ok(null)); if (p && p.catch) p.catch(() => ok(null)); });
  // l'mp3 puo' avere qualche millisecondo di silenzio davanti: si salta
  function attacco(b) {
    const d = b.getChannelData(0); let m = 0; for (let i = 0; i < d.length; i += 4) { const a = Math.abs(d[i]); if (a > m) m = a; }
    const s = m * 0.004, lim = Math.min(d.length, b.sampleRate * 0.12); for (let i = 0; i < lim; i++) if (Math.abs(d[i]) > s) return Math.max(0, i / b.sampleRate - 0.002);
    return 0;
  }

  // va chiamata dentro un clic o un tocco; torna quando i suoni sono pronti
  let sblocco = null;
  function sblocca() {
    if (!AC) return Promise.resolve(false);
    if (!ctx) { ctx = new AC({ latencyHint: 'interactive' }); monta(); }
    if (ctx.state !== 'running') ctx.resume();
    sblocco ||= scarico.then(() => Promise.all([...S.values()].map(async (s) => {
      for (const a of s.grezzi) { const b = a && await decodifica(a); if (b) { s.buffer.push(b); s.attacco.push(s.dati.ciclo ? 0 : attacco(b)); } }
      s.grezzi = [];
    }))).then(() => { pronto = true; if (ambienteAcceso) ambiente(true); return true; });
    return sblocco;
  }

  // quanto e da che parte si sente un punto
  const R = { k: 1, lato: 0, filtro: 20000, lontano: 0 };
  function spazio(pos, dist) {
    R.k = 1; R.lato = 0; R.filtro = 20000; R.lontano = 0;
    if (!pos || !dist) return R;
    const x = pos.x - ox, y = pos.y - oy, z = pos.z - oz, d = Math.hypot(x, y, z), oltre = Math.max(0, d - VICINO), q = oltre / dist;
    R.k = 1 / (1 + q * q * 0.9 + q * 0.3); R.lato = d < 0.01 ? 0 : (x * dx + z * dz) / d * Math.min(1, d / 5) * 0.75; R.lontano = Math.min(1, oltre / 16); R.filtro = 20000 * Math.pow(0.12, R.lontano); return R;
  }
  function applica(v, r, forza, quando) {
    v.forza = forza; v.g.gain.setTargetAtTime(forza, quando, 0.03); v.f.frequency.setTargetAtTime(r.filtro, quando, 0.03);
    if (v.p) v.p.pan.setTargetAtTime(r.lato, quando, 0.03); v.m.gain.setTargetAtTime(0.16 + 0.5 * r.lontano, quando, 0.03);
  }
  function voceLibera(forza, ora) {
    let peggio = null;
    for (const v of voci) { if (v.fine <= ora) return v; if (!v.ciclo && (!peggio || v.forza < peggio.forza)) peggio = v; }
    return peggio && peggio.forza <= forza ? peggio : null;       // tutte occupate: si ruba la piu' debole
  }
  function parti(s, i, r, forza, tono, ritardo, ciclo) {
    const ora = ctx.currentTime, v = voceLibera(forza, ora); if (!v) return null;
    if (v.src) { try { v.src.stop(); } catch { /* gia' finita */ } }
    const src = ctx.createBufferSource(), b = s.buffer[i], t = ora + ritardo; src.buffer = b; src.playbackRate.value = tono; src.connect(v.g); v.src = src; v.ciclo = ciclo; v.forza = forza;
    for (const [par, x] of [[v.g.gain, ciclo ? 0 : forza], [v.f.frequency, r.filtro], [v.m.gain, 0.16 + 0.5 * r.lontano]]) { par.cancelScheduledValues(ora); par.setValueAtTime(x, ora); }
    if (v.p) { v.p.pan.cancelScheduledValues(ora); v.p.pan.setValueAtTime(r.lato, ora); }
    if (ciclo) { src.loop = true; src.loopStart = s.dati.da; src.loopEnd = s.dati.da + s.dati.ciclo; src.start(t, s.dati.da + (s.dati.ciclo > 5 ? Math.random() * s.dati.ciclo : 0)); v.fine = Infinity; }
    else { src.start(t, s.attacco[i]); v.fine = t + (b.duration - s.attacco[i]) / tono + 0.02; }
    return v;
  }

  // suona(nome, { pos, vol, tono, ritardo }). Sui cicli (lama_brucia, ambiente, battito) torna { livello(0..1), sposta(pos), ferma() } e non si raddoppia
  function suona(nome, { pos = null, vol: k = 1, tono = 1, ritardo = 0 } = {}) {
    const s = S.get(nome); if (!pronto || !s || !s.buffer.length || ctx.state !== 'running') return null;
    if (s.dati.ciclo) return ciclo(nome, s, pos, k);
    const ora = ctx.currentTime + ritardo; if (Math.abs(ora - s.quando) < 0.028) return null;     // lo stesso suono due volte nello stesso istante no
    const r = spazio(pos, s.dati.dist), forza = k * r.k * caso(0.88, 1.06); if (forza < 0.012) return null;
    let i = Math.floor(Math.random() * s.buffer.length); if (i === s.ultimo && s.buffer.length > 1) i = (i + 1) % s.buffer.length;
    s.ultimo = i; s.quando = ora; parti(s, i, r, forza, tono * (1 + caso(-s.dati.tono, s.dati.tono)), ritardo, false); return null;
  }
  function ciclo(nome, s, pos, k) {
    let c = cicli.get(nome);
    if (!c) {
      c = { v: parti(s, 0, spazio(pos, s.dati.dist), k, 1, 0, true), k, pos };
      if (!c.v) return null;
      c.livello = (x) => { c.k = x; applica(c.v, spazio(c.pos, s.dati.dist), x * R.k, ctx.currentTime); };
      c.sposta = (p) => { c.pos = p; c.livello(c.k); };
      c.ferma = () => { if (cicli.get(nome) !== c) return; cicli.delete(nome); const t = ctx.currentTime; c.v.g.gain.setTargetAtTime(0, t, 0.12); c.v.src.stop(t + 0.7); c.v.ciclo = false; c.v.forza = 0; c.v.fine = t + 0.7; };
      cicli.set(nome, c);
    }
    c.pos = pos; c.livello(k); return c;
  }

  // una volta a fotogramma: da dove si ascolta; ogni tanto una goccia, molto di rado una campana lontana
  function ascolta(camera) {
    const m = camera.matrixWorld.elements; ox = m[12]; oy = m[13]; oz = m[14]; const l = Math.hypot(m[0], m[2]) || 1; dx = m[0] / l; dz = m[2] / l;
    if (!pronto || !ambienteAcceso) return;
    const t = ctx.currentTime; if (!cicli.has('ambiente')) suona('ambiente');      // se il permesso audio e' arrivato dopo
    if (t > prossimaGoccia) { prossimaGoccia = t + caso(4, 14); const a = caso(0, 6.28), d = caso(6, 13); G.x = ox + Math.cos(a) * d; G.y = oy; G.z = oz + Math.sin(a) * d; suona('goccia', { pos: G, vol: caso(0.5, 1) }); }
    if (t > prossimaCampana) { prossimaCampana = t + caso(110, 210); suona('campana', { vol: 0.8 }); }
  }
  const G = { x: 0, y: 0, z: 0 };
  function ambiente(si) {
    ambienteAcceso = si; if (!pronto) return;
    if (si) { suona('ambiente'); prossimaGoccia = ctx.currentTime + 3; prossimaCampana = ctx.currentTime + caso(25, 50); } else cicli.get('ambiente')?.ferma();
  }
  function battito(si) { if (si) suona('battito', { vol: 0.9 }); else cicli.get('battito')?.ferma(); }
  function volume(v) { vol = Math.min(1, Math.max(0, v)); if (tutto) tutto.gain.setTargetAtTime(vol, ctx.currentTime, 0.05); }

  // telefono in tasca o altra scheda: silenzio
  globalThis.document?.addEventListener('visibilitychange', () => { if (ctx) { if (document.hidden) ctx.suspend(); else ctx.resume(); } });
  return { sblocca, suona, ascolta, ambiente, battito, volume, ferma: (nome) => cicli.get(nome)?.ferma(), stato: () => ({ pronto, attive: ctx ? voci.filter((v) => v.fine > ctx.currentTime).length : 0, caricati: [...S].map(([n, s]) => [n, s.buffer.length]) }) };
}
