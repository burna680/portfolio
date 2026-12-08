import { readFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { ensureToolchain, root, run } from './toolchain.mjs';

await ensureToolchain();
const preview = process.argv.includes('--preview');
const destination = join(root, preview ? '.cache/preview' : 'public');
const manifests = ['go.mod', 'go.sum', 'package.json', 'package-lock.json'];
const before = await Promise.all(manifests.map(path => readFile(join(root, path))));
await rm(destination, { recursive: true, force: true });
await mkdir(destination, { recursive: true });
const args = ['--environment', 'production', '--minify', '--destination', destination];
if (preview) args.push('--baseURL', `http://127.0.0.1:${process.env.PORTFOLIO_PORT || '1313'}/`);
run('hugo', args);
for (const [index, path] of manifests.entries()) {
  if (!(await readFile(join(root, path))).equals(before[index])) throw new Error(`El build modificó ${path}; las dependencias se actualizan por separado.`);
}
console.log(`Build ${preview ? 'local' : 'de producción'}: ${destination}`);
