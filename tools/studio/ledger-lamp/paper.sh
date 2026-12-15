#!/bin/sh
# Pack the ledger spread and cook the cover contact sheet and distemper.
set -eu
test "$#" = 4 || { echo 'Expected left and right pages followed by the cover sheet and distemper' >&2; exit 1; }
cdroot=$(dirname "$0")/../../..
for src in "$@"; do
  test "$(magick identify -format '%[fx:w==h&&w>=1024]' "$src")" = 1 || {
    echo "Expected a square master at least 1024 pixels across" >&2; exit 1;
  }
done
magick "$1" "$2" -colorspace sRGB -alpha off -strip -resize 1024x1024 +append \
  -define webp:method=6 -quality 92 "$cdroot/src/assets/props/vellara/accounts.webp"
magick "$3" -colorspace sRGB -alpha off -strip -resize 1024x1024 \
  -define webp:method=6 -quality 94 "$cdroot/src/assets/props/vellara/bookseller.webp"
magick "$4" -colorspace sRGB -alpha off -strip -resize 1024x1024 \
  -define webp:method=6 -quality 94 "$cdroot/src/assets/props/vellara/distemper.webp"
