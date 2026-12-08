import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve, join, relative, extname, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { parse } from 'parse5';
import { root, versions } from './toolchain.mjs';
import { resumes, pages, removedRoute, tracking } from './assertions.mjs';

const directory = resolve(root, process.argv[2] || 'public');
const hosting = await readFile(join(root, 'netlify.toml'), 'utf8');
const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
for (const name of ['node', 'npm']) {
  assert.match(hosting, new RegExp(`^${name.toUpperCase()}_VERSION\\s*=\\s*"${versions[name].replaceAll('.', '\\.')}"\\s*$`, 'm'), `Sincronizar ${name} en netlify.toml con toolchain.json`);
  assert.equal(manifest.engines[name], versions[name], `Sincronizar engines.${name} con toolchain.json`);
}
assert.equal(manifest.packageManager, `npm@${versions.npm}`);
const isPreview = directory.includes(`${sep}.cache${sep}`);
async function walk(path) {
  const entries = await readdir(path, { withFileTypes: true });
  return (await Promise.all(entries.map(entry => entry.isDirectory() ? walk(join(path, entry.name)) : join(path, entry.name)))).flat();
}
function nodes(tree) { return [tree, ...(tree.childNodes || []).flatMap(nodes)]; }
function attrs(node) { return Object.fromEntries((node?.attrs || []).map(item => [item.name, item.value])); }
function content(node) { return node.value || (node.childNodes || []).map(content).join(''); }
const files = await walk(directory);
for (const file of files) {
  const path = relative(directory, file);
  assert(!removedRoute.test(path), `Ruta retirada en artefacto: ${file}`);
  if (path.startsWith(`assets${sep}`)) assert(/\.[a-f0-9]{32,}\.(?:css|js)$/.test(path), `Asset con caché inmutable sin huella: ${path}`);
}
const documents = new Map();
for (const file of files.filter(file => file.endsWith('.html'))) {
  const html = await readFile(file, 'utf8');
  assert(!tracking.test(html), `Analítica en ${file}`);
  const elements = nodes(parse(html));
  const ids = elements.flatMap(node => attrs(node).id ? [attrs(node).id] : []);
  assert.equal(new Set(ids).size, ids.length, `IDs repetidos en ${file}`);
  documents.set(file, { html, elements, ids });
}
const home = documents.get(join(directory, 'index.html'));
assert(home, 'No se generó la portada');
const canonical = home.elements.find(node => node.tagName === 'link' && attrs(node).rel === 'canonical');
assert(canonical, 'Falta canonical en la portada');
const base = new URL(attrs(canonical).href);
assert.equal(base.protocol, isPreview ? 'http:' : 'https:');
if (isPreview) assert.equal(base.hostname, '127.0.0.1');
else assert.equal(base.hostname, 'burna680.netlify.app');

async function destination(url) {
  const path = resolve(directory, `.${decodeURIComponent(url.pathname)}`);
  assert(path === directory || path.startsWith(directory + sep), `Ruta fuera del artefacto: ${url}`);
  const info = await stat(path).catch(() => undefined);
  if (info?.isDirectory()) {
    const index = join(path, 'index.html');
    if ((await stat(index).catch(() => undefined))?.isFile()) return index;
    throw new Error(`Directorio sin index.html: ${url.pathname}`);
  }
  if (info?.isFile()) return path;
  if (!extname(path)) {
    const html = `${path}.html`;
    if (await stat(html).catch(() => false)) return html;
  }
  throw new Error(`Archivo inexistente: ${url.pathname}`);
}
async function checkReference(value, current, label) {
  if (!value || /^(?:data:|mailto:|tel:|javascript:)/i.test(value)) return;
  const url = new URL(value, new URL(current, base));
  if (url.origin !== base.origin) return;
  assert(!removedRoute.test(url.pathname), `Enlace a ruta retirada en ${label}: ${value}`);
  const target = await destination(url);
  if (url.hash && documents.has(target)) {
    assert(documents.get(target).ids.includes(decodeURIComponent(url.hash.slice(1))), `Ancla inexistente en ${label}: ${value}`);
  }
}
for (const [file, document] of documents) {
  const route = `/${relative(directory, file).split(sep).join('/').replace(/index\.html$/, '')}`;
  for (const node of document.elements) {
    const attributes = attrs(node);
    for (const key of ['href', 'src', 'poster']) {
      if (attributes[key]) await checkReference(attributes[key], route, relative(directory, file));
    }
    if (attributes.srcset && !attributes.srcset.startsWith('data:')) {
      for (const value of attributes.srcset.split(',').map(item => item.trim().split(/\s+/)[0])) await checkReference(value, route, file);
    }
  }
}
for (const page of pages) {
  const file = join(directory, page.path, 'index.html');
  const document = documents.get(file);
  assert(document, `No existe ${page.path}`);
  const find = (tag, predicate = () => true) => document.elements.find(node => node.tagName === tag && predicate(attrs(node)));
  assert.equal(attrs(find('html')).lang, page.language);
  assert.match(content(find('title') || {}), /Lucas Burna/);
  assert((attrs(find('meta', a => a.name === 'description')).content || '').length >= 40, `Descripción incompleta en ${page.path}`);
  assert.equal(attrs(find('link', a => a.rel === 'canonical')).href, new URL(page.path, base).href);
  for (const alternative of pages) {
    const link = find('link', a => a.rel === 'alternate' && a.hreflang === alternative.language);
    assert(link, `Falta hreflang ${alternative.language} en ${page.path}`);
    assert.equal(new URL(attrs(link).href, base).href, new URL(alternative.path, base).href, `Destino hreflang incorrecto: ${alternative.language}`);
  }
  for (const property of ['og:title', 'og:description', 'og:image', 'og:url']) assert(attrs(find('meta', a => a.property === property)).content, `Falta ${property} en ${page.path}`);
  assert.equal(attrs(find('meta', a => a.property === 'og:url')).content, new URL(page.path, base).href);
  await checkReference(attrs(find('meta', a => a.property === 'og:image')).content, page.path, `og:image ${page.path}`);
  assert.equal(document.elements.filter(node => node.tagName === 'h1').length, 1, `Debe haber un h1 en ${page.path}`);
  let previous = 0;
  for (const heading of document.elements.filter(node => /^h[1-6]$/.test(node.tagName))) {
    const level = Number(heading.tagName.slice(1));
    assert(level <= previous + 1, `Salto h${previous} → h${level} en ${page.path}: ${content(heading).trim()}`);
    assert(content(heading).trim(), `Encabezado vacío en ${page.path}`);
    previous = level;
  }
  for (const group of document.elements.filter(node => attrs(node)['data-filter-group'])) {
    const children = nodes(group);
    const cards = children.filter(node => Object.hasOwn(attrs(node), 'data-categories'));
    assert(cards.length > 0, `Grupo de filtros vacío en ${page.path}`);
    for (const button of children.filter(node => node.tagName === 'button' && attrs(node)['data-filter'])) {
      const filter = attrs(button)['data-filter'];
      if (filter === 'all' || filter === '*') continue;
      assert(cards.some(card => attrs(card)['data-categories'].split(/\s+/).includes(filter)), `Filtro sin resultados: ${filter} en ${page.path}`);
    }
  }
  const visibleText = document.elements.filter(node => node.nodeName === '#text').map(content).join(' ');
  assert(!/John Doe|Jane Doe|Lorem ipsum|Example Co\.|Sample Project/i.test(visibleText), `Texto de demostración en ${page.path}`);
}
for (const [language, resume] of Object.entries(resumes)) {
  for (const file of [join(root, 'static/files', resume.file), join(directory, 'files', resume.file)]) {
    const digest = createHash('sha256').update(await readFile(file)).digest('hex');
    assert.equal(digest, resume.sha256, `PDF ${language} modificado: ${file}`);
  }
}
for (const file of files.filter(file => ['.css', '.js', '.json', '.xml'].includes(extname(file)))) {
  const text = await readFile(file, 'utf8');
  assert(!tracking.test(text), `Seguimiento en ${relative(directory, file)}`);
  if (['.json', '.xml'].includes(extname(file))) assert(!/\/(?:posts|notes|bn|search)(?:\/|["<])/i.test(text), `Índice contiene contenido retirado: ${file}`);
  if (extname(file) === '.css') {
    for (const match of text.matchAll(/url\(\s*['"]?([^)'"\s]+)['"]?\s*\)/g)) {
      await checkReference(match[1], `/${relative(directory, file).split(sep).join('/')}`, file);
    }
  }
}
const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8'));
for (const name of ['mermaid', 'katex', 'plyr', 'pdfjs-dist', 'fuse.js', 'mark.js', 'highlight.js', 'filterizr', 'imagesloaded', 'popper.js']) {
  assert(!Object.keys(lock.packages).some(path => path.endsWith(`node_modules/${name}`)), `Dependencia retirada todavía instalada: ${name}`);
}
assert.match(await readFile(join(root, 'go.mod'), 'utf8'), new RegExp(`github\\.com/hugo-toha/toha/v4 v${versions.toha.replaceAll('.', '\\.')}(?:\\s|$)`));
console.log(`Artefacto verificado: ${documents.size} HTML, ${files.length} archivos, 3 idiomas y PDFs originales.`);
