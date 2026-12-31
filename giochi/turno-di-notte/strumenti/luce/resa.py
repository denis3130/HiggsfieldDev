"""La resa finale del gioco (src/render/post.js, senza bagliore e grana) rifatta in numpy: per guardare le foto di Cycles con gli stessi colori."""
import numpy as np

A = np.array([[.6274, .3293, .0433], [.0691, .9195, .0113], [.0164, .0880, .8956]]); B = np.array([[1.6605, -.5876, -.0728], [-.1246, 1.1329, -.0083], [-.0182, -.1006, 1.1187]])
I = np.array([[.856627153315983, .0951212405381588, .0482516061458583], [.137318972929847, .761241990602591, .101439036467562], [.11189821299995, .0767994186031903, .811302368396859]])
O = np.array([[1.1271005818144368, -.11060664309660323, -.016493938717834573], [-.1413297634984383, 1.157823702216272, -.016493938717834257], [-.14132976349843826, -.11060664309660294, 1.2519364065950405]])
LUM = np.array([.2126, .7152, .0722])


def resa(c, esposizione=1., vignetta=.55, saturazione=1.12, contrasto=1.18):
    c = np.maximum(np.asarray(c, np.float64)[..., :3], 0) * esposizione; h, w = c.shape[:2]
    if vignetta:
        y, x = np.mgrid[0:h, 0:w]; k = min(w / h, 1.6) / 1.6 * 1.15
        d = np.hypot(((x + .5) / w - .5) * k, ((y + .5) / h - .5) * 1.15) * 1.25; t = np.clip((d - 1.05) / (.18 - 1.05), 0, 1); c = c * (1 + (t * t * (3 - 2 * t) - 1) * vignetta)[..., None]
    c = c @ A.T @ I.T; c = np.clip((np.log2(np.maximum(c, 1e-10)) + 12.47393) / 16.5, 0, 1); x2 = c * c; x4 = x2 * x2
    c = 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232
    c = np.maximum(c, 0) ** contrasto; l = c @ LUM; c = np.maximum(l[..., None] + (c - l[..., None]) * saturazione, 0); c = np.clip((np.maximum(c @ O.T, 0) ** 2.2) @ B.T, 0, 1)
    l = c @ LUM; t = np.clip(l / .55, 0, 1); t = (t * t * (3 - 2 * t))[..., None]; c = c * np.array([.93, 1., 1.05]) * (1 - t) + c * np.array([1.02, 1., .97]) * t
    return np.where(c < .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-5) ** (1 / 2.4) - .055)


def salva(im, f, q=92):
    from PIL import Image
    Image.fromarray((np.clip(im, 0, 1) * 255 + .5).astype(np.uint8)).save(f, quality=q)
