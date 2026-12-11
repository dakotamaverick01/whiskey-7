import sys; sys.path.insert(0,'/home/claude/scripts')
import numpy as np, glbio, json, struct, cv2, copy
from scipy.spatial import cKDTree
W='/home/claude/work/'; out=sys.argv[1]; S=0.974790
j,b=glbio.load(W+'rig_plain.glb'); fit=np.load(W+'fit.npz'); nodes=copy.deepcopy(j['nodes'])
name={n.get('name'):i for i,n in enumerate(nodes)}
for i,t in zip(fit['rest_idx'],fit['rest_tr']): nodes[int(i)]['translation']=[float(x) for x in t]
joints=[int(x) for x in fit['joints']]; spine3=joints.index(name['spine_03'])
bufs=[]; views=[]; accs=[]
def add(arr,target=None,typ=None,ct=None,minmax=False):
    arr=np.ascontiguousarray(arr); off=sum(len(x) for x in bufs); raw=arr.tobytes(); pad=(-len(raw))%4
    bufs.append(raw+b'\0'*pad); v={'buffer':0,'byteOffset':off,'byteLength':len(raw)}
    if target: v['target']=target
    views.append(v)
    if typ is None: return len(views)-1
    a={'bufferView':len(views)-1,'componentType':ct,'count':len(arr),'type':typ}
    if minmax: a['min']=arr.min(0).tolist(); a['max']=arr.max(0).tolist()
    accs.append(a); return len(accs)-1
def img(path,q,size=None):
    a=cv2.imread(path,cv2.IMREAD_COLOR)
    if size and a.shape[0]!=size: a=cv2.resize(a,(size,size),interpolation=cv2.INTER_AREA)
    ok,e=cv2.imencode('.jpg',a,[cv2.IMWRITE_JPEG_QUALITY,q]); return add(np.frombuffer(e.tobytes(),np.uint8))
def load_mesh(path,xf):
    k,bb=glbio.load(path); p=k['meshes'][0]['primitives'][0]
    P=xf(glbio.acc(k,bb,p['attributes']['POSITION'])); N=glbio.acc(k,bb,p['attributes']['NORMAL']); UV=glbio.acc(k,bb,p['attributes']['TEXCOORD_0'])
    I=glbio.acc(k,bb,p['indices']).ravel().astype(np.uint32); return P.astype(np.float32),N.astype(np.float32),UV.astype(np.float32),I
man_xf=lambda P:(P-[0,-0.952,0])*S+[0,-0.48,0]
# chute: outer face to the back (rotate 180 about Y), 0.50 m tall, on the back
CS=0.50/1.85; CY=0.77; CZ=-0.17-0.43*CS+0.02
def chute_xf(P): Q=P*CS; Q[:,0]*=-1; Q[:,2]*=-1; return Q+[0,CY,CZ]
def chute_nxf(N): N=N.copy(); N[:,0]*=-1; N[:,2]*=-1; return N
wn=np.load(W+'w_near.npz')
def prim(P,N,UV,I,Jt,Wt,mat):
    return {'attributes':{'POSITION':add(P,34962,'VEC3',5126,True),'NORMAL':add(N,34962,'VEC3',5126),'TEXCOORD_0':add(UV,34962,'VEC2',5126),
            'JOINTS_0':add(Jt.astype(np.uint16),34962,'VEC4',5123),'WEIGHTS_0':add(Wt.astype(np.float32),34962,'VEC4',5126)},
            'indices':add(I,34963,'SCALAR',5125),'material':mat}
def rigid(n): Jt=np.zeros((n,4),np.uint16); Jt[:,0]=spine3; Wt=np.zeros((n,4),np.float32); Wt[:,0]=1; return Jt,Wt
meshes=[]
for lvl,(mf,cf) in {'near':('man1w_40k.glb','chutew_6k.glb'),'far':('man1w_11k.glb','chutew_1500.glb')}.items():
    P,N,UV,I=load_mesh(W+mf,man_xf)
    if lvl=='near': Jt,Wt=wn['J'],wn['W']
    else: _,nn=cKDTree(wn['Q']).query(P,k=1); Jt,Wt=wn['J'][nn],wn['W'][nn]
    P2,N2,UV2,I2=load_mesh(W+cf,chute_xf); N2=chute_nxf(N2); J2,W2=rigid(len(P2))
    UVa=UV.copy(); UVa[:,1]=UV[:,1]*2048/2560
    UVb=UV2.copy(); UVb[:,0]=np.clip(UV2[:,0],0,1)*512/2048; UVb[:,1]=(2048+np.clip(UV2[:,1],0,1)*512)/2560
    p1=prim(np.r_[P,P2],np.r_[N,N2],np.r_[UVa,UVb].astype(np.float32),np.r_[I,I2+len(P)].astype(np.uint32),np.r_[Jt,J2],np.r_[Wt,W2],0)
    meshes.append({'name':f'man_{lvl}_mesh','primitives':[p1]})
    print(lvl,'tris man',len(I)//3,'chute',len(I2)//3)
ibm=add(fit['IBMnew'].transpose(0,2,1).reshape(-1,16).astype(np.float32),None,'MAT4',5126)
def atlas(man,chute,flat):
    a=np.full((2560,2048,3),flat,np.uint8); a[:2048]=cv2.resize(cv2.imread(man),(2048,2048),interpolation=cv2.INTER_AREA)
    a[2048:,:512]=cv2.resize(cv2.imread(chute),(512,512),interpolation=cv2.INTER_AREA); a[2048:,512:]=a[2048:,511:512]; return a
images=[]
for (m_,c_,flat) in [(W+'tex2k_0.png',W+'chute_tex1k_0.png',(60,90,100)),(W+'tex2k_1.png',W+'chute_tex1k_1.png',(0,230,0)),(W+'nrm_w_2k.png',W+'chute_nrm_w_1k.png',(255,128,128))]:
    ok,e=cv2.imencode('.png',atlas(m_,c_,flat)); images.append({'bufferView':add(np.frombuffer(e.tobytes(),np.uint8)),'mimeType':'image/png'})
def mat(nm,o): return {'name':nm,'pbrMetallicRoughness':{'baseColorTexture':{'index':o},'metallicRoughnessTexture':{'index':o+1},'metallicFactor':1,'roughnessFactor':1},'normalTexture':{'index':o+2}}
for i,n in enumerate(nodes):
    if n.get('name')=='man_near': n['mesh']=0
    if n.get('name')=='man_far': n['mesh']=1
G={'asset':{'version':'2.0','generator':'whiskey-7 meshy_rig'},'scene':0,'scenes':[{'nodes':[name['w7_rig']]}],'nodes':nodes,
   'meshes':meshes,'skins':[{'joints':joints,'inverseBindMatrices':ibm}],'materials':[mat('meshy_man',0)],
   'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':10497,'wrapT':10497}],'textures':[{'sampler':0,'source':i} for i in range(3)],
   'images':images,'accessors':accs,'bufferViews':views}
binb=b''.join(bufs); G['buffers']=[{'byteLength':len(binb)}]
js=json.dumps(G,separators=(',',':')).encode(); js+=b' '*((-len(js))%4)
open(out,'wb').write(struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(binb))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(binb),0x004E4942)+binb)
print('wrote',out,len(binb)>>10,'KB')
