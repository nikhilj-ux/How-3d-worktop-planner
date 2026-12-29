import sys,os
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'kitchen.py')).read()
exec(src[:src.index('HERO=')])
sc.render.resolution_x=W; sc.render.resolution_y=int(W*.75)
def base():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    m={'wall':mat('wall',lin('#EEEEEA'),.9,bevel=0),'floor':mat('floor',lin('#DCDCD6'),.8,bevel=0),'unit':mat('unit',lin('#E3E1DB'),.55),'top':mat('oak',(1,1,1),.42,img=oak()),'blk':mat('blk',lin('#1C1D1E'),.35,.6),'white':mat('white',lin('#F6F6F4'),.18),'green':mat('green',lin('#2F5D50'),.7),'sand':mat('sand',lin('#D8B48C'),.7),'gap':mat('gap',lin('#B9B6AE'),.8,bevel=0),'mir':mat('mir',lin('#C9D3D6'),.08,.9)}
    return m
def cyl(r,z0,z1,x,y,m,r2=None):
    bpy.ops.mesh.primitive_cone_add(vertices=96,radius1=r,radius2=r2 or r,depth=z1-z0,location=(x,y,(z0+z1)/2)); o=bpy.context.object; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=len(p.vertices)==4
    return o
def room(m,w,d,h): box('f',0,-d,-.05,w,.06,0,m['floor']); box('w',0,0,0,w,.06,h,m['wall'])
def slab(m,x0,y0,z,x1,y1,off=(.1,.6)): o=box('S',x0,y0,z,x1,y1,z+.04,m['top']); uv(o,'x',off,(4.0,1.0)); return o
def bathroom(m):
    room(m,2.1,1.25,1.75); box('c',.42,-.46,.42,1.68,0,.80,m['gap'])
    for i in range(2): box('d',.42+i*.63+.0015,-.48,.42,.42+(i+1)*.63-.0015,-.46,.785,m['unit'])
    box('e',.405,-.48,.42,.42,0,.80,m['unit']); box('e',1.68,-.48,.42,1.695,0,.80,m['unit'])
    slab(m,.39,-.50,.80,1.71,0)
    b=cyl(.15,.84,.965,1.05,-.25,m['white'],.20); c=cyl(.135,.855,1.0,1.05,-.25,m['white'],.195); cut(b,c)
    cyl(.018,.84,1.10,1.05,-.045,m['blk']); box('sp',1.036,-.20,1.075,1.064,-.045,1.10,m['blk'])
    bpy.ops.mesh.primitive_cylinder_add(vertices=128,radius=.32,depth=.02,location=(1.05,-.012,1.42),rotation=(math.pi/2,0,0)); bpy.context.object.data.materials.append(m['mir'])
    cyl(.045,.84,.96,.58,-.2,m['green']); return ((2.75,-3.2,1.95),(1.03,-.35,.80),52)
def desk(m):
    room(m,2.3,1.35,1.5); slab(m,.35,-.80,.71,1.95,-.10)
    for x in (.48,1.80):
        for y in (-.74,-.18): box('l',x-.02,y-.02,0,x+.02,y+.02,.71,m['blk'])
        box('l',x-.02,-.74,0,x+.02,-.18,.03,m['blk']); box('l',x-.02,-.74,.68,x+.02,-.18,.71,m['blk'])
    box('lb',.98,-.58,.75,1.32,-.34,.765,m['gap']); s=box('ls',.98,-.35,.76,1.32,-.34,.98,m['blk'])
    box('b1',.50,-.40,.75,.72,-.24,.78,m['green']); box('b2',.515,-.39,.78,.71,-.25,.805,m['sand']); cyl(.04,.75,.85,1.66,-.40,m['white'])
    return ((3.0,-3.5,2.05),(1.13,-.42,.58),52)
def other(m):
    room(m,2.0,.95,1.75)
    slab(m,.3,-.26,.62,1.7,0,(.1,.3)); slab(m,.3,-.26,1.12,1.7,0,(.4,.75))
    for i,(c,h) in enumerate((('green',.24),('sand',.21),('white',.25),('blk',.20),('green',.22))): box('bk',.42+i*.045,-.2,.66,.42+i*.045+.04,-.04,.66+h,m[c])
    cyl(.07,1.16,1.30,1.45,-.13,m['white'],.055); cyl(.05,1.16,1.22,.52,-.13,m['sand']); cyl(.06,.66,.80,1.35,-.13,m['sand'],.045); cyl(.045,1.16,1.38,1.27,-.13,m['green'],.03)
    return ((2.7,-3.1,1.95),(1.0,-.2,.83),52)
for n,f in (('bathroom',bathroom),('desk',desk),('other',other)):
    if n not in VIEWS: continue
    m=base(); loc,tgt,l=f(m); light(); 
    o=cam(loc,tgt,l); sc.render.filepath=f'{R}blend/out/x_{n}.png'; bpy.ops.render.render(write_still=True); print('DONE',n,flush=True)
