"""Luma Wide: the large figures and gear letters of the Boomerang and iD8 Road View designs, drawn here for Luma. Flat and broad: square counters, stems twice as heavy as the
bars, tops and feet with a slight bow. Every glyph is made of plain shapes in units of a hundredth of the capitals' height; tools/bake_font.py renders it.

    python3 tools/luma_wide.py out.png     # a specimen
"""
import sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

K = 8                         # px a unit
S, B = 33, 20                 # a stem's and a bar's thickness
BOW = 3.4                     # how much lower a top's ends are than its middle
SIDE = 6.5                      # space at each side


class Pen:
    def __init__(self, w):
        self.w = w; self.im = Image.new('L', (int(w * K), 100 * K), 0); self.d = ImageDraw.Draw(self.im)

    def poly(self, p, on=255):
        self.d.polygon([(x * K, y * K) for x, y in p], fill=on)

    def box(self, x0, y0, x1, y1, r=0, on=255):
        self.d.rounded_rectangle((x0 * K, y0 * K, x1 * K - 1, y1 * K - 1), r * K, fill=on)

    def body(self, x0, y0, x1, y1, corners='1111', r=7, top=True, foot=True):
        """A block: which corners are round (top left, top right, foot right, foot left), its top and foot bowed towards round corners."""
        y = lambda x, s, a, b: (y0 if s > 0 else y1) + s * ((BOW if (top if s > 0 else foot) else 0) * abs(2 * (x - x0) / (x1 - x0) - 1) ** 2.4 if (a if x < (x0 + x1) / 2 else b) else 0)
        tl, tr, br, bl = [c == '1' for c in corners]
        T, F = (lambda x: y(x, 1, tl, tr)), (lambda x: y(x, -1, bl, br))
        def corner(on, x, e, sx, sy):          # from the side to the top or foot, around the sharp corner
            if not on: return [(x, e(x))]
            a, c, b = (x, e(x) + sy * r), (x, e(x)), (x + sx * r, e(x + sx * r))
            return [tuple((1 - t) ** 2 * a[i] + 2 * t * (1 - t) * c[i] + t * t * b[i] for i in (0, 1)) for t in [k / 10 for k in range(11)]]
        def along(e, on0, on1): lo, hi = x0 + r * on0, x1 - r * on1; return [(lo + (hi - lo) * i / 40, e(lo + (hi - lo) * i / 40)) for i in range(1, 40)]
        self.poly(corner(tl, x0, T, 1, 1) + along(T, tl, tr) + corner(tr, x1, T, -1, 1)[::-1] + corner(br, x1, F, -1, -1) + along(F, bl, br)[::-1] + corner(bl, x0, F, 1, -1)[::-1])


THIN = (2.6, 1.3)             # what every stem and bar gives away at each side, so that the shapes above come out lighter


def glyph(c):
    """A glyph's picture, lighter by THIN and as large as it was."""
    if c in DONE: return DONE[c]
    p = shape(c)
    if p and c not in '.,:':
        w, h = p.im.size; dx, dy = int(THIN[0] * K), int(THIN[1] * K)
        a = ndimage.grey_erosion(np.pad(np.asarray(p.im), 4), size=(2 * dy + 1, 2 * dx + 1))[4 + dy:4 + h - dy, 4 + dx:4 + w - dx]
        p.im = Image.fromarray(a).resize((w, h), Image.LANCZOS)
    DONE[c] = p
    return p


DONE = {}


def shape(c):
    """Its picture in K px a unit"""
    h = lambda p, x0, y0, x1, y1: p.box(x0, y0, x1, y1, 1.6, 0)
    if c == '0':
        p = Pen(124); p.body(0, 0, 124, 100); h(p, 37, B, 87, 100 - B); return p
    if c in '8693':
        p = Pen(122); w = 122; p.body(0, 0, w, 100)
        a, b, m = 19, 42, 58; e = 81
        if c == '8':
            h(p, 36, a, w - 36, b - 1); h(p, 36, m + 1, w - 36, e)
            for x, s in ((0, 1), (w, -1)): p.poly([(x, 45), (x + s * 5, 50), (x, 55)], 0)
        if c in '69':
            h(p, 36, m, w - 36, e); p.poly([(w - 36, a), (w + 1, a), (w + 1, b - 2), (36, b - 2), (36, a)], 0)
            if c == '9': p.im = p.im.rotate(180)
        if c == '3': h(p, -1, a, w - 36, b - 1); h(p, -1, m + 1, w - 36, e); p.box(0, b - 1, 14, m + 1, 0, 0); p.poly([(w, 45), (w - 5, 50), (w, 55)], 0)
        return p
    if c in '25SZ':
        p = Pen(120); w = 120; q = Pen(w)
        if c == '2': q.body(0, 0, w, 60, '1110', foot=False); q.body(0, 40, w, 100, '1000', top=False, foot=False); h(q, -1, 19, w - 35, 40); h(q, 35, 60, w + 1, 80)
        else:
            q.body(0, 0, w, 60, '0000' if c == '5' else '1101', top=c == 'S', foot=False); q.body(0, 40 if c == '5' else 41, w, 100, '0111', top=False); h(q, 35, 19, w + 1, 40); h(q, -1, 59.5, w - 35, 81)
        return q
    if c == '1':
        p = Pen(76); p.box(42, 0, 76, 100, 1.6); p.box(0, 0, 60, 19, 1.6); return p
    if c == '¹':                  # iD8 Road View's 1: a short flag, for small numbers the other one is too much like a 7
        p = Pen(57); p.box(23, 0, 57, 100, 1.6); p.box(0, 0, 40, 19, 1.6); return p
    if c == '4':
        p = Pen(130); p.poly([(64, 0), (110, 0), (110, 60), (130, 60), (130, 80), (110, 80), (110, 100), (76, 100), (76, 80), (0, 80), (0, 58)]); p.poly([(76, 23), (76, 60), (34, 60)], 0); return p
    if c == '7':
        p = Pen(116); p.poly([(0, 0), (116, 0), (116, 24), (62, 100), (22, 100), (76, 21), (0, 21)]); return p
    if c in 'PR':
        p = Pen(125 if c == 'P' else 128); w = 125; p.body(0, 0, w, 68, '0110'); h(p, 35, B, w - 35, 47); p.box(0, 0, 35, 100)
        if c == 'R': p.poly([(52, 66), (94, 62), (128, 100), (84, 100)])
        return p
    if c == 'D':
        p = Pen(130); p.body(0, 0, 130, 100, '0110', r=34); p.box(35, B, 96, 100 - B, 1.6, 0); p.poly([(96, B), (96, B + 13), (82, B)]); p.poly([(96, 100 - B), (96, 87 - B), (82, 100 - B)]); return p
    if c == 'N':
        p = Pen(132); p.box(0, 0, 34, 100); p.box(98, 0, 132, 100); p.poly([(0, 0), (42, 0), (132, 100), (90, 100)]); return p
    if c == 'M':
        p = Pen(156); p.box(0, 0, 34, 100); p.box(122, 0, 156, 100); p.poly([(0, 0), (40, 0), (78, 58), (116, 0), (156, 0), (92, 96), (64, 96)]); return p
    if c == '/':
        p = Pen(74); p.poly([(48, 0), (74, 0), (26, 100), (0, 100)]); return p
    if c in '-–':
        p = Pen(56 if c == '-' else 84); p.box(0, 42, p.w, 62); return p
    if c == '.':
        p = Pen(27); p.box(0, 76, 27, 100); return p
    if c == ',':
        p = Pen(27); p.box(0, 76, 27, 100); return p
    if c == ':':
        p = Pen(27); p.box(0, 22, 27, 44, 1.6); p.box(0, 66, 27, 88, 1.6); return p
    if c == '+':
        p = Pen(76); p.box(0, 42, 76, 62); p.box(26, 20, 50, 84); return p
    return None


CHARS = ' 0123456789/.,-–PRNDSM:+¹'


class Font:
    """What tools/bake_font.py asks of a font. `size`: the em; the capitals are 0.70 of it."""
    path, axes = 'luma_wide.py', None

    def __init__(self, size):
        self.size, self.cap = size, size * 0.70

    def getmetrics(self): return int(round(self.size * 1.02)), int(round(self.size * 0.30))

    def getlength(self, s, features=None):
        n = 0.0
        for c in s:
            g = glyph(c); n += (g.w + 2 * SIDE if g else 40) * self.cap / 100
        return n

    def getbbox(self, c, anchor='ls', features=None):
        g = glyph('N' if c in 'Hx' else c)
        if not g: return 0, 0, 0, 0
        k = self.cap / 100; return int(round(SIDE * k)), -int(round(self.cap)), int(round((SIDE + g.w) * k)), 0

    def draw(self, c, w, h):
        return glyph(c).im.resize((w, h), Image.LANCZOS)


if __name__ == '__main__':
    im = Image.new('L', (2000, 330), 0); x = 10; y = 10
    for c in '0123456789PRNDSM/-.':
        g = glyph(c); t = g.im.resize((int(g.w * 1.02), 102), Image.LANCZOS)
        if x + t.width > 1990: x = 10; y += 120
        im.paste(t, (x, y)); x += t.width + 24
    im.save(sys.argv[1])
