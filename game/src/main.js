// Boot and the one loop for Lantern Depths. Screens: title over the live maze,
// play, pause, level-clear settlement, and lantern-death. ?seed=N fixes the depths;
// ?shot=start|play|deep|end stages a screenshot scene by really playing it.
import { BEST_KEY, VIEW_H, VIEW_W } from './config.js';
import { createAudio } from './audio.js';
import { ACTION, createInput } from './input.js';
import { BUTTONS, cellAtPoint, createRenderer, MAIN_BUTTON, SCREEN } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, EVENT, queuePathTo, updateWorld } from './world.js';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();
let screen = SCREEN.TITLE;
let zoom = 1;

function toLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return { x: (clientX - rect.left) / rect.width * VIEW_W, y: (clientY - rect.top) / rect.height * VIEW_H };
}
const input = createInput(canvas, toLogical);

function announce(text) { status.textContent = text; }
function startRun() {
  world.totalShards = 0;
  world.startLevel(1, seed);
  screen = SCREEN.PLAY;
  announce('Level 1. Find the glowing exit gate.');
}
function nextLevel() {
  const level = world.level + 1;
  try {
    const best = Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
    if (level > best) window.localStorage.setItem(BEST_KEY, String(level));
  } catch { /* storage may be off; the run continues regardless */ }
  world.startLevel(level, seed);
  screen = SCREEN.PLAY;
  announce(`Level ${level}. The maze is larger and darker.`);
}
function handleAction(action) {
  audio.unlock();
  if (action === ACTION.MUTE) { audio.toggleMute(); return; }
  if (action === ACTION.RESTART) { startRun(); return; }
  if (action === ACTION.PAUSE) {
    if (screen === SCREEN.PLAY) screen = SCREEN.PAUSED;
    else if (screen === SCREEN.PAUSED) screen = SCREEN.PLAY;
    return;
  }
  if (action === ACTION.CONFIRM || action === ACTION.NEXT) {
    if (screen === SCREEN.TITLE || screen === SCREEN.FAIL) startRun();
    else if (screen === SCREEN.CLEAR) nextLevel();
    else if (screen === SCREEN.PAUSED) screen = SCREEN.PLAY;
  }
}
function handleClick(point) {
  audio.unlock();
  for (const b of BUTTONS) {
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) {
      handleAction(b.id === 'pause' ? ACTION.PAUSE : b.id === 'restart' ? ACTION.RESTART : ACTION.MUTE);
      return;
    }
  }
  if (screen !== SCREEN.PLAY) {
    const b = MAIN_BUTTON;
    if (point.x >= b.x && point.x <= b.x + b.w && point.y >= b.y && point.y <= b.y + b.h) handleAction(ACTION.CONFIRM);
    return;
  }
  const cell = cellAtPoint(world, point.x, point.y, zoom);
  // Mouse pathfinding through corridors (around locked doors); a click on the
  // gate itself walks you as far as your keys allow.
  if (cell && queuePathTo(world, cell.x, cell.y)) announce('Walking to the clicked corridor.');
}
function playEvents() {
  for (const e of world.events.splice(0)) {
    if (e === EVENT.STEP) audio.step();
    else if (e === EVENT.BUMP) audio.bump();
    else if (e === EVENT.SHARD) audio.shard();
    else if (e === EVENT.FLASK) audio.flask();
    else if (e === EVENT.KEY) audio.key();
    else if (e === EVENT.DOOR) audio.door();
    else if (e === EVENT.LAMP) audio.lamp();
    else if (e === EVENT.STING) audio.sting();
    else if (e === EVENT.WARN) audio.warn();
    else if (e === EVENT.CLEAR) { audio.clear(); screen = SCREEN.CLEAR; announce('Level clear.'); }
    else if (e === EVENT.FAIL) { audio.fail(); screen = SCREEN.FAIL; announce('The lantern died.'); }
  }
}

if (shot) {
  const scene = stageShot(shot, world);
  screen = scene.screen;
  let painted = 0;
  const paint = () => {
    renderer.draw(world, screen, { zoom: 1, muted: false });
    if (++painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  let last = performance.now();
  let accumulator = 0;
  const frame = (now) => {
    const dt = Math.min(0.25, (now - last) / 1000);
    last = now;
    for (const action of input.takeActions()) handleAction(action);
    const click = input.takeClick();
    if (click) handleClick(click);
    const zoomDelta = input.takeZoom();
    if (zoomDelta) zoom = Math.max(1, Math.min(2, zoom + zoomDelta * 0.25));
    if (screen === SCREEN.PLAY) {
      accumulator += dt;
      while (accumulator >= 1 / 60) {
        updateWorld(world, 1 / 60, { dir: input.dir() });
        accumulator -= 1 / 60;
      }
      playEvents();
    } else {
      world.events.length = 0;
      if (screen === SCREEN.CLEAR || screen === SCREEN.FAIL) updateWorld(world, dt, { dir: null });
    }
    renderer.draw(world, screen, { zoom, muted: audio.muted });
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
