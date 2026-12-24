from fuoco_mis import *; import mosse_fuoco as F,sys
for n,ts in (('RestIn',(.3,.45,.6,.7,.76,.8,.84,.88,.92,1.0,1.1)),('RestOut',(.1,.2,.26,.32,.38,.44,.5,.56,.62,.7)),('Dead',(.42,.55,.7,.9,1.1,1.25,1.4,1.9,2.3)),('Cura',(.3,.45,.6,.8,1.05,1.28,1.45))):
    M=F.FAI[n](); o,y,_=spada_w(M); print(n)
    for t in ts:
        i=int(t*60+.5); W=mondo_v(M,i); g=lambda *k: np.concatenate([v for a,v in W.items() if a.startswith(k)]); d=lambda V: round(100*float(seg(V,o[i]-y[i]*.19,o[i]+y[i]*.05).min()),1); l=lambda V: round(100*float(seg(V,o[i]+y[i]*.08,o[i]+y[i]*TIP).min()),1)
        print('  %.2f'%t,'elsa: busto',d(g('bus_')),'elmo',d(g('elm_')),'gambe',d(g('gam_')),'| lama: gambe',l(g('gam_')),'busto',l(g('bus_')))
M=F.accendi(); o,y,_=spada_w(M); a=(o+y*TIP)[:,1]; print('Accendi punta minima cm',round(100*a.min(),1), profilo(M)['picchi'])
