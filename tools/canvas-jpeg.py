"""Rasterize the game's Canvas 2D calls with Cairo and encode the surface as JPEG."""
import ctypes as ffi
import json
import sys
from PIL import Image

cairo = ffi.CDLL('libcairo.so.2')
P, D, I, S = ffi.c_void_p, ffi.c_double, ffi.c_int, ffi.c_char_p


def bind(name, result, *args):
    fn = getattr(cairo, 'cairo_' + name)
    fn.restype, fn.argtypes = result, args
    return fn


class Extents(ffi.Structure):
    _fields_ = [(name, D) for name in ('x', 'y', 'width', 'height', 'advance_x', 'advance_y')]


methods = {
    js: bind(c, None, P, *args) for js, c, args in [
        ('save', 'save', ()), ('restore', 'restore', ()), ('translate', 'translate', (D, D)),
        ('scale', 'scale', (D, D)), ('rotate', 'rotate', (D,)), ('beginPath', 'new_path', ()),
        ('moveTo', 'move_to', (D, D)), ('lineTo', 'line_to', (D, D)),
        ('arc', 'arc', (D, D, D, D, D)), ('closePath', 'close_path', ()),
        ('bezierCurveTo', 'curve_to', (D, D, D, D, D, D))
    ]
}
rectangle = bind('rectangle', None, P, D, D, D, D)
rgba = bind('set_source_rgba', None, P, D, D, D, D)
pattern_source = bind('set_source', None, P, P)
pattern_destroy = bind('pattern_destroy', None, P)
width = bind('set_line_width', None, P, D)
stroke = bind('stroke_preserve', None, P)
fill = bind('fill_preserve', None, P)
linear = bind('pattern_create_linear', P, D, D, D, D)
radial = bind('pattern_create_radial', P, D, D, D, D, D, D)
stop = bind('pattern_add_color_stop_rgba', None, P, D, D, D, D, D)
face = bind('select_font_face', None, P, S, I, I)
size = bind('set_font_size', None, P, D)
extents = bind('text_extents', None, P, S, ffi.POINTER(Extents))
show = bind('show_text', None, P, S)
copy_path = bind('copy_path', P, P)
append_path = bind('append_path', None, P, P)
delete_path = bind('path_destroy', None, P)


def color(value):
    if value == 'transparent':
        return 0, 0, 0, 0
    digits = value.removeprefix('#')
    if len(digits) == 3:
        digits = ''.join(ch * 2 for ch in digits)
    if len(digits) == 6:
        digits += 'ff'
    return tuple(int(digits[i:i + 2], 16) / 255 for i in range(0, 8, 2))


def render(commands, outfile):
    w, h = 1280, 720
    surface = bind('image_surface_create', P, I, I, I)(0, w, h)
    ctx = bind('create', P, P)(surface)
    state = dict(fillStyle='#000', strokeStyle='#000', lineWidth=1, globalAlpha=1,
                 font='700 16px monospace', textAlign='left')
    stack = []

    def source(key):
        value = state[key]
        alpha = state['globalAlpha']
        if isinstance(value, str):
            r, g, b, a = color(value)
            rgba(ctx, r, g, b, a * alpha)
            return
        pattern = (linear if value['kind'] == 'linear' else radial)(*value['args'])
        for position, shade in value['stops']:
            r, g, b, a = color(shade)
            if shade == 'transparent':
                r, g, b, _ = color(value['stops'][0][1])
            stop(pattern, position, r, g, b, a * alpha)
        pattern_source(ctx, pattern)
        pattern_destroy(pattern)

    for op, *args in commands:
        if op == 'set':
            state[args[0]] = args[1]
        elif op in methods:
            methods[op](ctx, *args)
            if op == 'save':
                stack.append(state.copy())
            elif op == 'restore':
                state = stack.pop()
        elif op in ('fill', 'stroke', 'fillRect', 'strokeRect'):
            is_stroke = op.startswith('stroke')
            source('strokeStyle' if is_stroke else 'fillStyle')
            width(ctx, state['lineWidth'])
            if op.endswith('Rect'):
                path = copy_path(ctx)
                methods['beginPath'](ctx)
                rectangle(ctx, *args)
            (stroke if is_stroke else fill)(ctx)
            if op.endswith('Rect'):
                methods['beginPath'](ctx)
                append_path(ctx, path)
                delete_path(path)
        elif op == 'fillText':
            value, x, y = args
            weight, pixels, family = state['font'].split(' ', 2)
            font = b'DejaVu Sans Mono' if family == 'monospace' else b'Noto Sans'
            pixels = float(pixels.removesuffix('px'))
            face(ctx, font, 0, int(weight) >= 600)
            size(ctx, pixels)
            value = value.encode()
            bounds = Extents()
            extents(ctx, value, ffi.byref(bounds))
            align = {'left': 0, 'center': 0.5, 'right': 1}[state['textAlign']]
            source('fillStyle')
            path = copy_path(ctx)
            methods['moveTo'](ctx, x - bounds.advance_x * align, y + pixels * 0.35)
            show(ctx, value)
            methods['beginPath'](ctx)
            append_path(ctx, path)
            delete_path(path)
        else:
            raise ValueError(f'Unsupported Canvas operation {op}')
    bind('surface_flush', None, P)(surface)
    data = bind('image_surface_get_data', P, P)(surface)
    image = Image.frombytes('RGB', (w, h), ffi.string_at(data, w * h * 4), 'raw', 'BGRX')
    image.save(outfile, format='JPEG', quality=94, subsampling=0, optimize=True)
    bind('destroy', None, P)(ctx)
    bind('surface_destroy', None, P)(surface)


render(json.load(sys.stdin), sys.argv[1])
