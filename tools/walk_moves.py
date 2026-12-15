"""Old Town. Feed one row per 1/24 s walk frame, press visit before movement."""
from math import radians


def moves():
    """Yield a destination key, held movement key, and locked mouse deltas.

    Each four-second shot starts with a real visit. Movement spans include
    the first frame but exclude the end. The two look columns are cumulative
    right and down angles in degrees, relative to that visit's default gaze.
    """
    shots = (
        # Fountain Square. The tile compass leads up to the clock face.
        ('4', ((5, 37, 'w'), (43, 54, 'd')),
         ((0, 0, 0), (37, 0, 15), (58, -6, 12), (95, 3, -10))),
        # West Market. Approach the scales and follow the polished pans.
        ('8', ((5, 22, 'w'), (43, 52, 'd')),
         ((0, 0, 0), (30, -9, 10), (56, -23, 11), (95, -33, 6))),
        # Upstairs. Check the rug underfoot and lift back to the bed.
        ('5', ((25, 36, 'w'),),
         ((0, 0, 0), (23, 6, 11), (48, 10, 46), (95, -10, 1))),
        # Chart shelf. Turn right past the window and step up to the gears.
        ('3', ((81, 90, 'w'),),
         ((0, 0, 0), (9, 1, 2), (86, 180, 0), (95, 180, 0))),
        # Opposite arcade. Cross the axis and settle on the sunlit square.
        ('9', ((4, 20, 'a'), (31, 54, 'w')),
         ((0, 0, 0), (25, 8, -7), (57, 12, 12), (95, 8, 0))),
    )
    for visit, spans, marks in shots:
        previous = (0, 0)
        segment = 0
        for frame in range(96):
            if frame > marks[segment + 1][0]:
                segment += 1
            (a, x0, y0), (b, x1, y1) = marks[segment:segment + 2]
            t = (frame - a) / (b - a)
            u = t * t * (3 - 2 * t)
            # Quantise the cumulative mouse path, never individual deltas.
            # Chromium dispatches movementX and movementY as integers.
            x = round(radians(x0 + u * (x1 - x0)) / .0022)
            y = round(radians(y0 + u * (y1 - y0)) / .0022)
            held = next((key for start, end, key in spans if start <= frame < end), '')
            yield visit if frame == 0 else None, held, float(x - previous[0]), float(y - previous[1])
            previous = x, y
