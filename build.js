// Elvosson – generátor statického webu.
// Projde photos/<série>/, zmenší fotky pro web a vyrobí HTML do dist/.
// Spuštění: npm run build   (nebo npm run dev = build + náhled na http://localhost:4173)

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import exifReader from 'exif-reader';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const P = (...a) => path.join(ROOT, ...a);
const DIST = P('dist');
const WIDTHS = [800, 1600, 2400];          // velikosti, které se generují
const IMG = /\.(jpe?g|png|webp|tiff?)$/i;  // jaké soubory se berou jako fotky

const site = JSON.parse(await fs.readFile(P('content/site.json'), 'utf8'));
const series = JSON.parse(await fs.readFile(P('content/series.json'), 'utf8'));

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slug = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'photo';

// ---------- fotky ----------
const cacheFile = P('.cache/photos.json');
let cache = {};
try { cache = JSON.parse(await fs.readFile(cacheFile, 'utf8')); } catch {}
const nextCache = {};
const produced = new Set();
const exists = f => fs.access(f).then(() => true, () => false);
let encoded = 0;

// datum na webu: "month" = March 2027, "day" = 14 March 2027, "year" = 2027, "none" = bez data
function fmtDate(d) {
  if (!d || site.dateFormat === 'none') return '';
  const y = +d.slice(0, 4), m = +d.slice(4, 6) || 0, day = +d.slice(6, 8) || 0;
  if (!y) return '';
  const f = site.dateFormat || 'month';
  if (f === 'year' || !m) return String(y);
  const o = { year: 'numeric', month: 'long', timeZone: 'UTC' };
  if (f === 'day' && day) o.day = 'numeric';
  return new Date(Date.UTC(y, m - 1, day || 1)).toLocaleDateString('en-GB', o);
}

async function photo(s, file) {
  const src = P('photos', s.slug, file);
  const st = await fs.stat(src);
  const key = `${s.slug}/${file}`;
  const base = slug(path.parse(file).name);
  let info = cache[key];
  const changed = !info || info.mtime !== st.mtimeMs || info.size !== st.size;
  if (changed || info.v !== 3) {
    const meta = await sharp(src).metadata();
    const turned = (meta.orientation ?? 1) >= 5;
    // datum pořízení z EXIFu (DateTimeOriginal), jako text RRRRMMDDhhmmss
    let ex = {};
    try { ex = meta.exif ? exifReader(meta.exif) : {}; } catch {}
    const d = ex.Photo?.DateTimeOriginal || ex.Image?.DateTime;
    const date = d instanceof Date && !isNaN(d) ? d.toISOString().replace(/\D/g, '').slice(0, 14) : '';
    // místo a text z darktable / Lightroomu: Title (dc:title) = místo, Description (dc:description) = text
    const xmp = meta.xmp?.toString('utf8') || '';
    const tag = t => {
      const m = xmp.match(new RegExp(`<dc:${t}>[\\s\\S]*?<rdf:li[^>]*>([\\s\\S]*?)</rdf:li>`));
      return m ? m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, '&').trim() : '';
    };
    const lq = await sharp(src).rotate().resize(24).webp({ quality: 35 }).toBuffer();
    info = {
      v: 3,
      place: tag('title'),
      text: tag('description'),
      date,
      mtime: st.mtimeMs, size: st.size,
      w: turned ? meta.height : meta.width,
      h: turned ? meta.width : meta.height,
      lqip: 'data:image/webp;base64,' + lq.toString('base64'),
    };
  }
  nextCache[key] = info;

  const ws = WIDTHS.filter(w => w <= info.w);
  if (info.w < WIDTHS.at(-1)) ws.push(info.w);
  const dir = P('dist/img', s.slug);
  await fs.mkdir(dir, { recursive: true });
  for (const w of new Set(ws)) {
    for (const fmt of ['webp', 'jpg']) {
      const out = path.join(dir, `${base}-${w}.${fmt}`);
      produced.add(out);
      if (!changed && await exists(out)) continue;
      const img = sharp(src).rotate().resize({ width: w, withoutEnlargement: true });
      await (fmt === 'webp' ? img.webp({ quality: 80 }) : img.jpeg({ quality: 82, mozjpeg: true, progressive: true })).toFile(out);
      encoded++;
    }
  }
  // captions.txt má přednost před údaji z fotky
  const c = s.captions[file] || {};
  const place = c.place ?? info.place, text = c.text ?? info.text;
  const date = c.date ? c.date.replace(/\D/g, '') : info.date;
  const meta = [place, fmtDate(date)].filter(Boolean).join(' · ');
  return { ...info, place, text, date, meta, series: s.slug, file, base, ws: [...new Set(ws)], alt: [text, place].filter(Boolean).join(' — ') || s.title };
}

const bySeries = {};
for (const s of series) {
  const dir = P('photos', s.slug);
  await fs.mkdir(dir, { recursive: true });
  const files = (await fs.readdir(dir)).filter(f => IMG.test(f));
  // popisky: photos/<série>/captions.txt, řádky ve tvaru  soubor.jpg: místo | myšlenka | datum
  s.captions = {};
  for (const l of (await fs.readFile(path.join(dir, 'captions.txt'), 'utf8').catch(() => '')).split(/\r?\n/)) {
    const m = l.match(/^\s*([^#:][^:]*?)\s*:\s*(.*?)\s*$/);
    if (!m) continue;
    const [place, text, date] = m[2].split('|').map(x => x.trim());
    s.captions[m[1]] = { place: place ?? '', text: text ?? '', ...(date ? { date } : {}) };
  }
  const list = [];
  for (const f of files) {
    process.stdout.write(`\r  ${s.slug}: ${list.length + 1}/${files.length}   `);
    list.push(await photo(s, f));
  }
  const byName = (a, b) => a.file.localeCompare(b.file, undefined, { numeric: true });
  list.sort(site.order === 'name' ? byName : (a, b) => (a.date || '9').localeCompare(b.date || '9') || byName(a, b));
  bySeries[s.slug] = list;
  console.log(`\r  ${s.title}: ${list.length} fotek          `);
}

// smazat zmenšeniny fotek, které už ve složkách nejsou
for (const s of series) {
  const dir = P('dist/img', s.slug);
  for (const f of await fs.readdir(dir).catch(() => [])) {
    if (!produced.has(path.join(dir, f))) await fs.rm(path.join(dir, f));
  }
}
await fs.mkdir(P('.cache'), { recursive: true });
await fs.writeFile(cacheFile, JSON.stringify(nextCache));

const find = ref => {
  const [sl, ...rest] = ref.split('/');
  return bySeries[sl]?.find(p => p.file === rest.join('/'));
};

// výběr
const selRefs = (await fs.readFile(P('content/selection.txt'), 'utf8').catch(() => ''))
  .split(/\r?\n/).map(l => l.trim()).filter(l => l && !l.startsWith('#'));
let selection = selRefs.map(r => find(r) || (console.warn(`  ! selection.txt: „${r}“ nenalezeno`), null)).filter(Boolean);
if (!selection.length) selection = series.flatMap(s => bySeries[s.slug].slice(0, 2));

const hero = (site.hero && find(site.hero)) || selection[0];
const cover = s => (s.cover && find(`${s.slug}/${s.cover}`)) || bySeries[s.slug][0];

// ---------- HTML ----------
function pic(p, pre, sizes, eager = false) {
  const set = fmt => p.ws.map(w => `${pre}img/${p.series}/${p.base}-${w}.${fmt} ${w}w`).join(', ');
  const mid = p.ws[Math.min(1, p.ws.length - 1)];
  return `<picture><source type="image/webp" srcset="${set('webp')}" sizes="${sizes}"><img src="${pre}img/${p.series}/${p.base}-${mid}.jpg" srcset="${set('jpg')}" sizes="${sizes}" width="${p.w}" height="${p.h}" alt="${esc(p.alt)}" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" style="background-image:url(${p.lqip})"></picture>`;
}

function gallery(list, pre) {
  if (!list.length) return `<p class="empty">Photographs are on their way.</p>`;
  return `<div class="g" data-gallery>${list.map((p, k) => {
    const r = p.w / p.h, big = p.ws.at(-1);
    return `<a class="ph" href="${pre}img/${p.series}/${p.base}-${big}.jpg" data-webp="${pre}img/${p.series}/${p.base}-${big}.webp" style="--r:${r.toFixed(4)};--i:${k % 4}"${p.meta ? ` data-meta="${esc(p.meta)}"` : ''}${p.text ? ` data-text="${esc(p.text)}"` : ''}>${pic(p, pre, `(max-width: 700px) ${r > 1.2 ? 100 : 50}vw, ${Math.round(r * 460)}px`)}${p.meta || p.text ? `<span class="cap">${p.text ? `<span class="t">${esc(p.text)}</span>` : ''}${p.meta ? `<span class="m">${esc(p.meta)}</span>` : ''}</span>` : ''}</a>`;
  }).join('')}</div>`;
}

const ig = site.instagram ? `https://www.instagram.com/${encodeURIComponent(site.instagram)}/` : '';
const year = new Date().getFullYear();

function page({ title, desc, pre, body, img }) {
  const abs = site.url ? site.url.replace(/\/?$/, '/') : '';
  const ogImg = abs && img ? `\n<meta property="og:image" content="${abs}img/${img.series}/${img.base}-${img.ws[Math.min(1, img.ws.length - 1)]}.jpg">` : '';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">${ogImg}
<meta name="theme-color" content="#0d0c0b">
<link rel="icon" href="${pre}assets/favicon.svg" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;1,400&family=Inter:wght@300;400&display=swap">
<link rel="stylesheet" href="${pre}assets/style.css">
<script>document.documentElement.classList.add('js')</script>
</head>
<body>
${body}
<footer class="foot">
  <span>© ${esc(site.title)}${site.since ? ` · since ${esc(site.since)}` : ` ${year}`}${site.camera ? ` · ${esc(site.camera).replace(/ /g, "&nbsp;")}` : ''}${site.process ? ` · ${esc(site.process).replace(/ /g, "&nbsp;")}` : ''}</span>
  ${ig ? `<a href="${ig}" rel="noopener">Instagram @${esc(site.instagram)}</a>` : ''}
</footer>
<script src="${pre}assets/site.js" defer></script>
</body>
</html>
`;
}

const nav = (pre, links) => `<nav class="nav"><a class="mark" href="${pre || './'}">${esc(site.title)}</a><ul>${links}</ul></nav>`;

// úvodní stránka
const home = page({
  title: site.subtitle ? `${site.title} – ${site.subtitle}` : site.title,
  desc: [].concat(site.intro, site.statement).filter(Boolean).join(' '),
  pre: '',
  img: hero,
  body: `${nav('', `<li><a href="#selection">Selection</a></li><li><a href="#series">Series</a></li><li><a href="#about">About</a></li>`)}
<header class="hero">
  ${hero ? pic(hero, '', '100vw', true) : ''}
  <div class="hero-txt">
    <h1>${esc(site.title)}</h1>
    ${site.intro ? `<p>${[].concat(site.intro).map(esc).join('<br>')}</p>` : ''}
  </div>
</header>
<main>
<section id="selection" class="wrap">
  <div class="head reveal"><h2>Selection</h2><p>${selection.length} frames</p></div>
  ${gallery(selection, '')}
</section>
<section id="series" class="series">
  <div class="head reveal"><h2>Series</h2>${site.seriesLine ? `<p>${esc(site.seriesLine)}</p>` : ''}</div>
${series.map((s, i) => {
    const c = cover(s), n = bySeries[s.slug].length;
    return `  <a class="serie reveal${i % 2 ? ' flip' : ''}" href="${s.slug}/">
    <div class="cover">${c ? pic(c, '', '(max-width: 800px) 100vw, 64vw') : ''}</div>
    <div class="st"><h3>${esc(s.title)}</h3><p>${esc(s.line)}</p><span class="more">${n ? `${n} ${n === 1 ? 'frame' : 'frames'}` : 'Coming soon'} →</span></div>
  </a>`;
  }).join('\n')}
</section>
<section id="about" class="about wrap">
  <p class="words">${[].concat(site.statement || []).map(line => `<span class="l">${line.split(/\s+/).filter(Boolean).reduce((ws, w, i, all) => (i === all.length - 1 && ws.length ? ws.push(ws.pop() + '\u00a0' + w) : ws.push(w), ws), []).map(w => `<span>${esc(w)}</span>`).join(' ')}</span>`).join(' ')}</p>
  ${site.facts?.length ? `<ul class="facts reveal">${site.facts.map(f => `<li>${esc(f)}</li>`).join('')}</ul>` : ''}
</section>
</main>`,
});
await fs.mkdir(DIST, { recursive: true });
await fs.writeFile(path.join(DIST, 'index.html'), home);

// stránky sérií
for (const [i, s] of series.entries()) {
  const list = bySeries[s.slug];
  const prev = series[(i - 1 + series.length) % series.length], next = series[(i + 1) % series.length];
  const html = page({
    title: `${s.title} – ${site.title}`,
    desc: s.line,
    pre: '../',
    img: cover(s),
    body: `${nav('../', series.map(x => `<li><a href="../${x.slug}/"${x === s ? ' aria-current="page"' : ''}>${esc(x.title)}</a></li>`).join(''))}
<main class="wrap sp">
  <header class="sh"><h1>${esc(s.title)}</h1><p>${esc(s.line)}</p></header>
  ${gallery(list, '../')}
  <div class="pn">
    <a href="../${prev.slug}/"><small>Previous</small>${esc(prev.title)}</a>
    <a href="../${next.slug}/"><small>Next</small>${esc(next.title)}</a>
  </div>
</main>`,
  });
  await fs.mkdir(path.join(DIST, s.slug), { recursive: true });
  await fs.writeFile(path.join(DIST, s.slug, 'index.html'), html);
}

// statické soubory
await fs.mkdir(path.join(DIST, 'assets'), { recursive: true });
for (const f of await fs.readdir(P('src'))) await fs.copyFile(P('src', f), path.join(DIST, 'assets', f));
await fs.writeFile(path.join(DIST, '.nojekyll'), '');
if (site.domain) await fs.writeFile(path.join(DIST, 'CNAME'), site.domain + '\n');

const total = Object.values(bySeries).reduce((a, l) => a + l.length, 0);
console.log(`Hotovo: ${total} fotek, ${encoded} nově zmenšených souborů → dist/`);
