import { readFile, mkdir, access } from 'node:fs/promises';
import { constants } from 'node:fs';
import { dirname, resolve, join, delimiter } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { spawnSync } from 'node:child_process';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const versions = JSON.parse(await readFile(join(root, 'toolchain.json'), 'utf8'));
export const cache = resolve(process.env.PORTFOLIO_TOOLCHAIN_CACHE || join(homedir(), '.cache', 'portfolio-toolchain'));
export const platform = process.platform;
export const architecture = process.arch;
export const tools = {
  node: { command: 'node', args: ['--version'], match: `v${versions.node}`, nested: `node-v${versions.node}-${platform}-${architecture}/bin` },
  go: { command: 'go', args: ['version'], match: `go${versions.go} `, nested: 'go/bin' },
  hugo: { command: 'hugo', args: ['version'], match: `v${versions.hugo}`, nested: '' },
  sass: { command: 'sass', args: ['--version'], match: versions.sass, nested: 'dart-sass' },
};
export const directory = name => join(cache, `${name}-${versions[name]}-${platform}-${architecture}`);
export const binaryDirectory = name => join(directory(name), tools[name].nested);
export const environment = () => ({
  ...process.env,
  PATH: [...Object.keys(tools).map(binaryDirectory), process.env.PATH].join(delimiter),
  GOCACHE: process.env.GOCACHE || join(cache, 'go-build'),
  GOPATH: process.env.GOPATH || join(cache, 'go-work'),
  GOTOOLCHAIN: 'local',
  HUGO_CACHEDIR: process.env.HUGO_CACHEDIR || join(cache, 'hugo-cache'),
});
export function run(command, args, options = {}) {
  const result = spawnSync(command, args, { cwd: root, env: environment(), stdio: 'inherit', ...options });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} ${args.join(' ')} terminó con código ${result.status}`);
  return result;
}
export function available(name) {
  const spec = tools[name];
  const result = spawnSync(spec.command, spec.args, { encoding: 'utf8', env: environment() });
  const output = `${result.stdout || ''}${result.stderr || ''}`;
  const exact = new RegExp(`${spec.match.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=\\s|$|\\+|-)`);
  if (result.status !== 0 || !exact.test(output)) return false;
  if (name === 'node') {
    const npm = spawnSync('npm', ['--version'], { encoding: 'utf8', env: environment() });
    if (npm.error && npm.error.code !== 'ENOENT') throw new Error(`No se pudo verificar npm: ${npm.error.message}`, { cause: npm.error });
    return npm.status === 0 && npm.stdout?.trim() === versions.npm;
  }
  return true;
}
export async function ensureToolchain() {
  const missing = Object.keys(tools).filter(name => !available(name));
  if (missing.length) run(process.execPath, [join(root, 'scripts/bootstrap.mjs')]);
  for (const name of Object.keys(tools)) {
    if (!available(name)) throw new Error(`Se requiere ${name} ${versions[name]}; ejecutá npm run bootstrap.`);
  }
  const npm = spawnSync('npm', ['--version'], { encoding: 'utf8', env: environment() });
  if (npm.error) throw new Error(`No se pudo ejecutar npm para verificar su versión: ${npm.error.message}`, { cause: npm.error });
  if (npm.stdout?.trim() !== versions.npm) throw new Error(`Se requiere npm ${versions.npm}, incluido en Node ${versions.node}.`);
  await mkdir(environment().HUGO_CACHEDIR, { recursive: true });
}
export async function exists(path) {
  try { await access(path, constants.F_OK); return true; } catch { return false; }
}
