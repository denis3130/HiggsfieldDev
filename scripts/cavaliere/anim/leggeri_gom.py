from leggeri_base import *
M = leggi('leggeri', 'RunAtk')
print('spalla', np.round(PB['RightArm'] - PB['Spine'], 3)); print('sprint', np.round(presa_di(leggi('passi', 'Sprint'), 0)[0], 3))
for t in (0, .05, .0667, .0834, .10, .15, .18): print(t, np.round(presa_di(M, t)[0], 3).tolist())
