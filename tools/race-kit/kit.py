# Kit de cenário da corrida. blender -b --factory-startup -P kit.py
# Convenção: frente do modelo = +X (vira para a pista), comprimento ao longo de Y, chão em z=0, metros.
import bpy,math,random,os,sys
from mathutils import Vector as V,Matrix,Quaternion
from mathutils import noise as NZ
D='G:/gremory-trabalho/kit/';PH='G:/gremory-trabalho/ph/';R=random.Random(11)
bpy.ops.wm.read_factory_settings(use_empty=True)
MATS={}
def img(p,size=None,cs=None):
    i=bpy.data.images.load(p,check_existing=False)
    if size and i.size[0]>size:
        i.scale(size,size*i.size[1]//i.size[0]);os.makedirs(D+'red',exist_ok=True);q=D+'red/'+os.path.splitext(os.path.basename(p))[0]+f'_{size}.png';i.filepath_raw=q;i.file_format='PNG';i.save();bpy.data.images.remove(i);i=bpy.data.images.load(q)
    if cs:i.colorspace_settings.name=cs
    i.pack();return i
def mat(n,tex=None,nor=None,emi=None,rough=.85,metal=0,clip=False,size=None,two=False,color=None):
    if n in MATS:return MATS[n]
    m=bpy.data.materials.new(n);m.use_nodes=True;nt=m.node_tree;b=nt.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;m.use_backface_culling=not(clip or two)
    if color:b.inputs['Base Color'].default_value=(*color,1)
    if tex:
        t=nt.nodes.new('ShaderNodeTexImage');t.image=img(tex,size);nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
        if clip:
            c=nt.nodes.new('ShaderNodeMath');c.operation='GREATER_THAN';c.inputs[1].default_value=.42;nt.links.new(t.outputs['Alpha'],c.inputs[0]);nt.links.new(c.outputs[0],b.inputs['Alpha'])
    if nor:
        t=nt.nodes.new('ShaderNodeTexImage');t.image=img(nor,256,'Non-Color');q=nt.nodes.new('ShaderNodeNormalMap');nt.links.new(t.outputs['Color'],q.inputs['Color']);nt.links.new(q.outputs[0],b.inputs['Normal'])
    if emi:
        t=nt.nodes.new('ShaderNodeTexImage');t.image=img(emi);nt.links.new(t.outputs['Color'],b.inputs['Emission Color']);b.inputs['Emission Strength'].default_value=1
    MATS[n]=m;return m
T=D+'tex/'
M=dict(
 ramo=lambda:mat('ramo',T+'ramo.png',clip=True),palma=lambda:mat('palma',T+'palma.png',clip=True),mato=lambda:mat('mato',T+'mato.png',clip=True),torcida=lambda:mat('torcida',T+'torcida.png',clip=True),
 casca=lambda:mat('casca',PH+'m/fir_tree_01/textures/fir_tree_01_trunk_a_diff_1k.jpg',size=256),cascap=lambda:mat('cascap',PH+'t/palm_tree_bark_Diffuse.jpg',size=256),
 cidade=lambda:mat('cidade',T+'cidade.png',emi=T+'cidade_luz.png'),letreiros=lambda:mat('letreiros',T+'letreiros.png',emi=T+'letreiros.png',rough=.5),
 cor=lambda:mat('cor',rough=.6),metal=lambda:mat('metal',rough=.38,metal=.75),luz=lambda:mat('luz',color=(1,.9,.7)))
class MB:
    def __init__(s):s.v=[];s.f=[];s.uv=[];s.c=[];s.m=[];s.n=[];s.ms=[]
    def mi(s,n):
        if n not in s.ms:s.ms.append(n)
        return s.ms.index(n)
    def face(s,ps,uvs=None,m='cor',c=(1,1,1),n=None,cs=None):
        b=len(s.v);s.v+=[tuple(p) for p in ps];s.f.append(tuple(range(b,b+len(ps))));s.uv.append(uvs or [(0,0)]*len(ps));s.c.append(cs or [c]*len(ps));s.m.append(s.mi(m));s.n.append(n)
    def box(s,x0,y0,z0,x1,y1,z1,m='cor',c=(1,1,1),uv=None,skip=''):
        P=lambda i:(x1 if i&1 else x0,y1 if i&2 else y0,z1 if i&4 else z0)
        for k,q in {'x':(1,3,7,5),'X':(2,0,4,6),'y':(0,1,5,4),'Y':(3,2,6,7),'t':(4,5,7,6),'b':(2,3,1,0)}.items():
            if k not in skip:s.face([P(i) for i in q],uv,m,tuple(a*(.8 if k=='b' else 1) for a in c))
    def tube(s,pts,rad,n=8,m='cor',c=(1,1,1),vs=1,us=1,cap=False):
        rings=[];L=0
        for i,p in enumerate(pts):
            p=V(p);d=(V(pts[min(i+1,len(pts)-1)])-V(pts[max(i-1,0)])).normalized();a=d.cross(V((0,1,0)) if abs(d.y)<.9 else V((1,0,0))).normalized();b=d.cross(a);r=rad[i] if isinstance(rad,(list,tuple)) else rad
            if i:L+=(p-V(pts[i-1])).length
            rings.append(([p+(a*math.cos(t)+b*math.sin(t))*r for t in [k/n*2*math.pi for k in range(n+1)]],L,p))
        for (A,la,pa),(B,lb,pb) in zip(rings,rings[1:]):
            for k in range(n):
                q=[A[k+1],A[k],B[k],B[k+1]];s.face(q,[((k+1)/n*us,la*vs),(k/n*us,la*vs),(k/n*us,lb*vs),((k+1)/n*us,lb*vs)],m,c,n=[(q[0]-pa).normalized(),(q[1]-pa).normalized(),(q[2]-pb).normalized(),(q[3]-pb).normalized()])
        if cap:
            for A,la,pa in (rings[0],rings[-1]):s.face(A[:-1],None,m,c)
    def build(s,name):
        me=bpy.data.meshes.new(name);me.from_pydata(s.v,[],s.f);u=me.uv_layers.new(name='UV');c=me.color_attributes.new('Col','FLOAT_COLOR','CORNER');k=0
        nn=[]
        for fi,p in enumerate(me.polygons):
            p.material_index=s.m[fi]
            for j,_ in enumerate(p.loop_indices):
                u.data[k].uv=s.uv[fi][j];c.data[k].color=(*s.c[fi][j],1);nn.append(V(s.n[fi][j]) if s.n[fi] else None);k+=1
        for m in s.ms:me.materials.append(M[m]() if m in M else MATS[m])
        me.update();k=0
        for p in me.polygons:
            for j in p.loop_indices:
                if nn[j] is None:nn[j]=p.normal.copy()
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.normals_split_custom_set([tuple(n) for n in nn])
        o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);return o
G={'serra':[],'orla':[],'neon':[],'comum':[]}
def add(g,o):
    G[g].append(o);print(g,o.name,sum(len(p.vertices)-2 for p in o.data.polygons),'tris',tuple(round(x,1) for x in o.dimensions));return o
def tile(c,r,w=1,h=1,e=.004):return [(c/8+e,1-(r+h)/8+e),((c+w)/8-e,1-(r+h)/8+e),((c+w)/8-e,1-r/8-e),(c/8+e,1-r/8-e)]
# ───── plantas
def pinheiro(n,H,seed,wid):
    r=random.Random(seed);b=MB();lean=V((r.uniform(-.25,.25),r.uniform(-.25,.25),0));P=lambda z:V((0,0,z))+lean*(z/H)**2*1.4
    b.tube([P(H*k/6)-V((0,0,.4 if k==0 else 0)) for k in range(7)],[.24*(1-k/6.3)*(1.25 if k==0 else 1)*H/10 for k in range(7)],7,'casca',(.75,.72,.7),.35,1)
    z=H*.13;w=0
    while z<H*.965:
        f=z/H;L=wid*(1-f)**.8*(1 if f>.22 else .72)+.32;k=6 if f<.75 else 5;off=r.random()*6
        for i in range(k):
            a=off+i/k*2*math.pi+r.uniform(-.28,.28);l=L*r.uniform(.8,1.16);d=V((math.cos(a),math.sin(a),0));sd=V((-d.y,d.x,0));o=P(z+r.uniform(-.15,.15));rise=.42*(f**1.5)*l;drop=(.42-.3*f)*l;hw=l*.6
            mid=o+d*l*.52+V((0,0,rise*.6-drop*.22));tip=o+d*l+V((0,0,rise-drop));fold=V((0,0,-.2*hw))
            sh=.5+.3*f
            col=lambda q,e:(sh+(1-sh)*e,)*3
            nrm=lambda q:((q-o)*.55+V((0,0,.8))+d*.3).normalized()
            for s in (-1,1):
                A,B,C=o,mid,tip;A2,B2,C2=o+sd*s*hw+fold*.6,mid+sd*s*hw+fold,tip+sd*s*hw+fold*.7
                for q,uv,e in (([A,A2,B2,B],[(.5,0),(.5+.5*s,0),(.5+.5*s,.52),(.5,.52)],(0,.35,.7,.4)),([B,B2,C2,C],[(.5,.52),(.5+.5*s,.52),(.5+.5*s,1),(.5,1)],(.4,.7,1,.95))):
                    if s<0:q,uv,e=q[::-1],uv[::-1],e[::-1]
                    b.face(q,uv,'ramo',n=[nrm(p) for p in q],cs=[col(p,x) for p,x in zip(q,e)])
        z+=max(.3,(.86-.5*f)*H/11.5);w+=1
    t=P(H*.93)
    for a in (0,math.pi/2):
        d=V((math.cos(a),math.sin(a),0))*.42;q=[t-d,t+d,t+d+V((0,0,H*.12)),t-d+V((0,0,H*.12))];b.face(q,[(0.1,.45),(.9,.45),(.9,1),(.1,1)],'ramo',n=[(0,0,1)]*4)
    return b.build(n)
def cruz(n,g,u0,u1,w,h,k=3,c=1):
    b=MB()
    for i in range(k):
        a=i/k*math.pi+.2;d=V((math.cos(a),math.sin(a),0))*w/2;o=V((R.uniform(-.1,.1),R.uniform(-.1,.1),0))*w;q=[o-d-V((0,0,.06*h)),o+d-V((0,0,.06*h)),o+d*1.06+V((0,0,h)),o-d*1.06+V((0,0,h))]
        b.face(q,[(u0,0),(u1,0),(u1,1),(u0,1)],'mato',n=[(V((0,0,1))+p*.4).normalized() for p in q],cs=[(.5*c,)*3,(.5*c,)*3,(c,)*3,(c,)*3])
    return add(g,b.build(n))
def palmeira(n,H,curve,seed,nf=15):
    r=random.Random(seed);b=MB();K=11;P=lambda t:V((curve*t**1.8,0,H*t-.35*(t==0)));pts=[];rad=[]
    for k in range(K+1):
        t=k/K;pts.append(P(t));rad.append((.27 if k==0 else .19-.075*t)*(1+.05*(k%2)))
    b.tube(pts,rad,8,'cascap',(.95,.9,.85),.5,1);top=P(1)
    b.tube([top-V((0,0,.55)),top-V((0,0,.1)),top+V((0,0,.35))],[.13,.2,.05],7,'cor',(.33,.36,.13))
    for i in range(6):
        a=i*1.05;p=top+V((math.cos(a)*.24,math.sin(a)*.24,-.32));b.tube([p+V((0,0,.13)),p+V((0,0,.05)),p-V((0,0,.08)),p-V((0,0,.14))],[.03,.12,.11,.02],6,'cor',(.3,.33,.1) if i%2 else (.36,.24,.1))
    for i in range(nf+3):
        dead=i>=nf;a=i*2.399+r.uniform(-.15,.15);el=(-1.0 if dead else 1.12-1.25*(i/nf)+r.uniform(-.1,.1));l=(1.9 if dead else r.uniform(2.9,3.5))*H/8;S=6;d=V((math.cos(a),math.sin(a),0));sd=V((-d.y,d.x,0));p=top+V((0,0,.1));row=[];e=el
        for k in range(S+1):
            t=k/S;w=.62*H/8*(.35+.65*math.sin(math.pi*min(1,.16+t*.8)));fold=V((0,0,-w*(.5+.35*t)));row.append((p.copy(),p+sd*w+fold,p-sd*w+fold,t));e-=(.34 if not dead else .12);p=p+(d*math.cos(e)+V((0,0,math.sin(e))))*l/S
        c0=(1,1,1) if not dead else (1.0,.74,.42);sh=.7+.3*(1-i/nf) if not dead else .7
        for (A,A1,A2,t0),(B,B1,B2,t1) in zip(row,row[1:]):
            nn=lambda q:((q-top)*.25+V((0,0,1))).normalized();c=lambda t:tuple(x*sh*(.62+.38*t) for x in c0)
            q=[A,A2,B2,B];b.face(q[::-1],[(.5,t0),(0,t0),(0,t1),(.5,t1)][::-1],'palma',n=[nn(x) for x in q[::-1]],cs=[c(t0),c(t0),c(t1),c(t1)][::-1])
            q=[A,A1,B1,B];b.face(q,[(.5,t0),(1,t0),(1,t1),(.5,t1)],'palma',n=[nn(x) for x in q],cs=[c(t0),c(t0),c(t1),c(t1)])
    return add('orla',b.build(n))
for i,(h,w) in enumerate([(11,3.1),(9,2.9),(12.5,3.0)]):add('serra',pinheiro(f'pinheiro{i+1}',h,20+i,w))
def longe(n,h,w):
    b=MB()
    for a in (0,math.pi/2):
        d=V((math.cos(a),math.sin(a),0))*w;q=[-d,d,d+V((0,0,h)),-d+V((0,0,h))];b.face(q,[(.12,0),(.88,0),(.88,1),(.12,1)],'ramo',n=[(V((0,0,1))+p*.15).normalized() for p in q],cs=[(.5,)*3]*2+[(.95,)*3]*2)
    return add('serra',b.build(n))
longe('pinheiro_longe',11,3.5)
cruz('arbusto','serra',0,.5,2,1.45);cruz('capim','serra',.5,1,1.3,.8,2,.85)
palmeira('palmeira1',8.5,1.5,3);palmeira('palmeira2',7,-.5,8,13);palmeira('palmeira3',10,2.4,5,16)
cruz('arbusto_o','orla',0,.5,1.8,1.1,3,1);cruz('capim_o','orla',.5,1,1.2,.7,2,1.2)
# ───── rochas reais reduzidas (Poly Haven)
def rocha(g,n,aid,tris,size,obj=None,tex=512,sink=.12,yaw=0,nor=True):
    bpy.ops.import_scene.gltf(filepath=PH+f'm/{aid}/{aid}.gltf');new=[o for o in bpy.context.selected_objects if o.type=='MESH'];o=next((x for x in new if obj and x.data.name.startswith(obj)),new[0])
    for x in list(bpy.context.selected_objects):
        if x is not o:bpy.data.objects.remove(x)
    if o.parent:w=o.matrix_world.copy();o.parent=None;o.matrix_world=w
    bpy.ops.object.select_all(action='DESELECT');bpy.context.view_layer.objects.active=o;o.select_set(True);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=.0005);bpy.ops.object.mode_set(mode='OBJECT')
    t=sum(len(p.vertices)-2 for p in o.data.polygons)
    if tris<t:d=o.modifiers.new('d','DECIMATE');d.ratio=tris/t;bpy.ops.object.modifier_apply(modifier='d')
    me=o.data;me.transform(Matrix.Rotation(yaw,4,'Z'));xs=[v.co for v in me.vertices];mn=V([min(v[i] for v in xs) for i in range(3)]);mx=V([max(v[i] for v in xs) for i in range(3)]);k=size/max(mx-mn)
    me.transform(Matrix.Scale(k,4)@Matrix.Translation(-V(((mn.x+mx.x)/2,(mn.y+mx.y)/2,mn.z+(mx.z-mn.z)*sink))))
    if me.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth()
    td=PH+f'm/{aid}/textures/';fs=os.listdir(td);df=next(f for f in fs if 'diff' in f);nf=next((f for f in fs if 'nor_gl' in f),None)
    me.materials.clear();me.materials.append(mat(aid,td+df,td+nf if nor and nf else None,size=tex,rough=.95));o.name=me.name=n
    return add(g,o)
rocha('serra','rocha1','boulder_01',420,2.4);rocha('serra','rocha2','namaqualand_boulder_02',420,3);rocha('serra','rocha3','rock_moss_set_02',300,1.7,'moss rock 11');rocha('serra','rocha4','rock_moss_set_02',300,1.4,'moss rock 13');rocha('serra','paredao','rock_face_02',1100,13,sink=.1)
# ───── prédios
PL={0:(0,4),1:(1,4),2:(2,4),3:(3,4)}
def predio(g,n,st,fl,W,Dp,shops=(0,1),bal=False,tint=(1,1,1),sign=None,seed=0,fh=3.1,extra=None,ground=4.4,side=True):
    r=random.Random(seed);b=MB();x1=0;x0=-Dp;y0=-W/2;y1=W/2;nb=max(3,round(W/2.9));bw=W/nb;H=ground+fl*fh;pl=tile(*PL[st]);C='cidade'
    q4=lambda ax,a0,a1,z0,z1,p:[(p,a0,z0),(p,a1,z0),(p,a1,z1),(p,a0,z1)] if ax=='x' else ([(a0,p,z0),(a1,p,z0),(a1,p,z1),(a0,p,z1)])
    # térreo com vitrines
    for i,s in enumerate(shops):
        a=y0+W*i/len(shops);c=y0+W*(i+1)/len(shops);b.face(q4('x',a+.25,c-.25,.15,ground-.35,x1-.18),tile(s*2,5,2,2) if s>=0 else tile(r.choice([0,1]),7),C)
        if s>=0 and r.random()<.75:
            z=ground-1.35;b.face([(x1+1.25,a+.3,z-.42),(x1+1.25,c-.3,z-.42),(x1-.05,c-.3,z),(x1-.05,a+.3,z)],tile(3,7),C,(.75,.75,.8));b.face([(x1-.05,a+.3,z-.02),(x1-.05,c-.3,z-.02),(x1+1.25,c-.3,z-.44),(x1+1.25,a+.3,z-.44)],tile(3,7),C,(.25,.25,.28))
    for i in range(len(shops)+1):y=y0+W*i/len(shops);b.box(x1-.3,max(y0,y-.28),0,x1+.06,min(y1,y+.28),ground-.35,C,(.7,.7,.72),pl,'Xtb')
    b.box(x1-.3,y0,ground-.38,x1+.22,y1,ground,C,(.85,.85,.85),tile(6,7),'X')
    b.box(x1-.3,y0,0,x1,y1,.17,C,(.4,.4,.42),tile(1,4),'Xb')
    # andares
    for f in range(fl):
        z=ground+f*fh
        for i in range(nb):
            a=y0+i*bw;k=r.randrange(8);b.face(q4('x',a,a+bw,z,z+fh,x1),tile(k,st),C,tint)
            if bal and (i%nb not in (0,nb-1) or nb<4):
                b.box(x1,a+.12,z-.06,x1+1.1,a+bw-.12,z+.1,C,tint,tile(6,7),'X')
                for p in ([(x1+1.08,a+.14,z+.1),(x1+1.08,a+bw-.14,z+.1),(x1+1.08,a+bw-.14,z+1.02),(x1+1.08,a+.14,z+1.02)],):b.face(p,tile(2,4) if st!=3 else tile(6,7),C,(1.5,1.6,1.8) if st!=3 else tint)
                for yy,fl2 in ((a+.14,0),(a+bw-.14,1)):p=[(x1,yy,z+.1),(x1+1.08,yy,z+.1),(x1+1.08,yy,z+1.02),(x1,yy,z+1.02)];b.face(p[::-1] if fl2 else p,tile(6,7),C,tuple(t*.8 for t in tint))
            elif st in (0,1) and r.random()<.22:
                y=a+bw*.5+r.uniform(-.2,.2);b.box(x1,y-.42,z+.12,x1+.5,y+.42,z+.72,C,(.9,.9,.9),tile(7,4),'X')
        if st!=2:b.box(x1,y0,z-.09,x1+.14,y1,z+.09,C,tuple(t*.92 for t in tint),tile(6,7),'X')
        elif f%4==0:b.box(x1,y0,z-.12,x1+.2,y1,z+.12,C,(.5,.55,.7),tile(6,7),'X')
        for s,yy in ((0,y0),(1,y1)):
            m=max(2,round(Dp/3.2));dw=Dp/m
            for i in range(m):
                a=x0+i*dw;w=side and i%2==0;p=q4('y',a,a+dw,z,z+fh,yy);u=tile(r.randrange(8),st) if w else pl;b.face(p if s==0 else [p[1],p[0],p[3],p[2]],u,C,tuple(t*.8 for t in tint))
    for s,yy in ((0,y0),(1,y1)):p=q4('y',x0,x1,0,ground,yy);b.face(p if s==0 else [p[1],p[0],p[3],p[2]],pl,C,tuple(t*.6 for t in tint))
    for i in range(nb+1) if st in (0,1) else (0,nb):
        y=y0+i*bw;b.box(x1,max(y0,y-.16),ground,x1+.2,min(y1,y+.16),H,C,tuple(t*.95 for t in tint),pl if st!=2 else tile(2,4),'Xtb')
    # cobertura
    b.face([(x0,y0,H),(x1,y0,H),(x1,y1,H),(x0,y1,H)],tile(4,4),C,(.8,.8,.8))
    for a in ((x1-.25,y0,x1+.32,y1),(x0,y0-.02,x1,y0+.25),(x0,y1-.25,x1,y1+.02)):b.box(a[0],a[1],H-.25,a[2],a[3],H+.75,C,tuple(t*.9 for t in tint),tile(6,7),'b')
    y=r.uniform(y0+2.5,y1-3);b.box(-Dp*.7,y-1.4,H,-Dp*.35,y+1.6,H+2.5,C,(.75,.75,.75),pl,'b')
    for _ in range(3):a,c=r.uniform(-Dp*.6,-1.4),r.uniform(y0+1,y1-1.4);b.box(a,c,H,a+1,c+1.1,H+.95,C,(1,1,1),tile(7,4),'b')
    if extra=='caixa':
        o=V((-Dp*.45,y1-2.6,H));[b.tube([o+V((c*.9,s*.9,0)),o+V((c*.8,s*.8,2.3))],.07,4,'metal',(.2,.17,.16)) for c in (-1,1) for s in (-1,1)];b.tube([o+V((0,0,2.3)),o+V((0,0,4.6)),o+V((0,0,5.5))],[1.35,1.35,.06],12,C,(.75,.6,.5));
    if extra=='antena':
        o=V((-Dp*.5,0,H+2.4));b.tube([o,o+V((0,0,7))],[.12,.04],5,'metal',(.6,.2,.2));b.box(o.x-.09,-.09,o.z+7,o.x+.09,.09,o.z+7.2,'letreiros',uv=[(.02,.99)]*4)
    if extra=='escada':
        a,c=y0+bw*1.05,y0+bw*2.75;K=(.14,.13,.14)
        for f in range(1,fl):
            z=ground+f*fh;b.box(x1,a,z-.05,x1+1.25,c,z+.02,'metal',K)
            for h in (.45,.95):b.box(x1+1.2,a,z+h,x1+1.25,c,z+h+.05,'metal',K);b.box(x1,a,z+h,x1+1.25,a+.05,z+h+.05,'metal',K);b.box(x1,c-.05,z+h,x1+1.25,c,z+h+.05,'metal',K)
            for i in range(6):yy=a+(c-a)*i/5;b.box(x1+1.2,yy-.02,z,x1+1.25,yy+.02,z+1,'metal',K,skip='tb')
            if f<fl-1:
                e=(a+.3,c-.4) if f%2 else (c-.4,a+.3);b.face([(x1+.35,e[0],z),(x1+.95,e[0],z),(x1+.95,e[1],z+fh),(x1+.35,e[1],z+fh)],None,'metal',K);b.face([(x1+.35,e[1],z+fh),(x1+.95,e[1],z+fh),(x1+.95,e[0],z),(x1+.35,e[0],z)],None,'metal',K)
    # letreiros: (tipo, qual, posição)
    for s in sign or ():
        if s[0]=='v':  # vertical saliente
            u0=.5+s[1]*.125;uv=[(u0,.5),(u0+.125,.5),(u0+.125,1),(u0,1)];z=s[3];y=y0+W*s[2];h=s[4];w=h*.25
            b.box(x1+.35,y-.14,z,x1+.35+w,y+.14,z+h,'letreiros',uv=[(.02,.99)]*4,skip='yY')
            b.face([(x1+.35,y-.15,z),(x1+.35+w,y-.15,z),(x1+.35+w,y-.15,z+h),(x1+.35,y-.15,z+h)],uv,'letreiros');b.face([(x1+.35+w,y+.15,z),(x1+.35,y+.15,z),(x1+.35,y+.15,z+h),(x1+.35+w,y+.15,z+h)],uv,'letreiros')
            for zz in (z+.4,z+h-.4):b.box(x1,y-.04,zz-.04,x1+.4,y+.04,zz+.04,'metal',(.2,.2,.22))
        else:
            box={'h0':(0,0,512,160),'h1':(0,160,512,320),'h2':(0,320,512,480),'h3':(0,480,512,640),'nitro':(0,768,512,1024),'rupias':(512,768,1024,1024),'charl':(512,512,1024,640),'race':(0,640,1024,768)}[s[1]]
            uv=[(box[0]/1024,1-box[3]/1024),(box[2]/1024,1-box[3]/1024),(box[2]/1024,1-box[1]/1024),(box[0]/1024,1-box[1]/1024)];z=H+1.2 if s[2]=='topo' else s[2];w=W*s[3];h=w*(box[3]-box[1])/(box[2]-box[0]);x=x1+.1 if s[2]=='topo' else x1+.4
            b.box(x-.3,-w/2-.1,z-.1,x,w/2+.1,z+h+.1,'metal',(.12,.12,.14));b.face([(x+.02,-w/2,z),(x+.02,w/2,z),(x+.02,w/2,z+h),(x+.02,-w/2,z+h)],uv,'letreiros')
            if s[2]=='topo':
                for i in range(5):yy=-w/2+w*i/4;b.box(x-.25,yy-.06,H,x-.12,yy+.06,z,'metal',(.2,.2,.22),skip='tb');
    return add(g,b.build(n))
predio('neon','predio1',0,5,11.6,11,(1,0),sign=[('v',1,.93,5.2,5)],seed=1,extra='escada',tint=(1,.95,.95))
predio('neon','predio2',1,8,11.6,11,(0,-1),sign=[('v',0,.06,7,8)],seed=2,extra='caixa')
predio('neon','predio3',2,15,11.6,12,(3,3),seed=3,extra='antena',sign=[('h','h2',5,.7)],tint=(1,1,1.05))
predio('neon','predio4',3,7,11.6,11,(3,-1),bal=True,sign=[('v',2,.9,6.2,6)],seed=4,tint=(.78,.76,.86),extra='caixa')
predio('neon','predio5',0,2,11.6,11,(2,1),sign=[('h','nitro','topo',.72)],seed=5,tint=(.8,.8,.9))
predio('neon','predio6',1,11,11.6,11,(2,-1),sign=[('v',3,.92,8,8),('h','h1','topo',.7)],seed=6,tint=(.9,.95,1.1))
for i,(fl,t,s) in enumerate([(8,(1.15,1.12,1.08),3),(11,(1.0,1.08,1.12),7),(6,(1.2,1.0,.86),9)]):predio('orla',f'orla{i+1}',3,fl,14,12,(3,-1) if i%2 else (1,0),bal=True,tint=t,seed=s)
# ───── mobiliário
def ponto():
    b=MB();K=(.16,.17,.2)
    for y in (-1.9,1.9):b.box(-1.25,y-.05,0,-1.15,y+.05,2.5,'metal',K);b.box(.15,y-.05,0,.25,y+.05,2.5,'metal',K)
    b.box(-1.4,-2.1,2.5,.5,2.1,2.64,'metal',K);b.box(-1.24,-1.85,.5,-1.18,1.85,2.4,'cidade',(1.6,1.8,2.2),tile(2,4));b.box(-1.0,-1.5,.44,-.55,1.5,.5,'cidade',(1,1,1),tile(5,7));[b.box(-.9,y-.05,0,-.65,y+.05,.44,'metal',K) for y in (-1.2,1.2)]
    b.box(-1.2,-1.98,.45,.05,-1.86,2.3,'metal',K);uv=[(.5,0),(1,0),(1,.25),(.5,.25)];b.face([(-1.15,-1.99,.6),(0,-1.99,.6),(0,-1.99,2.2),(-1.15,-1.99,2.2)],uv,'letreiros');b.face([(0,-1.85,.6),(-1.15,-1.85,.6),(-1.15,-1.85,2.2),(0,-1.85,2.2)],uv,'letreiros');b.box(-.7,-1.6,2.44,-.3,1.6,2.49,'letreiros',uv=[(.93,.44)]*4)
    return add('neon',b.build('ponto'))
ponto()
def maquina():
    b=MB();b.box(-.8,-.5,0,0,.5,1.95,'cor',(.62,.05,.1));b.face([(.01,-.42,.75),(.01,.42,.75),(.01,.42,1.85),(.01,-.42,1.85)],tile(.3,5.9,.9,.7),'cidade');b.face([(.01,-.42,.1),(.01,.42,.1),(.01,.42,.65),(.01,-.42,.65)],[(.5,0),(1,0),(1,.25),(.5,.25)],'letreiros');return add('neon',b.build('maquina'))
maquina()
def poste():
    b=MB();K=(.1,.1,.12);b.tube([(0,0,0),(0,0,.5),(0,0,.55)],[.17,.17,.1],8,'metal',K);b.tube([(0,0,.5),(0,0,6.6),(.25,0,7.5),(.9,0,8.05),(1.9,0,8.2)],[.1,.075,.065,.055,.05],8,'metal',K);b.box(1.45,-.17,8.12,2.25,.17,8.25,'metal',K);b.box(1.52,-.13,8.09,2.18,.13,8.115,'luz');return add('comum',b.build('poste'))
poste()
def arvore_rua():
    b=MB();b.box(-.8,-.8,0,.8,.8,.42,'cidade',(.8,.8,.8),tile(6,7),'b');b.tube([(0,0,.3),(.06,0,1.6),(0,.05,2.7)],[.12,.09,.06],7,'casca',(.8,.8,.8),.4)
    for i in range(9):
        a=i*2.4;z=2.2+(i%3)*.6;o=V((math.cos(a)*.65,math.sin(a)*.65,z));d=V((math.cos(a+1.1),math.sin(a+1.1),0))*1.15;q=[o-d,o+d,o+d*.9+V((0,0,1.7)),o-d*.9+V((0,0,1.7))];b.face(q,[(0,0),(.5,0),(.5,1),(0,1)],'mato',n=[(p-V((0,0,2.6))).normalized() for p in q],cs=[(.45,)*3,(.45,)*3,(.95,)*3,(.95,)*3])
    return add('neon',b.build('arvore_rua'))
arvore_rua()
def reduz(g,n,aid,tris,h,keep=None,tex=256):
    bpy.ops.import_scene.gltf(filepath=PH+f'm/{aid}/{aid}.gltf');new=[o for o in bpy.context.selected_objects if o.type=='MESH']
    if keep:
        for o in new:
            if o.data.name.split('.')[0]+'.'+o.data.name.split('.')[-1] not in keep and o.data.name not in keep:bpy.data.objects.remove(o)
        new=[o for o in bpy.context.scene.objects if o.select_get() and o.type=='MESH']
    bpy.ops.object.select_all(action='DESELECT');[o.select_set(True) for o in new];bpy.context.view_layer.objects.active=new[0];bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM');bpy.ops.object.make_single_user(object=True,obdata=True);bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    if len(new)>1:bpy.ops.object.join()
    o=bpy.context.view_layer.objects.active;t=sum(len(p.vertices)-2 for p in o.data.polygons);d=o.modifiers.new('d','DECIMATE');d.ratio=min(1,tris/t);bpy.ops.object.modifier_apply(modifier='d');me=o.data
    xs=[v.co for v in me.vertices];mn=V([min(v[i] for v in xs) for i in range(3)]);mx=V([max(v[i] for v in xs) for i in range(3)]);me.transform(Matrix.Scale(h/(mx.z-mn.z),4)@Matrix.Translation(-V(((mn.x+mx.x)/2,(mn.y+mx.y)/2,mn.z))))
    if me.has_custom_normals:bpy.ops.mesh.customdata_custom_splitnormals_clear()
    bpy.ops.object.shade_smooth();td=PH+f'm/{aid}/textures/';fs=sorted(os.listdir(td));df=next(f for f in fs if 'diff' in f);me.materials.clear();me.materials.append(mat(aid,td+df,size=tex,rough=.6));[setattr(p,'material_index',0) for p in me.polygons];o.name=me.name=n;return add(g,o)
reduz('neon','hidrante','fire_hydrant',700,.95,['Cylinder.001','Cylinder.024','Cylinder.026','Cylinder.025','BezierCurve.040']);reduz('neon','lixeira','metal_trash_can',600,1.1);reduz('comum','barreira','concrete_road_barrier',160,.95)
# ───── praia
def guardasol(n,c1,c2):
    b=MB();b.tube([(0,0,-.2),(.12,0,2.35)],.03,5,'cor',(.85,.85,.85));top=V((.13,0,2.55));N=12
    for i in range(N):
        p=[top+V((math.cos(a)*1.35,math.sin(a)*1.35,-.5)) for a in (i/N*2*math.pi,(i+1)/N*2*math.pi)];c=c1 if i%2 else c2;b.face([top,p[0],p[1]],None,'cor',c);b.face([top-V((0,0,.02)),p[1]-V((0,0,.02)),p[0]-V((0,0,.02))],None,'cor',tuple(x*.5 for x in c));b.face([p[0],p[0]-V((0,0,.16)),p[1]-V((0,0,.16)),p[1]],None,'cor',c)
    for y in (-1,.9):
        W=(.93,.93,.9);c=c1;b.face([(-.5,y-.28,.32),(.35,y-.28,.38),(.35,y+.28,.38),(-.5,y+.28,.32)][::1],None,'cor',c);b.face([(-.5,y-.28,.32),(-.5,y+.28,.32),(-1.05,y+.28,.95),(-1.05,y-.28,.95)],None,'cor',c);b.face([(-.5,y+.28,.32),(-.5,y-.28,.32),(-1.05,y-.28,.95),(-1.05,y+.28,.95)],None,'cor',tuple(x*.6 for x in c))
        for s in (-.3,.3):b.box(-.5,y+s-.02,0,-.45,y+s+.02,.6,'cor',W);b.box(.3,y+s-.02,0,.35,y+s+.02,.6,'cor',W);b.box(-.6,y+s-.03,.58,.38,y+s+.03,.62,'cor',W)
    b.box(-.25,-.3,0,.2,.15,.36,'cor',(.75,.12,.14) if c1[0]<.5 else (.1,.3,.65));b.box(-.27,-.32,.36,.22,.17,.42,'cor',W);return add('orla',b.build(n))
guardasol('guardasol1',(.85,.1,.14),(.95,.94,.9));guardasol('guardasol2',(.05,.42,.65),(.98,.78,.12))
def quiosque():
    b=MB();C='cidade';b.box(-3,-3.2,0,3,3.2,.2,C,(1,1,1),tile(5,7),'b')
    for x in (-2.5,2.5):
        for y in (-2.7,2.7):b.tube([(x,y,.2),(x,y,2.8)],.1,6,'casca',(1,.9,.8))
    ap=V((0,0,5.1));N=4;co=[(3.7,-3.9),(3.7,3.9),(-3.7,3.9),(-3.7,-3.9)]
    for i in range(4):
        a,c=co[i],co[(i+1)%4];A,B=V((*a,2.55)),V((*c,2.55));m0,m1=A.lerp(ap,.55)+V((0,0,.12)),B.lerp(ap,.55)+V((0,0,.12));U=tile(4,7);b.face([A,B,m1,m0],U,C,(1,1,1));b.face([m0,m1,ap],U[:3],C,(.9,.9,.9));b.face([B,A,m0-V((0,0,.1)),m1-V((0,0,.1))],U,C,(.35,.3,.28));b.face([A-V((0,0,.28)),B-V((0,0,.28)),B,A],U,C,(.75,.7,.65))
    b.box(-2.2,-2.2,.2,1.5,2.2,1.25,C,(1,1,1),tile(5,7),'b');b.box(-2.3,-2.4,1.25,1.8,2.4,1.35,C,(.7,.6,.55),tile(5,7));b.box(-2.1,-2,1.35,-1.8,2,2.7,C,(1,1,1),tile(.2,5.8,1.6,1),'b')
    uv=[(0,1-640/1024),(.5,1-640/1024),(.5,1-480/1024),(0,1-480/1024)];b.box(2.6,-1.9,2.35,2.75,1.9,3.5,'metal',(.15,.1,.1));b.face([(2.77,-1.8,2.4),(2.77,1.8,2.4),(2.77,1.8,3.45),(2.77,-1.8,3.45)],uv,'letreiros')
    for y in (-1.6,-.5,.6,1.7):b.tube([(2.25,y,.2),(2.25,y,.9)],.05,5,'metal',(.3,.3,.3));b.tube([(2.25,y,.9),(2.25,y,.98)],[.2,.2],8,'cor',(.8,.15,.15),cap=True)
    return add('orla',b.build('quiosque'))
quiosque()
def salva():
    b=MB();W=(.95,.93,.88);RR=(.82,.1,.1)
    for x in (-1.1,1.1):
        for y in (-1.1,1.1):b.tube([(x*1.25,y*1.25,-.3),(x,y,2.4)],.08,5,'cor',W)
    b.box(-1.6,-1.6,2.4,1.9,1.6,2.52,'cidade',(1,1,1),tile(5,7));b.box(-1.3,-1.3,2.52,.7,1.3,4.6,'cor',RR,skip='b');b.box(-1.31,-1.31,3.3,.71,1.31,3.75,'cor',W,skip='tb');b.face([(.72,-.9,3.4),(.72,.9,3.4),(.72,.9,4.3),(.72,-.9,4.3)],tile(1,3),'cidade');b.box(-1.7,-1.7,4.6,1.4,1.7,4.72,'cor',W)
    for z in (3.0,3.45):b.box(1.84,-1.6,z,1.9,1.6,z+.06,'cor',W);b.box(.7,-1.6,z,1.9,-1.54,z+.06,'cor',W);b.box(.7,1.54,z,1.9,1.6,z+.06,'cor',W)
    for i in range(7):b.box(-.2,1.7+i*.22,2.2-i*.34,.5,1.9+i*.22,2.26-i*.34,'cor',W)
    b.tube([(-.5,0,4.7),(-.5,0,6.4)],.03,4,'cor',W);b.face([(-.5,0,5.8),(.5,0,5.7),(.5,0,6.3),(-.5,0,6.4)],None,'cor',(1,.75,.05));b.face([(-.5,0,6.4),(.5,0,6.3),(.5,0,5.7),(-.5,0,5.8)],None,'cor',(1,.75,.05));return add('orla',b.build('salva'))
salva()
def pranchas():
    b=MB();
    for i,c in enumerate([(.95,.4,.1),(.1,.6,.7),(.95,.9,.8),(.85,.15,.4)]):
        y=-.9+i*.6;pr=[(0,.05),(.18,.2),(.6,.27),(1.3,.26),(1.8,.16),(2.1,.02)]
        for (a,w),(e,w2) in zip(pr,pr[1:]):
            q=[(.05-a*.16,y-w,a),(.05-a*.16,y+w,a),(.05-e*.16,y+w2,e),(.05-e*.16,y-w2,e)];b.face(q,None,'cor',c);b.face([(x-.06,yy,z) for x,yy,z in q][::-1],None,'cor',tuple(k*.6 for k in c))
    b.box(-.35,-1.3,.9,-.25,1.3,1,'cidade',(1,1,1),tile(5,7));[b.box(-.35,y,0,-.25,y+.1,1,'cidade',(1,1,1),tile(5,7)) for y in (-1.3,1.2)];return add('orla',b.build('pranchas'))
pranchas()
def barco():
    b=MB();W=(.96,.95,.92);pr=[(-4,1,.9),(-2,1.35,.85),(1,1.3,.95),(3,.75,1.15),(4.6,.03,1.45)]
    for (x,w,h),(x2,w2,h2) in zip(pr,pr[1:]):
        for s in (-1,1):q=[(x,s*w*.35,-.4),(x2,s*w2*.3,-.35),(x2,s*w2,h2),(x,s*w,h)];b.face(q if s<0 else q[::-1],None,'cor',W)
        b.face([(x,-w,h),(x2,-w2,h2),(x2,w2,h2),(x,w,h)],None,'cor',(.6,.4,.24))
    b.box(-1.8,-.8,.9,.8,.8,1.7,'cor',W);b.tube([(.6,0,1),(.6,0,11)],[.09,.05],5,'cor',(.8,.8,.8))
    for s in (1,-1):q=[(.45,.02*s,2),(-3.9,.35,2.1),(.45,.02*s,10.6)];b.face(q[::s],None,'cor',(1,.98,.94));q=[(.75,.02*s,9.8),(4.4,0,1.6),(.75,.3,1.9)];b.face(q[::s],None,'cor',(.95,.45,.2))
    return add('orla',b.build('barco'))
barco()
# ───── largada: pórtico treliçado, arquibancada com torcida, torre de tela
def trelica(b,p,q,w,c=(.75,.77,.8),st=1.0):
    p,q=V(p),V(q);d=(q-p);L=d.length;d.normalize();a=d.cross(V((1,0,0)) if abs(d.x)<.9 else V((0,0,1))).normalized();e=d.cross(a);co=[a*i*w/2+e*j*w/2 for i,j in ((-1,-1),(1,-1),(1,1),(-1,1))];n=max(1,round(L/st))
    for o in co:b.tube([p+o,q+o],.045,4,'metal',c)
    for i in range(n):
        for k in range(4):b.tube([p+d*L*i/n+co[k],p+d*L*(i+1)/n+co[(k+1)%4]],.022,3,'metal',c)
def portico():
    b=MB();h=6.4;w=8.7
    for s in (-1,1):trelica(b,(0,s*w,0),(0,s*w,h+1.6),.6);b.box(-.7,s*w-.7,0,.7,s*w+.7,.35,'cidade',(.8,.8,.8),tile(6,7),'b')
    trelica(b,(0,-w,h),(0,w,h),.55);trelica(b,(0,-w,h+1.5),(0,w,h+1.5),.55);uv=[(0,.25),(1,.25),(1,.375),(0,.375)]
    b.box(-.32,-6.8,h-.05,.32,6.8,h+1.6,'metal',(.08,.08,.1));b.face([(.34,-6.7,h),(.34,6.7,h),(.34,6.7,h+1.55),(.34,-6.7,h+1.55)],uv,'letreiros');b.face([(-.34,6.7,h),(-.34,-6.7,h),(-.34,-6.7,h+1.55),(-.34,6.7,h+1.55)],uv,'letreiros')
    b.box(-.2,-2,h-.85,.45,2,h-.25,'metal',(.06,.06,.07))
    for i in range(5):y=-1.6+i*.8;b.tube([(.45,y,h-.55),(.5,y,h-.55)],[.24,.24],10,'letreiros',cap=False)
    for i in range(6):y=-6+i*2.4;b.box(.3,y-.2,h+1.75,.7,y+.2,h+2.05,'metal',(.1,.1,.1));b.box(.71,y-.17,h+1.78,.73,y+.17,h+2.02,'luz')
    return add('comum',b.build('portico'))
portico()
def arqui():
    b=MB();L=10.4;S=(.55,.57,.62);cs=[(.75,.08,.16),(.93,.93,.9),(.1,.2,.5)]
    for i in range(6):
        x=-1-i*.85;z=.9+i*.48;b.box(x-.85,-L/2,0 if i in (0,5) else z-.25,x,L/2,z,'cidade',(.75,.75,.78),tile(6,7),'b');b.box(x-.6,-L/2+.2,z,x-.2,L/2-.2,z+.3,'cor',cs[i%3],skip='b')
        u=R.random();x2=x-.35;b.face([(x2,-L/2+.3,z+.02),(x2,L/2-.3,z+.02),(x2,L/2-.3,z+1.28),(x2,-L/2+.3,z+1.28)],[(u,0),(u+1,0),(u+1,1),(u,1)],'torcida',n=[(.6,0,.8)]*4)
    for y in (-L/2+.1,0,L/2-.1):b.tube([(-6,y,0),(-6,y,6.4)],.1,5,'metal',S);b.tube([(-6,y,6.2),(-.2,y,7)],.08,4,'metal',S);b.tube([(-6,y,4.6),(-3,y,6.6)],.05,4,'metal',S)
    U=tile(5,4);b.face([(-6.6,-L/2-.1,6.25),(.4,-L/2-.1,7.15),(.4,L/2+.1,7.15),(-6.6,L/2+.1,6.25)],U,'cidade',(.95,.95,1));b.face([(-6.6,L/2+.1,6.2),(.4,L/2+.1,7.1),(.4,-L/2-.1,7.1),(-6.6,-L/2-.1,6.2)],U,'cidade',(.5,.5,.55))
    uv=[(0,.25),(1,.25),(1,.375),(0,.375)];b.face([(-.98,-L/2,.05),(-.98,L/2,.05),(-.98,L/2,.88),(-.98,-L/2,.88)],uv,'letreiros');b.box(-.6,-L/2,0,-.55,L/2,1.1,'metal',S,skip='bt') if False else None
    for y in range(-5,6,1):b.box(-.55,y-.02,0,-.5,y+.02,1.15,'metal',S,skip='b')
    b.box(-.56,-L/2,1.12,-.49,L/2,1.18,'metal',S);return add('comum',b.build('arquibancada'))
arqui()
def telao(n,k):
    b=MB();h=4.2;bx={'nitro':(0,0,.5,.25),'rupias':(.5,0,1,.25),'charl':(.5,.375,1,.5),'grem':(0,.844,.5,1)}[k];w=7;hh=w*(bx[3]-bx[1])/(bx[2]-bx[0])
    for y in (-2.4,2.4):b.tube([(-.2,y,0),(-.2,y,h+hh*.6)],.16,7,'metal',(.3,.31,.34));b.tube([(-1.6,y,0),(-.25,y,h)],.07,5,'metal',(.3,.31,.34))
    b.box(-.15,-w/2-.15,h-.15,.15,w/2+.15,h+hh+.15,'metal',(.1,.1,.12));b.face([(.17,-w/2,h),(.17,w/2,h),(.17,w/2,h+hh),(.17,-w/2,h+hh)],[(bx[0],bx[1]),(bx[2],bx[1]),(bx[2],bx[3]),(bx[0],bx[3])],'letreiros');b.box(-.3,-w/2,h-.32,.7,w/2,h-.26,'metal',(.25,.25,.28))
    for y in (-2.4,0,2.4):b.tube([(.1,y,h-.2),(1.1,y,h-.25)],.03,4,'metal',(.2,.2,.2));b.box(1,y-.18,h-.32,1.25,y+.18,h-.2,'metal',(.12,.12,.12))
    return add('comum',b.build(n))
for n,k in (('telao1','grem'),('telao2','charl'),('telao3','rupias'),('telao4','nitro')):telao(n,k)
def seta(nome,lado):
    b=MB();b.tube([(0,-.45,0),(0,-.45,1.9)],.045,5,'metal',(.6,.6,.62));b.tube([(0,.45,0),(0,.45,1.9)],.045,5,'metal',(.6,.6,.62));b.box(.03,-.75,.85,.08,.75,1.85,'cor',(.95,.7,.02));K=(.02,.02,.02)
    for o in (-.35,.25):
        for s in (-1,1):q=[(.085,lado*(o-.12),1.35),(.085,lado*(o+.1),1.35),(.085,lado*(o+.35),1.35+s*.42),(.085,lado*(o+.13),1.35+s*.42)];b.face(q if s*lado>0 else q[::-1],None,'cor',K)
    return add('comum',b.build(nome))
seta('seta_a',1);seta('seta_b',-1)
# ───── montanhas do horizonte: anel de relevo com raio ~1, escala no site
def anel(g,n,seed,h0,isl,cf):
    NZ.seed_set(seed);NA=220;NR=9;vs=[];b=MB();o=V((seed*3.7,seed*1.3,0))
    def H(a,r):
        p=V((math.cos(a),math.sin(a),0))*(2.4 if not isl else 1.9)+o;v=0;am=1;q=p*(1+r*.6)
        for _ in range(6):v+=am*(1-abs(NZ.noise(q)));am*=.5;q=q*2.1
        v=max(0,v/1.97-.45)*2.2
        if isl:m=NZ.noise(V((math.cos(a)*1.4,math.sin(a)*1.4,seed)));v=v*max(0,min(1,(m-.02)*3.2))-.03*(m<.08)
        return v*h0*math.sin(math.pi*min(1,.04+r*.55))
    P=[[None]*(NA) for _ in range(NR+1)]
    for j in range(NR+1):
        r=j/NR
        for i in range(NA):a=i/NA*2*math.pi;R0=1+r*.42;P[j][i]=V((math.cos(a)*R0,math.sin(a)*R0,H(a,r)))
    def N(j,i):
        a=P[j][(i+1)%NA]-P[j][i-1];c=P[min(NR,j+1)][i]-P[max(0,j-1)][i];v=c.cross(a);return (v if v.z>0 else -v).normalized()
    for j in range(NR):
        for i in range(NA):
            k=(i+1)%NA;q=[(j,k),(j,i),(j+1,i),(j+1,k)];pts=[P[x][y] for x,y in q]
            if isl and max(p.z for p in pts)<=-.001:continue
            b.face(pts,[(y*.12,x*.35) for x,y in ((j,i+1),(j,i),(j+1,i),(j+1,i+1))],'monte',n=[N(*x) for x in q],cs=[cf(P[x][y].z/h0,N(x,y).z) for x,y in q])
    return add(g,b.build(n))
MATS['monte']=mat('monte',PH+'t/rocky_terrain_02_Diffuse.jpg',size=512,rough=1)
mix=lambda a,b,t:tuple(x+(y-x)*max(0,min(1,t)) for x,y in zip(a,b))
anel('serra','montanhas',3,.27,False,lambda h,s:mix(mix((.32,.42,.24),(.75,.7,.68),(h-.35)*3),(1.5,1.5,1.6),(h-.75)*5));anel('orla','ilhas',8,.17,True,lambda h,s:mix((.35,.45,.24),(.62,.55,.48),(.85-s)*3))
# ───── exporta
os.makedirs(D+'out',exist_ok=True)
for g,obs in G.items():
    bpy.ops.object.select_all(action='DESELECT');[o.select_set(True) for o in obs];bpy.context.view_layer.objects.active=obs[0]
    bpy.ops.export_scene.gltf(filepath=D+f'out/{g}.glb',use_selection=True,export_format='GLB',export_image_format='WEBP',export_image_quality=82,export_yup=True,export_apply=True,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_animations=False,export_extras=False)
    print('GLB',g,os.path.getsize(D+f'out/{g}.glb')//1024,'KB')
for i,(g,obs) in enumerate(G.items()):
    x=0
    for o in obs:o.location.y=x+o.dimensions.y/2;x+=o.dimensions.y+1.5;o.location.x=-i*60
bpy.ops.wm.save_as_mainfile(filepath=D+'kit.blend')
