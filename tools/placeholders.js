// Vyrobí zástupné „fotky“ (placeholder-XX.jpg) v náladě každé série.
// Až budeš mít vlastní fotky, soubory placeholder-*.jpg prostě smaž.
// Spuštění: npm run placeholders

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const rng = seed => () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

const ridge = (w, h, y0, amp, r, rough = 0.5) => {
  let y = y0, d = 'M0 ' + h;
  for (let x = 0; x <= w; x += w / 48) { y += (r() - 0.5) * amp * rough; y = y * 0.85 + y0 * 0.15 + (r() - 0.5) * amp * 0.3; d += ` L${x.toFixed(0)} ${y.toFixed(0)}`; }
  return d + ` L${w} ${h} Z`;
};
const vignette = `<radialGradient id="v" cx=".5" cy=".5" r=".75"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".65"/></radialGradient>`;

const scenes = {
  // noc, prázdné ulice, umělé světlo, kontrast
  'the-lost-days'(w, h, r) {
    const hz = h * (0.6 + r() * 0.12);
    let s = `<defs>${vignette}<linearGradient id="bg" x2="0" y2="1"><stop offset="0" stop-color="#050608"/><stop offset=".8" stop-color="#12141a"/></linearGradient>
<radialGradient id="l"><stop offset="0" stop-color="#ffe2b0"/><stop offset=".06" stop-color="#f2a85c" stop-opacity=".95"/><stop offset=".35" stop-color="#8c5a2e" stop-opacity=".3"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<radialGradient id="t"><stop offset="0" stop-color="#9cc0c4" stop-opacity=".7"/><stop offset=".4" stop-color="#355258" stop-opacity=".25"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
<filter id="b"><feGaussianBlur stdDeviation="${w / 120}"/></filter></defs>
<rect width="100%" height="100%" fill="url(#bg)"/>`;
    for (let x = -10; x < w;) {
      const bw = w * (0.07 + r() * 0.16), bh = h * (0.18 + r() * 0.5);
      s += `<rect x="${x}" y="${hz - bh}" width="${bw}" height="${bh + 2}" fill="#030304"/>`;
      for (let k = 0, n = r() * 7; k < n; k++)
        s += `<rect x="${x + r() * (bw - w * 0.02)}" y="${hz - bh + r() * (bh - h * 0.03)}" width="${w * 0.009}" height="${w * 0.013}" fill="#d0a060" opacity="${0.25 + r() * 0.6}"/>`;
      x += bw + r() * w * 0.01;
    }
    s += `<rect y="${hz}" width="${w}" height="${h - hz}" fill="#0a0b0d"/>`;
    for (let k = 0, n = 2 + Math.floor(r() * 3); k < n; k++) {
      const lx = w * (0.08 + r() * 0.84), ly = hz - h * (0.12 + r() * 0.2), R = w * (0.1 + r() * 0.14), g = r() < 0.25 ? 't' : 'l';
      s += `<line x1="${lx}" y1="${ly}" x2="${lx}" y2="${hz}" stroke="#020203" stroke-width="${w * 0.004}"/>`;
      s += `<circle cx="${lx}" cy="${ly}" r="${R}" fill="url(#${g})"/>`;
      s += `<ellipse cx="${lx}" cy="${hz + (hz - ly) * 0.7}" rx="${R * 0.18}" ry="${R * 0.9}" fill="url(#${g})" opacity=".45" filter="url(#b)"/>`;
    }
    return s;
  },
  // ticho, světlo z okna, obyčejné věci
  'the-silence'(w, h, r) {
    const tx = h * (0.66 + r() * 0.1), bx = w * (0.15 + r() * 0.4);
    let s = `<defs>${vignette}<linearGradient id="bg" x2="1" y2="1"><stop offset="0" stop-color="#2a2520"/><stop offset="1" stop-color="#14110e"/></linearGradient>
<filter id="b"><feGaussianBlur stdDeviation="${w / 70}"/></filter><filter id="s"><feGaussianBlur stdDeviation="${w / 400}"/></filter></defs>
<rect width="100%" height="100%" fill="url(#bg)"/>
<polygon points="${bx},${h * 0.08} ${bx + w * 0.3},${h * 0.04} ${bx + w * 0.42},${tx} ${bx + w * 0.06},${tx}" fill="#e6d2ab" opacity=".55" filter="url(#b)"/>
<g stroke="#1d1915" stroke-width="${w * 0.012}" opacity=".7" filter="url(#s)"><line x1="${bx + w * 0.17}" y1="${h * 0.05}" x2="${bx + w * 0.25}" y2="${tx}"/><line x1="${bx + w * 0.02}" y1="${h * 0.35}" x2="${bx + w * 0.36}" y2="${h * 0.33}"/></g>
<rect y="${tx}" width="${w}" height="${h - tx}" fill="#100d0b"/>
<polygon points="${bx + w * 0.04},${tx} ${bx + w * 0.44},${tx} ${bx + w * 0.6},${h} ${bx},${h}" fill="#d6bf96" opacity=".18" filter="url(#b)"/>`;
    for (let k = 0, n = 1 + Math.floor(r() * 3); k < n; k++) {
      const ox = bx + w * (0.05 + r() * 0.3), ow = w * (0.04 + r() * 0.05), oh = ow * (0.8 + r() * 1.6);
      s += `<rect x="${ox}" y="${tx - oh}" width="${ow}" height="${oh}" rx="${ow * 0.12}" fill="#0c0a08" filter="url(#s)"/>`;
      s += `<rect x="${ox + ow * 0.62}" y="${tx - oh}" width="${ow * 0.18}" height="${oh}" fill="#f0dcb4" opacity=".35" filter="url(#s)"/>`;
    }
    return s;
  },
  // ranní světlo, rozbřesk, cesty
  'the-return'(w, h, r) {
    const hz = h * (0.55 + r() * 0.12), sx = w * (0.2 + r() * 0.6);
    let s = `<defs>${vignette}<linearGradient id="bg" x2="0" y2="1"><stop offset="0" stop-color="#1c2330"/><stop offset=".45" stop-color="#5f5c68"/><stop offset=".8" stop-color="#c99a72"/><stop offset="1" stop-color="#e2b585"/></linearGradient>
<radialGradient id="sun"><stop offset="0" stop-color="#fbe2b4"/><stop offset=".15" stop-color="#f0b880" stop-opacity=".8"/><stop offset="1" stop-color="#e0a070" stop-opacity="0"/></radialGradient>
<filter id="b"><feGaussianBlur stdDeviation="${w / 160}"/></filter></defs>
<rect width="100%" height="100%" fill="url(#bg)"/>
<circle cx="${sx}" cy="${hz}" r="${w * 0.35}" fill="url(#sun)"/>
<path d="${ridge(w, h, hz - h * 0.04, h * 0.05, r)}" fill="#6a5e62" opacity=".55" filter="url(#b)"/>
<path d="${ridge(w, h, hz + h * 0.02, h * 0.06, r)}" fill="#3b3439"/>
<path d="${ridge(w, h, hz + h * 0.1, h * 0.07, r)}" fill="#1e1b1e"/>`;
    if (r() < 0.6) {
      const vx = w * (0.4 + r() * 0.2);
      s += `<polygon points="${vx - w * 0.004},${hz + h * 0.1} ${vx + w * 0.004},${hz + h * 0.1} ${w * 0.8},${h} ${w * 0.2},${h}" fill="#2b2626"/>`;
      s += `<polygon points="${vx},${hz + h * 0.1} ${vx + w * 0.001},${hz + h * 0.1} ${w * 0.505},${h} ${w * 0.495},${h}" fill="#d9b48a" opacity=".5"/>`;
    }
    return s;
  },
  // cestování, motorka, krajina
  'the-life-ahead'(w, h, r) {
    const hz = h * (0.42 + r() * 0.15);
    let s = `<defs>${vignette}<linearGradient id="bg" x2="0" y2="1"><stop offset="0" stop-color="#6f7f8a"/><stop offset=".7" stop-color="#b9b6a8"/><stop offset="1" stop-color="#cfc6b2"/></linearGradient>
<filter id="b"><feGaussianBlur stdDeviation="${w / 220}"/></filter></defs>
<rect width="100%" height="100%" fill="url(#bg)"/>
<path d="${ridge(w, h, hz, h * 0.16, r, 1)}" fill="#7f8a90" opacity=".7" filter="url(#b)"/>
<path d="${ridge(w, h, hz + h * 0.1, h * 0.12, r, 1)}" fill="#55605c"/>
<path d="${ridge(w, h, hz + h * 0.22, h * 0.06, r)}" fill="#3c4234"/>
<path d="${ridge(w, h, hz + h * 0.34, h * 0.04, r)}" fill="#272a20"/>`;
    const cx = w * (0.3 + r() * 0.4), top = hz + h * 0.24;
    s += `<path d="M${cx - w * 0.004} ${top} C ${cx + w * 0.2} ${top + h * 0.12}, ${w * 0.1} ${h * 0.75}, ${w * 0.25} ${h} L ${w * 0.75} ${h} C ${w * 0.4} ${h * 0.8}, ${cx + w * 0.3} ${top + h * 0.12}, ${cx + w * 0.004} ${top} Z" fill="#39372f"/>`;
    return s;
  },
};

const shapes = [[2400, 1600], [1600, 2400], [2400, 1600], [2400, 1350], [1600, 2000], [2400, 1600]];
let seed = 7;
for (const [slug, scene] of Object.entries(scenes)) {
  const dir = path.join(ROOT, 'photos', slug);
  await fs.mkdir(dir, { recursive: true });
  for (const [k, [w, h]] of shapes.entries()) {
    const r = rng(seed++ * 97);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${scene(w, h, r)}<rect width="100%" height="100%" fill="url(#v)"/></svg>`;
    const grain = await sharp({ create: { width: w, height: h, channels: 3, noise: { type: 'gaussian', mean: 128, sigma: 22 } } }).png().toBuffer();
    const out = path.join(dir, `placeholder-${String(k + 1).padStart(2, '0')}.jpg`);
    await sharp(Buffer.from(svg)).flatten({ background: '#000' })
      .composite([{ input: grain, blend: 'soft-light' }])
      .jpeg({ quality: 86, mozjpeg: true }).toFile(out);
    console.log('  ' + path.relative(ROOT, out));
  }
}
