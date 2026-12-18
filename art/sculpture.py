import bpy, math, sys
from mathutils import Vector
from math import sin,cos,pi
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=12
s.cycles.use_denoising=True
s.render.resolution_x=s.render.resolution_y=int(sys.argv[-1])
s.render.resolution_percentage=100
s.render.film_transparent=True
s.render.filepath='/tmp/knot.png'
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.world=bpy.data.worlds.new('Studio')
s.world.color=(.32,.38,.6)
def material(color,metal,rough):
 m=bpy.data.materials.new('Enamel');m.use_nodes=True
 n=m.node_tree.nodes.get('Principled BSDF')
 for k,v in [('Base Color',(*color,1)),('Metallic',metal),('Roughness',rough),('Coat Weight',.55)]:n.inputs[k].default_value=v
 return m
blue=material((.003,.042,.72),.65,.21)
light=material((.055,.28,1),.58,.18)
variant=int(sys.argv[-2])
def path(t):
 v=Vector((sin(t)+2*sin(2*t),cos(t)-2*cos(2*t),-1.26*sin(3*t)))
 if variant==2:v=Vector(((2+.8*cos(5*t))*cos(2*t),(2+.8*cos(5*t))*sin(2*t),1.3*sin(5*t)))
 if variant==3:v=Vector((2.7*sin(t),2.25*sin(2*t),1.25*cos(t)))
 v.rotate(__import__('mathutils').Euler((.25,-.23,.48)))
 return v
verts=[];faces=[];mats=[]
N=188
for i in range(N):
 t=2*pi*i/N
 d=(path(t+.001)-path(t-.001)).normalized()
 u=d.cross(Vector((0,0,1))).normalized();v=d.cross(u)
 r=.68+.12*cos(3*t+1)
 base=len(verts)
 for j,(offset,radius) in enumerate([(-.053,0),(-.053,r-.028),(-.046,r-.008),(-.031,r),(.031,r),(.046,r-.008),(.053,r-.028),(.053,0)]):
  for k in range(80):
   a=2*pi*k/80
   verts.append(path(t)+d*offset+(u*cos(a)+v*sin(a))*radius)
   if j:
    b=base+(j-1)*80;l=(k+1)%80
    faces.append((b+k,b+l,b+80+l,b+80+k));mats.append(int(j in [2,6]))
mesh=bpy.data.meshes.new('Data loop');mesh.from_pydata(verts,[],faces);obj=bpy.data.objects.new('Data loop',mesh);s.collection.objects.link(obj)
mesh.materials.append(blue);mesh.materials.append(light)
for p,m in zip(mesh.polygons,mats):p.material_index=m;p.use_smooth=True
for pos,power,size,color in [((-4,5,6),1100,5,(1,1,1)),((4,2,2),800,3,(.65,.85,1)),((0,-5,1),500,3,(.45,.7,1)),((0,0,-6),1400,6,(.8,.9,1))]:
 bpy.ops.object.light_add(type='AREA',location=pos);o=bpy.context.object;o.data.energy=power;o.data.color=color;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(0,0,12));s.camera=bpy.context.object;s.camera.data.type='ORTHO';s.camera.data.ortho_scale=7.9
bpy.ops.render.render(write_still=True)
