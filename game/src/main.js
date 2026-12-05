// main.js — Veilward itself: the expedition as a small state machine
// (title, flight, chart, home again), the fixed-step flight loop, the
// camera that follows the Longlight, and the judgement of when a survey
// is over. The world, the ship, the scanner and the drawing each live in
// their own file; this one conducts them.

import { buildWorld, nearestSite, WORLD } from './world.js';
import { makeShip, stepShip } from './ship.js';
import { makeSurvey, stepScan, stepScoop, scanTarget } from './scan.js';
import { makeRenderer } from './render.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { drawHud, drawSiteLabels, EXPEDITION_SECONDS } from './hud.js';
import { drawTitle, drawChartScreen, drawEnd } from './screens.js';
import { shotParams, stageShot } from './shots.js';

const canvas = document.getElementById('game');
const g = canvas.getContext('2d');
const status = document.getElementById('status');
const { shot, seed: shotSeed } = shotParams();

const state = {
  mode: 'title',
  world: null,
  ship: null,
  survey: null,
  renderer: null,
  timeLeft: EXPEDITION_SECONDS,
  elapsed: 0,
  endReason: '',
  muted: false,
  cam: { x: 0, y: 0, w: 0, h: 0 },
};

const input = makeInput();
input.attach(window);
const audio = makeAudio();

function newExpedition(seed) {
  state.world = buildWorld(seed);
  state.ship = makeShip(state.world.start.x, state.world.start.y);
  state.survey = makeSurvey();
  state.renderer = makeRenderer(seed);
  state.timeLeft = EXPEDITION_SECONDS;
  state.elapsed = 0;
  state.endReason = '';
  state.mode = 'play';
  centreCamera();
  announce('Expedition launched. Bank 300 data before the Sol runs out.');
}

function centreCamera() {
  const { cam, ship } = state;
  cam.x = clamp(ship.x - cam.w / 2, 0, Math.max(0, WORLD.width - cam.w));
  cam.y = clamp(ship.y - cam.h / 2, 0, Math.max(0, WORLD.height - cam.h));
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function announce(text) {
  if (status) status.textContent = text;
}

function solNow() {
  return Math.floor(state.elapsed / 60) + 1;
}

function currentPrompt() {
  const { ship, survey, world } = state;
  const target = survey.target;
  if (target && !target.scanned) {
    return `Hold E to scan ${target.name} — projected ${target.value} data`;
  }
  if (ship.scooping) return 'Scooping fuel from the giant\u2019s rim — hold your line';
  if (ship.fuel <= 0.5) return 'Tanks dry. Only a drift home remains.';
  if (ship.fuel < 25) {
    const giant = nearestSite(world, ship.x, ship.y,
      (s) => s.type === 'planet' && s.kind === 'giant');
    return `Fuel low — skim ${giant.name}'s rim to scoop, or find a derelict`;
  }
  const next = nearestSite(world, ship.x, ship.y,
    (s) => !s.scanned && (s.type !== 'anomaly' || s.revealed));
  if (next) {
    const d = Math.round(Math.hypot(next.x - ship.x, next.y - ship.y));
    return `Nearest unsurveyed: ${next.name}, ${d} off — chart on C`;
  }
  return 'Every charted site is read. The Veil keeps the rest.';
}

function endExpedition(reason) {
  state.mode = 'end';
  state.endReason = reason;
  audio.setThrust(false);
  audio.setScan(0);
  audio.end(state.survey.data >= 300);
  announce(`Expedition over. ${state.survey.data} data banked.`);
}

function stepPlay(dt) {
  const { ship, world, survey } = state;
  state.elapsed += dt;
  state.timeLeft -= dt;

  const controls = input.controls(ship, state.cam);
  const inShoal = world.shoals.some((shoal) =>
    Math.hypot(shoal.x - ship.x, shoal.y - ship.y) < 210);
  stepShip(ship, controls, dt, inShoal);
  ship.x = clamp(ship.x, 20, WORLD.width - 20);
  ship.y = clamp(ship.y, 20, WORLD.height - 20);

  const before = survey.discoveries.length;
  const found = stepScan(survey, world, ship, input.scanning(), dt, solNow());
  stepScoop(world, ship, dt);
  if (found) {
    audio.discovery();
    if (survey.discoveries.length > before + 1) audio.signal();
    announce(`${found.title}: ${found.text}`);
  }
  survey.target = scanTarget(world, ship);
  state.prompt = currentPrompt();

  audio.setThrust(ship.thrusting && !state.muted);
  audio.setScan(state.muted ? 0 : survey.progress);

  centreCamera();
  if (state.timeLeft <= 0) {
    endExpedition(survey.data >= 300
      ? 'The Sol ran out over a finished charter.'
      : 'The Sol ran out; the survey came home as it was.');
  } else if (ship.fuel <= 0 && Math.hypot(ship.vx, ship.vy) < 4 && !ship.scooping) {
    endExpedition('Adrift on empty tanks, the Longlight was towed home.');
  }
}

function render(t) {
  const { cam, renderer, world, ship, survey } = state;
  g.clearRect(0, 0, cam.w, cam.h);
  renderer.drawBackground(g, cam, t);
  renderer.drawSurveyGrid(g, cam);
  renderer.drawShoals(g, world, cam);
  for (const site of world.sites) {
    if (site.type === 'planet') renderer.drawPlanet(g, site, cam, t);
    else if (site.type === 'derelict') renderer.drawDerelict(g, site, cam, t);
    else if (site.revealed || site.scanned) renderer.drawAnomaly(g, site, cam, t);
  }
  renderer.drawScanFx(g, ship, survey, cam, t);
  renderer.drawShip(g, ship, cam, t);
  drawSiteLabels(g, world, ship, cam);
  // A soft vignette to seat the scene.
  const vg = g.createRadialGradient(
    cam.w / 2, cam.h / 2, Math.min(cam.w, cam.h) * 0.42,
    cam.w / 2, cam.h / 2, Math.max(cam.w, cam.h) * 0.78);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(2,4,12,0.42)');
  g.fillStyle = vg;
  g.fillRect(0, 0, cam.w, cam.h);

  if (state.mode === 'title') {
    drawTitle(g, cam, t);
  } else if (state.mode === 'chart') {
    drawHud(g, state, cam);
    drawChartScreen(g, state, cam);
  } else if (state.mode === 'end') {
    drawHud(g, state, cam);
    drawEnd(g, state, cam);
  } else {
    drawHud(g, state, cam);
  }
}

function frame(now) {
  const t = now / 1000;
  if (state.mode === 'play') {
    // Fixed steps, so flight feels the same on every machine.
    stepPlay(1 / 60);
  }
  if (input.takePressed('Enter') && state.mode === 'title') {
    audio.unlock();
    newExpedition((Math.random() * 0xffffffff) >>> 0);
  }
  if (input.takePressed('KeyR') && state.mode === 'end') {
    newExpedition((Math.random() * 0xffffffff) >>> 0);
  }
  if (input.takePressed('KeyC')) {
    if (state.mode === 'play') { state.mode = 'chart'; audio.uiMove(); }
    else if (state.mode === 'chart') { state.mode = 'play'; audio.uiMove(); }
  }
  if (input.takePressed('KeyM')) {
    state.muted = !state.muted;
    if (state.muted) { audio.setThrust(false); audio.setScan(0); }
  }
  if (input.pressed.size > 0 || input.pointer.down) audio.unlock();
  render(t);
  input.endFrame();
  requestAnimationFrame(frame);
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(window.innerWidth * dpr);
  canvas.height = Math.round(window.innerHeight * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  state.cam.w = window.innerWidth;
  state.cam.h = window.innerHeight;
  if (state.ship) centreCamera();
}
window.addEventListener('resize', resize);

// Boot: a world behind the title screen, or a staged scene for the camera.
const bootSeed = shotSeed ?? 20261204;
state.world = buildWorld(bootSeed);
state.ship = makeShip(state.world.start.x, state.world.start.y);
state.survey = makeSurvey();
state.renderer = makeRenderer(bootSeed);
resize();
if (shot) {
  stageShot(state, shot);
  centreCamera();
  state.prompt = currentPrompt();
  for (let i = 0; i < 4; i++) render(2.35);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
