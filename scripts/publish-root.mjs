/**
 * Publish the production build to the repository root so GitHub Pages can
 * serve the game straight from `main` / (root) — the same setup as the
 * author's other Pages projects (no CI workflow needed).
 *
 * `vite build` writes the entry to `dist/game.html` (the dev entry is
 * `game.html` so it can coexist with the built `index.html` at the root).
 * This script renames it to `dist/index.html`, then mirrors every top-level
 * build artifact of `dist/` (index.html, favicon.ico, assets/, ...) into the
 * repository root, replacing older hashed files, and writes `.nojekyll`.
 *
 * Usage: node scripts/publish-root.mjs   (also runs at the end of `npm run build`)
 */
import { cpSync, existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const dist = join(root, 'dist');
const builtEntry = join(dist, 'game.html');
const outputEntry = join(dist, 'index.html');

if (!existsSync(builtEntry)) {
  console.error('publish-root: dist/game.html not found — run `vite build` first.');
  process.exit(1);
}

// 1. The published entry is always index.html.
renameSync(builtEntry, outputEntry);

// 2. Mirror the build artifacts into the repository root. Only top-level
//    entries produced by Vite are touched, so source folders stay intact.
const entries = readdirSync(dist, { withFileTypes: true });
const copied = [];
for (const entry of entries) {
  const src = join(dist, entry.name);
  const dest = join(root, entry.name);
  rmSync(dest, { recursive: true, force: true });
  cpSync(src, dest, { recursive: true });
  copied.push(entry.isDirectory() ? `${entry.name}/` : entry.name);
}

// 3. GitHub Pages must serve hashed assets as-is, without Jekyll processing.
writeFileSync(join(root, '.nojekyll'), '');

const countFiles = (dir) =>
  readdirSync(dir, { withFileTypes: true }).reduce((sum, entry) => {
    const full = join(dir, entry.name);
    return sum + (entry.isDirectory() ? countFiles(full) : 1);
  }, 0);

// Sanity check: every local file referenced by the published entry must exist
// at the repository root (this is what GitHub Pages will serve).
const builtIndex = readFileSync(outputEntry, 'utf8');
const references = [...builtIndex.matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map((match) => match[1]);
const missing = references.filter((ref) => !existsSync(join(root, ref)));

if (missing.length) {
  console.error('publish-root: root build is missing files referenced by index.html:');
  for (const ref of missing) console.error('  -', ref);
  process.exit(1);
}

console.log(`Published build to repository root: ${copied.join(', ')} + .nojekyll`);
console.log(
  `  index.html references ${references.length} local file(s); root assets/: ${countFiles(join(root, 'assets'))} files`,
);
