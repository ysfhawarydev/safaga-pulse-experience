export const chapterIds = ['surface', 'shore', 'reef', 'activities', 'stays', 'intelligence', 'atlas', 'ending'] as const;
export const chapterPhases = [0, 1, 2, 4, 5, 6, 7, 8] as const;
export const shoreline = [33.96097, 26.76477] as const;
export const bounds = { west: 33.61, north: 26.99, east: 34.22, south: 26.52 };
export const extent = [60.62, 52.06] as const;
export type Vec = readonly [number, number, number];
export type Camera = { eye: Vec; forward: Vec; right: Vec; up: Vec; fx: number; fy: number; shiftX: number; shiftY: number };

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (value: number) => Math.min(1, Math.max(0, value));
export function smooth(from: number, to: number, value: number) {
  const t = clamp((value - from) / (to - from));
  return t * t * (3 - 2 * t);
}

export function scrollPhase(scrollY: number, anchors: readonly number[]) {
  const next = anchors.findIndex(anchor => anchor > scrollY);
  if (next === -1) return chapterPhases[chapterPhases.length - 1];
  if (next === 0) return 0;
  return mix(chapterPhases[next - 1], chapterPhases[next],
    clamp((scrollY - anchors[next - 1]) / (anchors[next] - anchors[next - 1])));
}

const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0],
];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const subtract = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const normalize = (v: Vec): Vec => {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
};

export function geographicPoint(longitude: number, latitude: number, altitude = 0): Vec {
  return [
    ((longitude - bounds.west) / (bounds.east - bounds.west) - .5) * extent[0],
    altitude, ((bounds.north - latitude) / (bounds.north - bounds.south) - .5) * extent[1],
  ];
}

export function project(camera: Camera, point: Vec, width: number, height: number) {
  const delta = subtract(point, camera.eye);
  const depth = dot(delta, camera.forward);
  return {
    x: (1 + dot(delta, camera.right) * camera.fx / depth + camera.shiftX) * width / 2,
    y: (1 - dot(delta, camera.up) * camera.fy / depth - camera.shiftY) * height / 2,
    depth,
  };
}

const coastPoint = geographicPoint(...shoreline);
// Survey position west/north of the coastal datum, azimuth, altitude, setback and vertical FOV.
const keys = [
  [0,     0,   1, 105,  2.5, 22,   48],
  [.46,   0,   2, 114,  6.8, 23,   47],
  [1,     0,   2, 131, 23.5, 14,   45],
  [1.49,  0,   1, 119, 12.0, 17,   44],
  [1.86,  0,   0, 105,  4.0, 9.8,  52],
  [2.19,  0,   0, 102,  3.0, 7.4,  54],
  [2.53, -1,   0, 103,  4.0, 10,   50],
  [2.78, -2,   0, 104,  5.3, 16,   47],
  [3.1,  -8,  -1, 108,  9.5, 21,   48],
  [3.32, -6,  -1, 120, 14.0, 20,   51],
  [3.8,   0,  -4,   0, 38.0, 0,    47],
  [4.2,   0,  -4,   0, 32.0, 0,    47],
  [5.1,   0,  -4,   0, 36.0, 0,    47],
  [6.17,  0,  -4,   0, 29.0, 0,    47],
  [7.18,  0,  -4,   0, 44.0, 0,    47],
  [8,     0,  -4,   0, 36.0, 0,    47],
] as const;

export function shotAt(phase: number) {
  const index = Math.max(1, keys.findIndex(key => key[0] > phase));
  const pastLast = phase >= keys[keys.length - 1][0];
  const a = keys[pastLast ? keys.length - 2 : index - 1];
  const b = keys[pastLast ? keys.length - 1 : index];
  const fraction = smooth(a[0], b[0], phase);
  const [, x, z, angle, altitude, distance, fov] = a.map((v, i) => mix(v, b[i], fraction));
  return { x, z, angle, altitude, distance, fov };
}

export function frameAt(phase: number, width: number, height: number, rtl = false, centered = false) {
  const { x, z, angle, altitude, distance, fov } = shotAt(phase);
  const radians = angle * Math.PI / 180;
  const target: Vec = [coastPoint[0] + x, 0, coastPoint[2] + z];
  const eye: Vec = [target[0] + Math.sin(radians) * distance, altitude, target[2] + Math.cos(radians) * distance];
  const forward = normalize(subtract(target, eye));
  const right = distance < .0001 ? [1, 0, 0] as const : normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const fy = 1 / Math.tan(fov * Math.PI / 360);
  const fx = fy * height / width;
  const mobile = smooth(.68, 1.29, width / height);
  const horizontal = mix(.54, rtl ? .38 : .66, mobile);
  const inland = smooth(2.76, 3.09, phase) * (1 - smooth(3.23, 3.67, phase));
  const vertical = mix(.34, .48, mobile) + mix(.055, .17, mobile) * inland;
  const anchorX = centered ? .5 : mix(.5, horizontal, smooth(.02, .85, phase));
  const anchorY = centered ? .5 : mix(.5, vertical, smooth(.1, .91, phase));
  const offset = subtract(coastPoint, eye);
  const depth = dot(offset, forward);
  const camera: Camera = { eye, forward, right, up, fx, fy,
    shiftX: 2 * anchorX - 1 - dot(offset, right) * fx / depth,
    shiftY: 1 - 2 * anchorY - dot(offset, up) * fy / depth,
  };
  const terrain = {
    camera,
    natural: 1 - .8 * smooth(.8, 1.14, phase) * (1 - smooth(1.16, 1.65, phase))
      - .82 * smooth(3.28, 3.80, phase),
    desert: smooth(2.64, 3.03, phase) * (1 - smooth(3.38, 3.82, phase)),
    relief: mix(2.35, .0, smooth(3.28, 3.80, phase)),
  };
  return { anchorX, anchorY, terrain };
}
export type TerrainFrame = ReturnType<typeof frameAt>['terrain'];
