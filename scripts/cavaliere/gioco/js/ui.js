// Interfaccia: barre, fiale, bersaglio, avvisi, titolo, pausa. Scrive nel DOM solo quando un valore cambia.
import * as THREE from '../tre/three.module.min.js';
import { CONFIG } from './config.js';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const _v = new THREE.Vector3();
const ELENCO = [['leggero', 'Attacco leggero, fino a tre di fila'], ['pesante', 'Attacco pesante, tenuto si carica'], ['capriola', 'Capriola, tenuto corre'], ['parata', 'Parata, poi colpisci'], ['cura', 'Bevi una fiala; tenuto, accende la lama'], ['lama', 'Rompi una fiala sulla lama e accendila'], ['aggancio', 'Aggancia il nemico'], ['usa', 'Riposa alla lanterna'], ['pausa', 'Pausa']];

export class Interfaccia {
  constructor() {
    this.hud = $('#hud'); this.tocco = $('#tocco'); this.stato = $('.stato'); this.buioEl = $('#buio'); this.feritaEl = $('#ferita'); this.nemicoEl = $('#nemico'); this.mirino = $('#mirino'); this.avvisoEl = $('#avviso'); this.luogoEl = $('#luogo'); this.invitoEl = $('#invito'); this.fineEl = $('#fine');
    this.fiale = $$('.stato .fiale svg'); this.attesa = $$('.attesa .fiale svg'); this.valori = new Map(); this.avvisoT = 0; this.luogoT = 0; this.feritaK = 0;
    this.barre = { vita: $('.stato .vita .piena'), ripresa: $('.stato .vita .ripresa'), perso: $('.stato .vita .perso'), resistenza: $('.stato .resistenza .piena'), lama: $('.stato .lama .piena'), nVita: $('#nemico .piena'), nPerso: $('#nemico .perso') };
    this.stato.addEventListener('animationend', () => this.stato.classList.remove('nega'));
  }
  // applica solo i cambiamenti
  _metti(k, v, f) { if (this.valori.get(k) !== v) { this.valori.set(k, v); f(v); } }
  _q(k, v) { this._metti(k, Math.round(Math.max(0, Math.min(1, v)) * 500) / 500, (x) => this.barre[k].style.setProperty('--q', x)); }
  _classe(el, c, si, k = c) { this._metti('c' + k, !!si, (x) => el.classList.toggle(c, x)); }

  mostra(quale) { for (const [id, st] of [['titolo', ['carica', 'titolo']], ['pausa', ['pausa']], ['guarda', ['guarda']], ['hud', ['gioco']], ['tocco', ['gioco']]]) $('#' + id).hidden = !st.includes(quale); document.body.classList.toggle('carica', quale === 'carica'); }
  carica(q) { this.attesa.forEach((s, i) => s.classList.toggle('colma', q >= (i + 1) / 3 - 0.01)); }
  pronto() { $('.attesa').hidden = true; $('#titolo nav').hidden = false; }
  errore(t) { $('.attesa span').textContent = t; }
  mezzo(m, comandi) { document.body.classList.toggle('a-tocco', m === 'tocco'); this.comandi = comandi; this._metti('mezzo', m, () => { const d = $('#comandi'); d.replaceChildren(...ELENCO.filter(([a]) => m !== 'tocco' || a !== 'pausa').flatMap(([a, t]) => { const x = document.createElement('dt'), y = document.createElement('dd'); x.textContent = t; if (m === 'tocco') { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), u = document.createElementNS('http://www.w3.org/2000/svg', 'use'); s.setAttribute('width', 30); s.setAttribute('height', 30); u.setAttribute('href', '#i-' + a); s.append(u); y.append(s); } else y.textContent = comandi.nome(a); return [x, y]; })); $('#invito kbd').textContent = comandi.nome('usa'); }); }

  avviso(t, dura = 1.6) { this.avvisoEl.textContent = t; this.avvisoT = dura; }
  luogo(t, dura = 2.6) { this.luogoEl.textContent = t; this.luogoT = dura; }
  nega() { this.stato.classList.remove('nega'); void this.stato.offsetWidth; this.stato.classList.add('nega'); }
  ferita(d) { this.feritaK = Math.min(1, this.feritaK + 0.35 + d * 0.015); }
  buio(q, sec = 1.2) { this.buioEl.style.transitionDuration = sec + 's'; this.buioEl.style.opacity = q; }
  fine(si) {
    this.fineEl.hidden = !si; if (!si) { this.fineEl.replaceChildren(); return; } this.luogoT = this.avvisoT = 0;
    const t = 'LA LUCE SI SPEGNE'; this.fineEl.setAttribute('aria-label', t); const r = document.createElement('span'); [...t].forEach((c, n) => { const i = document.createElement('i'); i.textContent = c; i.style.setProperty('--n', n); r.append(i); }); this.fineEl.replaceChildren(r);
  }
  invito(testo) { this._metti('invito', testo || '', (t) => { if (t) $('#invito span').textContent = t; this.invitoEl.classList.toggle('vivo', !!t); }); }

  // sullo schermo, in pixel; null se dietro la camera
  _schermo(p, camera) { _v.copy(p).project(camera); return _v.z > 1 || Math.abs(_v.x) > 1.1 || Math.abs(_v.y) > 1.1 ? null : [(_v.x * 0.5 + 0.5) * innerWidth, (0.5 - _v.y * 0.5) * innerHeight]; }
  aggiorna(dt, g, camera) {
    this._metti('via', !g.vivo, (x) => document.body.classList.toggle('a-terra', x)); const C = CONFIG.giocatore; this._q('vita', g.vita / C.vita); this._q('ripresa', (g.vita + g.recupero) / C.vita); this._q('perso', (g.vita + g.recupero) / C.vita); this._q('resistenza', g.resistenza / C.resistenza); this._q('lama', g.lama / C.lama.dura);
    this.fiale.forEach((s, i) => this._classe(s, 'colma', i < g.fiale, 'fiala' + i)); this._classe($('.stato .lama'), 'viva', g.lama > 0, 'lamaviva'); this._classe(this.stato, 'poca', g.vivo && g.vita / C.vita < C.pocaVita);
    for (const a of ['cura', 'lama']) this._classe($(`#tocco [data-azione=${a}]`), 'vuoto', g.fiale < 1, 'v' + a); this._classe($('#tocco [data-azione=lama]'), 'attivo', g.lama > 0, 'alama'); this._classe($('#tocco [data-azione=aggancio]'), 'attivo', g.bersaglio, 'aagg');
    this._rosso(g.vivo && g.vita / C.vita < C.pocaVita ? 0.35 : 0);
    const b = g.bersaglio, m = b && this._schermo(b.p.punto('Spine', _v), camera); this._classe(this.mirino, 'vivo', m, 'mirino'); if (m) this.mirino.style.transform = `translate(${m[0].toFixed(1)}px, ${m[1].toFixed(1)}px)`;
    if (b) this.ultimo = b; const u = this.ultimo, n = u && (b || (!u.vivo && u.st < 1.2)) ? this._schermo(u.p.punto('Head', _v).setY(_v.y + 0.42 * u.p.scala), camera) : null; this._classe(this.nemicoEl, 'vivo', n, 'nemico');
    if (n) { this.nemicoEl.style.transform = `translate(${Math.max(66, Math.min(innerWidth - 66, n[0])).toFixed(1)}px, ${Math.max(70, n[1]).toFixed(1)}px)`; this._q('nVita', u.vita / u.vitaMax); this._q('nPerso', u.vita / u.vitaMax); this._metti('nNome', u.tipo === 'spento' ? '' : u.d.nome, (t) => { $('#nemico span').textContent = t; }); }
  }
  // bordo rosso: lampo quando si è colpiti, velo fisso con poca vita
  _rosso(minimo) { this._metti('ferita', Math.round(Math.max(this.feritaK, minimo) * 50) / 50, (x) => { this.feritaEl.style.opacity = x; }); }
  guarisci() { this.feritaK = 0; this._rosso(0); }
  // quello che dura un po' e poi si scioglie
  passa(dt) { this.feritaK = Math.max(0, this.feritaK - dt * 1.7); this.avvisoT -= dt; this._classe(this.avvisoEl, 'vivo', this.avvisoT > 0, 'avviso'); this.luogoT -= dt; this._classe(this.luogoEl, 'vivo', this.luogoT > 0, 'luogo'); }
}
