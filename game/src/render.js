// render.js — everything the canvas shows of the world itself: the nebula
// and its starfields, the planets with their rings and weather, the dead
// stations, the anomalies, the shoals, and the ship Longlight with her
// engine lit. The interface lives in hud.js; this file only draws space.

import { PLANET_KINDS, WORLD } from './world.js';
import { makeRng } from './random.js';

const TAU = Math.PI * 2;

// The nebula is painted once onto an offscreen canvas at quarter scale and
// stretched over the sector: it is all soft colour, so it never misses the
// resolution, and the frame loop stays cheap.
function paintNebula(seed) {
  const w = 1600, h = 1100;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const g = cv.getContext('2d');
  g.fillStyle = '#070a1a';
  g.fillRect(0, 0, w, h);
  const rng = makeRng(seed ^ 0x9e3779b9);
  const washes = [
    ['rgba(64, 42, 128, 0.55)', 14], ['rgba(18, 92, 110, 0.45)', 12],
    ['rgba(122, 52, 96, 0.38)', 10], ['rgba(28, 58, 138, 0.5)', 12],
    ['rgba(150, 84, 32, 0.26)', 6],
  ];
  for (const [colour, count] of washes) {
    for (let i = 0; i < count; i++) {
      const x = rng.range(0, w), y = rng.range(0, h), r = rng.range(120, 420);
      const grad = g.createRadialGradient(x, y, 0, x, y, r);
      grad.addColorStop(0, colour);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = grad;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }
  return cv;
}

// Three depths of stars: far dust crawls, near stars nearly keep pace with
// the ship, so flying feels like moving through a volume, not over a page.
function makeStarLayers(seed) {
  const layers = [];
  const defs = [
    { count: 900, parallax: 0.25, size: 1.1, alpha: 0.55 },
    { count: 550, parallax: 0.55, size: 1.6, alpha: 0.8 },
    { count: 260, parallax: 0.85, size: 2.2, alpha: 1 },
  ];
  for (let li = 0; li < defs.length; li++) {
    const rng = makeRng(seed + li * 7919);
    const stars = [];
    for (let i = 0; i < defs[li].count; i++) {
      stars.push({
        x: rng.range(0, WORLD.width),
        y: rng.range(0, WORLD.height),
        tw: rng.range(0, TAU),
        warm: rng.chance(0.22),
      });
    }
    layers.push({ ...defs[li], stars });
  }
  return layers;
}

// Per-site decoration (cracks, bands, spires) is rolled once from the
// site's own name, so a world looks the same on every visit.
const featureCache = new Map();
function featuresFor(site) {
  if (featureCache.has(site.id)) return featureCache.get(site.id);
  let hash = 0;
  for (const ch of site.name) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  const rng = makeRng(hash);
  const feats = {
    bands: Array.from({ length: 5 }, () => rng.range(-0.7, 0.7)),
    cracks: Array.from({ length: 6 }, () => ({
      a: rng.range(0, TAU), len: rng.range(0.3, 0.8), bend: rng.range(-0.6, 0.6),
    })),
    spires: Array.from({ length: 9 }, () => ({
      a: rng.range(0, TAU), h: rng.range(0.12, 0.34),
    })),
    spots: Array.from({ length: 7 }, () => ({
      x: rng.range(-0.6, 0.6), y: rng.range(-0.6, 0.6), r: rng.range(0.1, 0.3),
    })),
  };
  featureCache.set(site.id, feats);
  return feats;
}

export function makeRenderer(seed) {
  const nebula = paintNebula(seed);
  const layers = makeStarLayers(seed);

  function drawBackground(g, cam, t) {
    g.drawImage(nebula, cam.x * 0.12, cam.y * 0.12, cam.w * 0.55, cam.h * 0.55,
      0, 0, cam.w, cam.h);
    for (const layer of layers) {
      for (const s of layer.stars) {
        const sx = s.x - cam.x * layer.parallax;
        const sy = s.y - cam.y * layer.parallax;
        const wrappedX = ((sx % WORLD.width) + WORLD.width) % WORLD.width;
        const wrappedY = ((sy % WORLD.height) + WORLD.height) % WORLD.height;
        if (wrappedX > cam.w || wrappedY > cam.h) continue;
        const tw = 0.75 + 0.25 * Math.sin(t * 1.7 + s.tw);
        g.globalAlpha = layer.alpha * tw;
        g.fillStyle = s.warm ? '#ffd9a8' : '#cfe4ff';
        g.fillRect(wrappedX, wrappedY, layer.size, layer.size);
      }
    }
    g.globalAlpha = 1;
  }

  function drawSurveyGrid(g, cam) {
    g.strokeStyle = 'rgba(126, 180, 255, 0.055)';
    g.lineWidth = 1;
    g.beginPath();
    for (let x = 0; x <= WORLD.width; x += 400) {
      g.moveTo(x - cam.x, -cam.y);
      g.lineTo(x - cam.x, WORLD.height - cam.y);
    }
    for (let y = 0; y <= WORLD.height; y += 400) {
      g.moveTo(-cam.x, y - cam.y);
      g.lineTo(WORLD.width - cam.x, y - cam.y);
    }
    g.stroke();
    g.strokeStyle = 'rgba(126, 180, 255, 0.22)';
    g.strokeRect(-cam.x, -cam.y, WORLD.width, WORLD.height);
  }

  function drawPlanet(g, site, cam, t) {
    const kind = PLANET_KINDS[site.kind];
    const x = site.x - cam.x, y = site.y - cam.y, r = site.radius;
    if (x < -r * 2.4 || y < -r * 2.4 || x > cam.w + r * 2.4 || y > cam.h + r * 2.4) return;
    const feats = featuresFor(site);

    // Atmosphere glow.
    const glow = g.createRadialGradient(x, y, r * 0.9, x, y, r * 1.5);
    glow.addColorStop(0, kind.accent + '44');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.fillRect(x - r * 1.5, y - r * 1.5, r * 3, r * 3);

    if (site.ringed) drawRings(g, x, y, r, -0.42, kind, true);
    const body = g.createRadialGradient(
      x - r * 0.38, y - r * 0.42, r * 0.1, x, y, r);
    body.addColorStop(0, kind.light);
    body.addColorStop(0.45, kind.base);
    body.addColorStop(1, kind.deep);
    g.fillStyle = body;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();

    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.clip();
    drawSurface(g, site, feats, x, y, r, t);
    // Terminator: the night side falls away to the lower right.
    const shade = g.createRadialGradient(
      x - r * 0.55, y - r * 0.6, r * 0.4, x + r * 0.3, y + r * 0.35, r * 1.9);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(0.62, 'rgba(2,4,16,0.18)');
    shade.addColorStop(1, 'rgba(2,4,16,0.78)');
    g.fillStyle = shade;
    g.fillRect(x - r, y - r, r * 2, r * 2);
    g.restore();

    g.strokeStyle = 'rgba(255,255,255,0.14)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.arc(x, y, r - 0.75, 0, TAU);
    g.stroke();
    if (site.ringed) drawRings(g, x, y, r, -0.42, kind, false);
  }

  function drawRings(g, x, y, r, tilt, kind, back) {
    g.save();
    g.translate(x, y);
    g.rotate(tilt);
    g.scale(1, 0.34);
    for (const [rr, alpha, width] of [[1.45, 0.5, 7], [1.68, 0.34, 11], [1.95, 0.2, 6]]) {
      g.beginPath();
      if (back) g.arc(0, 0, r * rr, Math.PI, TAU);
      else g.arc(0, 0, r * rr, 0, Math.PI);
      g.strokeStyle = kind.accent;
      g.globalAlpha = alpha;
      g.lineWidth = width;
      g.stroke();
    }
    g.restore();
    g.globalAlpha = 1;
  }

  function drawSurface(g, site, feats, x, y, r, t) {
    const kind = PLANET_KINDS[site.kind];
    if (site.kind === 'giant' || site.kind === 'desert') {
      for (let i = 0; i < feats.bands.length; i++) {
        const by = y + feats.bands[i] * r;
        g.fillStyle = i % 2 ? 'rgba(255,255,255,0.10)' : 'rgba(60,30,0,0.12)';
        g.fillRect(x - r, by, r * 2, r * (0.14 + (i % 3) * 0.05));
      }
    }
    if (site.kind === 'ocean' || site.kind === 'garden') {
      g.fillStyle = 'rgba(255,255,255,0.13)';
      for (const s of feats.spots) {
        g.beginPath();
        g.ellipse(x + s.x * r, y + s.y * r, s.r * r * 1.7, s.r * r * 0.6, 0.4, 0, TAU);
        g.fill();
      }
    }
    if (site.kind === 'ice' || site.kind === 'barren') {
      g.strokeStyle = site.kind === 'ice' ? 'rgba(90,140,170,0.5)' : 'rgba(40,36,30,0.45)';
      g.lineWidth = 1.4;
      for (const c of feats.cracks) {
        g.beginPath();
        const sx = x + Math.cos(c.a) * r * 0.25, sy = y + Math.sin(c.a) * r * 0.25;
        g.moveTo(sx, sy);
        g.quadraticCurveTo(
          sx + Math.cos(c.a + c.bend) * r * c.len * 0.5,
          sy + Math.sin(c.a + c.bend) * r * c.len * 0.5,
          sx + Math.cos(c.a + c.bend) * r * c.len,
          sy + Math.sin(c.a + c.bend) * r * c.len);
        g.stroke();
      }
    }
    if (site.kind === 'lava') {
      g.strokeStyle = '#ffb347';
      g.shadowColor = '#ff7a1a';
      g.shadowBlur = 9;
      g.lineWidth = 2;
      for (const c of feats.cracks) {
        const flicker = 0.75 + 0.25 * Math.sin(t * 2.4 + c.a * 5);
        g.globalAlpha = flicker;
        g.beginPath();
        const sx = x + Math.cos(c.a) * r * 0.15, sy = y + Math.sin(c.a) * r * 0.15;
        g.moveTo(sx, sy);
        g.lineTo(sx + Math.cos(c.a + c.bend) * r * c.len, sy + Math.sin(c.a + c.bend) * r * c.len);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.shadowBlur = 0;
    }
    if (site.kind === 'crystal') {
      g.fillStyle = 'rgba(240,234,255,0.5)';
      for (const s of feats.spires) {
        const bx = x + Math.cos(s.a) * r * 0.82, by = y + Math.sin(s.a) * r * 0.82;
        const tipx = x + Math.cos(s.a) * r * (0.82 + s.h), tipy = y + Math.sin(s.a) * r * (0.82 + s.h);
        const px = Math.cos(s.a + Math.PI / 2) * r * 0.07, py = Math.sin(s.a + Math.PI / 2) * r * 0.07;
        g.beginPath();
        g.moveTo(bx - px, by - py);
        g.lineTo(tipx, tipy);
        g.lineTo(bx + px, by + py);
        g.closePath();
        g.fill();
      }
    }
  }

  function drawDerelict(g, site, cam, t) {
    const x = site.x - cam.x, y = site.y - cam.y;
    if (x < -120 || y < -120 || x > cam.w + 120 || y > cam.h + 120) return;
    g.save();
    g.translate(x, y);
    g.rotate(site.spin + t * 0.05);
    g.fillStyle = '#6d7684';
    g.strokeStyle = '#aeb9c6';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-34, -10); g.lineTo(20, -16); g.lineTo(38, 0); g.lineTo(20, 16);
    g.lineTo(-34, 10); g.lineTo(-22, 0); g.closePath();
    g.fill(); g.stroke();
    g.fillStyle = '#454e5c';
    g.fillRect(-8, -26, 12, 52);
    g.strokeRect(-8, -26, 12, 52);
    g.fillStyle = '#ffd23c';
    g.globalAlpha = 0.5 + 0.5 * Math.sin(t * 2.2);
    g.beginPath();
    g.arc(30, 0, 3, 0, TAU);
    g.fill();
    g.restore();
    g.globalAlpha = 1;
  }

  function drawAnomaly(g, site, cam, t) {
    const x = site.x - cam.x, y = site.y - cam.y;
    if (x < -160 || y < -160 || x > cam.w + 160 || y > cam.h + 160) return;
    const pulse = 1 + 0.08 * Math.sin(t * 1.8);
    const glow = g.createRadialGradient(x, y, 0, x, y, 90 * pulse);
    glow.addColorStop(0, 'rgba(255, 190, 92, 0.5)');
    glow.addColorStop(0.5, 'rgba(190, 90, 200, 0.22)');
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = glow;
    g.fillRect(x - 100, y - 100, 200, 200);
    g.strokeStyle = '#ffcf7d';
    g.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      g.beginPath();
      g.arc(x, y, (16 + i * 11) * pulse, t * (0.7 + i * 0.23), t * (0.7 + i * 0.23) + 4.2);
      g.stroke();
    }
    g.fillStyle = '#fff3d6';
    g.beginPath();
    g.arc(x, y, 3.5, 0, TAU);
    g.fill();
  }

  function drawShoals(g, world, cam) {
    g.fillStyle = '#8b8378';
    for (const shoal of world.shoals) {
      for (const rock of shoal.rocks) {
        const x = rock.x - cam.x, y = rock.y - cam.y;
        if (x < -30 || y < -30 || x > cam.w + 30 || y > cam.h + 30) continue;
        g.save();
        g.translate(x, y);
        g.rotate(rock.spin);
        g.beginPath();
        for (let v = 0; v < 6; v++) {
          const a = (v / 6) * TAU;
          const rr = rock.r * (0.75 + ((v * 37) % 10) / 28);
          if (v === 0) g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
          else g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
        }
        g.closePath();
        g.fill();
        g.restore();
      }
    }
  }

  function drawShip(g, ship, cam, t) {
    // Engine particles first, under the hull.
    for (const p of ship.trail) {
      g.globalAlpha = Math.max(0, p.life) * 0.75;
      g.fillStyle = '#ffb347';
      g.beginPath();
      g.arc(p.x - cam.x, p.y - cam.y, 2.6 * p.life + 0.6, 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;

    const x = ship.x - cam.x, y = ship.y - cam.y;
    g.save();
    g.translate(x, y);
    g.rotate(ship.angle);
    if (ship.thrusting) {
      const flame = 15 + Math.sin(t * 42) * 4 + Math.random() * 3;
      const grad = g.createLinearGradient(-12, 0, -12 - flame, 0);
      grad.addColorStop(0, 'rgba(255,240,200,0.95)');
      grad.addColorStop(0.4, 'rgba(255,150,60,0.8)');
      grad.addColorStop(1, 'rgba(255,80,30,0)');
      g.fillStyle = grad;
      g.beginPath();
      g.moveTo(-11, -4.5);
      g.lineTo(-12 - flame, 0);
      g.lineTo(-11, 4.5);
      g.closePath();
      g.fill();
    }
    // The Longlight: a long survey dart with a swept wing and a lit canopy.
    const hull = g.createLinearGradient(0, -8, 0, 8);
    hull.addColorStop(0, '#f4f7fb');
    hull.addColorStop(0.5, '#b9c6d6');
    hull.addColorStop(1, '#5f7089');
    g.fillStyle = hull;
    g.strokeStyle = '#2c3a4f';
    g.lineWidth = 1.2;
    g.beginPath();
    g.moveTo(18, 0);
    g.lineTo(2, -5);
    g.lineTo(-8, -13);
    g.lineTo(-12, -6);
    g.lineTo(-10, 0);
    g.lineTo(-12, 6);
    g.lineTo(-8, 13);
    g.lineTo(2, 5);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#7fd0ff';
    g.beginPath();
    g.ellipse(6, 0, 5.5, 3, 0, 0, TAU);
    g.fill();
    g.fillStyle = '#ff5f45';
    g.beginPath();
    g.arc(-8, -12, 1.8, 0, TAU);
    g.arc(-8, 12, 1.8, 0, TAU);
    g.fill();
    g.restore();

    if (ship.scooping) {
      g.strokeStyle = 'rgba(255, 210, 120, 0.5)';
      g.setLineDash([4, 7]);
      g.lineDashOffset = -t * 30;
      g.beginPath();
      g.arc(x, y, 24 + Math.sin(t * 3) * 2, 0, TAU);
      g.stroke();
      g.setLineDash([]);
    }
  }

  function drawScanFx(g, ship, survey, cam, t) {
    const target = survey.target;
    if (!target) return;
    const tx = target.x - cam.x, ty = target.y - cam.y;
    const sx = ship.x - cam.x, sy = ship.y - cam.y;
    // Range ring: where the scan holds.
    g.strokeStyle = 'rgba(127, 208, 255, 0.28)';
    g.setLineDash([6, 8]);
    g.lineDashOffset = -t * 12;
    g.beginPath();
    g.arc(tx, ty, target.radius + 120, 0, TAU);
    g.stroke();
    g.setLineDash([]);
    if (survey.progress > 0) {
      // Pulses travelling from the ship, and the reading filling in.
      for (let i = 0; i < 3; i++) {
        const f = ((t * 0.9 + i / 3) % 1);
        g.globalAlpha = (1 - f) * 0.5;
        g.strokeStyle = '#7fd0ff';
        g.beginPath();
        g.arc(sx + (tx - sx) * f, sy + (ty - sy) * f, 4 + f * 16, 0, TAU);
        g.stroke();
      }
      g.globalAlpha = 1;
      g.strokeStyle = '#aee6ff';
      g.lineWidth = 4;
      g.beginPath();
      g.arc(tx, ty, target.radius + 14, -Math.PI / 2, -Math.PI / 2 + survey.progress * TAU);
      g.stroke();
      g.lineWidth = 1;
    }
  }

  return { drawBackground, drawSurveyGrid, drawPlanet, drawDerelict, drawAnomaly, drawShoals, drawShip, drawScanFx };
}
