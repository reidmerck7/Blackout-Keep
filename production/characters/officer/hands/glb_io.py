import json, struct, numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
class GLB:
    def __init__(s,path):
        b=open(path,'rb').read(); assert b[:4]==b'glTF'
        jl=struct.unpack('<I',b[12:16])[0]; s.j=json.loads(b[20:20+jl]); o=20+jl
        bl=struct.unpack('<I',b[o:o+4])[0]; s.bin=bytearray(b[o+8:o+8+bl])
    def acc(s,i):
        a=s.j['accessors'][i]; bv=s.j['bufferViews'][a['bufferView']]
        dt=CT[a['componentType']]; n=NC[a['type']]; off=bv.get('byteOffset',0)+a.get('byteOffset',0)
        stride=bv.get('byteStride',0); it=np.dtype(dt).itemsize*n
        assert stride in (0,it), 'strided'
        return np.frombuffer(s.bin,dt,a['count']*n,off).reshape(a['count'],n).copy()
    def write_acc(s,i,arr):
        a=s.j['accessors'][i]; bv=s.j['bufferViews'][a['bufferView']]
        dt=CT[a['componentType']]; off=bv.get('byteOffset',0)+a.get('byteOffset',0)
        raw=np.ascontiguousarray(arr.astype(dt)).tobytes(); s.bin[off:off+len(raw)]=raw
    def add_acc(s,arr,ctype,typ):
        while len(s.bin)%4: s.bin.append(0)
        raw=np.ascontiguousarray(arr.astype(CT[ctype])).tobytes(); off=len(s.bin); s.bin+=raw
        s.j['bufferViews'].append({'buffer':0,'byteOffset':off,'byteLength':len(raw)})
        s.j['accessors'].append({'bufferView':len(s.j['bufferViews'])-1,'componentType':ctype,'count':len(arr),'type':typ})
        return len(s.j['accessors'])-1
    def save(s,path):
        while len(s.bin)%4: s.bin.append(0)
        s.j['buffers'][0]['byteLength']=len(s.bin)
        js=json.dumps(s.j,separators=(',',':')).encode()
        while len(js)%4: js+=b' '
        out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(s.bin))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(s.bin),0x004E4942)+bytes(s.bin)
        open(path,'wb').write(out)
def trs(n):
    from scipy.spatial.transform import Rotation as R
    M=np.eye(4)
    if 'matrix' in n: return np.array(n['matrix']).reshape(4,4).T
    q=n.get('rotation',[0,0,0,1]); M[:3,:3]=R.from_quat(q).as_matrix()*np.array(n.get('scale',[1,1,1]))
    M[:3,3]=n.get('translation',[0,0,0]); return M
def worlds(j):
    par={}
    for i,n in enumerate(j['nodes']):
        for c in n.get('children',[]): par[c]=i
    W={}
    def w(i):
        if i in W: return W[i]
        M=trs(j['nodes'][i]); W[i]=(w(par[i])@M) if i in par else M; return W[i]
    for i in range(len(j['nodes'])): w(i)
    return W,par
