"""Vellara maiolica pitcher. Model in metres, Z up, handle on the right.

This self-contained Blender recipe also runs through MCP. Its only output
is an editable mesh in the temporary scene. The local driver owns all IO.
"""
import bpy
from math import sin, cos, tau, sqrt

# Wheel profile returns over the rolled lip into the hollow vessel.
profile = [
    (.006, .002), (.056, .002), (.061, 0), (.065, .002), (.066, .006), (.066, .012), (.063, .015),
    (.061, .018), (.062, .022), (.074, .038), (.086, .062), (.092, .087),
    (.094, .107), (.093, .132), (.088, .153), (.078, .173), (.063, .191),
    (.050, .201), (.043, .213), (.042, .224), (.042, .233), (.044, .236),
    (.044, .239), (.043, .241), (.046, .252), (.052, .26), (.057, .264),
    (.058, .267), (.057, .269), (.054, .270), (.051, .268), (.050, .265),
    (.046, .262), (.041, .255), (.037, .244), (.036, .227), (.037, .212),
    (.045, .198), (.066, .178), (.081, .152), (.087, .117), (.083, .078),
    (.072, .047), (.058, .029), (.044, .026)
]
vertices, faces, texels = [], [], []


def sweep(loops, rows):
    start = len(vertices)
    for row in rows:
        for position, uv in row:
            vertices.append(position)
            texels.append(uv)
    for k in range(len(rows) - 1):
        for j in range(loops):
            i = start + k * (loops + 1) + j
            faces.append((i, i+1, i+loops+2, i+loops+1))


def ring(radius, z, inner):
    def point(t):
        # Thumb-pulled spout and a slight asymmetric throwing wobble.
        wave = 1 + .006*sin(3*t+z*32) + .002*cos(7*t-z*40)
        spout = max(0, -cos(t))**18 * max(0, (z-.223)/.047)**1.65
        return (radius*wave*cos(t)-.024*spout, radius*wave*sin(t), z+.008*spout)
    # Reserve a vertical strip of the tile for the handle. The unpainted
    # inside maps to a shaded gradient independent of the exterior pattern.
    return [(point(tau*j/40), (.79*(j/40), z/.27 if not inner else .8+.19*z/.27)) for j in range(41)]


sweep(40, [ring(r, z, i > 29) for i, (r, z) in enumerate(profile)])
# The foot and inside floor are both closed, with opposite winding.
faces.extend([tuple(reversed(range(40))), tuple(range(len(vertices)-41, len(vertices)-1))])
# Cubic handle, flattened where it beds into the shoulder and neck.
def wall_inset(y, height):
    # Lay the two open ends of the strap halfway into the clay. Each
    # end spans several wheel courses. A planar cut at the centreline
    # leaves a gap at one edge and pierces the liner at the other.
    def radius(section):
        for (r0,z0),(r1,z1) in zip(section,section[1:]):
            if z0 <= height <= z1:
                return r0 + (r1-r0)*(height-z0)/(z1-z0)
        raise ValueError("Handle above or below the thrown bowl")

    r = (radius(profile[:30]) + radius(profile[:29:-1]))*.5
    return sqrt(r*r-y*y)


def handle(t):
    q = 1-t
    x = .079*q**3 + 3*.154*q*q*t + 3*.147*q*t*t + .039*t**3
    z = .146*q**3 + 3*.177*q*q*t + 3*.275*q*t*t + .233*t**3
    dx = .075*q*q - .014*q*t - .108*t*t
    dz = .031*q*q + .196*q*t - .042*t*t
    length = (dx*dx+dz*dz)**.5
    thickness = .0095+.004*abs(2*t-1)**5
    def point(a):
        y = .014*sin(a)
        height = z - cos(a)*thickness*dx/length
        offset = wall_inset(y,height) if t in (0,1) else x + cos(a)*thickness*dz/length
        return (offset,y,height)
    return [(point(tau*j/12), (.82+.17*(j/12),t)) for j in range(13)]


sweep(12, [handle(i/20) for i in range(21)])
mesh = bpy.data.meshes.new("Wheel thrown stoneware")
mesh.from_pydata(vertices, [], faces)
mesh.update()
uv = mesh.uv_layers.new(name="Glaze")
for loop in mesh.loops:
    uv.data[loop.index].uv = texels[loop.vertex_index]
for polygon in mesh.polygons:
    polygon.use_smooth = True
jug = bpy.data.objects.new("Vellara ewer", mesh)
bpy.context.scene.collection.objects.link(jug)
print("Vellara ewer", len(mesh.vertices), len(mesh.polygons))
