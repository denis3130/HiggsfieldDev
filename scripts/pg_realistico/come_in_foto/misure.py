# misure del volto (cm) sui punti di riferimento ICT
import numpy as np
LM=[1225,1888,1052,367,1719,1722,2199,1447,966,3661,4390,3927,3924,2608,3272,4088,3443,268,493,1914,2044,1401,3615,4240,4114,2734,2509,978,4527,4942,4857,1140,2075,1147,4269,3360,1507,1542,1537,1528,1518,1511,3742,3751,3756,3721,3725,3732,5708,5695,2081,0,4275,6200,6213,6346,6461,5518,5957,5841,5702,5711,5533,6216,6207,6470,5517,5966]
def misure(P):
    L=P[LM]; d=lambda a,b:np.linalg.norm(L[a]-L[b]); m={}
    m['alt_viso (27-8)']=L[27,1]-L[8,1]; m['nasion-subnasale']=L[27,1]-L[33,1]; m['subnasale-mento']=L[33,1]-L[8,1]; m['largh_zigomi(0-16)']=L[16,0]-L[0,0]; m['largh_mandibola(4-12)']=L[12,0]-L[4,0]; m['largh_mento(6-10)']=L[10,0]-L[6,0]
    m['occhio_largh']=(d(36,39)+d(42,45))/2; m['occhio_alt']=(d(37,41)+d(38,40)+d(43,47)+d(44,46))/4; m['tra_gli_occhi(39-42)']=L[42,0]-L[39,0]; m['inclinaz_occhio(gradi)']=np.degrees(np.arctan2(L[36,1]-L[39,1],L[39,0]-L[36,0]))
    m['naso_largh(31-35)']=L[35,0]-L[31,0]; m['naso_lungh(27-30)']=d(27,30); m['naso_sporg']=L[30,2]-L[33,2]; m['bocca_largh']=L[54,0]-L[48,0]; m['labbro_sup']=L[51,1]-L[62,1]; m['labbro_inf']=L[66,1]-L[57,1]; m['filtro(33-51)']=L[33,1]-L[51,1]; m['occhio-sopracciglio']=(L[19,1]-L[37,1]+L[24,1]-L[44,1])/2
    return m
if __name__=='__main__':
    Z=np.load('ict.npz'); N,I=Z['N'],Z['I']; a=misure(N); b=misure(N+I[0]); c=misure(N-I[0])
    for k in a: print(f'{k:26s} media {a[k]:6.2f}   +modo0 {b[k]:6.2f}   -modo0 {c[k]:6.2f}')
    print(N[LM][[8,27,30,33,36,39,48,51,57]])
