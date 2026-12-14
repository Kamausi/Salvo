"""Bake the Vellara pitcher's secondary UVs in a disposable Blender process.

Run via Blender's --python option with -- WORKDIR. The working directory
contains surface.json and receives ao.png and a self-contained ewer.blend.
"""
from array import array
import json
import math
from pathlib import Path
import sys

import bpy


def blender_axes(v):
    # Inverse of scene.py's (x, z, -y) rotation. Keep the triangle winding.
    return v[0], -v[2], v[1]


def pitcher(surface):
    points, indices = surface['positions'], surface['indices']
    count = len(points)
    for key, width in [('positions', 3), ('normals', 3), ('uv', 2), ('uv2', 2)]:
        values = surface[key]
        if len(values) != count or any(len(v) != width or not all(map(math.isfinite, v)) for v in values):
            raise ValueError('Invalid vertex stream '+key)
    if not indices or len(indices) % 3 or any(type(i) is not int or not 0 <= i < count for i in indices):
        raise ValueError('Invalid triangle indices')

    normals = []
    for n in surface['normals']:
        length = math.hypot(*n)
        if not length:
            raise ValueError('Empty vertex normal')
        normals.append(tuple(x/length for x in blender_axes(n)))
    mesh = bpy.data.meshes.new('Wheel thrown stoneware')
    mesh.from_pydata([blender_axes(p) for p in points], [],
                     [indices[i:i+3] for i in range(0, len(indices), 3)])
    mesh.update()
    if mesh.validate() or len(mesh.loops) != len(indices):
        raise ValueError('Invalid pitcher geometry')
    for face in mesh.polygons:
        face.use_smooth = True
    mesh.normals_split_custom_set_from_vertices(normals)

    mesh.uv_layers.new(name='Glaze')
    mesh.uv_layers.new(name='Foil')
    glaze, foil = mesh.uv_layers
    for loop in mesh.loops:
        i = loop.vertex_index
        u, v = surface['uv'][i]
        # Only the original glaze was exported with a top-left origin.
        glaze.data[loop.index].uv = u, 1-v
        foil.data[loop.index].uv = surface['uv2'][i]
    mesh.uv_layers.active_index = 1
    foil.active_render = True
    return bpy.data.objects.new('Vellara ewer', mesh)


def bake(scene, obj, path):
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = 64
    scene.cycles.seed = 79
    scene.cycles.use_adaptive_sampling = False
    scene.render.bake.margin = 3
    scene.render.bake.margin_type = 'EXTEND'
    scene.render.bake.use_clear = False
    scene.cycles.bake_type = 'AO'

    material = bpy.data.materials.new('Stoneware')
    material.use_nodes = True
    obj.data.materials.append(material)
    tree = material.node_tree
    atlas = tree.nodes.new('ShaderNodeUVMap')
    atlas.uv_map = 'Foil'
    atlas.location = -700, -440
    target = tree.nodes.new('ShaderNodeTexImage')
    target.location = -440, -440
    tree.links.new(atlas.outputs['UV'], target.inputs['Vector'])
    # Empty atlas space is neutral in mipmaps. Bake scalar self-occlusion
    # directly, without a ground receiver or an intermediate tangent map.
    image = bpy.data.images.new('Pitcher self-occlusion', 512, 512, alpha=False)
    image.colorspace_settings.name = 'Non-Color'
    image.generated_color = (1., 1., 1., 1.)
    target.image = image
    tree.nodes.active = target
    result = bpy.ops.object.bake(type='AO', uv_layer='Foil', use_clear=False,
                                 margin_type='EXTEND', margin=3)
    if result != {'FINISHED'}:
        raise RuntimeError('Self-occlusion bake failed')
    data = array('f', [0.])*len(image.pixels)
    image.pixels.foreach_get(data)
    values = data[::image.channels]
    if not values or max(values)-min(values) < .01:
        raise RuntimeError('Empty or constant occlusion map')
    image.file_format = 'PNG'
    image.filepath_raw = str(path)
    image.save()
    image.pack()
    image.filepath_raw = '//'+path.name


def main():
    if '--factory-startup' not in sys.argv or not bpy.app.background or bpy.data.filepath:
        raise RuntimeError('Use a background Blender instance with --factory-startup')
    work, = sys.argv[sys.argv.index('--')+1:]
    folder = Path(work).resolve(strict=True)
    obj = pitcher(json.loads((folder/'surface.json').read_text()))
    scene = bpy.context.scene
    for old in list(scene.objects):
        bpy.data.objects.remove(old, do_unlink=True)
    scene.collection.objects.link(obj)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    png, blend = folder/'ao.png', folder/'ewer.blend'
    bake(scene, obj, png)
    if bpy.ops.wm.save_as_mainfile(filepath=str(blend)) != {'FINISHED'}:
        raise RuntimeError('Could not save the editable scene')
    for output in (png, blend):
        if not output.is_file() or not output.stat().st_size:
            raise RuntimeError('Missing output '+output.name)
    print('Vellara ewer', len(obj.data.polygons), 'triangles,', png.stat().st_size, 'AO bytes')


if __name__ == '__main__':
    main()
