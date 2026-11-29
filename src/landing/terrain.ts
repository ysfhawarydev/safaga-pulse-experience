const bounds = { west: 33.61, north: 26.99, east: 34.22, south: 26.52 };
const extent = [60.62, 52.06] as const;
type Vec = readonly [number, number, number];
type Camera = { eye: Vec; forward: Vec; right: Vec; up: Vec; fx: number; fy: number; shift: number };
type Scene = { draw: (progress: number, width: number, height: number) => Camera; dispose: () => void };

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const cross = (a: Vec, b: Vec): Vec =>
  [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const subtract = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const normalize = (v: Vec): Vec => {
  const length = Math.hypot(...v);
  return [v[0] / length, v[1] / length, v[2] / length];
};

export function smooth(from: number, to: number, progress: number) {
  const value = Math.min(1, Math.max(0, (progress - from) / (to - from)));
  return value * value * (3 - 2 * value);
}

function framing(progress: number, width: number, height: number, desert: boolean): Camera {
  const narrow = width <= 810;
  const travel = smooth(0, 1, progress);
  const dive = smooth(.06, .96, progress);
  const angle = (desert ? mix(115, 63, travel) : mix(151, 113, travel)) * Math.PI / 180;
  const target: Vec = desert ? [
    mix(-12, -19, travel), .85, mix(-2.8, 2.2, travel),
  ] : [
    mix(narrow ? 4.2 : 3.8, narrow ? .8 : -2.8, travel),
    0,
    mix(narrow ? -3.5 : -2.8, narrow ? -.3 : .7, travel),
  ];
  const distance = desert ? mix(21, 15, dive) : mix(narrow ? 13 : 16, narrow ? 21 : 24, dive);
  const altitude = desert ? mix(9.4, 4.5, dive) : mix(narrow ? 32 : 36, narrow ? 8.9 : 11.1, dive);
  const eye: Vec = [target[0] + Math.sin(angle) * distance, altitude, target[2] + Math.cos(angle) * distance];
  const forward = normalize(subtract(target, eye));
  const right = normalize(cross(forward, [0, 1, 0]));
  const up = cross(right, forward);
  const fov = (desert ? mix(narrow ? 57 : 47, narrow ? 49 : 38, dive) : mix(narrow ? 55 : 46, narrow ? 48 : 40, dive)) * Math.PI / 180;
  const fy = 1 / Math.tan(fov / 2);
  return { eye, forward, right, up, fy, fx: fy * height / width, shift: desert ? -.10 : narrow ? .12 : 0 };
}

export function geographicPoint(longitude: number, latitude: number, altitude = 0): Vec {
  return [
    ((longitude - bounds.west) / (bounds.east - bounds.west) - .5) * extent[0],
    altitude,
    ((bounds.north - latitude) / (bounds.north - bounds.south) - .5) * extent[1],
  ];
}

export function project(camera: Camera, point: Vec, width: number, height: number) {
  const delta = subtract(point, camera.eye);
  const depth = dot(delta, camera.forward);
  return {
    x: (1 + dot(delta, camera.right) * camera.fx / depth) * width / 2,
    y: (1 - dot(delta, camera.up) * camera.fy / depth - camera.shift) * height / 2,
    depth,
  };
}

// The model and label projection share the same local metric grid. North is -Z.
const vertex = `#version 300 es
precision highp float;
layout(location=0) in vec2 aUv;
uniform sampler2D uElevation;
uniform vec3 uEye, uRight, uUp, uForward;
uniform vec2 uFocal, uExtent;
uniform float uShift, uRelief;
out vec2 vUv;
out vec3 vWorld, vNormal;
out float vElevation;

float decode(ivec2 pixel) {
  vec3 channels = texelFetch(uElevation, pixel, 0).rgb;
  return (dot(channels.rg, vec2(65280., 255.)) - 32768.) * .0001;
}
float heightAt(vec2 uv) {
  ivec2 size = textureSize(uElevation, 0);
  vec2 p = clamp(uv, 0., 1.) * vec2(size - 1);
  ivec2 i = ivec2(floor(p));
  ivec2 j = min(i + 1, size - 1);
  vec2 f = fract(p);
  return mix(mix(decode(i), decode(ivec2(j.x, i.y)), f.x),
             mix(decode(ivec2(i.x, j.y)), decode(j), f.x), f.y);
}
void main() {
  vUv = aUv;
  vElevation = heightAt(aUv);
  vec2 stepUv = vec2(.0018, .0021);
  float x = (max(0., heightAt(aUv + vec2(stepUv.x, 0.))) -
             max(0., heightAt(aUv - vec2(stepUv.x, 0.)))) / (2. * stepUv.x * uExtent.x);
  float z = (max(0., heightAt(aUv + vec2(0., stepUv.y))) -
             max(0., heightAt(aUv - vec2(0., stepUv.y)))) / (2. * stepUv.y * uExtent.y);
  vNormal = normalize(vec3(-x * uRelief, 1., -z * uRelief));
  vec2 xy = (aUv - .5) * uExtent;
  vWorld = vec3(xy.x, max(0., vElevation) * uRelief, xy.y);
  vec3 delta = vWorld - uEye;
  float depth = dot(delta, uForward);
  gl_Position = vec4(dot(delta, uRight) * uFocal.x, dot(delta, uUp) * uFocal.y + uShift * depth,
                      depth * 1.00089 - .16007, depth);
}`;

const fragment = `#version 300 es
precision highp float;
uniform sampler2D uElevation, uColor;
uniform vec3 uEye;
uniform float uNatural, uDesert;
in vec2 vUv;
in vec3 vWorld, vNormal;
in float vElevation;
out vec4 fragColor;

float line(float field, float width) {
  float aa = max(fwidth(field), .001);
  float distanceToLine = abs(fract(field + .5) - .5);
  return (1. - smoothstep(aa * width, aa * (width + 1.1), distanceToLine))
    * (1. - smoothstep(.26, .75, aa));
}
float random(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715))));
}
void main() {
  vec3 normal = normalize(vNormal);
  vec3 view = normalize(uEye - vWorld);
  vec3 sun = normalize(mix(vec3(-.72, .68, -.47), vec3(.64, .29, -.66), uDesert));
  float sunlit = clamp(dot(normal, sun), 0., 1.);
  float slope = 1. - normal.y;
  vec3 satellite = texture(uColor, vUv).rgb;
  float landMask = texture(uElevation, vUv).b;
  float land = max(smoothstep(.32, .71, landMask), smoothstep(.008, .027, vElevation));
  float depth = max(0., -vElevation);
  float shelf = exp(-depth * 30.);
  // Sentinel color carries real coastal variation. The surface response and
  // ambient illumination are authored and the scene is not navigational.
  float shallows = smoothstep(.055, .27, satellite.g) * (1. - smoothstep(.23, .45, satellite.r));
  float coastal = clamp(shelf * (.15 + .85 * shallows) + shallows * .57, 0., 1.);
  vec3 ocean = mix(vec3(.036, .154, .203), vec3(.18, .61, .58), coastal);
  ocean = mix(ocean, vec3(.49, .78, .72), coastal * coastal * coastal * .51);
  vec3 surfaceNormal = normalize(vec3(.020 * sin(vWorld.x * 28. + vWorld.z * 41.),
                                      1., .015 * sin(vWorld.z * 27. - vWorld.x * 32.)));
  float glint = pow(max(0., dot(surfaceNormal, normalize(view + sun))), 32.);
  float grazing = pow(1. - max(0., dot(view, surfaceNormal)), 4.);
  ocean = mix(ocean, vec3(.47, .63, .64), grazing * .40) + glint * vec3(.18, .16, .10);
  float luminance = dot(satellite, vec3(.24, .67, .09));
  vec3 ground = mix(vec3(.32, .20, .134), vec3(.77, .607, .43), smoothstep(.15, .68, luminance));
  ground = mix(ground, satellite * vec3(1.16, 1.07, .95), .47);
  ground *= mix(.51, .47, uDesert) + mix(.78, 1.10, uDesert) * sunlit;
  ground += vec3(.030, .047, .059) * (1. - sunlit);
  vec3 natural = mix(ocean, ground, land);

  float contour = line(vElevation / .085, .12) * step(.019, vElevation);
  float indexContour = line(vElevation / .425, .44) * step(.021, vElevation);
  float soundings = line(depth / .075, .08) * smoothstep(.013, .05, depth);
  vec2 degreesFromOrigin = vUv * vec2(12.2, 9.4) + vec2(.2, .2);
  vec2 divisions = vec2(line(degreesFromOrigin.x, .14), line(degreesFromOrigin.y, .14));
  float grid = max(divisions.x, divisions.y);
  vec3 inland = mix(vec3(.106, .136, .134), vec3(.49, .384, .252), sunlit * .74 + luminance * .22);
  inland *= 1. - slope * .29;
  inland += contour * vec3(.22, .169, .104) + indexContour * vec3(.20, .149, .084);
  vec3 chartSea = mix(vec3(.040, .105, .139), vec3(.123, .294, .305), coastal * .82);
  chartSea += soundings * vec3(.034, .077, .083) * (.26 + .74 * shelf);
  vec3 chart = mix(chartSea, inland, land);
  float coastline = 1. - abs(landMask - .5) * 2.;
  chart += coastline * vec3(.16, .18, .145);
  chart += grid * vec3(.078, .10, .092) * (1. - land * .35);

  vec3 color = mix(chart, natural, uNatural);
  float distance = length(uEye - vWorld);
  float fog = (1. - exp(-distance * .020)) * smoothstep(13., 65., distance);
  vec3 haze = mix(mix(vec3(.091, .145, .163), vec3(.53, .60, .59), uNatural), vec3(.77,.58,.43), uDesert);
  color = mix(color, haze, fog * mix(.21, .83, uNatural));
  color += (random(gl_FragCoord.xy) - .5) * .014;
  float edge = min(min(vUv.x, 1. - vUv.x), min(vUv.y, 1. - vUv.y));
  float edgeWidth = mix(mix(.085, .21, uNatural * smoothstep(22., 46., distance)),.088,uDesert);
  float coverage = smoothstep(0., edgeWidth, edge);
  fragColor = vec4(color * coverage, coverage);
}`;

function shader(gl: WebGL2RenderingContext, type: number, source: string) {
  const result = gl.createShader(type)!;
  gl.shaderSource(result, source);
  gl.compileShader(result);
  if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(result);
    gl.deleteShader(result);
    throw new Error(message ?? 'Could not compile the terrain shader');
  }
  return result;
}

function loadImage(path: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`Could not load ${path}`));
    image.src = path;
  });
}

export async function loadTerrain() {
  return Promise.all([loadImage('/expedition/elevation.png'), loadImage('/expedition/sentinel.webp')]);
}

export function createTerrain(gl: WebGL2RenderingContext, assets: HTMLImageElement[], compact: boolean, mode: 'coast' | 'desert' = 'coast'): Scene {
  const resources: (() => void)[] = [];
  const dispose = () => { for (const release of resources.reverse()) release(); resources.length = 0; };
  try {
    const program = gl.createProgram()!;
    resources.push(() => gl.deleteProgram(program));
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const compiled = shader(gl, type, source);
      gl.attachShader(program, compiled);
      gl.deleteShader(compiled);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Terrain link failed');
    gl.useProgram(program);

    const uniforms = Object.fromEntries(
      ['uElevation', 'uColor', 'uEye', 'uRight', 'uUp', 'uForward', 'uFocal', 'uExtent', 'uShift', 'uRelief', 'uNatural', 'uDesert']
        .map(name => [name, gl.getUniformLocation(program, name)]),
    );
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    assets.forEach((image, unit) => {
      const texture = gl.createTexture()!;
      resources.push(() => gl.deleteTexture(texture));
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, unit === 0 ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
      if (unit === 1) gl.generateMipmap(gl.TEXTURE_2D);
    });
    gl.uniform1i(uniforms.uElevation, 0);
    gl.uniform1i(uniforms.uColor, 1);
    gl.uniform2f(uniforms.uExtent, ...extent);
    const desert = mode === 'desert';
    gl.uniform1f(uniforms.uDesert, Number(desert));

    const columns = compact ? 192 : 390;
    const rows = compact ? 164 : 334;
    const coordinates = new Float32Array((columns + 1) * (rows + 1) * 2);
    const triangles = new Uint32Array(columns * rows * 6);
    for (let y = 0; y <= rows; y++) {
      for (let x = 0; x <= columns; x++) {
        const i = y * (columns + 1) + x;
        coordinates[i * 2] = x / columns;
        coordinates[i * 2 + 1] = y / rows;
        if (x === columns || y === rows) continue;
        const below = i + columns + 1;
        triangles.set([i, below, i + 1, i + 1, below, below + 1], (y * columns + x) * 6);
      }
    }
    const mesh = gl.createVertexArray()!;
    resources.push(() => gl.deleteVertexArray(mesh));
    gl.bindVertexArray(mesh);
    for (const [target, data] of [[gl.ARRAY_BUFFER, coordinates], [gl.ELEMENT_ARRAY_BUFFER, triangles]] as const) {
      const buffer = gl.createBuffer()!;
      resources.push(() => gl.deleteBuffer(buffer));
      gl.bindBuffer(target, buffer);
      gl.bufferData(target, data, gl.STATIC_DRAW);
    }
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.DEPTH_TEST);

    return {
      draw(progress, width, height) {
        const camera = framing(progress, width, height, desert);
        const natural = desert ? 1 : smooth(.16, .94, progress);
        gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform3f(uniforms.uEye, ...camera.eye);
        gl.uniform3f(uniforms.uForward, ...camera.forward);
        gl.uniform3f(uniforms.uRight, ...camera.right);
        gl.uniform3f(uniforms.uUp, ...camera.up);
        gl.uniform2f(uniforms.uFocal, camera.fx, camera.fy);
        gl.uniform1f(uniforms.uShift, camera.shift);
        gl.uniform1f(uniforms.uNatural, natural);
        gl.uniform1f(uniforms.uRelief, desert ? mix(2.22, 2.61, progress) : mix(1.95, 2.4, natural));
        gl.drawElements(gl.TRIANGLES, triangles.length, gl.UNSIGNED_INT, 0);
        return camera;
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
