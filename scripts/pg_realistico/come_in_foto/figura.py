# Il personaggio "congelato": identita', ritocchi, espressione, testa inclinata -> personaggio.npz (mm). I moduli leggono da qui.
import sys; from volto import *
import disegno as D
# misure volute del volto (cm): grandi occhi un po' allungati verso l'alto, zigomi alti, mandibola e mento stretti, naso piccolo, labbra piene
PROG={'zigomi':14.0,'guancia':12.55,'mandibola':10.35,'mento_l':5.25,'mento_p':2.75,'viso_h':10.55,'terzo_inf':5.75,'filtro':1.08,'occhio_l':2.86,'occhio_h':1.13,'canti':3.42,'tilt':.26,'naso_l':1.98,'naso_z':1.42,'naso_punta':1.60,'bocca_l':4.85,'lab_s':1.02,'lab_i':1.22,'sopr':2.45,'arcata_z':.95}
ESPR={'mouthSmile_L':.68,'mouthSmile_R':.61,'cheekSquint':.80,'eyeSquint':.30,'mouthDimple':.17,'browOuterUp':.05}
POSA=dict(rollio=6.,giro=0.,chino=5.)       # gradi: inclina verso la sua spalla destra (+), gira a sinistra (+), abbassa il mento (+)
def rot(ax,a): a=math.radians(a); c,s=math.cos(a),math.sin(a); return {'x':np.array([[1,0,0],[0,c,-s],[0,s,c]]),'y':np.array([[c,0,s],[0,1,0],[-s,0,c]]),'z':np.array([[c,-s,0],[s,c,0],[0,0,1]])}[ax]
def collo(P,rollio=0,giro=0,chino=0,passi=8):
    """piega il collo in modo distribuito: peso 0 alla base (y=-125), 1 alla nuca/mandibola (y=-45, ma il mento segue la testa)"""
    c=N0; y=c[:,1]+.35*(c[:,2]-20)*(c[:,1]>-150)*(c[:,2]<60)*0; alto=c[:,1]+.45*np.clip(c[:,2]-10,0,90)*ss(-120,-60,c[:,1]); w=ss(-122,-52,alto); w[9409:11248]=ss(-122,-52,c[9409:11248,1]); w[11248:]=1.
    Q=P.copy(); piv0=np.array([0,-118,-8.]); piv1=np.array([0,-52,-2.])
    for k in range(passi):
        f=(k+.5)/passi; pv=piv0+(piv1-piv0)*f; Rk=rot('y',giro/passi)@rot('x',chino/passi)@rot('z',rollio/passi); wk=np.clip(w*passi-k,0,1)[:,None]; Q=Q+wk*((Q-pv)@Rk.T+pv-Q)
    return Q
def costruisci_forma(prog=PROG,lam=.01,e=ESPR,posa=POSA,ritocchi=(),extra=None):
    c=D.progetta(prog,lam); 
    if extra is not None: c=c+extra
    P=N0+np.tensordot(c,ID,1); 
    for r in ritocchi: P=rit(P,**r)
    neutro=P.copy(); P=P+espr(e); P=collo(P,**posa); return c,neutro,P
if __name__=='__main__':
    c,ne,P=costruisci_forma(); np.savez(QUI+'/personaggio.npz',c=c,neutro=ne.astype('f4'),P=P.astype('f4'),canonico=N0.astype('f4')); print('scritto personaggio.npz',P.min(0).round(),P.max(0).round())
