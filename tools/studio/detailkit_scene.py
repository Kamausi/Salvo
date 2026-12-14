"""Extract the two approved CC0 bricks from a disposable Blender scene."""
import bpy
import bmesh
import json
from pathlib import Path
import sys

library, folder, *names = sys.argv[sys.argv.index('--') + 1:]
if bpy.data.filepath or '--factory-startup' not in sys.argv or '--disable-autoexec' not in sys.argv:
    raise RuntimeError('Run through detailkit.py in a disposable scene')


def islands(mesh):
    for v in mesh.verts:
        v.tag = False
    for v in mesh.verts:
        if v.tag:
            continue
        group = [v]
        v.tag = True
        for a in group:
            for edge in a.link_edges:
                b = edge.other_vert(a)
                if not b.tag:
                    b.tag = True
                    group.append(b)
        yield group


def extract(obj):
    if obj.type != 'MESH' or obj.modifiers or obj.parent or not obj.matrix_world.is_identity:
        raise ValueError('Expected static metre-scale DetailKit mesh')
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    # Source has duplicate vertices where the fired clay meets the fracture.
    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=1e-6)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    # Small rolled arris on the main brick only. Keep the fracture facets.
    edges = [e for e in bm.edges if e.calc_length() > .045 and e.calc_face_angle(0) > .7]
    bmesh.ops.bevel(bm, geom=edges, offset=.0024, segments=1, affect='EDGES')
    groups = list(islands(bm))
    for group in groups:
        # Original clusters are posed above one another by up to 7.8 mm.
        base = min(v.co.z for v in group)
        for v in group:
            v.co.z -= base
    if not all(e.is_manifold for e in bm.edges):
        raise ValueError('Open fracture surface')
    bmesh.ops.triangulate(bm, faces=list(bm.faces), quad_method='FIXED')
    bm.normal_update()
    positions, normals, uv, indices = [], [], [], []
    lookup = {}
    for face in bm.faces:
        n = face.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        # Dominant-axis projection with a common repeat distance in metres.
        u, v = (axis + 1) % 3, (axis + 2) % 3
        sign = 1 if n[axis] >= 0 else -1
        for vertex in face.verts:
            p = vertex.co
            key = (tuple(p), tuple(n))
            if key not in lookup:
                lookup[key] = len(positions)
                positions.append((p.x, p.z, -p.y))
                normals.append((n.x, n.z, -n.y))
                uv.append((.5 + sign * p[u] * 2.3, .5 + p[v] * 2.3))
            indices.append(lookup[key])
    bm.free()
    return dict(positions=positions, normals=normals, uv=uv, indices=indices)


with bpy.data.libraries.load(library, link=False) as (source, dest):
    dest.objects = names.copy()
for name, obj in zip(names, dest.objects, strict=True):
    if obj is None or name != obj.name:
        raise ValueError('Missing source mesh ' + name)
    path = Path(folder) / (name + '.json')
    path.write_text(json.dumps(extract(obj), allow_nan=False))
