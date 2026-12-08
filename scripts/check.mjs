import { join } from 'node:path';
import { ensureToolchain, run, root } from './toolchain.mjs';
await ensureToolchain();
run('node', ['scripts/build.mjs']);
run('node', ['scripts/check-artifact.mjs', 'public']);
run('node', ['scripts/build.mjs', '--preview']);
run('node', ['scripts/check-artifact.mjs', '.cache/preview']);
run('node', [join(root, 'node_modules/@playwright/test/cli.js'), 'test']);
