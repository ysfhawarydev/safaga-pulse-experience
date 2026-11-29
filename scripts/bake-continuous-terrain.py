"""Bake aligned transparent terrain plates with a surfaceless Mesa GLES 3 context."""
import ctypes as c
import os
import re
import json
import subprocess
from pathlib import Path
import numpy as np
from PIL import Image

os.environ.setdefault('EGL_PLATFORM', 'surfaceless')
os.environ.setdefault('LIBGL_ALWAYS_SOFTWARE', '1')
egl, gl = c.CDLL('libEGL.so.1'), c.CDLL('libGLESv2.so.2')
i, u, f, v = c.c_int, c.c_uint, c.c_float, c.c_void_p
s = c.c_char_p

def setup(library, signature):
    for name, result, arguments in signature:
        call = getattr(library, name)
        call.restype, call.argtypes = result, arguments
        globals()[name] = call

setup(egl, [
    ('eglGetDisplay',v,[v]),('eglInitialize',u,[v,v,v]),('eglBindAPI',u,[u]),
    ('eglChooseConfig',u,[v,v,v,i,v]),('eglCreateContext',v,[v,v,v,v]),
    ('eglCreatePbufferSurface',v,[v,v,v]),('eglMakeCurrent',u,[v,v,v,v]),
    ('eglDestroySurface',u,[v,v]),
])
setup(gl, [
    ('glCreateShader',u,[u]),('glShaderSource',None,[u,i,v,v]),('glCompileShader',None,[u]),
    ('glGetShaderiv',None,[u,u,v]),('glGetShaderInfoLog',None,[u,i,v,v]),
    ('glCreateProgram',u,[]),('glAttachShader',None,[u,u]),('glLinkProgram',None,[u]),
    ('glGetProgramiv',None,[u,u,v]),('glGetProgramInfoLog',None,[u,i,v,v]),
    ('glUseProgram',None,[u]),('glGetUniformLocation',i,[u,s]),
    ('glUniform1f',None,[i,f]),('glUniform1i',None,[i,i]),('glUniform2f',None,[i,f,f]),
    ('glUniform3f',None,[i,f,f,f]),('glGenTextures',None,[i,v]),('glActiveTexture',None,[u]),
    ('glBindTexture',None,[u,u]),('glTexParameteri',None,[u,u,i]),
    ('glTexImage2D',None,[u,i,i,i,i,i,u,u,v]),('glGenerateMipmap',None,[u]),
    ('glViewport',None,[i,i,i,i]),('glClearColor',None,[f,f,f,f]),('glClear',None,[u]),
    ('glEnable',None,[u]),('glDisable',None,[u]),('glDrawArrays',None,[u,i,i]),
    ('glGenBuffers',None,[i,v]),('glBindBuffer',None,[u,u]),('glBufferData',None,[u,c.c_ssize_t,v,u]),
    ('glEnableVertexAttribArray',None,[u]),('glVertexAttribPointer',None,[u,i,u,c.c_ubyte,i,v]),
    ('glDrawElements',None,[u,i,u,v]),('glReadPixels',None,[i,i,i,i,u,u,v]),('glGetError',u,[]),
])
display = eglGetDisplay(None)
assert eglInitialize(display,None,None), 'Could not initialize headless EGL'
assert eglBindAPI(0x30A0)
config, count = v(), i()
attrs = (i*15)(0x3033,1,0x3040,0x40,0x3024,8,0x3023,8,0x3022,8,0x3021,8,0x3025,24,0x3038)
assert eglChooseConfig(display,attrs,c.byref(config),1,c.byref(count)) and count.value
context = eglCreateContext(display,config,None,(i*3)(0x3098,3,0x3038))
assert context

def target(width, height):
    surface = eglCreatePbufferSurface(display,config,(i*5)(0x3057,width,0x3056,height,0x3038))
    assert surface and eglMakeCurrent(display,surface,surface,context)
    glViewport(0,0,width,height)
    return surface

def source(file, name):
    content = (root / f'src/landing/{file}.ts').read_text()
    return re.search(rf'const {name} = `(.*?)`;',content,re.S)[1]

def validate(obj, success, test, log):
    value = i()
    test(obj,success,c.byref(value))
    if not value.value:
        error = c.create_string_buffer(8192)
        log(obj,len(error),None,error)
        raise RuntimeError(error.value.decode())

def program(vertex, fragment):
    p = glCreateProgram()
    for kind, text in [(0x8B31,vertex),(0x8B30,fragment)]:
        shader = glCreateShader(kind)
        src = s(text.encode())
        glShaderSource(shader,1,c.byref(src),None)
        glCompileShader(shader)
        validate(shader,0x8B81,glGetShaderiv,glGetShaderInfoLog)
        glAttachShader(p,shader)
    glLinkProgram(p)
    validate(p,0x8B82,glGetProgramiv,glGetProgramInfoLog)
    glUseProgram(p)
    return p

def texture(p, name, unit, file, flip=False, mipmap=False):
    image = Image.open(file).convert('RGBA')
    if flip:
        image = image.transpose(Image.Transpose.FLIP_TOP_BOTTOM)
    data = image.tobytes()
    tex = u()
    glGenTextures(1,c.byref(tex))
    glActiveTexture(0x84C0+unit)
    glBindTexture(0x0DE1,tex)
    for key, val in [(0x2801,0x2703 if mipmap else 0x2601),(0x2800,0x2601),(0x2802,0x812F),(0x2803,0x812F)]:
        glTexParameteri(0x0DE1,key,val)
    glTexImage2D(0x0DE1,0,0x1908,image.width,image.height,0,0x1908,0x1401,data)
    if mipmap:
        glGenerateMipmap(0x0DE1)
    glUniform1i(glGetUniformLocation(p,name.encode()),unit)
    return image.width / image.height

def uniform(p,name,*value):
    {1:glUniform1f,2:glUniform2f,3:glUniform3f}[len(value)](glGetUniformLocation(p,name.encode()),*value)


root = Path(__file__).resolve().parents[1]
assets = root / 'public/expedition'
frames = assets / 'coast'
frames.mkdir(exist_ok=True)
width, height = 1120, 384
# Browser and bake both evaluate this exact camera, with the datum at the center of each plate.
states = json.loads(subprocess.check_output(['node', '--experimental-strip-types', '--input-type=module', '-e', """
  import { frameAt } from './src/landing/timeline.ts';
  const phases = Array.from({length: 60}, (_, i) => i / 15);
  console.log(JSON.stringify(phases.map(phase => frameAt(phase, 1120, 384, false, true).terrain)));
"""], cwd=root))
surface = target(width, height)
glEnable(0x0B71)
p = program(source('terrain', 'vertex'), source('terrain', 'fragment'))
texture(p, 'uElevation', 0, assets / 'elevation.png')
texture(p, 'uColor', 1, assets / 'sentinel.webp', mipmap=True)

cols, rows = 390, 334
u_values, v_values = np.meshgrid(np.linspace(0, 1, cols + 1), np.linspace(0, 1, rows + 1))
vertices = np.ascontiguousarray(np.stack([u_values, v_values], axis=-1), dtype=np.float32)
iy, ix = np.meshgrid(np.arange(rows), np.arange(cols), indexing='ij')
start = iy * (cols + 1) + ix
below = start + cols + 1
indices = np.ascontiguousarray(np.stack([start, below, start + 1, start + 1, below, below + 1], axis=-1), dtype=np.uint32)
buffers = (u * 2)()
glGenBuffers(2, buffers)
for identifier, buffer, data in [(0x8892, buffers[0], vertices), (0x8893, buffers[1], indices)]:
    glBindBuffer(identifier, buffer)
    glBufferData(identifier, data.nbytes, data.ctypes.data, 0x88E4)
glEnableVertexAttribArray(0)
glVertexAttribPointer(0, 2, 0x1406, False, 0, None)
uniform(p, 'uExtent', 60.62, 52.06)

for index, state in enumerate(states):
    camera = state['camera']
    for field in ['eye', 'forward', 'right', 'up']:
        uniform(p, 'u' + field.capitalize(), *camera[field])
    uniform(p, 'uFocal', camera['fx'], camera['fy'])
    uniform(p, 'uShift', camera['shiftX'], camera['shiftY'])
    for field in ['natural', 'relief', 'desert']:
        uniform(p, 'u' + field.capitalize(), state[field])
    glClearColor(0, 0, 0, 0)
    glClear(0x4100)
    glDrawElements(4, indices.size, 0x1405, None)
    framebuffer = np.zeros((height, width, 4), dtype=np.uint8)
    glReadPixels(0, 0, width, height, 0x1908, 0x1401, framebuffer.ctypes.data)
    # Convert the shader's premultiplied colors for ordinary WebP compositing.
    rgba = framebuffer[::-1].copy()
    alpha = rgba[:, :, 3:4].astype(np.float32)
    rgba[:, :, :3] = np.clip(rgba[:, :, :3] * (255 / np.maximum(1, alpha)), 0, 255).astype(np.uint8)
    if index % 4 == 0:
        sheet = Image.new('RGBA', (width * 2, height * 2))
    sheet.paste(Image.fromarray(rgba), ((index % 2) * width, (index % 4 // 2) * height))
    if index % 4 == 3:
        sheet.save(frames / f'{index // 4:02}.webp', quality=77, method=5)
    assert glGetError() == 0
eglDestroySurface(display, surface)
