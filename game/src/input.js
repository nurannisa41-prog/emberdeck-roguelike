// Input: mouse clicks hit the button rects render.js registered this frame;
// keyboard mirrors the same actions (1-9 select/play card, E end turn,
// H help, N new seed, R replay). Coordinates map through the canvas scale.

import { STAGE_H, STAGE_W } from './config.js';

export function attachInput(canvas, ui, dispatch) {
  function toStage(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * STAGE_W,
      y: ((event.clientY - rect.top) / rect.height) * STAGE_H,
    };
  }

  canvas.addEventListener('pointerdown', (event) => {
    const { x, y } = toStage(event);
    // Topmost button wins: hand cards register after enemy zones.
    for (let i = ui.buttons.length - 1; i >= 0; i--) {
      const b = ui.buttons[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        dispatch(b.action, b.data);
        return;
      }
    }
    dispatch('background', null);
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (key >= '1' && key <= '9') dispatch('cardKey', Number(key) - 1);
    else if (key === 'e' || key === 'enter' || key === ' ') {
      event.preventDefault();
      dispatch('endTurn', null);
    } else if (key === 'h') dispatch('help', null);
    else if (key === 'n') dispatch('newRun', null);
    else if (key === 'r') dispatch('replay', null);
    else if (key === 'escape') dispatch('background', null);
  });
}
