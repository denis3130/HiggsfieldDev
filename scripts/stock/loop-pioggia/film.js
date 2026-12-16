// Pioggia sulla finestra di notte, città in bokeh. Loop perfetto di T secondi.
// Tutto ciò che si muove è periodico con periodo T (un numero intero di giri), quindi l'ultimo fotogramma
// continua nel primo senza stacco. Nessun file esterno, nessuna immagine di altri: si disegna tutto col codice.
// È una funzione pura del tempo: window.seek(t) disegna il fotogramma t (stesso contratto di render.mjs).
(() => {
  const Q = new URLSearchParams(location.search);
  const W = Number(Q.get('w')) || 1920, H = Number(Q.get('h')) || 1080;
  const T = 20;
  const K = Math.min(W, H) / 1080;
  const TAU = Math.PI * 2;
  const fract = (x) => x - Math.floor(x);
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  function rng(seed) {
    let a = seed >>> 0;
    return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }

  const cv = document.getElementById('film');
  cv.width = W; cv.height = H;
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';

  // ---------- la città ----------
  const VARIANTS = {
    // strada di notte, luci calde
    calda: { seed: 20261216, n: 190, a: 1.0,
      palette: [[[255, 176, 72], 38], [[255, 226, 160], 26], [[255, 120, 70], 12], [[90, 190, 255], 9], [[255, 80, 140], 3], [[255, 255, 255], 6], [[120, 255, 170], 1.5], [[255, 60, 50], 5]],
      sky: [[0, '#02060e'], [0.35, '#07142a'], [0.58, '#1d2f55'], [0.62, '#34395a'], [1, '#0a0e1a']],
      glow: [255, 165, 85, 0.46], grade: [20, 70, 110, 0.24] },
    // città al neon, blu e viola
    neon: { seed: 770031, n: 175, a: 1.05,
      palette: [[[0, 220, 255], 34], [[255, 60, 200], 26], [[150, 90, 255], 22], [[255, 255, 255], 6], [[70, 130, 255], 14], [[255, 120, 90], 3]],
      sky: [[0, '#01020a'], [0.35, '#060a28'], [0.58, '#1a1450'], [0.62, '#33206a'], [1, '#090818']],
      glow: [175, 90, 255, 0.44], grade: [60, 30, 130, 0.28] },
    // ora blu all'alba: cielo che schiarisce, poche luci
    alba: { seed: 313373, n: 120, a: 0.8,
      palette: [[[255, 214, 150], 40], [[255, 240, 210], 26], [[255, 150, 90], 14], [[120, 190, 255], 12], [[255, 255, 255], 8]],
      sky: [[0, '#0b1634'], [0.35, '#2b3b6c'], [0.55, '#8a6f93'], [0.62, '#d8946a'], [1, '#1a1522']],
      glow: [255, 150, 95, 0.60], grade: [40, 70, 120, 0.22] },
  };
  const VAR = VARIANTS[Q.get('v')] || VARIANTS.calda;
  const PALETTE = VAR.palette;
  const palTot = PALETTE.reduce((s, p) => s + p[1], 0);
  const R = rng(VAR.seed);
  const pick = () => { let x = R() * palTot; for (const p of PALETTE) { x -= p[1]; if (x <= 0) return p[0]; } return PALETTE[0][0]; };

  const HORIZON = 0.60 * H;
  function skyline(seed, baseY, hMin, hMax, wMin, wMax, winProb) {
    const r = rng(seed); const list = []; let x = -60 * K;
    while (x < W + 60 * K) {
      const bw = (wMin + r() * (wMax - wMin)) * K, bh = (hMin + r() * (hMax - hMin)) * K;
      const wins = []; const cw = 11 * K, ch = 15 * K;
      for (let wx = x + 7 * K; wx + cw < x + bw - 5 * K; wx += cw * 1.55)
        for (let wy = baseY - bh + 12 * K; wy + ch < baseY - 8 * K; wy += ch * 1.7) {
          if (r() < winProb) wins.push([wx, wy, cw, ch, 0.35 + 0.6 * r(), r() < 0.8 ? 0 : (r() < 0.5 ? 1 : 2)]); else r();
        }
      list.push({ x, bw, bh, wins }); x += bw + r() * 8 * K;
    }
    return list;
  }
  const farCity = skyline(11, HORIZON + 8 * K, 60, 250, 50, 150, 0.22);
  const midCity = skyline(23, HORIZON + 30 * K, 40, 190, 70, 190, 0.2);
  const WINCOL = [[255, 214, 140], [190, 225, 255], [255, 150, 90]];

  // luci del bokeh (ferme, con una scintilla lenta periodica)
  const lights = [];
  for (let i = 0; i < VAR.n; i++) {
    const depth = R();                                   // 0 vicino (grande) … 1 lontano (piccolo)
    const spread = 0.12 + 0.50 * (1 - depth);
    lights.push({
      x: R() * (W + 120 * K) - 60 * K,
      y: H * (0.56 + (R() - 0.5) * spread * 1.1),
      r: (7 + 58 * Math.pow(1 - depth, 3.0)) * K,
      c: pick(), a: (0.10 + 0.34 * R() * R() + 0.06) * VAR.a, k: 1 + Math.floor(R() * 3), ph: R(),
    });
  }
  // auto sulla strada: fari bianchi e fanali rossi, ogni auto fa un numero intero di giri dello schermo in T
  const cars = [];
  for (let i = 0; i < 16; i++) {
    const dir = R() < 0.5 ? 1 : -1;
    cars.push({ x0: R(), y: H * (0.755 + 0.11 * R()), sep: (34 + 60 * R()) * K, r: (13 + 20 * R()) * K,
      dir, n: R() < 0.7 ? 1 : 2, col: dir > 0 ? [255, 236, 200] : [255, 52, 40] });
  }
  // le fasi sono scelte perché nessun semaforo cambi colore proprio nel punto di giro del loop (u = 0)
  const signals = [{ x: 0.17, y: 0.46, ph: 0.12 }, { x: 0.58, y: 0.43, ph: 0.37 }, { x: 0.83, y: 0.48, ph: 0.71 }];
  const SIGCOL = { g: [90, 255, 150], a: [255, 190, 60], r: [255, 60, 50] };
  const sigState = (u) => (u < 0.46 ? 'g' : u < 0.5 ? 'a' : 'r');

  // ---------- strati precalcolati ----------
  const Ss = mk(W, H);          // scena nitida, parte ferma
  (function paintStatic() {
    const c = Ss.getContext('2d');
    let gr = c.createLinearGradient(0, 0, 0, H);
    for (const st of VAR.sky) gr.addColorStop(st[0], st[1]);
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    // bagliore caldo all'orizzonte
    c.save(); c.translate(W * 0.5, HORIZON); c.scale(1, 0.34);
    gr = c.createRadialGradient(0, 0, 10, 0, 0, W * 0.62);
    gr.addColorStop(0, `rgba(${VAR.glow[0]},${VAR.glow[1]},${VAR.glow[2]},${VAR.glow[3]})`); gr.addColorStop(1, `rgba(${VAR.glow[0]},${VAR.glow[1]},${VAR.glow[2]},0)`);
    c.fillStyle = gr; c.fillRect(-W, -H * 3, W * 2, H * 6); c.restore();
    const drawCity = (list, baseY, body, haze) => {
      for (const b of list) {
        c.fillStyle = body; c.fillRect(b.x, baseY - b.bh, b.bw, b.bh + 40 * K);
        if (haze) { c.fillStyle = `rgba(60,80,130,${haze})`; c.fillRect(b.x, baseY - b.bh, b.bw, b.bh + 40 * K); }
        for (const w of b.wins) { const wc = WINCOL[w[5]]; c.fillStyle = `rgba(${wc[0]},${wc[1]},${wc[2]},${w[4]})`; c.fillRect(w[0], w[1], w[2], w[3]); }
      }
    };
    drawCity(farCity, HORIZON + 8 * K, '#101a31', 0.12);
    drawCity(midCity, HORIZON + 30 * K, '#080d1a', 0);
    // strada bagnata
    gr = c.createLinearGradient(0, HORIZON + 30 * K, 0, H);
    gr.addColorStop(0, '#0d1220'); gr.addColorStop(1, '#04050a');
    c.fillStyle = gr; c.fillRect(0, HORIZON + 30 * K, W, H);
    // riflessi verticali delle luci sull'asfalto bagnato
    c.globalCompositeOperation = 'lighter';
    const rr = rng(VAR.seed + 77);
    for (let i = 0; i < 70; i++) {
      const L = lights[Math.floor(rr() * lights.length)]; const x = L.x, y0 = HORIZON + 40 * K + rr() * 40 * K, len = (60 + rr() * 220) * K, wd = (3 + rr() * 11) * K;
      const sg = c.createLinearGradient(0, y0, 0, y0 + len); sg.addColorStop(0, `rgba(${L.c[0]},${L.c[1]},${L.c[2]},${0.22 * L.a * 2})`); sg.addColorStop(1, `rgba(${L.c[0]},${L.c[1]},${L.c[2]},0)`);
      c.fillStyle = sg; c.fillRect(x - wd / 2, y0, wd, len);
    }
    // puntini nitidi delle luci della città (dentro le gocce si vedono così)
    for (const L of lights) {
      const rad = Math.max(4 * K, L.r * 0.22);
      const pg = c.createRadialGradient(L.x, L.y, 0, L.x, L.y, rad * 2.6);
      pg.addColorStop(0, `rgba(255,255,255,${0.9 * Math.min(1, L.a * 2)})`); pg.addColorStop(0.3, `rgba(${L.c[0]},${L.c[1]},${L.c[2]},${0.8 * L.a * 1.6})`); pg.addColorStop(1, `rgba(${L.c[0]},${L.c[1]},${L.c[2]},0)`);
      c.fillStyle = pg; c.beginPath(); c.arc(L.x, L.y, rad * 2.6, 0, TAU); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
  })();

  const Bs = mk(W, H);          // scena sfocata (vetro appannato), parte ferma
  (function paintBlurStatic() {
    const c = Bs.getContext('2d');
    c.filter = `blur(${Math.round(26 * K)}px)`; c.drawImage(Ss, 0, 0); c.filter = 'none';
    c.fillStyle = 'rgba(8,12,26,0.18)'; c.fillRect(0, 0, W, H);
  })();

  const TRW = Math.ceil(130 * K), TRc = mk(TRW, H), tctx = TRc.getContext('2d');
  const S = mk(W, H), B = mk(W, H);   // scene complete del fotogramma
  const sg = S.getContext('2d'), bg = B.getContext('2d');

  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  function disc(c, x, y, r, col, a) {
    const gr = c.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(col, a * 0.55)); gr.addColorStop(0.7, rgba(col, a * 0.78)); gr.addColorStop(0.93, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  function dot(c, x, y, rad, col, a) {
    const gr = c.createRadialGradient(x, y, 0, x, y, rad * 2.6);
    gr.addColorStop(0, `rgba(255,255,255,${Math.min(1, a * 1.1)})`); gr.addColorStop(0.3, rgba(col, a)); gr.addColorStop(1, rgba(col, 0));
    c.fillStyle = gr; c.beginPath(); c.arc(x, y, rad * 2.6, 0, TAU); c.fill();
  }

  // ---------- le gocce ----------
  const beads = [];
  {
    const r = rng(VAR.seed + 4242); let tries = 0;
    while (beads.length < 420 && tries++ < 40000) {
      const rad = (2.6 + 7.5 * Math.pow(r(), 2.0) + (r() < 0.09 ? 4 + 9 * r() : 0)) * K;
      const x = r() * W, y = r() * H;
      let ok = true;
      for (let i = 0; i < beads.length; i++) { const b = beads[i]; const dx = b.x - x, dy = b.y - y; if (dx * dx + dy * dy < (b.r + rad) * (b.r + rad) * 1.5) { ok = false; break; } }
      if (ok) beads.push({ x, y, r: rad, sh: (r() - 0.5) * 0.5 });
    }
  }
  const sliders = [];
  {
    const r = rng(VAR.seed + 9001); const N = 14;
    for (let i = 0; i < N; i++) {
      const rad = (13 + r() * 16) * K;
      const sats = []; for (let j = 0; j < 6; j++) sats.push({ yn: 0.04 + 0.72 * r(), dx: (r() - 0.5) * rad * 1.1, rr: (1.3 + 2.4 * r()) * K, life: 0.10 + 0.12 * r() });
      sliders.push({ x0: W * ((i + 0.12 + 0.76 * r()) / N), r: rad, k: r() < 0.35 ? 2 : 1, off: r(), n: 2 + Math.floor(r() * 3), amp: 0.55 + 0.4 * r(), ph: r() * TAU,
        wA: (3 + 7 * r()) * K, wF: (0.004 + 0.009 * r()) / K, wP: r() * TAU, sats, len: 0.18 + 0.26 * r() });
    }
  }
  const progress = (s, u) => fract(s.k * (u - s.amp / (TAU * s.n) * (Math.cos(TAU * s.n * u + s.ph) - Math.cos(s.ph))) + s.off);
  const px = (s, y) => s.x0 + s.wA * Math.sin(s.wF * y + s.wP);

  function lensDrop(x, y, r, tilt) {
    // la goccia è una lente: mostra la scena nitida, capovolta e rimpicciolita
    const kk = clamp(3.4 + r / (5 * K), 3.4, 6.5), sw = 2 * r * kk, dy = r * 1.3;
    g.save();
    g.beginPath(); g.arc(x, y, r, 0, TAU); g.clip();
    g.translate(x, y); g.scale(-1, -1);
    g.drawImage(S, x - sw / 2, y - sw / 2 + dy, sw, sw, -r, -r, 2 * r, 2 * r);
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.55;
    g.drawImage(S, x - sw / 2, y - sw / 2 + dy, sw, sw, -r, -r, 2 * r, 2 * r);
    g.restore();
    // bordo scuro, riflessi
    const gr = g.createRadialGradient(x, y, r * 0.35, x, y, r);
    gr.addColorStop(0, 'rgba(2,6,14,0)'); gr.addColorStop(0.8, 'rgba(2,6,14,0.10)'); gr.addColorStop(1, 'rgba(2,6,14,0.48)');
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    if (r > 3 * K) {
      g.strokeStyle = 'rgba(200,225,255,0.34)'; g.lineWidth = Math.max(0.8, r * 0.1);
      g.beginPath(); g.arc(x, y, r * 0.86, 0.15 * Math.PI + tilt, 0.85 * Math.PI + tilt); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.78)';
    g.beginPath(); g.ellipse(x - r * 0.36, y - r * 0.42, Math.max(0.7, r * 0.17), Math.max(0.5, r * 0.1), -0.7, 0, TAU); g.fill();
    const cg = g.createRadialGradient(x + r * 0.3, y + r * 0.45, 0, x + r * 0.3, y + r * 0.45, r * 0.8);
    cg.addColorStop(0, 'rgba(255,225,190,0.20)'); cg.addColorStop(1, 'rgba(255,225,190,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }

  // grana e vignettatura
  const Ng = mk(512, 512);
  { const c = Ng.getContext('2d'), d = c.createImageData(512, 512), r = rng(5); for (let i = 0; i < d.data.length; i += 4) { const v = 96 + Math.floor(r() * 64); d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); }
  const small = mk(Math.round(W / 6), Math.round(H / 6)), sctx = small.getContext('2d');
  const small2 = mk(Math.round(W / 18), Math.round(H / 18)), s2ctx = small2.getContext('2d');
  sctx.imageSmoothingQuality = s2ctx.imageSmoothingQuality = 'high';

  function seek(t) {
    const u = fract(t / T);
    const frame = Math.round(fract(t / T) * T * 30);
    // --- scena nitida S e sfocata B del fotogramma ---
    sg.globalCompositeOperation = 'source-over'; sg.drawImage(Ss, 0, 0);
    bg.globalCompositeOperation = 'source-over'; bg.drawImage(Bs, 0, 0);
    bg.globalCompositeOperation = 'lighter'; sg.globalCompositeOperation = 'lighter';
    for (const L of lights) {
      const tw = 0.80 + 0.20 * Math.sin(TAU * (L.k * u + L.ph));
      disc(bg, L.x, L.y, L.r, L.c, L.a * tw);
      dot(sg, L.x, L.y, Math.max(3.6 * K, L.r * 0.2), L.c, Math.min(1, L.a * 2.2) * tw);
    }
    const span = W + 160 * K;
    for (const C of cars) {
      const x = ((C.x0 * span + C.dir * C.n * span * u) % span + span) % span - 80 * K;
      for (const sd of [-1, 1]) {
        disc(bg, x + sd * C.sep / 2, C.y, C.r, C.col, 0.78);
        dot(sg, x + sd * C.sep / 2, C.y, Math.max(2.5 * K, C.r * 0.2), C.col, 0.95);
        const rg = sg.createLinearGradient(0, C.y, 0, C.y + 120 * K); rg.addColorStop(0, rgba(C.col, 0.22)); rg.addColorStop(1, rgba(C.col, 0));
        sg.fillStyle = rg; sg.fillRect(x + sd * C.sep / 2 - C.r * 0.18, C.y, C.r * 0.36, 120 * K);
      }
    }
    for (const s of signals) {
      const st = sigState(fract(u + s.ph)); const col = SIGCOL[st];
      disc(bg, s.x * W, s.y * H, 26 * K, col, 0.85); dot(sg, s.x * W, s.y * H, 5 * K, col, 1);
    }
    bg.globalCompositeOperation = 'source-over'; sg.globalCompositeOperation = 'source-over';

    // --- vetro ---
    g.globalCompositeOperation = 'source-over';
    g.drawImage(B, 0, 0);

    // scie delle gocce che scendono: canali sottili dove la scena si vede nitida, sfumati verso la coda
    for (const s of sliders) {
      const p = progress(s, u); const y = -1.5 * s.r + (H + 3 * s.r) * p;
      const fade = 1 - sstep(H * 0.78, H + s.r, y);
      if (fade <= 0.001) continue;
      const L = s.len * H, N = 22;
      const y0 = Math.max(0, Math.floor(y - L)), y1 = Math.min(H, Math.ceil(y + 2));
      if (y1 - y0 > 2) {
        const bx = Math.floor(px(s, y) - TRW / 2), bh = y1 - y0;
        tctx.setTransform(1, 0, 0, 1, 0, 0); tctx.globalCompositeOperation = 'source-over'; tctx.clearRect(0, 0, TRW, bh);
        tctx.save(); tctx.translate(-bx, -y0);
        tctx.beginPath();
        for (let i = 0; i <= N; i++) { const q = i / N, yy = y - L * q, w = s.r * 0.30 * (0.62 + 0.38 * (1 - q)); const xx = px(s, yy) - w; i ? tctx.lineTo(xx, yy) : tctx.moveTo(xx, yy); }
        for (let i = N; i >= 0; i--) { const q = i / N, yy = y - L * q, w = s.r * 0.30 * (0.62 + 0.38 * (1 - q)); tctx.lineTo(px(s, yy) + w, yy); }
        tctx.closePath(); tctx.clip();
        tctx.drawImage(S, 0, 0);
        tctx.restore();
        tctx.globalCompositeOperation = 'destination-in';
        const gm = tctx.createLinearGradient(0, y - y0, 0, y - L - y0);
        gm.addColorStop(0, 'rgba(0,0,0,1)'); gm.addColorStop(0.55, 'rgba(0,0,0,0.65)'); gm.addColorStop(1, 'rgba(0,0,0,0)');
        tctx.fillStyle = gm; tctx.fillRect(0, 0, TRW, bh);
        tctx.globalCompositeOperation = 'source-over';
        g.filter = `blur(${(1.6 * K).toFixed(1)}px)`; g.globalAlpha = 1.0 * fade; g.drawImage(TRc, 0, 0, TRW, bh, bx, y0, TRW, bh); g.globalAlpha = 1; g.filter = 'none';
      }
      // goccioline lasciate lungo il percorso
      for (const sa of s.sats) {
        let dn = p - sa.yn; if (dn < 0) continue;
        if (dn > sa.life) continue;
        const env = sstep(0, 0.02, dn) * (1 - sstep(sa.life * 0.55, sa.life, dn));
        if (env <= 0.01) continue;
        const sy = -1.5 * s.r + (H + 3 * s.r) * sa.yn;
        g.globalAlpha = env * fade; lensDrop(px(s, sy) + sa.dx, sy, sa.rr, 0); g.globalAlpha = 1;
      }
    }
    // gocce ferme
    for (const b of beads) lensDrop(b.x, b.y, b.r, b.sh);
    // gocce che scendono
    for (const s of sliders) {
      const p = progress(s, u); const y = -1.5 * s.r + (H + 3 * s.r) * p;
      if (y < -s.r * 2 || y > H + s.r * 2) continue;
      lensDrop(px(s, y), y, s.r, Math.sin(s.wF * y + s.wP) * 0.25);
    }

    // --- finitura: bagliore, vignettatura, grana ---
    sctx.clearRect(0, 0, small.width, small.height); sctx.drawImage(cv, 0, 0, small.width, small.height);
    s2ctx.clearRect(0, 0, small2.width, small2.height); s2ctx.drawImage(small, 0, 0, small2.width, small2.height);
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = 0.32; g.drawImage(small, 0, 0, W, H);
    g.globalAlpha = 0.30; g.drawImage(small2, 0, 0, W, H);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.globalCompositeOperation = 'soft-light'; g.fillStyle = `rgba(${VAR.grade[0]},${VAR.grade[1]},${VAR.grade[2]},${VAR.grade[3]})`; g.fillRect(0, 0, W, H); g.globalCompositeOperation = 'source-over';
    const vg = g.createRadialGradient(W / 2, H * 0.52, H * 0.42, W / 2, H * 0.52, H * 1.05);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.58)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    const fr = rng(1000 + frame); const ox = Math.floor(fr() * 512), oy = Math.floor(fr() * 512);
    g.globalCompositeOperation = 'overlay'; g.globalAlpha = 0.085;
    for (let x = -ox; x < W; x += 512) for (let y = -oy; y < H; y += 512) g.drawImage(Ng, x, y);
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  }

  window.seek = seek;
  window.filmReady = true;
  seek(4);
})();
