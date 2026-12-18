"""Assemble three individually authored buildings from the CC0 Poly Haven kits.
Run inside Blender after fetching/extracting the original model artifact.
"""
import bpy
from mathutils import Matrix, Vector
import json
import math
import sys
from pathlib import Path

args = sys.argv[sys.argv.index('--') + 1:]
root, out = Path(args[0]), Path(args[1]);out.mkdir(parents=True,exist_ok=True)

# Entries are deliberately explicit architectural designs, not a random
# permutation claimed to make every building in the map unique.
designs=[
 {'id':'green_service_hall','kit':'modular_factory_facade','columns':3,'floors':2,'depth':7.8,'roof':'shed','front':[['wall_door_garage_centered_01','wall_door_centered_small_01'],['wall_window_centered_large_01','wall_window_centered_medium_02','wall_standard_standard_01']]},
 {'id':'river_market_hall','kit':'modular_urban_apartments_facade','columns':4,'floors':2,'depth':9.0,'roof':'parapet','front':[['wall_window_centered_double_01','wall_door_centered_large_01','wall_window_centered_double_02','wall_door_centered_small_01'],['wall_window_centered_large_01','wall_window_centered_small_02','wall_window_centered_double_03','wall_window_centered_small_01']]},
 {'id':'eastbank_exchange','kit':'modular_urban_apartments_facade','columns':3,'floors':3,'depth':8.4,'roof':'stepped','front':[['wall_window_centered_small_01','wall_door_centered_large_01','wall_window_centered_small_02'],['wall_window_centered_double_01','wall_window_centered_large_02','wall_window_centered_double_02'],['wall_window_centered_large_03','wall_standard_standard_01','wall_window_centered_large_01']]},
]

def box(name,center,scale,material):
 bpy.ops.mesh.primitive_cube_add(size=1,location=center);o=bpy.context.object;o.name=name;o.dimensions=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(material);return o

def asset_folder(name):
 paths=list((root/name).glob('*.blend'))
 if len(paths)!=1:raise RuntimeError('Expected one .blend in '+name)
 return paths[0]

def world_bounds(obj):
 corners=[obj.matrix_world @ Vector(c) for c in obj.bound_box]
 return [min(p[i] for p in corners) for i in range(3)],[max(p[i] for p in corners) for i in range(3)]

def place(name,target,center_z=False):
 src=source.get(name)
 if src is None: raise RuntimeError('Missing source mesh '+name)
 low,high=world_bounds(src);anchor=Vector(((low[0]+high[0])/2,(low[1]+high[1])/2,(low[2]+high[2])/2 if center_z else low[2]))
 obj=src.copy();obj.data=src.data;scene.collection.objects.link(obj)
 obj.matrix_world=Matrix.Translation(Vector(target)-anchor) @ src.matrix_world
 obj.select_set(True);return obj

def build(design):
 bpy.ops.wm.open_mainfile(filepath=str(asset_folder(design['kit'])),load_ui=False,use_scripts=False)
 source_objs={o.name:o for o in bpy.data.objects if o.type=='MESH'}
 global source,scene
 source=source_objs
 # Retain original scene data for texture/mesh sources, but export only new objects.
 scene=bpy.data.scenes.new('Authored_'+design['id']);bpy.context.window.scene=scene
 bpy.ops.object.select_all(action='DESELECT')
 # Use the source wall material for the roof and side volume so they share its maps.
 wall=source['wall_standard_standard_01'];material=next((m for m in wall.data.materials if m),None)
 if material is None:raise RuntimeError('Missing wall material')
 width=design['columns']*3.0;height=design['floors']*3.0;depth=design['depth']
 # Body sits behind the facade so modelled openings retain their depth.
 body=box('Masonry body', (0,depth/2,height/2), (width,depth-.15,height), material);body.select_set(True)
 for floor,row in enumerate(design['front']):
  x=-width/2
  for name in row:
   low,high=world_bounds(source[name]);partwidth=high[0]-low[0]
   if partwidth<2.9 or partwidth>6.1:raise RuntimeError('Unexpected facade width '+name)
   center=x+partwidth/2;place(name,(center,0,floor*3))
   # Match frame geometry to the wall opening when the kit supplies it.
   frame=name.replace('wall_','',1)
   if frame in source:
    is_window=frame.startswith('window_') or frame.startswith('door_window_')
    place(frame,(center,-.04,floor*3+(1.55 if is_window else 0)),center_z=is_window)
   x+=partwidth
  if abs(x-width/2)>.05:raise RuntimeError('Facade width mismatch '+design['id'])
 if design['roof']=='shed':
  roof=box('Workshop pitched roof',(0,depth/2,height+.45),(width+.8,depth+.8,.7),material);roof.rotation_euler[0]=math.radians(5);roof.select_set(True)
 elif design['roof']=='parapet':
  for x in (-width/2,width/2):box('Market side parapet',(x,depth/2,height+.45),(.35,depth,.9),material).select_set(True)
  box('Market front parapet',(0,.1,height+.45),(width,.35,.9),material).select_set(True)
 else:
  box('Exchange roof cap',(0,depth/2,height+.25),(width+.5,depth+.4,.5),material).select_set(True)
  box('Exchange stepped centre',(0,depth/2,height+.95),(width*.42,depth*.5,1.0),material).select_set(True)
 # Source textures may be enormous for an Android app: cap maps before GLB export.
 for image in bpy.data.images:
  if image.source=='FILE' and image.size[0]>512 and image.size[1]>512:
   image.scale(512,512);image.pack()
 bpy.ops.object.select_all(action='SELECT')
 bpy.ops.export_scene.gltf(filepath=str(out/(design['id']+'.glb')),export_format='GLB',use_selection=True,export_apply=True)
 print('EXPORTED',design['id'])

for item in designs:build(item)
(out/'CREDITS.txt').write_text('''Three authored assemblies from Poly Haven modular_urban_apartments_facade and modular_factory_facade, by James Ray Cock / Poly Haven, CC0 1.0: https://polyhaven.com/license .\nSources: https://polyhaven.com/a/modular_urban_apartments_facade and https://polyhaven.com/a/modular_factory_facade .\nAdapted: selected modules combined with new massing/roof meshes; textures resized to at most 512px and exported as GLB.\n''')
