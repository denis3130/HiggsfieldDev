from mosse_pesanti import *
from mosse import DV_NOMI
M=TUTTE['Kick'](); G_=guardia()
print(sorted([(round(float(np.abs(M.L[k][0]-G_.L[k][0]).max()),4),k) for k in NOMI if k not in DV_NOMI])[-3:],sorted([(round(float(np.abs(M.L[k][-1]-G_.L[k][0]).max()),4),k) for k in NOMI if k not in DV_NOMI])[-3:],M.p[0]-G_.p[0],M.p[-1]-G_.p[0])
