import { run, root } from './toolchain.mjs';
import { join } from 'node:path';
import { serve } from './serve.mjs';
run(process.execPath, [join(root, 'scripts/build.mjs'), '--preview']);
const server = await serve(join(root, '.cache/preview'));
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => server.close(() => process.exit(0)));
