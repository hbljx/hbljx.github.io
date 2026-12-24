// Run after the Pages build. Only the re-encoded images go into the artifact.
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import config from '../../home.config.js';
import worker from './src/index.js';

const output = new URL('../../dist/assets/wallpapers/', import.meta.url);
await mkdir(output, { recursive: true });

// The upstream safe-content flag alone is unreliable. Run classification locally,
// accept only confident neutral results and keep curated defaults on any error.
async function portraitFilter() {
  const tf = await import('@tensorflow/tfjs');
  const { load } = await import('nsfwjs');
  const model = await load('MobileNetV2');
  return async image => {
    const pixels = await image.clone().resize(224, 224, { fit: 'fill' })
      .toColourspace('srgb').removeAlpha().raw().toBuffer();
    const tensor = tf.tensor3d(new Uint8Array(pixels), [224, 224, 3], 'int32');
    try {
      const predictions = await model.classify(tensor);
      return predictions.some(p => p.className === 'Neutral' && p.probability >= 0.90);
    } finally {
      tensor.dispose();
    }
  };
}

async function refresh(feed, url) {
  const count = config.wallpaper.gallerySize[feed];
  if (!url) {
    console.log(`${feed}: no secret configured, keeping bundled wallpapers.`);
    return;
  }
  const filter = feed === 'beauty' ? await portraitFilter() : null;
  const seen = new Set();
  // Reuse the Worker handler locally, including its redirect/JSON handling and timeouts.
  // Do not print errors or response metadata that could contain the source URL.
  const request = new Request(`https://wallpaper.invalid/${feed}`);
  const env = { [feed.toUpperCase() + '_API_URL']: url };
  let failures = 0;
  const limit = filter ? count * 3 : count + 3;
  for (let attempt = 0; attempt < limit && seen.size < count && failures < 3; attempt++) {
    try {
      const response = await worker.fetch(request, env);
      if (!response.ok) throw new Error();
      const data = Buffer.from(await response.arrayBuffer());
      const image = sharp(data, { limitInputPixels: 64_000_000 });
      const { format, width, height } = await image.metadata();
      if (!['jpeg', 'png', 'webp', 'avif', 'heif'].includes(format) || width < 1280 || width <= height) {
        throw new Error();
      }
      if (filter && !(await filter(image))) continue;
      const bytes = await image.resize({ width: 2560, withoutEnlargement: true })
        .webp({ quality: 86 }).toBuffer();
      const hash = createHash('sha256').update(bytes).digest('hex');
      if (seen.has(hash)) continue;
      await writeFile(new URL(`${feed}-${seen.size + 1}.webp`, output), bytes);
      seen.add(hash);
      failures = 0;
    } catch {
      failures++;
    }
  }
  console.log(`${feed}: refreshed ${seen.size}/${count} wallpapers.`);
  if (seen.size < count) console.warn(`::warning::${feed}: keeping bundled wallpapers in remaining slots.`);
}

await Promise.all(['scenery', 'beauty'].map(async feed => {
  try {
    await refresh(feed, process.env[feed.toUpperCase() + '_API_URL']);
  } catch {
    console.warn(`::warning::${feed}: refresh unavailable, keeping bundled wallpapers.`);
  }
}));
