# Testa: identita' + espressione ICT, ritocchi locali, anelli di labbra e palpebre, bulbi oculari, maschere nello spazio canonico (volto medio)
from base import *
Z_=np.load(QUI+'/ict.npz'); N0=Z_['N'].astype(float)*10; ID=Z_['I']*10; EX=Z_['E']*10; EN=[str(x) for x in Z_['en']]; FV,FT_,VT,MT=Z_['fv'],Z_['ft'],Z_['vt'],Z_['mat']; MN=[str(x) for x in Z_['mn']]
LM=np.array([1225,1888,1052,367,1719,1722,2199,1447,966,3661,4390,3927,3924,2608,3272,4088,3443,268,493,1914,2044,1401,3615,4240,4114,2734,2509,978,4527,4942,4857,1140,2075,1147,4269,3360,1507,1542,1537,1528,1518,1511,3742,3751,3756,3721,3725,3732,5708,5695,2081,0,4275,6200,6213,6346,6461,5518,5957,5841,5702,5711,5533,6216,6207,6470,5517,5966])
R={'faccia':(0,9409),'testa':(9409,11248),'bocca':(11248,13294),'socL':(13294,13678),'socR':(13678,14062),'gengive':(14062,17039),'denti':(17039,21451),'scleraL':(21451,22221),'irisL':(22221,23021),'scleraR':(23021,23791),'irisR':(23791,24591),'lacrL':(24591,24795),'lacrR':(24795,24999),'cigliaL':(25351,26035),'cigliaR':(26035,26719)}
def fac(*n): return np.isin(MT,[MN.index(x) for x in n])
# coppie sinistra/destra (per simmetria e ritocchi)
_k=cKDTree(N0[:11248]*[-1,1,1]); _d,SPEC=_k.query(N0[:11248]); 
def espr(e):
    D=np.zeros_like(N0)
    for k,v in e.items():
        for s in ([k] if k in EN else [k+'_L',k+'_R']): D+=v*EX[EN.index(s)]
    return D
def rit(P,centro,raggio,sposta=(0,0,0),scala=None,simm=True,C=None):
    """ritocco locale morbido: sposta e/o scala attorno a un centro canonico (specchiato se simm); pesi dallo spazio canonico"""
    C=N0 if C is None else C; Q=P.copy(); raggio=np.broadcast_to(np.array(raggio,float),3)
    for s in ((1,-1) if simm else (1,)):
        c=np.array(centro,float)*[s,1,1]; w=np.exp(-(((C-c)/raggio)**2).sum(1)*1.2)[:,None]; sp=np.array(sposta,float)*[s,1,1]; Q+=w*sp
        if scala is not None: p0=P[np.argmin(((C[:9409]-c)**2).sum(1))]; Q+=w*(P-p0)*(np.array(scala,float)-1)
    return Q
# ---------- anelli attorno alla bocca e agli occhi: distanza a grafo dal bordo del foro
_f=FV[:9230]; _E=np.concatenate([_f[:,[0,1]],_f[:,[1,2]],_f[:,[2,3]],_f[:,[3,0]]]); _E=_E[(_E>=0).all(1)]
def _bordo():
    e=np.sort(_E,1); u,c=np.unique(e,axis=0,return_counts=True); return u[c==1]
def anelli(sel):
    """sel: vertici di partenza -> indice di anello per ogni vertice della faccia"""
    d=np.full(9409,9999); d[sel]=0; fr=np.array(sel); k=0; adj={}
    for a,b in _E: adj.setdefault(a,set()).add(b); adj.setdefault(b,set()).add(a)
    while len(fr) and k<60:
        k+=1; nx={b for a in fr for b in adj[a] if d[b]==9999}; 
        for b in nx: d[b]=k
        fr=list(nx)
    return d
_b=_bordo(); _bv=np.unique(_b); _c=N0[_bv]
B_BOC=_bv[(np.abs(_c[:,0])<32)&(_c[:,1]<-20)&(_c[:,1]>-60)&(_c[:,2]>50)]; B_OCL=_bv[(_c[:,0]>14)&(_c[:,0]<50)&(_c[:,1]>22)&(_c[:,1]<50)&(_c[:,2]>60)]; B_OCR=_bv[(_c[:,0]<-14)&(_c[:,0]>-50)&(_c[:,1]>22)&(_c[:,1]<50)&(_c[:,2]>60)]
if __name__=='__main__':
    print(len(B_BOC),len(B_OCL),len(B_OCR)); a=anelli(B_BOC); print('anelli labbra',a[LM[48:68]]); o=anelli(B_OCL); print('anelli occhio L',o[LM[42:48]]); print('spec err',_d[:9409].max())
    for k in range(0,8): i=np.where(a==k)[0]; print(k,len(i),N0[i].mean(0).round(1),'z',N0[i][:,2].min().round(1),N0[i][:,2].max().round(1))
