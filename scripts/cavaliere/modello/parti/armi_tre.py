# texture vere e viste in three.js: python parti/armi_tre.py [solo|tutti] [posa]
import sys, os, json, subprocess, math; sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')); sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np, parti_io as IO, integra, scheletro as SC, vedi as VE
modo = sys.argv[1]; pz = IO.leggi('armi'); z = pz + (IO.altri('armi') if modo == 'tutti' else [])
if len(sys.argv) > 2:                                                       # cuoce la posa nei vertici: serve per guardare la presa e gli appoggi
    M = VE.matrici_posa(sys.argv[2])
    for p in z: p.V = VE.deforma(p.V, p.W, M); p.W = {'Hips': np.ones(len(p.V))}; p.specchio_di = None
integra.integra(z, f'prove/arm_{modo}', lato=2048 if modo == 'tutti' else 1400)
