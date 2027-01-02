'use strict';
/**
 * mt_power.js - hybrid or petrol: one choice for every design. Pure, Node 8.
 *
 *   petrol(choice, electric)     choice: the setting 'powertrain' (auto | hybrid | petrol); electric: this car has ever sent a battery's charge, an
 *                                electric range or electric power. Automatic: petrol until it has
 *   swap(ids, electric, spare)   the chosen gauges for a petrol car: each electric one gives its place to the first spare that is not there yet.
 *                                The settings themselves stay as they are, so a hybrid has its own back
 *
 * Every design asks its settings reader for '_petrol' (mt_engine.js answers it), and gets no electric value from the engine then.
 */
const CHOICES = ['auto', 'hybrid', 'petrol'];
/** What a car without an electric motor never has (telemetry keys). */
const VALUES = ['soc', 'evRangeKm', 'evPower'];

function petrol(choice, electric) { return choice === 'petrol' || (choice !== 'hybrid' && !electric); }

function swap(ids, electric, spare, also) {
    const out = ids.map((id) => (electric.indexOf(id) >= 0 ? null : id)), used = out.concat(also || []);
    return out.map((id) => {
        if (id !== null) return id;
        const s = spare.filter((x) => used.indexOf(x) < 0)[0] || 'none';
        used.push(s);
        return s;
    });
}

/** What only a plug-in hybrid has to choose: whole settings, and single choices of others. A car set to petrol is not offered them. */
const ROWS = ['bmrOnCell', 'mwingOnSport', 'galleryOnSport', 'id8driveOnSport', 'msportOnSport', 'galleryRight', 'id8driveRight', 'msportRight', 'hudWing'], ELECTRIC = ['batt', 'battery', 'evrange', 'epower', 'power', 'cell', 'edrive'], SPORT = ['mwingCenter', 'galleryCenter', 'id8driveCenter', 'msportCenter'];
const offers = (key, value) => (value === undefined ? ROWS.indexOf(key) < 0 : ELECTRIC.indexOf(value) < 0 && !(value === 'sport' && SPORT.indexOf(key) >= 0));
/** The widgets a theme's button steps through: without the electric one (electric power and boost) in a petrol car; the boost stands in the engine's too. */
const without = (list, get) => (get('_petrol') === true ? list.filter((c) => c !== 'sport') : list);

module.exports = { CHOICES, VALUES, petrol, swap, offers, without };
