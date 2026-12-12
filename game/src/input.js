// Keyboard and mouse, both real: WASD/arrows glide cell to cell with buffered
// turns (press the next direction early and you corner smoothly), clicking any
// corridor cell pathfinds there, the wheel zooms the lantern view, and on-screen
// buttons handle pause / restart / sound / next level.
export const ACTION = { CONFIRM: 'confirm', PAUSE: 'pause', RESTART: 'restart', MUTE: 'mute', NEXT: 'next' };
const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 }, KeyW: { dx: 0, dy: -1 },
  ArrowRight: { dx: 1, dy: 0 }, KeyD: { dx: 1, dy: 0 },
  ArrowDown: { dx: 0, dy: 1 }, KeyS: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 }, KeyA: { dx: -1, dy: 0 },
};

export function createInput(canvas, toLogical) {
  const held = [];
  const actions = [];
  let click = null;
  let zoomDelta = 0;
  window.addEventListener('keydown', (e) => {
    if (KEY_DIRS[e.code]) {
      e.preventDefault();
      if (!held.includes(e.code)) held.push(e.code);
    } else if (e.code === 'Enter' || e.code === 'Space') { e.preventDefault(); actions.push(ACTION.CONFIRM); }
    else if (e.code === 'KeyP' || e.code === 'Escape') actions.push(ACTION.PAUSE);
    else if (e.code === 'KeyR') actions.push(ACTION.RESTART);
    else if (e.code === 'KeyM') actions.push(ACTION.MUTE);
    else if (e.code === 'KeyN') actions.push(ACTION.NEXT);
  });
  window.addEventListener('keyup', (e) => {
    const i = held.indexOf(e.code);
    if (i >= 0) held.splice(i, 1);
  });
  canvas.addEventListener('pointerdown', (e) => {
    click = toLogical(e.clientX, e.clientY);
  });
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomDelta += e.deltaY < 0 ? 1 : -1;
  }, { passive: false });
  return {
    /** Most recently pressed direction wins; releasing falls back to the previous key. */
    dir() {
      const code = held[held.length - 1];
      return code ? KEY_DIRS[code] : null;
    },
    takeActions() { return actions.splice(0); },
    takeClick() { const c = click; click = null; return c; },
    takeZoom() { const z = zoomDelta; zoomDelta = 0; return z; },
  };
}
