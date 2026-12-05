// screens.js — the game's three full screens: the title, where the charter
// is handed over; the survey chart, the whole sector on one page; and the
// expedition's end, where the survey is judged against its quota.

import { WORLD } from './world.js';
import { QUOTA, wrap } from './hud.js';

const INK = '#dbeafe';
const AMBER = '#ffcf7d';
const TEAL = '#7fe7c4';

function veil(g, cam, alpha = 0.62) {
  g.fillStyle = `rgba(4, 7, 18, ${alpha})`;
  g.fillRect(0, 0, cam.w, cam.h);
}

function centred(g, text, y, font, colour) {
  g.font = font;
  g.fillStyle = colour;
  g.textAlign = 'center';
  g.fillText(text, g.canvas.width / 2, y);
  g.textAlign = 'left';
}

export function drawTitle(g, cam, t) {
  veil(g, cam, 0.45);
  const cx = cam.w / 2;
  centred(g, 'V E I L W A R D', 168, '700 64px Georgia, serif', '#f4f7fb');
  centred(g, 'a survey of the Veil Nebula', 208, 'italic 20px Georgia, serif', AMBER);
  g.font = '15px system-ui, sans-serif';
  g.fillStyle = INK;
  g.textAlign = 'center';
  const lines = [
    'The charter is simple: fly the survey ship Longlight across one sector of the Veil,',
    'read its worlds, and bank 300 data before your fuel and your Sol run out.',
    'Far worlds pay more. Gas giants give their fuel to a ship that skims them gently.',
    'Some worlds carry a signal. Follow it.',
  ];
  lines.forEach((line, i) => g.fillText(line, cx, 268 + i * 24));
  g.fillStyle = 'rgba(219,234,254,0.85)';
  g.font = '13.5px system-ui, sans-serif';
  const controls = [
    'W / ↑  thrust      A D / ← →  turn      S / ↓  brake',
    'Hold E (or Space) beside a world to scan it',
    'Hold the pointer down to steer and burn toward it',
    'C  survey chart      M  mute',
  ];
  controls.forEach((line, i) => g.fillText(line, cx, 396 + i * 21));
  const pulse = 0.72 + 0.28 * Math.sin(t * 2.4);
  g.globalAlpha = pulse;
  centred(g, 'PRESS ENTER TO LAUNCH', 540, '700 19px system-ui, sans-serif', TEAL);
  g.globalAlpha = 1;
  g.textAlign = 'left';
}

export function drawChartScreen(g, state, cam) {
  veil(g, cam, 0.88);
  centred(g, 'SURVEY CHART — THE VEIL', 74, '700 26px Georgia, serif', '#f4f7fb');
  const mx = 90, my = 104, mw = cam.w - 180, mh = cam.h - 190;
  g.strokeStyle = 'rgba(126,180,255,0.4)';
  g.strokeRect(mx, my, mw, mh);
  g.strokeStyle = 'rgba(126,180,255,0.12)';
  for (let i = 1; i < 4; i++) {
    g.beginPath();
    g.moveTo(mx + (mw / 4) * i, my);
    g.lineTo(mx + (mw / 4) * i, my + mh);
    g.moveTo(mx, my + (mh / 4) * i);
    g.lineTo(mx + mw, my + (mh / 4) * i);
    g.stroke();
  }
  const px = (wx) => mx + (wx / WORLD.width) * mw;
  const py = (wy) => my + (wy / WORLD.height) * mh;
  g.font = '11.5px system-ui, sans-serif';
  for (const site of state.world.sites) {
    if (site.type === 'anomaly' && !site.revealed && !site.scanned) continue;
    const x = px(site.x), y = py(site.y);
    g.fillStyle = site.scanned ? TEAL
      : site.type === 'anomaly' ? AMBER
      : site.type === 'derelict' ? '#aeb9c6' : 'rgba(219,234,254,0.75)';
    g.beginPath();
    g.arc(x, y, site.type === 'planet' ? 5 : 4, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = site.scanned ? 'rgba(127,231,196,0.9)' : 'rgba(219,234,254,0.75)';
    g.fillText(site.scanned ? `${site.name} ✓ ${site.value}` : site.name, x + 10, y + 4);
  }
  const sx = px(state.ship.x), sy = py(state.ship.y);
  g.save();
  g.translate(sx, sy);
  g.rotate(state.ship.angle);
  g.fillStyle = '#ffffff';
  g.beginPath();
  g.moveTo(9, 0); g.lineTo(-6, -5); g.lineTo(-6, 5);
  g.closePath();
  g.fill();
  g.restore();
  centred(g, `Banked ${state.survey.data} of ${QUOTA} data · ${state.survey.scannedCount} discoveries · press C to return`,
    cam.h - 48, '600 14px system-ui, sans-serif', AMBER);
}

export function drawEnd(g, state, cam) {
  veil(g, cam, 0.85);
  const { survey } = state;
  const met = survey.data >= QUOTA;
  centred(g, met ? 'THE CHARTER IS FULFILLED' : 'THE SURVEY COMES HOME',
    190, '700 34px Georgia, serif', met ? TEAL : '#f4f7fb');
  centred(g, state.endReason, 226, 'italic 16px Georgia, serif', AMBER);
  const rows = [
    ['Data banked', `${survey.data} of ${QUOTA}`],
    ['Discoveries logged', `${survey.scannedCount}`],
    ['Anomalies surveyed', `${state.world.sites.filter((s) => s.type === 'anomaly' && s.scanned).length} of 3`],
    ['Fuel remaining', `${Math.round(state.ship.fuel)}`],
  ];
  g.font = '16px system-ui, sans-serif';
  rows.forEach(([label, value], i) => {
    const y = 292 + i * 32;
    g.fillStyle = 'rgba(219,234,254,0.8)';
    g.textAlign = 'right';
    g.fillText(label, cam.w / 2 - 18, y);
    g.fillStyle = '#f4f7fb';
    g.font = '700 16px system-ui, sans-serif';
    g.textAlign = 'left';
    g.fillText(value, cam.w / 2 + 18, y);
    g.font = '16px system-ui, sans-serif';
  });
  const title = survey.data >= QUOTA ? 'Cartographer of the Veil'
    : survey.data >= 200 ? 'Surveyor, First Class'
    : survey.data >= 100 ? 'Surveyor'
    : 'Cadet of the Long Dark';
  centred(g, `Standing: ${title}`, 448, '600 17px system-ui, sans-serif', TEAL);
  if (survey.discoveries.length > 0) {
    g.fillStyle = 'rgba(219,234,254,0.75)';
    g.font = 'italic 13.5px Georgia, serif';
    g.textAlign = 'center';
    const best = survey.discoveries.reduce((a, b) => (b.value > a.value ? b : a));
    const lines = wrap(g, `Finest hour: ${best.title} — ${best.text}`, 640, 'italic 13.5px Georgia, serif');
    lines.forEach((line, i) => g.fillText(line, cam.w / 2, 492 + i * 19));
    g.textAlign = 'left';
  }
  centred(g, 'PRESS R TO FLY ANOTHER SECTOR', 580, '700 16px system-ui, sans-serif', AMBER);
}
