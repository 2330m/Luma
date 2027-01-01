'use strict';
/**
 * mt_vinyl.js - what stands in a cover's place while the phone sends none: the same record in every design, in that design's own colours, turning while the music plays. Pure, Node 8.
 *
 *   GLSL              vec3 vinyl_(vec2 q, float s, vec3 label, vec3 tile): its colour at q px from its middle, s: how large the tile is. Needs nothing else of a shader; no loops, no picture
 *   LABEL, SLATE      bronze and slate blue, iD8 Focus's, in GLSL; of(hex): another colour
 *   turned(a, ms)     its angle (u_spin, radians) after ms more: 33 1/3 turns a minute
 * The light on it stands still, as it does on a real one; the label's print and a faint mark on the vinyl go round.
 */
const TURN = 2 * Math.PI, PER_MS = 100 / 3 / 60000 * TURN;
const LABEL = 'vec3(0.906, 0.588, 0.322)', SLATE = 'vec3(0.38, 0.475, 0.675)', of = (h) => 'vec3(' + [1, 3, 5].map((i) => (parseInt(h.substr(i, 2), 16) / 255).toFixed(3)).join(', ') + ')';
const GLSL = `uniform float u_spin;     // the record: how far it has turned
vec3 vinyl_(vec2 q, float s, vec3 b, vec3 t) {
    q /= s; float g = length(q), o = smoothstep(0.17, 0.20, g); vec2 d = vec2(cos(u_spin), sin(u_spin)), n = q / max(g, 0.01), p = vec2(dot(q, d), dot(q, vec2(-d.y, d.x)));
    float e = min(max(abs(abs(p.y) - 0.062) - 0.01, abs(p.x) - 0.055), length(p - vec2(0.088, 0.0)) - 0.014); vec4 a = clamp((vec4(0.425, 0.13, 0.017, 0.0) - vec4(g, g, g, e)) * s + 0.5, 0.0, 1.0);
    vec3 k = t * (0.84 - q.y * 0.32), c = vec3(0.055, 0.057, 0.072) + 0.04 * smoothstep(0.75, 1.0, cos(g * 105.0)) * o;
    c += vec3(0.20, 0.22, 0.27) * o * pow(abs(dot(n, vec2(0.6, -0.8))), 16.0) + vec3(0.24, 0.25, 0.30) * o * pow(max(dot(n, d), 0.0), 40.0);
    return mix(mix(mix(k, c, a.x), mix(b, b * 0.4, a.w), a.y), vec3(0.05), a.z);
}
`;
const turned = (a, ms) => (a + Math.max(0, Math.min(200, ms)) * PER_MS) % TURN;
module.exports = { GLSL, LABEL, SLATE, of, turned, TURN, PER_MS };
