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

module.exports = { Spring };
