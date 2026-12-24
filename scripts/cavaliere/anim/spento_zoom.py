# spento_zoom.py Nome t az cy alto [cx]: un fotogramma grande
import sys
from mosse_spento import *
n,t,az,cy,al=sys.argv[1],*map(float,sys.argv[2:6]); M=FARE[n](); foglio(M,'prove/ani_spento_zoom.png',t=[t],viste=(az,az+90),w=420,h=460,cy=cy,alto=al)
