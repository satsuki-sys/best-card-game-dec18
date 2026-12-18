// Emberfall hand-in program (Node 22, standard library only).
//
// The game is this repository's game/ folder: plain static files a desktop
// browser loads offline (game/index.html plus its ES modules and stylesheet,
// no library and no network request). This program hands it in: it copies
// game/ and screenshots/ from beside this file into /output — or into
// MAKEFUN_OUTPUT_DIR outside the grader — and writes /output/dossier.json,
// the summary the judge reads, with buildDossier from the vendored make.fun
// library in vendor/makefun-game.ts, copied from the kit unchanged.
//
// Local check:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The bounty's gate caps: only text_max_bytes shapes the dossier bytes; the
// rest make this program refuse exactly what the scorer would refuse
// (more than 4 screenshots or one over 256 KiB, more than 993 entries or
// 48 MiB under game/, a game path over 1,000 bytes).
const CAPS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(from: string, to: string): void {
  if (!existsSync(from)) throw new Error(`missing ${from} beside main.ts`);
  cpSync(from, to, { recursive: true });
}

mkdirSync(out, { recursive: true });
copyEntry(join(here, 'game'), join(out, 'game'));
mkdirSync(join(out, 'screenshots'), { recursive: true });
copyEntry(join(here, 'screenshots'), join(out, 'screenshots'));

try {
  const dossier = buildDossier(out, CAPS);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Emberfall: game/, screenshots/ and dossier.json (${dossier.length} bytes) written to ${out}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`Emberfall: no dossier.json written — buildDossier refuses this entry: ${err.message}`);
  process.exitCode = 1;
}
