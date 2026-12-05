// world.js — builds one survey sector of the Veil: the planets worth
// reaching, the derelict stations that still hold fuel, the asteroid shoals
// and the three anomalies no chart admits to. Everything is placed from the
// sector seed, spread so the near worlds teach the route and the far worlds
// pay for it: a site's survey value grows with its distance from the start.

import { makeRng } from './random.js';

export const WORLD = { width: 6400, height: 4400 };

const SYLLABLES = [
  'kha', 'vel', 'ora', 'thun', 'mi', 'sar', 'ilo', 'quen', 'dra', 'ost',
  'ru', 'ane', 'bel', 'cy', 'nor', 'esh', 'tal', 'um', 'vir', 'ash',
];

function planetName(rng) {
  const parts = rng.int(2, 3);
  let name = '';
  for (let i = 0; i < parts; i++) name += rng.pick(SYLLABLES);
  return name.charAt(0).toUpperCase() + name.slice(1);
}

// Each planet kind carries its own palette and its own shelf of findings;
// scan.js reads a finding off the shelf when a survey completes.
export const PLANET_KINDS = {
  ocean: {
    label: 'Ocean world',
    base: '#1d6fb8', deep: '#0b3f74', light: '#7fd0ff', accent: '#bfeaff',
    findings: [
      'phosphine haze in the upper air — something down there is breathing',
      'a warm current circles the whole equator, regular as a heartbeat',
      'black smokers on the sea floor, venting iron into blue water',
    ],
  },
  ice: {
    label: 'Ice world',
    base: '#cfe8f2', deep: '#7fb2c9', light: '#ffffff', accent: '#9fdcff',
    findings: [
      'a dark ocean moves under two kilometres of ice',
      'cryo-geysers throw old water a hundred metres into the sky',
      'salts in the ice spell out bands no frost should make',
    ],
  },
  lava: {
    label: 'Lava world',
    base: '#5a2413', deep: '#2a0f06', light: '#ff9a3c', accent: '#ffd23c',
    findings: [
      'rivers of basalt, still running from a crater the size of a sea',
      'the crust is younger than the survey charter — it remade itself last year',
      'sulphur lightning walks the ash clouds at night',
    ],
  },
  desert: {
    label: 'Desert world',
    base: '#d9a45b', deep: '#96682e', light: '#ffe3a3', accent: '#fff3cf',
    findings: [
      'dune fields march forty metres a year, all in one direction',
      'a dry riverbed, cut by water that left a million years ago',
      'glass plains where something once burned very hot, very fast',
    ],
  },
  giant: {
    label: 'Gas giant',
    base: '#c98d5f', deep: '#7c4a26', light: '#ffd9a8', accent: '#fff0d6',
    findings: [
      'a storm older than every nation on the charter, still turning',
      'the rings are braided — a shepherd moon is weaving them',
      'helium rain falls through hydrogen skies, glittering',
    ],
  },
  crystal: {
    label: 'Crystal world',
    base: '#8d7fd6', deep: '#463a7d', light: '#d9ccff', accent: '#f2eaff',
    findings: [
      'quartz spires ring when the wind crosses them — the whole world hums',
      'crystal growth rings count a winter eleven years long',
      'the spires focus starlight into pools of standing light',
    ],
  },
  garden: {
    label: 'Garden world',
    base: '#3f9e5f', deep: '#1c5c33', light: '#a8e6a1', accent: '#eaffd6',
    findings: [
      'canopy from pole to pole, and nothing in it has ever been hunted',
      'the forests breathe in shifts — half the world sleeps while half wakes',
      'river deltas write and rewrite themselves every season',
    ],
  },
  barren: {
    label: 'Barren rock',
    base: '#9a958c', deep: '#57534c', light: '#d8d2c4', accent: '#f0ead9',
    findings: [
      'a crater chain in a dead straight line — an old breakup, caught late',
      'regolith glassed by a strike that must have lit the whole sky',
      'nothing lives here, and the quiet itself is data',
    ],
  },
};

const KIND_ORDER = [
  'garden', 'giant', 'ocean', 'desert', 'ice', 'barren',
  'crystal', 'lava', 'ocean', 'giant', 'desert', 'ice',
  'garden', 'barren', 'crystal', 'lava',
];

export function buildWorld(seed) {
  const rng = makeRng(seed);
  const start = { x: 620, y: WORLD.height - 620 };
  const sites = [];
  const usedNames = new Set();

  // Planets are dealt onto a jittered grid so no two crowd each other and
  // the far corner of the sector is always the rich end of the route.
  const cols = 4, rows = 4;
  let index = 0;
  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      if (gx === 0 && gy === rows - 1) continue; // the start corner stays clear
      const kind = KIND_ORDER[index % KIND_ORDER.length];
      index += 1;
      const x = (gx + 0.5) * (WORLD.width / cols) + rng.range(-260, 260);
      const y = (gy + 0.5) * (WORLD.height / rows) + rng.range(-200, 200);
      let name = planetName(rng);
      while (usedNames.has(name)) name = planetName(rng);
      usedNames.add(name);
      const dist = Math.hypot(x - start.x, y - start.y);
      sites.push({
        id: `planet-${sites.length}`,
        type: 'planet',
        kind,
        name,
        x, y,
        radius: kind === 'giant' ? rng.range(105, 130) : rng.range(52, 84),
        ringed: kind === 'giant' || rng.chance(0.18),
        spin: rng.range(0, Math.PI * 2),
        value: Math.round(18 + dist / 90 + rng.range(0, 10)),
        scanned: false,
        finding: null,
      });
    }
  }

  // Two dead stations: fuel and a little data for whoever reaches them.
  for (let i = 0; i < 2; i++) {
    sites.push({
      id: `derelict-${i}`,
      type: 'derelict',
      kind: 'derelict',
      name: i === 0 ? 'Meridian Hulk' : 'Saint Veran Hulk',
      x: rng.range(1400, WORLD.width - 900),
      y: rng.range(700, WORLD.height - 1400),
      radius: 34,
      spin: rng.range(0, Math.PI * 2),
      value: 12,
      scanned: false,
      finding: null,
    });
  }

  // Three anomalies, hidden until a signal-source planet betrays one.
  for (let i = 0; i < 3; i++) {
    sites.push({
      id: `anomaly-${i}`,
      type: 'anomaly',
      kind: 'anomaly',
      name: ['The Listening Dark', 'The Folded Star', 'The Ninth Bell'][i],
      x: rng.range(1200, WORLD.width - 500),
      y: rng.range(500, WORLD.height - 900),
      radius: 40,
      spin: rng.range(0, Math.PI * 2),
      value: rng.int(85, 120),
      scanned: false,
      revealed: false,
      finding: null,
    });
  }

  // Three planets carry a signal: scanning one reveals the nearest anomaly.
  // They are dealt without repeats, so all three signals are really flown.
  const planets = sites.filter((s) => s.type === 'planet');
  const carriers = new Set();
  while (carriers.size < 3) carriers.add(rng.int(2, planets.length - 1));
  for (const i of carriers) planets[i].signalSource = true;

  // Asteroid shoals: scenery with teeth — they slow a ship that ploughs in.
  const shoals = [];
  for (let i = 0; i < 7; i++) {
    const cx = rng.range(500, WORLD.width - 500);
    const cy = rng.range(400, WORLD.height - 400);
    const rocks = [];
    const count = rng.int(14, 26);
    for (let r = 0; r < count; r++) {
      rocks.push({
        x: cx + rng.range(-190, 190),
        y: cy + rng.range(-120, 120),
        r: rng.range(6, 22),
        spin: rng.range(0, Math.PI * 2),
      });
    }
    shoals.push({ x: cx, y: cy, rocks });
  }

  return { seed, start, sites, shoals };
}

// The nearest site of a type to a point, for hints and signal reveals.
export function nearestSite(world, x, y, filter) {
  let best = null;
  let bestDist = Infinity;
  for (const site of world.sites) {
    if (!filter(site)) continue;
    const d = Math.hypot(site.x - x, site.y - y);
    if (d < bestDist) { bestDist = d; best = site; }
  }
  return best;
}
