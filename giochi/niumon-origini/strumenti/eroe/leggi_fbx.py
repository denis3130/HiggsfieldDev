import bpy,sys,numpy as np,json
f,o=sys.argv[-2:]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f,automatic_bone_orientation=False,ignore_leaf_bones=False)
sc=bpy.context.scene; A=[x for x in bpy.data.objects if x.type=='ARMATURE']; print([(x.name,x.type) for x in bpy.data.objects][:20]); a=A[0]; act=a.animation_data.action; r=act.frame_range; print('fps',sc.render.fps,sc.render.fps_base,'range',tuple(r))
nomi=[b.name for b in a.pose.bones]; par=[nomi.index(b.parent.name) if b.parent else -1 for b in a.pose.bones]; W=a.matrix_world
rest=np.array([np.array(W@b.bone.matrix_local) for b in a.pose.bones]); fr=range(int(round(r[0])),int(round(r[1]))+1); M=[]
for i in fr: sc.frame_set(i); M.append([np.array(a.matrix_world@b.matrix) for b in a.pose.bones])
np.savez(o,nomi=np.array(nomi),par=np.array(par),rest=rest,M=np.array(M),fps=sc.render.fps/sc.render.fps_base); print(len(nomi),len(M)); print([(n,par[i],rest[i][:3,3].round(3).tolist()) for i,n in enumerate(nomi)])
