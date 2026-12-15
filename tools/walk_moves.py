"""Old Town. Feed one row per 1/24 s walk frame, press visit before movement."""
from math import radians


def moves(route="original"):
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
    if route == 'daylight':
        shots = (
            # West Gate. Move out under the hanging signs, then up to the gables.
            ('G', ((6, 70, 'w'),),
             ((0, 0, 0), (34, -5, 4), (65, 9, -6), (95, 0, -4))),
            # La Fonte. Track the washstand and settle above the two pitchers.
            ('F', ((5, 40, 'w'), (47, 54, 'd')),
             ((0, 0, 0), (32, 2, 6), (61, -20, 24), (95, -31, 28))),
            # Bookshop. Cross the runner, turn towards the lamp and open ledger.
            ('B', ((4, 82, 'w'),),
             ((0, 0, 0), (20, -8, 1), (46, -11, 5), (67, -25, 10), (83, -55, 22), (95, -69, 31))),
            # East Bakers’ Row. Pass the stairs, then turn toward the fresh loaves.
            ('H', ((3, 81, 'w'),),
             ((0, 0, 0), (22, -5, -2), (49, -3, -2), (78, 29.7, 3.5), (88, 29.7, 5.5), (95, 29.7, 5.5))),
            # Fountain Square. Read the tile bed from the edge of the basin.
            ('4', ((3, 20, 'a'), (22, 84, 'w')),
             ((0, 0, 0), (33, 3, 6), (62, 9, 16), (95, 18, 39))),
        )
    elif route == 'deliveries':
        shots = (
            # Tree bed. Pass the sunlit sage, then follow the rim of the basin.
            ('0', ((3, 16, 'w'), (33, 47, 'd'), (59, 80, 'w')),
             ((0, 0, 0), (23, 7, -9), (55, 18, -8), (95, 37, -20))),
            # Fruit market. Follow the paper into the crate, then turn back to the counter.
            ('K', ((5, 20, 'w'), (43, 50, 'd')),
             ((0, 0, -8), (24, 0, 30), (38, -4, 32), (55, -55, 28), (95, -151, -31))),
            # Bread trough. Move to the short end to pick up the folds.
            ('L', ((5, 21, 'w'), (46, 54, 'a')),
             ((0, 0, -4), (24, -3, 30), (42, 0, 34), (59, 51, 31), (95, 119, -24))),
            # Wine Street. From the door to the news clipping, then up to the weave.
            ('J', ((4, 26, 'w'), (41, 45, 'a')),
             ((0, 40, -10), (27, -20, 28), (40, -22, 32), (59, -19, 42), (95, -1, 27))),
            # Far arcade. Step out towards the square and finish on the skyline.
            ('9', ((3, 24, 'd'), (25, 79, 'w')),
             ((0, 0, 0), (30, -6, 5), (65, -13, 9), (95, -23, -9))),
        )
    elif route != 'original':
        raise ValueError('Unknown camera route')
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
