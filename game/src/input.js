// Starward Survey — keyboard and mouse. Held keys are a set the loop polls;
// presses are a queue the loop drains, so one tap is never read twice and
// never lost between frames. Mouse position is kept in logical coordinates.

export function createInput(canvas, toLogical) {
  const held = new Set();
  const presses = [];
  let mouse = { x: 0, y: 0, clicked: false };

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) event.preventDefault();
    if (!event.repeat) presses.push(event.code);
    held.add(event.code);
  });
  window.addEventListener('keyup', (event) => held.delete(event.code));
  window.addEventListener('blur', () => held.clear());

  canvas.addEventListener('mousemove', (event) => {
    mouse = { ...toLogical(event), clicked: mouse.clicked };
  });
  canvas.addEventListener('mousedown', (event) => {
    mouse = { ...toLogical(event), clicked: true };
  });

  return {
    /** True while the key is down. Accepts any of the given codes. */
    down: (...codes) => codes.some((code) => held.has(code)),
    /** Drain the queued one-shot presses since the last call. */
    takePresses: () => presses.splice(0, presses.length),
    /** The mouse in logical coordinates; `clicked` is true for one frame after a press. */
    mouse: () => mouse,
    clearClick: () => { mouse = { ...mouse, clicked: false }; },
  };
}
