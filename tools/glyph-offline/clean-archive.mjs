import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const exec = (command, args, cwd = root) => execFileSync(command, args, { cwd, stdio: 'inherit', env: { ...process.env, npm_config_offline: 'true' } });
// A tracked snapshot is intentional: uncommitted files cannot masquerade as a packaged proof.
if (execFileSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' }).trim()) throw new Error('clean tracked archive requires a clean worktree');
const temporary = await mkdtemp(path.join(os.tmpdir(), 'senscope-glyph-offline-'));
try {
  const snapshot = path.join(temporary, 'snapshot');
  await mkdir(snapshot);
  const tar = path.join(temporary, 'snapshot.tar');
  // Git writes the complete tracked snapshot directly; artifact size must not
  // require buffering the whole archive in the Node process.
  execFileSync('git', ['archive', '--format=tar', `--output=${tar}`, 'HEAD'], { cwd: root, stdio: 'inherit' });
  execFileSync('tar', ['-xf', tar, '-C', snapshot], { stdio: 'inherit' });
  // Recreate workspace links inside the archive; a live node_modules symlink
  // would resolve @senscope packages back to the source checkout.
  exec('npm', ['ci', '--offline', '--ignore-scripts', '--audit=false', '--fund=false'], snapshot);
  exec('node', ['tools/glyph-offline/check.mjs'], snapshot);
} finally {
  await rm(temporary, { recursive: true, force: true });
}
