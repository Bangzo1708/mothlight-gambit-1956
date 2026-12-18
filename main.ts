// Mothlight Gambit — hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ (index.html plus plain
// JS/CSS files, no network, no build step). This program copies game/ and
// screenshots/ into the output directory and writes dossier.json there
// with buildDossier from the vendored make.fun library, exactly the bytes
// the gate rebuilds and compares.
//
// Output directory: MAKEFUN_OUTPUT_DIR when set (local runs), else /output
// in the grader. The output directory itself is never removed, created
// with special modes, or chmodded — in the grader it is a mount owned by
// someone else. Only its contents are refreshed, and only files this
// program writes get an explicit 0644 mode.

import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the scorer's gate: at most 4 screenshots of 256 KiB each,
// game/ at most 993 entries and 48 MiB, paths under game/ at most 1000
// bytes, dossier text capped at 160 KiB.
const gateCaps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

/** Every regular file under `dir`, as paths relative to `dir`, sorted. */
function listFilesSorted(dir: string): string[] {
  const found: string[] = [];
  const walk = (current: string): void => {
    const entries = readdirSync(current, { withFileTypes: true })
      .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const entry of entries) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) found.push(relative(dir, full));
    }
  };
  walk(dir);
  return found.sort();
}

/** Copy one tree file by file so modes and bytes are fully deterministic. */
function copyTree(sourceDir: string, targetDir: string): number {
  let copied = 0;
  for (const rel of listFilesSorted(sourceDir)) {
    const target = join(targetDir, rel);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, readFileSync(join(sourceDir, rel)));
    chmodSync(target, 0o644);
    copied += 1;
  }
  return copied;
}

/** Empty the output directory's contents without touching the directory. */
function clearOutputContents(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const name of readdirSync(dir)) {
    rmSync(join(dir, name), { recursive: true, force: true });
  }
}

function handIn(): void {
  // Fail loudly here rather than handing the gate a broken entry: the
  // page the browser opens and at least the cover screenshot must exist.
  const indexPage = join(repoRoot, 'game', 'index.html');
  if (!existsSync(indexPage)) {
    throw new Error('game/index.html is missing — nothing to hand in');
  }
  const shotCount = existsSync(join(repoRoot, 'screenshots'))
    ? listFilesSorted(join(repoRoot, 'screenshots')).length
    : 0;
  if (shotCount < 3 || shotCount > 4) {
    throw new Error(`screenshots/ must hold 3 or 4 images, found ${shotCount}`);
  }

  clearOutputContents(outputDir);

  const gameFiles = copyTree(join(repoRoot, 'game'), join(outputDir, 'game'));
  const shotsDir = join(repoRoot, 'screenshots');
  const shotFiles = existsSync(shotsDir)
    ? copyTree(shotsDir, join(outputDir, 'screenshots'))
    : 0;
  if (!existsSync(join(outputDir, 'screenshots'))) {
    mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  }

  const dossier = buildDossier(outputDir, gateCaps);
  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);

  const bytes = statSync(dossierPath).size;
  console.log(
    `Mothlight Gambit handed in: ${gameFiles} game files, ` +
    `${shotFiles} screenshots, dossier.json ${bytes} bytes -> ${outputDir}`,
  );
}

handIn();
