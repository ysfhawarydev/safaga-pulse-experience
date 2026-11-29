const vertex = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`;

const common = `#version 300 es
precision highp float;
uniform vec2 uSize, uPointer;
uniform float uTime, uProgress, uPulse, uAspect, uHorizon;
uniform sampler2D uTexture;
out vec4 color;

float hash(vec2 p) {
  return fract(52.9829189 * fract(dot(p, vec2(.06711056,.00583715))));
}
float noise(vec2 p) {
  vec2 f = fract(p), i = floor(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
float cloud(vec2 p) {
  float n = 0.;
  float w = .54;
  for (int i = 0; i < 5; i++) {
    n += noise(p) * w;
    p = mat2(1.72,.92,-.92,1.72)*p + vec2(3.1,7.4);
    w *= .48;
  }
  return n;
}
`;

const surface = `
vec3 sky(vec3 ray, vec3 sun) {
  float elevation = max(0., ray.y);
  float facing = max(0., dot(ray,sun));
  vec3 tint = mix(vec3(.49,.54,.49), vec3(.066,.19,.234), smoothstep(-.015,.62,elevation));
  tint += vec3(.17,.078,.016) * pow(facing,7.) * exp(-elevation * 2.7);
  vec2 uv = ray.xz / max(.16, ray.y+.22);
  float bands = cloud(uv * vec2(2.4,5.1) + vec2(22.3,-4.4) + uTime * .004);
  float veil = smoothstep(.45,.72,bands) * smoothstep(.015,.105,elevation);
  tint *= 1. - veil * .40;
  tint += veil * pow(facing,8.) * vec3(.19,.13,.085);
  tint += vec3(.30,.21,.134)*pow(facing,52.) + vec3(.38,.29,.167)*pow(facing,300.);
  tint += vec3(.9,.69,.42) * smoothstep(.99955,.99973,facing);
  return tint;
}
vec2 ridge(float x) {
  return texture(uTexture, vec2(clamp(x,0.,1.),.5)).rg;
}
vec2 slope(vec2 p, float time, float distance) {
  vec2 derivative = vec2(0.);
  float f = .9;
  float a = .089;
  vec2 dir = vec2(.73,.68);
  for (int i = 0; i < 9; i++) {
    float phase = dot(p,dir)*f + time * sqrt(f)*1.45;
    float weight = 1. - smoothstep(36.,145.,distance*f*.18);
    derivative += cos(phase + .26*sin(phase*1.07)) * dir * a * weight;
    p += dir * sin(phase) * a * 1.6;
    dir = mat2(-.68,.74,-.74,-.68)*dir;
    f *= 1.74;
    a *= .76;
  }
  return derivative;
}
void main() {
  vec2 uv = gl_FragCoord.xy / uSize;
  float aspect = uSize.x / uSize.y;
  float horizon = uHorizon;
  vec2 p = vec2((uv.x-.5)*min(aspect,1.9),(uv.y-horizon));
  float sunX = mix(.21,.53,smoothstep(.64,1.65,aspect));
  vec3 sun = normalize(vec3(sunX,.115,-1.));
  vec3 ray = normalize(vec3(p.x,p.y,-1.));
  vec3 result;
  if (p.y > 0.) {
    result = sky(ray,sun);
    float ridgeX = .53 + atan(p.x)*.51;
    float back = ridge(ridgeX).g * .148 + .011;
    float front = ridge(ridgeX).r * .107 + .002;
    vec3 hills = mix(vec3(.103,.182,.184), vec3(.32,.34,.277), pow(max(0.,dot(ray,sun)),11.));
    result = mix(result,hills,1.-smoothstep(back-.002,back+.003,p.y));
    result = mix(result,hills * vec3(.58,.72,.76),1.-smoothstep(front-.001,front+.002,p.y));
  } else {
    float distance = .85 / max(.003,-p.y);
    vec2 plane = vec2(ray.x, ray.z) * distance;
    vec2 point = vec2((uPointer.x-.5)*min(aspect,1.9),min(-.035,uPointer.y-horizon));
    float pointerDistance = .85 / -point.y;
    vec2 center = normalize(vec3(point,-1.)).xz * pointerDistance;
    vec2 delta = plane-center;
    float r = length(delta);
    vec2 ripples = delta / max(.001,r) * cos(r*13. - uTime*7.) * exp(-r*.72)
      * smoothstep(.0,.42,r) * uPulse*.21;
    vec2 grad = slope(plane,uTime,distance) + ripples;
    vec3 normal = normalize(vec3(-grad.x,1.,-grad.y));
    vec3 reflected = reflect(ray,normal);
    float fresnel = .06 + .94*pow(1.-max(0.,dot(-ray,normal)),4.);
    vec3 water = mix(vec3(.008,.084,.099),vec3(.034,.21,.207),clamp(.48 + grad.y*1.5,0.,1.));
    vec3 reflectColor = sky(reflected,sun);
    float mountain = (1.-smoothstep(.01,.08,reflected.y)) * (1.-exp(-distance*.085));
    reflectColor = mix(reflectColor, vec3(.105,.197,.193), mountain*.75);
    result = mix(water,reflectColor,fresnel*.86);
    float shine = pow(max(0.,dot(reflected,sun)),80.);
    float glint = pow(max(0.,dot(reflected,sun)),900.);
    result += (shine*.31+glint*.83)*vec3(.91,.59,.27);
    result = mix(result,vec3(.25,.34,.314),smoothstep(20.,175.,distance)*.57);
  }
  result += (hash(gl_FragCoord.xy)-.5)*.015;
  color = vec4(result,1.);
}
`;

const reef = `
float cell(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  float first = 3., second = 3.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x,y);
    vec2 h = vec2(hash(i+g),hash(i+g+17.3));
    vec2 offset = g + .5+.38*sin(uTime*.65+6.28*h) - f;
    float d = dot(offset,offset);
    second = min(second,max(d,first));
    first = min(first,d);
  }
  return exp(-17.*(second-first));
}
float particles(vec2 p, float scale) {
  p = p*scale + vec2(uTime*.13,-uTime*.31);
  vec2 i = floor(p);
  vec2 seed = vec2(hash(i),hash(i+9.8));
  float d = length(fract(p)-(.12+.76*seed));
  return (1.-smoothstep(.015,.061,d))*smoothstep(.75,1.,seed.x);
}
void main() {
  vec2 uv = gl_FragCoord.xy/uSize;
  float aspect = uSize.x/uSize.y;
  float sub = smoothstep(.035,.91,uProgress);
  float line = mix(.20,1.19,sub) + .018*sin(uv.x*16.+uTime*.8)
    + .009*sin(uv.x*39.-uTime*1.2);
  float edge = uv.y-line;
  float below = 1.-smoothstep(-.029,.019,edge);
  vec2 p = vec2(uv.x*aspect,uv.y);
  vec2 pointer = vec2(uPointer.x*aspect,uPointer.y);
  vec2 d = p-pointer;
  float r = length(d);
  float ripple = sin(r*64.-uTime*5.5)*exp(-r*6.)*uPulse;
  vec2 refractUv = vec2(sin(p.y*32.+uTime*.77),cos(p.x*17.+uTime*.44)) * .004;
  refractUv += d / max(.01,r) * ripple * .012;
  refractUv *= .65 + .8*exp(-abs(edge)*28.);
  vec2 crop = vec2(min(1.,aspect/uAspect),min(1.,uAspect/aspect));
  vec2 tex = (uv-.5)*crop/(1.045+.077*sub)+.5+vec2(.036*sub,-.012*sub) + refractUv;
  vec3 coral = texture(uTexture,tex).rgb;
  float haze = smoothstep(.32,1.,uv.y)*.35 + (1.-sub)*.08;
  coral = mix(coral * vec3(.77,1.10,1.15),vec3(.018,.248,.293),haze);
  float rays = cloud(vec2((p.x-.19)/(.45+uv.y)*8. - .24*uTime, .5)) *
    smoothstep(.15,.89,uv.y) * (.53 + .47*sin((p.x-.20)/(.55+uv.y)*45.+uTime*.35));
  float caustic = cell(p*vec2(23.,13.) + vec2(sin(p.y*9.+uTime*.4),cos(p.x*7.)));
  float lit = smoothstep(.055,.48,coral.g) * (1.-smoothstep(.2,.87,uv.y));
  coral += caustic * lit * vec3(.13,.22,.16);
  coral += rays * vec3(.13,.26,.22);
  coral += vec3(.34,.65,.63) * (particles(p,26.)*.36 + particles(p+vec2(8.4,-7.),46.)*.24);
  float glass = cloud((p+refractUv*3.)*vec2(7.,14.));
  vec3 film = mix(vec3(.017,.094,.14),vec3(.13,.39,.40),glass*glass);
  film += exp(-abs(edge)*29.)*vec3(.045,.27,.27);
  vec3 result = mix(film,coral,below);
  result += exp(-abs(edge)*120.) * vec3(.14,.41,.40);
  result += (hash(gl_FragCoord.xy)-.5)*.011;
  color = vec4(result,1.);
}
`;

function compile(gl: WebGL2RenderingContext, type: number, source: string) {
  const shader = gl.createShader(type)!;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error(message ?? 'Water shader could not compile');
  }
  return shader;
}

export function createWater(gl: WebGL2RenderingContext, image: HTMLImageElement, undersea: boolean) {
  const program = gl.createProgram()!;
  const texture = gl.createTexture()!;
  const dispose = () => { gl.deleteProgram(program); gl.deleteTexture(texture); };
  try {
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, common + (undersea ? reef : surface)]] as const) {
      const shader = compile(gl, type, source);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program) ?? 'Water shader could not link');
    gl.useProgram(program);
    const uniform = (key: string) => gl.getUniformLocation(program, 'u' + key);
    const [size, pointer, time, progress, pulse, horizon] = ['Size','Pointer','Time','Progress','Pulse','Horizon'].map(uniform);
    gl.bindTexture(gl.TEXTURE_2D,texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
    gl.uniform1i(uniform('Texture'),0);
    gl.uniform1f(uniform('Aspect'),image.naturalWidth/image.naturalHeight);
    return {
      draw(width: number, height: number, now: number, line: number) {
        gl.viewport(0,0,width,height);
        gl.uniform2f(size,width,height);
        gl.uniform2f(pointer,.5,.42);
        gl.uniform1f(time,now);
        gl.uniform1f(progress,1);
        gl.uniform1f(pulse,0);
        gl.uniform1f(horizon,1-line);
        gl.drawArrays(gl.TRIANGLES,0,3);
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
