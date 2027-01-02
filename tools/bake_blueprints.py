#!/usr/bin/env python3
"""The app's own pictures: every theme and head-up display as a blueprint, drawn from the emulator's screenshots: its edges as light lines on a navy grid,
its colors faintly in them. Few colors and a small size, so that all of them together are less than one font. Needs Pillow and numpy.

    python3 tools/bake_blueprints.py        -> apps/luma/mt_blueprints.js     (--look file.png: all of them on one sheet as well)

Each is { w, h, pal: [r, g, b, ...], z: base64 of deflate-raw(one byte a pixel: its place in pal) }; mt_pictures.js unpacks them when a page shows them."""
import base64, json, os, sys, zlib
import numpy as np
from PIL import Image, ImageFilter
HERE = os.path.dirname(os.path.abspath(__file__)); S = os.path.join(HERE, '..', 'screenshots')
THEMES = {'mtrack': '03-ring-cruise', 'apex': '40-apex-map', 'vista': '50-vista-map', 'boomerang': '83-boomerang', 'mwing': '140-mwing', 'slant': '155-slant', 'gallery': '170-gallery', 'id8drive': '190-id8drive', 'msport': '250-msport', 'meridian': '12-horizon-sapphire',
          'gallery:sport': '218-gallery-color-sport', 'gallery:efficient': '219-gallery-color-efficient', 'gallery:relax': '220-gallery-color-relax', 'gallery:alpina': '290-alpina-gallery',
          'id8drive:sport': '215-id8drive-color-sport', 'id8drive:efficient': '216-id8drive-color-efficient', 'id8drive:relax': '217-id8drive-color-relax', 'id8drive:alpina': '292-alpina-id8drive'}
HUDS = {'hud:line': '111-hud-drive', 'hud:arc': '120-hud-arc', 'hud:blades': '123-hud-blades', 'hud:compass': '125-hud-compass', 'hud:angle': '128-hud-angle', 'hud:bar': '230-hud-bar', 'hud:sport': '240-hud-sport', 'hud:id8-wing-hud': '340-hud-wing'}
NAVY = np.array([7, 16, 34.]); GRID = np.array([17, 34, 64.]); LINE = np.array([150, 200, 255.])

def blueprint(src, w, h, box=None, floor=0.0):
    im = Image.open(os.path.join(S, src + '.png')).convert('RGB')
    if im.width == 1920:      # BMW's own telltales (green at the right, red at the foot) are not the theme's
        m = np.array(im); q = m[150:275, 1740:1920].astype(int); g = (q[..., 1] > q[..., 0] * 1.15 + 8) & (q[..., 1] > q[..., 2] * 1.1 + 4); g = np.asarray(Image.fromarray((g * 255).astype('uint8')).filter(ImageFilter.MaxFilter(7))) > 0
        m[150:275, 1740:1920][g] = 0; m[660:702, 588:628] = 0; im = Image.fromarray(m)
    if box: im = im.crop(box)
    big = im.resize((w * 2, h * 2), Image.LANCZOS); a = np.asarray(big, float)
    lum = a.max(axis=2) / 255.0; lum = np.clip((lum - floor) / (1 - floor), 0, 1); root = lum ** 0.6
    gx = np.zeros_like(root); gy = np.zeros_like(root); gx[:, 1:-1] = root[:, 2:] - root[:, :-2]; gy[1:-1] = root[2:] - root[:-2]
    edge = np.clip(np.hypot(gx, gy) * 1.9 - 0.34, 0, 1)
    shrink = lambda m: np.asarray(Image.fromarray((np.clip(m, 0, 1) * 255).astype('uint8')).resize((w, h), Image.BOX), float) / 255
    e = np.clip(shrink(edge) * 1.35, 0, 1)[..., None]; c = np.asarray(big.resize((w, h), Image.BOX), float); l = shrink(lum)[..., None]
    y, x = np.mgrid[0:h, 0:w]; step = h // 9; g = (((x - w // 2) % step == 0) | ((y - h // 2) % step == 0))[..., None]
    base = np.where(g, GRID, NAVY)
    tone = c / np.maximum(c.max(axis=2, keepdims=True), 1) * 255; sat = (1 - c.min(axis=2, keepdims=True) / np.maximum(c.max(axis=2, keepdims=True), 1))
    line = LINE * (1 - 0.72 * sat) + tone * 0.72 * sat
    out = base * (1 - 0.45 * l) + c * 0.52 * l; out = out * (1 - e) + line * e
    return Image.fromarray(np.clip(out, 0, 255).astype('uint8'))

def packed(im, n=32):
    q = im.quantize(n, method=Image.MEDIANCUT, dither=0); d = zlib.compressobj(9, zlib.DEFLATED, -15); z = d.compress(q.tobytes()) + d.flush()
    return {'w': im.width, 'h': im.height, 'pal': q.getpalette()[:n * 3], 'z': base64.b64encode(z).decode()}, q.convert('RGB')

def main():
    out, look = {}, []
    for k, f in THEMES.items(): out[k], q = packed(blueprint(f, 640, 240)); look.append(q)
    for k, f in HUDS.items(): out[k], q = packed(blueprint(f, 360, 216, (96, 72, 736, 456), 0.22), 24); look.append(q)
    src = "'use strict';\n/** mt_blueprints.js - made by tools/bake_blueprints.py: every theme and head-up display as a small blueprint, for the app on the center screen. Not written by hand. */\nmodule.exports = {\n" + ''.join('    %s: %s,\n' % (json.dumps(k), json.dumps(v, separators=(',', ':'))) for k, v in out.items()) + '};\n'
    open(os.path.join(HERE, '..', 'apps', 'luma', 'mt_blueprints.js'), 'w', newline='\n').write(src); print(len(src) // 1024, 'KB')
    if '--look' in sys.argv:
        sheet = Image.new('RGB', (4 * 650, 7 * 250)); [sheet.paste(q, ((i % 4) * 650, (i // 4) * 250)) for i, q in enumerate(look)]; sheet.save(sys.argv[sys.argv.index('--look') + 1])
main()
