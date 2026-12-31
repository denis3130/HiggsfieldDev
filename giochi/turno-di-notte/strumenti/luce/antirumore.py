"""Toglie il rumore alle carte di luce con OpenImageDenoise (filtro «RTLightmap»), chiamato direttamente dalla sua libreria.
Quella dentro Blender non ha i pesi per le carte di luce: si usa quella di pyoidn (vedi attrezzi.sh)."""
import ctypes as C, os
import numpy as np

DIR = os.environ.get('OIDN_DIR', '/opt/asset/luce/pyoidn/pyoidn/oidn/lib')


class Antirumore:
    def __init__(s, fili=2):
        import glob
        C.CDLL(glob.glob(os.path.join(DIR, 'libtbb.so.12*'))[0], C.RTLD_GLOBAL); s.o = o = C.CDLL(sorted(glob.glob(os.path.join(DIR, 'libOpenImageDenoise.so*')), key=len)[0]); v, t = C.c_void_p, C.c_char_p
        for n, r, a in (('oidnNewDevice', v, [C.c_int]), ('oidnSetDeviceInt', None, [v, t, C.c_int]), ('oidnCommitDevice', None, [v]), ('oidnNewFilter', v, [v, t]), ('oidnSetSharedFilterImage', None, [v, t, v, C.c_int] + [C.c_size_t] * 5), ('oidnSetFilterBool', None, [v, t, C.c_bool]), ('oidnCommitFilter', None, [v]), ('oidnExecuteFilter', None, [v]), ('oidnReleaseFilter', None, [v]), ('oidnGetDeviceError', C.c_int, [v, C.POINTER(t)])): f = getattr(o, n); f.restype = r; f.argtypes = a
        s.d = o.oidnNewDevice(1); o.oidnSetDeviceInt(s.d, b'numThreads', fili); o.oidnCommitDevice(s.d)

    def __call__(s, im):
        """im: (H, W, 3) in alta gamma, coi margini gia' riempiti."""
        a = np.ascontiguousarray(im, np.float32); b = np.empty_like(a); H, W = a.shape[:2]; o = s.o; f = o.oidnNewFilter(s.d, b'RTLightmap')
        for n, x in ((b'color', a), (b'output', b)): o.oidnSetSharedFilterImage(f, n, x.ctypes.data, 3, W, H, 0, 0, 0)
        o.oidnCommitFilter(f); o.oidnExecuteFilter(f); e = C.c_char_p(); k = o.oidnGetDeviceError(s.d, C.byref(e)); o.oidnReleaseFilter(f)
        if k: raise RuntimeError(e.value.decode())
        return b
