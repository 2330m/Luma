#!/usr/bin/env python3
"""Draws two signs that Horizon's lettering lacks into apps/luma/mer_art/atlas.json, for a plug-in hybrid's battery on the foot line: a bolt, as
large as the road and the pump, and a small percent sign like the units beside a value. All of the lettering is one font of the drawing service, so
"bolt 19 mi 72 %" stays one text layer (Horizon uses all 64 it may have). Needs fonttools and Pillow; run once, again changes nothing.
   python3 tools/bake_horizon_battery.py"""
import base64, io, json, os, zlib
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ATLAS = os.path.join(ROOT, 'apps', 'luma', 'mer_art', 'atlas.json')
S, AT = 8, (1960, 8)                       # drawn S times as large and reduced; a free corner of the page

with open(ATLAS, encoding='utf-8') as f: a = json.load(f)
if 'bolt' in a['icons']: raise SystemExit('already there')
page = Image.frombytes('L', (a['w'], a['h']), zlib.decompress(base64.b64decode(a['z']), -15))
glyphs = dict((int(g.split(':')[0]), [int(v) for v in g.split(':')[1].split(',')]) for g in a['fonts']['N']['glyphs'].split(' '))
cell = lambda k: page.crop((glyphs[k][0], glyphs[k][1], glyphs[k][0] + glyphs[k][2], glyphs[k][1] + glyphs[k][3]))
next_code = max(glyphs) + 1

# the bolt: 24 x 36 px, in the pump's shade, its foot on the pump's line
ink = cell(a['icons']['pump']).getextrema()[1]
w, h = 24, 36
im = Image.new('L', (w * S, h * S), 0)
ImageDraw.Draw(im).polygon([(x * S, y * S) for x, y in ((14.5, 0.5), (2, 20.5), (10.6, 20.5), (8.2, 35.5), (22, 14.2), (13.2, 14.2), (16.8, 0.5))], fill=ink)
page.paste(im.resize((w, h), Image.BOX), AT)
pump = glyphs[a['icons']['pump']]
new = [(next_code, [AT[0], AT[1], w, h, 8, pump[5], 44])]
a['icons']['bolt'] = next_code

# the percent sign, as the units are: their shade, their size (the height of the F in the small degrees sign)
b = io.BytesIO()
instancer.instantiateVariableFont(TTFont(os.path.join(ROOT, 'tools', 'fonts-src', 'Saira-Variable.ttf')), {'wght': 500, 'wdth': 100}).save(b)
unit = glyphs[a['units']['n33°F']]
shade = cell(a['units']['n33°F']).getextrema()[1]
size = 10
while True:                                # the size at which a capital is as high as the unit's
    font = ImageFont.truetype(io.BytesIO(b.getvalue()), size * S)
    box = font.getbbox('F', anchor='ls')
    if -box[1] >= unit[3] * S: break
    size += 1
box = font.getbbox('%', anchor='ls')
w, h = (box[2] - box[0]) // S + 3, (box[3] - box[1]) // S + 3
im = Image.new('L', (w * S, h * S), 0)
ImageDraw.Draw(im).text((S - box[0], S - box[1]), '%', font=font, fill=shade, anchor='ls')
x = AT[0] + 32
page.paste(im.resize((w, h), Image.BOX), (x, AT[1]))
base = unit[5] + unit[3]                   # the line the units stand on
new.append((next_code + 1, [x, AT[1], w, h, 4, base + (box[1] // S) - 1, w + 5]))
a['units']['n33%'] = next_code + 1

a['fonts']['N']['glyphs'] += ''.join(' %d:%s' % (k, ','.join(map(str, v))) for k, v in new)
z = zlib.compressobj(9, zlib.DEFLATED, -15)
a['z'] = base64.b64encode(z.compress(page.tobytes()) + z.flush()).decode()
with open(ATLAS, 'w', encoding='utf-8') as f: json.dump(a, f, ensure_ascii=False, separators=(',', ':'))
print('bolt and percent sign drawn', new)
