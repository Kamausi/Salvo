"""Check the exported Cotto swatch through Blender's glTF importer, without saving."""
from itertools import combinations
from pathlib import Path
import sys

import bpy


def check(ok, detail):
    if not ok:
        raise ValueError(f"Cotto swatch: {detail}")


def check_plane(obj):
    mesh = obj.data
    check(len(mesh.polygons) == 2 and len(mesh.loops) == 6, "expected two triangles")
    check(len(mesh.uv_layers) == 1, "expected one UV layer")
    uv = mesh.uv_layers.active.data
    vertices = [obj.matrix_world @ v.co for v in mesh.vertices]
    corners, diagonal = [], {(0, 0), (0, 1), (1, 0), (1, 1)}
    for face in mesh.polygons:
        a, b, c = (vertices[i] for i in face.vertices)
        check((b - a).cross(c - a).normalized().z > .99999, "expected +Z winding")
        triangle = set()
        for i in face.loop_indices:
            point = uv[i].uv
            key = tuple(round(v) for v in point)
            check(all(abs(v - k) < 1e-5 and k in (0, 1) for v, k in zip(point, key)),
                  f"expected 0–1 UV corners, got {tuple(point)}")
            triangle.add(key)
            corners.append((vertices[mesh.loops[i].vertex_index], point))
        diagonal &= triangle
    check(diagonal in ({(0, 0), (1, 1)}, {(1, 0), (0, 1)}), "triangles must share a diagonal")
    # Check all loop pairs, including any split vertices on the diagonal.
    for (a, u), (b, v) in combinations(corners, 2):
        check(abs((a - b).length - 2.24 * (u - v).length) < 1e-5, "expected 2.24 m per UV repeat")


def source(socket):
    check(socket.is_linked, f"unconnected {socket.node.name} / {socket.name}")
    return socket.links[0].from_socket


def texture(socket, filename, space):
    link = source(socket)
    node = link.node
    check(node.type == 'TEX_IMAGE' and link.name == 'Color' and node.image,
          f"expected {filename} on {socket.name}")
    image = node.image
    check(Path(bpy.path.abspath(image.filepath)).resolve() == path.with_name(filename),
          f"expected {filename}, got {image.filepath}")
    check(tuple(image.size) == (1024, 1024), f"{filename} must be 1024 × 1024")
    check(image.colorspace_settings.name == space, f"{filename} must use {space}")


def check_material(mesh):
    check(len(mesh.materials) == 1 and mesh.materials[0].use_nodes, "expected one node material")
    output = mesh.materials[0].node_tree.get_output_node('ALL')
    bsdf = source(output.inputs['Surface']).node
    check(bsdf.type == 'BSDF_PRINCIPLED', "expected a Principled surface")
    texture(bsdf.inputs['Base Color'], 'base.png', 'sRGB')
    normal = source(bsdf.inputs['Normal']).node
    check(normal.type == 'NORMAL_MAP' and normal.space == 'TANGENT', "expected tangent-space normals")
    texture(normal.inputs['Color'], 'normal.png', 'Non-Color')
    # Blender retains glTF occlusion in a separate settings node.
    occlusion = next((n.inputs.get('Occlusion') for n in mesh.materials[0].node_tree.nodes
                      if n.type == 'GROUP' and 'Occlusion' in n.inputs), None)
    check(occlusion, "missing glTF occlusion")
    for socket, channel in [(occlusion, 'Red'), (bsdf.inputs['Roughness'], 'Green'),
                            (bsdf.inputs['Metallic'], 'Blue')]:
        link = source(socket)
        if link.node.type == 'MATH' and link.node.operation == 'MULTIPLY':
            link = source(link.node.inputs[0])  # Optional glTF scalar factor.
        check(link.node.type == 'SEPARATE_COLOR' and link.node.mode == 'RGB' and link.name == channel,
              f"{socket.name} must use the {channel} channel")
        texture(link.node.inputs[0], 'orm.png', 'Non-Color')


path = Path(sys.argv[sys.argv.index('--') + 1]).resolve(strict=True)
before = set(bpy.data.objects)
result = bpy.ops.import_scene.gltf(filepath=str(path), import_pack_images=False)
meshes = [obj for obj in bpy.data.objects if obj not in before and obj.type == 'MESH']
check('FINISHED' in result and len(meshes) == 1, "expected one imported mesh")
check_plane(meshes[0])
check_material(meshes[0].data)
print(f"{path.name} passed in Blender {bpy.app.version_string} (2.24 m square, +Z, UVs, 1024² PBR)")
