// «Gola delle Lanterne»: arena originale di Cieli in frantumi.
// Notte. Si combatte su una terrazza di ardesia con un cerchio d'oro intarsiato, in cima a una gola di colonne di basalto.
// Dal fondo, dove scorre un fiume di luce, salgono centinaia di lanterne di carta; in cielo la luna, le stelle e l'aurora.
// Animazioni: lanterne che salgono e ondeggiano, fiume che scorre, aurora che ondeggia, stelle che brillano, lucciole.
import { THREE, toon, materialeContorno, casuale } from './stile.js';
import { registraArena, KIT } from './arene.js';
const { matrice, pezzo, unisci, piatta, texturaCanvas, creaCielo, GLSL_RUMORE } = KIT;
const PI = Math.PI;

function bagliore(R) {
  return R(texturaCanvas(64, 64, (g) => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.65)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  }, { anisotropia: 1 }));
}

// lastre di ardesia (si ripetono) e il cerchio d'oro intarsiato al centro (un decalco unico)
function texturaLastre(R, rnd) {
  const t = texturaCanvas(512, 512, (g, W) => {
    g.fillStyle = '#3b4060'; g.fillRect(0, 0, W, W);
    const righe = [0, 120, 230, 370, 512];
    for (let r = 0; r < righe.length - 1; r++) {
      let x = -(r % 2) * 90;
      while (x < W) {
        const w = 110 + rnd() * 120, y0 = righe[r], h = righe[r + 1] - righe[r];
        const tono = 52 + rnd() * 16;
        g.fillStyle = `hsl(${228 + rnd() * 10}, ${16 + rnd() * 8}%, ${tono * 0.48}%)`;
        g.fillRect(x + 3, y0 + 3, w - 6, h - 6);
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x + 3, y0 + 3, w - 6, 6);          // bordo alto più chiaro
        g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(x + 3, y0 + h - 9, w - 6, 6);            // bordo basso in ombra
        if (rnd() < 0.35) { g.strokeStyle = 'rgba(20,22,40,0.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x + w * rnd(), y0 + 4); g.lineTo(x + w * rnd(), y0 + h - 4); g.stroke(); }   // crepa
        x += w;
      }
    }
  }, { ripeti: true });
  t.repeat.set(10, 6);
  return R(t);
}
function texturaCerchio(R) {
  return R(texturaCanvas(1024, 1024, (g, W) => {
    const c = W / 2; g.clearRect(0, 0, W, W);
    g.strokeStyle = '#e3b34c'; g.fillStyle = '#e3b34c'; g.lineCap = 'round';
    for (const [r, w] of [[490, 10], [455, 4], [300, 8], [270, 3], [120, 6]]) { g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, PI * 2); g.stroke(); }
    for (let i = 0; i < 24; i++) {                       // raggi tra i due anelli
      const a = (i / 24) * PI * 2; g.lineWidth = i % 3 === 0 ? 6 : 3;
      g.beginPath(); g.moveTo(c + Math.cos(a) * 300, c + Math.sin(a) * 300); g.lineTo(c + Math.cos(a) * 455, c + Math.sin(a) * 455); g.stroke();
    }
    for (let i = 0; i < 8; i++) {                        // otto rombi sull'anello medio
      const a = (i / 8) * PI * 2 + PI / 8, x = c + Math.cos(a) * 378, y = c + Math.sin(a) * 378;
      g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(-26, 0); g.lineTo(0, -12); g.lineTo(26, 0); g.lineTo(0, 12); g.closePath(); g.fill(); g.restore();
    }
    g.beginPath(); g.arc(c, c, 40, 0, PI * 2); g.fill();
  }, { anisotropia: 8 }));
}

function costruisciLanterne(R) {
  const rnd = casuale(7311);
  const gruppo = new THREE.Group(); gruppo.name = 'arena-lanterne';
  const aggiornamenti = [];

  // ---- cielo, luna, stelle, aurora
  gruppo.add(creaCielo(R, { zenit: '#090c28', alto: '#151d4e', medio: '#2a2c68', orizzonte: '#5b4b8f', sole: '#fff6dc', alone: '#9cb4ff', dirSole: new THREE.Vector3(-0.2, 0.27, -1), raggioSole: 0.06, forzaAlone: 0.45, fasce: [0.07, 0.05, 0.28, 0.3] }));
  {
    const n = 900, pos = new Float32Array(n * 3), fase = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const az = (rnd() - 0.5) * PI * 1.4, el = 0.08 + Math.pow(rnd(), 0.7) * 1.3;
      pos.set([Math.sin(az) * Math.cos(el) * 360, Math.sin(el) * 360, -Math.cos(az) * Math.cos(el) * 360], i * 3); fase[i] = rnd() * 6.28;
    }
    const geo = R(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aFase', new THREE.BufferAttribute(fase, 1));
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: { value: 0 } },
      vertexShader: `uniform float uTempo; attribute float aFase; varying float vLuce;
        void main(){ vLuce = 0.55 + 0.45 * sin(uTempo * (1.2 + fract(aFase) * 2.0) + aFase * 7.0); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = 1.6 + 1.6 * fract(aFase * 3.7); gl_Position = projectionMatrix * mv; gl_Position.z = gl_Position.w * 0.99998; }`,
      fragmentShader: `varying float vLuce; void main(){ vec2 d = gl_PointCoord - 0.5; if (dot(d,d) > 0.25) discard; gl_FragColor = vec4(vec3(1.0, 0.97, 0.9) * vLuce, 1.0);
        #include <colorspace_fragment>
      }`,
      depthWrite: false, depthTest: false, fog: false,
    }));
    const stelle = new THREE.Points(geo, mat); stelle.renderOrder = -990; stelle.frustumCulled = false; gruppo.add(stelle);
    aggiornamenti.push((dt, t) => { mat.uniforms.uTempo.value = t; });
  }
  {
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: { value: 0 } },
      vertexShader: `uniform float uTempo; varying vec2 vUv; varying float vX;
        void main(){ vUv = uv; vec3 p = position; p.y += sin(p.x * 0.018 + uTempo * 0.25) * 9.0 + sin(p.x * 0.05 - uTempo * 0.4) * 3.0; p.z += sin(p.x * 0.012 + uTempo * 0.15) * 20.0; vX = p.x;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float uTempo; varying vec2 vUv; varying float vX; ${GLSL_RUMORE}
        void main(){ float strisce = rumore(vec2(vX * 0.06 + uTempo * 0.12, 0.0)) * 0.7 + rumore(vec2(vX * 0.21 - uTempo * 0.3, 3.0)) * 0.5;
          float a = smoothstep(0.0, 0.12, vUv.y) * (1.0 - smoothstep(0.25, 1.0, vUv.y)) * strisce;
          vec3 c = mix(vec3(0.25, 1.0, 0.72), vec3(0.62, 0.42, 1.0), smoothstep(0.15, 0.85, vUv.y + sin(vX * 0.01) * 0.2));
          gl_FragColor = vec4(c * a * 0.32, 1.0);
          #include <colorspace_fragment>
        }`,
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide,
    }));
    for (const [y, z, rz] of [[120, -320, 0.05], [150, -340, -0.07], [100, -300, 0.02]]) {
      const m = new THREE.Mesh(R(new THREE.PlaneGeometry(520, 42, 96, 1)), mat); m.position.set(-40 + rnd() * 80, y, z); m.rotation.z = rz; m.renderOrder = -980; m.frustumCulled = false; gruppo.add(m);
    }
    aggiornamenti.push((dt, t) => { mat.uniforms.uTempo.value = t; });
  }

  // ---- la gola: colonne di basalto a gruppi sui due lati, sempre più lontane e più azzurre
  {
    const geo = R(piatta(new THREE.CylinderGeometry(1, 1.15, 1, 6, 1)));
    const mat = R(new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: toon().gradientMap }));
    const n = 230, im = new THREE.InstancedMesh(geo, mat, n), col = new THREE.Color(), cime = [];
    let i = 0;
    for (const lato of [-1, 1]) {
      for (let k = 0; k < n / 2; k++, i++) {
        const z = -8 - Math.pow(rnd(), 0.8) * 270, x = lato * (20 + rnd() * 22 + Math.max(0, -z) * 0.12), r = 2.2 + rnd() * 3.2;
        const cima = 8 + rnd() * 26 + Math.max(0, -z) * 0.08, base = -70;
        const pend = (rnd() - 0.5) * 0.06, giro = rnd() * PI;
        im.setMatrixAt(i, matrice(x, (cima + base) / 2, z, pend, giro, pend, r, cima - base, r));
        const f = Math.min(1, -z / 260);
        col.set('#3a3a5e').lerp(new THREE.Color('#58689e'), f * 0.8).offsetHSL((rnd() - 0.5) * 0.03, -0.05, (rnd() - 0.5) * 0.08); im.setColorAt(i, col);
        cime.push({ x, y: cima, z, r, giro, pend });
      }
    }
    im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; im.name = 'colonne'; gruppo.add(im);
    // cime di muschio scuro con qualche pino
    const muschio = new THREE.InstancedMesh(geo, mat, cime.length), pini = new THREE.InstancedMesh(R(new THREE.ConeGeometry(1, 1, 6)), mat, cime.length * 2);
    let np = 0;
    cime.forEach((c, k) => {
      muschio.setMatrixAt(k, matrice(c.x, c.y + 0.25, c.z, c.pend, c.giro, c.pend, c.r * 1.04, 0.7, c.r * 1.04)); muschio.setColorAt(k, new THREE.Color('#25403a').offsetHSL(0, 0, (rnd() - 0.5) * 0.05));
      for (let j = 0; j < 2; j++) if (rnd() < 0.6) { const h = 2 + rnd() * 3.5; pini.setMatrixAt(np, matrice(c.x + (rnd() - 0.5) * c.r, c.y + h / 2 + 0.4, c.z + (rnd() - 0.5) * c.r, 0, 0, 0, 0.7 + rnd() * 0.5, h, 0.7 + rnd() * 0.5)); pini.setColorAt(np++, new THREE.Color('#1d3530')); }
    });
    pini.count = np; muschio.instanceMatrix.needsUpdate = pini.instanceMatrix.needsUpdate = true; muschio.instanceColor.needsUpdate = pini.instanceColor.needsUpdate = true;
    gruppo.add(muschio, pini);
    // banchi di nebbia tra le colonne, che scorrono piano
    const texNebbia = R(texturaCanvas(256, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(160,170,230,0)'); gr.addColorStop(0.5, 'rgba(160,170,230,0.55)'); gr.addColorStop(1, 'rgba(160,170,230,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(255,255,255,0.05)'; g.beginPath(); g.ellipse(rnd() * w, h / 2 + (rnd() - 0.5) * 20, 20 + rnd() * 40, 6 + rnd() * 8, 0, 0, PI * 2); g.fill(); } }, { ripeti: true, anisotropia: 1 }));
    texNebbia.wrapT = THREE.ClampToEdgeWrapping;
    for (const [z, y, w] of [[-45, -6, 140], [-95, -2, 220], [-160, 2, 320]]) {
      const t = texNebbia.clone(); t.needsUpdate = true; R(t); t.repeat.set(3, 1);
      const nb = new THREE.Mesh(R(new THREE.PlaneGeometry(w, 26)), R(new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0.8 })));
      nb.position.set(0, y, z); nb.name = 'nebbia'; gruppo.add(nb);
      aggiornamenti.push((dt, tt) => { t.offset.x = (tt * 0.004 * (1 + z / -200)) % 1; });
    }
    // finestre accese nella roccia: una città scavata nella gola
    const qn = 90, q = new THREE.InstancedMesh(R(new THREE.CircleGeometry(0.4, 8)), R(new THREE.MeshBasicMaterial({ color: 0xffc66a, fog: true })), qn);
    for (let j = 0; j < qn; j++) {
      const lato = j % 2 ? 1 : -1, z = -60 - rnd() * 190, x = lato * (19 + rnd() * 10 + Math.max(0, -z) * 0.12);
      q.setMatrixAt(j, matrice(x, -12 + rnd() * 30, z + 2, 0, -lato * 0.6, 0, 1 + rnd() * 0.8));
      q.setColorAt(j, new THREE.Color().setHSL(0.09 + rnd() * 0.04, 1, 0.55 + rnd() * 0.15));
    }
    q.instanceMatrix.needsUpdate = true; q.instanceColor.needsUpdate = true; q.name = 'finestre'; gruppo.add(q);
  }

  // ---- il fiume di luce sul fondo della gola
  {
    const geo = R(new THREE.PlaneGeometry(26, 420, 8, 80)); geo.rotateX(-PI / 2);
    const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setX(i, p.getX(i) + Math.sin(z * 0.02) * 10); }
    const mat = R(new THREE.ShaderMaterial({
      uniforms: { uTempo: { value: 0 } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTempo; varying vec2 vUv; ${GLSL_RUMORE}
        void main(){ float corrente = rumore(vec2(vUv.x * 6.0, vUv.y * 70.0 + uTempo * 2.2)) * 0.6 + rumore(vec2(vUv.x * 14.0, vUv.y * 160.0 + uTempo * 4.0)) * 0.4;
          float bordo = smoothstep(0.0, 0.25, vUv.x) * smoothstep(1.0, 0.75, vUv.x);
          vec3 c = mix(vec3(0.15, 0.55, 0.9), vec3(1.0, 0.86, 0.5), smoothstep(0.55, 0.9, corrente));
          gl_FragColor = vec4(c * bordo * (0.55 + corrente * 0.7), 1.0);
          #include <colorspace_fragment>
        }`,
      blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
    }));
    const fiume = new THREE.Mesh(geo, mat); fiume.position.set(0, -17, -215); fiume.name = 'fiume'; gruppo.add(fiume);
    aggiornamenti.push((dt, t) => { mat.uniforms.uTempo.value = t; });
  }

  // ---- la terrazza: ardesia, cerchio d'oro, parapetto basso sul bordo della gola
  const contorno = materialeContorno(0.045);
  {
    const lastre = texturaLastre(R, rnd);
    const suolo = new THREE.Mesh(R(new THREE.PlaneGeometry(80, 40)), R(new THREE.MeshToonMaterial({ map: lastre, gradientMap: toon().gradientMap, color: 0xffffff })));
    suolo.rotation.x = -PI / 2; suolo.position.set(0, 0, 14); suolo.name = 'terrazza'; gruppo.add(suolo);
    const cerchio = new THREE.Mesh(R(new THREE.PlaneGeometry(19, 19)), R(new THREE.MeshBasicMaterial({ map: texturaCerchio(R), transparent: true, depthWrite: false, color: 0xd8a848 })));
    cerchio.rotation.x = -PI / 2; cerchio.position.set(0, 0.012, 0.5); cerchio.name = 'cerchio'; gruppo.add(cerchio);
    // parete a picco dietro la terrazza e parapetto basso con pilastrini dal cappello d'oro
    const pezzi = [], gusci = [];
    pezzi.push(pezzo(new THREE.BoxGeometry(80, 22, 1.2), '#2d3150', matrice(0, -11, -6.6)));
    for (let x = -36; x <= 36; x += 4) {
      if (Math.abs(x) < 1) continue;
      const m = matrice(x, 0.35, -5.6); pezzi.push(pezzo(new THREE.BoxGeometry(0.55, 0.7, 0.55), '#5a6088', m)); gusci.push(pezzo(new THREE.BoxGeometry(0.65, 0.8, 0.65), '#15101c', m));
      pezzi.push(pezzo(new THREE.ConeGeometry(0.36, 0.3, 4), '#d9a441', matrice(x, 0.85, -5.6, 0, PI / 4, 0)));
    }
    pezzi.push(pezzo(new THREE.BoxGeometry(80, 0.28, 0.4), '#4d5379', matrice(0, 0.42, -5.6)));
    const statico = new THREE.Mesh(unisci(pezzi), R(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon().gradientMap }))); statico.name = 'parapetto'; R(statico.geometry); gruppo.add(statico);
    const g2 = new THREE.Mesh(unisci(gusci), R(new THREE.MeshBasicMaterial({ color: 0x15101c, side: THREE.BackSide }))); R(g2.geometry); gruppo.add(g2);
  }

  // ---- lanterne di pietra agli angoli della terrazza, con lanterne di carta appese
  const luciVicine = [];
  {
    const pezzi = [];
    for (const [x, z, h] of [[-12.5, -5.0, 2.4], [12.5, -5.0, 2.4], [-15.5, 3.5, 2.0], [15.5, 3.5, 2.0]]) {
      pezzi.push(pezzo(new THREE.CylinderGeometry(0.28, 0.36, h, 8), '#4f557e', matrice(x, h / 2, z)));
      pezzi.push(pezzo(new THREE.BoxGeometry(1.5, 0.16, 0.3), '#3c4166', matrice(x, h - 0.1, z)));
      pezzi.push(pezzo(new THREE.CylinderGeometry(0.45, 0.55, 0.28, 8), '#3c4166', matrice(x, 0.14, z)));
      for (const s of [-0.6, 0.6]) luciVicine.push({ x: x + s, y: h - 0.75, z, fase: rnd() * 6 });
    }
    const m = new THREE.Mesh(unisci(pezzi), R(new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: toon().gradientMap }))); R(m.geometry); m.name = 'portalanterne'; gruppo.add(m);
    const gc = new THREE.Mesh(m.geometry, contorno); gruppo.add(gc);
  }

  // ---- lanterne di carta: quelle appese vicino e le centinaia che salgono dal fondo della gola
  const geoLanterna = R(new THREE.CylinderGeometry(0.34, 0.27, 0.62, 10, 4));
  { const p = geoLanterna.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 0.62 + 0.5; const bordo = y > 0.86 || y < 0.12; const k = bordo ? [0.45, 0.12, 0.08] : [1, 0.9 - y * 0.25, 0.75 - y * 0.35]; c.set(k, i * 3); }
    geoLanterna.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  const matLanterna = R(new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true }));
  const nSale = 170, nTot = nSale + luciVicine.length;
  const lanterne = new THREE.InstancedMesh(geoLanterna, matLanterna, nTot); lanterne.name = 'lanterne'; lanterne.frustumCulled = false;
  const dati = [];
  for (let i = 0; i < nSale; i++) {
    const z = -14 - Math.pow(rnd(), 0.9) * 230, largo = 14 + Math.max(0, -z) * 0.22;
    dati.push({ x: (rnd() * 2 - 1) * largo, z, y0: rnd() * 150, v: 0.7 + rnd() * 1.1, fase: rnd() * 6.28, s: 0.9 + rnd() * 0.5 });
    lanterne.setColorAt(i, new THREE.Color().setHSL(0.07 + rnd() * 0.05, 1, 0.58 + rnd() * 0.1));
  }
  luciVicine.forEach((l, k) => lanterne.setColorAt(nSale + k, new THREE.Color('#ffc260')));
  lanterne.instanceColor.needsUpdate = true; gruppo.add(lanterne);
  // aloni (punti additivi) sopra ogni lanterna
  const aloniPos = new Float32Array(nTot * 3), aloniDim = new Float32Array(nTot);
  const geoAloni = R(new THREE.BufferGeometry()); geoAloni.setAttribute('position', new THREE.BufferAttribute(aloniPos, 3)); geoAloni.setAttribute('aDim', new THREE.BufferAttribute(aloniDim, 1));
  const matAloni = R(new THREE.ShaderMaterial({
    uniforms: { uMappa: { value: bagliore(R) }, uScala: { value: 420 } },
    vertexShader: `uniform float uScala; attribute float aDim; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = aDim * uScala / -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uMappa; void main(){ vec4 t = texture2D(uMappa, gl_PointCoord); gl_FragColor = vec4(vec3(1.0, 0.68, 0.32) * t.a * 0.75, 1.0);
      #include <colorspace_fragment>
    }`,
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false,
  }));
  const aloni = new THREE.Points(geoAloni, matAloni); aloni.frustumCulled = false; aloni.name = 'aloni'; gruppo.add(aloni);
  const _m = new THREE.Matrix4();
  const posaLanterne = (t) => {
    for (let i = 0; i < nSale; i++) {
      const d = dati[i], y = ((d.y0 + t * d.v) % 150) - 30, x = d.x + Math.sin(t * 0.4 + d.fase) * 1.6, z = d.z + Math.cos(t * 0.3 + d.fase) * 0.8;
      const sfuma = 1 - Math.max(0, (y - 95) / 25); const s = d.s * Math.max(0.05, sfuma);
      _m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.sin(t + d.fase) * 0.12, t * 0.2 + d.fase, 0)), new THREE.Vector3(s, s, s));
      lanterne.setMatrixAt(i, _m); aloniPos.set([x, y + 0.1, z], i * 3); aloniDim[i] = 2.6 * s;
    }
    luciVicine.forEach((l, k) => {
      const dond = Math.sin(t * 1.3 + l.fase) * 0.06;
      _m.compose(new THREE.Vector3(l.x + dond, l.y, l.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, dond)), new THREE.Vector3(0.75, 0.75, 0.75));
      lanterne.setMatrixAt(nSale + k, _m); aloniPos.set([l.x + dond, l.y, l.z + 0.05], (nSale + k) * 3); aloniDim[nSale + k] = 1.6 + Math.sin(t * 7 + l.fase) * 0.08;
    });
    lanterne.instanceMatrix.needsUpdate = true; geoAloni.attributes.position.needsUpdate = true; geoAloni.attributes.aDim.needsUpdate = true;
  };
  posaLanterne(0);
  aggiornamenti.push((dt, t) => posaLanterne(t));

  // ---- lucciole ai bordi della terrazza (dietro la linea di lotta)
  {
    const n = 46, pos = new Float32Array(n * 3), base = [];
    for (let i = 0; i < n; i++) { const lato = i % 2 ? 1 : -1; base.push([lato * (7 + rnd() * 9), 0.4 + rnd() * 3.2, -5.2 + rnd() * 3.2, rnd() * 6.28]); }
    const geo = R(new THREE.BufferGeometry()); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const mat = R(new THREE.PointsMaterial({ color: 0xd6ff8a, size: 0.16, map: bagliore(R), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    const p = new THREE.Points(geo, mat); p.frustumCulled = false; p.name = 'lucciole'; gruppo.add(p);
    aggiornamenti.push((dt, t) => {
      for (let i = 0; i < n; i++) { const b = base[i]; pos.set([b[0] + Math.sin(t * 0.5 + b[3]) * 0.8, b[1] + Math.sin(t * 0.8 + b[3] * 2) * 0.4, b[2] + Math.cos(t * 0.4 + b[3]) * 0.5], i * 3); }
      geo.attributes.position.needsUpdate = true; mat.opacity = 0.75 + Math.sin(t * 3) * 0.15;
    });
  }

  // ---- luci: luna fredda da sinistra in alto, riflesso caldo delle lanterne dal basso
  const luna = new THREE.DirectionalLight(0xc9d6ff, 1.55); luna.position.set(-8, 14, 9); gruppo.add(luna); gruppo.add(luna.target);
  gruppo.add(new THREE.HemisphereLight(0x7d88d8, 0xff9c55, 1.35));
  const calda = new THREE.DirectionalLight(0xffb066, 0.55); calda.position.set(4, -2, 10); gruppo.add(calda); gruppo.add(calda.target);

  const nebbia = new THREE.Fog(0x262857, 55, 430);
  return {
    gruppo, nebbia, sfondo: null,
    aggiorna: (dt, t) => { for (const f of aggiornamenti) f(dt, t); },
    impatti: { seme: 8111, detriti: ['#3d4166', '#5a6088', '#d9a441', '#ffc66a', '#2d3150', '#8a90c0'], polvere: ['#8a86b0', '#3a3858'] },
  };
}

registraArena({ id: 'lanterne', nome: 'Gola delle Lanterne', descrizione: 'Notte su una terrazza d\'ardesia in cima a una gola: dal fiume di luce sul fondo salgono centinaia di lanterne di carta, in cielo la luna e l\'aurora.', coloreTema: '#ffb347' }, costruisciLanterne);
