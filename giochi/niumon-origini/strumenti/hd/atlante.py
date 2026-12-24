# Aiutante di genera.mjs: "spiana" apre la superficie su un foglio (xatlas), "salva" allarga i bordi e scrive i webp
import sys, numpy as np
if sys.argv[1] == 'spiana':
    import xatlas
    d = sys.argv[2]; V = np.fromfile(d+'/v.bin', np.float32).reshape(-1, 3); N = np.fromfile(d+'/n.bin', np.float32).reshape(-1, 3); F = np.fromfile(d+'/f.bin', np.uint32).reshape(-1, 3); lato = int(sys.argv[3])
    a = xatlas.Atlas(); a.add_mesh(V, F, N); co = xatlas.ChartOptions(); co.max_cost = float(sys.argv[4]) if len(sys.argv) > 4 else 6.0; co.max_iterations = 3; co.normal_seam_weight = 1.0; po = xatlas.PackOptions(); po.resolution = lato; po.padding = 5 if lato > 600 else 3; po.bilinear = True; po.create_image = False
    a.generate(co, po); m, f, uv = a[0]; m.astype(np.uint32).tofile(d+'/m.bin'); f.astype(np.uint32).tofile(d+'/f2.bin'); uv.astype(np.float32).tofile(d+'/uv.bin'); print(a.chart_count, round(float(a.utilization), 2))
else:
    from PIL import Image
    grezzo, uscita, lato, q = sys.argv[2], sys.argv[3], int(sys.argv[4]), int(sys.argv[5]); im = np.fromfile(grezzo, np.uint8).reshape(lato, lato, 4).astype(np.float32); m = np.fromfile(grezzo+'.m', np.uint8).reshape(lato, lato) > 0; media = im[m].mean(0) if m.any() else np.zeros(4)
    for _ in range(14):
        w = m.astype(np.float32); acc = np.zeros_like(im); cnt = np.zeros((lato, lato), np.float32); M = im*w[..., None]
        for dy, dx in ((0, 1), (0, -1), (1, 0), (-1, 0), (1, 1), (-1, -1), (1, -1), (-1, 1)): acc += np.roll(M, (dy, dx), (0, 1)); cnt += np.roll(w, (dy, dx), (0, 1))
        n = (~m) & (cnt > 0); im[n] = acc[n]/cnt[n][:, None]; m = m | n
    im[~m] = media; Image.fromarray(np.clip(im+0.5, 0, 255).astype(np.uint8), 'RGBA').save(uscita, quality=q, alpha_quality=92, method=5, exact=True, use_sharp_yuv=True)
