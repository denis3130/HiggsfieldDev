# giro.py: the new Ren's head turned around (the game sees him from every side): a row of views at the same scale.
import sys, os
from PIL import Image
import confronta_web as cw
def giro(out='giro.png', yaws=(0, 30, 60, 90, 135, 180, 225, 270, 315), pitch=0, box=(-0.24, 0.24, 1.43, 1.86), w=480, h=430):
    R = cw.rendi([(y, pitch) + tuple(box) + (w, h) for y in yaws], pref='giro')
    return cw.affianca(R, out)
if __name__ == '__main__':
    giro(*(sys.argv[1:2] or ['giro.png']))
