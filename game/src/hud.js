// hud.js — the ship's interface, drawn over the world: fuel and data across
// the top, the survey chart in the corner, the discovery log down the right
// side, and the one line of guidance at the bottom that tells the pilot what
// this place is and what to do about it. It fits the fiction: a survey
// ship's own console, amber on deep blue.

import { WORLD } from './world.js';
import { SHIP } from './ship.js';

export const QUOTA = 300;          // data the charter asks the survey to bank
export const EXPEDITION_SECONDS = 360;

const PANEL = 'rgba(8, 14, 30, 0.72)';
const EDGE = 'rgba(126, 180, 255, 0.35)';
const INK = '#dbeafe';
const AMBER = '#ffcf7d';
const TEAL = '#7fe7c4';

function panel(g, x, y, w, h) {
  g.fillStyle = PANEL;
  g.strokeStyle = EDGE;
  g.lineWidth = 1;
  g.beginPath();
  g.roundRect(x, y, w, h, 8);
  g.fill();
  g.stroke();
}

function bar(g, x, y, w, h, frac, colour) {
  g.fillStyle = 'rgba(255,255,255,0.10)';
  g.beginPath();
  g.roundRect(x, y, w, h, h / 2);
  g.fill();
  if (frac > 0) {
    g.fillStyle = colour;
    g.beginPath();
    g.roundRect(x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    g.fill();
  }
}

export function formatClock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

// Names over the worlds, once they are near enough to matter.
export function drawSiteLabels(g, world, ship, cam) {
  g.textAlign = 'center';
  for (const site of world.sites) {
    if (site.type === 'anomaly' && !site.revealed) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d > 620) continue;
    const x = site.x - cam.x, y = site.y - cam.y - site.radius - 16;
    if (x < -80 || y < -30 || x > cam.w + 80 || y > cam.h + 30) continue;
    g.font = '600 13px system-ui, sans-serif';
    g.fillStyle = 'rgba(4,8,18,0.55)';
    const w = g.measureText(site.name).width + 14;
    g.beginPath();
    g.roundRect(x - w / 2, y - 12, w, 19, 9);
    g.fill();
    g.fillStyle = site.scanned ? TEAL : INK;
    g.fillText(site.scanned ? `${site.name} ✓` : site.name, x, y + 2);
  }
  g.textAlign = 'left';
}

export function drawHud(g, state, cam) {
  const { ship, survey, timeLeft } = state;
  panel(g, 16, 16, 348, 86);
  g.fillStyle = INK;
  g.font = '700 12px system-ui, sans-serif';
  g.fillText('FUEL', 30, 40);
  const fuelFrac = ship.fuel / SHIP.maxFuel;
  bar(g, 76, 29, 180, 12, fuelFrac, fuelFrac < 0.25 ? '#ff7a5c' : AMBER);
  g.font = '600 12px system-ui, sans-serif';
  g.fillStyle = AMBER;
  g.fillText(`${Math.round(ship.fuel)} / ${SHIP.maxFuel}`, 266, 40);

  g.fillStyle = INK;
  g.font = '700 12px system-ui, sans-serif';
  g.fillText('DATA', 30, 66);
  bar(g, 76, 55, 180, 12, survey.data / QUOTA, TEAL);
  g.fillStyle = TEAL;
  g.font = '600 12px system-ui, sans-serif';
  g.fillText(`${survey.data} / ${QUOTA}`, 266, 66);

  g.fillStyle = 'rgba(219,234,254,0.75)';
  g.font = '500 11px system-ui, sans-serif';
  g.fillText(`Discoveries ${survey.scannedCount} · Sol time ${formatClock(timeLeft)}`, 30, 90);

  drawChart(g, state, cam);
  drawLog(g, state, cam);
  if (state.prompt && state.mode === 'play') drawPrompt(g, state.prompt, cam);
}

function drawChart(g, state, cam) {
  const w = 218, h = 158;
  const x = cam.w - w - 16, y = 16;
  panel(g, x, y, w, h);
  g.fillStyle = 'rgba(219,234,254,0.8)';
  g.font = '700 10px system-ui, sans-serif';
  g.fillText('SURVEY CHART — THE VEIL', x + 12, y + 18);
  const mx = x + 12, my = y + 26, mw = w - 24, mh = h - 38;
  g.strokeStyle = 'rgba(126,180,255,0.25)';
  g.strokeRect(mx, my, mw, mh);
  const px = (wx) => mx + (wx / WORLD.width) * mw;
  const py = (wy) => my + (wy / WORLD.height) * mh;
  for (const site of state.world.sites) {
    if (site.type === 'anomaly' && !site.revealed && !site.scanned) continue;
    g.fillStyle = site.scanned ? TEAL
      : site.type === 'anomaly' ? AMBER
      : site.type === 'derelict' ? '#aeb9c6' : 'rgba(219,234,254,0.55)';
    g.beginPath();
    g.arc(px(site.x), py(site.y), site.type === 'planet' ? 3 : 2.4, 0, Math.PI * 2);
    g.fill();
  }
  // The ship, a small arrow that breathes.
  const sx = px(state.ship.x), sy = py(state.ship.y);
  g.save();
  g.translate(sx, sy);
  g.rotate(state.ship.angle);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(6, 0); g.lineTo(-4, -3.4); g.lineTo(-4, 3.4);
  g.closePath();
  g.fill();
  g.restore();
}

function drawLog(g, state, cam) {
  const entries = state.survey.discoveries.slice(0, 5);
  if (entries.length === 0) return;
  const w = 330;
  const x = cam.w - w - 16;
  let y = 190;
  g.fillStyle = 'rgba(219,234,254,0.8)';
  g.font = '700 10px system-ui, sans-serif';
  g.fillText('SURVEY LOG', x + 12, y + 4);
  y += 12;
  for (const entry of entries) {
    const lines = wrap(g, entry.text, w - 24, '12px system-ui, sans-serif');
    const h = 34 + lines.length * 15;
    panel(g, x, y, w, h);
    g.fillStyle = AMBER;
    g.font = '700 11.5px system-ui, sans-serif';
    g.fillText(entry.title, x + 12, y + 17);
    if (entry.value > 0) {
      g.fillStyle = TEAL;
      g.textAlign = 'right';
      g.fillText(`+${entry.value}`, x + w - 12, y + 17);
      g.textAlign = 'left';
    }
    g.fillStyle = 'rgba(219,234,254,0.88)';
    g.font = '12px system-ui, sans-serif';
    lines.forEach((line, i) => g.fillText(line, x + 12, y + 33 + i * 15));
    y += h + 8;
    if (y > cam.h - 90) break;
  }
}

function drawPrompt(g, text, cam) {
  g.font = '600 14.5px system-ui, sans-serif';
  const w = g.measureText(text).width + 36;
  const x = (cam.w - w) / 2, y = cam.h - 52;
  panel(g, x, y, w, 34);
  g.fillStyle = '#ffe9bd';
  g.textAlign = 'center';
  g.fillText(text, cam.w / 2, y + 22);
  g.textAlign = 'left';
}

export function wrap(g, text, maxWidth, font) {
  g.font = font;
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (g.measureText(trial).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}
