// Le figurine del foglio (ritratti, oggetti, tipi, comandi) come pezzetti di HTML
import { FOGLIO, LARGO } from './foglio.js';
import { TIPI, SPECIE } from '../partita/dati.js';
export const fig = (nome, k) => { const f = FOGLIO[nome] || FOGLIO.ico_x; return `<i class="fig" style="--x:${f[0]};--y:${f[1]};--n:${f[2]}${k ? ';--k:' + k : ''}"></i>`; };
export const testa = (id, k) => fig('t_' + id, k);
export const intero = (id, k) => fig('i_' + id, k);
export const tipo = (t, corto) => `<span class="tipo" style="--c:${TIPI[t].col}">${fig(t)}${corto ? '' : t}</span>`;
// le frasi cambiano se a giocare e' lei: 'Benvenut{o|a}'
let lei = false; export const parlaA = (eroe) => { lei = eroe === 'eroina'; };
export const declina = (s) => String(s).replace(/\{([^{}|]*)\|([^{}|]*)\}/g, lei ? '$2' : '$1');
export const testo = (s) => declina(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const nome = (n) => testo(n.nome || SPECIE[n.id].nome);
export const barra = (v, m, cls = '') => { const q = Math.max(0, Math.min(1, v / m)); return `<span class="barra ${cls} ${q > 0.5 ? 'v' : q > 0.22 ? 'g' : 'r'}"><i style="transform:scaleX(${q})"></i></span>`; };
export const crea = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
export const foglioPronto = () => new Promise((r) => { const i = new Image(); i.onload = i.onerror = () => r(i); i.src = 'immagini/foglio.png'; });
export { FOGLIO, LARGO };
