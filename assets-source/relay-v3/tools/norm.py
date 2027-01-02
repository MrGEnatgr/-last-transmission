import bpy as b, mathutils as m, math, os,sys,numpy as np
name=sys.argv[-1];isLight=name=='Fixture'
b.ops.wm.read_factory_settings(use_empty=True)
b.ops.import_scene.gltf(filepath=os.path.abspath(name+'.open.glb'))
s=b.context.scene
o=next(o for o in s.objects if o.type=='MESH')
b.context.view_layer.objects.active=o
A=np.array([o.matrix_world@v.co for v in o.data.vertices])
print('bounds',A.min(0),A.max(0))
A=np.column_stack([A[:,1],-A[:,0],A[:,2]])
A=(A-A.min(0))/np.ptp(A,axis=0)-.5
A*=[1.72,.42,.44] if isLight else [.55,.115,.76]
if isLight:A[:,2]-=.22
for v,a in zip(o.data.vertices,A):v.co=a
o.parent=None;o.matrix_world=m.Matrix.Identity(4);o.data.update()
b.context.view_layer.update()
