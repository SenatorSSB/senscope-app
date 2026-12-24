import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../..', import.meta.url));
const run = args => execFileSync(process.execPath, args, {
  cwd: root, stdio: 'inherit', env: { ...process.env, npm_config_offline: 'true' },
});

// Exercise the same project, native compiler and whole-set code shipped to players.
run(['node_modules/typescript/bin/tsc', '--build']);
run(['--test', 'packages/glyph-native/test/abi3-corpus.mjs']);
run(['node_modules/vitest/vitest.mjs', 'run', 'packages/glyph-native/src', 'packages/glyph-project/src']);
run(['--test', 'tools/profile/cli.test.mjs']);
