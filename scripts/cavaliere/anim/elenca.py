import bpy, sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=sys.argv[-1])
print('BLENDER', bpy.app.version_string)
for o in bpy.data.objects: print(o.type, o.name, [round(x,3) for x in o.scale], [round(x,3) for x in o.rotation_euler], o.parent.name if o.parent else None)
arm=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
for b in arm.data.bones: print('B', b.name, b.parent.name if b.parent else None, [round(x,3) for x in (arm.matrix_world@b.head_local)], [round(x,3) for x in (arm.matrix_world@b.tail_local)])
for m in [o for o in bpy.data.objects if o.type=='MESH']: print('M', m.name, len(m.data.vertices), len(m.data.polygons), len(m.vertex_groups))
for a in bpy.data.actions: print('A', a.name, tuple(a.frame_range))
print(bpy.context.scene.render.fps)
