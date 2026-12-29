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
def build(style,feat,upst,walls=True):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    wall=mat('wall',lin('#EEEEEA'),.9,bevel=0); floor=mat('floor',lin('#DCDCD6'),.8,bevel=0); unit=mat('unit',lin('#E3E1DB'),.55); gap=mat('gap',lin('#B9B6AE'),.8,bevel=0); pl=mat('plinth',lin('#C9C6BE'),.8,bevel=0)
    th=.04
    if style=='oak': top=mat('oak',(1,1,1),.42,img=oak()); sc_=(4.0,1.0)
    elif style=='marble':
        im=bpy.data.images.load(R+'photos/2_5.jpg'); top=mat('marble',(1,1,1),.38,img=im); sc_=(1.0,1.0); th=.012
    else: top=mat('clay',lin('#A9D3C5'),.6); sc_=(1,1)
    Z0,Z1=T,T+th
    box('floor',-.1,-3.0,-.06,6.5,.1,0,floor)
    if walls:
        box('wb',-.1,0,0,6.5,.1,1.5,wall); box('wl',-.1,-3.0,0,0,0,1.5,wall)
    def units(x0,y0,x1,y1,face,n,plinth=.12):
        # carcass, recessed plinth and door fronts on the given face
        fx={'-y':(0,1),'+x':(1,0)}[face]
        if face=='-y':
            box('p',x0,y0+.05,0,x1,y1,plinth,pl); box('c',x0,y0+.02,plinth,x1,y1,T,gap); w=(x1-x0)/n
            for i in range(n): box('d',x0+i*w+.0015,y0,plinth+.002,x0+(i+1)*w-.0015,y0+.02,T-.022,unit)
        else:
            box('p',x0,y0,0,x1-.05,y1,plinth,pl); box('c',x0,y0,plinth,x1-.02,y1,T,gap); w=(y1-y0)/n
            for i in range(n): box('d',x1-.02,y0+i*w+.0015,plinth+.002,x1,y0+(i+1)*w-.0015,T-.022,unit)
    units(.6,-.6,2.985,0,'-y',4); box('endA',2.985,-.6,0,3.0,0,T,unit)
    units(0,-2.385,.6,-.6,'+x',3); box('endB',0,-2.4,0,.6,-2.385,T,unit)
    A=box('A',.005,-.62,Z0,3.005,-.0,Z1,top); B=box('B',.0,-2.405,Z0,.62,-.6212,Z1,top)
    # island: 1500 x 930
    ix,iy=1.62,-2.63
    units(ix+.03,iy+.03,ix+1.47,iy+.9,'-y',3); box('ie',ix+1.47,iy+.03,0,ix+1.485,iy+.9,T,unit); box('ie2',ix+.015,iy+.03,0,ix+.03,iy+.9,T,unit); box('ib',ix+.015,iy+.9,0,ix+1.485,iy+.915,T,unit)
    I=box('I',ix,iy,Z0,ix+1.5,iy+.93,Z1,top)
    if feat:
        steel=mat('steel',lin('#A9ACAE'),.38,.75); blk=mat('tap',lin('#1C1D1E'),.35,.6); glass=mat('glass',lin('#0E0F10'),.06); ring=mat('ring',lin('#55585A'),.3,bevel=0)
        if feat==1:
            sx,sy=1.90,-.62+.085+.20   # undermount: 85mm from the front edge, cut-out 500 x 400
            cut(A,rbox('c',sx,sy,.50,.40,Z0-.05,Z1+.05,.02,None))
            for o in [x for x in bpy.data.objects if x.name.startswith('c') and x.dimensions.x>2]: cut(o,rbox('k',sx,sy,.53,.43,T-.24,T+.05,.02,None))
            s=rbox('sink',sx,sy,.52,.42,T-.20,T-.001,.028,steel); cut(s,rbox('k',sx,sy,.504,.404,T-.197,T+.05,.022,None)); s.data.materials.clear(); s.data.materials.append(steel)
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
        hx,hy=.62-.06-.245,-1.50
        rbox('hob',hx,hy,.51,.58,Z1,Z1+.005,.008,glass)
        for (dx,dy,r) in ((-.11,.14,.09),(-.11,-.15,.075),(.10,.14,.075),(.10,-.15,.09)):
            bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=.0011,major_segments=72,minor_segments=6,location=(hx+dx,hy+dy,Z1+.0052)); bpy.context.object.data.materials.append(ring)
    uv(A,'x',(.0,.99),sc_); uv(B,'y',(.99,.70),sc_); uv(I,'x',(-.38,2.67),sc_)
    if upst:
        a=box('ua',.022,-.02,Z1,3.005,0,Z1+.08,top); b=box('ub',0,-2.405,Z1,.02,0,Z1+.08,top); uv(a,'x',(.2,.2),sc_); uv(b,'y',(.7,.1),sc_)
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
HERO=((6.3,-6.6,4.3),(1.72,-1.28,.40),50)
V={ 'hob':('oak',2,0,HERO,None),'layout':('clay',0,0,HERO,None),'oak':('oak',0,0,HERO,None),'marble':('marble',0,0,HERO,None),'final':('oak',1,1,HERO,None),
    'planclay':('clay',0,0,((1.78,-1.40,8),None),4.55),'plan':('oak',0,0,((1.78,-1.40,8),None),4.55),'sink':('oak',1,0,((1.5,-1.95,3.0),(1.5,-.52,.80),27.5),None),'close':('oak',1,1,((2.75,-1.42,1.62),(1.98,-.36,.89),42),None),'planfeat':('oak',1,0,((1.78,-1.40,8),None),4.55)}
pts={}
for v in VIEWS:
    t=time.time(); st,ft,up,c,orth=V[v]; Z1=build(st,ft,up); light()
    if v in('sink','close'):
        for q in [q for q in bpy.data.objects if q.location.length==0 and q.type=='MESH' and len(q.data.vertices) and min(w.co.x for w in q.data.vertices)>1.6 and max(w.co.y for w in q.data.vertices)<-1.68]: bpy.data.objects.remove(q)
    o=cam(c[0],c[1] or (0,0,0),None if orth else c[2],orth); bpy.context.view_layer.update()
    K={'A_l0':(0.005,-.62,Z1),'A_bl':(.005,0,Z1),'A_br':(3.005,0,Z1),'A_fl':(.62,-.62,Z1),'A_fr':(3.005,-.62,Z1),'A0':(0,-.62,Z1),'B_fl':(0,-2.405,Z1),'B_fr':(.62,-2.405,Z1),'I0':(1.62,-1.70,Z1),'I1':(3.12,-1.70,Z1),'I2':(3.12,-2.63,Z1),'I3':(1.62,-2.63,Z1),
       's_fl':(1.65,-.535,Z1),'s_fr':(2.15,-.535,Z1),'s_bl':(1.65,-.135,Z1),'s_br':(2.15,-.135,Z1),'s_lm':(1.65,-.335,Z1),'s_rm':(2.15,-.335,Z1),'s_fm':(1.9,-.535,Z1),'s_ff':(1.9,-.62,Z1),'jl':(0,-.6206,Z1),'jr':(.62,-.6206,Z1),'A_ml':(.005,-.335,Z1),'A_mr':(3.005,-.335,Z1),'hob':(.315,-1.5,Z1),'tap':(1.9,-.068,Z1),'edge':(2.6,-.62,Z1),'s_tl':(1.65,-.62,Z1),'s_tr':(2.15,-.62,Z1)}
    pts[v]={k:[round(q.x,4),round(1-q.y,4)] for k,q in ((k,world_to_camera_view(sc,o,Vector(p))) for k,p in K.items())}
    sc.render.filepath=f'{R}blend/out/{v}_{W}.png'; bpy.ops.render.render(write_still=True); print('DONE',v,round(time.time()-t,1),flush=True)
f=R+'blend/out/pts.json'; old=json.load(open(f)) if os.path.exists(f) else {}; old.update(pts); json.dump(old,open(f,'w'))
