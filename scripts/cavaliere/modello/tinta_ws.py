# tinta_ws.py <nome> <uscita>: i colori per Wild Souls. Lì la luce è già calda (fiaccole, albe): l'acciaio neutro-caldo dell'arena sembrava osso o gesso e la lana troppo accesa.
# Parte dai PNG del montaggio (ws/<nome>_A_*.png, _B_*), scrive ws/<uscita>_*.png e le immagini del gioco. L'Ultimo Cero tiene le sue.
import sys, os, glob, shutil, numpy as np, cv2
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import monta as M
nome, uscita = sys.argv[1:3]; W = os.path.join(M.CAV, 'ws')
ACCIAIO, QUANTO, RUVIDO = np.array([.985, 1., 1.02]), .8, .82      # verso che grigio, quanta strada, ruvidità
VINO_LUCE, VINO_SAT = .8, .8
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 0, None) ** (1 / 2.4) - .055)
LUM = np.array([.2126, .7152, .0722])
def passa(x, a, b): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
for f in glob.glob(f'{W}/{nome}_[A-Z]_*.png'): shutil.copyfile(f, f.replace(f'/{nome}_', f'/{uscita}_'))
C = lin(cv2.imread(f'{W}/{nome}_A_colore.png')[..., ::-1].astype(np.float32) / 255); O = cv2.imread(f'{W}/{nome}_A_orm.png').astype(np.float32) / 255
me = passa(O[..., 0], .45, .75); sat = (C.max(-1) - C.min(-1)) / np.maximum(C.max(-1), 1e-4); k = me * (1 - passa(sat, .42, .58)); L = (C * LUM).sum(-1); g = L[..., None] * ACCIAIO / (ACCIAIO * LUM).sum()
N = C + (g - C) * (QUANTO * k)[..., None]; cv2.imwrite(f'{W}/{uscita}_A_colore.png', (srgb(np.clip(N, 0, 1))[..., ::-1] * 255 + .5).astype(np.uint8)); O[..., 1] *= 1 - (1 - RUVIDO) * k; cv2.imwrite(f'{W}/{uscita}_A_orm.png', (O * 255 + .5).astype(np.uint8))
m = k > .5; print('metallo toccato %.0f%%' % (m.mean() * 100), 'rosso/blu', np.median(C[m][:, 0] / np.maximum(C[m][:, 2], 1e-4)).round(3), '->', np.median(N[m][:, 0] / np.maximum(N[m][:, 2], 1e-4)).round(3), 'luce', L[m].mean().round(4), '->', (N[m] * LUM).sum(-1).mean().round(4))
C = lin(cv2.imread(f'{W}/{nome}_B_colore.png')[..., ::-1].astype(np.float32) / 255); sat = (C.max(-1) - C.min(-1)) / np.maximum(C.max(-1), 1e-4); k = passa(sat, .52, .66) * (1 - passa(C[..., 1] / np.maximum(C[..., 0], 1e-4), .40, .50)); L = (C * LUM).sum(-1)[..., None]
N = C + ((L + (C - L) * VINO_SAT) * VINO_LUCE - C) * k[..., None]; cv2.imwrite(f'{W}/{uscita}_B_colore.png', (srgb(np.clip(N, 0, 1))[..., ::-1] * 255 + .5).astype(np.uint8)); print('rosso toccato %.0f%%' % ((k > .5).mean() * 100))
M.immagini(uscita)
