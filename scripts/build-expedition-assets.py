"""Bake the landing-only elevation grid and color mosaic. See docs/EXPEDITION_OPENING.md."""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

WEST, SOUTH, EAST, NORTH = 33.61, 26.52, 34.22, 26.99
ZOOM = 12
SIZE = 768, 656
IMAGERY_SIZE = 1776, 1536
ROOT = Path(__file__).resolve().parents[1]
SCENES = [
    'https://sentinel-cogs.s3.us-west-2.amazonaws.com/sentinel-s2-l2a-cogs/36/R/'
    + f'{tile}/2025/11/S2B_36R{tile}_20251110_0_L2A/TCI.tif'
    for tile in ('WQ', 'XQ')
]


def mercator(lon, lat):
    span = 256 * 2**ZOOM
    x = (lon + 180) / 360 * span
    y = (1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) * .5 * span
    return x, y


def elevation(tiles):
    x, y = mercator(np.linspace(WEST, EAST, SIZE[0]), np.linspace(NORTH, SOUTH, SIZE[1]))
    left, top = int(x[0]) // 256, int(y[0]) // 256
    right, bottom = int(x[-1]) // 256, int(y[-1]) // 256
    mosaic = np.empty(((bottom - top + 1) * 256, (right - left + 1) * 256), dtype=np.float32)
    for ty in range(top, bottom + 1):
        for tx in range(left, right + 1):
            path = tiles / f'{tx}-{ty}.png'
            with Image.open(path) as image:
                rgb = np.asarray(image.convert('RGB')).astype(np.float32)
            row, col = (ty - top) * 256, (tx - left) * 256
            mosaic[row:row + 256, col:col + 256] = rgb[:, :, 0] * 256 + rgb[:, :, 1] + rgb[:, :, 2] / 256 - 32768

    # Terrarium pixel centers are half a pixel inside the Web Mercator tile grid.
    x, y = x - left * 256 - .5, y - top * 256 - .5
    ix, iy = x.astype(int), y.astype(int)
    fx, fy = x - ix, (y - iy)[:, None]
    low = mosaic[iy[:, None], ix] * (1 - fx) + mosaic[iy[:, None], ix + 1] * fx
    high = mosaic[(iy + 1)[:, None], ix] * (1 - fx) + mosaic[(iy + 1)[:, None], ix + 1] * fx
    return low * (1 - fy) + high * fy


def color_mosaic(output, urls):
    import rasterio
    from rasterio.transform import from_bounds
    from rasterio.warp import Resampling, reproject

    width, height = IMAGERY_SIZE
    grid = from_bounds(WEST, SOUTH, EAST, NORTH, width, height)
    merged = np.zeros((3, height, width), dtype=np.uint8)
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_TIMEOUT='12', CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif'):
        for url in urls:
            with rasterio.open(url, overview_level=1) as scene:
                for channel in range(3):
                    reproject(rasterio.band(scene, channel + 1), merged[channel],
                              dst_transform=grid, dst_crs='EPSG:4326', src_nodata=0,
                              dst_nodata=0, init_dest_nodata=False, resampling=Resampling.bilinear)
    if np.any(np.max(merged, axis=0) == 0):
        raise RuntimeError('Sentinel mosaic contains uncovered pixels')
    Image.fromarray(merged.transpose(1, 2, 0)).save(output, quality=84, method=6)


def coast_mask():
    # The atlas's licensed cartographic shoreline distinguishes tidal/coastal pixels
    # that the elevation mosaic can report at or below mean sea level.
    data = json.loads((ROOT / 'src/atlas/coastal-preview.geojson').read_text())
    mask = Image.new('L', SIZE, 255)
    draw = ImageDraw.Draw(mask)
    for feature in data['features']:
        if feature['properties'].get('layer') != 'water':
            continue
        geometry = feature['geometry']
        polygons = geometry['coordinates'] if geometry['type'] == 'MultiPolygon' else [geometry['coordinates']]
        for rings in polygons:
            for index, ring in enumerate(rings):
                points = [((lon - WEST) / (EAST - WEST) * (SIZE[0] - 1),
                           (NORTH - lat) / (NORTH - SOUTH) * (SIZE[1] - 1)) for lon, lat in ring]
                draw.polygon(points, fill=0 if index == 0 else 255)
    return np.asarray(mask)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('terrarium_tiles', type=Path)
    parser.add_argument('--scene', nargs=2, default=SCENES, metavar=('WEST_TCI', 'EAST_TCI'))
    args = parser.parse_args()
    output = ROOT / 'public/expedition'
    output.mkdir(exist_ok=True)
    meters = elevation(args.terrarium_tiles)
    # Store signed decimeters across two channels, retaining below-sea-level samples.
    packed = np.clip(np.round(meters * 10) + 32768, 0, 65535).astype(np.uint16)
    rgb = np.stack((packed >> 8, packed & 255, coast_mask()), axis=2).astype(np.uint8)
    Image.fromarray(rgb).save(output / 'elevation.png', optimize=True)
    color_mosaic(output / 'sentinel.webp', args.scene)


if __name__ == '__main__':
    main()
