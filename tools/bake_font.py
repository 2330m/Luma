#!/usr/bin/env python3
"""Bake the signed-distance-field glyph atlases of the designs.

    python3 tools/bake_font.py            # writes apps/luma/mt_font_{ring,bold,regular,italic,wide,narrow,narrowlight}.js

The car never rasterises fonts. Here, at build time on the developer's machine, each glyph is drawn large,
turned into a signed distance field (0.5 on the outline, `sdf` atlas px either side) and packed into one R8
atlas per face. The table uses cluster-render's font format (PROTOCOL.md "Text"):
`code -> [x, y, w, h, left, top, advance]` in atlas px, `line` the line height. Text layers and Luma's own
digit shader both read it.

Source faces: Inter SemiBold, Bold and Regular (with their tabular figures), SIL Open Font License 1.1 (tools/fonts-src/). For Boomerang:
Luma Wide, drawn for Luma by tools/luma_wide.py, and Archivo at 84 % of its width, bold and regular, under the same license. The
atlases are renderings for this app only: the font files themselves are not modified or redistributed under
the reserved name.

Needs Pillow, numpy and scipy (pip install pillow numpy scipy).
"""
import base64, json, os, sys, zlib
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

import luma_wide

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
SRC = os.path.join(HERE, 'fonts-src')
OUT = os.path.join(ROOT, 'apps', 'luma')

CHARS = ''.join(chr(c) for c in range(32, 127)) + ''.join(chr(c) for c in range(0xC0, 0x100)) + '°·×–—…’‘“”•¡¿'

FACES = {
    # the Ring: every figure and label. `features`: tabular figures, so a running timer or a speed never shifts.
    'ring': {'file': 'Inter-SemiBold.otf', 'size': 76, 'sdf': 8, 'atlas': (1024, 1024), 'features': ['tnum'],
             'chars': CHARS.replace('¡¿', '▲▼■¡¿')},
    # Apex and Vista: figures and names, and the units and labels beside them
    'bold': {'file': 'Inter-Bold.otf', 'size': 76, 'sdf': 8, 'atlas': (1024, 1024), 'digits': ['tnum'], 'chars': CHARS},
    'regular': {'file': 'Inter-Regular.otf', 'size': 60, 'sdf': 8, 'atlas': (1024, 1024), 'digits': ['tnum'], 'chars': CHARS},
    # M-Wing: its figures and capitals lean. `slant`: how far to the right a px of height goes (the face has no italic in tools/fonts-src)
    'italic': {'file': 'Inter-Bold.otf', 'size': 76, 'sdf': 8, 'atlas': (1024, 512), 'digits': ['tnum'], 'slant': 0.2, 'chars': ' 0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ+-–/.'},
    # Boomerang: wide figures for its scales, the gear and the speed; narrow ones for its widgets, and their units
    'wide': {'file': 'luma_wide.py', 'size': 88, 'sdf': 8, 'atlas': (1024, 1024), 'chars': luma_wide.CHARS},
    'narrow': {'file': 'Archivo-Variable.ttf', 'axes': [545, 89], 'size': 72, 'sdf': 8, 'atlas': (1024, 1024), 'digits': ['tnum'], 'chars': CHARS},
    'narrowlight': {'file': 'Archivo-Variable.ttf', 'axes': [375, 89], 'size': 64, 'sdf': 8, 'atlas': (1024, 1024), 'digits': ['tnum'], 'chars': CHARS},
}
SS = 4   # supersampling of the source raster before the distance transform


def load(path, size, axes):
    if path.endswith('.py'):             # drawn by Luma's own tool
        return luma_wide.Font(size)
    f = ImageFont.truetype(path, size)
    if axes:
        f.set_variation_by_axes(axes)
    return f


def glyph_field(font, ch, size, spread, features=None, slant=0):
    """The glyph's SDF tile (uint8) and its box relative to the pen at the baseline, in base px."""
    big = load(font.path, size * SS, font.axes)
    l, t, r, b = big.getbbox(ch, anchor='ls', features=features)     # left, top (negative: above baseline), right, bottom
    if r <= l or b <= t:
        return None, None
    pad = spread * SS
    up, down = -t, b                                 # how far it reaches over and under the baseline
    if slant:                                        # room at both sides for what leans out
        l, r = l - int(np.ceil(slant * max(0, down))), r + int(np.ceil(slant * max(0, up)))
    w, h = r - l + 2 * pad, b - t + 2 * pad
    img = Image.new('L', (w, h), 0)
    if isinstance(big, luma_wide.Font):
        img.paste(big.draw(ch, r - l, b - t), (pad, pad))
    else:
        ImageDraw.Draw(img).text((pad - l, pad - t), ch, font=big, fill=255, anchor='ls', features=features)
    if slant:                                        # a row y px over the baseline moves slant * y to the right
        img = img.transform(img.size, Image.AFFINE, (1, slant, -slant * (pad - t), 0, 1, 0), Image.BICUBIC)
    a = np.asarray(img).astype(np.float32) / 255.0
    inside = a > 0.5
    # distance to the other side, in supersampled px; the sub-pixel coverage refines the edge
    d_out = ndimage.distance_transform_edt(~inside)
    d_in = ndimage.distance_transform_edt(inside)
    sd = (d_out - d_in) - (a - 0.5) * 0.9          # >0 outside
    sd = sd / SS                                     # base px
    val = np.clip(0.5 - sd / (2.0 * spread), 0.0, 1.0)
    # downsample by SS with a box filter (the field is smooth, so this is a good resample)
    hh, ww = (h // SS) * SS, (w // SS) * SS
    val = val[:hh, :ww].reshape(hh // SS, SS, ww // SS, SS).mean(axis=(1, 3))
    tile = (val * 255.0 + 0.5).astype(np.uint8)
    box = {'left': l / SS - spread, 'top': t / SS - spread}
    return tile, box


def bake(name, cfg):
    path = os.path.join(SRC, cfg['file'])
    font = load(path, cfg['size'], cfg.get('axes'))
    font.path = path
    font.axes = cfg.get('axes')
    size, spread = cfg['size'], cfg['sdf']
    ascent, descent = font.getmetrics()
    line = ascent + descent
    W, H = cfg['atlas']
    feats = cfg.get('features')
    def of(s):                    # `digits`: only the figures are tabular, so a hyphen keeps its own width
        return cfg['digits'] if cfg.get('digits') and s.isdigit() else feats
    atlas = np.zeros((H, W), np.uint8)
    glyphs = {}
    x = y = 1
    row_h = 0
    for ch in cfg['chars']:
        adv = font.getlength(ch, features=of(ch))
        tile, box = glyph_field(font, ch, size, spread, of(ch), cfg.get('slant', 0))
        code = str(ord(ch))
        if tile is None:              # a space: advance only
            glyphs[code] = [0, 0, 0, 0, 0, 0, round(adv, 2)]
            continue
        th, tw = tile.shape
        if x + tw + 1 > W:
            x, y, row_h = 1, y + row_h + 1, 0
        if y + th + 1 > H:
            raise SystemExit('%s: atlas %dx%d too small' % (name, W, H))
        atlas[y:y + th, x:x + tw] = tile
        # cluster-render: offset from the pen (left) and from the line's top (top), in atlas px
        top = ascent + box['top']
        glyphs[code] = [x, y, tw, th, round(box['left'], 2), round(top, 2), round(adv, 2)]
        x += tw + 1
        row_h = max(row_h, th)
    used_h = y + row_h + 1
    # trim the atlas height to a multiple of 4 that holds every glyph
    H2 = min(H, ((used_h + 3) // 4) * 4)
    atlas = atlas[:H2]
    # kerning from the shaping engine: advance of the pair minus both advances
    kerning = {}
    letters = [c for c in cfg['chars'] if c.strip() and ord(c) < 0xC0]      # a font takes at most 4096 pairs
    for a in letters:
        for b in letters:
            if cfg.get('digits') and (a.isdigit() or b.isdigit()):
                continue          # figures never move with their neighbours
            k = font.getlength(a + b, features=feats) - font.getlength(a, features=feats) - font.getlength(b, features=feats)
            if abs(k) >= 0.5:
                kerning['%d,%d' % (ord(a), ord(b))] = round(k, 1)
    cap = font.getbbox('H', anchor='ls')
    xh = font.getbbox('x', anchor='ls')
    data = {
        'name': name,
        'face': os.path.splitext(cfg['file'])[0] + (' wght %d wdth %d' % tuple(cfg['axes']) if cfg.get('axes') else '') + (' slant %g' % cfg['slant'] if cfg.get('slant') else ''),
        'size': size, 'line': line, 'ascent': ascent, 'descent': descent,
        'capHeight': -cap[1], 'xHeight': -xh[1],
        'sdf': spread, 'w': W, 'h': H2,
        'glyphs': glyphs, 'kerning': kerning,
        'z': base64.b64encode(zlib.compress(atlas.tobytes(), 9)).decode('ascii'),
    }
    js = ("'use strict';\n"
          "/* Generated by tools/bake_font.py - do not edit. Signed-distance-field atlas rendered from\n"
          " * %s. R8, %dx%d, field %d px. */\n"
          "module.exports = %s;\n") % (data['face'] + ('' if isinstance(font, luma_wide.Font) else ' (SIL Open Font License 1.1, see NOTICE)'), W, H2, spread, json.dumps(data, separators=(',', ':')))
    out = os.path.join(OUT, 'mt_font_%s.js' % name)
    with open(out, 'w', encoding='utf-8', newline='\n') as f:
        f.write(js)
    Image.fromarray(atlas).save(os.path.join(HERE, 'fonts-src', 'preview_%s.png' % name))
    print('%s: %d glyphs, %d kerning pairs, atlas %dx%d (%d KB), line %d, cap %d -> %s'
          % (name, len(glyphs), len(kerning), W, H2, W * H2 // 1024, line, data['capHeight'], os.path.relpath(out, ROOT)))


if __name__ == '__main__':
    for n in (sys.argv[1:] or FACES.keys()):
        bake(n, FACES[n])
