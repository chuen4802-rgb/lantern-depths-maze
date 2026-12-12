// Rendering: stone corridors lit by a shrinking lantern, a glowing exit gate you
// can always spot, a filling minimap, and a HUD that reads at a glance — level,
// timer, steps, oil, keys, shards and a compass arrow to the gate.
import { COLORS, VIEW_H, VIEW_W } from './config.js';
import { idx } from './maze-gen.js';
import { drawMinimap } from './minimap.js';
import { formatTime, sightRadius } from './world.js';
import { hashCell } from './random.js';

export const SCREEN = { TITLE: 'title', PLAY: 'play', PAUSED: 'paused', CLEAR: 'clear', FAIL: 'fail' };
export const MAZE_BOX = { x: 24, y: 84, w: 848, h: 548 };
export const MAP_BOX = { x: 896, y: 116, w: 360, h: 292 };
export const BUTTONS = [
  { id: 'pause', label: '❚❚ Pause (P)', x: 896, y: 636, w: 112, h: 44 },
  { id: 'restart', label: '↻ Restart (R)', x: 1020, y: 636, w: 112, h: 44 },
  { id: 'mute', label: '♪ Sound (M)', x: 1144, y: 636, w: 112, h: 44 },
];
export const MAIN_BUTTON = { id: 'main', x: 330, y: 520, w: 240, h: 56 };

export function mazeGeometry(world, zoom = 1) {
  const { maze } = world;
  const fit = Math.min(MAZE_BOX.w / maze.cols, MAZE_BOX.h / maze.rows);
  const cell = fit * zoom;
  let ox = MAZE_BOX.x + (MAZE_BOX.w - cell * maze.cols) / 2;
  let oy = MAZE_BOX.y + (MAZE_BOX.h - cell * maze.rows) / 2;
  if (zoom > 1) { // camera follows the lantern keeper, clamped to the maze box
    ox = MAZE_BOX.x + MAZE_BOX.w / 2 - (world.player.px + 0.5) * cell;
    oy = MAZE_BOX.y + MAZE_BOX.h / 2 - (world.player.py + 0.5) * cell;
    ox = Math.min(MAZE_BOX.x, Math.max(MAZE_BOX.x + MAZE_BOX.w - cell * maze.cols, ox));
    oy = Math.min(MAZE_BOX.y, Math.max(MAZE_BOX.y + MAZE_BOX.h - cell * maze.rows, oy));
  }
  return { cell, ox, oy };
}
export function cellAtPoint(world, px, py, zoom = 1) {
  const g = mazeGeometry(world, zoom);
  const cx = Math.floor((px - g.ox) / g.cell);
  const cy = Math.floor((py - g.oy) / g.cell);
  if (cx < 0 || cy < 0 || cx >= world.maze.cols || cy >= world.maze.rows) return null;
  return { x: cx, y: cy };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, fill = COLORS.panel) {
  ctx.fillStyle = fill; roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 1.5; ctx.stroke();
}
function text(ctx, str, x, y, size, color = COLORS.ink, align = 'left', weight = 700) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  function resize() {
    const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
    canvas.width = Math.round(VIEW_W * Math.min(2, window.devicePixelRatio || 1));
    canvas.height = Math.round(VIEW_H * Math.min(2, window.devicePixelRatio || 1));
    canvas.style.width = `${VIEW_W * scale}px`;
    canvas.style.height = `${VIEW_H * scale}px`;
  }
  resize();
  window.addEventListener('resize', resize);

  function draw(world, screen, opts = {}) {
    const dpr = canvas.width / VIEW_W;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const bg = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    bg.addColorStop(0, '#0d1326'); bg.addColorStop(1, '#070b16');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawHud(world, opts);
    drawMaze(world, opts.zoom || 1);
    drawSidePanel(world, opts);
    if (world.messageT > 0 && screen === SCREEN.PLAY) drawToast(world);
    if (screen === SCREEN.TITLE) drawTitle(world);
    if (screen === SCREEN.PAUSED) drawOverlayCard('Paused', ['The lantern waits. Oil is not burning.', 'Press P or click Pause to continue.'], '▶ Resume');
    if (screen === SCREEN.CLEAR) drawClear(world);
    if (screen === SCREEN.FAIL) drawOverlayCard('The lantern died', [
      `You reached level ${world.level} · ${formatTime(world.time)} · ${world.steps} steps`,
      'Grab oil flasks and light lamp posts to keep the flame alive.'], '↻ Try again (R)');
  }

  function drawHud(world, opts) {
    panel(ctx, 24, 16, 1232, 56);
    text(ctx, '🏮 LANTERN DEPTHS', 44, 45, 21, COLORS.gold);
    const stats = [
      ['LEVEL', String(world.level)], ['⏱ TIME', formatTime(world.time)],
      ['👣 STEPS', String(world.steps)], ['🔑 KEYS', String(world.keysHeld)],
      ['◆ SHARDS', `${world.shardsGot}/${world.shards.length}`],
    ];
    let x = 330;
    for (const [label, value] of stats) {
      text(ctx, label, x, 34, 11, COLORS.dim);
      text(ctx, value, x, 55, 21);
      x += label.includes('SHARDS') ? 108 : 96;
    }
    // Oil bar: the lantern's life, colour shifts as it dies.
    text(ctx, 'LANTERN OIL', x, 34, 11, COLORS.dim);
    ctx.fillStyle = '#1c2947'; roundRect(ctx, x, 46, 150, 14, 7); ctx.fill();
    const oilColor = world.oil > 45 ? COLORS.oil : world.oil > 20 ? '#ff8a3a' : COLORS.rose;
    ctx.fillStyle = oilColor;
    if (world.oil > 1) { roundRect(ctx, x, 46, 150 * world.oil / 100, 14, 7); ctx.fill(); }
    text(ctx, `${Math.ceil(world.oil)}%`, x + 158, 54, 15, oilColor);
    // Compass arrow to the exit gate + corridor distance estimate.
    const dx = world.exit.x - world.player.px, dy = world.exit.y - world.player.py;
    const dist = Math.round(Math.abs(dx) + Math.abs(dy));
    text(ctx, 'EXIT GATE', 1136, 34, 11, COLORS.teal, 'center');
    ctx.save();
    ctx.translate(1108, 54); ctx.rotate(Math.atan2(dy, dx));
    ctx.fillStyle = COLORS.teal;
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(-7, -7); ctx.lineTo(-3, 0); ctx.lineTo(-7, 7); ctx.closePath(); ctx.fill();
    ctx.restore();
    text(ctx, `${dist} cells`, 1168, 55, 16, COLORS.teal);
    if (opts.muted) text(ctx, 'muted', 1244, 34, 11, COLORS.rose, 'right');
  }

  function drawMaze(world, zoom) {
    panel(ctx, MAZE_BOX.x - 6, MAZE_BOX.y - 6, MAZE_BOX.w + 12, MAZE_BOX.h + 12, '#0b1120');
    const { maze } = world;
    const g = mazeGeometry(world, zoom);
    const { cell, ox, oy } = g;
    ctx.save();
    ctx.beginPath(); ctx.rect(MAZE_BOX.x, MAZE_BOX.y, MAZE_BOX.w, MAZE_BOX.h); ctx.clip();
    // Floors: explored stone is warm and readable, unexplored stays ghost-blue.
    for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
      const explored = world.explored.has(idx(maze, x, y));
      const v = hashCell(x, y, world.level);
      ctx.fillStyle = explored
        ? `rgb(${44 + v * 14},${52 + v * 12},${82 + v * 16})`
        : `rgb(${20 + v * 6},${26 + v * 6},${46 + v * 8})`;
      ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.5, cell + 0.5);
      if (explored && v > 0.72) { // flagstone cracks
        ctx.strokeStyle = 'rgba(10,14,28,0.5)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ox + (x + 0.2) * cell, oy + (y + v * 0.7) * cell);
        ctx.lineTo(ox + (x + 0.8) * cell, oy + (y + 0.3 + v * 0.4) * cell);
        ctx.stroke();
      }
    }
    // Walked trail.
    ctx.fillStyle = 'rgba(255,201,77,0.28)';
    for (const t of world.trail) {
      ctx.beginPath();
      ctx.arc(ox + (t.x + 0.5) * cell, oy + (t.y + 0.5) * cell, cell * 0.13, 0, Math.PI * 2);
      ctx.fill();
    }
    drawItems(world, g);
    drawExitGate(world, g);
    drawDoors(world, g);
    for (const s of world.shades) drawShade(world, s, g);
    drawPlayer(world, g);
    // Walls on top: thick stone with a lit top edge, readable at a glance.
    ctx.lineCap = 'square';
    for (let y = 0; y < maze.rows; y++) for (let x = 0; x < maze.cols; x++) {
      const w = maze.walls[idx(maze, x, y)];
      const explored = world.explored.has(idx(maze, x, y));
      const px = ox + x * cell, py = oy + y * cell;
      const segs = [];
      if (w & 1) segs.push([px, py, px + cell, py]);
      if (w & 8) segs.push([px, py, px, py + cell]);
      if (y === maze.rows - 1 && (w & 4)) segs.push([px, py + cell, px + cell, py + cell]);
      if (x === maze.cols - 1 && (w & 2)) segs.push([px + cell, py, px + cell, py + cell]);
      for (const [x1, y1, x2, y2] of segs) {
        ctx.strokeStyle = explored ? '#8fa3cc' : '#46598a';
        ctx.lineWidth = Math.max(3, cell * 0.16);
        ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        ctx.strokeStyle = explored ? '#d7e2fb' : '#6d82b3';
        ctx.lineWidth = Math.max(1.2, cell * 0.05);
        ctx.beginPath(); ctx.moveTo(x1, y1 - cell * 0.04); ctx.lineTo(x2, y2 - cell * 0.04); ctx.stroke();
      }
    }
    // Fog of darkness: a radial lantern falloff; the maze ghosts beyond it.
    const pcx = ox + (world.player.px + 0.5) * cell;
    const pcy = oy + (world.player.py + 0.5) * cell;
    const radius = sightRadius(world) * cell;
    const fog = ctx.createRadialGradient(pcx, pcy, radius * 0.35, pcx, pcy, radius * 1.9);
    fog.addColorStop(0, 'rgba(4,6,14,0)');
    fog.addColorStop(0.55, 'rgba(4,6,14,0.18)');
    fog.addColorStop(1, 'rgba(4,6,14,0.62)');
    ctx.fillStyle = fog;
    ctx.fillRect(MAZE_BOX.x, MAZE_BOX.y, MAZE_BOX.w, MAZE_BOX.h);
    // Warm lantern glow.
    const glow = ctx.createRadialGradient(pcx, pcy, 0, pcx, pcy, radius);
    glow.addColorStop(0, 'rgba(255,190,80,0.34)');
    glow.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(pcx - radius, pcy - radius, radius * 2, radius * 2);
    // Particles.
    for (const pt of world.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(ox + (pt.x + 0.5) * cell, oy + (pt.y + 0.5) * cell, Math.max(1.5, pt.size * cell), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    // Goal labels stay readable through the fog: the gate is always findable.
    drawExitGate(world, g);
    for (const d of world.doors) if (!d.open) {
      const lx = ox + (d.x + 0.5) * cell, ly = oy + d.y * cell - cell * 0.14;
      ctx.fillStyle = 'rgba(8,10,20,0.82)';
      roundRect(ctx, lx - cell * 0.72, ly - cell * 0.2, cell * 1.44, cell * 0.4, 4); ctx.fill();
      text(ctx, 'LOCKED', lx, ly, Math.max(8, cell * 0.28), COLORS.rose, 'center', 800);
    }
    ctx.restore();
  }

  function drawItems(world, g) {
    const { cell, ox, oy } = g;
    const at = (c) => [ox + (c.x + 0.5) * cell, oy + (c.y + 0.5) * cell];
    const seen = (c) => world.explored.has(idx(world.maze, c.x, c.y));
    for (const l of world.lamps) { // lamp posts: checkpoints that refill oil
      const [x, y] = at(l);
      ctx.strokeStyle = '#5a4a2a'; ctx.lineWidth = Math.max(2, cell * 0.08);
      ctx.beginPath(); ctx.moveTo(x, y + cell * 0.34); ctx.lineTo(x, y - cell * 0.1); ctx.stroke();
      const glow = ctx.createRadialGradient(x, y - cell * 0.2, 0, x, y - cell * 0.2, cell * 0.75);
      glow.addColorStop(0, l.lit ? 'rgba(255,233,168,0.75)' : 'rgba(255,233,168,0.22)');
      glow.addColorStop(1, 'rgba(255,233,168,0)');
      ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y - cell * 0.2, cell * 0.75, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = l.lit ? '#ffe9a8' : '#8a7a52';
      ctx.beginPath(); ctx.arc(x, y - cell * 0.2, cell * 0.14, 0, Math.PI * 2); ctx.fill();
    }
    for (const s of world.shards) if (!s.taken && seen(s)) { // star shards in dead ends
      const [x, y] = at(s);
      const bob = Math.sin(performance.now() / 400 + s.x) * cell * 0.05;
      ctx.fillStyle = COLORS.teal;
      ctx.beginPath();
      ctx.moveTo(x, y - cell * 0.26 + bob); ctx.lineTo(x + cell * 0.15, y + bob);
      ctx.lineTo(x, y + cell * 0.26 + bob); ctx.lineTo(x - cell * 0.15, y + bob);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#eafffa';
      ctx.beginPath(); ctx.arc(x, y + bob, cell * 0.05, 0, Math.PI * 2); ctx.fill();
    }
    for (const f of world.flasks) if (!f.taken && seen(f)) { // oil flasks
      const [x, y] = at(f);
      ctx.fillStyle = '#ff9a2e'; roundRect(ctx, x - cell * 0.13, y - cell * 0.1, cell * 0.26, cell * 0.34, cell * 0.08); ctx.fill();
      ctx.fillStyle = '#ffd9a0'; ctx.fillRect(x - cell * 0.05, y - cell * 0.24, cell * 0.1, cell * 0.14);
      text(ctx, 'oil', x, y + cell * 0.38, Math.max(9, cell * 0.3), '#ffb03a', 'center');
    }
    for (const k of world.keys) if (!k.taken) { // brass keys always glint
      const [x, y] = at(k);
      const pulse = 1 + Math.sin(performance.now() / 300) * 0.12;
      ctx.strokeStyle = COLORS.gold; ctx.lineWidth = Math.max(2.4, cell * 0.09);
      ctx.beginPath(); ctx.arc(x - cell * 0.12, y, cell * 0.15 * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y); ctx.lineTo(x + cell * 0.3, y);
      ctx.moveTo(x + cell * 0.2, y); ctx.lineTo(x + cell * 0.2, y + cell * 0.14);
      ctx.moveTo(x + cell * 0.3, y); ctx.lineTo(x + cell * 0.3, y + cell * 0.18);
      ctx.stroke();
      text(ctx, 'KEY', x, y - cell * 0.42, Math.max(9, cell * 0.32), COLORS.gold, 'center', 800);
    }
    // Start flag.
    const [sx, sy] = at(world.start);
    ctx.strokeStyle = '#cfe0ff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(sx - cell * 0.15, sy + cell * 0.3); ctx.lineTo(sx - cell * 0.15, sy - cell * 0.32); ctx.stroke();
    ctx.fillStyle = '#7fb2ff';
    ctx.beginPath(); ctx.moveTo(sx - cell * 0.15, sy - cell * 0.32);
    ctx.lineTo(sx + cell * 0.22, sy - cell * 0.2); ctx.lineTo(sx - cell * 0.15, sy - cell * 0.08);
    ctx.closePath(); ctx.fill();
  }

  function drawExitGate(world, g) {
    const { cell, ox, oy } = g;
    const x = ox + (world.exit.x + 0.5) * cell;
    const y = oy + (world.exit.y + 0.5) * cell;
    const pulse = 1 + Math.sin(performance.now() / 260) * 0.08;
    const glow = ctx.createRadialGradient(x, y, 0, x, y, cell * 1.5 * pulse);
    glow.addColorStop(0, 'rgba(46,230,200,0.65)');
    glow.addColorStop(1, 'rgba(46,230,200,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, cell * 1.5 * pulse, 0, Math.PI * 2); ctx.fill();
    // Stone arch with teal light spilling out — the goal reads from across the maze.
    ctx.fillStyle = '#0f3d36';
    ctx.beginPath();
    ctx.moveTo(x - cell * 0.34, y + cell * 0.42);
    ctx.lineTo(x - cell * 0.34, y - cell * 0.05);
    ctx.arc(x, y - cell * 0.05, cell * 0.34, Math.PI, 0);
    ctx.lineTo(x + cell * 0.34, y + cell * 0.42);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = COLORS.teal; ctx.lineWidth = Math.max(2.5, cell * 0.09); ctx.stroke();
    ctx.fillStyle = 'rgba(190,255,240,0.9)';
    ctx.beginPath();
    ctx.moveTo(x - cell * 0.2, y + cell * 0.42);
    ctx.lineTo(x - cell * 0.2, y - cell * 0.02);
    ctx.arc(x, y - cell * 0.02, cell * 0.2, Math.PI, 0);
    ctx.lineTo(x + cell * 0.2, y + cell * 0.42);
    ctx.closePath(); ctx.fill();
    text(ctx, 'EXIT', x, y - cell * 0.62, Math.max(11, cell * 0.4), COLORS.teal, 'center', 900);
  }

  function drawDoors(world, g) {
    const { cell, ox, oy } = g;
    for (const d of world.doors) {
      const x = ox + d.x * cell, y = oy + d.y * cell;
      if (d.open) {
        ctx.fillStyle = 'rgba(120,80,40,0.5)';
        ctx.fillRect(x + cell * 0.06, y + cell * 0.06, cell * 0.2, cell * 0.88);
        continue;
      }
      ctx.fillStyle = '#6e3b22'; roundRect(ctx, x + cell * 0.1, y + cell * 0.05, cell * 0.8, cell * 0.9, 4); ctx.fill();
      ctx.strokeStyle = '#3d2012'; ctx.lineWidth = 2;
      for (let i = 1; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(x + cell * (0.1 + i * 0.2), y + cell * 0.05);
        ctx.lineTo(x + cell * (0.1 + i * 0.2), y + cell * 0.95); ctx.stroke();
      }
      ctx.fillStyle = COLORS.gold;
      ctx.beginPath(); ctx.arc(x + cell * 0.5, y + cell * 0.52, cell * 0.15, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3d2012';
      ctx.beginPath(); ctx.arc(x + cell * 0.5, y + cell * 0.48, cell * 0.055, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(x + cell * 0.475, y + cell * 0.48, cell * 0.05, cell * 0.12);
      text(ctx, 'LOCKED', x + cell * 0.5, y - cell * 0.14, Math.max(8, cell * 0.28), COLORS.rose, 'center', 800);
    }
  }

  function drawShade(world, s, g) {
    const { cell, ox, oy } = g;
    const x = ox + (s.px + 0.5) * cell;
    const y = oy + (s.py + 0.5) * cell + Math.sin(s.phase) * cell * 0.05;
    const near = Math.hypot(s.px - world.player.px, s.py - world.player.py) < 4;
    ctx.fillStyle = 'rgba(24,16,48,0.92)';
    ctx.beginPath();
    ctx.arc(x, y - cell * 0.08, cell * 0.3, Math.PI, 0);
    for (let i = 0; i <= 4; i++) {
      const wx = x + cell * 0.3 - i * cell * 0.15;
      ctx.lineTo(wx, y + cell * (0.3 + (i % 2) * 0.1));
    }
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = COLORS.violet; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = near ? COLORS.rose : '#c9b8ff';
    for (const sgn of [-1, 1]) {
      ctx.beginPath(); ctx.arc(x + sgn * cell * 0.11, y - cell * 0.12, cell * 0.045, 0, Math.PI * 2); ctx.fill();
    }
    if (near) text(ctx, '!', x, y - cell * 0.52, Math.max(12, cell * 0.42), COLORS.rose, 'center', 900);
  }

  function drawPlayer(world, g) {
    const p = world.player;
    const { cell, ox, oy } = g;
    const x = ox + (p.px + 0.5) * cell;
    const bob = Math.abs(Math.sin(p.walkPhase)) * cell * 0.05;
    const y = oy + (p.py + 0.5) * cell - bob;
    if (p.hurtT > 0 && Math.floor(performance.now() / 90) % 2 === 0) ctx.globalAlpha = 0.45;
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath(); ctx.ellipse(x, oy + (p.py + 0.88) * cell, cell * 0.26, cell * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    // Teal cloak, hood, face, and the lantern held out front.
    ctx.fillStyle = '#1f7a6d';
    ctx.beginPath();
    ctx.moveTo(x, y - cell * 0.42);
    ctx.quadraticCurveTo(x + cell * 0.34, y - cell * 0.1, x + cell * 0.28, y + cell * 0.4);
    ctx.lineTo(x - cell * 0.28, y + cell * 0.4);
    ctx.quadraticCurveTo(x - cell * 0.34, y - cell * 0.1, x, y - cell * 0.42);
    ctx.fill();
    ctx.fillStyle = '#155e54';
    ctx.beginPath(); ctx.arc(x, y - cell * 0.24, cell * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd9b3';
    ctx.beginPath(); ctx.arc(x + p.facing * cell * 0.04, y - cell * 0.22, cell * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#24304d';
    ctx.beginPath(); ctx.arc(x + p.facing * cell * 0.09, y - cell * 0.24, cell * 0.028, 0, Math.PI * 2); ctx.fill();
    const lx = x + p.facing * cell * 0.36, ly = y + cell * 0.08;
    ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = Math.max(2, cell * 0.06);
    ctx.beginPath(); ctx.moveTo(x + p.facing * cell * 0.16, y + cell * 0.02); ctx.lineTo(lx, ly - cell * 0.14); ctx.stroke();
    ctx.fillStyle = '#3a2c12'; roundRect(ctx, lx - cell * 0.11, ly - cell * 0.14, cell * 0.22, cell * 0.3, 3); ctx.fill();
    const flame = 0.75 + world.oil / 400 + Math.sin(performance.now() / 90) * 0.08;
    ctx.fillStyle = world.oil > 0 ? '#ffc94d' : '#555';
    ctx.beginPath(); ctx.ellipse(lx, ly + cell * 0.01, cell * 0.06 * flame, cell * 0.1 * flame, 0, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawSidePanel(world, opts) {
    panel(ctx, 888, 84, 376, 596);
    text(ctx, '◆ MAP — fills as you explore', 896, 100, 15, COLORS.ink);
    drawMinimap(ctx, world, MAP_BOX.x, MAP_BOX.y, MAP_BOX.w, MAP_BOX.h);
    const exploredPct = Math.round(100 * world.explored.size / (world.maze.cols * world.maze.rows));
    text(ctx, `Explored ${exploredPct}%   ·   Maze ${world.maze.cols}×${world.maze.rows}   ·   Par ${formatTime(world.cfg.par)}`,
      896, 428, 14, COLORS.dim);
    // Legend so every marker in the maze and map is named.
    const legend = [
      [COLORS.teal, 'EXIT gate — reach it to clear the level'],
      [COLORS.gold, 'Brass key — opens one LOCKED door'],
      ['#ff9a2e', 'Oil flask — +34 lantern oil'],
      ['#ffe9a8', 'Lamp post — checkpoint, +18 oil'],
      [COLORS.violet, 'Shade — touch costs 16 oil, +10s, back to lamp'],
      [COLORS.teal, '◆ Star shard — dead-end treasure, boosts stars'],
    ];
    let y = 458;
    for (const [color, label] of legend) {
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(908, y, 6, 0, Math.PI * 2); ctx.fill();
      text(ctx, label, 924, y, 13.5, COLORS.ink, 'left', 600);
      y += 24;
    }
    text(ctx, 'WASD / arrows move · click a corridor to pathfind', 896, 610, 13, COLORS.dim);
    text(ctx, 'Mouse wheel zooms · dead ends whisper a warning', 896, 630 - 4, 13, COLORS.dim);
    for (const b of BUTTONS) {
      const label = b.id === 'mute' && opts.muted ? '✕ Muted (M)' : b.label;
      ctx.fillStyle = '#1c2947'; roundRect(ctx, b.x, b.y + 8, b.w, b.h - 8, 10); ctx.fill();
      ctx.strokeStyle = COLORS.panelEdge; ctx.lineWidth = 1.2; ctx.stroke();
      text(ctx, label, b.x + b.w / 2, b.y + 8 + (b.h - 8) / 2, 13.5, COLORS.ink, 'center');
    }
  }

  function drawToast(world) {
    const w = Math.min(760, 30 + world.message.length * 8.4);
    ctx.fillStyle = 'rgba(10,16,34,0.88)';
    roundRect(ctx, 24 + (MAZE_BOX.w - w) / 2, 644, w, 40, 12); ctx.fill();
    ctx.strokeStyle = COLORS.gold; ctx.lineWidth = 1.2; ctx.stroke();
    text(ctx, world.message, 24 + MAZE_BOX.w / 2, 664, 16, '#ffe9a8', 'center');
  }

  function drawTitle(world) {
    ctx.fillStyle = 'rgba(6,10,22,0.55)';
    ctx.fillRect(MAZE_BOX.x, MAZE_BOX.y, MAZE_BOX.w, MAZE_BOX.h);
    panel(ctx, 120, 130, 640, 420, 'rgba(14,21,42,0.94)');
    text(ctx, '🏮 LANTERN DEPTHS', 440, 186, 44, COLORS.gold, 'center', 900);
    text(ctx, 'Carry your lantern through the fogged maze to the glowing EXIT gate.', 440, 230, 17, COLORS.ink, 'center', 600);
    const lines = [
      '●  Oil burns as you walk — your light and sight shrink with it.',
      '🔑  Find brass keys to open LOCKED doors guarding the gate.',
      '👻  Shades hunt your light: a touch costs oil, time, and your place.',
      '◆  Star shards hide in dead ends. Lamp posts are checkpoints.',
      '◆  The map fills in as you explore. Deeper levels grow larger,',
      '      darker and more guarded — how deep can you go?',
    ];
    let y = 276;
    for (const line of lines) { text(ctx, line, 170, y, 16.5, COLORS.ink, 'left', 600); y += 32; }
    text(ctx, 'WASD / arrows to move · click a corridor to pathfind · wheel zooms', 440, 486, 14.5, COLORS.dim, 'center', 600);
    drawMainButton('▶  Start level 1');
  }
  function drawMainButton(label) {
    const b = MAIN_BUTTON;
    const grad = ctx.createLinearGradient(b.x, b.y, b.x, b.y + b.h);
    grad.addColorStop(0, '#ffd76a'); grad.addColorStop(1, '#ff9a2e');
    ctx.fillStyle = grad; roundRect(ctx, b.x, b.y, b.w, b.h, 14); ctx.fill();
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2, 20, '#3a2405', 'center', 900);
  }
  function drawOverlayCard(title, lines, button) {
    ctx.fillStyle = 'rgba(6,10,22,0.55)';
    ctx.fillRect(MAZE_BOX.x, MAZE_BOX.y, MAZE_BOX.w, MAZE_BOX.h);
    panel(ctx, 190, 220, 520, 260, 'rgba(14,21,42,0.95)');
    text(ctx, title, 450, 286, 36, COLORS.gold, 'center', 900);
    let y = 340;
    for (const line of lines) { text(ctx, line, 450, y, 16, COLORS.ink, 'center', 600); y += 30; }
    drawMainButton(button);
  }
  function drawClear(world) {
    const s = world.clearStats;
    ctx.fillStyle = 'rgba(6,10,22,0.45)';
    ctx.fillRect(MAZE_BOX.x, MAZE_BOX.y, MAZE_BOX.w, MAZE_BOX.h);
    panel(ctx, 170, 150, 560, 400, 'rgba(14,21,42,0.95)');
    text(ctx, `✦ Level ${s.level} clear! ✦`, 450, 204, 38, COLORS.teal, 'center', 900);
    // Stars: finish, beat par, gather shards.
    for (let i = 0; i < 3; i++) {
      text(ctx, i < s.stars ? '★' : '☆', 390 + i * 60, 262, 52, i < s.stars ? COLORS.gold : '#43557f', 'center', 900);
    }
    const rows = [
      ['⏱ Time', `${formatTime(s.time)}  (par ${formatTime(s.par)})`],
      ['👣 Steps', `${s.steps}  (shortest route ${s.solution})`],
      ['◆ Star shards', `${s.shards} / ${s.shardsTotal}`],
      ['● Oil left', `${s.oil}%`],
    ];
    let y = 322;
    for (const [label, value] of rows) {
      text(ctx, label, 280, y, 17, COLORS.dim);
      text(ctx, value, 620, y, 17, COLORS.ink, 'right');
      y += 36;
    }
    text(ctx, `Level ${s.level + 1} is larger, darker, and more guarded…`, 450, 484, 15, COLORS.dim, 'center', 600);
    drawMainButton(`▶  Next level ${s.level + 1} (N)`);
  }

  return { draw };
}
