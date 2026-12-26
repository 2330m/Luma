#!/usr/bin/env python3
"""Draws the welcome light's word into apps/luma/mer_art/atlas.json, in the two cells the design has for it: sharp, and a
quarter as large and soft. Same typeface (Saira, wide, weight 500), size and place as bench/bake.js of Meridian (Drake1804).
Needs fonttools and Pillow.   python3 tools/bake_horizon_word.py [WORD]"""
import base64, io, json, os, sys, zlib
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WORD = sys.argv[1] if len(sys.argv) > 1 else 'HORIZON'
ATLAS = os.path.join(ROOT, 'apps', 'luma', 'mer_art', 'atlas.json')
PX, GAP, S = 54, 54 * 0.46, 4          # size and letter gap in px; drawn S times as large and reduced

b = io.BytesIO()
instancer.instantiateVariableFont(TTFont(os.path.join(ROOT, 'tools', 'fonts-src', 'Saira-Variable.ttf')), {'wght': 500, 'wdth': 125}).save(b)
b.seek(0)
font = ImageFont.truetype(b, PX * S)

def draw(size, center, base):
    im = Image.new('L', size, 0); d = ImageDraw.Draw(im)
    wide = [font.getlength(c) for c in WORD]
    x = center - (sum(wide) + GAP * S * (len(WORD) - 1)) / 2
    if x < 0: raise SystemExit('the word is too long for its cell')
    for c, w in zip(WORD, wide):
        d.text((x, base), c, font=font, fill=255, anchor='ls'); x += w + GAP * S
    return im

with open(ATLAS, encoding='utf-8') as f: a = json.load(f)
page = Image.frombytes('L', (a['w'], a['h']), zlib.decompress(base64.b64decode(a['z']), -15))
x, y, w, h = a['cells']['word']
page.paste(draw((w * S, h * S), w * S / 2, 40 * S).resize((w, h), Image.BOX), (x, y))
x, y, sw, sh = a['cells']['wordsoft']                        # 1 px here is 4 of the word's
soft = draw((sw * 4 * S, sh * 4 * S), sw * 2 * S, (sh * 2 + 18) * S).resize((sw * 4, sh * 4), Image.BOX)
page.paste(soft.filter(ImageFilter.GaussianBlur(11)).resize((sw, sh), Image.BOX), (x, y))
z = zlib.compressobj(9, zlib.DEFLATED, -15)
a['z'] = base64.b64encode(z.compress(page.tobytes()) + z.flush()).decode()
with open(ATLAS, 'w', encoding='utf-8') as f: json.dump(a, f, ensure_ascii=False, separators=(',', ':'))
print(WORD, 'drawn')
