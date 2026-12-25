import sys; sys.path.insert(0,'/tmp/claude-0/s/894799763055/scratchpad/eroe'); from vedi import *; from PIL import Image
d=np.load('prove3d/seed/m.npz'); T=np.asarray(Image.open('prove3d/seed/col.png')); v=Vedi(d['P'],d['I'],d['N'],d['U'],T)
foglio([[v.foto(0,0,(0,1.32,0),.42,(640,640),'argilla'),v.foto(0,0,(0,1.32,0),.42,(640,640)),v.foto(70,0,(0,1.28,.08),.30,(640,640),'argilla')],[v.foto(-35,15,(0,1.42,0),.36,(640,640),'argilla'),v.foto(-35,15,(0,1.42,0),.36,(640,640)),v.foto(180,20,(0,1.42,0),.45,(640,640))]],'cordini.jpg')
