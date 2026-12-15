#!/usr/bin/env python3
"""Set two verified newspaper photographs on a single 4-bit ink plate."""

import argparse
import hashlib
import json
from pathlib import Path
import shutil
import subprocess


ROOT = Path(__file__).resolve().parents[2]
SOURCES = ROOT / 'art/vellara/press'
PLATE = ROOT / 'src/assets/props/vellara/press.r4'
REVISION = 'd7940d4419f68ee6704d0bef040bacdba608340e'
# Fit both crops at their actual physical aspect on a 181 x 118 mm clipping.
# Its UV window measures 460 x 390 texels. Share the same 348-row baseline.
CROPS = [('2339e273820e_1', 31, '1925-06-21', 400),
         ('f934faf1ef61_2', 0, '1933-11-03', 340)]
HEIGHT = 348


def screen(photo, row, date, width):
    card = json.loads((SOURCES / f'{photo}.json').read_text())
    raw = (SOURCES / f'{photo}.jpg').read_bytes()
    if (card['photo_id'] != photo or card['hf_row'] != row or card['date'] != date or
            card['dataset_revision'] != REVISION or card['rights_code'] != 'PDM-1.0' or
            card['rights'] != 'http://creativecommons.org/publicdomain/mark/1.0/' or
            hashlib.sha256(raw).hexdigest() != card['sha256']):
        raise ValueError(f'Check the source plate and public domain record for {photo}')
    ratio = (181 * width / 460) / (118 * HEIGHT / 390)
    if abs(ratio * card['crop_height'] / card['crop_width'] - 1) > .006:
        raise ValueError('The clipping would stretch the photograph')

    convert = shutil.which('magick') or shutil.which('convert')
    values = subprocess.check_output(
        [convert, 'jpeg:-', '-colorspace', 'Gray', '-filter', 'Lanczos',
         '-resize', f'{width}x{HEIGHT}!', '-depth', '8', 'gray:-'], input=raw)
    if len(values) != width * HEIGHT:
        raise ValueError(f'Unexpected decode for {photo}')
    # Retain the historic halftone. Carry only the quantisation remainder
    # along each scanline. Each nibble stores uncovered paper, high one first.
    packed = bytearray()
    for y in range(HEIGHT):
        error = 0
        for x in range(0, width, 2):
            pos = y * width + x
            bright, error = divmod(values[pos] + error, 17)
            dark, error = divmod(values[pos + 1] + error, 17)
            packed.append((bright << 4) | dark)
    return packed


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bake', action='store_true', help='update the plate after verifying rights and crops')
    args = parser.parse_args()
    plate = b''.join(screen(*crop) for crop in CROPS)
    if args.bake:
        PLATE.write_bytes(plate)
    if PLATE.read_bytes() != plate:
        raise SystemExit('Newspaper plate mismatch. Check the decoder and rebuild with --bake.')
    print(f'{len(CROPS)} archive photographs, {len(plate)} plate bytes, {hashlib.sha256(plate).hexdigest()}')
