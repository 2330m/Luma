'use strict';
/**
 * mt_glass_shaders.js - the Glass Wing design's fragment shaders (GLSL ES 1.00). Node 8. Kept inside what KOMBIs were seen
 * to take (docs/RESEARCH.md): few texture reads a pixel, no loops, alpha times u_alive (the watchdog).
 *
 * What stands still on a wing (frame, channel, numerals, glass, empty cards) is a painted picture, u_base (tools/bake_glass.js):
 * one read instead of blurs and gradients. The shader adds what moves. One shader draws both wings, the right one folded onto the
 * left (m), and places everything by its distance in from the leaning frame (o).
 */
const G = require('./mt_glass_geom');
const { HEAD, OUT, f, rgb } = require('./mt_ring_shaders');

const v2 = (p) => 'vec2(' + f(p[0]) + ', ' + f(p[1]) + ')';
const rgb8 = (c) => rgb('#' + c.map((v) => (v < 16 ? '0' : '') + v.toString(16)).join(''));

/** The polygon moved in by r: each edge shifted, neighbours met again. */
function inset(pts, r) {
    const n = pts.length, L = pts.map((a, i) => {
        const b = pts[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy);
        return { p: [a[0] - dy / l * r, a[1] + dx / l * r], d: [dx, dy] };          // clockwise on the screen: inside is to the right
    });
    return pts.map((_, i) => {
        const a = L[(i + n - 1) % n], b = L[i], c = a.d[0] * b.d[1] - a.d[1] * b.d[0];
        const t = ((b.p[0] - a.p[0]) * b.d[1] - (b.p[1] - a.p[1]) * b.d[0]) / c;
        return [a.p[0] + a.d[0] * t, a.p[1] + a.d[1] * t];
    });
}
/** The center panel: distance to its rounded outline, under 0 inside. It is its own mirror image, so three edges are enough. */
function tray() {
    const P = inset(G.TRAY, G.ROUND), at = (a, b, k) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.sqrt(dx * dx + dy * dy);
        return `    e = m - ${v2(a)}; e -= ${v2([dx, dy])} * clamp(dot(e, ${v2([dx / l / l * 1000, dy / l / l * 1000])}) * 0.001, 0.0, 1.0); dd = min(dd, dot(e, e)); s = max(s, dot(m - ${v2(a)}, ${v2([dy / l, -dx / l])}));\n`;
    };
    const mid = (p) => [960, p[1]];
    return `float tray(vec2 p) {
    vec2 m = vec2(960.0 - abs(p.x - 960.0), p.y), e; float dd = 1e6, s = -1e3;
${at(P[4], P[5])}${at(P[5], P[0])}${at(P[0], mid(P[0]))}${at(mid(P[4]), P[4])}    return (s > 0.0 ? 1.0 : -1.0) * sqrt(dd) - ${f(G.ROUND)};
}
`;
}

/** The ground: near black with a breath of each wing's colour, and windows onto BMW's gear letter, AUTO H, the (P) and the hosted map. */
function ground() {
    return HEAD + tray() + `
uniform vec3 u_base;
uniform vec4 u_gearWin;
uniform vec4 u_holdWin;
uniform vec4 u_parkWin;
uniform float u_map;     // 1: the phone's map shows through the center panel; -1: the panel is opaque
uniform vec3 u_left;     // each wing's glow on the ground
uniform vec3 u_right;
float win(vec2 p, vec4 r, float f) {
    if (r.z <= 0.0) return 1.0;
    vec2 q = max(r.xy - p, p - r.xy - r.zw);
    return smoothstep(-f, 0.0, max(q.x, q.y));
}
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    // under the middle of the center panel: open where the phone shows its map, else covered by the panel
    if (p.x > 724.0 && p.x < 1196.0 && p.y > 146.0 && p.y < 544.0 && u_map != 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, u_map > 0.5 ? 0.0 : u_alive); return; }
    vec3 col = u_base;
    vec2 e = vec2(420.0 - 960.0 + abs(p.x - 960.0), p.y - 320.0);
    float q = dot(e, e), side = min(p.x, 1920.0 - p.x);
    if (p.y < 616.0 && q < 313600.0 && side > 165.0) {          // the glow; round BMW's signs it is black
        float r = sqrt(q) / 560.0, far = clamp(r / 0.55, 0.0, 1.0);
        vec3 hue = (p.x < 960.0 ? u_left : u_right) * (1.0 - 0.52 * far);
        col = max(col, hue * (0.55 * (0.55 - 0.22 * far) * clamp((1.0 - r) / 0.45, 0.0, 1.0) * smoothstep(165.0, 330.0, side) * cov(p.y - 615.0)));
    }
    float a = p.x > 1180.0 && (p.y < 280.0 || p.y > 640.0) ? win(p, u_gearWin, 0.01) * win(p, u_holdWin, 3.0) * win(p, u_parkWin, 3.0) : 1.0;
    if (u_map > 0.5 && p.x > 616.0 && p.x < 1304.0) a *= 1.0 - cov(tray(p) + 1.0);
    gl_FragColor = vec4(col * u_bright, a * u_alive);
}
`;
}

/** The center panel: its glass and rim, the page dots, and each page's shapes (the words are text layers). */
function mid() {
    const V = G.COVER, half = V.size / 2, r = V.size * 0.082;
    return HEAD + tray() + `
uniform float u_page;    // 0 map, 1 tires, 2 trip, 3 media
uniform float u_prog;    // media: the song's progress; below 0 none
uniform vec4 u_pill;     // map: y, z half the turn banner's and the arrival pill's width; 0 none
uniform vec4 u_warn;     // a tire, 0 fine, 1 amber, 2 red: front left, front right, rear left, rear right
uniform vec4 u_ca;       // media: the cover's colour (as at half lightness), and how much darker it is as a large area
uniform vec4 u_cb;       // and a second one
uniform float u_art;     // 1: there is a cover
uniform vec3 u_top;      // the panel's ground, top and bottom, in the left wing's colour; and the rim's two ends
uniform vec3 u_low;
uniform vec3 u_tire;
uniform vec3 u_left;
uniform vec3 u_right;
uniform sampler2D u_cover;
float box(vec2 q, vec2 h, float r) { vec2 a = abs(q) - h + r; return length(max(a, vec2(0.0))) + min(max(a.x, a.y), 0.0) - r; }
// the colour lighter than half: l from 0.5 to 1
vec3 lift(vec3 c, float l) { return mix(c, vec3(1.0), l * 2.0 - 1.0); }
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    // 4 page dots under the panel
    if (p.y > 566.0) {
        float i = clamp(floor((p.x - 960.0) / ${f(G.DOTS.step)} + 2.0), 0.0, 3.0), on = 1.0 - step(0.5, abs(i - u_page));
        gl_FragColor = vec4(mix(${rgb('#94a3b8')}, ${rgb('#f1f5f9')}, on) * u_bright, mix(0.4, 1.0, on) * cov(length(p - vec2(960.0 + (i - 1.5) * ${f(G.DOTS.step)}, ${f(G.DOTS.y)})) - 5.0 - 0.5 * on) * u_alive);
        return;
    }
    float d = tray(p), song = step(2.5, u_page);
    vec4 acc = vec4(0.0);
    vec2 c = p - vec2(960.0, 344.0);
    if (d < 1.0) {
        if (song > 0.5) {
            float v = (p.y - 120.0) / 450.0;
            vec3 g = u_ca.rgb * u_ca.a * 2.0 * (v < 0.55 ? mix(0.21, 0.12, v / 0.55) : mix(0.12, 0.06, (v - 0.55) / 0.45));
            g = mix(g, u_ca.rgb * u_ca.a * 0.92, 0.55 * clamp(1.0 - length(p - vec2(830.4, 246.0)) / 351.0, 0.0, 1.0));
            g = mix(g, u_cb.rgb * u_cb.a * 0.84, 0.42 * clamp(1.0 - length(p - vec2(1176.0, 480.0)) / 315.0, 0.0, 1.0));
            acc = vec4(g, 1.0);
            vec2 q = p - ${v2([V.x + half, V.y + half])};
            float k = box(q, ${v2([half, half])}, ${f(r)});
            acc = over(acc, u_ca.rgb * 1.1, 0.5 * (1.0 - smoothstep(-10.0, 44.0, k)));
            if (k < 1.0) {
                vec3 pic = texture2D(u_cover, (p - ${v2([V.x, V.y])}) * ${f(1 / V.size)}).rgb;
                if (u_art < 0.5) {                                   // no cover: a tile with a note
                    float t = (q.x + q.y + ${f(V.size)}) / ${f(V.size * 2)};
                    pic = t < 0.5 ? mix(lift(u_ca.rgb, 0.56), u_ca.rgb * 0.8, t * 2.0) : mix(u_ca.rgb * 0.64, u_ca.rgb * 0.4, t * 2.0 - 1.0);
                    vec2 n = q / 2.1;
                    float note = min(min(length((n - vec2(-14.0, 20.0)) * vec2(1.0, 1.25)) - 9.0, length((n - vec2(18.0, 14.0)) * vec2(1.0, 1.25)) - 9.0), min(max(abs(n.x + 6.5) - 1.6, abs(n.y) - 20.0), max(abs(n.x - 25.5) - 1.6, abs(n.y + 6.0) - 20.0)));
                    pic = mix(pic, vec3(1.0), cov(min(note, max(abs(n.x - 9.5) - 17.6, abs(n.y + 21.0 + (n.x - 9.5) * 0.19) - 4.0)) * 2.1));
                }
                pic = mix(pic, vec3(1.0), 0.05 * step(0.0, q.x - 24.0 - (q.y + ${f(half)}) * 0.12));
                acc = over(acc, pic, cov(k));
            }
            acc = over(acc, lift(u_ca.rgb, 0.74), 0.85 * cov(abs(k) - 1.0));
        } else if (u_page > 0.5) acc = vec4(mix(u_top, u_low, clamp((p.y - 134.0) / 422.0, 0.0, 1.0)), 1.0);
        if (u_page > 0.5 && u_page < 1.5) {                          // the car from above
            float body = box(c, vec2(54.0, 118.0), 38.0);
            acc = over(acc, u_top * (2.4 - 0.95 * clamp(c.y / 236.0 + 0.5, 0.0, 1.0)), 0.52 * cov(body));
            acc = over(acc, ${rgb8([160, 182, 214])}, 0.75 * cov(abs(body) - 1.1));
            float glass = min(box(c + vec2(0.0, 44.0), vec2(38.0, 20.0), 11.0), box(c - vec2(0.0, 49.0), vec2(36.0, 17.0), 10.0));
            acc = over(acc, ${rgb8([160, 182, 214])}, 0.45 * cov(abs(glass) - 1.1));
            vec2 w = vec2(abs(c.x) - 55.0, c.y < 0.0 ? c.y + 54.0 : c.y - 62.0);
            float low = c.y < 0.0 ? (c.x < 0.0 ? u_warn.x : u_warn.y) : (c.x < 0.0 ? u_warn.z : u_warn.w), tyre = box(w, vec2(7.0, 20.0), 4.0);
            vec3 hue = low > 1.5 ? ${rgb('#ff3b30')} : mix(u_tire, ${rgb('#ff9f0a')}, low);
            acc = over(acc, hue, max(cov(tyre), 0.42 * (1.0 - smoothstep(0.0, 12.0, tyre))));
        }
        if (song < 0.5) { vec2 h = vec2(c.x, (p.y - 134.0) / 0.24); acc = over(acc, mix(u_left, vec3(1.0), 0.16), 0.42 * clamp(1.0 - length(h) / 270.0, 0.0, 1.0)); }
        if (u_pill.y + u_pill.z > 0.0) {
            float t = u_pill.y > 0.0 ? box(p - vec2(960.0, 184.0), vec2(u_pill.y, 24.0), 11.0) : 1e3, b = u_pill.z > 0.0 ? box(p - vec2(960.0, 508.0), vec2(u_pill.z, 24.0), 11.0) : 1e3, k = min(t, b);
            acc = over(acc, vec3(0.0), 0.45 * (1.0 - smoothstep(-6.0, 14.0, k)));
            acc = over(acc, u_top, 0.95 * cov(k)); acc = over(acc, u_left, 0.62 * cov(abs(k) - 0.8));
        }
        if (song > 0.5 && u_prog >= 0.0) {                           // how far the song is
            float x = p.x - 800.0, b = box(p - vec2(960.0, 499.0), vec2(160.0, 3.0), 3.0), e = 320.0 * u_prog;
            acc = over(acc, vec3(1.0), 0.17 * cov(b));
            acc = over(acc, mix(lift(u_cb.rgb, 0.58), lift(u_ca.rgb, 0.60), clamp(x / 200.0, 0.0, 1.0)), cov(b) * cov(x - e));
            acc = over(acc, vec3(1.0), cov(max(abs(x - e) - 1.2, abs(p.y - 499.0) - 6.0)));
        }
        acc *= cov(d);
    }
    // the rim, blue to red, or the cover's own; and a flare on its top edge
    float t = clamp((p.x - 618.0) / 684.0, 0.0, 1.0);
    float blend = t < 0.5 ? 0.34 * t : t < 0.8 ? 0.17 + 1.23 * (t - 0.5) : 0.54 + 2.3 * (t - 0.8);
    vec4 rim = vec4(mix(u_left, u_right, blend), 0.95 - 0.15 * min(t, 1.0 - t) * 2.0);
    if (song > 0.5) rim = vec4(t < 0.6 ? mix(lift(u_ca.rgb, 0.60), u_ca.rgb * 0.96, t / 0.6) : mix(u_ca.rgb * 0.96, lift(u_cb.rgb, 0.58), (t - 0.6) / 0.4), 0.92);
    acc = over(acc, rim.rgb, rim.a * cov(abs(d) - 1.2));
    float x = clamp(1.0 - abs(c.x) / 130.0, 0.0, 1.0), y = abs(p.y - 134.0);
    acc = over(acc, mix(mix(u_left, vec3(1.0), 0.35), lift(u_ca.rgb, 0.65), song), 0.30 * x * exp(-y * y / 70.0));
    acc = over(acc, vec3(1.0), x * cov(y - 1.5));
    ${OUT}
}
`;
}

/** One wing: its painted picture, the light in the channel, the pointer, the shift light, the cards' bars, the big figures, the badge. */
function wing() {
    const R = G.RECT_L, reach = (G.BAND[1] - G.BAND[0]) * 0.767;
    const slope = [(G.outerX(G.BEND) - G.outerX(G.TOP)) / (G.BEND - G.TOP), (G.outerX(G.BOT) - G.outerX(G.BEND)) / (G.BOT - G.BEND)];
    const lean = (k) => 1 / Math.sqrt(1 + k * k), CORNER = 32.8;
    // the glass's outer corner: the middle of its rounding, and the way along both edges from there
    const along = [[-slope[0] * lean(slope[0]), -lean(slope[0])], [slope[1] * lean(slope[1]), lean(slope[1])]];
    const nx = [lean(slope[0]), -slope[0] * lean(slope[0])], ny = [lean(slope[1]), -slope[1] * lean(slope[1])], det = nx[0] * ny[1] - nx[1] * ny[0];
    const K = [G.outerX(G.BEND) + G.GLASS + CORNER * (ny[1] - nx[1]) / det, G.BEND + CORNER * (nx[0] - ny[0]) / det];
    const card = (i) => {
        const c = G.CARDS[i], y0 = c.bottom - 16, y1 = c.top + 16, u = 'u_c' + i, v = 'u_ratio.' + (i ? 'y' : 'x');
        return `{
        // the small slanted gauge beside the words: a bar, or from the middle (2); a song (3) has none
        float two = step(1.5, ${u}.a) * step(${u}.a, 2.5), yv = mix(${f(y0)}, ${f(y1)}, ${v}), yf = mix(${f(y0)}, ${f((y0 + y1) / 2)}, two), g = o - ${f(G.GLASS + 20)};
        if (${u}.a > 0.5 && ${u}.a < 2.5 && g > -14.0 && g < 40.0) {
            float slab = max(max(-g, g - 15.0) * cs, max(${f(y1)} - p.y, p.y - ${f(y0)}));
            acc = over(acc, mix(u_near, vec3(1.0), 0.22), 0.25 * cov(slab));
            float lit = max(max(-g, g - 15.0) * cs, max(min(yv, yf) - p.y, p.y - max(yv, yf)));
            float on = step(1.0, abs(yf - yv));
            acc = over(acc, ${u}.rgb, on * max(0.34 * (1.0 - smoothstep(0.0, 11.0, lit)), cov(lit)));
            acc = over(acc, mix(${u}.rgb, vec3(1.0), 0.38), on * cov(lit) * clamp(1.0 - abs(p.y - yv) / max(abs(yf - yv) * 0.35, 1.0), 0.0, 1.0));
            acc = over(acc, vec3(0.8), 0.5 * cov(max(abs(g - 21.5) - 2.5, min(abs(p.y - ${f(y1 + 1)}), abs(p.y - ${f(y0 - 1)})) - 1.0)));
            float tip = max(abs(g - 9.5) - 10.5, abs(p.y - yv) - 1.3);
            acc = over(acc, vec3(1.0), max(cov(tip), 0.0));
        }
        // the long bar under them
        float w = ${u}.a > 2.5 ? ${f(c.songRoom)} : ${f(c.room)}, x = m.x - (${u}.a > 2.5 ? ${f(c.song)} : ${f(c.text)}), yb = p.y - (${u}.a > 2.5 ? ${f(c.bottom - 17)} : ${f(c.bottom - 16)});
        if (${u}.a > 0.5 && x > -8.0 && x < w + 8.0 && abs(yb) < 11.0) {
            if (${u}.a > 1.5) x = mix(x, w - x, R);                  // from the left on both wings; a level grows from the frame
            float track = length(vec2(max(abs(x - w * 0.5) - w * 0.5 + 3.0, 0.0), yb)) - 3.0, e = w * ${v}, b = two * w * 0.5;
            acc = over(acc, vec3(1.0), 0.17 * cov(track));
            float fill = max(track, max(min(b, e) - x, x - max(b, e)));
            acc = over(acc, mix(${u}.rgb, mix(${u}.rgb, vec3(1.0), 0.38), clamp(x / w, 0.0, 1.0)), step(1.0, abs(e - b)) * max(cov(fill), 0.30 * (1.0 - smoothstep(0.0, 6.0, fill))));
            acc = over(acc, ${rgb8([226, 234, 246])}, two * 0.7 * cov(max(abs(x - w * 0.5) - 1.0, abs(yb) - 6.0)));
            acc = over(acc, vec3(1.0), cov(max(abs(x - e) - 1.2, abs(yb) - 6.0)));
        }
    }`;
    };
    return HEAD + `
uniform vec2 u_side;     // -1 left, 1 right; 1: the red begins elsewhere than in the painted picture
uniform vec2 u_halo;     // right: the green shift light, and the red one's bright middle; -1 none
uniform vec3 u_near;     // the wing's light: at the pointer, under it, at the scale's end
uniform vec3 u_body;
uniform vec3 u_end;
uniform float u_val;     // the scale's value, 0..1; -1 none
uniform vec4 u_c0;       // the cards' accents, and what their bars are: 0 none, 1 a level, 2 from the middle, 3 a song
uniform vec4 u_c1;
uniform vec2 u_ratio;
uniform vec4 u_dst[3];
uniform vec4 u_src[3];
uniform vec4 u_badge;    // right: its colour, half its width; 0 none
uniform vec4 u_back;     // its ground, opacity
uniform vec4 u_zone;     // where on the frame the red begins, and the yellow line before it (mt_redline.js)
uniform vec3 u_icon;     // the icon's number (-1 none), its left edge; the big figures' softness
uniform sampler2D u_base;
uniform sampler2D u_sheet;
uniform sampler2D u_atlas;
void main() {
    vec2 p = u_rect.xy + v_uv * u_rect.zw;
    float R = step(0.0, u_side.x);
    vec2 m = vec2(mix(p.x, 1920.0 - p.x, R), p.y);
    vec4 b = texture2D(u_base, v_uv);
    vec4 acc = vec4(b.rgb * b.a, b.a);
    float up = step(p.y, ${f(G.BEND)}), cs = mix(${f(lean(slope[1]))}, ${f(lean(slope[0]))}, up);
    float o = m.x - ${f(G.outerX(G.BEND))} - (p.y - ${f(G.BEND)}) * mix(${f(slope[1])}, ${f(slope[0])}, up);
    // outside the frame's light only the painted numerals; between and beside the cards nothing at all: done
    if (o < -34.0 || (o > 116.0 && b.a < 0.002)) { ${OUT} return; }
    if (o < 100.0) {
        // past the redline the light is red, whatever colour the wing has
        float past = dot(m - u_zone.xy, vec2(0.643, -0.767)), zone = R * step(0.0, past);
        vec3 hue = mix(u_near, ${rgb8([255, 62, 56])}, zone);
        float in_ = cov(max(${f(G.BAND[0])} - o, o - ${f(G.BAND[1])}) * cs) * cov(max(${f(G.S1 - 5)} - p.y, p.y - ${f(G.S0 + 3)}));
        float yv = mix(${f(G.S0)}, ${f(G.S1)}, u_val), y = p.y - yv, on = step(0.0, u_val);
        if (R * in_ * u_side.y > 0.0) acc = over(acc, mix(u_body * 0.35, mix(${rgb8([255, 36, 36])}, ${rgb8([132, 15, 22])}, clamp((o - 14.0) / 22.0, 0.0, 1.0)), zone), in_);
        if (in_ > 0.0 && on > 0.5) {
            float t = y / (${f(G.S0 + 4)} - yv);
            vec4 near = vec4(hue, 1.0), far = vec4(mix(u_end, vec3(0.7686, 0.0392, 0.1098), zone), 0.81), mid_ = vec4(mix(u_body, vec3(0.9647, 0.0941, 0.1412), zone), 0.92);
            vec4 l = t < 0.22 ? mix(near, mid_, clamp(t / 0.22, 0.0, 1.0)) : mix(mid_, far, clamp((t - 0.22) / 0.78, 0.0, 1.0));
            acc = over(acc, l.rgb, l.a * in_ * cov(-y) * step(0.002, u_val));
            acc = over(acc, hue, 0.62 * in_ * (y < 0.0 ? clamp(1.0 + y / 44.0, 0.0, 1.0) : clamp(1.0 - y / 22.0, 0.0, 1.0)));
        }
        // the yellow line, along the frame up to the redline
        if (R > 0.5) acc = over(acc, ${rgb('#ffc21a')}, cov(max(past, dot(u_zone.zw - m, vec2(0.643, -0.767)))) * cov(max(${f(G.BAND[0])} - o, o - ${f(G.BAND[0] + 9)}) * cs));
        // the ticks and the fuel cut's mark over the light, and a line where the red begins
        acc = over(acc, ${rgb('#f2f7ff')}, texture2D(u_sheet, v_uv).r * step(82.0, p.y));
        if (R > 0.5) {
            vec2 q = m - u_zone.xy + vec2(5.0, 4.0), l = ${v2([reach * 0.767 + 5, reach * 0.643 + 4])};
            float k = length(q - l * clamp(dot(q, l) / dot(l, l), 0.0, 1.0));
            acc = over(acc, ${rgb('#ff3a34')}, 0.55 * exp(-k * k / 95.0)); acc = over(acc, ${rgb('#ff7a70')}, cov(k - 2.0));
        }
        if (on > 0.5) {
            float end = max(max(${f(G.BAND[0] - 3)} - o, o - ${f(G.BAND[1] + 1)}), 0.0);
            acc = over(acc, hue, 0.62 * exp(-(y * y + end * end) / 150.0));
            acc = over(acc, vec3(1.0), cov(end - 0.5) * cov(abs(y) - 2.75));
        }
    }
    // the shift light: only between the thin inner line and the glass, along its slanted edge
    if (R > 0.5 && u_halo.x + u_halo.y > -2.0 && o > ${f(G.LINE + 1)} && o < ${f(G.GLASS + 14)} && p.y > 104.0 && p.y < 346.0) {
        // the distance out from the glass, round its corner too
        vec2 q = m - ${v2(K)};
        float g = dot(q, ${v2(along[0])}) < 0.0 && dot(q, ${v2(along[1])}) < 0.0 ? length(q) - ${f(CORNER)} : (${f(G.GLASS)} - o) * cs;
        float k = abs(g - 2.3), a = clamp((p.y - 108.0) / 33.0, 0.0, 1.0) * clamp((344.0 - p.y) / 28.0, 0.0, 1.0) * cov((${f(G.LINE + 2)} - o) * cs) * cov(0.5 - g);
        if (u_halo.y >= 0.0) {
            acc = over(acc, ${rgb8([255, 40, 40])}, a * (0.62 + 0.38 * u_halo.y) * max(cov(k - 10.0), 0.75 * exp(-(k - 10.0) * (k - 10.0) / 110.0)));
            acc = over(acc, ${rgb8([255, 226, 220])}, a * u_halo.y * max(cov(k - 5.5), 0.45 * exp(-(k - 5.5) * (k - 5.5) / 24.0)));
        } else acc = over(acc, ${rgb8([44, 226, 104])}, a * u_halo.x * max(cov(k - 7.0), 0.85 * exp(-(k - 7.0) * (k - 7.0) / 130.0)));
    }
    if (o >= 100.0) {
        acc = over(acc, ${rgb('#c2cbd9')}, texture2D(u_sheet, v_uv).r * step(82.0, p.y));
        if (p.y > ${f(G.CARDS[0].top)}) ${'{'}
            if (p.y < ${f(G.CARDS[0].bottom)}) ${card(0)}
            else ${card(1)}
        }
    }
    if (p.y > 130.0 && p.y < 262.0) {
        float g = 0.0;
${[0, 1, 2].map((i) => `        { vec2 c = p - u_dst[${i}].xy; if (c.x >= 0.0 && c.y >= 0.0 && c.x < u_dst[${i}].z && c.y < u_dst[${i}].w) g = max(g, texture2D(u_atlas, u_src[${i}].xy + c / u_dst[${i}].zw * u_src[${i}].zw).r); }`).join('\n')}
        acc = over(acc, vec3(0.0), 0.30 * smoothstep(0.30, 0.5, g));
        acc = over(acc, mix(vec3(1.0), ${rgb('#c9cfd8')}, clamp((p.y - 196.0) / 32.0, 0.0, 1.0)), smoothstep(0.5 - u_icon.z, 0.5 + u_icon.z, g));
    }
    if (u_badge.a > 0.0) {
        vec2 q = abs(p - ${v2([G.BADGE.x, G.BADGE.y])});
        float k = length(vec2(max(q.x - u_badge.a + ${f(G.BADGE.h / 2)}, 0.0), q.y)) - ${f(G.BADGE.h / 2)};
        if (k < 2.0) {
            acc = over(acc, u_back.rgb, u_back.a * cov(k)); acc = over(acc, u_badge.rgb, cov(abs(k) - 1.0));
            vec2 c = p - vec2(u_icon.y, ${f(G.BADGE.y - G.ICON / 2)});
            if (u_icon.x >= 0.0 && c.x > 0.0 && c.x < ${f(G.ICON)} && c.y > 0.0 && c.y < ${f(G.ICON)})
                acc = over(acc, u_badge.rgb, texture2D(u_sheet, (vec2(c.x + 4.0 + u_icon.x * ${f(G.ICON)}, c.y + 4.0)) / ${v2([R.w, R.h])}).r);
        }
    }
    ${OUT}
}
`;
}

module.exports = { ground, mid, wing, inset };
