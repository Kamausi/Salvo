"""Driver for a disposable Blender instance. Never import into a working scene."""
import bpy
import importlib.util
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent
folder, *args = sys.argv[sys.argv.index('--')+1:]
work = Path(folder)
if "--factory-startup" not in sys.argv or bpy.data.filepath or not work.is_dir():
    raise RuntimeError("Run via the studio asset tool in a new factory scene")
recipe = (ROOT / 'ewer.py').read_text()
for obj in list(bpy.data.objects):
    bpy.data.objects.remove(obj, do_unlink=True)


def extract():
    mesh = bpy.data.objects["Vellara ewer"].data
    mesh.calc_loop_triangles()
    uv = mesh.uv_layers.active.data
    coords = [None]*len(mesh.vertices)
    for face in mesh.loops:
        coords[face.vertex_index] = list(uv[face.index].uv)
    # Rotation about X preserves orientation. Flip V for top-down image
    # coordinates and use explicit seam vertices to preserve cylindrical UVs.
    def axes(p):
        return [p.x, p.z, -p.y]
    # Duplicate vertices on the U seam need the same smooth normals.
    seams = {}
    for v in mesh.vertices:
        key = tuple(round(c, 6) for c in v.co)
        if key in seams:
            seams[key] += v.normal
        else:
            seams[key] = v.normal.copy()
    normals = [axes(seams[tuple(round(c, 6) for c in v.co)].normalized()) for v in mesh.vertices]
    data = dict(positions=[axes(v.co) for v in mesh.vertices],
                normals=normals,
                uv=[[u, 1-v] for u, v in coords],
                indices=[i for tri in mesh.loop_triangles for i in tri.vertices])
    (work / 'mesh.json').write_text(json.dumps(data, allow_nan=False))
    if (work / 'keep').exists():
        bpy.ops.wm.save_as_mainfile(filepath=str(work/'ewer.blend'))


if not args:
    exec(compile(recipe, 'ewer.py', 'exec'), {})
    extract()
else:
    # This socket exists only in the temporary factory scene. Keep a strict
    # allowlist at Blender's end, including the exact reviewed recipe text.
    spec = importlib.util.spec_from_file_location("salvo_blender_addon", args[0])
    addon = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = addon
    spec.loader.exec_module(addon)

    class Session(addon.BlenderMCPServer):
        cooked = False

        def execute_command(self, command):
            if command == {"type": "execute_code", "params": {"code": recipe}} and not self.cooked:
                response = super().execute_command(command)
                if response.get('status') == 'success':
                    self.cooked = True
                return response
            if command.get('type') in ('ping','get_addon_info','get_telemetry_consent','get_scene_info'):
                return super().execute_command(command)
            return {"status": "error", "message": "Not part of the SALVO asset build"}

    server = Session(host='127.0.0.1', port=0)
    server.start()
    (work/'port').write_text(str(server.socket.getsockname()[1]))

    def finish():
        if not (work/'done').exists():
            return .1
        server.stop()
        if server.cooked:
            extract()
        bpy.ops.wm.quit_blender()
    bpy.app.timers.register(finish)
