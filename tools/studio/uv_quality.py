"""Measure a single UV atlas without Blender or third-party geometry packages.

Positions are in metres. Utilization is the union area inside the unit tile.
Overlap counts cover the whole UV plane. Negative UV winding is reported
relative to the supplied triangle order. Stretch uses normalized UV units,
so the comparison assumes square texels on a square atlas.
"""
from collections import defaultdict
from fractions import Fraction
from math import cos, dist, fsum, hypot, isfinite, radians


CREASE_DEGREES = 45


def _side(a, b, p):
    return (b[0]-a[0])*(p[1]-a[1]) - (b[1]-a[1])*(p[0]-a[0])


def _edges(points):
    return zip(points, points[1:] + points[:1])


def _separated(a, b):
    # Both triangles are counterclockwise. An exterior half-plane containing
    # every vertex of b separates the interiors, even along a shared edge.
    return any(all(_side(p, q, r) <= 0 for r in b) for p, q in _edges(a))


def _split(poly, a, b):
    """Split a convex polygon, retaining exact coordinates at crossings."""
    inside, outside = [], []
    p = poly[-1]
    d = _side(a, b, p)
    for q in poly:
        e = _side(a, b, q)
        if d*e < 0:
            t = Fraction(d, d-e)
            cut = (p[0]+t*(q[0]-p[0]), p[1]+t*(q[1]-p[1]))
            inside.append(cut)
            outside.append(cut)
        if e >= 0:
            inside.append(q)
        if e <= 0:
            outside.append(q)
        p, d = q, e
    return inside, outside


def _subtract(poly, triangle):
    # Emit the exterior of each half-plane only once. The final interior
    # is already covered by an earlier triangle, including triple overlaps.
    for a, b in _edges(triangle):
        poly, outside = _split(poly, a, b)
        if len(outside) >= 3:
            yield outside
        if len(poly) < 3:
            break


def _coverage(faces, scale):
    tile = ((0, 0), (scale, 0), (scale, scale), (0, scale))
    active, areas, touched = [], [], set()
    pairs = 0
    # Sweep along U, discard expired boxes and reject disjoint V intervals
    # before testing triangle axes. Most charts need no polygon clipping.
    for left, right, low, high, index, tri in sorted(faces):
        active = [entry for entry in active if entry[0] > left]
        poly = tri
        if left < 0 or right > scale or low < 0 or high > scale:
            for a, b in _edges(tile):
                poly, _ = _split(poly, a, b)
                if len(poly) < 3:
                    break
        parts = [poly] if len(poly) >= 3 else []
        for _, bottom, top, other, earlier in active:
            if low >= top or bottom >= high:
                continue
            if _separated(tri, earlier) or _separated(earlier, tri):
                continue
            pairs += 1
            touched.update((index, other))
            parts = [piece for p in parts for piece in _subtract(p, earlier)]
        active.append((right, low, high, index, tri))
        for p in parts:
            twice = sum(a[0]*b[1] - b[0]*a[1] for a, b in _edges(p))
            areas.append(twice / (2*scale*scale))
    return dict(overlapPairs=pairs, overlappingFaces=len(touched), utilization=min(1., fsum(areas)))


def _dot(a, b):
    return sum(x*y for x, y in zip(a, b))


def _delta(a, b):
    return tuple(x-y for x, y in zip(a, b))


def _stretch(e, f, tex, det, area2):
    """Condition number of dP/dUV, invariant to rotation and uniform scale."""
    du, dv = _delta(tex[1], tex[0])
    su, sv = _delta(tex[2], tex[0])
    # Normalize on the exact grid before converting to floats. A tiny
    # island can be well conditioned even if its area underflows a float.
    size = max(abs(du), abs(dv), abs(su), abs(sv))
    du, dv, su, sv = (x/size for x in (du, dv, su, sv))
    area_product = area2 * (abs(det)/(size*size))
    # The common inverse UV determinant cancels in the ratio. Compute
    # sigma_max² / (sigma_max * sigma_min) to avoid subtracting near equals.
    u = tuple(x*sv-y*dv for x, y in zip(e, f))
    v = tuple(y*du-x*su for x, y in zip(e, f))
    a, b, c = _dot(u, u), _dot(u, v), _dot(v, v)
    return max(1., (a + c + hypot(a-c, 2*b)) / (2*area_product))


def _seams(edges):
    smooth, creased, boundary = [], [], []
    nonmanifold = 0
    cutoff = cos(radians(CREASE_DEGREES))
    for (a, b), incident in edges.items():
        length = dist(a, b)
        if len(incident) == 1:
            boundary.append(length)
        elif len(incident) > 2:
            nonmanifold += 1
        else:
            (first, n), (second, m) = incident
            if first != second:
                # Orient both incident normals along the same directed edge.
                # A flat pair therefore has opposite normals, even if one
                # face was exported with reversed winding.
                (creased if -_dot(n, m) <= cutoff else smooth).append(length)
    return dict(seamLengthM=fsum(smooth+creased), smoothSeamLengthM=fsum(smooth),
                creasedSeamLengthM=fsum(creased), creaseAngleDegrees=CREASE_DEGREES,
                boundaryLengthM=fsum(boundary), nonManifoldEdges=nonmanifold)


def measure(positions, uv, indices):
    """Return JSON-ready metrics for xyz and uv streams and flat triangle indices.

    Weld exactly coincident 3D positions for seam accounting. Boundaries and
    non-manifold edges are separate. The crease proxy uses adjacent geometric
    normals. Stretch excludes collapsed faces and is null if none are usable.
    """
    if len(positions) != len(uv) or len(indices) % 3:
        raise ValueError('Expected matching vertex streams and complete triangles')
    for stream, size in ((positions, 3), (uv, 2)):
        if any(len(v) != size or not all(map(isfinite, v)) for v in stream):
            raise ValueError('Invalid vertex coordinate')
    if any(type(i) is not int or not 0 <= i < len(positions) for i in indices):
        raise ValueError('Invalid triangle index')

    xyz = [tuple(p) for p in positions]
    # Binary floats are dyadic rationals. Put every UV on a common integer
    # grid for exact orientation tests without a scale-dependent epsilon.
    ratios = [tuple(v.as_integer_ratio() for v in p) for p in uv]
    scale = max((d for point in ratios for _, d in point), default=1)
    grid = [tuple(n*(scale//d) for n, d in point) for point in ratios]
    outside = [any(x < 0 or x > scale for x in p) for p in grid]
    edges = defaultdict(list)
    samples, faces, surface = [], [], []
    inverted = bad_uv = bad_xyz = beyond = uv_area = 0
    for i in range(0, len(indices), 3):
        ids = indices[i:i+3]
        triangle = tuple(grid[k] for k in ids)
        det = _side(*triangle)
        beyond += any(outside[k] for k in ids)
        inverted += det < 0
        if det:
            us, vs = zip(*triangle)
            ccw = triangle if det > 0 else triangle[::-1]
            faces.append((min(us), max(us), min(vs), max(vs), i//3, ccw))
            uv_area += abs(det)
        else:
            bad_uv += 1

        a, b, c = (xyz[k] for k in ids)
        e, f = _delta(b, a), _delta(c, a)
        normal = (e[1]*f[2]-e[2]*f[1], e[2]*f[0]-e[0]*f[2], e[0]*f[1]-e[1]*f[0])
        area2 = hypot(*normal)
        if not area2:
            bad_xyz += 1
            continue
        surface.append(area2*.5)
        if det:
            ratio = _stretch(e, f, triangle, det, area2)
            samples.append((ratio, area2*.5))
        for j, k in _edges(ids):
            direction = 1 if xyz[j] < xyz[k] else -1
            if direction < 0:
                j, k = k, j
            unit = tuple(direction*x/area2 for x in normal)
            edges[xyz[j], xyz[k]].append(((grid[j], grid[k]), unit))

    mean = p95 = peak = None
    if samples:
        samples.sort()
        total = fsum(area for _, area in samples)
        mean = fsum(ratio*area for ratio, area in samples)/total
        peak = samples[-1][0]
        cumulative = 0.
        for ratio, area in samples:
            cumulative += area
            if cumulative >= .95*total:
                p95 = ratio
                break
    return dict(triangles=len(indices)//3, outOfBoundsVertices=sum(outside),
                outOfBoundsFaces=beyond, degenerateUVFaces=bad_uv, degenerate3DFaces=bad_xyz,
                invertedFaces=inverted, surfaceAreaM2=fsum(surface), uvArea=uv_area/(2*scale*scale),
                stretchMean=mean, stretchP95=p95, stretchMax=peak,
                **_coverage(faces, scale), **_seams(edges))
