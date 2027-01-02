import bpy as b,os,math,sys
n=sys.argv[-1]
s=b.context.scene
o=next(o for o in s.objects if o.type=='MESH')
o.name='housing-top' if n=='Fixture' else 'breaker-internals'
o.data.materials[0].name=n+'-PBR'
for other in list(s.objects):
 if other!=o:b.data.objects.remove(other,do_unlink=True)
if n=='Fixture':
 for id,y,z in [('a',-.092,-.324),('b',.041,-.356)]:
  b.ops.mesh.primitive_cylinder_add(vertices=24,radius=.026,depth=1.454,location=(0,y,z),rotation=(0,math.pi/2,0))
  a=b.context.object;a.name='tube-'+id
  mat=b.data.materials.new(a.name);mat.use_nodes=True;bs=mat.node_tree.nodes.get('Principled BSDF');bs.inputs['Emission Color'].default_value=(.67,.84,1,1);bs.inputs['Emission Strength'].default_value=.85;a.data.materials.append(mat)
 b.ops.mesh.primitive_plane_add(size=1,location=(0,-.025,-.378),rotation=(-.22,0,0));a=b.context.object;a.name='diffuser';a.scale=(1.46,.248,1)
 mat=b.data.materials.new(a.name);mat.use_nodes=True;mat.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.1;mat.surface_render_method='DITHERED';a.data.materials.append(mat)
else:o.scale.y=.66
b.ops.export_scene.gltf(filepath=os.path.abspath('Relay04-'+n+'.glb'),export_format='GLB',export_image_format='JPEG',export_jpeg_quality=91)
