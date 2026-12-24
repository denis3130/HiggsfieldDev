import sys; from mosse_leggeri import *
T = dict(L1=[0,.10,.19,.25,.30,.34,.37,.40,.46,.54,.66,.78,.90], L2=[0,.08,.15,.21,.25,.29,.33,.38,.46,.58,.72,.86], L3=[0,.12,.25,.32,.37,.41,.45,.50,.58,.68,.80,.94,1.1], RunAtk=[0,.08,.16,.22,.27,.32,.37,.42,.50,.62,.76,.92,1.1], RollAtk=[0,.06,.12,.18,.22,.25,.29,.34,.44,.58,.72,.88])
V = sys.argv[1].split(','); v = eval(sys.argv[2]) if len(sys.argv) > 2 else (180, 90, 35); q = sys.argv[3] if len(sys.argv) > 3 else ''
for n in V: M = fatta(n); misure(M, n); foglio(M, f'prove/ani_leggeri_{n}{q}.png', t=eval(sys.argv[4]) if len(sys.argv) > 4 else T[n], viste=v, w=185, h=235, alto=2.9, cy=1.1)
