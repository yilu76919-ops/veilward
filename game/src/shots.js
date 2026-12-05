// shots.js — staging for the maker's screenshots. A page address such as
// ?shot=scan&seed=20261204 builds that scene with the game's own code: the
// ship is flown (in fast-forward steps) to real worlds, real scans fill the
// log, and then the frame is held still for the camera. Nothing is drawn
// here that the game itself could not show a player.

import { stepScan } from './scan.js';
import { nearestSite } from './world.js';

export function shotParams() {
  const params = new URLSearchParams(location.search);
  return {
    shot: params.get('shot'),
    seed: params.has('seed') ? Number(params.get('seed')) >>> 0 : null,
  };
}

// Run a genuine scan of `site`: park the ship beside it and hold the scan
// until the game's own scanner completes it and writes the log entry.
function flyScan(state, site, sol) {
  const { ship, survey, world } = state;
  ship.x = site.x - site.radius - 60;
  ship.y = site.y + 10;
  ship.vx = 0; ship.vy = 0;
  ship.angle = 0.4;
  for (let i = 0; i < 400 && !site.scanned; i++) {
    stepScan(survey, world, ship, true, 0.05, sol);
  }
}

function holdScanPartway(state, site, fraction) {
  const { ship, survey, world } = state;
  ship.x = site.x - site.radius - 55;
  ship.y = site.y - 6;
  ship.vx = 0; ship.vy = 0;
  ship.angle = 0.15;
  survey.scanSite = null;
  survey.progress = 0;
  const steps = Math.floor(fraction * 2.4 / 0.05);
  for (let i = 0; i < steps; i++) stepScan(survey, world, ship, true, 0.05, 3);
  ship.thrusting = false;
}

function planetsByKind(state, kind) {
  return state.world.sites.filter((s) => s.type === 'planet' && s.kind === kind);
}

export function stageShot(state, name) {
  const { ship, world, survey } = state;
  state.mode = 'play';
  if (name === 'cover') {
    flyScan(state, planetsByKind(state, 'garden')[0], 1);
    flyScan(state, planetsByKind(state, 'ocean')[0], 1);
    const giant = planetsByKind(state, 'giant')[0];
    ship.x = giant.x - giant.radius - 190;
    ship.y = giant.y + 88;
    ship.vx = 26; ship.vy = -7;
    ship.angle = -0.32;
    ship.thrusting = true;
    for (let i = 0; i < 14; i++) {
      ship.trail.push({
        x: ship.x - 16 - i * 7, y: ship.y + 5 + i * 1.8,
        vx: -40, vy: 8, life: 1 - i / 16,
      });
    }
    ship.fuel = 76;
    state.timeLeft = 232;
    survey.target = giant;
  } else if (name === 'scan') {
    flyScan(state, planetsByKind(state, 'desert')[0], 2);
    flyScan(state, planetsByKind(state, 'ice')[0], 2);
    holdScanPartway(state, planetsByKind(state, 'lava')[0], 0.58);
    ship.fuel = 63;
    state.timeLeft = 188;
  } else if (name === 'chart') {
    flyScan(state, planetsByKind(state, 'garden')[0], 1);
    const signal = world.sites.find((s) => s.signalSource && !s.scanned)
      || planetsByKind(state, 'ocean')[0];
    flyScan(state, signal, 2);
    flyScan(state, planetsByKind(state, 'crystal')[0], 2);
    ship.x = world.start.x + 500;
    ship.y = world.start.y - 260;
    ship.angle = -0.7;
    state.mode = 'chart';
    state.timeLeft = 201;
  } else if (name === 'end') {
    // The ice world carries a signal in this sector: read it first, so the
    // anomaly it betrays can be surveyed before the Sol gives out.
    flyScan(state, planetsByKind(state, 'ice')[0], 1);
    const revealed = nearestSite(world, ship.x, ship.y,
      (s) => s.type === 'anomaly' && s.revealed && !s.scanned);
    if (revealed) flyScan(state, revealed, 1);
    flyScan(state, planetsByKind(state, 'garden')[0], 2);
    flyScan(state, planetsByKind(state, 'giant')[0], 2);
    flyScan(state, planetsByKind(state, 'ocean')[0], 2);
    flyScan(state, planetsByKind(state, 'crystal')[0], 3);
    flyScan(state, planetsByKind(state, 'lava')[0], 3);
    ship.fuel = 9;
    state.timeLeft = 0;
    state.mode = 'end';
    state.endReason = survey.data >= 300
      ? 'The Sol ran out over a finished charter.'
      : 'The Sol ran out; the survey came home as it was.';
  }
}
