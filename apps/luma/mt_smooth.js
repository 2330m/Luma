'use strict';
/**
 * mt_smooth.js - motion for the readouts. Pure, Node 8.
 *
 *   Spring     a critically damped follower: the needle glides to each new rpm at the cluster-render tick (30 a
 *              second) whatever the car's update rate. It takes up the speed the rpm itself has, so it does not trail
 *              behind while the car accelerates, and it never passes the last rpm the car sent
 */

class Spring {
    /** omega: stiffness in rad/s (higher follows faster). */
    constructor(omega) { this.w = omega || 28; this.reset(null); }
    reset(x) { this.x = x; this.v = 0; this.to = x; this.rate = 0; this.age = 0; }
    /** Moves toward target over dt seconds and returns the new value. */
    step(target, dt) {
        if (typeof target !== 'number' || !isFinite(target)) return this.x;
        if (this.x === null) { this.reset(target); return this.x; }
        this.age += Math.max(dt, 0);
        // how fast the rpm itself moves, from one value of the car to the next; without a new one for a while: still
        if (target !== this.to) { this.rate = this.age < 0.4 ? Math.min(Math.max((target - this.to) / Math.max(this.age, 0.02), -12000), 12000) : 0; this.to = target; this.age = 0; }
        else if (this.age > 0.12) this.rate = 0;
        const from = this.x; dt = Math.min(Math.max(dt, 0), 0.1);
        // semi-implicit steps of at most 8 ms keep a stiff spring stable
        const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, w = this.w;
        for (let i = 0; i < n; i++) {
            const a = w * w * (target - this.x) + 2 * w * (this.rate - this.v);
            this.v += a * h;
            this.x += this.v * h;
        }
        if ((target - from) * (target - this.x) < 0 || from === target) { this.x = target; this.v = this.rate; }
        if (Math.abs(target - this.x) < 0.5 && Math.abs(this.v) < 5) { this.x = target; this.v = 0; }
        return this.x;
    }
}

/** From b to a the short way round, in degrees: -180..180. */
const short = (a, b) => ((a - b) % 360 + 540) % 360 - 180;
/**
 * The compass's heading. The car says where it points about once a second, in steps of 1.4 degrees and a moment late; how fast it turns, many times a second.
 * So the turning moves the compass, at once, and the heading only puts it right, slowly, on a straight. Which way round the car counts its turning is not taken
 * for granted: it is used once a corner has shown it (8 degrees of both). Without it the compass glides from heading to heading.
 *   step(now, dt, { fix, at, yaw, speed })   degrees; at: when the fix came; yaw: degrees a second or null; speed: km/h or null
 */
class Heading {
    constructor() { this.votes = 0; this.reset(); }
    /** The heading is lost; which way round the turning counts is kept. */
    reset() { this.x = null; this.v = 0; this.fix = null; this.at = null; this.turned = 0; this.rate = 0; this.bentAt = null; }
    /** 1: the car counts turning left up; -1: turning right; 0: not known yet. */
    get way() { return this.votes >= 8 ? 1 : this.votes <= -8 ? -1 : 0; }
    step(now, dt, o) {
        if (typeof o.fix !== 'number') { this.reset(); return null; }
        dt = Math.min(Math.max(dt, 0), 0.1); const yaw = typeof o.yaw === 'number' ? o.yaw : null, moving = typeof o.speed === 'number' && o.speed > 10;
        if (yaw === null) { this.turned = 0; this.rate = 0; } else { this.turned += yaw * dt; this.rate += (yaw - this.rate) * (1 - Math.exp(-dt / 0.06)); if (Math.abs(yaw) > 2) this.bentAt = now; }
        if (this.at !== o.at) {
            const by = this.fix === null ? 0 : short(o.fix, this.fix), least = Math.min(Math.abs(by), Math.abs(this.turned));
            if (moving && least > 2 && Math.abs(by) < 90) this.votes = Math.max(-40, Math.min(40, this.votes + (by * this.turned < 0 ? least : -least)));
            this.fix = o.fix; this.at = o.at; this.turned = 0;
        }
        if (this.x === null) { this.x = o.fix; this.v = 0; return this.x; }
        const off = short(o.fix, this.x), way = this.way;
        if (yaw !== null && way) {
            const still = typeof o.speed === 'number' && o.speed < 0.5; this.v = still || Math.abs(this.rate) < 0.15 ? 0 : -way * this.rate; let put = 0;
            // the fix is late in a corner, and no truer than its step: it counts on a straight only, 2 s after the last bend
            if (moving && Math.abs(off) > 0.8 && (this.bentAt === null || now - this.bentAt > 2000 || now < this.bentAt)) put = (off - (off > 0 ? 0.8 : -0.8)) * (1 - Math.exp(-dt / (Math.abs(off) > 30 ? 0.4 : 1.5)));
            this.x += this.v * dt + put;
        } else {
            // a spring without overshoot, in steps of at most 8 ms: it starts and stops softly
            const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, w = 5; for (let i = 0; i < n; i++) { this.v += (w * w * short(o.fix, this.x) - 2 * w * this.v) * h; this.x += this.v * h; }
        }
        this.x = (this.x + 360) % 360; return this.x;
    }
}

/**
 * The compass's movement as the renderer plays it by itself, on every picture it draws: a list of keys (ms, degrees) that runs a little ahead of the heading and
 * comes to rest if no other follows. A new list begins where the one before has got to, so there is no jump; none is sent while the picture is right.
 * The degrees go on past north and are always over 0: 0 and under means that nothing has been played.
 *   step(now, x, v, send)   x: degrees, v: degrees a second; send(keys) returns whether they went
 */
class Play {
    constructor() { this.reset(); }
    reset() { this.keys = null; this.t = 0; }
    /** Where the picture is now. */
    at(now) {
        const k = this.keys; if (!k) return null; const t = now - this.t; if (t <= 0) return k[0][1];
        for (let i = 1; i < k.length; i++) if (t < k[i][0]) return k[i - 1][1] + (k[i][1] - k[i - 1][1]) * (t - k[i - 1][0]) / (k[i][0] - k[i - 1][0]);
        return k[k.length - 1][1];
    }
    step(now, x, v, send) {
        const is = this.at(now), age = now - this.t;
        if (is !== null && age >= 0) { const off = Math.abs(short(x, is)); if (age < 60 || (off < 0.1 && (Math.abs(v) < 0.1 || age < 180))) return false; }
        const from = is === null ? x : is, a = from - 360 * Math.floor(from / 360) + 360, to = a + short(x, from), r = (n) => Math.round(n * 100) / 100;
        const keys = [[0, r(a)], [100, r(to + v * 0.1)], [250, r(to + v * 0.25)], [400, r(to + v * 0.34)], [550, r(to + v * 0.36)]];
        if (!send(keys)) return false; this.keys = keys; this.t = now; return true;
    }
}

/**
 * A needle that runs evenly from one value of the car to the next, and takes about as long for it as the next one will take to come: on a steady pull it
 * moves as far on every picture. It is that one step behind (60 to 230 ms) and never past what the car said.
 *   step(target, now)   now: ms; returns where it is, null while there is no value
 */
class Glide {
    constructor() { this.reset(null); }
    reset(x) { this.x = this.from = this.to = x; this.at = null; this.every = 100; }
    step(target, now) {
        if (!(typeof target === 'number' && isFinite(target))) { this.reset(null); return null; }
        if (this.x === null || (this.at !== null && now < this.at)) { this.reset(target); return target; }
        if (this.at !== null) { const k = (now - this.at) / Math.max(60, this.every * 1.15); this.x = k >= 1 ? this.to : this.from + (this.to - this.from) * k; }
        if (target !== this.to) {
            const gap = this.at === null ? Infinity : now - this.at; this.every = gap <= 400 ? this.every * 0.6 + Math.min(200, gap) * 0.4 : 100;      // after a rest: as if they came ten times a second
            this.from = this.x; this.to = target; this.at = now;
        }
        return this.x;
    }
}

module.exports = { Play, Heading, Spring, Glide };
