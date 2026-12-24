// Pezzi che tornano in tutte le sculture: zampe con le dita, orecchie concave, collari di ciuffi, sfumature
export const liscio = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const mix2 = (a, b, t) => (t <= 0.01 ? a : t >= 0.99 ? b : [[a, 1 - t], [b, t]]);
// gradi([0,'rosso'],[0.4,'giallo'],...): da un valore 0..1 al colore, con passaggi morbidi larghi "m"
export const gradi = (m, ...f) => (t) => { for (let i = f.length - 1; i > 0; i--) if (t > f[i][0] - m) return mix2(f[i - 1][1], f[i][1], liscio(f[i][0] - m, f[i][0] + m, t)); return f[0][1]; };
export const onde = (p, n, a, f = 0) => a * Math.sin(Math.atan2(p[0], p[2]) * n + p[1] * 9 + f);
export const D3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
// zampa intera: coscia piena, gamba, piede con le dita (e le unghie, se c'e' il colore)
export function zampa(s, nome, padre, { anca, gin, cav, r, piede, w = 0.045, h = 0.034, l = 0.058, dita = 3, c, cp = c, un, coscia = 1.25, kd = 0.007, apri = 0.25 }) {
  s.osso(nome + '1', padre, anca); s.osso(nome + '2', nome + '1', gin); const [r1, r2, r3] = r, q = piede || [cav[0], h * 0.95, cav[2] + l * 0.35];
  s.ell(nome + '1', D3(anca, gin, 0.18), [r1 * 0.98, r1 * coscia, r1 * 1.16], { c, k: 0.055 }); s.cap(nome + '1', anca, gin, r1 * 0.82, r2, { c, k: 0.045 }); s.cap(nome + '2', gin, cav, r2, r3, { c, k: 0.028 }); s.ell(nome + '2', q, [w, h, l], { c: cp, k: 0.028 });
  for (let i = 0; i < dita; i++) { const u = dita > 1 ? i / (dita - 1) * 2 - 1 : 0, x = q[0] + u * w * 0.66, z = q[2] + l * (0.74 - Math.abs(u) * 0.20), rt = w * (dita > 3 ? 0.34 : 0.42); s.ell(nome + '2', [x, h * 0.66, z], [rt, h * 0.66, l * 0.40], { c: cp, k: kd, rot: [0, u * apri * 57, 0] }); if (un) s.cap(nome + '2', [x + u * 0.004, h * 0.58, z + l * 0.33], [x + u * 0.008, h * 0.26, z + l * 0.33 + w * 0.26], w * 0.13, w * 0.03, { c: un, k: 0.002, sf: 0.001 }); }
}
// orecchio a conca, chiaro dentro
export function orecchio(s, nome, padre, a, b, w, t, { c, dentro, conca = 0.45, n = 2, orlo = 0.30, punta, ...o }) {
  return s.orecchio(nome, padre, a, b, w, t, n, { conca, k: 0.03, ...o, c: (p, u, q) => { const [x, , z, v] = q.loc(p), e = 1 - Math.abs(x) / Math.max(0.001, q.larga(v)), m = (z * (q.lato || 1) > -0.002 ? 1 : 0) * liscio(orlo * 0.6, orlo * 1.2, e) * liscio(0.03, 0.16, v) * liscio(0.97, 0.80, v); if (punta && v > punta[1] - 0.08 && m < 0.5) return mix2(c, punta[0], liscio(punta[1] - 0.05, punta[1] + 0.05, v + 0.03 * Math.sin(x * 260))); return mix2(c, dentro, m); } });
}
// collare di ciuffi a strati attorno al collo
export function collare(s, osso, { c, r, n = 9, file = 2, lungo = 0.12, fuori = 0.7, giu = 0.75, w = 0.045, t = 0.034, col, k = 0.02, alza = 0.022, onda = 0, da = 0, a = 6.2832, irr = 0.16 }) {
  for (let j = file - 1; j >= 0; j--) for (let i = 0; i < n; i++) { const an = da + (i + (j % 2) * 0.5 + 0.5 * (a < 6.2 ? 1 : 0)) / n * a, x = Math.sin(an), z = Math.cos(an), v = 1 + irr * Math.sin(i * 7.3 + j * 3.1), L = lungo * (1 - j * 0.16) * v, b = [c[0] + x * r[0], c[1] + j * alza, c[2] + z * r[1]]; s.lama(osso, b, [b[0] + x * L * fuori, b[1] - L * giu, b[2] + z * L * fuori], w * (0.92 + 0.16 * Math.sin(i * 3.7)), t, { profilo: 'fiamma', verso: [z, 0, -x], curva: [0.05 * Math.sin(i * 2.3), 0.10], c: typeof col === 'function' ? (p, u) => col(u, i, j) : col, k, onda }); }
}
export const ciocca = (s, osso, a, b, w, t, o) => s.lama(osso, a, b, w, t, { profilo: 'ciocca', k: 0.022, ...o });
// ---- foglie, piume, pinne: disegnate per davvero (nervature, rachide e barbe, raggi) ----
export const colFoglia = (chiaro, scuro, vena, { n = 6, forte = 0.7 } = {}) => (p, u, q) => { const [x, , , v] = q.loc(p), e = Math.min(1, Math.abs(x) / Math.max(0.001, q.larga(v))), r = (v * n - e * 0.9 + 9) % 1, m = Math.max(1 - liscio(0.05, 0.13, e), (1 - liscio(0.04, 0.15, Math.abs(r - 0.5))) * liscio(0.04, 0.14, v) * (1 - liscio(0.70, 0.95, e)) * 0.7) * forte * (1 - liscio(0.86, 0.98, v)), g = liscio(0.15, 0.95, v * 0.55 + e * 0.45); return [[scuro, (1 - g) * (1 - m)], [chiaro, g * (1 - m)], [vena, m]]; };
export const foglia = (s, osso, a, b, w, t, { c, denti = 0.14, nDenti = 5, ...o }) => s.lama(osso, a, b, w, t, { profilo: 'foglia', k: 0.018, denti, nDenti, conca: 0.35, c, ...o });
export const colPiuma = (base, chiaro, punta, { da = 0.72, n = 24, asta = chiaro } = {}) => (p, u, q) => { const [x, , , v] = q.loc(p), e = Math.min(1, Math.abs(x) / Math.max(0.001, q.larga(v))), b = 0.5 + 0.5 * Math.sin(v * n * 6.28 / 3 - e * 7), m = (1 - liscio(0.05, 0.13, e)) * 0.85, k = liscio(da - 0.07, da + 0.07, v + e * 0.10), g = 0.25 + 0.55 * b; return [[base, (1 - m) * (1 - k) * (1 - g)], [chiaro, (1 - m) * (1 - k) * g], [punta, (1 - m) * k], [asta, m]].filter((q) => q[1] > 0.01); };
export const piuma = (s, osso, a, b, w, t, { c, ...o }) => s.lama(osso, a, b, w, t, { profilo: 'piuma', k: 0.016, denti: 0.10, nDenti: 6, conca: 0.3, c, ...o });
export const colPinna = (base, raggio, orlo, { n = 5, da = 0.80 } = {}) => (p, u, q) => { const [x, , , v] = q.loc(p), f = x / Math.max(0.001, q.larga(v)), r = 0.5 + 0.5 * Math.cos(f * n * 3.14), k = liscio(da - 0.10, da + 0.06, v + 0.06 * r), m = liscio(0.62, 0.95, r) * liscio(0.05, 0.2, v) * 0.9; return [[base, (1 - k) * (1 - m)], [raggio, (1 - k) * m], [orlo, k]].filter((q) => q[1] > 0.01); };
// crepe: distanza dal bordo di un mosaico 3D (0 = sulla crepa)
const H3 = (a, b, c) => { let h = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
export const crepe = (p, scala) => { const x = p[0] * scala, y = p[1] * scala, z = p[2] * scala, a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let d1 = 9, d2 = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const A = a + i, B = b + j, C = c + k, d = Math.hypot(A + H3(A, B, C) - x, B + H3(B, C, A + 7) - y, C + H3(C, A, B + 13) - z); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return d2 - d1; };
export const caso = (q) => () => (q = (q * 16807) % 2147483647) / 2147483647;
export const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
// profilo morbido (per cappelli, gusci, vasi): passa per i punti dati senza spigoli
export const profilo = (P, m = 5, da = 0, a = P.length - 1) => { const o = []; for (let i = 0; i < P.length; i++) { if (i < da || i >= a) { o.push(P[i]); continue; } const p0 = P[Math.max(da, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(a, i + 2)]; for (let j = 0; j < m; j++) { const t = j / m, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((k) => 0.5 * (2 * p1[k] + (p2[k] - p0[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (3 * p1[k] - p0[k] - 3 * p2[k] + p3[k]) * t3))); } } return o; };
