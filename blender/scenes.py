import bpy, bmesh, sys, json, math, time, os
import numpy as np
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'')
argv=sys.argv[sys.argv.index('--')+1:]
VIEWS=argv[0].split(','); W=int(argv[1]); SPP=int(argv[2]); H=int(W*952/1000)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; sc.render.engine='CYCLES'
try:
    p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
    for d in p.devices: d.use=(d.type=='METAL')
    sc.cycles.device='GPU'
except Exception as e: print('CPU',e)
sc.cycles.samples=SPP; sc.cycles.use_denoising=True; sc.render.film_transparent=True
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'
for vt in ('Khronos PBR Neutral','Standard'):
    try: sc.view_settings.view_transform=vt; break
    except Exception: pass

# ---------- oak slab built stave by stave from the real Prime Oak photo ----------
def oak():
    f=R+'blend/oak_slab.png'
    if not os.path.exists(f):
        src=bpy.data.images.load(R+'photos/0_0.jpg'); w,h=src.size
        a=np.empty(w*h*4,dtype=np.float32); src.pixels.foreach_get(a); a=a.reshape(h,w,4)[::-1,:,:3]
        boxes=[(0,316,930,446),(4,462,570,598),(584,455,998,598),(4,610,688,760),(706,606,998,758),(20,775,996,930),(4,190,290,304),(4,942,750,996)]
        PX=2; L=4000*PX; D=1000*PX; sh=40*PX; out=np.zeros((D,L,3),np.float32); rng=np.random.default_rng(11)
        for r in range(D//sh):
            x=-int(rng.integers(0,400))
            while x<L:
                n=int(rng.integers(300,680))*PX//1; b=boxes[rng.choice(len(boxes),p=[.2,.14,.12,.17,.1,.2,.04,.03])]
                sw=b[2]-b[0]; use=min(sw,int(n*1.7)); x0=b[0]+int(rng.integers(0,sw-use+1))
                xs=np.linspace(x0,x0+use-1,n).astype(int); ys=np.linspace(b[1],b[3]-1,sh*2).astype(int)
                if rng.random()<.5: xs=xs[::-1]
                if rng.random()<.5: ys=ys[::-1]
                pt=a[np.ix_(ys,xs)].reshape(sh,2,n,3).mean(1)*(1+rng.normal(0,.032))*(1+rng.normal(0,.012,3))
                pt=pt.astype(np.float32); pt[:1]*=.86; pt[:,:2]*=.8
                c0,c1=max(x,0),min(x+n,L)
                if c1>c0: out[r*sh:(r+1)*sh,c0:c1]=pt[:,c0-x:c1-x]
                x+=n
        im=bpy.data.images.new('oak',L,D); q=np.ones((D,L,4),np.float32); q[...,:3]=np.clip(out,0,1); im.pixels.foreach_set(q.ravel()); im.filepath_raw=f; im.file_format='PNG'; im.save()
    return bpy.data.images.load(f)

def mat(name,col,rough=.5,metal=0,img=None,bevel=.0015,bump=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; b=nt.nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal
    if img:
        t=nt.nodes.new('ShaderNodeTexImage'); t.image=img; t.extension='MIRROR'; nt.links.new(t.outputs['Color'],b.inputs['Base Color'])
    if bevel:
        bv=nt.nodes.new('ShaderNodeBevel'); bv.inputs['Radius'].default_value=bevel; nt.links.new(bv.outputs['Normal'],b.inputs['Normal'])
    return m
def lin(h): 
    c=[int(h[i:i+2],16)/255 for i in (1,3,5)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)

def box(name,x0,y0,z0,x1,y1,z1,m,parent=None):
    me=bpy.data.meshes.new(name); bm=bmesh.new(); bmesh.ops.create_cube(bm,size=1)
    for v in bm.verts: v.co=Vector((x0+(v.co.x+.5)*(x1-x0), y0+(v.co.y+.5)*(y1-y0), z0+(v.co.z+.5)*(z1-z0)))
    bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o); me.materials.append(m); return o
def rbox(name,cx,cy,w,d,z0,z1,r,m,seg=8):
    pts=[]
    for (sx,sy,a0) in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        for i in range(seg+1):
            a=math.radians(a0+90*i/seg); pts.append((cx+sx*(w/2-r)+r*math.cos(a), cy+sy*(d/2-r)+r*math.sin(a)))
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((x,y,z0)) for x,y in pts]); e=bmesh.ops.extrude_face_region(bm,geom=[f])
    for v in e['geom']:
        if isinstance(v,bmesh.types.BMVert): v.co.z=z1
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    if m: me.materials.append(m)
    return o
def cut(o,c):
    md=o.modifiers.new('b','BOOLEAN'); md.object=c; md.operation='DIFFERENCE'; md.solver='EXACT'
    dg=bpy.context.evaluated_depsgraph_get(); me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me; bpy.data.objects.remove(c)
ZT=.91
def uv(o,axis,off,scale,ox=0,oy=0):
    me=o.data; bm=bmesh.new(); bm.from_mesh(me); l=bm.loops.layers.uv.verify(); lx,ly=scale
    for f in bm.faces:
        n=f.normal
        for lp in f.loops:
            c=lp.vert.co; a,b=(c.x,c.y) if axis=='x' else (c.y,-c.x)
            na=abs(n.x) if axis=='x' else abs(n.y)
            if abs(n.z)>.5: u,v=a,b
            elif na>.5: u,v=a+(ZT-c.z),b
            else: u,v=a,b-(ZT-c.z)
            lp[l].uv=((u-ox)/lx+off[0],(v-oy)/ly+off[1])
    bm.to_mesh(me); bm.free()

T=.87  # top of the base units
def build(style,feat,upst,walls=True,D=.62,ID=.93,AL=3.005,isl=True,SW=.50,SD=.40,front=.085,over=False,sxc=1.90,RX=6.5):
    U=D-.02
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    wall=mat('wall',lin('#EEEEEA'),.9,bevel=0); floor=mat('floor',lin('#DCDCD6'),.8,bevel=0); unit=mat('unit',lin('#E3E1DB'),.55); gap=mat('gap',lin('#B9B6AE'),.8,bevel=0); pl=mat('plinth',lin('#C9C6BE'),.8,bevel=0)
    th=.04
    if style=='oak': top=mat('oak',(1,1,1),.42,img=oak()); sc_=(4.0,1.0)
    elif style=='marble':
        im=bpy.data.images.load(R+'photos/2_5.jpg'); top=mat('marble',(1,1,1),.38,img=im); sc_=(1.0,1.0); th=.012
    elif style=='lam':
        im=bpy.data.images.load(R+'photos/4_1.jpg'); top=mat('lam',(1,1,1),.40,img=im); sc_=(1.0,1.0); th=.038
    else: top=mat('clay',lin('#A9D3C5'),.6); sc_=(1,1)
    Z0,Z1=T,T+th
    box('floor',-.1,-3.0,-.06,RX,.1,0,floor)
    if walls:
        box('wb',-.1,0,0,RX,.1,1.5,wall); box('wl',-.1,-3.0,0,0,0,1.5,wall)
    def units(x0,y0,x1,y1,face,n,plinth=.12):
        # carcass, recessed plinth and door fronts on the given face
        fx={'-y':(0,1),'+x':(1,0)}[face]
        if face=='-y':
            box('p',x0,y0+.05,0,x1,y1,plinth,pl); box('c',x0,y0+.02,plinth,x1,y1,T,gap); w=(x1-x0)/n
            for i in range(n): box('d',x0+i*w+.0015,y0,plinth+.002,x0+(i+1)*w-.0015,y0+.02,T-.022,unit)
        else:
            box('p',x0,y0,0,x1-.05,y1,plinth,pl); box('c',x0,y0,plinth,x1-.02,y1,T,gap); w=(y1-y0)/n
            for i in range(n): box('d',x1-.02,y0+i*w+.0015,plinth+.002,x1,y0+(i+1)*w-.0015,T-.022,unit)
    units(U,-U,AL-.02,0,'-y',4 if AL<4 else 7); box('endA',AL-.02,-U,0,AL-.005,0,T,unit)
    units(0,-2.385,U,-U,'+x',3); box('endB',0,-2.4,0,U,-2.385,T,unit)
    A=box('A',.005,-D,Z0,AL,-.0,Z1,top); B=box('B',.0,-2.405,Z0,D,-D-.0012,Z1,top)
    # island: 1500 x 930
    ix,iy=1.62,-2.63
    I=None
    if isl:
        units(ix+.03,iy+.03,ix+1.47,iy+ID-.03,'-y',3); box('ie',ix+1.47,iy+.03,0,ix+1.485,iy+ID-.03,T,unit); box('ie2',ix+.015,iy+.03,0,ix+.03,iy+ID-.03,T,unit); box('ib',ix+.015,iy+ID-.03,0,ix+1.485,iy+ID-.015,T,unit)
        I=box('I',ix,iy,Z0,ix+1.5,iy+ID,Z1,top)
    if feat:
        steel=mat('steel',lin('#A9ACAE'),.38,.75); blk=mat('tap',lin('#1C1D1E'),.35,.6); glass=mat('glass',lin('#0E0F10'),.06); ring=mat('ring',lin('#55585A'),.3,bevel=0)
        if feat==1:
            sx,sy=sxc,-D+front+SD/2   # undermount: 85mm from the front edge, cut-out 500 x 400
            cut(A,rbox('c',sx,sy,SW,SD,Z0-.05,Z1+.05,.02,None))
            for o in [x for x in bpy.data.objects if x.name.startswith('c') and x.dimensions.x>2]: cut(o,rbox('k',sx,sy,SW+.03,SD+.03,T-.24,T+.05,.02,None))
            s=rbox('sink',sx,sy,SW+.02,SD+.02,T-.20,T-.001,.028,steel); cut(s,rbox('k',sx,sy,SW+.004,SD+.004,T-.197,T+.05,.022,None)); s.data.materials.clear(); s.data.materials.append(steel)
            if over:
                q=rbox('rim',sx,sy,SW+.04,SD+.04,Z1,Z1+.005,.03,steel); cut(q,rbox('k',sx,sy,SW-.012,SD-.012,Z1-.05,Z1+.05,.02,None)); q.data.materials.clear(); q.data.materials.append(steel)
            bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.045,depth=.006,location=(sx,sy,T-.194)); w=bpy.context.object; w.data.materials.append(blk)
            cu=bpy.data.curves.new('tap','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.0115; cu.bevel_resolution=8; cu.use_fill_caps=True
            sp=cu.splines.new('POLY'); tx,ty=sx,-.068; P=[(tx,ty,Z1),(tx,ty,Z1+.27)]
            for i in range(1,17): a=math.pi*i/16; P.append((tx,ty-.09+.09*math.cos(a),Z1+.27+.09*math.sin(a)))
            P.append((tx,ty-.18,Z1+.20)); sp.points.add(len(P)-1)
            for i,q in enumerate(P): sp.points[i].co=(*q,1)
            o=bpy.data.objects.new('tap',cu); sc.collection.objects.link(o); cu.materials.append(blk)
            bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.024,depth=.05,location=(tx,ty,Z1+.025)); bpy.context.object.data.materials.append(blk)
            bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.006,depth=.075,location=(tx+.045,ty,Z1+.045),rotation=(0,math.radians(78),0)); bpy.context.object.data.materials.append(blk)
        pass
    if feat:
        hx,hy=D-.06-.245,-1.50
        rbox('hob',hx,hy,.51,.58,Z1,Z1+.005,.008,glass)
        for (dx,dy,r) in ((-.11,.14,.09),(-.11,-.15,.075),(.10,.14,.075),(.10,-.15,.09)):
            bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=.0011,major_segments=72,minor_segments=6,location=(hx+dx,hy+dy,Z1+.0052)); bpy.context.object.data.materials.append(ring)
    uv(A,'x',(.0,.99),sc_); uv(B,'y',(.99,.70),sc_); (uv(I,'x',(-.38,2.67),sc_) if I else None)
    if upst:
        a=box('ua',.022,-.02,Z1,AL,0,Z1+.08,top); b=box('ub',0,-2.405,Z1,.02,0,Z1+.08,top); uv(a,'x',(.2,.2),sc_); uv(b,'y',(.7,.1),sc_)
    return Z1
def light(e=1.0):
    wd=bpy.data.worlds.new('w'); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); wd.node_tree.nodes['Background'].inputs[1].default_value=.55*e
    def area(n,loc,tgt,size,pw,c=(1,1,1)):
        l=bpy.data.lights.new(n,'AREA'); l.energy=pw*e; l.size=size; l.color=c; o=bpy.data.objects.new(n,l); o.location=loc; o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
    area('key',(4.6,-2.2,4.2),(1.3,-1.0,.8),1.6,150,(1,.985,.965)); area('fill',(1.5,-6,3),(1.5,-1,.8),3.5,60)
def cam(loc,tgt,lens=None,ortho=None,shift=(0,0)):
    c=bpy.data.cameras.new('cam'); o=bpy.data.objects.new('cam',c); sc.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(tgt)-Vector(loc)).to_track_quat('-Z','Y').to_euler() if not ortho else (0,0,0)
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    else: c.lens=lens
    c.shift_x,c.shift_y=shift; sc.camera=o; return o
def deskslab(m,feat):
    if not feat: return slab(m,.35,-.80,.71,1.95,-.10)
    r=.08; pts=[(.35,-.10),(1.95,-.10)][::-1]; pts=[(1.95,-.10),(.35,-.10)]
    pts+=[(.35+r-r*math.cos(math.radians(a)),-.80+r-r*math.sin(math.radians(a))) for a in range(0,91,6)]+[(1.95-r+r*math.sin(math.radians(a)),-.80+r-r*math.cos(math.radians(a))) for a in range(0,91,6)]
    bm=bmesh.new(); f=bm.faces.new([bm.verts.new((px,py,.71)) for px,py in pts]); e=bmesh.ops.extrude_face_region(bm,geom=[f])
    for v in e['geom']:
        if isinstance(v,bmesh.types.BMVert): v.co.z=.75
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('S'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('S',me); sc.collection.objects.link(o); me.materials.append(m['top']); uv(o,'x',(.1,.6),(4.0,1.0))
    cyl(.034,.7495,.7525,1.65,-.20,m['blk']); cyl(.026,.7527,.753,1.65,-.20,m['gap']); return o
def base():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    m={'wall':mat('wall',lin('#EEEEEA'),.9,bevel=0),'floor':mat('floor',lin('#DCDCD6'),.8,bevel=0),'unit':mat('unit',lin('#E3E1DB'),.55),'top':mat('oak',(1,1,1),.42,img=oak()),'blk':mat('blk',lin('#1C1D1E'),.35,.6),'white':mat('white',lin('#F6F6F4'),.18),'green':mat('green',lin('#2F5D50'),.7),'sand':mat('sand',lin('#D8B48C'),.7),'gap':mat('gap',lin('#B9B6AE'),.8,bevel=0),'mir':mat('mir',lin('#C9D3D6'),.08,.9)}
    return m
def cyl(r,z0,z1,x,y,m,r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=96,radius1=r,radius2=r2 or r,depth=z1-z0,location=(x,y,(z0+z1)/2)); o=bpy.context.object; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    return o
def room(m,w,d,h): box('f',-3,-3.3,-.05,w+3,.06,0,m['floor']); box('w',-3,0,0,w+3,.06,3.4,m['wall'])
def slab(m,x0,y0,z,x1,y1,off=(.1,.6)): o=box('S',x0,y0,z,x1,y1,z+.04,m['top']); uv(o,'x',off,(4.0,1.0)); return o
def bathroom(m,basin=True):
    room(m,2.1,1.25,1.75); box('c',.42,-.46,.42,1.68,0,.80,m['gap'])
    for i in range(2): box('d',.42+i*.63+.0015,-.48,.42,.42+(i+1)*.63-.0015,-.46,.785,m['unit'])
    box('e',.405,-.48,.42,.42,0,.80,m['unit']); box('e',1.68,-.48,.42,1.695,0,.80,m['unit'])
    slab(m,.39,-.50,.80,1.71,0)
    if basin:
     b=cyl(.15,.84,.965,1.05,-.25,m['white'],.20); c=cyl(.135,.855,1.0,1.05,-.25,m['white'],.195); cut(b,c)
    if basin: cyl(.018,.84,1.10,1.05,-.045,m['blk']); box('sp',1.036,-.20,1.075,1.064,-.045,1.10,m['blk'])
    bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=.32,depth=.02,location=(1.05,-.012,1.42),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(m['mir'])
    cyl(.045,.84,.96,.58,-.2,m['green']); return ((2.75,-3.2,1.95),(1.03,-.35,.80),52)
def desk(m,feat=False):
    room(m,2.3,1.35,1.5); deskslab(m,feat)
    for x in (.48,1.80):
        for y in (-.74,-.18): box('l',x-.02,y-.02,0,x+.02,y+.02,.71,m['blk'])
        box('l',x-.02,-.74,0,x+.02,-.18,.03,m['blk']); box('l',x-.02,-.74,.68,x+.02,-.18,.71,m['blk'])
    box('lb',.98,-.58,.75,1.32,-.34,.765,m['gap']); s=box('ls',.98,-.35,.76,1.32,-.34,.98,m['blk'])
    box('b1',.50,-.40,.75,.72,-.24,.78,m['green']); box('b2',.515,-.39,.78,.71,-.25,.805,m['sand']); cyl(.04,.75,.85,1.52,-.52,m['white'])
    return ((3.0,-3.5,2.05),(1.13,-.42,.58),52)
def other(m):
    room(m,2.0,.95,1.75)
    slab(m,.3,-.26,.62,1.7,0,(.1,.3)); slab(m,.3,-.26,1.12,1.7,0,(.4,.75))
    for i,(c,h) in enumerate((('green',.24),('sand',.21),('white',.25),('blk',.20),('green',.22))): box('bk',.42+i*.045,-.2,.66,.42+i*.045+.04,-.04,.66+h,m[c])
    cyl(.07,1.16,1.30,1.45,-.13,m['white'],.055); cyl(.05,1.16,1.22,.52,-.13,m['sand']); cyl(.06,.66,.80,1.35,-.13,m['sand'],.045); cyl(.045,1.16,1.38,1.27,-.13,m['green'],.03)
    return ((2.7,-3.1,1.95),(1.0,-.2,.83),52)

HERO=((6.3,-6.6,4.3),(1.72,-1.28,.40),50); TOP=((1.5,-1.95,3.0),(1.5,-.52,.80),27.5); LAM=dict(D=.60,ID=.90,RX=3.75)
K_={'lamhero':('lam',0,0,LAM,HERO,None),'lamplan':('lam',0,0,LAM,((1.78,-1.40,8),None,None),4.55),'lamsink':('lam',1,0,dict(front=.06,over=True,isl=False,D=.60,ID=.90),TOP,None),'lamfinal':('lam',1,0,dict(front=.06,over=True,**LAM),HERO,None),
 'own':('oak',1,0,dict(SW=.76,SD=.42,front=.06,over=True,isl=False),TOP,None),'errfront':('oak',1,0,dict(front=.035,isl=False),TOP,None),'errlong':('oak',0,0,dict(AL=4.605,isl=False,RX=5.1),((2.45,-1.40,8),None,None),5.9)}
S_={'bathsize':(lambda m:bathroom(m,False),None,(.39,1.71,-.50,0,.84)),'bathbasin':(bathroom,((1.05,-1.75,2.30),(1.05,-.27,.86),40),(.39,1.71,-.50,0,.84)),'desksize':(desk,None,(.35,1.95,-.80,-.10,.75)),'deskfeat':(lambda m:desk(m,True),((2.55,-2.75,2.75),(1.13,-.45,.66),52),(.35,1.95,-.80,-.10,.75)),'shelves':(other,None,(.3,1.7,-.26,0,.66))}
out={}
for v in VIEWS:
    t=time.time()
    if v in K_:
        st,ft,up,kw,c,orth=K_[v]; z=build(st,ft,up,**kw); D=kw.get('D',.62); AL=kw.get('AL',3.005); SW=kw.get('SW',.5); SD=kw.get('SD',.4); fr=kw.get('front',.085); sy=-D+fr
        P={'A0':(.005,0,z),'A1':(AL,0,z),'A2':(AL,-D,z),'A3':(.005,-D,z),'B0':(0,-2.405,z),'B1':(D,-2.405,z),'I0':(1.62,-2.63+kw.get('ID',.93),z),'I2':(3.12,-2.63,z),'I3':(1.62,-2.63,z),'I1':(3.12,-2.63+kw.get('ID',.93),z),'s0':(1.9-SW/2,sy+SD,z),'s1':(1.9+SW/2,sy+SD,z),'s2':(1.9+SW/2,sy,z),'s3':(1.9-SW/2,sy,z),'m0':(.005,sy+SD/2,z),'m1':(1.9-SW/2,sy+SD/2,z),'m2':(1.9+SW/2,sy+SD/2,z),'m3':(AL,sy+SD/2,z),'f0':(1.9,sy,z),'f1':(1.9,-D,z),'J':(3.005,0,z),'J1':(3.005,-D,z),'L':(4.005,0,z),'L1':(4.005,-D,z),'hob':(.315,-1.5,z)}
    else:
        f,c,(x0,x1,y0,y1,z)=S_[v]; m=base(); cc=f(m); c=c or (cc[0],cc[1],cc[2]*.98); orth=None
        P={'bl':(x0,y1,z),'br':(x1,y1,z),'fr':(x1,y0,z),'fl':(x0,y0,z),'c':((x0+x1)/2,(y0+y1)/2,z),'cf':((x0+x1)/2,y0,z),'cb':((x0+x1)/2,y1,z),'ml':(x0,(y0+y1)/2,z),'mr':(x1,(y0+y1)/2,z),'hole':(1.65,-.20,z),'hb':(1.65,-.10,z),'hl':(.35,-.20,z),'tap':(1.05,-.045,z),'u_fl':(x0,y0,1.16),'u_fr':(x1,y0,1.16),'lo_fr':(x1,y0,z-.04),'flo':(x0,y0,z-.04)}
    light(); o=cam(c[0],c[1] or (0,0,0),None if orth else c[2],orth); bpy.context.view_layer.update()
    out[v]={k:[round(q.x,4),round(1-q.y,4)] for k,q in ((k,world_to_camera_view(sc,o,Vector(p))) for k,p in P.items())}
    sc.render.filepath=f'{R}blend/out/n_{v}_{W}.png'; bpy.ops.render.render(write_still=True); print('DONE',v,round(time.time()-t,1),flush=True)
    json.dump(out,open(R+f'blend/out/npts_{VIEWS[0]}.json','w'))
