'use strict';
/**
 * mt_smooth.js - motion for the readouts. Pure, Node 8.
 *
 *   Spring     a critically damped follower: the needle glides to each new rpm without overshoot, at the
 *              cluster-render tick (30 a second) whatever the car's update rate
 */

class Spring {
    /** omega: stiffness in rad/s (higher follows faster). */
    constructor(omega) { this.w = omega || 28; this.x = null; this.v = 0; }
    reset(x) { this.x = x; this.v = 0; }
    /** Moves toward target over dt seconds and returns the new value. */
    step(target, dt) {
        if (typeof target !== 'number' || !isFinite(target)) return this.x;
        if (this.x === null) { this.x = target; this.v = 0; return this.x; }
        dt = Math.min(Math.max(dt, 0), 0.1);
        // semi-implicit steps of at most 8 ms keep a stiff spring stable
        const n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n, w = this.w;
        for (let i = 0; i < n; i++) {
            const a = w * w * (target - this.x) - 2 * w * this.v;
            this.v += a * h;
            this.x += this.v * h;
        }
        if (Math.abs(target - this.x) < 0.5 && Math.abs(this.v) < 5) { this.x = target; this.v = 0; }
        return this.x;
    }
}

module.exports = { Spring };
