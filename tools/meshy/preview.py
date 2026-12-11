import bpy,sys,math,mathutils
a=sys.argv[sys.argv.index('--')+1:]; src,out=a[0],a[1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
objs=[o for o in bpy.context.scene.objects if o.type=='MESH']
sc=bpy.context.scene; sc.render.engine='BLENDER_WORKBENCH'
sh=sc.display.shading; sh.light='STUDIO'; sh.color_type='TEXTURE'
sc.render.resolution_x=600; sc.render.resolution_y=800
w=bpy.data.worlds.new('w'); sc.world=w
cam=bpy.data.objects.new('cam',bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera=cam
cam.data.type='ORTHO'; cam.data.ortho_scale=2.1
for i,ang in enumerate([0,40,90,180]):
    r=math.radians(ang); d=4
    cam.location=(d*math.sin(r),-d*math.cos(r),0)  # blender: gltf -Z forward becomes +Y? just view
    cam.rotation_euler=(math.radians(90),0,r)
    sc.render.filepath=f'{out}_{ang}.png'; bpy.ops.render.render(write_still=True)
