import bpy, bmesh, math, os
from mathutils import Vector, Matrix
W=2.35; GAP=0.055; L=15.0; HEAD=5.05; T=2.1       # cm
BW=1.12; BL=9.4; BH=1.22
WH={0:0,2:1,4:2,5:3,7:4,9:5,11:6}
BO={1:-0.26,3:0.26,6:-0.36,8:0.0,10:0.36}
def isw(m): return m%12 in WH
def wx(m): return ((m//12)*7+WH[m%12])*W          # left edge of white
def bx(m): return wx(m+1)+BO[m%12]                 # centre of black
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'
    w=bpy.data.worlds.new('w'); s.world=w
    return s
def srgb(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple((x/12.92 if x<=0.04045 else ((x+0.055)/1.055)**2.4) for x in c)+(1,)
def mat(name,color,rough=.38,coat=0.0,coat_rough=.05,sss=0.0,spec=.5,metal=0.0,sheen=0.0):
    m=bpy.data.materials.new(name)
    try: m.use_nodes=True
    except Exception: pass
    p=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED'); i=p.inputs
    i['Base Color'].default_value=srgb(color); i['Roughness'].default_value=rough
    i['Coat Weight'].default_value=coat; i['Coat Roughness'].default_value=coat_rough
    i['Subsurface Weight'].default_value=sss; i['Subsurface Scale'].default_value=0.4
    i['Specular IOR Level'].default_value=spec; i['Metallic'].default_value=metal; i['Sheen Weight'].default_value=sheen
    return m
def finish(o,m,bevel,seg=5):
    o.data.materials.append(m)
    b=o.modifiers.new('b','BEVEL'); b.width=bevel; b.segments=seg; b.limit_method='ANGLE'; b.angle_limit=math.radians(30); b.harden_normals=True; b.miter_outer='MITER_ARC'
    for f in o.data.polygons: f.use_smooth=True
    w=o.modifiers.new('w','WEIGHTED_NORMAL'); w.keep_sharp=True
def prism(name,pts,z0,z1):
    bm=bmesh.new(); a=[bm.verts.new((x,y,z0)) for x,y in pts]; b=[bm.verts.new((x,y,z1)) for x,y in pts]
    n=len(pts); bm.faces.new(a[::-1]); bm.faces.new(b)
    for i in range(n): bm.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o=bpy.data.objects.new(name,me); bpy.context.collection.objects.link(o); return o
def press(o,dip=1.0,piv=22.0):
    ang=math.atan2(dip,piv)
    o.matrix_world=Matrix.Translation((0,piv,0))@Matrix.Rotation(ang,4,'X')@Matrix.Translation((0,-piv,0))
def keyboard(lo,hi,pressed,mw,mb,mwp=None,mbp=None,bev=.13):
    objs={}
    zone=BW/2+0.085
    for m in range(lo,hi+1):
        if isw(m):
            x0=wx(m)+GAP/2; x1=wx(m)+W-GAP/2; l=x0; r=x1
            if not isw(m-1): l=bx(m-1)+zone
            if not isw(m+1): r=bx(m+1)-zone
            pts=[(x0,0),(x1,0)]
            if r<x1: pts+=[(x1,HEAD),(r,HEAD)]
            pts+=[(r,L),(l,L)]
            if l>x0: pts+=[(l,HEAD),(x0,HEAD)]
            o=prism(f'w{m}',pts,-T,0); finish(o,(mwp if (m in pressed and mwp) else mw),bev)
        else:
            c=bx(m); h=BW/2; t=h-0.12; y0=HEAD+0.12; y1=L
            bm=bmesh.new()
            v=[bm.verts.new(p) for p in [(c-h,y0,-1.2),(c+h,y0,-1.2),(c+h,y1,-1.2),(c-h,y1,-1.2),(c-t,y0+0.62,BH),(c+t,y0+0.62,BH),(c+t,y1,BH),(c-t,y1,BH)]]
            for f in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]: bm.faces.new([v[i] for i in f])
            bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
            me=bpy.data.meshes.new(f'b{m}'); bm.to_mesh(me); bm.free()
            o=bpy.data.objects.new(f'b{m}',me); bpy.context.collection.objects.link(o); finish(o,(mbp if (m in pressed and mbp) else mb),.2,6)
        if m in pressed: press(o,1.0 if isw(m) else .85)
        objs[m]=o
    return objs
def area(loc,target,size,power,color='#ffffff',sy=None,spread=180):
    d=bpy.data.lights.new('a','AREA'); d.energy=power; d.size=size; d.color=srgb(color)[:3]
    if sy: d.shape='RECTANGLE'; d.size_y=sy
    d.spread=math.radians(spread)
    o=bpy.data.objects.new('a',d); bpy.context.collection.objects.link(o); o.location=loc
    o.rotation_euler=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y').to_euler(); return o
def world(color,strength):
    w=bpy.context.scene.world
    try: w.use_nodes=True
    except Exception: pass
    bg=next(n for n in w.node_tree.nodes if n.type=='BACKGROUND'); bg.inputs[0].default_value=srgb(color); bg.inputs[1].default_value=strength
def camera(loc,target,lens=70,fstop=None,focus=None,roll=0,ortho=None):
    c=bpy.data.cameras.new('c'); c.lens=lens; o=bpy.data.objects.new('c',c); bpy.context.collection.objects.link(o); o.location=loc
    q=(Vector(target)-Vector(loc)).to_track_quat('-Z','Y'); o.rotation_euler=(q.to_matrix().to_4x4()@Matrix.Rotation(math.radians(roll),4,'Z')).to_euler()
    if ortho: c.type='ORTHO'; c.ortho_scale=ortho
    if fstop: c.dof.use_dof=True; c.dof.aperture_fstop=fstop; c.dof.focus_distance=(Vector(focus or target)-Vector(loc)).length
    bpy.context.scene.camera=o; c.clip_end=2000; return o
def plane(z,m,size=400,y=0,x=0):
    bpy.ops.mesh.primitive_plane_add(size=size,location=(x,y,z)); o=bpy.context.object; o.data.materials.append(m); return o
def box(a,b,m,bev=.1,seg=4,name='box'):
    o=prism(name,[(a[0],a[1]),(b[0],a[1]),(b[0],b[1]),(a[0],b[1])],a[2],b[2]); finish(o,m,bev,seg); return o
def render(out,w,h,samples=64,look='AgX - Medium High Contrast',view='AgX',exposure=0,fmt='PNG'):
    s=bpy.context.scene; s.render.resolution_x=w; s.render.resolution_y=h; s.render.resolution_percentage=100
    s.cycles.samples=samples; s.cycles.use_denoising=True; s.cycles.use_adaptive_sampling=True; s.cycles.adaptive_threshold=.02
    s.cycles.max_bounces=8; s.view_settings.view_transform=view
    try: s.view_settings.look=look
    except Exception as e: print('look',e)
    s.view_settings.exposure=exposure; s.render.image_settings.file_format=fmt; s.render.filepath=out
    bpy.ops.render.render(write_still=True)
