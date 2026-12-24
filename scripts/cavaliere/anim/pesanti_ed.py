f='anim/mosse_pesanti.py'; s=open(f).read()
def r(a,b):
    global s
    assert s.count(a)>=1,a; s=s.replace(a,b)
r("spess=.030, fermo=None):","spess=.030, fermo=None, lascia=None):")
r("b = M.copia(); q = M.copia(); q._due_ossa('LeftArm'","\n    if lascia is not None: j = int(round(lascia * M.fps)); O = P['Spine']; W[j:] = O[j:] + ap(Rt[j:], Rt[j].T @ (W[j] - O[j])); Rm[j:] = Rt[j:] @ (Rt[j].T @ Rm[j])                 # poi la mano resta aperta davanti al petto: la lama se ne va da sola\n    b = M.copia(); q = M.copia(); q._due_ossa('LeftArm'")
r("(.135, 1), (.23, 0), (D, 0)], fermo=.0833)","(.14, 1), (.27, 0), (D, 0)], fermo=.0833, lascia=.1333)")
r("(.42, (.05, -.16, .53)), (.50, (.03, -.18, .54))","(.43, (.05, -.17, .49)), (.51, (.04, -.19, .50))"); r("(.64, (.06, -.17, .47)), (.70, (.03, -.18, .54))","(.63, (.06, -.17, .44)), (.71, (.04, -.19, .50))")
open(f,'w').write(s)
