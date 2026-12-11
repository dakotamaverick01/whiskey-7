import bpy,sys,time
a=sys.argv[sys.argv.index('--')+1:]; src=a[0]; outs=a[1:]  # pairs target:path
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
ob=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]
bpy.context.view_layer.objects.active=ob; ob.select_set(True)
# drop images to save memory
for im in list(bpy.data.images): bpy.data.images.remove(im)
n0=len(ob.data.polygons); print('src tris',n0)
import bmesh
bm=bmesh.new(); bm.from_mesh(ob.data); n0=len(bm.verts); bmesh.ops.remove_doubles(bm,verts=bm.verts,dist=0.00005); bm.to_mesh(ob.data); bm.free()
print('weld',n0,'->',len(ob.data.vertices))
for spec in outs:
    tgt,path=spec.split(':'); tgt=int(tgt)
    t=time.time()
    cur=len(ob.data.polygons)
    m=ob.modifiers.new('d','DECIMATE'); m.ratio=tgt/cur; m.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier='d')
    print('->',len(ob.data.polygons),'tris',round(time.time()-t,1),'s')
    bpy.ops.object.shade_smooth()
    bpy.ops.export_scene.gltf(filepath=path,use_selection=True,export_materials='NONE',export_draco_mesh_compression_enable=False,export_yup=True)
