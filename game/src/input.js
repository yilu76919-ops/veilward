// input.js — keyboard and mouse, read as plain state the ship and the
// scanner consult each step. Nothing here knows the game's rules.

export function makeInput() {
  const keys = new Set();
  const input = {
    keys,
    pointer: { x: 0, y: 0, down: false, seen: false },
    pressed: new Set(), // keys that went down since the last frame
    attach(target) {
      target.addEventListener('keydown', (event) => {
        if (!keys.has(event.code)) input.pressed.add(event.code);
        keys.add(event.code);
        if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
          event.preventDefault();
        }
      });
      target.addEventListener('keyup', (event) => keys.delete(event.code));
      target.addEventListener('pointermove', (event) => {
        input.pointer.x = event.clientX;
        input.pointer.y = event.clientY;
        input.pointer.seen = true;
      });
      target.addEventListener('pointerdown', (event) => {
        input.pointer.x = event.clientX;
        input.pointer.y = event.clientY;
        input.pointer.down = true;
        input.pointer.seen = true;
      });
      target.addEventListener('pointerup', () => { input.pointer.down = false; });
      target.addEventListener('blur', () => { keys.clear(); input.pointer.down = false; });
    },
    // Flight controls as the ship wants them: a turn in -1..1 and two flags.
    // Holding the pointer down steers the nose at the pointer and burns.
    controls(ship, camera) {
      let turn = 0;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) turn -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) turn += 1;
      let thrust = keys.has('KeyW') || keys.has('ArrowUp');
      let brake = keys.has('KeyS') || keys.has('ArrowDown');
      if (input.pointer.down && camera) {
        const wx = camera.x + input.pointer.x;
        const wy = camera.y + input.pointer.y;
        const want = Math.atan2(wy - ship.y, wx - ship.x);
        let diff = want - ship.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        turn = Math.max(-1, Math.min(1, diff * 4));
        thrust = true;
        brake = false;
      }
      return { turn, thrust, brake };
    },
    scanning() {
      return keys.has('KeyE') || keys.has('Space');
    },
    takePressed(code) {
      const had = input.pressed.has(code);
      input.pressed.delete(code);
      return had;
    },
    endFrame() {
      input.pressed.clear();
    },
  };
  return input;
}
