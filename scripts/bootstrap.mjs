import { mkdir, readFile, writeFile, rm, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { versions, tools, cache, platform, architecture, directory, available, run, environment } from './toolchain.mjs';

if (!['linux', 'darwin'].includes(platform) || !['x64', 'arm64'].includes(architecture)) {
  throw new Error('Bootstrap disponible para Linux/macOS x64/arm64. En Windows, usá WSL.');
}
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
async function fetchBytes(url) {
  // curl honors system CA certificates and HTTP(S)_PROXY on corporate networks.
  const response = spawnSync('curl', ['--fail', '--silent', '--show-error', '--location', '--connect-timeout', '20', '--max-time', '180', '--retry', '2', '--retry-all-errors', '--user-agent', 'portfolio-toolchain', url], {
    env: environment(), maxBuffer: 256 * 1024 * 1024,
  });
  if (response.error) throw new Error(`No se pudo ejecutar curl: ${response.error.message}`, { cause: response.error });
  if (response.status !== 0) throw new Error(`No se pudo descargar ${url}: ${response.stderr.toString().trim()}`);
  return response.stdout;
}
async function githubChecksum(repository, tag, filename) {
  const metadata = JSON.parse(await fetchBytes(`https://api.github.com/repos/${repository}/releases/tags/${tag}`));
  const asset = metadata.assets.find(item => item.name === filename);
  if (!asset?.digest?.startsWith('sha256:')) throw new Error(`La publicación oficial no ofrece un SHA-256 para ${filename}.`);
  return asset.digest.slice(7);
}
async function downloadDetails(name) {
  const arch = architecture === 'x64' ? 'amd64' : 'arm64';
  if (name === 'node') {
    const filename = `node-v${versions.node}-${platform}-${architecture}.tar.xz`;
    const base = `https://nodejs.org/dist/v${versions.node}`;
    const checksums = (await fetchBytes(`${base}/SHASUMS256.txt`)).toString();
    const checksum = checksums.split('\n').find(line => line.trim().endsWith(` ${filename}`))?.split(/\s+/)[0];
    return { filename, url: `${base}/${filename}`, checksum };
  }
  if (name === 'go') {
    const filename = `go${versions.go}.${platform}-${arch}.tar.gz`;
    const releases = JSON.parse(await fetchBytes('https://go.dev/dl/?mode=json&include=all'));
    const release = releases.find(item => item.version === `go${versions.go}`);
    return { filename, url: `https://go.dev/dl/${filename}`, checksum: release?.files.find(item => item.filename === filename)?.sha256 };
  }
  const repository = name === 'hugo' ? 'gohugoio/hugo' : 'sass/dart-sass';
  const tag = name === 'hugo' ? `v${versions.hugo}` : versions.sass;
  const filename = name === 'hugo'
    ? `hugo_${versions.hugo}_${platform === 'darwin' ? 'darwin-universal' : `linux-${arch}`}.tar.gz`
    : `dart-sass-${versions.sass}-${platform === 'darwin' ? 'macos' : platform}-${architecture === 'arm64' ? 'arm64' : 'x64'}.tar.gz`;
  return { filename, url: `https://github.com/${repository}/releases/download/${tag}/${filename}`, checksum: await githubChecksum(repository, tag, filename) };
}
await mkdir(cache, { recursive: true });
for (const name of Object.keys(tools)) {
  if (available(name)) continue;
  const details = await downloadDetails(name);
  if (!/^[a-f0-9]{64}$/i.test(details.checksum || '')) throw new Error(`SHA-256 oficial ausente para ${details.filename}.`);
  const archive = join(cache, details.filename);
  let bytes;
  try { bytes = await readFile(archive); } catch { /* Primera descarga. */ }
  if (!bytes || sha256(bytes) !== details.checksum) {
    console.log(`Descargando ${name} ${versions[name]}…`);
    bytes = await fetchBytes(details.url);
    if (sha256(bytes) !== details.checksum) throw new Error(`SHA-256 inválido: ${details.filename}`);
    await writeFile(archive, bytes);
  }
  const staging = `${directory(name)}.tmp-${process.pid}`;
  await mkdir(staging, { recursive: true });
  run('tar', ['-xf', archive, '-C', staging]);
  await rm(directory(name), { recursive: true, force: true });
  await rename(staging, directory(name));
  if (!available(name)) throw new Error(`No se pudo verificar ${name} ${versions[name]}.`);
}
console.log(`Herramientas verificadas: ${Object.keys(tools).map(name => `${name} ${versions[name]}`).join(', ')}, npm ${versions.npm}.`);
const runAt = process.argv.indexOf('--run');
if (runAt !== -1) {
  const [command, ...args] = process.argv.slice(runAt + 1);
  if (!command) throw new Error('Falta el comando después de --run.');
  run(command, args, { env: environment() });
}
