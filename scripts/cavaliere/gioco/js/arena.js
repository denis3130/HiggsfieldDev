// L'arena: chiostro gotico in rovina, notte, nebbia bassa. La geometria e le texture nascono in strumenti/arena/*.py.
//   const arena = await creaArena({ THREE, scena, renderer, qualita: 'alta' | 'media' | 'bassa' })
// La nebbia è scritta nei "chunk" di three, quindi vale anche per il personaggio e i nemici (basta che il materiale abbia fog: true).
// Va creata prima di compilare gli altri materiali. scena.fog.density non è una densità: porta il tempo allo shader.

const QUI = new URL('../assets/arena/', import.meta.url).href;
const NORD = 'vec3(.075,.262,-.96)';                       // verso il disco della luna (basso, dietro il finestrone)
const LUCE = [.27, .66, -.70];                           // da dove arriva la sua luce (più alta del disco: ombre leggibili)

// ------------------------------------------------------------------ nebbia
const GLSL_ARIA = /* glsl */`
vec3 ariaColore(vec3 d) {
  float s = max(dot(d, normalize(${NORD})), 0.), a = clamp(d.y * 1.9 + .06, 0., 1.);
  vec3 c = mix(vec3(.060, .079, .102), vec3(.0125, .0175, .0255), sqrt(a));
  return c + vec3(.085, .112, .140) * (pow(s, 7.) * .42 + pow(s, 48.) * .50);
}`;
const GLSL_NEBBIA = /* glsl */`
${GLSL_ARIA}
float nebbiaBanco(vec2 p, float t) { return sin(p.x * .47 + t * .11 + sin(p.y * .39 - t * .07) * 1.7) * sin(p.y * .53 - t * .05 + sin(p.x * .31 + t * .06) * 1.9); }
vec3 nebbia(vec3 col) {
  vec3 r = vFogP - cameraPosition; float L = length(r); vec3 d = r / max(L, .001); float t = fogDensity;
  float y0 = max(cameraPosition.y, 0.) / .85, y1 = max(vFogP.y, -.1) / .85, dy = y1 - y0;
  float strato = abs(dy) < .01 ? exp(-y0) : (exp(-y0) - exp(-y1)) / dy;                            // media lungo il raggio di exp(-quota)
  vec2 a = mix(cameraPosition.xz, vFogP.xz, .55), b = vFogP.xz;
  float banchi = 1. + .42 * nebbiaBanco(a, t) + .36 * nebbiaBanco(b * 1.9 + 7., t * 1.6);
  float f = 1. - exp(-L * (.0125 + .088 * strato * banchi));
  return mix(col, ariaColore(vec3(d.x, d.y * .55, d.z)) * (1. + .55 * strato * banchi) * fogColor, min(f, .955));
}`;
function installaNebbia(THREE) {
  const C = THREE.ShaderChunk;
  if (C.fog_pars_fragment.includes('ariaColore')) return;
  C.fog_pars_vertex = '#ifdef USE_FOG\n varying vec3 vFogP;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n vFogP = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG\n uniform vec3 fogColor; uniform float fogDensity; varying vec3 vFogP;\n${GLSL_NEBBIA}\n#endif`;
  // prima del tono, in luce lineare: così il colore è lo stesso con o senza passate finali
  C.opaque_fragment += '\n#ifdef USE_FOG\n gl_FragColor.rgb = nebbia(clamp(gl_FragColor.rgb, 0., 24.));\n#define NEBBIA_FATTA\n#endif\n';
  C.fog_fragment = '#if defined(USE_FOG) && !defined(NEBBIA_FATTA)\n gl_FragColor.rgb = nebbia(gl_FragColor.rgb);\n#endif';
}

// ------------------------------------------------------------------ materiali
const SPORCO_V = s => s.replace('#include <common>', '#include <common>\nattribute vec4 sporco; varying vec4 vSporco;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSporco = sporco;');
// sui bordi dei triangoli l'antialias legge valori fuori scala: senza limite nascono puntini accesissimi che il bagliore allarga
const SPORCO_F = s => s.replace('#include <common>', '#include <common>\nvarying vec4 vSporco;\n#define vSporco clamp(vSporco, 0., 1.)');
const OMBRA = /* glsl */`
  float ambientOcclusion = OMBRA_QUI;
  reflectedLight.indirectDiffuse *= computeMultiBounceOcclusion(ambientOcclusion, material.diffuseContribution);
  reflectedLight.indirectSpecular *= computeMultiBounceOcclusion(computeSpecularOcclusion(saturate(dot(geometryNormal, geometryViewDir)), ambientOcclusion, material.roughness), material.specularColorBlended) * ambientOcclusion;
  reflectedLight.directDiffuse *= mix(.45, 1., ambientOcclusion);`;
function materialePietra(THREE, tx) {
  const m = new THREE.MeshStandardMaterial({ map: tx.pietra_colore, normalMap: tx.pietra_nr, roughness: 1 });
  m.onBeforeCompile = s => {
    s.vertexShader = SPORCO_V(s.vertexShader);
    s.fragmentShader = SPORCO_F(s.fragmentShader)
      .replace('#include <map_fragment>', /* glsl */`
        vec3 tinta = texture2D(map, vMapUv).rgb, nr = texture2D(normalMap, vNormalMapUv).rgb; float lum = dot(tinta, vec3(.33));
        tinta = mix(vec3(lum), tinta, .72) * mix(.42, 1.5, vSporco.b) * mix(vec3(.88, .97, 1.08), vec3(1.05, 1., .91), vSporco.a);
        float muschio = smoothstep(.40, .74, vSporco.g + (.20 - lum) * .9);
        tinta = mix(tinta, mix(vec3(.010, .014, .006), vec3(.050, .062, .024), lum * 3.2), muschio * .88);
        diffuseColor.rgb = tinta * mix(.72, 1., vSporco.r);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(mix(nr.b - .16 * smoothstep(.62, .25, vSporco.b), .96, muschio), .3, 1.);')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(nr.rg * 2. - 1., 0.); mapN.z = sqrt(saturate(1. - dot(mapN.xy, mapN.xy))); mapN.xy *= 1.15; normal = normalize(tbn * mapN);')
      .replace('#include <aomap_fragment>', OMBRA.replace('OMBRA_QUI', 'vSporco.r'));
  };
  return m;
}
function materialeFerro(THREE, tx) {
  const m = new THREE.MeshStandardMaterial({ map: tx.ferro_colore, normalMap: tx.ferro_nr, roughness: 1, metalness: .72, color: 0xb9b6b2 });
  m.onBeforeCompile = s => {
    s.vertexShader = SPORCO_V(s.vertexShader);
    s.fragmentShader = SPORCO_F(s.fragmentShader)
      .replace('#include <roughnessmap_fragment>', 'vec3 nr = texture2D(normalMap, vNormalMapUv).rgb; float roughnessFactor = nr.b;')
      .replace('#include <normal_fragment_maps>', 'vec3 mapN = vec3(nr.rg * 2. - 1., 0.); mapN.z = sqrt(saturate(1. - dot(mapN.xy, mapN.xy))); normal = normalize(tbn * mapN);')
      .replace('#include <aomap_fragment>', OMBRA.replace('OMBRA_QUI', 'vSporco.r'));
  };
  return m;
}
function materialeCera(THREE) {
  // cera vecchia: ingiallita, più scura dove si è posata la polvere; il controluce la attraversa un poco
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .46 });
  m.onBeforeCompile = s => {
    s.vertexShader = SPORCO_V(s.vertexShader);
    s.fragmentShader = SPORCO_F(s.fragmentShader)
      .replace('#include <map_fragment>', 'float stoppino = step(vSporco.b, .1); diffuseColor.rgb = mix(mix(vec3(.17, .125, .070), vec3(.46, .385, .265), smoothstep(.25, .95, vSporco.r)), vec3(.008), stoppino);')
      .replace('#include <aomap_fragment>', OMBRA.replace('OMBRA_QUI', 'vSporco.r') + '\nreflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.030, .038, .048) * (1. - stoppino);');
  };
  return m;
}
function materialePiante(THREE, tx) {
  const m = new THREE.MeshLambertMaterial({ map: tx.piante, alphaTest: .42, side: THREE.DoubleSide, color: 0x8f8f8a });
  m.onBeforeCompile = s => {
    s.vertexShader = SPORCO_V(s.vertexShader);
    s.fragmentShader = SPORCO_F(s.fragmentShader)
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= (vMapUv.x < .5 ? mix(1., 2.1, vSporco.b) * smoothstep(-.2, .7, vMapUv.y) : mix(1.6, 3.2, vSporco.b)) * vSporco.r * mix(vec3(1.), vec3(1.15, .95, .8), vSporco.a);')
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  return m;
}
function materialeSuolo(THREE, tx, uniformi, bassa) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1 });
  m.defines = { ...m.defines, ...(bassa ? { BASSA: 1 } : {}) };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, uniformi, { tLC: { value: tx.lastre_colore }, tLN: { value: tx.lastre_nh }, tTC: { value: tx.terra_colore }, tTN: { value: tx.terra_nh }, tM: { value: tx.maschera } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tLC, tLN, tTC, tTN, tM; uniform samplerCube tSpecchio; uniform float specchio;')
      .replace('#include <map_fragment>', /* glsl */`
        vec2 P = vFogP.xz, uvL = vec2(P.x, -P.y) * .25, uvT = mat2(.8, .6, -.6, .8) * vec2(P.x, -P.y) * .5;
        vec3 ma = texture2D(tM, vec2((P.x + 16.) / 32., 1. - (P.y + 13.) / 26.)).rgb, lc = texture2D(tLC, uvL).rgb, ln = texture2D(tLN, uvL).rgb, tc = texture2D(tTC, uvT).rgb, tn = texture2D(tTN, uvT).rgb;
        float terra = smoothstep(.0, .17, ma.g * 1.12 + (tn.b - .45) * .34 - ln.b * .93);
        float quota = mix(ln.b, .34 + tn.b * .38, terra), livello = ma.b * 1.08 - quota;
        float acqua = smoothstep(.0, .055, livello), umido = smoothstep(-.42, .02, livello);
        lc *= mix(.52, 1.50, ma.r); tc *= mix(.5, 1.1, min(1., ma.r * 2.));
        diffuseColor.rgb = mix(lc, tc, terra) * mix(1., .46, umido) * mix(1., .30, acqua);
        vec2 nt = mix(ln.rg, tn.rg, terra) * 2. - 1.; if (terra > .0) nt = mix(nt, mat2(.8, -.6, .6, .8) * (tn.rg * 2. - 1.), terra);
        nt *= mix(1.25, .015, acqua);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(mix(.70 - .22 * (1. - ln.b), .92, terra), .34, umido * .85), .055, acqua);')
      .replace('#include <normal_fragment_maps>', 'vec3 nM = normalize(vec3(nt.x, sqrt(max(.05, 1. - dot(nt, nt))), -nt.y) + vec3(0.)); vec3 nG = transpose(mat3(viewMatrix)) * normal; normal = normalize(mat3(viewMatrix) * normalize(vec3(nM.x + nG.x, nM.y, nM.z + nG.z)));')
      .replace('#include <aomap_fragment>', OMBRA.replace('OMBRA_QUI', 'clamp(ma.r * 1.7, .12, 1.) * mix(.55, 1., smoothstep(.25, .62, quota))') + /* glsl */`
        reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.3));      // la luna sulla pietra bagnata luccica, non brucia
        reflectedLight.indirectSpecular *= .55 * (1. - acqua * specchio);
        // le pozze riflettono il chiostro ripreso una volta sola dal centro, corretto per la posizione
        if (acqua * specchio > .01) {
          vec3 V_ = normalize(vFogP - cameraPosition), R_ = reflect(V_, normalize(transpose(mat3(viewMatrix)) * normal)); R_.y = abs(R_.y) + .001;
          vec3 k = max((vec3(13., 8.5, 10.3) - vFogP) / R_, (vec3(-13., -8.5, -10.3) - vFogP) / R_); float q = min(min(k.x, k.y), k.z);
          vec3 dir = vFogP + R_ * q - vec3(0., 1.5, 0.); float F = .03 + .97 * pow(1. - saturate(-V_.y), 5.);
          reflectedLight.indirectSpecular += textureCube(tSpecchio, vec3(-dir.x, dir.yz)).rgb * F * acqua * specchio;
        }`);
  };
  return m;
}

// ------------------------------------------------------------------ dati
const byte = s => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u.buffer; };
function geometria(THREE, d) {
  const g = new THREE.BufferGeometry(), n = d.n, p = new Int16Array(byte(d.p)), pos = new Float32Array(n * 3);
  for (let i = 0; i < pos.length; i++) pos[i] = p[i] * d.s;
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  if (d.t) {
    const q = new Int8Array(byte(d.q)), nn = new Int8Array(n * 4); for (let i = 0; i < n; i++) { nn[i * 4] = q[i * 3]; nn[i * 4 + 1] = q[i * 3 + 1]; nn[i * 4 + 2] = q[i * 3 + 2]; }
    g.setAttribute('normal', new THREE.BufferAttribute(nn, 4, true));
    const t = new Int16Array(byte(d.t)), uv = new Float32Array(n * 2); for (let i = 0; i < uv.length; i++) uv[i] = t[i] / 1024;
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('sporco', new THREE.BufferAttribute(new Uint8Array(byte(d.c)), 4, true));
  }
  g.setIndex(new THREE.BufferAttribute(d.i32 ? new Uint32Array(byte(d.i)) : new Uint16Array(byte(d.i)), 1));
  return g;
}

// ------------------------------------------------------------------ cielo, ambiente, atmosfera
const CIELO_V = 'varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }';
function cielo(THREE, tx, tempo) {
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { t: tempo, nuvole: { value: tx.nuvole } }, vertexShader: CIELO_V, fragmentShader: /* glsl */`
    varying vec3 vD; uniform float t; uniform sampler2D nuvole; ${GLSL_ARIA}
    void main() {
      vec3 d = normalize(vD), l = normalize(${NORD}); vec3 c = ariaColore(vec3(d.x, d.y * .55, d.z)); float su = max(d.y, 0.), s = dot(d, l);
      vec2 q = d.xz / (d.y + .34); float n = texture2D(nuvole, q * .16 + t * .0009).r * .62 + texture2D(nuvole, q * .41 - t * .0013).g * .38; n = smoothstep(.36, .74, n);
      // disco: mari appena visibili, bordo più scuro, velature che gli passano davanti
      vec3 u = normalize(cross(l, vec3(0., 1., 0.))), w = cross(u, l); vec2 k = vec2(dot(d, u), dot(d, w)) / .060; float r = length(k), disco = smoothstep(1.02, .96, r) * step(0., s);
      float mari = texture2D(nuvole, k * .11 + .37).b * .6 + texture2D(nuvole, k * .045 + .11).r * .4; vec3 luna = vec3(.80, .86, .92) * mix(.42, 1.05, smoothstep(.30, .72, mari)) * (1. - .35 * r * r);
      float alone = pow(max(s, 0.), 260.) * .34 + pow(max(s, 0.), 26.) * .10;
      c += vec3(.42, .52, .62) * n * (alone * 1.1 + .020 * smoothstep(-.05, .5, su)) + vec3(.40, .50, .60) * alone * .5; c = mix(c, luna * 1.15, disco * mix(1., .40, n));
      float stelle = step(.9975, fract(sin(dot(floor(d.xz / (d.y + .5) * 190.), vec2(12.99, 78.23))) * 43758.5)) * smoothstep(.30, .7, su) * (1. - n); c += stelle * .10;
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor.rgb += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.;
    }` });
  const o = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), m); o.frustumCulled = false; o.renderOrder = 10; o.name = 'cielo'; return o;
}
function mappaAmbiente(THREE, renderer) {
  // quello che il metallo e la pietra "vedono": notte, una finestra fredda alta a destra, un chiarore caldo basso a sinistra
  const s = new THREE.Scene(), m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, vertexShader: CIELO_V, fragmentShader: /* glsl */`
    varying vec3 vD; float g(vec3 d, vec3 a, float w) { return exp(-(1. - dot(d, normalize(a))) / w); }
    void main() { vec3 d = normalize(vD); vec3 c = mix(vec3(.020, .021, .023), mix(vec3(.085, .105, .130), vec3(.050, .066, .090), smoothstep(.1, 1., d.y)), smoothstep(-.35, .18, d.y));
      vec3 f = normalize(vec3(.62, .62, -.50)), u = normalize(cross(f, vec3(0., 1., 0.))), v = cross(u, f); vec2 p = vec2(dot(d, u), dot(d, v)); float fin = smoothstep(.30, .24, abs(p.x)) * smoothstep(.46, .38, abs(p.y)) * smoothstep(.015, .03, abs(abs(p.x) - .12)) * step(0., dot(d, f));
      c += vec3(2.1, 2.7, 3.5) * fin + vec3(.50, .66, .86) * g(d, vec3(.5, .7, -.6), .22) + vec3(.16, .20, .26) * g(d, vec3(-.2, .5, .9), .25);
      c += vec3(1., .50, .19) * g(d, vec3(-.95, .06, .35), .05) * .55; gl_FragColor = vec4(c, 1.); }` });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), m)); const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, .02, .1, 10); m.dispose(); pm.dispose(); return rt;
}
function raggi(THREE, tx, tempo) {
  // lame di luce dal finestrone: due fogli per luce, seguono la direzione vera della luna e svaniscono di taglio e da vicino
  const L = new THREE.Vector3(...LUCE).normalize().multiplyScalar(-1), pos = [], uv = [], nor = [], idx = [], luci = [[-2.1, 2.1, 5.4, .62], [-.7, 2.1, 5.4, .62], [.7, 2.1, 5.4, .62], [2.1, 2.1, 5.2, .62], [0, 6.7, 8.5, .9]];
  const foglio = (a, b, f0) => {
    const n = new THREE.Vector3().subVectors(b, a).cross(L).normalize(), i = pos.length / 3;
    for (let k = 0; k <= 6; k++) for (const [p, u] of [[a, 0], [b, 1]]) { const l = Math.min((p.y - .02) / -L.y, 13) * k / 6; pos.push(p.x + L.x * l, p.y + L.y * l, p.z + L.z * l); uv.push(u + f0, k / 6); nor.push(n.x, n.y, n.z); }
    for (let k = 0; k < 6; k++) { const o = i + k * 2; idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); }
  };
  luci.forEach(([x, y0, y1, w], j) => { const z = -10.88, V = (a, b) => new THREE.Vector3(a, b, z); foglio(V(x, y0), V(x, y1), j * 2); foglio(V(x - w, (y0 + y1) / 2 + .6), V(x + w, (y0 + y1) / 2 + .6), j * 2 + 20); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { t: tempo, nuvole: { value: tx.nuvole } }, vertexShader: 'varying vec2 vU; varying vec3 vN, vP; void main() { vU = uv; vN = normal; vP = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragmentShader: /* glsl */`
    varying vec2 vU; varying vec3 vN, vP; uniform float t; uniform sampler2D nuvole;
    void main() { vec3 v = vP - cameraPosition; float D = length(v), taglio = abs(dot(v / D, normalize(vN))); float u = fract(vU.x); float a = smoothstep(0., .22, u) * smoothstep(1., .78, u);
      a *= .55 + .9 * texture2D(nuvole, vec2(vU.x * .23, vU.y * .10 - t * .004)).b * texture2D(nuvole, vP.xz * .09 + vec2(t * .006, vP.y * .11)).r; a *= smoothstep(1., .35, vU.y) * smoothstep(0., .06, vU.y) * smoothstep(.06, .42, taglio) * smoothstep(1.2, 4.5, D) * smoothstep(-.30, .25, -v.z / D);
      gl_FragColor = vec4(vec3(.40, .47, .54) * a * .085, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(g, m); o.name = 'raggi'; o.renderOrder = 20; return o;
}
function banchi(THREE, tx, tempo, quanti) {
  // banchi di nebbia: poche carte larghe e basse, sempre rivolte alla camera, che si sciolgono verso terra, ai lati e da vicino
  const posti = [[-10.6, -5, 5], [-10.8, 1.5, 6], [-10.2, 7.2, 5], [10.4, -7, 5], [10.6, 2.5, 5.5], [10.2, 7.6, 4.6], [-4.6, -8, 4.4], [4.8, -7.7, 4.4], [0, -6.8, 6], [-3.6, 8.2, 4.6], [4, 8.3, 4.6], [-16, 3, 9], [-20, -1, 10], [0, 14, 8]].slice(0, quanti);
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('posto', new THREE.InstancedBufferAttribute(new Float32Array(posti.flat()), 3)); g.instanceCount = posti.length;
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: tempo, nuvole: { value: tx.nuvole } }, vertexShader: /* glsl */`
    attribute vec3 posto; uniform float t; varying vec2 vU; varying float vS, vD;
    void main() { vec3 c = vec3(posto.x + sin(t * .05 + posto.y) * .8, -.05, posto.y + cos(t * .04 + posto.x) * .6), v = c - cameraPosition; v.y = 0.; float D = length(v); vec3 l = normalize(vec3(-v.z, 0., v.x)); vec3 p = c + l * position.x * posto.z * .5 + vec3(0., position.y * posto.z * .32, 0.); vU = position.xy; vS = posto.x * .37 + posto.y * .13; vD = D; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }`, fragmentShader: /* glsl */`
    varying vec2 vU; varying float vS, vD; uniform float t; uniform sampler2D nuvole;
    void main() { vec2 q = vec2(vU.x * .22 + vS, vU.y * .16); float n = texture2D(nuvole, q + vec2(t * .0035, -t * .001)).r * .6 + texture2D(nuvole, q * 2.1 - vec2(t * .005, 0.)).b * .4; float a = smoothstep(.30, .72, n - .22 * vU.y) * (1. - vU.x * vU.x) * smoothstep(0., .28, vU.y) * pow(1. - vU.y, 1.4) * smoothstep(2.2, 7., vD);
      gl_FragColor = vec4(vec3(.083, .107, .134), a * .62);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 15; o.name = 'banchi'; return o;
}
function pulviscolo(THREE, tempo, n, scala) {
  const p = new Float32Array(n * 3), s = new Float32Array(n); let q = 7; const r = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < n; i++) { p[i * 3] = (r() - .5) * 16; p[i * 3 + 1] = r() * 5; p[i * 3 + 2] = (r() - .5) * 16; s[i] = r(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('caso', new THREE.BufferAttribute(s, 1));
  // le particelle abitano una scatola di 16 m che segue la camera e si ripete
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: tempo, scala }, vertexShader: /* glsl */`
    attribute float caso; uniform float t, scala; varying float vA; void main() { vec3 p = position + vec3(sin(t * .13 + caso * 40.) * .5 + t * .05, sin(t * .09 + caso * 90.) * .35 - t * .018, cos(t * .11 + caso * 70.) * .5); p.xz = mod(p.xz - cameraPosition.xz + 8., 16.) - 8. + cameraPosition.xz; p.y = mod(p.y, 5.) + .1; vec4 v = viewMatrix * vec4(p, 1.); float D = -v.z;
      vA = smoothstep(.6, 1.6, D) * smoothstep(8., 4., D) * (.35 + .65 * sin(t * (.4 + caso) + caso * 60.)) * (.4 + .6 * caso); gl_Position = projectionMatrix * v; gl_PointSize = clamp(scala * (.007 + .010 * caso) / max(D, .3), 1.2, 9.); }`, fragmentShader: /* glsl */`
    varying float vA; void main() { float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.26, .33, .40) * max(vA, 0.) * smoothstep(1., .1, r) * .8, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` });
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 21; o.name = 'pulviscolo'; return o;
}

// ------------------------------------------------------------------ lanterna di riposo
function creaLanterna(THREE, d, zone, mat, tempo) {
  const g = new THREE.Group(), cor = new THREE.Group(); g.name = 'lanterna'; cor.position.set(...d.gancio); g.add(cor);
  const vetro = new THREE.MeshStandardMaterial({ color: 0x57422a, roughness: .22, transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false, emissive: 0xff8a35, emissiveIntensity: 0 }), forza = { value: 0 };
  vetro.onBeforeCompile = s => { s.uniforms.forza = forza; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vPan;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvPan = uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vPan; uniform float forza;').replace('#include <emissivemap_fragment>', 'vec2 pq = vec2(fract(vPan.x) - .5, vPan.y - .52); float cal = exp(-dot(pq * vec2(1.5, 1.7), pq * vec2(1.5, 1.7)) * 3.2); totalEmissiveRadiance = vec3(1., .43, .12) * cal * forza * 1.9; diffuseColor.a = mix(diffuseColor.a + (1. - vPan.y) * .18, .78, forza * cal); diffuseColor.rgb *= .6 + .6 * smoothstep(.0, .9, vPan.y);'); };
  cor.add(new THREE.Mesh(zone.lanternaCorpo, mat.ferro), new THREE.Mesh(zone.lanternaCero, mat.cera)); const v = new THREE.Mesh(zone.lanternaVetro, vetro); v.renderOrder = 12; cor.add(v); cor.children[0].castShadow = false;
  // fiamma e alone: una carta sola rivolta alla camera, dipinta nello shader
  const F = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: tempo, forza }, vertexShader: 'varying vec2 vU; void main() { vU = uv - .5; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.z += .16; gl_Position = projectionMatrix * (c + vec4(position.xy * 1.7, 0., 0.)); }', fragmentShader: /* glsl */`
    varying vec2 vU; uniform float t, forza; void main() { vec2 p = vU * 1.7; float o = sin(t * 9.) * .5 + sin(t * 14.3 + 1.) * .3, r = length(p * vec2(1., .9)); vec2 q = p - vec2(o * .006 * smoothstep(-.03, .09, p.y), 0.); float y = (q.y + .045) / .125, w = .021 * sqrt(max(y, 0.)) * (1.15 - y) * 1.7; float f = smoothstep(w, w * .25, abs(q.x)) * step(0., y) * smoothstep(1., .7, y);
      vec3 c = vec3(1., .40, .11) * (exp(-r * r * 26.) * .28 + exp(-r * 4.2) * .15 * smoothstep(.85, .35, r)) * (1. + .10 * o) + mix(vec3(1., .42, .10), vec3(1., .86, .52), smoothstep(.75, .1, y)) * f * 2.6; gl_FragColor = vec4(c * forza, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` })); F.position.y = d.y0 + .285; F.renderOrder = 22; F.visible = false; cor.add(F);
  const luce = new THREE.PointLight(0xffa458, 0, 9, 1.7); luce.position.set(0, d.y0 + .27, 0); cor.add(luce);
  const L = { pos: new THREE.Vector3(d.base[0], 0, d.base[1]), oggetto: g, accesa: false, accendi() { L.accesa = true; }, spegni() { L.accesa = false; },
    aggiorna(dt, t) { const f = forza.value + ((L.accesa ? 1 : 0) - forza.value) * (1 - Math.exp(-dt * 2.6)); forza.value = f < .002 ? 0 : f; F.visible = f > .01; luce.intensity = 7.5 * f * (1 + .05 * Math.sin(t * 9.1) + .04 * Math.sin(t * 15.7 + 2) + .03 * Math.sin(t * 4.3)); cor.rotation.set(Math.sin(t * .83) * .020 + Math.sin(t * 1.9) * .006, Math.sin(t * .31) * .10, Math.sin(t * .67 + 1) * .026); } };
  return L;
}

// ------------------------------------------------------------------ collisioni
function creaCollisioni(d) {
  const C = d.cerchi, S = d.segmenti, G = d.griglia, Q = new Int16Array(byte(G.quote)), T = new Uint8Array(byte(G.tipo)), cl = (v, a, b) => v < a ? a : v > b ? b : v;
  const suolo = (x, z) => { const u = cl((x - G.x0) / G.passo, 0, G.nx - 1.001), v = cl((z - G.z0) / G.passo, 0, G.nz - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * G.nx + i; return ((Q[k] * (1 - a) + Q[k + 1] * a) * (1 - b) + (Q[k + G.nx] * (1 - a) + Q[k + G.nx + 1] * a) * b) / 1000; };
  const superficie = (x, z) => ['pietra', 'terra', 'acqua'][T[cl(Math.round((z - G.z0) / G.passo), 0, G.nz - 1) * G.nx + cl(Math.round((x - G.x0) / G.passo), 0, G.nx - 1)]];
  // distanza dal bordo di un segmento largo (capsula); riempie n con la direzione per uscirne
  const n = { x: 0, z: 0 };
  const dalSegmento = (s, x, z) => { const ax = s[2] - s[0], az = s[3] - s[1], l = ax * ax + az * az, t = l > 1e-9 ? cl(((x - s[0]) * ax + (z - s[1]) * az) / l, 0, 1) : 0, dx = x - s[0] - ax * t, dz = z - s[1] - az * t, D = Math.hypot(dx, dz); if (D > 1e-5) { n.x = dx / D; n.z = dz / D; } else { n.x = -Math.sign(x || 1); n.z = 0; } return D - s[4]; };
  const muovi = (pos, raggio = .4) => {
    for (let giro = 0; giro < 4; giro++) {
      let tocca = false;
      for (const c of C) { const dx = pos.x - c[0], dz = pos.z - c[1], D = Math.hypot(dx, dz), r = c[2] + raggio; if (D < r) { const k = D > 1e-5 ? r / D : 0; pos.x = k ? c[0] + dx * k : c[0] + r; pos.z = k ? c[1] + dz * k : c[1]; tocca = true; } }
      for (const s of S) { const D = dalSegmento(s, pos.x, pos.z) - raggio; if (D < 0) { pos.x -= n.x * D; pos.z -= n.z * D; tocca = true; } }
      pos.x = cl(pos.x, -12.6 + raggio, 13.0 - raggio); pos.z = cl(pos.z, -10.2 + raggio, 10.15 - raggio);
      if (!tocca) break;
    }
    pos.y = suolo(pos.x, pos.z); return pos;
  };
  // quanta strada libera ha la camera da `da` verso `a`: si avanza sempre della distanza dall'ostacolo più vicino
  const vista = (da, a, raggio = .25) => {
    const dx = a.x - da.x, dy = a.y - da.y, dz = a.z - da.z, L = Math.hypot(dx, dy, dz); if (L < 1e-4) return 0; let t = 0;
    for (let i = 0; i < 40 && t < L; i++) {
      const x = da.x + dx * t / L, y = da.y + dy * t / L, z = da.z + dz * t / L; let D = y - suolo(x, z) + .08;
      for (const c of C) if (y - raggio < c[3]) D = Math.min(D, Math.hypot(x - c[0], z - c[1]) - c[2]);
      for (const s of S) if (y - raggio < s[5]) D = Math.min(D, dalSegmento(s, x, z));
      D = Math.min(D, 13.1 - Math.abs(x), 10.3 - Math.abs(z)) - raggio; if (D < .012) return t; t += Math.max(D, .03);
    }
    return Math.min(t, L);
  };
  return { suolo, superficie, muovi, vista };
}

// ------------------------------------------------------------------ montaggio
export async function creaArena({ THREE, scena, renderer, qualita = 'alta' }) {
  const bassa = qualita === 'bassa', alta = qualita === 'alta'; installaNebbia(THREE);
  const car = new THREE.TextureLoader(), aniso = Math.min(renderer.capabilities.getMaxAnisotropy(), alta ? 8 : bassa ? 2 : 4), tx = {}, k1 = alta ? '' : '_1k';
  const una = async (nome, colore, file = nome) => { const t = await car.loadAsync(QUI + file + '.webp'); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (colore) t.colorSpace = THREE.SRGBColorSpace; tx[nome] = t; };
  const [d] = await Promise.all([fetch(QUI + (bassa ? 'arena_bassa.json' : 'arena.json')).then(r => r.json()),
    una('pietra_colore', 1), una('pietra_nr'), una('lastre_colore', 1, 'lastre_colore' + k1), una('lastre_nh', 0, 'lastre_nh' + k1), una('terra_colore', 1), una('terra_nh'), una('ferro_colore', 1), una('ferro_nr'), una('nuvole'), una('maschera'), una('piante', 1), una('fondale')]);
  tx.maschera.wrapS = tx.maschera.wrapT = tx.fondale.wrapS = tx.fondale.wrapT = tx.piante.wrapS = tx.piante.wrapT = THREE.ClampToEdgeWrapping;

  const radice = new THREE.Group(), tempo = { value: 0 }, scala = { value: 700 }, usati = []; radice.name = 'arena'; scena.add(radice);
  scena.fog = new THREE.FogExp2(0xffffff, 0); scena.background = null;
  let rtAmb = mappaAmbiente(THREE, renderer), ambiente = rtAmb.texture; scena.environment = ambiente; scena.environmentIntensity = .85;
  const specchio = { tSpecchio: { value: null }, specchio: { value: 0 } };
  const mat = { pietra: materialePietra(THREE, tx), ferro: materialeFerro(THREE, tx), cera: materialeCera(THREE), piante: materialePiante(THREE, tx), suolo: materialeSuolo(THREE, tx, specchio, bassa), fondale: new THREE.MeshBasicMaterial({ color: 0x05070a, alphaMap: tx.fondale, alphaTest: .5, side: THREE.DoubleSide }) };
  const zone = {}; for (const [n, z] of Object.entries(d.zone)) {
    zone[n] = geometria(THREE, z); usati.push(zone[n]); if (n.startsWith('lanternaC') || z.m === 'vetro') continue;
    const o = new THREE.Mesh(zone[n], mat[z.m]); o.name = n; o.matrixAutoUpdate = false; o.receiveShadow = z.m !== 'fondale'; o.castShadow = n === 'traforo' || n === 'cera'; radice.add(o);
  }
  // un guscio grossolano getta l'ombra di tutta la pietra in una chiamata sola; a schermo non disegna nulla
  const guscio = new THREE.Mesh(geometria(THREE, d.ombra), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: THREE.DoubleSide })); guscio.castShadow = true; guscio.geometry.setDrawRange(0, 0); guscio.onBeforeShadow = () => guscio.geometry.setDrawRange(0, Infinity); guscio.onAfterShadow = () => guscio.geometry.setDrawRange(0, 0); guscio.name = 'guscio'; guscio.renderOrder = -1; guscio.matrixAutoUpdate = false; radice.add(guscio); mat.pietra.shadowSide = THREE.DoubleSide;

  const luna = new THREE.DirectionalLight(0xa9c2de, 2.6), dirL = new THREE.Vector3(...LUCE).normalize(), mezzo = alta ? 11 : 9; luna.castShadow = true; luna.shadow.mapSize.setScalar(alta ? 2048 : 1024);
  Object.assign(luna.shadow.camera, { left: -mezzo, right: mezzo, top: mezzo, bottom: -mezzo, near: 1, far: 52 }); luna.shadow.bias = -.0006; luna.shadow.normalBias = .035; luna.shadow.radius = 2.2; radice.add(luna, luna.target);
  const cielo2 = new THREE.HemisphereLight(0x8fa6c0, 0x2e3034, .85), riemp = new THREE.DirectionalLight(0x7f95b2, .50); riemp.position.set(-.55, .62, .75); radice.add(cielo2, riemp, riemp.target);
  const Lx = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), dirL).normalize(), Ly = new THREE.Vector3().crossVectors(dirL, Lx), passo = 2 * mezzo / luna.shadow.mapSize.x, cen = new THREE.Vector3();
  const seguiLuna = p => { const a = Math.round(p.dot(Lx) / passo) * passo, b = Math.round(p.dot(Ly) / passo) * passo; cen.copy(Lx).multiplyScalar(a).addScaledVector(Ly, b).addScaledVector(dirL, p.dot(dirL)); luna.target.position.copy(cen); luna.position.copy(cen).addScaledVector(dirL, 28); };

  const volta = cielo(THREE, tx, tempo); radice.add(volta); const extra = [raggi(THREE, tx, tempo), banchi(THREE, tx, tempo, alta ? 14 : bassa ? 7 : 11), pulviscolo(THREE, tempo, alta ? 220 : bassa ? 70 : 140, scala)]; radice.add(...extra);
  const lanterna = creaLanterna(THREE, d.lanterna, zone, mat, tempo); radice.add(lanterna.oggetto);
  const col = creaCollisioni(d); lanterna.pos.y = col.suolo(lanterna.pos.x, lanterna.pos.z);
  const centro = new THREE.Vector3(0, 0, 1), dim = new THREE.Vector2(); seguiLuna(centro);

  // il chiostro visto dal centro, per le pozze: sei riprese piccole, una volta sola
  let rtSpecchio = null; const ritrae = () => {
    const cc = new THREE.CubeCamera(.1, 90, rtSpecchio); cc.position.set(0, 1.5, 0); radice.add(cc); specchio.tSpecchio.value = null; specchio.specchio.value = 0;
    const altri = scena.children.filter(o => o !== radice && o.visible); altri.forEach(o => { o.visible = false; }); extra[2].visible = false; const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; cc.update(renderer, scena); renderer.toneMapping = tm; altri.forEach(o => { o.visible = true; }); extra[2].visible = true; radice.remove(cc); specchio.tSpecchio.value = rtSpecchio.texture; specchio.specchio.value = 1;
  };
  if (!bassa) {
    rtSpecchio = new THREE.WebGLCubeRenderTarget(alta ? 256 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); ritrae();
  } else { const v = new THREE.WebGLCubeRenderTarget(1); rtSpecchio = v; specchio.tSpecchio.value = v.texture; }

  // il telefono può riprendersi la scheda video e poi ridarla: queste due immagini dipinte non tornano da sole, e senza l'ambiente l'armatura resta nera
  renderer.domElement.addEventListener('webglcontextrestored', () => { rtAmb = mappaAmbiente(THREE, renderer); if (scena.environment === ambiente) scena.environment = rtAmb.texture; ambiente = rtAmb.texture; if (!bassa) ritrae(); });

  return {
    ...col, lanterna, luna, ambiente, radice,
    partenza: { x: .1, z: 5.4, ry: Math.PI }, nemici: [{ x: .4, z: -3.4, ry: 0 }, { x: -3.6, z: -4.6, ry: .4 }, { x: 4.2, z: -3.8, ry: -.4 }, { x: 0, z: -7.2, ry: 0 }],
    aggiorna(dt, t, giocatore) {
      tempo.value = t; scena.fog.density = t; renderer.getDrawingBufferSize(dim); scala.value = dim.y; lanterna.aggiorna(dt, t);
      if (giocatore) centro.set(giocatore.x * .8, 0, giocatore.z * .8 - 1.5); seguiLuna(centro);
    },
    liberazione() {
      scena.remove(radice); if (scena.environment === ambiente) scena.environment = null; scena.fog = null; radice.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
      usati.forEach(g => g.dispose()); Object.values(tx).forEach(x => x.dispose()); rtAmb.dispose(); rtSpecchio.dispose(); luna.shadow.dispose();
    },
  };
}
