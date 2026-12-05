// scan.js — the survey itself: hold station near a world and keep the scan
// key down, and the ship reads the place. A finished scan banks data, writes
// the discovery into the log, and — at a signal source — betrays one of the
// hidden anomalies. Skimming a gas giant's rim scoops fuel back.

import { PLANET_KINDS, nearestSite } from './world.js';
import { SHIP } from './ship.js';

export const SCAN = {
  rangePad: 120,        // how far past a site's edge the scan still holds
  seconds: 2.4,         // a held scan, start to finish
  fuelCost: 1.2,        // fuel a completed scan drinks
};

const ANOMALY_FINDINGS = {
  'The Listening Dark': 'it repeats our own hail back, eleven seconds early',
  'The Folded Star': 'a star folded into a knot of light, burning in place',
  'The Ninth Bell': 'a bell tone with no bell, once an hour, in vacuum',
};

export function makeSurvey() {
  return {
    target: null,       // the site in scan range right now
    progress: 0,        // 0..1 of the current held scan
    data: 0,
    discoveries: [],    // the log: {sol, title, text, value}
    scannedCount: 0,
  };
}

// The site a scan could start on: un-scanned, revealed, and in range.
export function scanTarget(world, ship) {
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    if (site.scanned) continue;
    if (site.type === 'anomaly' && !site.revealed) continue;
    const reach = site.radius + SCAN.rangePad;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < reach && d < bestDist) { best = site; bestDist = d; }
  }
  return best;
}

// Advance the held scan. Returns a finished discovery or null.
export function stepScan(survey, world, ship, holding, dt, sol) {
  const target = scanTarget(world, ship);
  survey.target = target;
  if (!target || !holding) {
    survey.progress = Math.max(0, survey.progress - dt * 2);
    return null;
  }
  if (survey.scanSite !== target) {
    survey.scanSite = target;
    survey.progress = 0;
  }
  survey.progress += dt / SCAN.seconds;
  if (survey.progress < 1) return null;

  survey.progress = 0;
  survey.scanSite = null;
  target.scanned = true;
  ship.fuel = Math.max(0, ship.fuel - SCAN.fuelCost);
  survey.data += target.value;
  survey.scannedCount += 1;

  let title;
  let text;
  if (target.type === 'planet') {
    const kind = PLANET_KINDS[target.kind];
    title = `${target.name} — ${kind.label}`;
    // The same world always reports the same finding: a hash of its name.
    let hash = 0;
    for (const ch of target.name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
    text = kind.findings[hash % kind.findings.length];
    target.finding = text;
  } else if (target.type === 'derelict') {
    title = `${target.name} — derelict station`;
    text = 'tanks still sealed: fuel siphoned, charts copied, crew long gone';
    target.finding = text;
    ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + 25);
  } else {
    title = `${target.name} — anomaly surveyed`;
    text = ANOMALY_FINDINGS[target.name];
    target.finding = text;
  }

  const entry = { sol, title, text, value: target.value };
  survey.discoveries.unshift(entry);

  // A signal source, once read, points at the nearest hidden anomaly.
  if (target.signalSource) {
    const hidden = nearestSite(world, target.x, target.y,
      (s) => s.type === 'anomaly' && !s.revealed && !s.scanned);
    if (hidden) {
      hidden.revealed = true;
      survey.discoveries.unshift({
        sol,
        title: 'Signal traced',
        text: `${target.name}'s signal resolves to a point off every chart: ${hidden.name}`,
        value: 0,
      });
    }
  }
  return entry;
}

// Fuel scooping: hold the rim of an unscanned-or-not gas giant, slow, and
// the intakes drink. Returns true while scooping (render draws the stream).
export function stepScoop(world, ship, dt) {
  ship.scooping = false;
  for (const site of world.sites) {
    if (site.type !== 'planet' || site.kind !== 'giant') continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    const rim = site.radius * 1.45;
    if (d > site.radius * 0.9 && d < rim && Math.hypot(ship.vx, ship.vy) < 90) {
      ship.fuel = Math.min(SHIP.maxFuel, ship.fuel + SHIP.scoopRate * dt);
      ship.scooping = ship.fuel < SHIP.maxFuel;
    }
  }
  return ship.scooping;
}
