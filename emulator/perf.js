'use strict';
/**
 * How much work each design is: the app's processor time, the messages it sends, and how long its shaders take to draw.
 * Compares one version of Luma with another on the same computer. It is not the car: neither the head unit's processor nor the
 * KOMBI's graphics are here.
 *
 *   node emulator/perf.js [--seconds 12] [--node /path/to/node8] [--json file] [--map] [ring] [apex] [vista] [boomerang] [mwing] [slant] [gallery] [id8drive] [msport] [horizon]
 */
const path = require('path'), fs = require('fs'), { spawn, execSync } = require('child_process');
const { chromium } = require('playwright');
const ROOT = path.resolve(__dirname, '..'), args = process.argv.slice(2), opt = (k, d) => (args.indexOf(k) >= 0 ? args[args.indexOf(k) + 1] : d);
const SECONDS = Number(opt('--seconds', 12)), NODE = opt('--node', null), PORT = 8800 + Math.floor(Math.random() * 300);
const only = args.filter((a) => ['ring', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport', 'horizon'].indexOf(a) >= 0), sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const app = (d) => ({ action: 'app', value: d }), set = (key, value) => app({ do: 'set', key, value });
const MODE = { ring: 'mtrack', apex: 'apex', vista: 'vista', boomerang: 'boomerang', mwing: 'mwing', slant: 'slant', gallery: 'gallery', id8drive: 'id8drive', msport: 'msport', horizon: 'meridian' };
const MAP = args.indexOf('--map') >= 0;      // --map: with a phone's map in the center
const still = { action: 'manual', value: { rpm: 2100, speed: 68, gear: 5, stage: 'D', oil: 95, coolant: 92, fuelL: 33, range: 480 } };
const SONG = { action: 'song', value: { title: 'Midnight Drive', artist: 'The Night Run', cover: 3 } };

(async () => {
    const sargs = [path.join(__dirname, 'server.js'), '--no-centre', '--port', String(PORT), '--quiet']; if (NODE) sargs.push('--node', NODE);
    const srv = spawn(process.execPath, sargs, { cwd: ROOT, stdio: 'ignore' });
    const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), out = {};
    try {
        const page = await browser.newPage({ viewport: { width: 1920, height: 720 } });
        for (let i = 0; i < 40; i++) { try { await page.goto('http://localhost:' + PORT + '/?only=1&car=0'); break; } catch (e) { await sleep(500); } }
        await page.waitForFunction(() => window.__emu && window.__emu.app && window.__emu.app.showing, null, { timeout: 40000 });
        const post = (m) => page.evaluate((x) => window.__emu.post(x), m);
        const pid = Number(execSync("pgrep -P " + srv.pid + " -f run_app.js").toString().trim().split('\n')[0]);
        const cpu = () => { const f = fs.readFileSync('/proc/' + pid + '/stat', 'utf8').split(') ')[1].split(' '); return (Number(f[11]) + Number(f[12])) * 10; };      // ms
        const msgs = () => page.evaluate(() => window.__emu.scene.msgs);
        const measure = async () => { const c = cpu(), m = await msgs(), t = Date.now(); await sleep(SECONDS * 1000); const s = (Date.now() - t) / 1000; return { cpu: +((cpu() - c) / s / 10).toFixed(2), msgs: +(((await msgs()) - m) / s).toFixed(1) }; };
        for (const d of only.length ? only : ['ring', 'apex', 'vista', 'boomerang', 'mwing', 'slant', 'gallery', 'id8drive', 'msport', 'horizon']) {
            for (const m of [set('modeSport', MODE[d]), { action: 'mode', value: 1 }, SONG, still, { action: 'scenario', value: 'manual' }].concat(MAP ? [{ action: 'map', value: true }, set('bmrR', 'map')] : [])) await post(m);
            await sleep(9000);
            const r = out[d] = { steady: await measure() };
            await post({ action: 'at', value: null }); await post({ action: 'scenario', value: 'drive' }); await sleep(2500);
            r.driving = await measure();
            await post(still); await post({ action: 'scenario', value: 'manual' }); await sleep(1300);      // Horizon leaves when the speed stands still for 2.5 s
            const parts = await page.evaluate((n) => window.__emu.shaderCost(n), 12);
            r.draw = +parts.reduce((a, p) => a + p.ms, 0).toFixed(2); r.parts = parts.map((p) => ({ z: p.z, box: [p.x, p.y, p.w, p.h].map(Math.round).join(' '), ms: +p.ms.toFixed(2) })).sort((a, b) => b.ms - a.ms).slice(0, 7);
            console.log(d + ': processor ' + r.steady.cpu + ' % steady, ' + r.driving.cpu + ' % driving; messages ' + r.steady.msgs + ' /s steady, ' + r.driving.msgs + ' /s driving; drawing ' + r.draw + ' ms');
            r.parts.forEach((p) => console.log('    ' + p.ms + ' ms  z ' + p.z + '  ' + p.box));
        }
        if (opt('--json', null)) fs.writeFileSync(opt('--json'), JSON.stringify(out, null, 1));
    } finally { await browser.close(); srv.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
