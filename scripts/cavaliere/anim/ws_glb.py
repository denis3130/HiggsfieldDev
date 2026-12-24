# Wild Souls: eroe.json + pacchetti -> un GLB unico con dentro le clip scelte (per guardarle)
import json,base64,struct,sys
W='../ws/assets/'
g=json.load(open(W+'eroe.json')); buf=bytearray(base64.b64decode(g['buffers'][0]['uri'].split(',')[1]))
names={n.get('name'):i for i,n in enumerate(g['nodes'])}
def add(data,ct,typ,count,mn=None,mx=None):
    while len(buf)%4: buf.append(0)
    g['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(data))); buf.extend(data)
    a=dict(bufferView=len(g['bufferViews'])-1,componentType=ct,type=typ,count=count)
    if mn is not None: a['min'],a['max']=mn,mx
    g['accessors'].append(a); return len(g['accessors'])-1
pref=sys.argv[2:]
for f in ['base2','passi','mosse','generiche']:
    j=json.load(open(W+'anim/'+f+'.json'))
    for nm,c in j['clips'].items():
        if not any(nm.startswith(p) for p in pref): continue
        n=c['n']; fps=c.get('fps') or j['fps']; nb=len(j['bones'])
        q=struct.unpack('<%dh'%(n*nb*4),base64.b64decode(c['q']))
        T=add(struct.pack('<%df'%n,*[i/fps for i in range(n)]),5126,'SCALAR',n,[0],[(n-1)/fps])
        an=dict(name=nm,samplers=[],channels=[])
        for b,bn in enumerate(j['bones']):
            v=[]
            for i in range(n):
                x=q[(i*nb+b)*4:(i*nb+b)*4+4]; k=sum(y*y for y in x)**.5 or 1; v+= [y/k for y in x]
            s=add(struct.pack('<%df'%len(v),*v),5126,'VEC4',n)
            an['samplers'].append(dict(input=T,output=s,interpolation='LINEAR')); an['channels'].append(dict(sampler=len(an['samplers'])-1,target=dict(node=names[bn],path='rotation')))
        for bn,b64 in (c.get('p') or {}).items():
            s=add(base64.b64decode(b64),5126,'VEC3',n); an['samplers'].append(dict(input=T,output=s,interpolation='LINEAR')); an['channels'].append(dict(sampler=len(an['samplers'])-1,target=dict(node=names[bn],path='translation')))
        g['animations'].append(an)
g['buffers']=[dict(byteLength=len(buf))]
for m in g['materials']: m.pop('normalTexture',None); m['pbrMetallicRoughness'].pop('baseColorTexture',None); m['pbrMetallicRoughness']['baseColorFactor']=[.6,.55,.5,1]
for k in ('textures','images','samplers'): g.pop(k,None)
js=json.dumps(g).encode(); js+=b' '*(-len(js)%4); buf+=b'\0'*(-len(buf)%4)
open(sys.argv[1],'wb').write(struct.pack('<III',0x46546C67,2,28+len(js)+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+bytes(buf))
