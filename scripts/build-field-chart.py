"""Derive the small landing chart and distant ridge from existing expedition data."""
from pathlib import Path
import json
import math
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parents[1]
output = root / 'public/expedition'
source = json.loads((root / 'src/atlas/coastal-preview.geojson').read_text())
y_scale = 1300 / math.cos(math.radians(26.8))


def project(lng, lat):
    return (lng - 33.70) * 1300, (26.94 - lat) * y_scale


def path(points, close=False):
    return ''.join(
        f'{("M" if index == 0 else "L")}{x:.1f} {y:.1f}'
        for index, (x, y) in enumerate(project(*point) for point in points)
    ) + ('Z' if close else '')


water = []
roads = []
for feature in source['features']:
    geometry = feature['geometry']
    coordinates = geometry['coordinates']
    if geometry['type'] == 'Polygon':
        water.append(''.join(path(ring, True) for ring in coordinates))
    else:
        lines = [coordinates] if geometry['type'] == 'LineString' else coordinates
        roads.extend(path(line) for line in lines if any(
            33.68 < lng < 34.17 and 26.49 < lat < 26.95 for lng, lat in line
        ))

elevation = np.asarray(Image.open(output / 'elevation.png').convert('RGB'), dtype=np.int32)
height = (elevation[:, :, 0] * 256 + elevation[:, :, 1] - 32768) / 10

# Draw interpolated contour segments directly in the chart projection.
step = 9
sample = height[::step, ::step]
contours = []
for level in range(120, 950, 110):
    for y in range(sample.shape[0] - 1):
        for x in range(sample.shape[1] - 1):
            corners = [(x, y), (x + 1, y), (x + 1, y + 1), (x, y + 1)]
            values = [sample[b, a] for a, b in corners]
            if not min(values) < level <= max(values):
                continue
            crossings = []
            for i, (a, b) in enumerate(corners):
                j = (i + 1) % 4
                if (values[i] < level) == (values[j] < level):
                    continue
                fraction = (level - values[i]) / (values[j] - values[i])
                c, d = corners[j]
                u = (a + fraction * (c - a)) * step / (height.shape[1] - 1)
                v = (b + fraction * (d - b)) * step / (height.shape[0] - 1)
                crossings.append((33.61 + .61 * u, 26.99 - .47 * v))
            for index in range(0, len(crossings) - 1, 2):
                contours.append(path(crossings[index:index + 2]))

(output / 'field-chart.svg').write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 630">'
    '<rect width="600" height="630" fill="#e5d7bb"/>'
    f'<path d="{"".join(contours)}" fill="none" stroke="#877747" stroke-opacity=".42" stroke-width=".55"/>'
    + ''.join(f'<path d="{shape}" fill="#9dbbb2" stroke="#315959" stroke-width="1" fill-rule="evenodd"/>' for shape in water)
    + f'<path d="{"".join(roads)}" fill="none" stroke="#78694a" stroke-width=".75" stroke-opacity=".65"/></svg>\n'
)

# Horizontal angular skyline from offshore, westward over Safaga. The shader
# uses the normalized profile as an artistic horizon, with no survey claims.
rays = []
for angle in np.linspace(math.radians(-53), math.radians(53), 512):
    near = far = 0
    for distance in np.linspace(1.8, 37, 270):
        lng = 34.011 - distance * math.cos(angle) / 99.5
        lat = 26.754 + distance * math.sin(angle) / 111
        u = round((lng - 33.61) / .61 * (height.shape[1] - 1))
        v = round((26.99 - lat) / .47 * (height.shape[0] - 1))
        if 0 <= u < height.shape[1] and 0 <= v < height.shape[0]:
            slope = height[v, u] / (distance * 1000)
            if distance <= 18:
                near = max(near, slope)
            else:
                far = max(far, slope)
    rays.append((round(min(1, near / .085) * 255), round(min(1, far / .085) * 255), 0))
ridge = Image.new('RGB', (512, 1))
ridge.putdata(rays)
ridge.save(output / 'ridge-profile.png', optimize=True)
