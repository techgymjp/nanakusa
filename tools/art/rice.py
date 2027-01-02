# 粥の表面を、粒ととろみの立体から描く。出力：色、向き(RG)+高さ(B)
import sys, math, random
import bpy, numpy as np
from mathutils import noise, Vector, Euler, Matrix
OPEN=int(sys.argv[1]); RES=int(sys.argv[2]); SPP=int(sys.argv[3]); OUT=sys.argv[4]
random.seed(7+OPEN); rng=np.random.default_rng(3+OPEN); SZ=22.0
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene
def nodes(name):
    m=bpy.data.materials.new(name); m.use_nodes=True; return m,m.node_tree.nodes,m.node_tree.links
# 粒の形を18種
def grain(i):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5,radius=1); o=bpy.context.object; me=o.data; s=Vector((i*7.3,1.7,OPEN*9)); split=OPEN and random.random()<.6; burst=random.choice([-1,1]); cl=random.uniform(.12,.3); w=random.uniform(.25,.31) if OPEN else random.uniform(.17,.2); h=w*random.uniform(.72,.85); bend=random.uniform(-.16,.16)
    for v in me.vertices:
        p=v.co.copy(); x=p.x; r=math.sqrt(max(0,1-abs(x)**2.6)); rr=max(1e-4,math.hypot(p.y,p.z)); y=p.y/rr*r*w; z=p.z/rr*r*h
        n=noise.noise(p*1.7+s)*.16+noise.noise(p*4+s)*(.07 if OPEN else .025); y*=1+n; z*=1+n
        if split: # 端が割れて、花のように開く
            e=max(0,x*burst-.1)/.9; z-=cl*math.exp(-(y/.07)**2)*min(1,e*2.2)*(1 if p.z>0 else .2); y+=math.copysign(1,y)*e*e*.1*min(1,abs(y)/.05); z+=noise.noise(p*6+s)*.05*e
        else: z-=(.05 if OPEN else .025)*math.exp(-(y/.05)**2)*(1 if p.z>0 else 0)
        L=random.L=.5; v.co=Vector((x*L*(.98 if OPEN else .92),y+bend*(x*x-.3),z))
    me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); bpy.data.objects.remove(o); return me
meshes=[grain(i) for i in range(18)]
mg,N,Lk=nodes('grain'); b=N['Principled BSDF']; b.inputs['Base Color'].default_value=(.90,.885,.835,1) if OPEN else (.86,.835,.76,1); b.inputs['Roughness'].default_value=.6; b.inputs['Specular IOR Level'].default_value=0; b.inputs['Subsurface Weight'].default_value=.75; b.inputs['Subsurface Radius'].default_value=(.35,.3,.22); b.inputs['Subsurface Scale'].default_value=.5
# 粒の芯は白く濁る
tc=N.new('ShaderNodeTexCoord'); nt=N.new('ShaderNodeTexNoise'); nt.inputs['Scale'].default_value=3; oi=N.new('ShaderNodeObjectInfo'); mx=N.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.inputs[6].default_value=(.80,.77,.69,1) if OPEN else (.74,.70,.59,1); mx.inputs[7].default_value=(.965,.96,.935,1); ad=N.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; Lk.new(oi.outputs['Random'],ad.inputs[0]); ad.inputs[1].default_value=.5; Lk.new(tc.outputs['Object'],nt.inputs['Vector']); Lk.new(nt.outputs['Fac'],ad.inputs[2]); rmp=N.new('ShaderNodeMapRange'); rmp.inputs[1].default_value=.35; rmp.inputs[2].default_value=1.0; Lk.new(ad.outputs[0],rmp.inputs[0]); Lk.new(rmp.outputs[0],mx.inputs[0]); Lk.new(mx.outputs[2],b.inputs['Base Color'])
# 置く：まん中ほど浮き、群れを作る
G=512; H=np.full((G,G),-9.,np.float32); gx=(np.arange(G)+.5)/G*SZ-SZ/2; col=bpy.data.collections.new('g'); sc.collection.children.link(col); n=2850 if OPEN else 3150
for i in range(n):
    x,y=rng.uniform(-SZ/2-.5,SZ/2+.5,2); c=noise.noise(Vector((x*.28,y*.28,4+OPEN)))+.5*noise.noise(Vector((x*.8,y*.8,1)))
    z=rng.uniform(-.75,-.02)+c*.32*(1 if OPEN else .7)-(.0 if OPEN else .1); z=min(z,.02); o=bpy.data.objects.new('r',meshes[i%18]); o.location=(x,y,z); yaw=rng.uniform(0,6.283); o.rotation_euler=Euler((rng.uniform(-.6,.6),rng.normal(0,.16),yaw)); s=rng.uniform(.86,1.16); o.scale=(s,s,s); col.objects.link(o)
    if z>-.45:
        ca,sa=math.cos(yaw),math.sin(yaw); w=.27 if OPEN else .19; i0=max(0,int((x+SZ/2-.7)/SZ*G)); i1=min(G,int((x+SZ/2+.7)/SZ*G)+1); j0=max(0,int((y+SZ/2-.7)/SZ*G)); j1=min(G,int((y+SZ/2+.7)/SZ*G)+1)
        if i1>i0 and j1>j0:
            X,Y=np.meshgrid(gx[i0:i1]-x,gx[j0:j1]-y); u=(X*ca+Y*sa)/(.52*s); v=(-X*sa+Y*ca)/(w*s); d=1-u*u-v*v; h=np.where(d>0,z+np.sqrt(np.maximum(d,0))*w*.75*s,-9); H[j0:j1,i0:i1]=np.maximum(H[j0:j1,i0:i1],h)
for me in meshes: me.materials.append(mg)
# とろみの面：粒の近くでは、ぬれて盛り上がる
def blur(a,r):
    k=np.exp(-.5*(np.arange(-3*r,3*r+1)/r)**2); k/=k.sum()
    a=np.apply_along_axis(lambda q:np.convolve(np.pad(q,3*r,'edge'),k,'valid'),0,a); return np.apply_along_axis(lambda q:np.convolve(np.pad(q,3*r,'edge'),k,'valid'),1,a)
A=np.clip(H,-.25,.3); und=np.array([[noise.noise(Vector((x*.35,y*.35,9)))*.05 for x in gx[::8]] for y in gx[::8]]); und=blur(np.kron(und,np.ones((8,8))),6)
F=und+np.maximum(blur(A,5)*.75,blur(A,2)*.86)+(.055 if OPEN else .075)
bpy.ops.mesh.primitive_grid_add(x_subdivisions=G-1,y_subdivisions=G-1,size=SZ); liq=bpy.context.object; me=liq.data; co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); ii=np.clip(((co[:,0]+SZ/2)/SZ*G).astype(int),0,G-1); jj=np.clip(((co[:,1]+SZ/2)/SZ*G).astype(int),0,G-1); co[:,2]=F[jj,ii]; me.vertices.foreach_set('co',co.ravel()); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); me.update()
ml,N,Lk=nodes('liq'); b=N['Principled BSDF']; b.inputs['Base Color'].default_value=(.885,.865,.79,1) if OPEN else (.80,.77,.655,1); b.inputs['Roughness'].default_value=.6; b.inputs['Specular IOR Level'].default_value=0; b.inputs['Subsurface Weight'].default_value=.8; b.inputs['Subsurface Radius'].default_value=(.6,.5,.35); b.inputs['Subsurface Scale'].default_value=.5; b.inputs['Alpha'].default_value=.42 if OPEN else .34; me.materials.append(ml)
bpy.ops.mesh.primitive_plane_add(size=SZ*1.3,location=(0,0,-.95)); pl=bpy.context.object; mp,N,_=nodes('bot'); N['Principled BSDF'].inputs['Base Color'].default_value=(.80,.77,.68,1) if OPEN else (.66,.62,.5,1); N['Principled BSDF'].inputs['Specular IOR Level'].default_value=0; pl.data.materials.append(mp)
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.86
ld=bpy.data.lights.new('s','SUN'); ld.energy=.75; ld.angle=.9; lo=bpy.data.objects.new('s',ld); lo.rotation_euler=(.55,-.35,0); sc.collection.objects.link(lo)
cd=bpy.data.cameras.new('c'); cd.type='ORTHO'; cd.ortho_scale=SZ; co_=bpy.data.objects.new('c',cd); co_.location=(0,0,10); sc.collection.objects.link(co_); sc.camera=co_
sc.render.engine='CYCLES'; c=sc.cycles; c.samples=SPP; c.use_denoising=True; c.transparent_max_bounces=6; c.max_bounces=5; c.use_adaptive_sampling=True; sc.render.resolution_x=sc.render.resolution_y=RES; sc.render.threads_mode='FIXED'; sc.render.threads=2; sc.view_settings.view_transform='Standard'; sc.render.image_settings.file_format='PNG'; sc.render.filepath=OUT+'_c.png'; bpy.ops.render.render(write_still=True)
# 向きと高さ
def flat(name,grainy):
    m,N,Lk=nodes(name); N.clear(); g=N.new('ShaderNodeNewGeometry'); e=N.new('ShaderNodeEmission'); o=N.new('ShaderNodeOutputMaterial'); s=N.new('ShaderNodeSeparateXYZ'); Lk.new(g.outputs['Normal'],s.inputs[0]); cb=N.new('ShaderNodeCombineXYZ')
    for k in(0,1): q=N.new('ShaderNodeMath'); q.operation='MULTIPLY_ADD'; q.inputs[1].default_value=.5; q.inputs[2].default_value=.5; Lk.new(s.outputs[k],q.inputs[0]); Lk.new(q.outputs[0],cb.inputs[k])
    if grainy: p=N.new('ShaderNodeSeparateXYZ'); Lk.new(g.outputs['Position'],p.inputs[0]); q=N.new('ShaderNodeMapRange'); q.inputs[1].default_value=-.02; q.inputs[2].default_value=.25; q.inputs[3].default_value=.45; q.inputs[4].default_value=1; Lk.new(p.outputs[2],q.inputs[0]); Lk.new(q.outputs[0],cb.inputs[2])
    else: cb.inputs[2].default_value=.15
    Lk.new(cb.outputs[0],e.inputs[0]); Lk.new(e.outputs[0],o.inputs[0]); return m
a,b2=flat('fg',1),flat('fl',0)
for q in meshes: q.materials[0]=a
me.materials[0]=b2; c.samples=12; c.use_denoising=False; c.max_bounces=0; sc.view_settings.view_transform='Raw'; sc.render.filepath=OUT+'_n.png'; bpy.ops.render.render(write_still=True)
