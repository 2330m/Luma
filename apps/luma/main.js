'use strict';
/**
 * Luma (from M Track by markwwd) - a cluster theme for BMW iDrive 7 (MGU + KOMBI4) with ten designs, Ring, Apex, Vista, iD7 Track, iD8 Road View, iD8 Sport, iD8 Focus, iD8 Drive, iD7 M-Sport and Horizon, drawn on the
 * instrument cluster's 1920 x 720 panel through cluster-render, with its settings on the centre screen.
 *
 * The platform starts the app with the car (app.json "autostart"): background() starts the engine without any
 * screen. Opening the app's tile runs start(): the centre-screen pages (mt_page.js) over the same engine.
 * Plain Node 8 (the car's 8.16.2). An exit here would count as a crash on the car (the platform wipes the
 * app's data after one and uninstalls it after a second), so a failed start logs and stays idle.
 */
const mgu = require('./kit/mgu');
const { Engine } = require('./mt_engine');
const { Page } = require('./mt_page');
const Store = require('./mt_artstore');

/** The car's signals, or the emulator's feed when MTRACK_EMU_FEED is set (never on a car). */
let emuFeed = null;
function signalSource(bg) {
    if (process.env.MTRACK_EMU_FEED) return (emuFeed = emuFeed || require('./mt_emufeed').create(process.env.MTRACK_EMU_FEED, bg.log));
    return bg.signals;
}

function startEngine(bg) {
    // what the themes draw once is kept in the app's data folder; without it everything is drawn again at every start
    try { Store.open(bg.dataDir, Store.stampOf(__dirname)); } catch (e) { bg.log.warn('art is not kept: ' + e.message); }
    try {
        const eng = new Engine({ log: bg.log, settings: bg.settings, signals: signalSource(bg), dataDir: bg.dataDir });
        eng.start();
        if (emuFeed) emuFeed.attach({ engine: eng, settings: bg.settings });
        process.on('exit', () => { try { eng.stop(); } catch (e) { /* exiting anyway */ } });
        return eng;
    } catch (e) {
        bg.log.error('Luma failed to start: ' + (e && e.stack || e));
        return null;
    }
}

mgu.run({
    background(bg) {
        if (bg.settings.get('autoStart') === false) { bg.log.info('Start with the car is off: waiting to be opened'); return null; }
        return startEngine(bg);
    },
    start(ctx) {
        const eng = ctx.background || startEngine(ctx);
        try {
            const page = new Page(ctx, eng);
            page.start();
            if (emuFeed && eng) emuFeed.attach({ engine: eng, settings: ctx.settings, page });
        } catch (e) {
            ctx.log.error('Luma page failed: ' + (e && e.stack || e));
        }
    },
});
