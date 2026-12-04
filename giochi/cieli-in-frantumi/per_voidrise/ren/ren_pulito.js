// ---------------------------------------------------------------------------------------------------------------------
// Ren senza sfarfallii (4/12/2026, Denis: «senza bug o sfarfallii»). Two things on his head (his 3-view sheet's model),
// each on its own switch (RENC); his body, his fists and every other fighter as they were.
//   rim   The cream slivers that flashed in his hair and along his cheek are the arenas' rim light (d2_arena.js ar3Rim):
//         it lights a surface where it turns away from the camera, and his head is made of hundreds of thin locks, each
//         turned its own way, so the light caught a few of their edges each frame, a different few the next. Worked out
//         on the head's round shape instead it became a grey wash over the side locks (tried 4/12). His sheets draw no
//         such light on the hair nor on the face: so on his head it is off above the neck (k: 0 = off, 1 = as before),
//         fading in down the neck (neck, bind y in m), where the head's mesh is his collar and coat, its normals smooth.
//   line  His head's outline (a shell of back faces behind it) showed through his face where it turns away, by the jaw,
//         the ear and the eye seen from the side, and between his locks: black specks and shards that came and went.
//         Pushed further from the camera along the line of sight (back, m: .02 as his body's outline, the game's
//         MD_HEAD_LINE[1] = .006 before; tried .012, .02, .03 on the same frames, 4/12) it stays behind them, and around
//         his head it is as wide as before (pushed straight back along z it went thin).
// Inserted inside the game's script before boot(); off with ?renpulito=0 (the before of the comparison).
// ---------------------------------------------------------------------------------------------------------------------
const RENC = {on: true, key: 'ren',
  rim: {on: true, k: 0, neck: [1.50, 1.54]},
  line: {on: true, back: .02},
};
// (uniforms shared by his copies: the trials set them on the same frame)
RENC.u = {uRencK: {value: RENC.rim.k}, uRencBack: {value: RENC.line.back}};
if (typeof location !== 'undefined' && /[?&]renpulito=0/.test(location.search || '')) RENC.on = false;
if (typeof window !== 'undefined') window.__RENC = RENC;   // (the tools' trials)

// once a copy of him is built (the fight's, the mirror match's second, the move show's): his head's and fringe's materials
// marked for the rim light (put on them later, when an arena first draws them), his head's outline changed
{
  const steps = modelBuildSteps;
  modelBuildSteps = function* (key) {
    const it = yield* steps.apply(this, arguments);
    if (RENC.on && it && key === RENC.key && it.head) rencBuilt(it);
    return it;
  };
}
function rencBuilt(it) {
  if (RENC.rim.on) for (const m of [it.mats.head, it.mats.fringe]) if (m) m.userData.rencRim = true;
  if (!RENC.line.on) return;
  let line = null;
  it.body.traverse(o => { if (!line && o !== it.head && o.isSkinnedMesh && o.geometry === it.head.geometry && o.material && o.material.side === THREE.BackSide) line = o; });
  if (!line) return console.warn('ren_pulito: his head\'s outline was not found');
  const m = line.material, prev = m.onBeforeCompile, was = m.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    prev.call(m, sh, r);
    sh.uniforms.uRencBack = RENC.u.uRencBack;
    // (along the line of sight, as the per-vertex push: where it is drawn does not move, only its depth; pushed back
    // straight along z a perspective camera drew it nearer the screen's middle, and the outline went thin)
    sh.vertexShader = 'uniform float uRencBack;\n' + sh.vertexShader.replace(/mvPosition\.z -= [\d.]+;/, 'if (isOrthographic) mvPosition.z -= uRencBack; else mvPosition.xyz *= 1.0 + uRencBack / length(mvPosition.xyz);');
    if (!sh.vertexShader.includes('uRencBack / length')) console.warn('ren_pulito: his head\'s outline push was not found');
  };
  m.customProgramCacheKey = () => was + '|rencL';
  m.needsUpdate = true;
}
{
  const rim = ar3Rim, R = RENC.rim, f = x => (+x).toFixed(4);
  ar3Rim = function (m) {
    const had = m && m.userData.arRim, r = rim.apply(this, arguments);
    if (had || !RENC.on || !R.on || !m || !m.userData.rencRim || m.userData.rencDone) return r;
    m.userData.rencDone = true;
    const prev = m.onBeforeCompile, key = m.customProgramCacheKey();
    m.onBeforeCompile = (sh, rr) => {
      prev.call(m, sh, rr);
      sh.uniforms.uRencK = RENC.u.uRencK;
      sh.vertexShader = 'varying float vRencW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n\tvRencW = smoothstep(' + f(R.neck[0]) + ', ' + f(R.neck[1]) + ', position.y);');
      sh.fragmentShader = 'varying float vRencW;\nuniform float uRencK;\n' + sh.fragmentShader.replace('gl_FragColor = vec4( outgoingLight + uArRim * arRim, diffuseColor.a );',
        'gl_FragColor = vec4( outgoingLight + uArRim * arRim * mix(1.0, uRencK, vRencW), diffuseColor.a );');
      if (!sh.fragmentShader.includes('uRencK, vRencW)')) console.warn('ren_pulito: the rim light\'s line was not found');
    };
    m.customProgramCacheKey = () => key + '|renc';
    m.needsUpdate = true;
    return r;
  };
}
