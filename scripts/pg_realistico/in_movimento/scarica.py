import os,sys; QUI=os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0,QUI); V=os.environ.get('MUOVI',os.path.expanduser('~/in_movimento'))   # V = cartella di lavoro (pesi, testi, clip)
from rete import Remoto
url,dest=sys.argv[1:3]; r=Remoto(url,10)
import urllib.request
q=urllib.request.Request(r._risolvi(),headers={'User-Agent':'curl/8','Range':'bytes=0-0'}); tot=int(urllib.request.urlopen(q,timeout=60).headers['Content-Range'].split('/')[1])
print(dest,tot,flush=True); r.scarica(dest,tot)
