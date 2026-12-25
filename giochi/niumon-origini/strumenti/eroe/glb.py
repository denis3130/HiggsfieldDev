# lettura/scrittura GLB con numpy: posizioni, normali, uv, indici, immagini, ossa, pesi, animazioni
import json, struct, numpy as np, io
from PIL import Image
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}; NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class Glb:
    def __init__(s,f):
        b=open(f,'rb').read(); assert b[:4]==b'glTF'; n=struct.unpack('<I',b[8:12])[0]; i=12; s.j=None; s.b=b''
        while i<n:
            l,t=struct.unpack('<II',b[i:i+8]); d=b[i+8:i+8+l]; i+=8+l
            if t==0x4E4F534A: s.j=json.loads(d)
            elif t==0x004E4942: s.b=d
    def acc(s,k,norm=True):
        a=s.j['accessors'][k]; c=NC[a['type']]; T=CT[a['componentType']]
        if 'bufferView' not in a: return np.zeros((a['count'],c),T)
        v=s.j['bufferViews'][a['bufferView']]; o=v.get('byteOffset',0)+a.get('byteOffset',0); st=v.get('byteStride',0); w=np.dtype(T).itemsize*c
        if st and st!=w: r=np.lib.stride_tricks.as_strided(np.frombuffer(s.b,np.uint8,offset=o),(a['count'],w),(st,1)).copy(); r=r.reshape(-1).view(T).reshape(-1,c)
        else: r=np.frombuffer(s.b,T,a['count']*c,o).reshape(-1,c)
        if norm and a.get('normalized') and T!=np.float32: r=r.astype(np.float32)/np.iinfo(T).max
        return r
    def img(s,k):
        m=s.j['images'][k]; v=s.j['bufferViews'][m['bufferView']]; o=v.get('byteOffset',0); return Image.open(io.BytesIO(s.b[o:o+v['byteLength']]))
    def mondo(s):   # matrici globali dei nodi
        N=s.j.get('nodes',[]); L=[]
        for n in N:
            if 'matrix' in n: M=np.array(n['matrix'],float).reshape(4,4).T
            else:
                M=np.eye(4); x,y,z,w=n.get('rotation',[0,0,0,1]); R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
                M[:3,:3]=R*np.array(n.get('scale',[1,1,1])); M[:3,3]=n.get('translation',[0,0,0])
            L.append(M)
        G=[None]*len(N); P=[-1]*len(N)
        for i,n in enumerate(N):
            for c in n.get('children',[]): P[c]=i
        def g(i):
            if G[i] is None: G[i]=L[i] if P[i]<0 else g(P[i])@L[i]
            return G[i]
        for i in range(len(N)): g(i)
        return G,L,P
def maglia(f):   # tutto in un pezzo solo, coordinate del mondo (y in alto)
    g=Glb(f); G,_,_=g.mondo(); P=[];N=[];U=[];I=[];M=[];n=0
    for ni,nd in enumerate(g.j['nodes']):
        if 'mesh' not in nd: continue
        for pr in g.j['meshes'][nd['mesh']]['primitives']:
            A=pr['attributes']; p=g.acc(A['POSITION']).astype(np.float32); W=G[ni] if 'skin' not in nd else np.eye(4); p=(p@W[:3,:3].T+W[:3,3]).astype(np.float32); P.append(p)
            q=g.acc(A['NORMAL']).astype(np.float32) if 'NORMAL' in A else np.zeros_like(p); q=q@np.linalg.inv(W[:3,:3]); q/=np.maximum(np.linalg.norm(q,axis=1,keepdims=True),1e-9); N.append(q.astype(np.float32))
            U.append(g.acc(A['TEXCOORD_0']).astype(np.float32) if 'TEXCOORD_0' in A else np.zeros((len(p),2),np.float32)); ix=g.acc(pr['indices']).reshape(-1).astype(np.int64)+n if 'indices' in pr else np.arange(len(p))+n; I.append(ix); M.append(np.full(len(ix)//3,pr.get('material',0),np.int32)); n+=len(p)
    return g,np.concatenate(P),np.concatenate(N),np.concatenate(U),np.concatenate(I).reshape(-1,3).astype(np.int32),np.concatenate(M)
def scrivi_glb(f,P,N,U,I,img=None,mime='image/jpeg',nome='eroe',ruv=1.0):
    B=[];V=[];A=[];o=0
    def agg(a,tgt=None):
        nonlocal o
        b=a.tobytes(); b+=b'\0'*((4-len(b)%4)%4); V.append({'buffer':0,'byteOffset':o,'byteLength':len(b),**({'target':tgt} if tgt else {})}); B.append(b); o+=len(b); return len(V)-1
    P=P.astype(np.float32); A.append({'bufferView':agg(P,34962),'componentType':5126,'count':len(P),'type':'VEC3','min':P.min(0).tolist(),'max':P.max(0).tolist()}); at={'POSITION':0}
    if N is not None: A.append({'bufferView':agg(N.astype(np.float32),34962),'componentType':5126,'count':len(P),'type':'VEC3'}); at['NORMAL']=len(A)-1
    if U is not None: A.append({'bufferView':agg(U.astype(np.float32),34962),'componentType':5126,'count':len(P),'type':'VEC2'}); at['TEXCOORD_0']=len(A)-1
    I=I.reshape(-1).astype(np.uint32); A.append({'bufferView':agg(I,34963),'componentType':5125,'count':len(I),'type':'SCALAR'})
    j={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0,'name':nome}],'meshes':[{'name':nome,'primitives':[{'attributes':at,'indices':len(A)-1,'material':0}]}],'materials':[{'name':nome,'pbrMetallicRoughness':{'metallicFactor':0,'roughnessFactor':ruv}}],'accessors':A,'bufferViews':V}
    if img is not None: j['images']=[{'bufferView':agg(np.frombuffer(img,np.uint8)),'mimeType':mime}]; j['textures']=[{'source':0,'sampler':0}]; j['samplers']=[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}]; j['materials'][0]['pbrMetallicRoughness']['baseColorTexture']={'index':0}
    b=b''.join(B); j['buffers']=[{'byteLength':len(b)}]; t=json.dumps(j).encode(); t+=b' '*((4-len(t)%4)%4)
    open(f,'wb').write(b'glTF'+struct.pack('<II',2,28+len(t)+len(b))+struct.pack('<II',len(t),0x4E4F534A)+t+struct.pack('<II',len(b),0x004E4942)+b)
def riduci(P,N,U,I,tri,errore=.02,pn=.6,pu=1.2,blocca=None,opz=0):   # meno triangoli tenendo forma, luce e cuciture del disegno
    import ctypes as c, meshoptimizer.simplifier as ms
    f=ms.lib.meshopt_simplifyWithAttributes; FP,UP,z=c.POINTER(c.c_float),c.POINTER(c.c_uint),c.c_size_t; f.restype=z
    J=I.reshape(-1).astype(np.uint32).copy(); p=np.ascontiguousarray(P,np.float32); at=np.ascontiguousarray(np.concatenate([N,U],1),np.float32); w=np.array([pn]*3+[pu]*2,np.float32); dst=np.zeros(len(J),np.uint32); e=c.c_float(0); L=None if blocca is None else np.ascontiguousarray(blocca,np.uint8)
    n=f(dst.ctypes.data_as(UP),J.ctypes.data_as(UP),z(len(J)),p.ctypes.data_as(FP),z(len(p)),z(12),at.ctypes.data_as(FP),z(20),w.ctypes.data_as(FP),z(5),None if L is None else L.ctypes.data_as(c.POINTER(c.c_ubyte)),z(int(tri)*3),c.c_float(errore),c.c_uint(opz),c.byref(e))
    K=dst[:n].reshape(-1,3); us,inv=np.unique(K,return_inverse=True); return P[us],N[us],U[us],inv.reshape(-1,3).astype(np.int32),us,float(e.value)
