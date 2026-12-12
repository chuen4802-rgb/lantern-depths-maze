// Lantern Depths — entry point (Node 22, standard library only).
//
// The game is this directory's game/ folder: plain static files a desktop browser
// loads offline (game/index.html plus its ES modules, no library, no network).
// You carry a lantern through fogged mazes that grow larger, darker and more
// guarded each level: brass keys open locked doors, oil flasks and lamp posts
// keep your shrinking light alive, shades hunt you, star shards hide in dead
// ends, and the glowing EXIT gate is always worth finding. The minimap fills
// in as you explore; the HUD tracks level, timer, steps, oil, keys and shards.
//
// This program hands the game in: it copies game/ and screenshots/ beside this
// file to /output (or MAKEFUN_OUTPUT_DIR locally) and writes dossier.json, the
// summary the judge reads, with the vendored make.fun library.
//
// Play locally:  node serve.ts        then open http://localhost:8080
// Verify locally: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: at most 4 screenshots of 256 KiB each, a bounded game/
// tree, and a text budget for the dossier the judge reads.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Lantern Depths: game/ and screenshots/ copied to ${out}, dossier.json written.`);
  console.log('Screenshots: 1-cover (mid-level), 2-start (title), 3-deep (level 4), 4-clear (settlement).');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
