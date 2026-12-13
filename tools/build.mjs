// Build a standalone Pages artifact. Only runtime files belong in dist/.
import { build, transform } from 'esbuild-wasm';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import './bundle-home.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const hash = data => createHash('sha256').update(data).digest('hex').slice(0, 12);
const target = ['chrome89', 'edge89', 'firefox108', 'safari16.4', 'ios16.4'];
rmSync('dist', { recursive: true, force: true });
for (const file of [
  '.nojekyll', 'homecraft.json', 'vendor/three/LICENSE', 'engine/assets',
  'assets/bookmark-icons', 'assets/scenes', 'assets/ui', 'assets/li.png',
  'navigation/cursors', 'navigation/icons', 'music',
]) {
  cpSync(file, 'dist/' + file, {
    recursive: true, filter: path => path === '.nojekyll' || !/(?:^|[\\/])\.|\.md$/i.test(path),
  });
}

function emit(path, content) {
  mkdirSync(dirname('dist/' + path), { recursive: true });
  writeFileSync('dist/' + path, content);
  return path + '?v=' + hash(content);
}

// Keep the full-size social logo and generate smaller assets for the browser.
// The 3D loader never needs the full homepage illustration.
const cover = sharp('assets/scenes/hero.webp');
const preview = emit('assets/scenes/loading.webp', await cover.clone()
  .resize(136).webp({ quality: 58 }).toBuffer());
const backgrounds = new Map();
for (const file of readdirSync('assets/scenes')) {
  if (!/^hero(?:-[\w-]+)?\.webp$/.test(file)) continue;
  const path = 'assets/scenes/' + file;
  const image = await sharp(path).resize({ width: 1152, withoutEnlargement: true })
    .webp({ quality: 74, effort: 5 }).toBuffer();
  backgrounds.set(path, emit(path, image));
}
const favicon = emit('assets/favicon.png', await sharp('assets/li.png')
  .resize(32, 32, { fit: 'contain', background: '#0000' }).png({ palette: true, colours: 128 }).toBuffer());

const data = new Map();
for (const name of ['data', 'portal-worlds', 'music-playlist']) {
  const path = 'navigation/' + name + '.json';
  data.set(path, emit(path, JSON.stringify(JSON.parse(read(path)))));
}

let index = read('index.html');
const map = /<script type="importmap">([\s\S]*?)<\/script>/;
const { imports } = JSON.parse(index.match(map)[1]);
const alias = Object.fromEntries(Object.entries(imports).map(([key, value]) =>
  [key.replace(/\/$/, ''), value.replace(/\/$/, '')]));

// Keep asset URLs relative to their source module after moving the JS into navigation/.
// Rewrite the JSON fetch URLs before esbuild computes each chunk's content hash.
const runtimeUrls = {
  name: 'runtime-urls',
  setup(builder) {
    builder.onLoad({ filter: /\.js$/ }, ({ path }) => {
      const source = relative(process.cwd(), path).split(sep).join('/');
      let contents = read(path);
      if (contents.includes('import.meta.url')) {
        const base = JSON.stringify('../' + source);
        contents = contents.replaceAll('import.meta.url', `new URL(${base}, import.meta.url).href`);
      }
      for (const [file, version] of data) contents = contents.replaceAll(file, version);
      return { contents };
    });
  },
};
const { metafile: { outputs } } = await build({
  entryPoints: ['navigation/home.js', 'navigation/world-entry.js', 'navigation/directory.js'],
  outdir: 'dist/navigation', entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]',
  bundle: true, splitting: true, format: 'esm', minify: true, charset: 'utf8',
  target, alias, plugins: [runtimeUrls], metafile: true,
});
function entry(source) {
  const path = Object.keys(outputs).find(path => outputs[path].entryPoint === source);
  if (!path) throw new Error('Missing entry ' + source);
  return path;
}
const url = path => path.slice('dist/'.length);
const world = entry('navigation/world-entry.js');
const preloads = new Set();
function preload(path) {
  if (preloads.has(path)) return;
  preloads.add(path);
  for (const item of outputs[path].imports) {
    if (path === world || item.kind === 'import-statement') preload(item.path);
  }
}
preload(world);
preloads.delete(world);

const styles = new Map();
for (const group of Object.keys(JSON.parse(read('navigation/home-styles.json')))) {
  const path = 'navigation/home.' + group + '.bundle.css';
  styles.set(path, emit(path, read(path)));
}
for (const path of [
  'engine/ui/loading.css', 'engine/style.css', 'navigation/world-ui.css',
  'navigation/activities.css', 'navigation/directory.css', 'navigation/scenes.css',
]) {
  let source = read(path);
  if (path === 'engine/ui/loading.css') {
    source = source.replace('assets/scenes/hero.webp', preview)
      + '\n#loading { image-rendering: pixelated } #loading .loading-preview { image-rendering: auto }';
  }
  if (path === 'engine/style.css') {
    source = source.replace('./ui/loading.css', styles.get('engine/ui/loading.css').slice('engine/'.length));
  }
  const { code } = await transform(source, { loader: 'css', minify: true, charset: 'utf8', target });
  styles.set(path, emit(path, code));
}
function page(path, html) {
  html = html.replace('rel="icon" href="assets/li.png"', 'rel="icon" href="' + favicon + '"');
  for (const [path, version] of backgrounds) html = html.replaceAll(path, version);
  const result = html.replace(/(?:engine|navigation)\/[\w./-]+\.css(?:\?v=[\w-]+)?/g, match => {
    const key = match.split('?')[0];
    if (!styles.has(key)) throw new Error('Unbuilt stylesheet ' + key);
    return styles.get(key);
  });
  writeFileSync('dist/' + path, result);
}
index = index.replace(map, '')
  .replace('navigation/world-entry.js', url(world))
  .replace(/navigation\/home\.bundle\.js\?v=\w+/, url(entry('navigation/home.js')))
  .replace(/const worldPreloads = \[[\s\S]*?\];/, 'const worldPreloads = ' + JSON.stringify([...preloads].map(url)) + ';');
// Both entry points pay for the inline startup code. Preserve top-level names used by later scripts.
const startup = index.match(/<script>([\s\S]*?)<\/script>/)[1];
const compact = await transform(startup, { loader: 'js', minify: true, charset: 'utf8', target });
index = index.replace(startup, () => compact.code);
page('index.html', index);
page('directory.html', read('directory.html').replace('navigation/directory.js', url(entry('navigation/directory.js'))));

const scripts = [world, ...preloads];
const bytes = scripts.reduce((sum, path) => sum + gzipSync(readFileSync(path)).length, 0);
console.log(`3D entry and preloads: ${scripts.length} scripts, ${bytes} bytes gzip`);
if (bytes >= 500_000) throw new Error('3D script preloads exceed 500 KB');
