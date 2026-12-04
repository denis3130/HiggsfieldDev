// ---------------------------------------------------------------------------------------------------------------------
// Ren migliorato (4/12/2026, Denis: «migliorami ren come hai fatto per le mappe»): closer to his sheets
// (docs/ref/personaggi/ren*.png) and more alive, on the same model (the head of his 3-view sheet, approved 10/11; the
// ink look at .5, «tienilo leggero»; the follow-through). Three things, each on its own switch (RENP):
//   vol    his mane as big as the sheets draw it: the head's hair (where it stands out of the skull: never the face, the
//          ears nor the neck) blown out from the skull by k, once its looseness is weighed (folBuild), so the hair
//          swings as before, only fuller. Its normals as they were (its light is flat; the outline does not crack).
//   shade  the form's shadow in the sheets' colours: in place of one grey-violet tone over every colour, each colour's
//          own deeper, stronger one (the skin a warm brown-orange, the vest a deep teal, the sash a red-orange), mixed
//          with the look's tone by sat; the look's strokes, edge and strength (k) as they are.
//   wind   a breeze in his hair and his vest's tails (the follow-through's groups): a slow sway with gusts, more at the
//          tips, as the arenas' flags and trees; asleep with the follow-through (the lowest quality).
// Inserted inside the game's script before boot(); off with ?renplus=0 (the before of the preview).
// ---------------------------------------------------------------------------------------------------------------------
const RENP = {on: true, key: 'ren',
  vol: {on: true, k: 1.6, skull: {c: [0.008, 1.622, -0.012], r: [0.084, 0.104, 0.097]}, min: .004, ramp: .01,
    ears: {x: .066, y: [1.525, 1.625], z: [-.045, .055]}, face: {z: .045, y: 1.648}, neck: 1.515, nape: 1.56, lum: .5, near: .6},
  shade: {on: true, sat: .7, dark: .8, desat: .5},
  wind: {on: true, hair: .11, cloth: .06, f: [.37, .61, 1.13], gust: [.09, .45]},
};
if (typeof location !== 'undefined' && /[?&]renplus=0/.test(location.search || '')) RENP.on = false;

// the hair blown out (bind space, m: x his left, y up, z his front); once per geometry. Hair is told by its colour in the
// head's texture (img): dark and not teal (the collar's top and its cream lining stand out of the skull at the nape),
// and a point is blown out only with most of its neighbours hair too (the ink of the collar's edge stays put)
function renpHairOf(geo, img, flipY) {
  const uv = geo.attributes.uv, n = uv.count, hair = new Uint8Array(n);
  if (!img || !(img.width > 0) || typeof document === 'undefined') return null;
  const W = 256, cv = document.createElement('canvas'); cv.width = cv.height = W;
  const cx = cv.getContext('2d'); cx.drawImage(img, 0, 0, W, W);
  const px = cx.getImageData(0, 0, W, W).data;
  for (let i = 0; i < n; i++) {
    const u = uv.getX(i) - Math.floor(uv.getX(i)), v0 = uv.getY(i) - Math.floor(uv.getY(i)), v = flipY ? 1 - v0 : v0;
    const o = (Math.min(W - 1, v * W | 0) * W + Math.min(W - 1, u * W | 0)) * 4, r = px[o] / 255, g = px[o + 1] / 255, b = px[o + 2] / 255;
    hair[i] = (.299 * r + .587 * g + .114 * b) < RENP.vol.lum && !(g > r * 1.25 && b > r * 1.25) ? 1 : 0;
  }
  // the points (a vertex's copies along the texture's seams are one) and their neighbours' share of hair
  const P = geo.attributes.position, pid = new Int32Array(n), at = new Map(); let np = 0;
  for (let i = 0; i < n; i++) { const k = Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4); let id = at.get(k); if (id === undefined) { id = np++; at.set(k, id); } pid[i] = id; }
  const own = new Float32Array(np), cnt = new Float32Array(np), nb = new Float32Array(np), nn = new Float32Array(np), I = geo.index.array;
  for (let i = 0; i < n; i++) { own[pid[i]] += hair[i]; cnt[pid[i]]++; }
  for (let p = 0; p < np; p++) own[p] = own[p] / cnt[p] >= .5 ? 1 : 0;
  for (let t = 0; t < I.length; t += 3) for (let e = 0; e < 3; e++) { const a = pid[I[t + e]], b = pid[I[t + (e + 1) % 3]]; if (a === b) continue; nb[a] += own[b]; nn[a]++; nb[b] += own[a]; nn[b]++; }
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) { const p = pid[i]; out[i] = own[p] && (!nn[p] || nb[p] / nn[p] >= RENP.vol.near) ? 1 : 0; }
  return out;
}
function renpVolume(geo, img, flipY) {
  const V = RENP.vol;
  if (!geo || geo.userData.renpVol) return;
  geo.userData.renpVol = true;
  const hair = renpHairOf(geo, img, flipY);
  const p = geo.attributes.position, C = V.skull.c, R = V.skull.r;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), dx = x - C[0], dy = y - C[1], dz = z - C[2];
    if (y < V.neck) continue;                                                                  // the neck and the collar
    if (Math.abs(x) > V.ears.x && y > V.ears.y[0] && y < V.ears.y[1] && z > V.ears.z[0] && z < V.ears.z[1]) continue;   // the ears
    if (z > V.face.z && y < V.face.y) continue;                                               // the face
    if (hair ? !hair[i] : (y < V.nape && z < 0)) continue;                                     // not hair (no texture: the nape's low part)
    const k = Math.hypot(dx / R[0], dy / R[1], dz / R[2]), r = Math.hypot(dx, dy, dz), out = r - r / k;   // m out of the skull
    if (out < V.min) continue;
    const s = 1 + (V.k - 1) * Math.min(1, (out - V.min) / V.ramp) * out / r;                 // its distance out times k
    p.setXYZ(i, C[0] + dx * s, C[1] + dy * s, C[2] + dz * s);
  }
  p.needsUpdate = true;
  geo.computeBoundingSphere(); geo.computeBoundingBox();
}
function renpVolOn(it) {
  if (!RENP.on || !RENP.vol.on || !it || it.key !== RENP.key || it.folLater) return;   // (weighed later: once it is)
  const map = it.mats && it.mats.head && it.mats.head.map;
  if (it.head && it.head.geometry) renpVolume(it.head.geometry, map && map.image, map && map.flipY);
}
{
  const fb = folBuild, fl = folLaterStep;
  folBuild = function (it, md, key) { const r = fb.apply(this, arguments); renpVolOn(it); return r; };
  folLaterStep = function (it, ms) { const r = fl.apply(this, arguments); if (r) renpVolOn(it); return r; };
}

// the sheets' shadows: the tone of colour d = its own hue, stronger and darker (d over its largest channel, times dark),
// mixed with the look's tone t by sat
{
  const ink = mdInkShade;
  mdInkShade = function (m, key, shade, hb) {
    const r = ink.apply(this, arguments), S = RENP.shade;
    if (!RENP.on || !S.on || key !== RENP.key || !m || m.userData.renpShade) return r;   // (the head and the sash too: their greying as the body's)
    m.userData.renpShade = true;
    const prev = m.onBeforeCompile, was = m.customProgramCacheKey(), f = x => x.toFixed(4);
    m.onBeforeCompile = (sh, rr) => {
      prev.call(m, sh, rr);
      const a = sh.fragmentShader;
      sh.fragmentShader = sh.fragmentShader.replace(/vec3 mdInkC = diffuseColor\.rgb \* mix\((vec3\([^)]*\))/,
        'vec3 mdInkC = diffuseColor.rgb * mix(renpTone(diffuseColor.rgb, $1)');
      if (sh.fragmentShader !== a) sh.fragmentShader = 'vec3 renpTone(vec3 d, vec3 t) { vec3 s = d / max(max(d.r, d.g), max(d.b, .02)); return mix(t, s * ' + f(S.dark) + ', ' + f(S.sat) + '); }\n' + sh.fragmentShader;
      // (the look's greying of the colours: less on him, his sheets' colours are strong)
      sh.fragmentShader = sh.fragmentShader.replace(/outgoingLight = mix\(outgoingLight, vec3\(mdInkG\), ([\d.]+) \*/, (s0, n) => 'outgoingLight = mix(outgoingLight, vec3(mdInkG), ' + f(+n * S.desat) + ' *');
    };
    m.customProgramCacheKey = () => was + '|renp' + S.sat + ',' + S.dark + ',' + S.desat;
    m.needsUpdate = true;
    return r;
  };
}

// the breeze: after the follow-through's turns are found, a slow sway on top of its hair and cloth groups (the body's
// space: x his left, z his front), more at the tips (the shader turns each vertex by its looseness)
{
  const sync = folSync, W = RENP.wind;
  folSync = function (it, S, fresh) {
    const r = sync.apply(this, arguments);
    const f = it && it.fol;
    if (!RENP.on || !W.on || !f || it.key !== RENP.key || f.asleep || FOL.off || !CFG.follow) return r;
    const t = (S && S.frame || 0) / 60, F = W.f, K = CFG.follow.kind, uR = f.u.R.value;
    // gusts: the sway swells and eases, never still
    const gust = W.gust[0] + (1 - W.gust[0]) * (.5 + .5 * Math.sin(t * F[0] * 2 * Math.PI)) * (.6 + .4 * Math.sin(t * F[0] * 1.7 * 2 * Math.PI + 1.3));
    for (let i = 0; i < f.G.length; i++) {
      const g = f.G[i], kind = g.d && g.d.kind, a = kind === K.hair ? W.hair : kind === K.cloth ? W.cloth : 0;
      if (!a) continue;
      const ph = i * 1.7, A = a * (W.gust[1] + (1 - W.gust[1]) * gust);
      uR[i * 3] += A * .55 * Math.sin(t * F[1] * 2 * Math.PI + ph);                           // nodding front and back
      uR[i * 3 + 1] += A * .35 * Math.sin(t * F[2] * 2 * Math.PI + ph * .7);                   // a little turn
      uR[i * 3 + 2] += A * Math.sin(t * F[1] * 1.31 * 2 * Math.PI + ph + .8);                  // side to side
    }
    return r;
  };
}
