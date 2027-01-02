// Quanto è alto il pavimento: dentro zero, nel piazzale dieci centimetri più giù, e in mezzo la pedana dell'ingresso. Le regole del gioco lavorano in piano: lo usa solo chi disegna.
export const PEDANA = { z: 11.13, lunga: .874, giu: -.1 };
export const quota = z => z <= PEDANA.z ? 0 : PEDANA.giu * Math.min(1, (z - PEDANA.z) / PEDANA.lunga);
