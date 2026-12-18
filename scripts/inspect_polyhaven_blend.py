"""Run inside Blender with --disable-autoexec; record geometry inventory only."""
import bpy
import json
import sys
from pathlib import Path

args = sys.argv[sys.argv.index('--') + 1:]
source, destination = Path(args[0]), Path(args[1])
bpy.ops.wm.open_mainfile(filepath=str(source), load_ui=False, use_scripts=False)
objects = []
for obj in bpy.data.objects:
    if obj.type != 'MESH':
        continue
    mesh = obj.data
    mesh.calc_loop_triangles()
    objects.append({
        'object': obj.name,
        'mesh': mesh.name,
        'vertices': len(mesh.vertices),
        'triangles': len(mesh.loop_triangles),
        'dimensions': [round(float(v), 3) for v in obj.dimensions],
        'materials': [slot.material.name if slot.material else None for slot in obj.material_slots],
    })
result = {
    'file': source.name,
    'blender_version': bpy.app.version_string,
    'total_objects': len(bpy.data.objects),
    'mesh_objects': len(objects),
    'unique_mesh_datablocks': len({o['mesh'] for o in objects}),
    'material_count': len(bpy.data.materials),
    'objects': objects,
    'note': 'Mesh object/data counts are not counts of complete, visually unique buildings.',
}
destination.parent.mkdir(parents=True, exist_ok=True)
destination.write_text(json.dumps(result, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')
print('INVENTORY', source.name, 'mesh objects:', len(objects), 'unique mesh data:', result['unique_mesh_datablocks'])
