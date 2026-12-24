#!/usr/bin/env node
// Use the checked-out app and library sources, including when a workspace has
// stale or missing dist files. Only this fixed entry point is bundled. Profiles,
// recipes and scenarios stay data and are never loaded as JS modules.
import {fileURLToPath} from 'node:url';
import {resolve} from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const here = path => resolve(root, path);

try {
  const {build} = await import('esbuild');
  const libraries = ['glyph-native', 'glyph-project', 'glyph-protocol', 'modifier-assets', 'domain', 'dataset'];
  const protocol = ['backends', 'correspondence', 'complete-package', 'package-body'];
  const bundle = await build({
    absWorkingDir: root,
    entryPoints: ['tools/profile/commands.mjs'],
    alias: Object.fromEntries([
      ...libraries.map(name => ['@senscope/' + name, here('packages/' + name + '/src/index.ts')]),
      ...protocol.map(name => ['@senscope/glyph-protocol/' + name, here('packages/glyph-protocol/src/' + name + '.ts')]),
    ]),
    // Resolve the same fixed ?url imports as Design without a web server.
    loader: {'.css':'empty'},
    plugins:[{name:'offline-artifacts', setup(builder) {
      builder.onResolve({filter:/\.json\?url$/}, ({path, resolveDir}) => ({
        path:resolve(resolveDir, path.slice(0, -4)), namespace:'asset-path',
      }));
      builder.onLoad({filter:/.*/, namespace:'asset-path'}, ({path}) => ({contents:path, loader:'text'}));
    }}],
    logLevel: 'silent', platform: 'node', format: 'esm', bundle: true, write: false,
  });
  const url = 'data:text/javascript;base64,' + Buffer.from(bundle.outputFiles[0].contents).toString('base64');
  const {run} = await import(url);
  const result = await run(process.argv.slice(2), root);
  process.stdout.write(JSON.stringify({ok:true, ...result}) + '\n');
} catch (error) {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(JSON.stringify({ok:false, error:message, ...error.details}) + '\n');
  process.exitCode = 1;
}
