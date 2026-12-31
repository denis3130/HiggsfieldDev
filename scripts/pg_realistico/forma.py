import numpy as np, mhlib as M
D='anny_x/anny/data/mpfb2'
def lr(n,k): return {n:k, n.replace('/l-','/r-'):k}
RIC={'macrodetails/caucasian-female-young':1.,'macrodetails/universal-female-young-averagemuscle-averageweight':.55,'macrodetails/universal-female-young-averagemuscle-minweight':.45,
 'head/head-oval':.7,'head/head-fat-decr':.25,'head/head-scale-horiz-decr':.12,
 'chin/chin-width-decr':.45,'chin/chin-prominent-incr':.15,'chin/chin-bones-incr':.3,
 'mouth/mouth-lowerlip-volume-incr':.55,'mouth/mouth-upperlip-volume-incr':.6,'mouth/mouth-cupidsbow-incr':.4,'mouth/mouth-upperlip-height-incr':.3,'mouth/mouth-lowerlip-height-incr':.25,'mouth/mouth-philtrum-volume-incr':.3,
 'nose/nose-width2-decr':.3,'nose/nose-point-width-decr':.3,'nose/nose-scale-horiz-decr':.2,'nose/nose-hump-incr':.12,'nose/nose-width1-decr':.2,
 **lr('cheek/l-cheek-bones-incr',.55),**lr('cheek/l-cheek-inner-decr',.05),**lr('cheek/l-cheek-volume-decr',.08),
 **lr('eyes/l-eye-scale-incr',.35),**lr('eyes/l-eye-height2-incr',.15),**lr('eyes/l-eye-corner2-up',.25),**lr('eyes/l-eye-bag-decr',.3),
 'breast/breast-point-decr':1.,'eyebrows/eyebrows-trans-forward':.15,'neck/neck-scale-horiz-decr':.3,'neck/neck-scale-vert-incr':.05}
RIC0={**RIC,**{'chin/chin-width-decr': 0.25, 'head/head-oval': 0.45, 'mouth/mouth-upperlip-volume-incr': 0.45, 'neck/neck-scale-vert-incr': 0.4},**lr('eyes/l-eye-scale-incr',.12)}   # spazio di riferimento: qui sono disegnate le maschere
def carica(ric=RIC):
    import os
    V,F,FT,UV,G,nom=M.carica_base(D+'/3dobjs/base.obj') if os.path.exists(D+'/3dobjs/base.obj') else M.carica_base('base.obj')
    for k in ric:
        p=f'{D}/targets/{k}.target.gz'; assert os.path.exists(p),p
    return M.forma(V,D,ric),F,FT,UV,G,nom,V
