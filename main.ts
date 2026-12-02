// WordForge hand-in program.
//
// The game itself is the static site under game/ (open game/index.html in a
// browser; it plays offline with keyboard and mouse). This program is what
// the grader runs: it copies game/ and screenshots/ into the output folder
// and writes dossier.json — the summary the judge reads — using the vendored
// make.fun library in vendor/makefun-game.ts.
//
// Run it the way the grader does (MAKEFUN_OUTPUT_DIR stands in for /output
// outside the grader's container):
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Serve the game locally with `node serve.ts`, then open the printed URL.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate scorer's caps, mirrored so this program refuses anything the
// scorer would refuse: at most 4 screenshots of 256 KiB each, at most 993
// files / 48 MiB under game/, paths under game/ at most 1000 bytes, and a
// 160 KiB cap on the dossier's source text.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function handIn(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outDir, caps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: buildDossier refuses this entry (${err.reasons.length} reason${err.reasons.length === 1 ? '' : 's'}):`);
      for (const reason of err.reasons) console.error(`  ${reason}`);
      console.error(`(buildDossier stopped at the first it met: ${err.message})`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`WordForge handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) in ${outDir}`);
}

handIn();
