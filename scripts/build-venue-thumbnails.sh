#!/usr/bin/env bash
set -euo pipefail
# Supply an inspected source JPEG with the same basename as the manifest marker.
source_jpeg=$1
marker=$2
[[ $marker =~ ^[a-z0-9]+(-[a-z0-9]+)*$ ]]
for width in 128 256; do
  height=$((width * 11 / 16))
  magick "$source_jpeg" -auto-orient -strip -resize "${width}x${height}^" \
    -gravity center -extent "${width}x${height}" -quality 83 "public/photos/atlas/$marker-$width.webp"
done
