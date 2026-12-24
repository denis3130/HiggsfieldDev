# UAL (FBX) -> GLB con tutte le azioni, per guardarle e per il ritarget
import bpy, sys
src,dst=sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.scene.render.fps=30
bpy.ops.import_scene.fbx(filepath=src)
for a in bpy.data.actions: a.name=a.name.split('|')[-1]
bpy.ops.export_scene.gltf(filepath=dst,export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_skins=True,export_yup=True)
