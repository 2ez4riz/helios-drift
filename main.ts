// HELIOS DRIFT: Frontier Atlas — hand-in entrypoint (Node 22, stdlib only).
// Copies this repo's game/ and screenshots/ into the output directory and
// writes /output/dossier.json with the vendored make.fun library, so the
// judge can read the game, its screenshots and its source outline.
//
// Run it locally the same way the grader does:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game itself with `node serve.ts` (http://localhost:8080).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The competition's own caps (kit/RULES.txt, gate section): at most 4
// screenshots of 256 KiB, at most 993 files / 48 MiB under game/, paths
// under 1000 bytes, dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`helios-drift: dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at the first refusal; print its words plainly and
  // fail the run so a broken entry is never handed in silently.
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error('main.ts: fix the refusal above, then run main.ts again.');
  process.exitCode = 1;
}
