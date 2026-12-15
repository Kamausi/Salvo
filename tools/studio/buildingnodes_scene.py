"""Blender worker for buildingnodes.py. Only the external add-on computes panel transforms."""
from collections import defaultdict
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

source, commit, output, *flags = sys.argv[sys.argv.index('--')+1:]
out = Path(output)
survey = json.loads((out/'plan.json').read_bytes())
if bpy.app.version != (4, 3, 2):
    raise RuntimeError('Use the reviewed Blender 4.3.2 toolchain')
check_only = '--check' in flags
if not check_only:
    spec = importlib.util.spec_from_file_location('BuildingNodes', source)
    bn = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = bn
    spec.loader.exec_module(bn)

UP = Vector((0, 0, 1))
EPS = 0.00002  # 20 micrometres for the float32 simulation and BMesh transforms


def demand(ok, reason):
    if not ok:
        raise ValueError(reason)


def elevations():
    # Salvo (x,y,z) becomes Blender (x,-z,y). The two X walls own the corners.
    for room in survey['rooms']:
        b, t = room['box'], room['thickness']
        for side, nx, nz in [('+x',1,0),('-x',-1,0),('+z',0,1),('-z',0,-1)]:
            n = Vector((nx, -nz, 0))
            mid = Vector((b['cx']+nx*b['w']/2, -b['cz']-nz*b['d']/2, 0))
            width = b['d'] if nx else b['w']-2*t
            holes = []
            for d in room['doors']+room['windows']:
                if d['face'] == side:
                    u, half = d['u'], d['width']/2
                    lo = d.get('bottom', b['y0'])
                    hi = d['top'] if 'top' in d else lo+d['height']
                    holes.append((u-half, u+half, lo, hi))
            yield dict(room=room, side=side, n=n, mid=mid, width=width, holes=holes)


def style(base):
    """Size a stack of BuildingNodes floors at every opening head and sill."""
    face = faces[base.material_index]
    room = face['room']
    holes = face['holes']
    cuts = sorted({room['box']['y0'], room['ceiling'], *(y for h in holes for y in h[2:])})
    facade = bn.Facade(base.size.y)
    for low, high in zip(cuts, cuts[1:]):
        floor = base.get_floor()
        floor.height = high-low
        # Keep jambs continuous even above and below a hole, so no panel
        # straddles two independent destructible wall IDs.
        span = face['width']/2
        cuts_u = sorted({-span, span, *(x for h in holes for x in h[:2])})
        for a, b in zip(cuts_u, cuts_u[1:]):
            if any(x0 < b and a < x1 and y0 < high and low < y1 for x0,x1,y0,y1 in holes):
                gap = bn.PanelShell()  # Empty span consumes width without emitting a panel.
                gap.size = Vector((b-a, floor.height))
                floor.panels_stack.append(gap)
            else:
                panel = bn.Panel(base.material_index, Vector((1, 1)))
                panel.scale_along_stack(b-a)
                floor.panels_stack.append(panel)
        facade.floors_stack.append(floor)
    return facade


def panels():
    base = bmesh.new()
    for index, f in enumerate(faces):
        half = UP.cross(f['n'])*f['width']/2
        lo, hi = f['room']['box']['y0'], f['room']['ceiling']
        quad = [base.verts.new(f['mid']+du+y*UP) for du,y in
                ((-half,lo),(half,lo),(half,hi),(-half,hi))]
        base.faces.new(quad).material_index = index
    base.faces.ensure_lookup_table()
    base.normal_update()
    node = bn.BuildingStyleNode
    points = node.execute(node.Inputs(style), base)
    attrs = points.verts.layers
    normal, scale = attrs.float_vector['Normal'], attrs.float_vector['Scale']
    index = attrs.int['Wall index']
    try:
        for p in points.verts:
            f = faces[p[index]]
            demand((p[normal]-f['n']).length < EPS, 'Reversed panel normal')
            yield f, p.co.copy(), p[scale].x, p[scale].y
    finally:
        points.free()
        base.free()


def cuboid(center, tangent, normal, width, height, depth):
    # Right-handed basis with +Z up. Local normal is the street side.
    corners = [center+tangent*(x*width/2)+UP*(z*height/2)+normal*(d*depth/2)
               for d in (-1,1) for x,z in ((-1,-1),(1,-1),(1,1),(-1,1))]
    return corners, [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]


def owner(f, verts):
    # Validate against read-back WASM collision boxes, independently of the style.
    corners = [(v.x, v.z, -v.y) for v in verts]
    matches = []
    for w in f['room']['walls']:
        if w['face'] != f['side']:
            continue
        b = w['bounds']
        if all(b[k]-EPS <= p[k] <= b[k+3]+EPS for p in corners for k in range(3)):
            matches.append(w['i'])
    demand(len(matches) == 1, f"Panel outside native wall in room {f['room']['id']} {f['side']}")
    return matches[0]


def finish(name, region):
    root = Path(__file__).resolve().parents[2]/'src/assets/environment'/region
    table = json.loads((root/'materials.json').read_bytes())['textures']
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    tree = mat.node_tree
    bsdf = tree.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = .86
    for suffix in ('diff', 'nor_gl'):
        path = root/f'{name}_{suffix}.webp'
        expected = next(m['sha256'] for m in table if m['file'] == path.name)
        demand(sha256(path.read_bytes()).hexdigest() == expected, f'Unverified plate {path}')
        tex = tree.nodes.new('ShaderNodeTexImage')
        tex.image = bpy.data.images.load(str(path))
        tex.image.pack()
        tex.image.filepath = '//'+path.name
        if suffix == 'diff':
            tex.location = (-640, 280)
            tree.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
        else:
            tex.image.colorspace_settings.name = 'Non-Color'
            tex.location = (-900, -60)
            normal = tree.nodes.new('ShaderNodeNormalMap')
            normal.location = (-580, -60)
            normal.inputs['Strength'].default_value = .65
            tree.links.new(tex.outputs['Color'], normal.inputs['Color'])
            tree.links.new(normal.outputs['Normal'], bsdf.inputs['Normal'])
    return mat


def emit(collection, name, geom, material):
    verts, polys = geom
    mesh = bpy.data.meshes.new(name)
    center = sum(verts, Vector())/len(verts)
    mesh.from_pydata([v-center for v in verts], [], polys)
    mesh.update()
    mesh.materials.append(material)
    # Stable world-space UVs across adjacent modules, including back faces.
    uv = mesh.uv_layers.new().data
    for poly in mesh.polygons:
        u = UP.cross(poly.normal).normalized() if abs(poly.normal.z) < .5 else Vector((1,0,0))
        v = poly.normal.cross(u)
        for i in poly.loop_indices:
            p = verts[mesh.loops[i].vertex_index]
            uv[i].uv = (u.dot(p)/3, v.dot(p)/3)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = center
    collection.objects.link(obj)
    return obj


def cut_stone(f, collection):
    """Removable study trim on the outside, leaving each aperture at survey size."""
    n = f['n']

    def piece(name, x, y, width, height, depth):
        p = f['mid']+UP.cross(n)*x+UP*y+n*(depth/2)
        geom = cuboid(p, UP.cross(n), n, width, height, depth)
        obj = emit(collection, name, geom, limestone)
        bevel = obj.modifiers.new('Worn arris', 'BEVEL')
        bevel.width, bevel.segments = .005, 2

    for a,b,lo,hi in f['holes']:
        x = (a+b)/2
        piece('Lintel', x, hi+.075, b-a+.32, .15, .084)
        piece('Drip edge', x, hi+.17, b-a+.40, .04, .122)
        for u in (a-.065,b+.065):
            piece('Jamb', u, (lo+hi)/2, .13, hi-lo, .061)
        if lo > f['room']['box']['y0']:
            piece('Sill', x, lo-.055, b-a+.34, .11, .135)


def check_openings():
    # Probe the actual evaluated Blender objects, including the trim bevels.
    deps = bpy.context.evaluated_depsgraph_get()
    vertices, polys = [], []
    for inst in deps.object_instances:
        if inst.object.type != 'MESH':
            continue
        mesh = inst.object.data
        start = len(vertices)
        vertices.extend(inst.matrix_world @ v.co for v in mesh.vertices)
        polys.extend(tuple(start+i for i in p.vertices) for p in mesh.polygons)
    tree = BVHTree.FromPolygons(vertices, polys)
    count = 0
    for f in faces:
        n = f['n']
        for a,b,lo,hi in f['holes']:
            for x in (a+.002,(a+b)/2,b-.002):
                for z in (lo+.002,(lo+hi)/2,hi-.002):
                    origin = f['mid'] + x*UP.cross(n) + z*UP + .2*n
                    demand(tree.ray_cast(origin, -n, .4)[0] is None,
                           f"Blocked opening in {f['room']['name']} at {origin}")
                    count += 1
    return count


def review():
    b = next(r['box'] for r in survey['rooms'] if r['id'] == 10)
    center = Vector((b['cx'], -b['cz'], b['h']/2))
    bpy.ops.object.camera_add(location=center+Vector((-14,-8,3.4)))
    camera = scene.camera = bpy.context.object
    camera.rotation_euler = (center-camera.location).to_track_quat('-Z', 'Y').to_euler()
    camera.data.type, camera.data.ortho_scale = 'ORTHO', 13.8
    bpy.ops.object.light_add(type='SUN', location=center+UP*10)
    sun = bpy.context.object
    sun.rotation_euler = Vector((1,-.38,-.98)).to_track_quat('-Z','Y').to_euler()
    sun.data.energy, sun.data.angle = 3, .08
    scene.world.color = (.38,.44,.54)
    scene.render.engine = 'CYCLES'
    scene.cycles.device, scene.cycles.samples = 'CPU', 16
    scene.cycles.use_denoising = False  # Portable to distributions without OpenImageDenoise
    scene.render.resolution_x, scene.render.resolution_y = 960, 720
    scene.render.resolution_percentage = 100
    scene.render.filepath = '//bakers-row.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'old-town.blend'), compress=True)
    if '--render' in flags:
        bpy.ops.render.render(write_still=True)


def verify_walls():
    # The instanced wall modules tile each native box in vertical bands.
    # Verify their evaluated extents even after the artist saves a new file.
    deps = bpy.context.evaluated_depsgraph_get()
    native = {w['i']: w['bounds'] for r in survey['rooms'] for w in r['walls']}
    rows = defaultdict(list)
    for obj in scene.objects:
        if 'sim_id' not in obj:
            continue
        slot = obj['sim_id']
        x0, _, z0, x1, _, z1 = native[slot]
        mesh = obj.evaluated_get(deps)
        world = [mesh.matrix_world @ v.co for v in mesh.data.vertices]
        xs, ys, zs = zip(*world)
        bounds = min(xs), -max(ys), max(xs), -min(ys)
        demand(all(abs(a-b) < EPS for a,b in zip(bounds, (x0,z0,x1,z1))),
               f'Wall footprint moved at {slot}')
        rows[slot].append((min(zs), max(zs)))
    for slot, box in native.items():
        cursor = box[1]
        for low, high in sorted(rows[slot]):
            demand(abs(cursor-low) < EPS and low < high, f'Discontinuous masonry at {slot}')
            cursor = high
        demand(abs(cursor-box[4]) < EPS, f'Missing wall at {slot}')
    return len(rows), sum(map(len, rows.values()))


faces = list(elevations())
if not check_only:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.world = bpy.data.worlds.new('Overcast fill')
    lime = finish('plastered_wall_03', 'riviera')
    limestone = finish('monastery_stone_floor', 'fontana')
    trim = {}
    for room in survey['rooms']:
        collection = bpy.data.collections.new(room['name'])
        scene.collection.children.link(collection)
        collection.hide_render = room['id'] != 10
        trim[room['id']] = bpy.data.collections.new('Study trim '+str(room['id']))
        collection.children.link(trim[room['id']])
    for face in faces:
        cut_stone(face, trim[face['room']['id']])
    for face, pos, width, height in panels():
        depth = face['room']['thickness']
        n = face['n']
        geom = cuboid(pos-n*depth/2, UP.cross(n), n, width, height, depth)
        slot = owner(face, geom[0])
        room = face['room']
        obj = emit(bpy.data.collections[room['name']], f"Wall {slot} {face['side']}", geom, lime)
        obj['sim_id'] = slot
else:
    scene = bpy.context.scene
wall_count, panel_count = verify_walls()
report = dict(blender=bpy.app.version_string, buildingNodes=None if check_only else commit,
              revision=survey['revision'], planSha256=survey['planSha256'], simSha256=survey['simSha256'],
              rooms=len(survey['rooms']), facades=len(faces), nativeWalls=wall_count,
              panels=panel_count, clearRays=check_openings(),
              doors=sum(len(r['doors']) for r in survey['rooms']),
              windows=sum(len(r['windows']) for r in survey['rooms']))
demand((report['rooms'], report['doors'], report['windows']) == (22,42,28), 'Survey changed')
if not check_only:
    review()
(out/'review.json').write_text(json.dumps(report, indent=2)+'\n', encoding='utf-8')
print(report)
