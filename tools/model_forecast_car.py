#!/usr/bin/env python3
"""model_forecast_car.py - a car of our own for the range prediction: a white sedan as its owner's, without any make's sign, modelled from three outlines (side, plan, section) and seen from
where BMW's own picture is seen: 18.5 degrees up, 46.7 degrees round (measured on a photo of it). render(w, h, px, ox, oy, ss) -> RGBA floats, premultiplied, with its shadow; px: a metre."""
import numpy as np

TH, PH = np.radians(46.7), np.radians(18.5)
F_, R_ = np.array([np.cos(TH), np.sin(TH)]), np.array([np.sin(TH), -np.cos(TH)])      # its length and its right side on the ground
L = 4.96; WHEELS = ((1.02, 0.355), (3.995, 0.355))

def smooth(pts, n=300, k=13):
    a = np.array(pts, float); X = np.linspace(a[0, 0], a[-1, 0], n); Y = np.interp(X, a[:, 0], a[:, 1]); K = np.hanning(k + 2)[1:-1]; K /= K.sum(); return X, np.convolve(np.pad(Y, k // 2, mode='edge'), K, 'valid')
BODY = smooth([(0, .80), (.03, .95), (.09, 1.068), (.20, 1.072), (.50, 1.062), (1.0, 1.045), (1.7, 1.01), (3.2, .99), (3.7, .965), (4.3, .88), (4.7, .77), (4.96, .60)], k=11)
ROOF = smooth([(.52, 1.02), (.80, 1.115), (1.2, 1.262), (1.6, 1.382), (2.05, 1.448), (2.45, 1.455), (2.9, 1.415), (3.25, 1.305), (3.6, 1.165), (3.95, .99), (4.1, .94)], k=15)
UNDER = smooth([(0, .36), (.15, .25), (.5, .20), (4.4, .18), (4.8, .22), (4.96, .30)], k=9)
HALF = smooth([(0, .76), (.05, .83), (.22, .90), (.8, .935), (2.4, .935), (4.1, .925), (4.55, .86), (4.82, .74), (4.96, .56)], k=11)
at = lambda x, c: np.interp(x, c[0], c[1])
smax = lambda a, b, k: np.maximum(a, b) + np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)
smin = lambda a, b, k: np.minimum(a, b) - np.maximum(k - np.abs(a - b), 0) ** 2 / (4 * k)

def parts(p):
    x, y, z = p[..., 0], np.abs(p[..., 1]), p[..., 2]; crease = .011 * np.exp(-((z - .862 - .012 * x) / .050) ** 2) + .011 * np.exp(-((z - .40 - .035 * x) / .07) ** 2)
    sec = np.where(z > .66, (z - .66) * .20, (.66 - z) ** 2 * .30) - crease
    lo = smax(smax((z - at(x, BODY)) * .93, (y - at(x, HALF) + sec) * .97, .075), at(x, UNDER) - z, .05); lo = smax(lo, np.maximum(-x - .05 * (z - .7), x - L), .06)
    hi = smax(smax((z - at(x, ROOF)) * .86, (y - (.815 - (z - .95) * .50)) * .9, .09), .80 - z, .05); hi = np.maximum(hi, np.maximum(.5 - x, x - 4.15)); b = smin(lo, hi, .03)
    for wx, wz in WHEELS: b = smax(b, np.minimum(.400 - np.hypot(x - wx, z - wz), y - .60), .02)
    b = smin(b, np.sqrt(((x - 3.20) / .13) ** 2 + ((y - 1.02) / .12) ** 2 + ((z - 1.035) / .085) ** 2) * .085 - .085, .02)      # the mirrors
    b = np.minimum(b, np.maximum(np.maximum(y - .016, np.maximum((z - 1.435 - (x - 1.50) * .42) * .9, 1.34 - z)), np.maximum(1.50 - x, x - 1.70)))         # the aerial's fin
    t = np.full(x.shape, 9.)
    for wx, wz in WHEELS: t = np.minimum(t, smax(np.hypot(x - wx, z - wz) - .355, np.maximum(y - .915, .66 - y), .035))
    return b, t
sdf = lambda p: np.minimum(*parts(p))
hexa = lambda s: np.array([int(s[i:i + 2], 16) for i in (1, 3, 5)]) / 255.
S = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))

def render(W, H, px, ox, oy, ss=4):
    w, h, k = W * ss, H * ss, px * ss; yy, xx = np.mgrid[0:h, 0:w]; u, v = (xx + .5) / k - ox / px, (oy / px) - (yy + .5) / k
    cam = lambda a: np.stack([a[..., 0] * F_[0] + a[..., 1] * F_[1], a[..., 0] * R_[0] + a[..., 1] * R_[1], a[..., 2]], -1)
    D = cam(np.array([0, np.cos(PH), -np.sin(PH)])); P0 = cam(np.stack([u, v * np.sin(PH), v * np.cos(PH)], -1)); P = P0 - D * 7
    t = np.zeros((h, w)); live = np.ones((h, w), bool); hit = np.zeros((h, w), bool)
    for _ in range(190):
        s = sdf(P[live] + D * t[live][:, None]); ta = t[live] + s * .70; t[live] = ta; ix = np.argwhere(live); got = s < .001; hit[ix[got, 0], ix[got, 1]] = True; dead = got | (ta > 16); live[ix[dead, 0], ix[dead, 1]] = False
        if not live.any(): break
    p = (P + D * t[..., None])[hit]; e = .003; n = np.stack([sdf(p + np.eye(3)[i] * e) - sdf(p - np.eye(3)[i] * e) for i in range(3)], -1); n /= np.linalg.norm(n, axis=1)[:, None]
    b, tt = parts(p); wheel = tt < b; x, y, z = p.T; ay = np.abs(y); near = y > 0; V = -D; nv = np.clip(n @ V, 0, 1); ref = 2 * (n @ V)[:, None] * n - V
    env = lambda r: .12 + .85 * S(.0, .55, r[:, 2]) + .35 * np.exp(-((r[:, 2] - .30) / .08) ** 2); sky = .5 + .5 * n[:, 2]; fr = .04 + .96 * (1 - nv) ** 5
    lamp = np.array([-.30, .42, .86]); lamp /= np.linalg.norm(lamp); dif = np.clip(n @ lamp, 0, 1); fill = np.clip(n @ np.array([-.75, .55, .35]), 0, 1)
    ao = np.clip(.5 + .5 * sdf(p + n * .15) / .15, 0, 1) * np.clip(.6 + .4 * sdf(p + n * .5) / .5, 0, 1)
    li = np.minimum((.44 * sky + .38 * dif + .44 * fill + .15) * ao, 1); cool = S(.25, .80, li)[:, None]
    col = (hexa('#a9bad8')[None] * (1 - cool) + hexa('#fbfcfe')[None] * cool) * li[:, None] + ((fr * .6 + .05) * env(ref) * ao)[:, None] * hexa('#dfe9ff')
    up = S(-.25, .95, ref[:, 2]); glass = hexa('#070b12')[None] * (1 - up)[:, None] + hexa('#4f74b4')[None] * up[:, None] + (.55 * np.exp(-((ref[:, 2] - .42) / .05) ** 2) * (ref[:, 0] < .9) + fr * .5)[:, None] * hexa('#a9c4f2') * .5; put = lambda m, c: np.where(np.asarray(m)[:, None], c, col)
    zr, zt = at(x, ROOF), at(x, BODY); side = (np.abs(n[:, 1]) > .5) & (ay < .90) & (z > zt - .02)
    # the side windows with a bright frame, their pillars; the two screens, the roof's glass
    lowz = zt + .028; top = zr - .072 - .03 * S(3.0, 3.6, x); inside = np.minimum(np.minimum(z - lowz, top - z), np.minimum((x - 1.02 - (z - 1.1) * 1.05) * .7, (3.66 - (z - 1.0) * 1.62 - x) * .5)); ga = side & (inside > 0); frame = side & (inside > -.017) & (inside <= 0)
    col = put(frame, hexa('#08090c')[None] + .10 * env(ref)[:, None]); col = put(ga, glass); col = put(ga & ((np.abs(x - 2.36 - (z - 1.2) * -.08) < .035) | (np.abs(x - 1.43 - (z - 1.15) * .30) < .012)), hexa('#0a0c0f'))
    screen = np.minimum(np.minimum(z - 1.115, 1.405 - z), (.70 - (z - 1.1) * .42 - ay) * .8); back = (n[:, 0] < -.2) & (x < 1.75) & (screen > 0); front = (n[:, 0] > .2) & (x > 2.75) & (z > 1.03) & (z < 1.41) & (ay < .70 - (z - 1.0) * .35); col = put(back | front, glass * (.55 + .55 * S(1.10, 1.40, z))[:, None])
    col = put((n[:, 2] > .88) & (x > 1.98) & (x < 2.86) & (ay < .47), glass * .8)
    # the tail: lamps in a dark frame that reach round the corner, a lid, an empty plate's place, a dark foot with two tail pipes
    lz = .815 + .035 * S(.45, .78, ay); dz = z - lz; tl = (x < .46) & (ay > .36) & ((n[:, 0] < -.25) | (ay > .62)); hh = .045 + .035 * S(.50, .74, ay) - .05 * S(.28, .46, x); lampa = tl & (np.abs(dz) < hh); red = tl & (np.abs(dz) < hh - .018) & (ay > .385) & (x < .42)
    col = put(lampa, hexa('#101216')[None] * (.6 + .6 * sky)[:, None] + .10 * env(ref)[:, None]); bar = np.maximum(np.exp(-((dz - .022 - .03 * S(.5, .8, ay)) / .011) ** 2), np.exp(-((dz + .022 + .02 * S(.5, .8, ay)) / .009) ** 2) * .7); col = put(red, hexa('#6d0710')[None] * (.55 + .7 * sky)[:, None] + bar[:, None] * hexa('#ff5a4a') * .95 + .08 * env(ref)[:, None])
    gap = (x < .32) & (((np.abs(z - .665) < .007) & (ay < .64)) | ((np.abs(ay - .655 + (z - .7) * .10) < .007) & (z > .66) & (z < .76)) | ((np.abs(z - .985) < .006) & (ay < .60) & (n[:, 2] < .5))); col = put(gap, col * .5)
    col = put((n[:, 0] < -.5) & (ay < .262) & (np.abs(z - .745) < .058), hexa('#14161a')); col = put((n[:, 0] < -.5) & (ay < .225) & (np.abs(z - .745) < .038), hexa('#3a3f48')[None] * (.6 + .4 * sky)[:, None])
    col = put((x < .5) & (z < .415 - .05 * S(.45, .80, ay)), hexa('#14161a')[None] * (.6 + .9 * sky)[:, None]); pipe = (x < .25) & (np.abs(ay - .60) < .115) & (np.abs(z - .335) < .038); col = put(pipe, hexa('#c9ced5')[None] * (.5 + .5 * sky)[:, None]); col = put(pipe & (np.abs(ay - .60) < .098) & (np.abs(z - .335) < .024), hexa('#050608')); col = put((x < .40) & (np.abs(z - .515) < .012) & (np.abs(ay - .66) < .12), hexa('#8c0a12'))
    col = put((z < .275) & (x >= .5) & (ay < .95), col * .55)
    # doors, handles, a vent, the head lamp's end
    door = (np.abs(n[:, 1]) > .55) & (z > .30) & (z < zt + .03) & ((np.abs(x - 2.36) < .006) | (np.abs(x - 3.36 + (z - .6) * .05) < .006) | (np.abs(x - 1.42 - .22 * S(.75, .40, z)) < .006)); col = put(door, col * .5); col = put((np.abs(n[:, 1]) > .5) & (np.abs(z - .30) < .006) & (x > 1.45) & (x < 3.4), col * .65)
    for hx in (1.62, 2.60): col = put((np.abs(n[:, 1]) > .5) & (np.abs(x - hx) < .095) & (np.abs(z - .885) < .014), col * .72)
    col = put((np.abs(n[:, 1]) > .5) & (np.abs(x - 3.50 + (z - .62) * -.25) < .018) & (np.abs(z - .60) < .11), hexa('#22252b')); col = put((x > 4.45) & (ay > .60) & (np.abs(z - .715) < .035) & (n[:, 1] > .2), hexa('#1c2430')[None] + .6 * env(ref)[:, None])
    col = put((np.abs(x - 3.20) < .2) & (ay > .96) & (z > .94) & (n[:, 0] < -.35), glass)
    # the wheels: a dark tire, slim bright spokes in pairs
    for wx, wz in WHEELS:
        r, an = np.hypot(x - wx, z - wz), np.arctan2(z - wz, x - wx); m = wheel & (np.abs(x - wx) < .5); rim = r < .272; q = (an / (2 * np.pi) * 5) % 1; sp = (np.abs(np.abs(q - .5) * 2 * np.pi / 5 * np.maximum(r, .03) - (.016 + .17 * r)) < .0155) | (r > .254) | (r < .05)
        c = np.where((rim & sp)[:, None], hexa('#c3c9d2')[None] * (.40 + .75 * dif + .30 * fill)[:, None], np.where(rim[:, None], hexa('#15171b')[None], hexa('#0d0e11')[None] + .07 * sky[:, None] + .05 * np.exp(-((r - .315) / .02) ** 2)[:, None])); col = put(m, c)
    arch = ~wheel & (ay < .875) & (np.minimum(np.hypot(x - WHEELS[0][0], z - .355), np.hypot(x - WHEELS[1][0], z - .355)) < .410) & (z < .76); col = put(arch, hexa('#030405'))
    img = np.zeros((h, w, 4)); img[hit, :3] = np.clip(col, 0, 1) ** .95; img[hit, 3] = 1
    g = P0 + D * (P0[..., 2] / -D[2])[..., None]; dx, dy = np.maximum(np.abs(g[..., 0] - L / 2) - L / 2 + .12, 0), np.maximum(np.abs(g[..., 1]) - .80, 0); shade = .74 * np.exp(-(np.hypot(dx, dy) / .22) ** 1.5) * (1 - img[..., 3]); img[..., 3] += shade
    return img.reshape(H, ss, W, ss, 4).mean((1, 3))

if __name__ == '__main__':
    from PIL import Image
    a = render(216, 124, 40.0, 43, 88, 5); rgb = a[..., :3] / np.maximum(a[..., 3:], 1e-6); im = Image.fromarray((np.dstack([rgb, a[..., 3]]).clip(0, 1) * 255 + .5).astype('uint8'), 'RGBA'); im.save('/tmp/m.png'); print(im.getbbox())
    o = Image.new('RGBA', im.size, (64, 92, 132, 255)); o.alpha_composite(im); big = o.resize((1080, 620), 3); q = Image.open('/tmp/o.png').crop((0, 100, 1080, 640)).convert('RGBA'); c = Image.new('RGB', (1080, 1170)); c.paste(big.convert('RGB'), (0, 0)); c.paste(q.convert('RGB'), (0, 625)); c.save('/tmp/c.png')
