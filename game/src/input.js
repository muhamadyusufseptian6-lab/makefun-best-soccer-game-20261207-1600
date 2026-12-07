// SENJA DERBY — input. One job: turn keyboard and mouse into game actions.
// The sim reads a plain object each tick; this file owns the DOM listeners.

export function makeInput(canvas) {
  const keys = new Set();
  const pressed = new Set(); // edge-triggered: consumed by the game each tick
  const mouse = { x: 0, y: 0, clicked: false, rightClicked: false, down: false };

  const KEYMAP = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'pass', KeyJ: 'pass',
    KeyX: 'shoot', KeyK: 'shoot',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
    Tab: 'switch', KeyP: 'pause', KeyM: 'mute', Enter: 'confirm', Escape: 'back',
  };

  function toCanvas(e) {
    const r = canvas.getBoundingClientRect();
    mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
    mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
  }

  window.addEventListener('keydown', (e) => {
    const action = KEYMAP[e.code];
    if (!action) return;
    if (['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(action);
    keys.add(action);
  });
  window.addEventListener('keyup', (e) => {
    const action = KEYMAP[e.code];
    if (action) keys.delete(action);
  });
  canvas.addEventListener('mousemove', toCanvas);
  canvas.addEventListener('mousedown', (e) => {
    toCanvas(e);
    mouse.down = true;
    if (e.button === 0) mouse.clicked = true;
    if (e.button === 2) mouse.rightClicked = true;
  });
  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => {
    keys.clear();
  });

  return {
    // Direction the human wants to run, normalized, from keys held now.
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('left')) x -= 1;
      if (keys.has('right')) x += 1;
      if (keys.has('up')) y -= 1;
      if (keys.has('down')) y += 1;
      if (x === 0 && y === 0) return null;
      const len = Math.hypot(x, y);
      return { x: x / len, y: y / len };
    },
    held(action) {
      return keys.has(action);
    },
    // True once per physical press; the game clears it after reading.
    wasPressed(action) {
      return pressed.has(action);
    },
    clearPressed() {
      pressed.clear();
      mouse.clicked = false;
      mouse.rightClicked = false;
    },
    mouse() {
      return mouse;
    },
  };
}
