// Build a standalone Pages artifact. Only runtime files belong in dist/.
import { build, transform } from 'esbuild-wasm';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { withoutCover } from './music-stream.mjs';
import config from '../home.config.js';
import { endpoint as catalogOrigin } from '../tabos-nav/src/data/music-catalog.js';
import './bundle-home.mjs';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = path => readFileSync(path, 'utf8').replaceAll('\r\n', '\n');
const hash = data => createHash('sha256').update(data).digest('hex').slice(0, 12);
const target = ['chrome89', 'edge89', 'firefox108', 'safari16.4', 'ios16.4'];
if (config.music?.endpoint && !catalogOrigin) {
  throw new Error('music.endpoint must be the public HTTPS Worker origin, without a path, key or query.');
}
if (/chksz_[\w-]{16,}/i.test(read('home.config.js'))) {
  throw new Error('Remove the music key from public configuration and rotate it before deploying.');
}
rmSync('dist', { recursive: true, force: true });
for (const file of [
  '.nojekyll', 'homecraft.json', 'vendor/three/LICENSE', 'engine/assets',
  'assets/bookmark-icons', 'assets/scenes', 'assets/ui', 'assets/li.png', 'assets/wallpapers',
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

// Preserve all original recordings and tags in the repository.
for (const file of readdirSync('music')) {
  if (!/\.mp3$/i.test(file)) continue;
  const path = 'music/' + file;
  const original = readFileSync(path);
  const stream = withoutCover(original);
  if (stream !== original) emit(path, stream);
}

// Keep the full-size social logo and generate smaller assets for the browser.
// The 3D loader never needs the full homepage illustration.
const cover = sharp('assets/scenes/hero.webp');
const preview = emit('assets/scenes/loading.webp', await cover.clone()
  .resize(112).webp({ quality: 58 }).toBuffer());
const backgrounds = new Map();
for (const file of readdirSync('assets/scenes')) {
  // Keep the original 1152/1280px posters already copied above. They are
  // requested only as a fallback and often occupy more than 768 CSS pixels.
  if (!file.endsWith('.webp') || file === 'brand.webp' || file.startsWith('search-')) continue;
  const hero = /^hero(?:-[\w-]+)?\.webp$/.test(file);
  const path = 'assets/scenes/' + file;
  const image = await sharp(path).resize({ width: 1152, withoutEnlargement: true })
    .webp({ quality: hero ? 74 : 80, effort: 5 }).toBuffer();
  const version = emit(path, image);
  if (hero) backgrounds.set(path, version);
}
// Icons are drawn at 20–32 CSS pixels. Keep enough detail for high-DPI screens.
for (const file of readdirSync('assets/bookmark-icons')) {
  if (!file.endsWith('.webp')) continue;
  const path = 'assets/bookmark-icons/' + file;
  emit(path, await sharp(path).resize({ width: 80, withoutEnlargement: true })
    .webp({ quality: 86, effort: 5 }).toBuffer());
}
for (const file of readdirSync('assets/wallpapers')) {
  if (!file.endsWith('.webp')) continue;
  const path = 'assets/wallpapers/' + file;
  emit(path, await sharp(path).resize({ width: 1920, withoutEnlargement: true })
    .webp({ quality: 76, effort: 5 }).toBuffer());
}
const favicon = emit('assets/favicon.png', await sharp('assets/li.png')
  .resize(32, 32, { fit: 'contain', background: '#0000' }).png({ palette: true, colours: 128 }).toBuffer());

const data = new Map();
for (const name of ['data', 'business-sources', 'portal-worlds', 'music-playlist']) {
  const path = 'navigation/' + name + '.json';
  data.set(path, emit(path, JSON.stringify(JSON.parse(read(path)))));
}

// Build standalone TabOS liquid-glass desktop assets into dist/tabos-nav/.
{
  const desktopHtml = read('tabos-nav/index.html');
  const tabosCssSource = [...desktopHtml.matchAll(/<link rel="stylesheet" href="\.\/([^"]+)" \/>/g)]
    .map(([, path]) => read('tabos-nav/' + path)).join('\n');
  const { code: minTabosCss } = await transform(tabosCssSource, { loader: 'css', minify: true, charset: 'utf8', target });
  const tabosCssUrl = './' + emit('tabos-nav/tabos.bundle.css', minTabosCss).slice('tabos-nav/'.length);

  const hash8 = content => createHash('sha256').update(content).digest('hex').slice(0, 8).toUpperCase();
  const { code: minLunar } = await transform(read('tabos-nav/vendor/lunar.js'), { loader: 'js', minify: true, charset: 'utf8', target });
  const lunarFile = `vendor/lunar-${hash8(minLunar)}.js`;
  emit('tabos-nav/' + lunarFile, minLunar);

  const leafletSrc = read('tabos-nav/vendor/leaflet.js');
  const leafletFile = `vendor/leaflet-${hash8(leafletSrc)}.js`;
  emit('tabos-nav/' + leafletFile, leafletSrc);

  const { code: minLeafletCss } = await transform(read('tabos-nav/vendor/leaflet.css'), { loader: 'css', minify: true, charset: 'utf8', target });
  const leafletCssUrl = './' + emit('tabos-nav/vendor/leaflet.css', minLeafletCss).slice('tabos-nav/'.length);

  const tabosJs = await build({
    entryPoints: ['tabos-nav/src/main.js'],
    outdir: 'dist/tabos-nav',
    entryNames: '[name]-[hash]',
    chunkNames: 'chunks/[name]-[hash]',
    bundle: true,
    splitting: true,
    format: 'esm',
    minify: true,
    charset: 'utf8',
    target,
    metafile: true,
  });
  const tabosEntryOut = Object.keys(tabosJs.metafile.outputs)
    .find(path => tabosJs.metafile.outputs[path].entryPoint === 'tabos-nav/src/main.js');
  const tabosMain = tabosEntryOut.slice('dist/tabos-nav/'.length);
  const tabosPreloadSet = new Set();
  (function collectTabosStatic(outPath) {
    for (const imp of tabosJs.metafile.outputs[outPath]?.imports || []) {
      if (imp.kind === 'import-statement' && !tabosPreloadSet.has(imp.path)) {
        tabosPreloadSet.add(imp.path);
        collectTabosStatic(imp.path);
      }
    }
  })(tabosEntryOut);
  const tabosPreloadTags = [...tabosPreloadSet]
    .map(p => `<link rel="modulepreload" href="./${p.slice('dist/tabos-nav/'.length)}" />`)
    .join('\n  ');

  const tabosHtml = desktopHtml
    .replace(/(?:\s*<link rel="stylesheet" href="\.\/[^"]+" \/>)+/, `\n  <link rel="stylesheet" href="${tabosCssUrl}" />${tabosPreloadTags ? '\n  ' + tabosPreloadTags : ''}`)
    .replace('./vendor/lunar.js', './' + lunarFile)
    .replace('./vendor/leaflet.js', './' + leafletFile)
    .replace('./vendor/leaflet.css', leafletCssUrl)
    .replace('./src/main.js', './' + tabosMain);
  data.set('tabos-nav/index.html', emit('tabos-nav/index.html', tabosHtml));
}

let index = read('index.html');
// The 3D entry shares index.html but never uses the flat homepage's profile
// or footer. Ship them with the existing home entry, without another request.
const profile = index.match(/<section id="about-us"[\s\S]*?<\/footer>/)?.[0];
if (!profile) throw new Error('Missing homepage profile or footer');
index = index.replace(profile, '<noscript><a id="about-us" href="about.html">关于 Li+</a></noscript>');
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
      // esbuild treats embedded GLSL as text. Drop whole comment lines in
      // marked shader literals, keeping newlines for compiler diagnostics.
      contents = contents.replace(/\/\* glsl \*\/\s*`[^`]*`/g,
        shader => shader.replace(/^[ \t]*\/\/.*$/gm, ''));
      if (source === 'navigation/flat-home.js') {
        contents = `document.getElementById('back-to-top').insertAdjacentHTML('beforebegin', ${JSON.stringify(profile)});\n` + contents;
      }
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
const home = entry('navigation/home.js');
function dependencies(root) {
  const files = new Set();
  function visit(path) {
    if (files.has(path)) return;
    files.add(path);
    for (const item of outputs[path].imports) {
      // The world entry starts its loader and engine via dynamic import.
      // Home decorations, on the other hand, should stay on demand.
      if (path === world || item.kind === 'import-statement') visit(item.path);
    }
  }
  visit(root);
  files.delete(root);
  return [...files];
}
const preloads = dependencies(world);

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
  .replaceAll('tabos-nav/index.html', data.get('tabos-nav/index.html'))
  .replace('navigation/world-entry.js', url(world))
  .replace(/navigation\/home\.bundle\.js\?v=\w+/, url(home))
  .replace(/const worldPreloads = \[[\s\S]*?\];/, 'const worldPreloads = ' + JSON.stringify(preloads.map(url)) + ';')
  .replace('if (isWorld) modules.push(...worldPreloads);',
    'modules.push(...(isWorld ? worldPreloads : ' + JSON.stringify(dependencies(home).map(url)) + '));');
// Both entry points pay for the inline startup code. Preserve top-level names used by later scripts.
const startup = index.match(/<script>([\s\S]*?)<\/script>/)[1];
const compact = await transform(startup, { loader: 'js', minify: true, charset: 'utf8', target });
index = index.replace(startup, () => compact.code);
page('index.html', index);
// Keep the original text and links accessible without JavaScript.
page('about.html', `<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>关于 Li+</title>
<style>body{max-width:42em;margin:auto;padding:1.5em;font:18px/1.8 system-ui}
.about-homestead,.about-countdown,button{display:none}img,svg{vertical-align:middle}
details span{margin-right:1em}</style><body id="home"><a href="./">返回首页</a>${profile}</body></html>`);
page('directory.html', read('directory.html').replace('navigation/directory.js', url(entry('navigation/directory.js'))));

const scripts = [world, ...preloads];
const bytes = scripts.reduce((sum, path) => sum + gzipSync(readFileSync(path)).length, 0);
console.log(`3D entry and preloads: ${scripts.length} scripts, ${bytes} bytes gzip`);
if (bytes >= 500_000) throw new Error('3D script preloads exceed 500 KB');
