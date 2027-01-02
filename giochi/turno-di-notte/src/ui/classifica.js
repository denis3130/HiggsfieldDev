// Il foglio della classifica: i dieci turni migliori da soli e in squadra. I nomi li scrivono gli altri: qui diventano sempre e solo testo.
import { IN_VISTA } from '../rete/classifica.js';

const el = (tag, classe, testo = '') => { const e = document.createElement(tag); if (classe) e.className = classe; e.textContent = testo; return e; };
export const POSTI = ['', 'primo', 'secondo', 'terzo', 'quarto', 'quinto', 'sesto', 'settimo', 'ottavo', 'nono', 'decimo'];
const gente = r => { const n = r.g.map(x => x.n), c = r.p - n.length; return n.join(', ') + (c > 0 ? ` + ${c} ${c === 1 ? 'collega' : 'colleghi'}` : ''); };

export function disegna(t, c, nome, alNome) {
  const riga = el('div', 'riga opzione'), l = el('label', '', 'Il tuo nome'), i = Object.assign(el('input', 'campo'), { id: 'classifica_nome', value: nome, maxLength: 14, autocomplete: 'nickname', spellcheck: false, enterKeyHint: 'done' }); l.htmlFor = i.id; i.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') i.blur(); }); i.addEventListener('blur', () => { i.value = alNome(i.value); }); riga.append(l, i);
  const due = el('div', 'testo due'); due.id = 'classifica'; t.replaceChildren(riga, due); aggiorna(c);
}
export function aggiorna(c) {
  const due = document.querySelector('#classifica'); if (!due) return; const attesa = !c.pronta && !c.rotta ? 'Apro la classifica…' : c.rotta ? 'La classifica adesso non risponde. I tuoi turni restano qui e si aggiungono appena torna.' : '';
  due.replaceChildren(...[true, false].map(solo => {
    const s = el('section'), l = c.lista(solo).slice(0, IN_VISTA); s.append(el('h3', '', solo ? 'Da soli' : 'In squadra')); if (!l.length) { s.append(el('p', '', attesa || 'Ancora nessun turno: il primo posto è libero.')); return s; }
    const o = el('ol', 'posti'); for (const r of l) { const x = el('li', r.mia ? 'mia' : ''), b = el('b', '', String(r.v)), n = el('span', '', gente(r)); n.append(el('small', '', `${r.a} ${r.a === 1 ? 'abbattuto' : 'abbattuti'}`)); b.setAttribute('aria-label', `${r.v} ${r.v === 1 ? 'salvato' : 'salvati'}`); x.append(n, b); o.append(x); } s.append(o); return s;
  }));
}
