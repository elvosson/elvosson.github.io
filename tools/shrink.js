// Zmenší příliš velké fotky ve složce photos/ na delší stranu 3000 px (EXIF zůstane).
// Originály z X100VI mají ~40 Mpx; na web stačí 3000 px a repozitář zůstane malý.
// POZOR: přepisuje soubory na místě – originály si nech jinde (v Lightroomu, na disku).
// Spuštění: npm run shrink
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX = 3000;
let n = 0;
for (const dir of await fs.readdir(path.join(ROOT, 'photos'))) {
  const d = path.join(ROOT, 'photos', dir);
  if (!(await fs.stat(d)).isDirectory()) continue;
  for (const f of (await fs.readdir(d)).filter(f => /\.jpe?g$/i.test(f))) {
    const file = path.join(d, f);
    const m = await sharp(file).metadata();
    if (Math.max(m.width, m.height) <= MAX) continue;
    const buf = await sharp(file).rotate().resize({ width: MAX, height: MAX, fit: 'inside' })
      .keepExif().withIccProfile('srgb').jpeg({ quality: 90, mozjpeg: true }).toBuffer();
    await fs.writeFile(file, buf);
    console.log(`  ${dir}/${f}: ${m.width}×${m.height} → max ${MAX}px`);
    n++;
  }
}
console.log(n ? `Zmenšeno ${n} fotek.` : 'Všechny fotky už mají vhodnou velikost.');
