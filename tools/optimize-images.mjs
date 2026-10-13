// Resizes and recompresses photos in place (CI only — see deploy.yml).
// Keeps each file's name and format, so the paths saved by the CMS still work.
//   node tools/optimize-images.mjs images/uploads
import { readdir, stat, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import sharp from 'sharp';

const MAX_W = 1800;
const dir = process.argv[2] || 'images/uploads';

async function* walk(d) {
  for (const e of await readdir(d, { withFileTypes: true })) {
    const p = join(d, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

let saved = 0, count = 0;
for await (const file of walk(dir)) {
  const ext = extname(file).toLowerCase();
  if (!['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) continue;
  try {
    const before = (await stat(file)).size;
    let img = sharp(file, { failOn: 'none' }).rotate(); // apply EXIF orientation from phones
    const meta = await img.metadata();
    if ((meta.width || 0) > MAX_W) img = img.resize({ width: MAX_W, withoutEnlargement: true });
    img = ext === '.png' ? img.png({ compressionLevel: 9, palette: true })
        : ext === '.webp' ? img.webp({ quality: 78 })
        : img.jpeg({ quality: 78, mozjpeg: true });
    const out = await img.toBuffer();
    if (out.length < before) { await writeFile(file, out); saved += before - out.length; count++; }
  } catch (e) {
    console.warn(`skip ${file}: ${e.message}`);
  }
}
console.log(`optimised ${count} images, saved ${(saved / 1048576).toFixed(1)} MB`);
