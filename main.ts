// Entrypoint for OVERPRINT (Node 22 stdlib only).
// Copies static browser game files and rendered screenshots to /output (or MAKEFUN_OUTPUT_DIR)
// and generates a deterministic /output/dossier.json via vendor/makefun-game.ts.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, readGameTree, type DossierCaps } from './vendor/makefun-game.ts';

const REPO_ROOT = fileURLToPath(new URL('.', import.meta.url));
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Exact gate scorer limits for game/ and screenshots/ plus dossier text cap.
const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyDirectoryDeterministic(src: string, dest: string): void {
  if (existsSync(dest)) {
    rmSync(dest, { recursive: true, force: true });
  }
  mkdirSync(dest, { recursive: true });
  if (!existsSync(src)) return;

  const entries = readdirSync(src).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  for (const name of entries) {
    if (name.startsWith('.')) continue;
    const from = join(src, name);
    const to = join(dest, name);
    const stat = lstatSync(from);
    if (stat.isDirectory()) {
      copyDirectoryDeterministic(from, to);
    } else if (stat.isFile()) {
      cpSync(from, to);
    }
  }
}

function main(): void {
  mkdirSync(OUTPUT_DIR, { recursive: true });
  copyDirectoryDeterministic(join(REPO_ROOT, 'game'), join(OUTPUT_DIR, 'game'));
  copyDirectoryDeterministic(join(REPO_ROOT, 'screenshots'), join(OUTPUT_DIR, 'screenshots'));

  try {
    // Pre-validate game tree against caps before writing canonical dossier.json
    readGameTree(OUTPUT_DIR, GATE_CAPS);
    const dossierBytes = buildDossier(OUTPUT_DIR, GATE_CAPS);
    writeFileSync(join(OUTPUT_DIR, 'dossier.json'), dossierBytes);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`OVERPRINT dossier rejected (${err.limit ?? 'input'}): ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

main();
