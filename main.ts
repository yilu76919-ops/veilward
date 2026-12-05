// Veilward's hand-in program (Node 22, standard library only).
//
// The game itself is the static site under game/ — plain files a desktop
// browser opens offline. This program delivers it: it copies game/ and
// screenshots/ into the output directory and writes dossier.json there,
// the summary the judges read, built by the vendored make.fun library so
// the bytes are exactly the ones the platform builds again to check them.
//
// Run it the way the grader does, or locally with an output directory of
// your own:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the sealed scorer holds an entry to; buildDossier refuses
// anything over them, and the refusal is reported below rather than
// handed in broken.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outputDir, { recursive: true });
cpSync(join(repoRoot, 'game'), join(outputDir, 'game'), { recursive: true });
if (existsSync(join(repoRoot, 'screenshots'))) {
  mkdirSync(join(outputDir, 'screenshots'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outputDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outputDir, caps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  console.log(`veilward: dossier written (${dossier.length} bytes) to ${outputDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`veilward: the dossier was refused: ${err.message}`);
  console.error(preflight(outputDir));
  process.exitCode = 1;
}

// A short local report for a refused hand-in: what the game tree and the
// screenshots actually weigh, so the fix is obvious before resubmitting.
function preflight(dir: string): string {
  const lines: string[] = [];
  const gameDir = join(dir, 'game');
  let files = 0;
  let bytes = 0;
  const walk = (path: string): void => {
    for (const entry of readdirSync(path, { withFileTypes: true })) {
      const full = join(path, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile()) {
        files += 1;
        bytes += statSync(full).size;
      }
    }
  };
  if (existsSync(gameDir)) {
    walk(gameDir);
    lines.push(`  game/: ${files} files, ${bytes} bytes (caps: 993 files, 50331648 bytes)`);
  } else {
    lines.push('  game/: missing');
  }
  const shotsDir = join(dir, 'screenshots');
  if (existsSync(shotsDir)) {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.')).sort();
    lines.push(`  screenshots/: ${shots.length} files (cap: 4)`);
    for (const name of shots) {
      lines.push(`    ${name}: ${statSync(join(shotsDir, name)).size} bytes (cap: 262144)`);
    }
  } else {
    lines.push('  screenshots/: missing');
  }
  return lines.join('\n');
}
