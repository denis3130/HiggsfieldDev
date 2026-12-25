# vedo.sh out.jpg "pose per 8 lati" "mosse da dietro" "mosse da davanti" [n] : tutto in un foglio
S=/tmp/claude-0/s/894799763055/scratchpad; P=$S/eroe/ve/bin/python; F=../mosse_n/gioco2; cd $S/spalle/pelle; rm -f _a.jpg _b.jpg _c.jpg; n=${5:-12}
[ -n "$2" ] && $P tondo.py _a.jpg "$2" $F 285x380
[ -n "$3" ] && $P strisce4.py _b.jpg "$3" $n 180 190x250 colore 1 $F > /dev/null
[ -n "$4" ] && $P strisce4.py _c.jpg "$4" $n 35 190x250 colore 1 $F > /dev/null
$P - $1 <<'PY'
import sys,os; from PIL import Image
a=[Image.open(f) for f in('_a.jpg','_b.jpg','_c.jpg') if os.path.exists(f)]; W=max(x.width for x in a); o=Image.new('RGB',(W,sum(x.height for x in a)),(168,176,184)); y=0
for x in a: o.paste(x,(0,y)); y+=x.height
o.save(sys.argv[1],quality=92); print(sys.argv[1],o.size)
PY
