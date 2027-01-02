exec(open('norm.py').read())
mod=o.modifiers.new('LOD','DECIMATE');mod.ratio=(10200 if isLight else 16500)/len(o.data.polygons)
b.ops.object.modifier_apply(modifier=mod.name)
for im in b.data.images:
 if im.size[0]>1024 and not isLight: im.scale(1024,1024);im.pack()
b.ops.wm.save_as_mainfile(filepath=os.path.abspath(name+'.blend'))
