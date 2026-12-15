# Original GeoFunc modelling program. Lengths are metres. Local +Z faces the street.
def wheel(spokes):
    outer_radius = 0.4
    tyre = 0.030
    rim = 0.036
    seat = outer_radius - tyre - rim
    root = 0.060
    parts = [
        gf.torus(outer_radius - tyre, tyre, segments=28, rings=8, tag="tyre"),
        gf.torus(seat, rim, segments=28, rings=8, tag="rim"),
    ]
    for i in range(spokes):
        a = 2 * math.pi * i / spokes
        mid = (root + seat) / 2
        parts.append(gf.box((seat - root, 0.032, 0.032),
                            at=(mid * math.cos(a), mid * math.sin(a), 0),
                            rotation=(0, 0, a), tag="spoke"))
    # The front flat of the cap is 78.5 mm beyond the axle centre.
    for name, radius, length, z, sides in (
        ("hub", 0.091, 0.093, 0, 14),
        ("collar", 0.094, 0.025, 0.044, 14),
        ("cap", 0.046, 0.031, 0.063, 6),
    ):
        parts.append(gf.cylinder(radius, length, at=(0, 0, z), segments=sides, tag=name))
    return gf.assembly(parts)


def geometry():
    return wheel(12)
