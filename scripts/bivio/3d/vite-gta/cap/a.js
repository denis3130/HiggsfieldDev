// cap/a.js — gruppo A (hook, introduzione, cap.1 Dundee 1997, cap.2 2003, loop 1: 0 → 87,4 s). Contratto: REGIA.md. Guida dei set: sets/ANCORE_a.md.
// CONSEGNA 1 (15/12 ~17:30): set condivisi `banco` e `strada` pronti; le inquadrature del gruppo A arrivano dopo.
import * as H from '../regia.js';
import { setBanco, setStrada } from '../sets/gta_a.js';
export const SETS = { banco: setBanco, strada: setStrada };
export const TONO = { banco: { ombre: '#0A0610', luci: '#FFE0C0', forza: 0.14 }, strada: { ombre: '#10182A', luci: '#FFE4C0', forza: 0.14 } };
export const FILL = { banco: 0.5, strada: 0.7 };
export const ESPO = { banco: 1.15, strada: 1.15 };
export const GUE = [];
export const NOMI = {};
export function eventi() {}
export function inquadrature() {}
