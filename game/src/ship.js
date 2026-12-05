// ship.js — the survey ship Longlight: a nose, a drift and a fuel tank.
// Movement is Newtonian with a whisper of damping, so thrust and drift are
// things you can see: burn to go, coast to save fuel, brake to stop.

export const SHIP = {
  thrust: 260,          // px per second squared while the engine burns
  turnRate: 3.4,        // radians per second
  damping: 0.12,        // gentle drag, per second
  maxFuel: 100,
  burnRate: 4.2,        // fuel per second of full thrust
  brakeRate: 2.0,       // fuel per second while braking
  scoopRate: 7.0,       // fuel per second skimmed off a gas giant's rim
  radius: 13,
};

export function makeShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.maxFuel,
    thrusting: false,
    braking: false,
    scooping: false,
    trail: [],           // recent engine particles, drawn by render.js
  };
}

// One fixed step of flight. `controls` is {turn: -1..1, thrust, brake}.
// Returns nothing; the ship is updated in place.
export function stepShip(ship, controls, dt, inShoal) {
  ship.angle += controls.turn * SHIP.turnRate * dt;
  ship.thrusting = false;
  ship.braking = false;

  if (controls.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.burnRate * dt);
    ship.thrusting = true;
  }
  if (controls.brake && ship.fuel > 0) {
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 1) {
      const cut = Math.min(speed, SHIP.thrust * 0.8 * dt);
      ship.vx -= (ship.vx / speed) * cut;
      ship.vy -= (ship.vy / speed) * cut;
      ship.fuel = Math.max(0, ship.fuel - SHIP.brakeRate * dt);
      ship.braking = true;
    }
  }

  const drag = inShoal ? 0.9 : SHIP.damping;
  const keep = Math.max(0, 1 - drag * dt);
  ship.vx *= keep;
  ship.vy *= keep;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;

  // Engine particles: shed while burning, fading as they fall behind.
  if (ship.thrusting) {
    const back = ship.angle + Math.PI;
    ship.trail.push({
      x: ship.x + Math.cos(back) * 14,
      y: ship.y + Math.sin(back) * 14,
      vx: Math.cos(back) * 60 + ship.vx * 0.3,
      vy: Math.sin(back) * 60 + ship.vy * 0.3,
      life: 1,
    });
  }
  for (let i = ship.trail.length - 1; i >= 0; i--) {
    const p = ship.trail[i];
    p.life -= dt * 1.6;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) ship.trail.splice(i, 1);
  }
}

export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}
