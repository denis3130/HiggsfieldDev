// Laboratorio dei suoni: un pulsante per nome (variante a caso), una forma d'onda per variante (si tocca per sentire proprio quella).
// Distanza, lato, muro e stanza valgono per il prossimo suono che si preme; «Scena» suona dieci secondi di gioco finto.
import { Suono } from '../src/audio/suono.js';

const GRUPPI = {
  'Armi': n => /^(pistola|pompa|mitra|fucile|coltello)_|^(arma_cambia|bossolo|bossolo_pompa|rotazione|presa_guanto|stoffa|caricatore_cade)$/.test(n), 'Impatti': n => n.startsWith('impatto_') || n === 'colpo_testa',
  'Giocatore': n => n.startsWith('passo_') || ['respiro_corsa', 'cuore', 'ferito', 'morte', 'atterra', 'fischio'].includes(n), 'Zombie': n => n.startsWith('z_') || n.startsWith('asse_') || n === 'vetro_rotto',
  'Interfaccia': n => ['punti', 'acquisto', 'negato', 'ondata_inizio', 'ondata_fine', 'tocco'].includes(n), 'Risposte delle stanze': n => n.startsWith('eco_'), 'Mondo': () => true,
};
const STANZE = ['atrio', 'corridoio', 'trasversale', 'ambulatorio', 'degenza', 'operatoria', 'radiologia', 'farmacia', 'caldaia'];
const $ = s => document.querySelector(s), crea = (t, o = {}, ...f) => { const e = Object.assign(document.createElement(t), o); e.append(...f); return e; };
const cicli = {}, parametri = { distanza: 0, lato: 0, muro: false };

function cursore(nome, min, max, passo, valore, unita, quando) {
  const o = crea('output', { textContent: valore + unita }), i = crea('input', { type: 'range', min, max, step: passo, value: valore }); i.oninput = () => { o.textContent = i.value + unita; quando(+i.value); };
  return crea('label', {}, nome, i, o);
}

// Il punto da cui arriva il suono: davanti a chi ascolta, spostato di lato quanto dice il cursore (−90° sinistra … 90° destra). A distanza 0 è «in testa».
const dove = () => parametri.distanza ? [Math.sin(parametri.lato * Math.PI / 180) * parametri.distanza, 1.5, -Math.cos(parametri.lato * Math.PI / 180) * parametri.distanza] : null;

function disegna(tela, traccia) {
  const w = tela.width = tela.clientWidth * devicePixelRatio || 240, h = tela.height = 44 * devicePixelRatio, c = tela.getContext('2d'), x = traccia.audio.getChannelData(0), n = x.length / w; let m = 1e-6; for (const v of x) m = Math.max(m, Math.abs(v));
  c.fillStyle = '#7fd6a2'; for (let i = 0; i < w; i++) { let a = 0, b = 0; for (let k = Math.floor(i * n), z = Math.min(x.length, Math.ceil((i + 1) * n)); k < z; k++) { a = Math.min(a, x[k]); b = Math.max(b, x[k]); } c.fillRect(i, h / 2 - b / m * h / 2, 1, Math.max(1, (b - a) / m * h / 2)); }
  c.fillStyle = '#e06a5a'; c.fillRect(traccia.inizio / traccia.audio.duration * w, 0, 1, h);
}

function carta(suono, nome) {
  const voce = suono.indice[nome], tracce = suono.tracce[nome] ?? [], dura = tracce.map(t => t.audio.duration), c = crea('div', { className: 'suono' }), forme = crea('div', { className: 'forme' });
  const premi = variante => {
    suono.avvia(); if (voce.tipo === 'eco') { suono.suona('pistola_sparo'); return; }
    if (voce.ciclo) { if (cicli[nome]) { cicli[nome].ferma(); delete cicli[nome]; } else cicli[nome] = suono.ciclo(nome, { p: dove() }); c.classList.toggle('attivo', !!cicli[nome]); return; }
    suono.suona(nome, { p: dove(), variante });
  };
  c.append(crea('header', {}, crea('button', { textContent: (voce.ciclo ? '⟳ ' : '▶ ') + nome, title: voce.ciclo ? 'Accende e spegne il ciclo' : 'Suona una variante a caso', onclick: () => premi(null) }), crea('small', { textContent: `${dura.length} × ${(dura.reduce((a, b) => a + b, 0) / dura.length).toFixed(1)} s` })), forme);
  tracce.forEach((t, k) => { const tela = crea('canvas', { tabIndex: 0, title: `Variante ${k + 1} (${voce.file[k]})`, onclick: () => premi(k), onkeydown: e => { if (e.key === 'Enter') premi(k); } }); tela.setAttribute('role', 'button'); tela.setAttribute('aria-label', `${nome}, variante ${k + 1}`); forme.append(tela); requestAnimationFrame(() => disegna(tela, t)); });
  return c;
}

// Dieci secondi di gioco finto: passi, zombie che arrivano, spari, ricarica. Serve per sentire se i volumi stanno insieme.
function scena(suono) {
  const s = (t, n, o = {}) => suono.suona(n, { ritardo: t, ...o }), z = [[-3, 1.6, -7], [2.5, 1.6, -5], [1, 1.6, -3]];
  for (let t = 0; t < 2.2; t += .55) s(t, 'passo_linoleum', { vol: .8 });
  s(.6, 'z_cammina_m', { p: z[0] }); s(1.6, 'z_insegue_f', { p: z[1] });
  for (const [t, i] of [[2.6, 0], [2.95, 0], [3.4, 1], [3.75, 1]]) { s(t, 'pistola_sparo'); s(t + .02, i ? 'impatto_carne' : 'impatto_intonaco', { p: z[i] }); s(t + .55, 'bossolo', { p: [.6, .02, .2] }); }
  s(3.8, 'colpo_testa', { p: z[1] }); s(3.85, 'z_muore_f', { p: z[1] }); s(4.5, 'z_corpo_a_terra', { p: [2.5, .2, -5] });
  s(4.9, 'pistola_caricatore_via'); s(5.6, 'pistola_caricatore_dentro'); s(6.1, 'pistola_carrello'); s(5.2, 'z_attacca_m', { p: z[2] });
  for (let t = 6.7; t < 8; t += .075) s(t, 'mitra_sparo'); s(7.9, 'z_muore_m', { p: z[2] }); s(8.6, 'z_corpo_a_terra', { p: [1, .2, -3] }); s(9, 'pompa_sparo'); s(9.45, 'pompa_pompa');
}

try {
  const inizio = performance.now(), suono = await Suono.carica('../assets/suoni/'), primo = performance.now() - inizio; await suono.tutto; const fine = performance.now() - inizio;
  suono.coperto = () => parametri.muro; window.SUONO = suono;
  const stanze = crea('select', { ariaLabel: 'Stanza', onchange: e => suono.stanza(e.target.value) }, ...STANZE.map(n => crea('option', { textContent: n, value: n }))); suono.stanza(STANZE[0]);
  $('#comandi').append(
    cursore('Generale', 0, 1, .05, 1, '', v => suono.volumi({ generale: v })), cursore('Effetti', 0, 1, .05, 1, '', v => suono.volumi({ effetti: v })), cursore('Ambiente', 0, 1, .05, 1, '', v => suono.volumi({ ambiente: v })),
    cursore('Distanza', 0, 30, .5, 0, ' m', v => { parametri.distanza = v; }), cursore('Lato', -180, 180, 5, 0, '°', v => { parametri.lato = v; }), cursore('Vita', 0, 1, .05, 1, '', v => { suono.avvia(); suono.salute(v, v < suono.vita ? .3 : 0); }),
    crea('label', {}, crea('input', { type: 'checkbox', onchange: e => { parametri.muro = e.target.checked; } }), 'Muro in mezzo'), crea('label', {}, 'Stanza', stanze),
    crea('button', { textContent: 'Scena di gioco', onclick: () => { suono.avvia(); scena(suono); } }), crea('button', { textContent: 'Ferma i cicli', onclick: () => { for (const n in cicli) { cicli[n].ferma(); delete cicli[n]; } document.querySelectorAll('.attivo').forEach(e => e.classList.remove('attivo')); } }));
  const presi = new Set(); for (const [titolo, sua] of Object.entries(GRUPPI)) { const nomi = Object.keys(suono.indice).filter(n => !presi.has(n) && sua(n)); nomi.forEach(n => presi.add(n)); if (nomi.length) $('#tutti').append(crea('section', {}, crea('h2', { textContent: `${titolo} (${nomi.length})` }), crea('div', { className: 'griglia' }, ...nomi.map(n => carta(suono, n))))); }
  const tutte = Object.values(suono.tracce).flat(), secondi = tutte.reduce((n, t) => n + t.audio.duration, 0), mega = tutte.reduce((n, t) => n + t.audio.length * t.audio.numberOfChannels * 4, 0) / 1e6;
  window.RIASSUNTO = { nomi: Object.keys(suono.indice).length, varianti: tutte.length, file: new Set(Object.values(suono.indice).flatMap(v => v.file.map(f => f.split('#')[0]))).size, secondi: Math.round(secondi), memoriaMB: Math.round(mega), primaParte: Math.round(primo), tutto: Math.round(fine), mancanti: suono.mancanti };
  (function giro() { suono.ascolta([0, 1.65, 0], 0, 0); $('#stato').textContent = `${RIASSUNTO.nomi} suoni, ${RIASSUNTO.varianti} varianti in ${RIASSUNTO.file} file, ${RIASSUNTO.secondi} s, ${RIASSUNTO.memoriaMB} MB in memoria · pronti in ${RIASSUNTO.primaParte} ms (armi) e ${RIASSUNTO.tutto} ms (tutti) · voci attive ${suono.voci.length}${suono.mancanti.length ? ' · mancano: ' + suono.mancanti.join(', ') : ''}`; requestAnimationFrame(giro); })();
  requestAnimationFrame(() => requestAnimationFrame(() => { window.PRONTO = true; }));
} catch (e) { window.ERRORE = e.message; $('#stato').textContent = e.message; }
