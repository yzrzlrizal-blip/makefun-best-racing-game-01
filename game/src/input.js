// Dusk Drift GP — input: keyboard + mouse buttons. One object the game
// polls each frame; buttons on the title and results screens are hit
// boxes the game checks on click.
export function makeInput() {
  const keys = {};
  const input = {
    up: 0, down: 0, left: 0, right: 0, drift: 0,
    pressed: {}, // edge-triggered keys, consumed by the game each frame
    click: null, // {x, y} in canvas pixels, consumed by the game each frame
    mouse: { x: 0, y: 0 },
    keys,
  };
  const map = {
    ArrowUp: 'up', KeyW: 'up',
    ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    Space: 'drift',
  };
  const edge = ['Enter', 'KeyP', 'KeyR', 'KeyM', 'Escape'];
  window.addEventListener('keydown', (e) => {
    if (map[e.code]) {
      input[map[e.code]] = 1;
      e.preventDefault();
    }
    if (edge.includes(e.code) && !keys[e.code]) input.pressed[e.code] = true;
    keys[e.code] = true;
    if (e.code === 'Space') e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    if (map[e.code]) input[map[e.code]] = 0;
    keys[e.code] = false;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = input.drift = 0;
  });
  return input;
}

export function attachCanvasInput(canvas, input) {
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = (e.clientX - r.left) * (canvas.width / r.width);
    input.mouse.y = (e.clientY - r.top) * (canvas.height / r.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    input.click = {
      x: (e.clientX - r.left) * (canvas.width / r.width),
      y: (e.clientY - r.top) * (canvas.height / r.height),
    };
  });
}
