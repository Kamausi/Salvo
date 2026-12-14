"""Rebuild the market balance accessories in an isolated Blender scene."""
import bpy
import json
import math
from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parent))
from brass import SIZES
from wear import aged_brass, bake, finish

dest = Path(sys.argv[sys.argv.index('--')+1]).resolve(strict=True)
if '--factory-startup' not in sys.argv or bpy.data.filepath or not dest.is_dir():
    raise RuntimeError('Use brass.py to start an isolated factory scene')
scene = bpy.context.scene
for obj in list(scene.objects):
    bpy.data.objects.remove(obj, do_unlink=True)
scene.render.engine = 'CYCLES'
scene.cycles.device = 'CPU'
scene.cycles.samples = 6
scene.cycles.seed = 79
scene.cycles.use_adaptive_sampling = False
scene.render.bake.use_clear = True


def turn(name, offset, curve, sides):
    # Arc-length V keeps the rolled edge sharp. Give the narrow beads some
    # extra room and let Cycles pad the seam with the correct surface colour.
    height = [0]
    for a, b in zip(curve, curve[1:]):
        height.append(height[-1] + math.sqrt(math.dist(a, b)))
    vertices, faces = [], []
    rows = len(curve)
    for i in range(sides):
        angle = i * math.tau / sides
        for j,(r,z) in enumerate(curve):
            vertices.append((r*math.cos(angle), r*math.sin(angle), z))
            if j < rows-1:
                a, b = i*rows+j, ((i+1)%sides)*rows+j
                faces.append((a, b, b+1, a+1))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    uv = mesh.uv_layers.new(name='Turned')
    for f in mesh.polygons:
        f.use_smooth = True
        col = f.index // (rows-1)
        for i in f.loop_indices:
            u, j = divmod(mesh.loops[i].vertex_index, rows)
            uv.data[i].uv = (.025+.95*(u if u>=col else sides)/sides, .025+.95*height[j]/height[-1])
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    obj.location.x = offset
    obj.select_set(True)
    return obj


def export(obj):
    mesh = obj.data
    mesh.calc_loop_triangles()
    # Pack UV splits as explicit vertices for the engine's single index.
    vertices, indices, positions, normals, uv = {}, [], [], [], []
    def axes(v):
        return [v.x, v.z, -v.y]
    for tri in mesh.loop_triangles:
        for loop in tri.loops:
            index = mesh.loops[loop].vertex_index
            texel = tuple(mesh.uv_layers.active.data[loop].uv)
            key = (index, texel)
            if key not in vertices:
                vertices[key] = len(vertices)
                p = mesh.vertices[index]
                positions.append(axes(p.co))
                normals.append(axes(p.normal))
                uv.append(texel)
            indices.append(vertices[key])
    data = dict(positions=positions, normals=normals, uv=uv, indices=indices)
    (dest/(obj.name+'.json')).write_text(json.dumps(data, allow_nan=False))


pan = turn('pan', -.08, [
    (.0003,0), (.035,0), (.058,.005), (.088,.016), (.113,.031), (.131,.048),
    (.133,.05), (.133,.052), (.131,.053), (.129,.052), (.128,.051), (.126,.049),
    (.115,.039), (.092,.024), (.058,.011), (.035,.007), (.0003,.007)
], 64)
weight = turn('weight', .13, [
    (.0003,0), (.032,0), (.034,.0008), (.035,.004), (.032,.009), (.032,.013), (.0314,.0137),
    (.032,.0144), (.032,.057), (.0314,.0578), (.032,.0586), (.032,.061), (.030,.064),
    (.018,.072), (.013,.074), (.013,.086), (.019,.091), (.019,.097), (.016,.10), (.0003,.10)
], 40)
finish(bpy.context.selected_objects, aged_brass())
for obj in (pan,weight):
    export(obj)
bpy.context.view_layer.objects.active = pan
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'brass.blend'))
bake(pan, dest, *SIZES['pan'])
bake(weight, dest, *SIZES['weight'])
