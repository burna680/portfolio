import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve, extname, sep } from 'node:path';
import { gzipSync } from 'node:zlib';
import { limits } from './assertions.mjs';

const text = new Set(['.html', '.css', '.js', '.json', '.svg', '.txt', '.xml']);
export async function checkBudgets({ directory, resources, inlineScripts }) {
  let total = 0;
  let javascript = 0;
  const measured = [];
  const root = resolve(directory);
  for (const pathname of [...new Set(resources)].sort()) {
    // Voluntary PDF downloads use a separate request client and never enter this
    // list. An accidentally embedded PDF must still count toward the page weight.
    if (/\.map$/i.test(pathname)) continue;
    let file = resolve(root, `.${decodeURIComponent(pathname)}`);
    assert(file === root || file.startsWith(root + sep));
    if (pathname.endsWith('/')) file = resolve(file, 'index.html');
    const bytes = await readFile(file);
    const suffix = extname(file);
    const size = text.has(suffix) ? gzipSync(bytes, { level: 9 }).length : bytes.length;
    total += size;
    if (suffix === '.js') javascript += size;
    measured.push({ path: pathname, bytes: size });
  }
  // Inline scripts already contribute to the HTML total; count them only in the JS budget.
  javascript += inlineScripts.filter(Boolean).reduce((sum, script) => sum + gzipSync(script, { level: 9 }).length, 0);
  const report = { javascript, total, limits, resources: measured };
  assert(javascript <= limits.javascript, `JavaScript ${javascript} bytes gzip > ${limits.javascript}`);
  assert(total <= limits.home, `Home ${total} bytes > ${limits.home}`);
  return report;
}
