import bpy,sys,time
a=sys.argv[sys.argv.index('--')+1:]; hi,lo,out,res=a[0],a[1],a[2],int(a[3])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=hi); H=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]; H.name='HI'
bpy.ops.import_scene.gltf(filepath=lo); Lo=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.name!='HI'][0]
img=bpy.data.images.new('bake',res,res,float_buffer=False); img.colorspace_settings.name='Non-Color'
mat=bpy.data.materials.new('lo'); mat.use_nodes=True; Lo.data.materials.clear(); Lo.data.materials.append(mat)
n=mat.node_tree.nodes.new('ShaderNodeTexImage'); n.image=img; mat.node_tree.nodes.active=n
sc=bpy.context.scene; sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=1
bk=sc.render.bake; bk.use_selected_to_active=True; bk.cage_extrusion=0.012; bk.max_ray_distance=0.03; bk.margin=8
bpy.ops.object.select_all(action='DESELECT'); H.select_set(True); Lo.select_set(True); bpy.context.view_layer.objects.active=Lo
t=time.time(); bpy.ops.object.bake(type='NORMAL',normal_space='TANGENT'); print('bake',round(time.time()-t),'s')
img.filepath_raw=out; img.file_format='PNG'; img.save()
