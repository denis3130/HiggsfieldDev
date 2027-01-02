// Lo schermo di «Codice rosso»: quanto resta al paziente, dove andare, la squadra, le carte, i messaggi radio, il rapporto finale.
import { DOTI } from '../logica/doti.js';
import { Vector3 } from '../../lib/three/three.module.js';
import { quota } from '../mondo/quota.js';
import { ADDII } from './amici.js';
import { POSTI } from './classifica.js';

const $ = s => document.querySelector(s), limita = (v, a, b) => Math.min(b, Math.max(a, v)), el = (tag, classe, testo = '') => { const e = document.createElement(tag); if (classe) e.className = classe; e.textContent = testo; return e; };
const segna = (k, si) => { const d = document.documentElement.dataset; if (si) d[k] = 'si'; else delete d[k]; }; // lo leggono gli stili: con le carte aperte o a terra il resto si fa da parte
const CHIAMATE = {
  ambulatorio: ['Paziente vivo in ambulatorio.', 'Un altro in ambulatorio, respira appena.'], farmacia: ['Qualcuno si è chiuso in farmacia. È ferito.', 'Battito debole in farmacia.'], radiologia: ['Ce n’è uno in radiologia, legato alla barella.', 'Radiologia: ha battito.'],
  degenza: ['In degenza qualcuno chiama aiuto.', 'Degenza: letto in fondo, è vivo.'], operatoria: ['Sala operatoria: l’hanno lasciato lì a metà intervento.', 'Uno in sala operatoria. Poco tempo.'], caldaia: ['Locale caldaia. Si è trascinato fin lì.', 'Un altro in caldaia.'],
};
const IN = { ambulatorio: 'in ambulatorio', farmacia: 'in farmacia', radiologia: 'in radiologia', degenza: 'in degenza', operatoria: 'in sala operatoria', caldaia: 'in caldaia' };
const V_ = new Vector3();
const SPECIE = d => (d.arma ? 'Arma' : d.squadra ? 'Per la squadra' : 'Per te');

export class SchermoRosso {
  constructor(schermo) {
    Object.assign(this, { schermo, el: Object.fromEntries(['rosso', 'salvati', 'persi', 'caso', 'cuore', 'quanto', 'ordine', 'radio', 'squadra', 'segnale', 'nomi', 'carte', 'giu', 'linea'].map(n => [n, $('#' + n)])), prima: {}, coda: [], tRadio: 0, aperte: null, righe: [], targhe: [], P: null, battito: 0 });
    this.el.carte.addEventListener('pointerdown', e => { const b = e.target.closest('[data-carta]'); if (b) { e.preventDefault(); this.scegli?.(+b.dataset.carta); } }); this.record(); this.squadraMenu(); this.pronta(false);
  }
  scrivi(k, v, fn) { if (this.prima[k] !== v) { this.prima[k] = v; fn(v); } }

  // ---- menu ----
  squadraMenu() {
    const o = this.schermo.opzioni, c = $('#quanti'); for (const b of c.children) { b.setAttribute('aria-pressed', +b.dataset.quanti === o.squadra); b.addEventListener('click', () => { o.squadra = +b.dataset.quanti; this.schermo.salva(); for (const x of c.children) x.setAttribute('aria-pressed', x === b); this.record(); }); }
  }
  record() { const r = this.schermo.opzioni.recordRosso?.[this.schermo.opzioni.squadra]; this.testo = r ? `Record: ${r.salvati}` : ''; if (this.siPuo) $('#record_rosso').textContent = this.testo; }
  pronta(si) { this.siPuo = si; $('#record_rosso').textContent = si ? this.testo : 'Arriva l’ambulanza…'; }

  // ---- partita nuova ----
  nuova(P) {
    this.P = P.modo === 'rosso' ? P : null; this.prima = {}; this.volte = {}; this.coda.length = 0; this.tRadio = 0; this.chiudiCarte(); const { radio, squadra, nomi, giu, segnale } = this.el; radio.textContent = ''; radio.classList.remove('vivo'); squadra.replaceChildren(); nomi.replaceChildren(); giu.hidden = this.el.linea.hidden = true; segna('giu', false); segna('fuori', false); segnale.hidden = true; this.righe = []; this.targhe = []; if (!this.P) return;
    for (const p of P.squadra) { if (p === P.io) continue; const r = el('div', 'uno'), n = el('span', 'nome', p.nome), b = el('i'), s = el('em'); r.append(n, s, b); squadra.append(r); this.righe.push({ p, r, n, b, s, v: -1, t: '' }); const t = el('div', 'targa'), c = el('span', '', p.nome), k = el('b'); t.append(k, c); nomi.append(t); this.targhe.push({ p, t, c, k, stato: '' }); }
  }

  // ---- messaggi ----
  dice(chi, testo, dura = 3.4, subito = false, pericolo = chi === 'Attenzione') { if (subito) { this.coda.length = 0; this.tRadio = 0; } if (this.coda.length > 2) this.coda.shift(); this.coda.push({ chi, testo, dura, pericolo }); }
  parla(dt) {
    const r = this.el.radio; if (this.tRadio > 0) { if ((this.tRadio -= dt) <= 0) r.classList.remove('vivo'); return; } if ((this.tRadio -= dt) > -.18) return; const m = this.coda.shift(); if (!m) return;
    r.replaceChildren(el('b', '', m.chi), document.createTextNode(m.testo)); r.classList.toggle('pericolo', m.pericolo); r.classList.add('vivo'); this.tRadio = m.dura;
  }
  centrale(t, ...k) { this.dice('Centrale', t, ...k); }

  chiamata(d) { const v = CHIAMATE[d.reparto], n = this.volte[d.reparto] = (this.volte[d.reparto] || 0) + 1; this.dove = IN[d.reparto] ?? d.nome; this.schermo.annuncia(`Chiamata ${d.n}`, d.nome); this.centrale(`${v[Math.min(n, v.length) - 1]} ${d.n === 1 ? 'Seguite la linea a terra.' : 'Le porte sono aperte.'}`, 4.2, true); }
  sbloccata() { this.centrale('Ora fuori, fino all’ambulanza.', 2.6, true); }
  fase(d) { if (d.fase === 'corri') this.chiudiCarte(); if (d.fase === 'respiro' && d.n && this.P.missione.ambulanza.fase !== 'qui') this.centrale('Ne arriva un’altra. Preparatevi.', 2.6); }
  pazienteColpito(d) { this.scosso = 1; if (d.cuore < .5 && this.P.tempo - (this.tAvviso ?? -9) > 9) { this.tAvviso = this.P.tempo; this.dice('Attenzione', 'Lo stanno mordendo: toglieteli dalla barella.', 2.4, true); } }
  defibrillato() { this.scosso = 1; this.centrale('Il cuore è ripartito. Muovetevi.', 3, true); }
  get donna() { return this.P?.missione.paziente?.sesso === 'f'; }
  salvato(d) { this.schermo.annuncia(this.donna ? 'Salvata' : 'Salvato', `${d.salvati} ${d.salvati === 1 ? 'paziente' : 'pazienti'} in salvo`); this.coda.length = 0; }
  perso(d) { this.schermo.annuncia(`L’${this.P.sola || this.P.squadra.length < 2 ? 'hai' : 'avete'} ${this.donna ? 'persa' : 'perso'}`, d.restano === 1 ? 'Un altro e il turno finisce' : ''); if (d.restano > 0) this.dice('Attenzione', 'Allontanatevi dalla barella: si rialza.', 3.2, true); }
  speciale(d, z) { this.dice(d.nome, `${d.consiglio[0].toUpperCase()}${d.consiglio.slice(1)}.`, 4.4, true, true); }
  buio() { this.centrale('È saltata la corrente.', 2.6); }
  luce() { this.centrale('È tornata la luce.', 2); }
  aTerra(p, mio) { if (!mio) this.dice(p.nome, 'Sono a terra, aiuto!', 2.8, true); }
  rialzato(p, mio, da) { if (mio) { if (da && da !== p) this.dice(da.nome, 'Su, in piedi.', 1.8, true); } else if (da === this.P.io) this.dice(p.nome, 'Grazie. Andiamo.', 1.8); }
  caduto(p, mio) { if (!mio) this.centrale(`${p.nome} non risponde più.`, 3, true); }

  // in rete: qualcuno prende il posto di un collega, o glielo lascia
  cambiata(d) { for (const r of this.righe) if (r.n.textContent !== r.p.nome) r.n.textContent = r.p.nome; for (const t of this.targhe) if (t.c.textContent !== t.p.nome) t.c.textContent = t.p.nome; if ((d.era ?? d.altro) === d.nome && d.entra || d.chi === this.P.io.id) return; this.centrale(d.entra ? `${d.nome} è in corsia, al posto di ${d.altro}.` : `${d.nome} ha lasciato il turno: al suo posto c’è ${d.altro}.`, 3); }

  // ---- carte ----
  carte(lista) {
    const c = this.el.carte, tasti = !document.documentElement.classList.contains('tocco'); this.aperte = lista; c.replaceChildren(el('div', 'tempo')); c.firstChild.append(el('i'));
    lista.forEach((id, i) => { const d = DOTI[id], b = el('button', 'carta'); b.dataset.carta = i; b.append(el('em', '', SPECIE(d)), el('b', '', d.nome), el('span', '', d.testo)); if (tasti) b.prepend(el('kbd', '', String(i + 1))); c.append(b); }); c.hidden = false; c.classList.remove('via'); segna('carte', true);
  }
  carta(d, p, mio) { if (!mio) return; const i = this.aperte?.indexOf(d.id) ?? -1, c = this.el.carte; for (const b of c.querySelectorAll('.carta')) b.classList.toggle('presa', +b.dataset.carta === i); this.aperte = null; c.classList.add('via'); clearTimeout(this.tCarte); this.tCarte = setTimeout(() => { if (!this.aperte) c.hidden = true; }, 420); segna('carte', false); }
  chiudiCarte() { this.aperte = null; this.el.carte.hidden = true; segna('carte', false); }

  // ---- a ogni fotogramma ----
  aggiorna(dt, P, gioco) {
    const e = this.el, m = P.missione, io = P.io, g = io.giocatore, cam = gioco.motore.camera, b = m.barella, guida = gioco.soccorso.guida; this.parla(dt);
    this.scrivi('salvati', m.salvati, v => { e.salvati.textContent = v; $('#salvati_nome').textContent = v === 1 ? 'salvato' : 'salvati'; }); this.scrivi('persi', m.persi, v => { [...e.persi.children].forEach((x, i) => x.classList.toggle('si', i < v)); });
    // il paziente: cuore che batte, barra che cala
    const vivo = m.fase === 'corri' || m.fase === 'spingi' || m.fase === 'carica'; this.scrivi('vivo', vivo, v => e.caso.classList.toggle('spento', !v)); this.scrivi('quanto', Math.round(limita(m.cuore, 0, 1) * 200), v => { e.quanto.style.transform = `scaleX(${v / 200})`; }); this.scrivi('tinta', m.cuore < .3 ? 'rosso' : m.cuore < .55 ? 'ambra' : 'verde', v => { e.caso.dataset.tinta = v; });
    this.battito += dt * (70 + 80 * (1 - m.cuore)) / 60; const q = this.battito % 1, colpo = vivo ? Math.exp(-q * 9) + .5 * Math.exp(-Math.abs(q - .22) * 14) : 0; this.scosso = (this.scosso || 0) * Math.exp(-6 * dt); e.cuore.style.transform = `scale(${1 + .22 * colpo + .5 * this.scosso})`; e.caso.style.translate = this.scosso > .05 ? `${Math.sin(P.tempo * 70) * 5 * this.scosso}px 0` : '';
    // cosa fare, e quanto manca
    const lontano = Math.hypot(b.x - g.x, b.z - g.z), sola = m.fase === 'spingi' && !b.dietro && !b.davanti, metri = m.fase === 'corri' ? guida.qui : b.lungo - b.s; let cosa = '', num = '';
    if (m.fase === 'corri') { cosa = lontano < 2.2 ? 'Sblocca la barella' : `Paziente ${this.dove}`; num = lontano < 2.2 ? '' : `${Math.max(1, Math.round(metri))} m`; } else if (m.fase === 'spingi') { cosa = sola ? 'Nessuno spinge la barella' : io.tiene ? 'Spingi fino all’ambulanza' : 'Copri la barella'; num = `${Math.max(0, Math.round(metri))} m`; } else if (m.fase === 'carica') cosa = 'Lo stanno caricando'; else if (m.fase === 'attesa') cosa = 'In attesa della prima chiamata'; else if (m.fase === 'respiro') { cosa = 'Prossima chiamata'; num = `${Math.max(1, Math.ceil(m.t))}`; } else if (m.fase === 'perso') cosa = 'Il cuore si è fermato';
    this.scrivi('ordine', cosa + '|' + num, () => { e.ordine.replaceChildren(document.createTextNode(cosa), el('b', '', num)); }); this.scrivi('sola', sola, v => e.caso.classList.toggle('sola', v));
    // il segnale sul posto
    let meta = null, tipo = ''; if (m.fase === 'corri') { meta = [b.x, 1.75, b.z]; tipo = 'paziente'; } else if (m.fase === 'spingi') { if (sola && lontano > 2.4) { meta = [b.x, 1.75, b.z]; tipo = 'barella'; } else if (io.stato === 'vivo') { meta = [-2.55, 1.9, 15.2]; tipo = 'ambulanza'; } } if (io.stato === 'morto') meta = null;
    this.scrivi('segnale', !!meta, v => { e.segnale.hidden = !v; }); if (meta) { this.scrivi('tipo', tipo, v => { e.segnale.dataset.tipo = v; }); const d = Math.hypot(meta[0] - g.x, meta[2] - g.z); this.punta(e.segnale, meta, cam, limita((d - 1.4) / 1.6, 0, 1)); }
    // la squadra: una riga ciascuno, e il nome sopra la testa
    for (const r of this.righe) {
      const p = r.p, v = Math.round(p.giocatore.vita / p.giocatore.vitaMax * 50), t = p.stato === 'a_terra' ? `a terra ${Math.ceil(p.tTerra)}` : p.stato === 'morto' ? 'torna con l’ambulanza' : p.tiene ? 'spinge' : ''; if (r.v !== v) { r.v = v; r.b.style.transform = `scaleX(${v / 50})`; } if (r.t !== t) { r.t = t; r.s.textContent = t; r.r.dataset.stato = p.stato; }
    }
    for (const t of this.targhe) {
      const p = t.p, o = p.giocatore; if (t.stato !== p.stato) { t.stato = p.stato; t.t.dataset.stato = p.stato; } const giu = p.stato === 'a_terra'; if (p.stato === 'morto' || p === gioco.soccorso.spia && io.stato === 'morto' || io.stato === 'a_terra' && !giu) { t.t.style.opacity = 0; continue; }
      const testa = gioco.soccorso.vivi.punto(p.id, 'Bip01 Head', V_) ?? V_.set(o.x, 1.6 + quota(o.z), o.z), d = Math.hypot(o.x - cam.position.x, o.z - cam.position.z); this.punta(t.t, [testa.x, testa.y + .30, testa.z], cam, giu ? 1 : limita(1.15 - d / 16, 0, .85) * limita((d - .8) * 2, 0, 1), giu); if (giu) { const s = String(Math.ceil(p.tTerra)); if (t.k.textContent !== s) t.k.textContent = s; }
    }
    // a terra, o morto
    const giu = io.stato === 'a_terra' ? `Sei a terra|${Math.ceil(io.tTerra)}|${this.soccorre(P)}` : io.stato === 'morto' && P.stato === 'gioco' ? `Sei fuori gioco||Torni con la prossima ambulanza${gioco.soccorso.spia ? `. Stai seguendo ${gioco.soccorso.spia.nome}` : ''}` : ''; this.scrivi('giu', giu, v => { e.giu.hidden = !v; segna('giu', !!v); segna('fuori', v.startsWith('Sei fuori')); const [a, b, c] = v.split('|'); e.giu.replaceChildren(el('b', '', a), el('strong', '', b ?? ''), el('span', '', c ?? '')); });
    // in rete: chi ospita non risponde, o si è persa la linea
    const rete = gioco.rete, tace = rete?.attesa ?? 0; this.sordo = rete && !rete.collegata ? (this.sordo ?? 0) + dt : 0; this.scrivi('linea', this.sordo > 2.5 ? 'Sei senza collegamento. Riprovo…' : tace > 2.5 ? `Aspetto ${rete.di}: non risponde da ${Math.floor(tace)} secondi` : '', v => { e.linea.hidden = !v; e.linea.textContent = v; });
    if (this.aperte) { const s = m.scelte.get(io); if (!s) this.chiudiCarte(); else e.carte.firstChild.firstChild.style.transform = `scaleX(${limita(s.t / P.config.rosso.tempi.carte, 0, 1)})`; }
  }
  soccorre(P) { const c = P.squadra.find(p => p !== P.io && p.stato === 'vivo' && (p.prossima?.tipo === 'rialza' && p.prossima.chi === P.io.id || p.cervello?.scopo?.tipo === 'rialza' && p.cervello.scopo.chi === P.io)); return c ? `${c.nome} sta arrivando. Intanto spara` : P.io.siringhe ? 'Usa la siringa per rialzarti' : 'Resisti e spara: aspetta un compagno'; }

  // Mette un segno sopra un punto del mondo; fuori dallo schermo resta sul bordo, con la freccia verso dove girarsi.
  punta(e, [x, y, z], cam, forza, bordo = true) {
    const W = innerWidth, H = innerHeight, p = V_.set(x, y, z).applyMatrix4(cam.matrixWorldInverse), dietro = p.z > -.1, k = 1 / Math.tan(cam.fov * Math.PI / 360), D = Math.max(.1, Math.abs(p.z)); let a = p.x * k / D / (W / H), b = p.y * k / D; if (dietro) { const l = Math.max(.001, Math.hypot(a, b)); a = a / l * 3; b = -Math.abs(b) / l * 3 - .6; }
    if (!(--this.rimisura > 0)) { this.rimisura = 90; this.orlo = this.el.squadra.getBoundingClientRect().bottom + 22; } // sotto i nomi della squadra, non sopra
    const mx = 1 - 92 / W, alto = H < 420 ? 84 : 128, su = 1 - 2 * (a < -1 + 480 / W ? Math.max(alto, this.orlo) : alto) / H, giu = -1 + 2 * (H < 420 ? 96 : 210) / H, fuori = dietro || Math.abs(a) > mx || b > su || b < giu, A = limita(a, -mx, mx), B = limita(b, giu, su), op = !bordo && (fuori || (A < -1 + 400 / W && B > 1 - 400 / H)) ? 0 : forza; if (e.op !== op) { e.op = op; e.style.opacity = op; } if (!op) return;
    e.style.transform = `translate(${((A + 1) / 2 * W).toFixed(1)}px, ${((1 - B) / 2 * H).toFixed(1)}px)`; const f = fuori ? Math.atan2(a - A, b - B) : null; if (e.fuori !== fuori) { e.fuori = fuori; e.classList.toggle('bordo', fuori); } if (fuori) e.style.setProperty('--gira', `${f}rad`);
  }

  // ---- pausa e fine ----
  riassunto(P) { const m = P.missione; return `Chiamata ${Math.max(1, m.numero)}. ${m.salvati === 1 ? 'Un paziente salvato' : `${m.salvati} pazienti salvati`}${m.persi ? `, ${m.persi} perso` : ''}.`; }
  // il record di questo telefono, per numero di persone in squadra
  segna(d) { const R = this.schermo.opzioni.recordRosso ??= {}, n = d.squadra.length, r = R[n], meglio = d.salvati > 0 && (!r || d.salvati > r.salvati || (d.salvati === r.salvati && d.tempo > r.tempo)); if (meglio) { R[n] = { salvati: d.salvati, tempo: d.tempo }; this.schermo.salva(); this.record(); } return { r, meglio }; }
  fine(d, mira, sparati, posto = 0) {
    const n = d.squadra.length, { r, meglio } = this.segna(d), io = d.squadra.find(p => p.id === this.P.io.id) ?? d.squadra[0], addio = ADDII[d.perche]; this.chiudiCarte();
    $('#fine h2').textContent = d.salvati === 1 ? 'Un paziente salvato' : d.salvati ? `${d.salvati} pazienti salvati` : 'Nessuno salvato'; $('#referto').textContent = `${addio ? addio(d.di) : d.perche === 'persi' ? 'Due cuori si sono fermati: il turno finisce qui.' : n > 1 ? 'La squadra è tutta a terra.' : 'Sei a terra, e non c’è nessuno che ti rialzi.'} ${meglio ? 'È il tuo record.' : r ? `Il tuo record è ${r.salvati}.` : ''}${POSTI[posto] ? ` È il ${POSTI[posto]} posto in classifica.` : ''}`;
    const tempo = `${Math.floor(d.tempo / 60)}:${String(Math.floor(d.tempo % 60)).padStart(2, '0')}`; $('#numeri').replaceChildren(...[[d.chiamata, 'chiamate'], [tempo, 'minuti di turno'], [io.uccisioni, 'abbattuti da te'], [io.teste, 'alla testa'], [`${Math.round(mira * 100)}%`, 'colpi a segno'], n > 1 ? [io.rialzati, 'compagni rialzati'] : [sparati, 'colpi sparati']].map(([a, b]) => { const x = el('div'); x.append(el('b', '', String(a)), el('span', '', b)); return x; }));
    const t = $('#compagni'); t.replaceChildren(...(n > 1 ? d.squadra.filter(p => p !== io).map(p => { const x = el('div', 'riga'); x.append(el('span', '', p.nome), el('em', '', `${p.uccisioni} ${p.uccisioni === 1 ? 'abbattuto' : 'abbattuti'}${p.rialzati ? `, ${p.rialzati} ${p.rialzati === 1 ? 'rialzato' : 'rialzati'}` : ''}`)); return x; }) : [])); this.schermo.mostra('fine');
  }
}
