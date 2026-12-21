import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import * as simpleIcons from 'simple-icons';
import subsetFont from 'subset-font';

const ROOT = process.cwd();
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_PATH = path.join(ROOT, 'profile', 'data', 'github.json');
const CARDS_DIR = path.join(ROOT, 'profile', 'cards');

const FONT_DIR = path.join(ROOT, 'node_modules', '@fontsource', 'jetbrains-mono', 'files');
const FONT_LATIN_400 = fs.readFileSync(path.join(FONT_DIR, 'jetbrains-mono-latin-400-normal.woff2'));
const FONT_LATIN_700 = fs.readFileSync(path.join(FONT_DIR, 'jetbrains-mono-latin-700-normal.woff2'));
const FONT_VI_400 = fs.readFileSync(path.join(FONT_DIR, 'jetbrains-mono-vietnamese-400-normal.woff2'));
const FONT_VI_700 = fs.readFileSync(path.join(FONT_DIR, 'jetbrains-mono-vietnamese-700-normal.woff2'));

const PIXEL_FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01111', '10000', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  J: ['00111', '00010', '00010', '00010', '10010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10011', '10101', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00001', '01110'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  '.': ['000', '000', '000', '000', '000', '011', '011'],
  '_': ['00000', '00000', '00000', '00000', '00000', '00000', '11111']
};

function esc(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function seededRand(seed) {
  let x = (seed >>> 0) || 1;
  return () => {
    x ^= x << 13;
    x ^= x >>> 17;
    x ^= x << 5;
    return (x >>> 0) / 4294967296;
  };
}

function wrapText(text, maxChars) {
  const words = String(text).split(/\s+/);
  const lines = [];
  let cur = '';
  for (const w of words) {
    if (!cur) {
      cur = w;
    } else if (cur.length + 1 + w.length <= maxChars) {
      cur += ' ' + w;
    } else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

async function buildFontCss(textNeeded) {
  const uniqueChars = Array.from(new Set((textNeeded || ' ') + ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789.,:-()[]/+_@')).join('');
  const [subL4, subL7, subV4, subV7] = await Promise.all([
    subsetFont(FONT_LATIN_400, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(FONT_LATIN_700, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(FONT_VI_400, uniqueChars, { targetFormat: 'woff2' }),
    subsetFont(FONT_VI_700, uniqueChars, { targetFormat: 'woff2' })
  ]);
  return [
    `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${subL4.toString('base64')}) format('woff2');unicode-range:U+0000-00FF;}`,
    `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:400;src:url(data:font/woff2;base64,${subV4.toString('base64')}) format('woff2');unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+1EA0-1EF9;}`,
    `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url(data:font/woff2;base64,${subL7.toString('base64')}) format('woff2');unicode-range:U+0000-00FF;}`,
    `@font-face{font-family:'JetBrains Mono';font-style:normal;font-weight:700;src:url(data:font/woff2;base64,${subV7.toString('base64')}) format('woff2');unicode-range:U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+1EA0-1EF9;}`
  ].join('');
}

function getIconSvgContent(slug, color) {
  const clean = String(slug || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const key = 'si' + clean.charAt(0).toUpperCase() + clean.slice(1);
  const icon = simpleIcons[key];
  if (icon && icon.path) {
    return `<path d="${icon.path}" fill="${color}"/>`;
  }
  if (clean === 'gamepad') {
    return `<g fill="none" stroke="${color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="7.5" width="19" height="10" rx="4.5"/><path d="M7.5 10.5v4M5.5 12.5h4"/><circle cx="15.5" cy="11.5" r="0.9" fill="${color}" stroke="none"/><circle cx="17.8" cy="13.5" r="0.9" fill="${color}" stroke="none"/></g>`;
  }
  return `<g fill="none" stroke="${color}" stroke-width="1.8"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8M12 8v8"/></g>`;
}

function buildSampleData(config) {
  const rng = seededRand(20261221);
  const weeks = [];
  const end = new Date('2026-12-20T00:00:00Z');
  const start = new Date(end);
  start.setUTCDate(start.getUTCDate() - 52 * 7 + 1);

  let total = 0;
  let dayCursor = new Date(start);
  for (let w = 0; w < 52; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const dateStr = dayCursor.toISOString().slice(0, 10);
      // Sample streak around weeks 44..48
      let count = 0;
      if (w >= 44 && w <= 46 && !(w === 46 && d > 3)) {
        count = 2 + Math.floor(rng() * 5);
      } else if (w === 51 && d >= 4) {
        count = 3 + Math.floor(rng() * 4);
      } else {
        const p = rng();
        if (p > 0.72) count = 1 + Math.floor(rng() * 4);
        else if (p > 0.56) count = 1;
      }
      total += count;
      const level = count === 0 ? 'NONE' : count === 1 ? 'FIRST_QUARTILE' : count <= 3 ? 'SECOND_QUARTILE' : count <= 5 ? 'THIRD_QUARTILE' : 'FOURTH_QUARTILE';
      days.push({ date: dateStr, weekday: d, contributionCount: count, contributionLevel: level });
      dayCursor.setUTCDate(dayCursor.getUTCDate() + 1);
    }
    weeks.push({ contributionDays: days });
  }

  return {
    isSample: true,
    stats: { commits: 142, prs: 8, issues: 5, stars: 19, repos: 6 },
    languages: [
      { name: 'HTML', percent: 44.0 },
      { name: 'JavaScript', percent: 31.0 },
      { name: 'CSS', percent: 13.0 },
      { name: 'Python', percent: 7.0 },
      { name: 'Kotlin', percent: 5.0 }
    ],
    calendar: { totalContributions: total, weeks },
    streaks: {
      current: { count: 3, start: '2026-12-18', end: '2026-12-20' },
      longest: { count: 18, start: '2026-10-25', end: '2026-11-11' }
    }
  };
}

function levelIndex(level) {
  switch (level) {
    case 'FIRST_QUARTILE': return 1;
    case 'SECOND_QUARTILE': return 2;
    case 'THIRD_QUARTILE': return 3;
    case 'FOURTH_QUARTILE': return 4;
    default: return 0;
  }
}

async function computeAvatarMatrix(config) {
  const avPath = path.join(ROOT, config.avatar.path);
  const meta = await sharp(avPath).metadata();
  const crop = config.avatar.crop;
  const extract = {
    left: Math.max(0, Math.round(meta.width * crop.left)),
    top: Math.max(0, Math.round(meta.height * crop.top)),
    width: Math.min(meta.width, Math.round(meta.width * crop.width)),
    height: Math.min(meta.height, Math.round(meta.height * crop.height))
  };
  const { data } = await sharp(avPath)
    .extract(extract)
    .resize(40, 40, { fit: 'cover' })
    .raw()
    .toBuffer({ resolveWithObject: true });

  // Sample outer top corners to estimate plain wall color
  const samples = [];
  for (const [x, y] of [[1, 1], [2, 1], [38, 1], [37, 1], [1, 10], [38, 10]]) {
    const i = (y * 40 + x) * 3;
    samples.push([data[i], data[i + 1], data[i + 2]]);
  }
  const bgR = samples.reduce((a, c) => a + c[0], 0) / samples.length;
  const bgG = samples.reduce((a, c) => a + c[1], 0) / samples.length;
  const bgB = samples.reduce((a, c) => a + c[2], 0) / samples.length;

  const isBg = new Array(1600).fill(false);
  const lumas = new Array(1600).fill(0);
  for (let i = 0; i < 1600; i++) {
    const r = data[i * 3];
    const g = data[i * 3 + 1];
    const b = data[i * 3 + 2];
    const luma = 0.299 * r + 0.587 * g + 0.114 * b;
    lumas[i] = luma;
    const dist = Math.hypot(r - bgR, g - bgG, b - bgB);
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    const row = Math.floor(i / 40);
    const col = i % 40;
    const onWallZone = row < 27 && (col < 10 || col > 29 || row < 5);
    if ((dist < 26 && sat < 45 && luma > 145) || (onWallZone && dist < 34 && luma > 155)) {
      isBg[i] = true;
    }
  }

  // Flood-fill background starting from border pixels so internal bright skin highlights aren't erased
  const visited = new Uint8Array(1600);
  const wall = new Uint8Array(1600);
  const queue = [];
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      if (r === 0 || c === 0 || c === 39) {
        const idx = r * 40 + c;
        if (isBg[idx]) {
          visited[idx] = 1;
          wall[idx] = 1;
          queue.push(idx);
        }
      }
    }
  }
  while (queue.length > 0) {
    const idx = queue.pop();
    const r = Math.floor(idx / 40);
    const c = idx % 40;
    for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
      if (nr >= 0 && nr < 40 && nc >= 0 && nc < 40) {
        const nidx = nr * 40 + nc;
        if (!visited[nidx] && isBg[nidx]) {
          visited[nidx] = 1;
          wall[nidx] = 1;
          queue.push(nidx);
        }
      }
    }
  }

  const fgLumas = [];
  for (let i = 0; i < 1600; i++) {
    if (!wall[i]) fgLumas.push(lumas[i]);
  }
  fgLumas.sort((a, b) => a - b);
  const pMin = fgLumas[Math.floor(fgLumas.length * 0.03)] ?? 20;
  const pMax = fgLumas[Math.floor(fgLumas.length * 0.97)] ?? 230;
  const span = Math.max(1, pMax - pMin);

  // Return brightness level 0..6 (0=darkest hair/eyes, 6=brightest highlight) or -1 for empty wall
  const matrix = new Array(1600);
  for (let i = 0; i < 1600; i++) {
    if (wall[i]) {
      matrix[i] = -1;
    } else {
      const norm = Math.max(0, Math.min(1, (lumas[i] - pMin) / span));
      matrix[i] = Math.min(6, Math.floor(norm * 6.999));
    }
  }
  return matrix;
}

function buildPixelNameMatrix(name) {
  const upper = String(name || 'DEV').toUpperCase().slice(0, 10);
  const glyphs = Array.from(upper).map((ch) => PIXEL_FONT_5X7[ch] || PIXEL_FONT_5X7[' ']);
  const colsList = [];
  glyphs.forEach((g, gi) => {
    const w = g[0].length;
    for (let c = 0; c < w; c++) {
      const col = [];
      for (let r = 0; r < 7; r++) col.push(g[r][c] === '1');
      colsList.push(col);
    }
    if (gi < glyphs.length - 1) colsList.push([false, false, false, false, false, false, false]);
  });

  const gridCols = Math.max(45, colsList.length + 4);
  const gridRows = 11;
  const offX = Math.floor((gridCols - colsList.length) / 2);
  const offY = 2;
  const active = Array.from({ length: gridRows }, () => Array(gridCols).fill(false));
  for (let c = 0; c < colsList.length; c++) {
    for (let r = 0; r < 7; r++) {
      if (colsList[c][r]) active[offY + r][offX + c] = true;
    }
  }
  return { gridCols, gridRows, active };
}

function svgWrap({ width, height, fontCss, css, body, ariaLabel }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(ariaLabel)}">
<style>
${fontCss}
text{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,monospace;}
${css}
@media (prefers-reduced-motion: reduce){*{animation:none!important;transition:none!important;opacity:1!important;transform:none!important;stroke-dashoffset:0!important;}}
</style>
${body}
</svg>\n`;
}

function cardFrame(w, h, pal) {
  return `<rect x="1" y="1" width="${w - 2}" height="${h - 2}" rx="16" fill="${pal.card}" stroke="${pal.border}" stroke-width="2"/>`;
}

function sampleBadge(x, y, pal, isSample) {
  if (!isSample) return '';
  return `<g transform="translate(${x},${y})"><rect width="104" height="22" rx="6" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1"/><text x="52" y="15" font-size="11" font-weight="700" fill="${pal.muted}" text-anchor="middle">Sample data</text></g>`;
}

function renderHeader(config, avatarMatrix, pal, mode, fontCss) {
  const w = 1280, h = 420;
  const rects = [];
  // Left: 40x40 rounded-square face portrait
  const ox = 36, oy = 36, pitch = 8.7, sz = 7.2;
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const bright = avatarMatrix[r * 40 + c];
      const delay = (((r + c) / 78) * 1.45).toFixed(2);
      if (bright === -1) {
        rects.push(`<rect class="fbg" x="${(ox + c * pitch).toFixed(1)}" y="${(oy + r * pitch).toFixed(1)}" width="${sz}" height="${sz}" rx="1.6" fill="${pal.squares[0]}"/>`);
        continue;
      }
      // Flip shades between light and dark so portrait always reads clearly
      const shadeIdx = mode === 'light' ? (6 - bright) : bright;
      const fill = pal.faceShades[shadeIdx];
      rects.push(`<rect class="fc" style="animation-delay:${delay}s" x="${(ox + c * pitch).toFixed(1)}" y="${(oy + r * pitch).toFixed(1)}" width="${sz}" height="${sz}" rx="1.6" fill="${fill}"/>`);
    }
  }

  // Right: 5x7 contribution grid for headerName
  const { gridCols, gridRows, active } = buildPixelNameMatrix(config.headerName);
  const gx = 420, gy = 98;
  const cellW = 17.8, boxSz = 14.6;
  const rng = seededRand(mode === 'light' ? 77 : 99);
  const gridEls = [];
  for (let c = 0; c < gridCols; c++) {
    for (let r = 0; r < gridRows; r++) {
      const px = (gx + c * cellW).toFixed(1);
      const py = (gy + r * cellW).toFixed(1);
      const isChar = active[r][c];
      if (isChar) {
        const delay = (0.5 + (c / gridCols) * 1.2 + r * 0.03).toFixed(2);
        const sweepDelay = (2.1 + (c / gridCols) * 1.1).toFixed(2);
        gridEls.push(`<rect class="nl" style="animation-delay:${delay}s" x="${px}" y="${py}" width="${boxSz}" height="${boxSz}" rx="2.8" fill="${pal.squares[3]}"/>`);
        gridEls.push(`<rect class="ns" style="animation-delay:${sweepDelay}s" x="${px}" y="${py}" width="${boxSz}" height="${boxSz}" rx="2.8" fill="${mode === 'dark' ? '#DBEAFE' : '#FFFFFF'}"/>`);
      } else {
        const seedLvl = rng() > 0.52 ? (1 + Math.floor(rng() * 3)) : 0;
        const d = (rng() * 0.6).toFixed(2);
        if (seedLvl > 0) {
          gridEls.push(`<rect class="nr" style="animation-delay:${d}s" x="${px}" y="${py}" width="${boxSz}" height="${boxSz}" rx="2.8" fill="${pal.squares[seedLvl]}"/>`);
        }
        gridEls.push(`<rect x="${px}" y="${py}" width="${boxSz}" height="${boxSz}" rx="2.8" fill="${pal.squares[0]}" opacity="0.55"/>`);
      }
    }
  }

  const css = `
    .fbg{opacity:${mode === 'dark' ? '0.28' : '0.45'};}
    .fc{transform-box:fill-box;transform-origin:center;animation:popIn 12s infinite;}
    .nl{transform-box:fill-box;transform-origin:center;animation:letterIn 12s infinite;}
    .ns{opacity:0;animation:sweep 12s infinite;}
    .nr{animation:seedFade 12s infinite;}
    .meta{animation:fadeHold 12s infinite;}
    @keyframes popIn{0%,4%{opacity:0;transform:scale(0.25);}14%,88%{opacity:1;transform:scale(1);}95%,100%{opacity:0;transform:scale(0.5);}}
    @keyframes letterIn{0%,8%{opacity:0;transform:scale(0.3);fill:${pal.squares[1]};}18%,88%{opacity:1;transform:scale(1);fill:${pal.squares[3]};}95%,100%{opacity:0;transform:scale(0.4);}}
    @keyframes sweep{0%,16%{opacity:0;}24%{opacity:0.78;}36%,100%{opacity:0;}}
    @keyframes seedFade{0%,2%{opacity:0.85;}12%,88%{opacity:0.06;}95%,100%{opacity:0.85;}}
    @keyframes fadeHold{0%,8%{opacity:0;transform:translateY(6px);}16%,88%{opacity:1;transform:translateY(0);}95%,100%{opacity:0;transform:translateY(4px);}}
  `;

  const body = `
    ${cardFrame(w, h, pal)}
    <rect x="28" y="28" width="364" height="364" rx="12" fill="${pal.card}" stroke="${pal.border}" stroke-width="1.5"/>
    ${rects.join('')}
    <g transform="translate(420,48)">
      <rect width="260" height="28" rx="7" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1"/>
      <rect x="10" y="9" width="10" height="10" rx="2.5" fill="${pal.squares[3]}"/>
      <text x="28" y="18.5" font-size="13" font-weight="700" fill="${pal.muted}">@${esc(config.username)} · ${esc(config.fullName)}</text>
    </g>
    ${gridEls.join('')}
    <g class="meta">
      <text x="422" y="330" font-size="22" font-weight="700" fill="${pal.text}">${esc(config.role)}</text>
      <text x="422" y="366" font-size="15" font-weight="400" fill="${pal.muted}">Location: ${esc(config.location)}   |   Theme: Cobalt Squares</text>
    </g>
  `;
  return svgWrap({ width: w, height: h, fontCss, css, body, ariaLabel: `${config.username} header card` });
}

function renderAbout(config, pal, fontCss) {
  const w = 1280, h = 310;
  const rows = config.about.slice(0, 4);
  const items = rows.map((row, i) => {
    const y = 104 + i * 48;
    const hash = crypto.createHash('sha1').update(row.message + row.date).digest('hex').slice(0, 7);
    const delay = (0.25 + i * 0.32).toFixed(2);
    const headPill = i === 0
      ? `<rect x="190" y="${y - 16}" width="128" height="22" rx="6" fill="${pal.squares[1]}" stroke="${pal.squares[3]}" stroke-width="1"/><text x="254" y="${y - 1}" font-size="12" font-weight="700" fill="${pal.text}" text-anchor="middle">HEAD -> main</text>`
      : '';
    const msgX = i === 0 ? 332 : 190;
    const nodeColor = i === 0 ? pal.squares[4] : pal.squares[3];
    return `
      <g class="c-row" style="animation-delay:${delay}s">
        <rect x="64" y="${y - 12}" width="14" height="14" rx="3.5" fill="${nodeColor}" stroke="${pal.card}" stroke-width="2"/>
        <text x="98" y="${y}" font-size="15" font-weight="700" fill="${pal.squares[3]}">${hash}</text>
        ${headPill}
        <text x="${msgX}" y="${y}" font-size="15.5" font-weight="400" fill="${pal.text}">${esc(row.message)}</text>
        <text x="1232" y="${y}" font-size="14" font-weight="400" fill="${pal.muted}" text-anchor="end">${esc(row.date)}</text>
      </g>
    `;
  }).join('');

  const css = `
    .branch{stroke-dasharray:170;animation:drawLine 12s infinite;}
    .c-row{animation:rowPop 12s infinite;}
    @keyframes drawLine{0%,2%{stroke-dashoffset:170;}22%,88%{stroke-dashoffset:0;}95%,100%{stroke-dashoffset:170;}}
    @keyframes rowPop{0%,4%{opacity:0;transform:translateX(-12px);}14%,88%{opacity:1;transform:translateX(0);}95%,100%{opacity:0;transform:translateX(-8px);}}
  `;
  const body = `
    ${cardFrame(w, h, pal)}
    <text x="36" y="48" font-size="18" font-weight="700" fill="${pal.text}">$ git log --graph --oneline</text>
    <text x="1244" y="48" font-size="13" font-weight="400" fill="${pal.muted}" text-anchor="end">4 commits</text>
    <line x1="36" y1="68" x2="1244" y2="68" stroke="${pal.border}" stroke-width="1.5"/>
    <line class="branch" x1="71" y1="98" x2="71" y2="255" stroke="${pal.squares[2]}" stroke-width="3" stroke-linecap="round"/>
    ${items}
  `;
  return svgWrap({ width: w, height: h, fontCss, css, body, ariaLabel: 'About git log card' });
}

function renderStack(config, pal, fontCss) {
  const w = 1280, h = 290;
  const tools = config.stack.slice(0, 16);
  const startX = 36, startY = 82, tileW = 140, tileH = 84, gapX = 12, gapY = 14;
  const tiles = tools.map((tool, i) => {
    const col = i % 8;
    const row = Math.floor(i / 8);
    const x = startX + col * (tileW + gapX);
    const y = startY + row * (tileH + gapY);
    const delay = (0.1 + (col * 0.08 + row * 0.25)).toFixed(2);
    const iconSvg = getIconSvgContent(tool.slug, pal.squares[4]);
    return `
      <g class="stile" style="animation-delay:${delay}s" transform="translate(${x},${y})">
        <rect width="${tileW}" height="${tileH}" rx="12" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1.5"/>
        <svg x="56" y="13" width="28" height="28" viewBox="0 0 24 24">${iconSvg}</svg>
        <text x="${tileW / 2}" y="66" font-size="13" font-weight="700" fill="${pal.text}" text-anchor="middle">${esc(tool.name)}</text>
      </g>
    `;
  }).join('');

  const css = `
    .stile{transform-box:fill-box;transform-origin:center;animation:flipIn 12s infinite;}
    @keyframes flipIn{0%,4%{opacity:0;transform:scaleY(0.1);}14%,88%{opacity:1;transform:scaleY(1);}95%,100%{opacity:0;transform:scaleY(0.1);}}
  `;
  const body = `
    ${cardFrame(w, h, pal)}
    <text x="36" y="48" font-size="18" font-weight="700" fill="${pal.text}">Tech Stack</text>
    <text x="1244" y="48" font-size="13" font-weight="400" fill="${pal.muted}" text-anchor="end">${tools.length} tools</text>
    <line x1="36" y1="64" x2="1244" y2="64" stroke="${pal.border}" stroke-width="1.5"/>
    ${tiles}
  `;
  return svgWrap({ width: w, height: h, fontCss, css, body, ariaLabel: 'Tech Stack card' });
}

function renderStats(data, pal, fontCss) {
  const w = 630, h = 340;
  const s = data.stats;
  const items = [
    { label: 'Commits', val: s.commits },
    { label: 'PRs', val: s.prs },
    { label: 'Issues', val: s.issues },
    { label: 'Stars', val: s.stars },
    { label: 'Repos', val: s.repos }
  ];
  const maxRef = Math.max(50, ...items.map((x) => x.val));
  const maxBlocks = 9;
  const baseY = 278;
  const colPitch = 112;
  const startX = 62;
  const bw = 62, bh = 18, bgap = 4;

  const towers = items.map((item, idx) => {
    const cx = startX + idx * colPitch;
    let blocks = item.val <= 0 ? 0 : Math.round((maxBlocks * Math.log1p(item.val)) / Math.log1p(maxRef));
    if (item.val > 0 && blocks < 1) blocks = 1;
    blocks = Math.min(maxBlocks, blocks);

    const blockEls = [];
    for (let b = 0; b < blocks; b++) {
      const by = baseY - (b + 1) * (bh + bgap);
      const shade = pal.squares[Math.min(4, 1 + Math.floor((b / maxBlocks) * 3.5))];
      const delay = (0.15 + idx * 0.14 + b * 0.06).toFixed(2);
      blockEls.push(`<rect class="blk" style="animation-delay:${delay}s" x="${cx}" y="${by}" width="${bw}" height="${bh}" rx="4" fill="${shade}"/>`);
    }
    const numY = baseY - blocks * (bh + bgap) - 10;
    const numDelay = (0.3 + idx * 0.14 + blocks * 0.06).toFixed(2);
    return `
      ${blockEls.join('')}
      <text class="cnt" style="animation-delay:${numDelay}s" x="${cx + bw / 2}" y="${numY}" font-size="16" font-weight="700" fill="${pal.text}" text-anchor="middle">${item.val}</text>
      <text x="${cx + bw / 2}" y="306" font-size="13" font-weight="700" fill="${pal.muted}" text-anchor="middle">${item.label}</text>
    `;
  }).join('');

  const css = `
    .blk{animation:dropIn 12s infinite;}
    .cnt{animation:fadeNum 12s infinite;}
    @keyframes dropIn{0%,4%{opacity:0;transform:translateY(-22px);}14%,88%{opacity:1;transform:translateY(0);}95%,100%{opacity:0;transform:translateY(-10px);}}
    @keyframes fadeNum{0%,8%{opacity:0;}18%,88%{opacity:1;}95%,100%{opacity:0;}}
  `;
  const body = `
    ${cardFrame(w, h, pal)}
    <text x="28" y="42" font-size="18" font-weight="700" fill="${pal.text}">GitHub Stats</text>
    ${sampleBadge(500, 24, pal, data.isSample)}
    <line x1="28" y1="60" x2="602" y2="60" stroke="${pal.border}" stroke-width="1.5"/>
    <line x1="42" y1="${baseY + 4}" x2="588" y2="${baseY + 4}" stroke="${pal.border}" stroke-width="1.5"/>
    ${towers}
  `;
  return svgWrap({ width: w, height: h, fontCss, css, body, ariaLabel: 'GitHub Stats card' });
}

function allocate100Squares(langs) {
  const active = langs.filter((l) => (l.percent || 0) >= 0.5 || (l.size || 0) > 10000);
  const top = (active.length ? active : langs).slice(0, 5);
  if (top.length === 0) return [{ name: 'HTML', percent: 100, squares: 100 }];
  const sumPct = top.reduce((a, b) => a + b.percent, 0);
  const scaled = top.map((l) => ({
    name: l.name,
    percent: l.percent,
    exact: sumPct > 0 ? (l.percent / sumPct) * 100 : 100 / top.length
  }));
  const floors = scaled.map((x) => Math.floor(x.exact));
  let rem = 100 - floors.reduce((a, b) => a + b, 0);
  const order = scaled.map((x, i) => ({ i, frac: x.exact - floors[i] })).sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < rem; k++) floors[order[k % order.length].i] += 1;
  return scaled.map((x, i) => ({ name: x.name, percent: x.percent, squares: floors[i] })).filter((x) => x.squares > 0);
}

function renderLanguages(data, pal, mode, fontCss) {
  const w = 630, h = 340;
  const allocated = allocate100Squares(data.languages);
  const langColors = mode === 'dark'
    ? ['#60A5FA', '#3B82F6', '#1D4ED8', '#93C5FD', '#38BDF8']
    : ['#1D4ED8', '#2563EB', '#6FA5F7', '#0284C7', '#93C5FD'];

  const cellColors = [];
  allocated.forEach((l, li) => {
    for (let k = 0; k < l.squares; k++) cellColors.push(langColors[li % langColors.length]);
  });

  const gx = 32, gy = 78, pitch = 23.5, sz = 19.5;
  const grid = [];
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      const idx = r * 10 + c;
      const delay = (0.1 + idx * 0.015).toFixed(2);
      grid.push(`<rect class="lsq" style="animation-delay:${delay}s" x="${(gx + c * pitch).toFixed(1)}" y="${(gy + r * pitch).toFixed(1)}" width="${sz}" height="${sz}" rx="4" fill="${cellColors[idx] || pal.squares[0]}"/>`);
    }
  }

  const legend = allocated.map((l, i) => {
    const ly = 104 + i * 40;
    const col = langColors[i % langColors.length];
    return `
      <g class="lrow" style="animation-delay:${(0.2 + i * 0.14).toFixed(2)}s">
        <rect x="304" y="${ly - 13}" width="16" height="16" rx="4" fill="${col}"/>
        <text x="330" y="${ly}" font-size="15" font-weight="700" fill="${pal.text}">${esc(l.name)}</text>
        <text x="598" y="${ly}" font-size="14" font-weight="400" fill="${pal.muted}" text-anchor="end">${l.squares}%</text>
      </g>
    `;
  }).join('');

  const css = `
    .lsq{transform-box:fill-box;transform-origin:center;animation:lPop 12s infinite;}
    .lrow{animation:lRow 12s infinite;}
    @keyframes lPop{0%,4%{opacity:0;transform:scale(0.2);}14%,88%{opacity:1;transform:scale(1);}95%,100%{opacity:0;transform:scale(0.3);}}
    @keyframes lRow{0%,6%{opacity:0;transform:translateX(8px);}18%,88%{opacity:1;transform:translateX(0);}95%,100%{opacity:0;}}
  `;
  const body = `
    ${cardFrame(w, h, pal)}
    <text x="28" y="42" font-size="18" font-weight="700" fill="${pal.text}">Languages (10x10)</text>
    ${sampleBadge(500, 24, pal, data.isSample)}
    <line x1="28" y1="60" x2="602" y2="60" stroke="${pal.border}" stroke-width="1.5"/>
    ${grid.join('')}
    ${legend}
  `;
  return svgWrap({ width: w, height: h, fontCss, css, body, ariaLabel: 'Top Languages card' });
}

function renderStreak(data, pal, mode, fontCss) {
  const w = 1280, h = 295;
  const weeks = data.calendar.weeks.slice(-52);
  const longestStart = data.streaks.longest.start;
  const longestEnd = data.streaks.longest.end;

  const gx = 36, gy = 78, pitch = 17.0, sz = 13.5;
  const cells = [];
  let streakStep = 0;

  weeks.forEach((wk, wi) => {
    (wk.contributionDays || []).forEach((day, di) => {
      const x = (gx + wi * pitch).toFixed(1);
      const y = (gy + di * pitch).toFixed(1);
      const lvl = levelIndex(day.contributionLevel);
      const inLongest = longestStart && longestEnd && day.date >= longestStart && day.date <= longestEnd && day.contributionCount > 0;
      const delay = (0.1 + wi * 0.025).toFixed(2);

      if (inLongest) {
        const sDelay = (1.6 + streakStep * 0.08).toFixed(2);
        streakStep += 1;
        cells.push(`<rect class="st-cell" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sz}" height="${sz}" rx="3" fill="${pal.squares[Math.max(2, lvl)]}"/>`);
        cells.push(`<rect class="st-hi" style="animation-delay:${sDelay}s" x="${x}" y="${y}" width="${sz}" height="${sz}" rx="3" fill="${mode === 'dark' ? '#93C5FD' : '#1E40AF'}" stroke="${pal.text}" stroke-width="0.9"/>`);
      } else {
        cells.push(`<rect class="st-cell" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${sz}" height="${sz}" rx="3" fill="${pal.squares[lvl]}"/>`);
      }
    });
  });

  const cur = data.streaks.current;
  const lng = data.streaks.longest;
  const curSpan = cur.start && cur.end ? `${cur.start} .. ${cur.end}` : 'No active streak';
  const lngSpan = lng.start && lng.end ? `${lng.start} .. ${lng.end}` : 'No streak yet';

  const statsX = 948;
  const css = `
    .st-cell{transform-box:fill-box;transform-origin:center;animation:calIn 12s infinite;}
    .st-hi{transform-box:fill-box;transform-origin:center;opacity:0;animation:hiStreak 12s infinite;}
    @keyframes calIn{0%,3%{opacity:0;transform:scale(0.3);}12%,88%{opacity:1;transform:scale(1);}95%,100%{opacity:0;}}
    @keyframes hiStreak{0%,12%{opacity:0;transform:scale(0.8);}24%,88%{opacity:1;transform:scale(1.06);}95%,100%{opacity:0;}}
  `;
  const body = `
    ${cardFrame(w, h, pal)}
    <text x="36" y="42" font-size="18" font-weight="700" fill="${pal.text}">Contribution Year &amp; Streak</text>
    ${sampleBadge(1140, 24, pal, data.isSample)}
    <line x1="36" y1="60" x2="1244" y2="60" stroke="${pal.border}" stroke-width="1.5"/>
    ${cells.join('')}
    <g transform="translate(${statsX},78)">
      <rect width="296" height="58" rx="10" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1.2"/>
      <text x="16" y="24" font-size="12" font-weight="700" fill="${pal.muted}">TOTAL CONTRIBUTIONS</text>
      <text x="16" y="46" font-size="20" font-weight="700" fill="${pal.text}">${data.calendar.totalContributions}</text>
      <rect x="256" y="18" width="22" height="22" rx="5" fill="${pal.squares[3]}"/>

      <rect y="70" width="296" height="58" rx="10" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1.2"/>
      <text x="16" y="94" font-size="12" font-weight="700" fill="${pal.muted}">CURRENT STREAK</text>
      <text x="16" y="116" font-size="18" font-weight="700" fill="${pal.text}">${cur.count} days</text>
      <text x="282" y="115" font-size="11" fill="${pal.muted}" text-anchor="end">${curSpan}</text>

      <rect y="140" width="296" height="58" rx="10" fill="${pal.squares[1]}" stroke="${pal.squares[3]}" stroke-width="1.5"/>
      <text x="16" y="164" font-size="12" font-weight="700" fill="${pal.text}">LONGEST STREAK</text>
      <text x="16" y="186" font-size="18" font-weight="700" fill="${pal.squares[4]}">${lng.count} days</text>
      <text x="282" y="185" font-size="11" fill="${pal.text}" text-anchor="end">${lngSpan}</text>
    </g>
    <text x="36" y="232" font-size="12" fill="${pal.muted}">Less</text>
    ${[0, 1, 2, 3, 4].map((lv, i) => `<rect x="${74 + i * 18}" y="220" width="13.5" height="13.5" rx="3" fill="${pal.squares[lv]}"/>`).join('')}
    <text x="172" y="232" font-size="12" fill="${pal.muted}">More   ·   Highlighted squares show longest streak</text>
  `;
  return svgWrap({ width: w, height: h, fontCss, css, body, ariaLabel: 'Contribution streak card' });
}

function renderProjectsHeading(config, pal, fontCss) {
  const w = 1280, h = 68;
  const squares = [0, 1, 2, 3, 4].map((lv, i) =>
    `<rect class="ph" style="animation-delay:${(i * 0.08).toFixed(2)}s" x="${36 + i * 16}" y="26" width="12" height="12" rx="3" fill="${pal.squares[lv]}"/>`
  ).join('');
  const css = `.ph{animation:fadeH 12s infinite;}@keyframes fadeH{0%,4%{opacity:0.2;}14%,88%{opacity:1;}96%,100%{opacity:0.2;}}`;
  const body = `
    ${cardFrame(w, h, pal)}
    ${squares}
    <text x="128" y="40" font-size="18" font-weight="700" fill="${pal.text}">Featured Projects</text>
    <text x="1244" y="40" font-size="13" fill="${pal.muted}" text-anchor="end">@${esc(config.username)} builds · click any card to open</text>
  `;
  return svgWrap({ width: w, height: h, fontCss, css, body, ariaLabel: 'Projects section heading' });
}

function renderProjectCard(proj, idx, pal, fontCss) {
  const w = 630, h = 220;
  const descLines = wrapText(proj.description, 49).slice(0, 2);
  const tagEls = (proj.tags || []).slice(0, 3).map((t, ti) => {
    const tw = Math.max(76, t.length * 8.5 + 22);
    return { t, tw };
  });
  let tx = 210;
  const tagMarkup = tagEls.map(({ t, tw }) => {
    const x = tx;
    tx += tw + 8;
    return `<rect x="${x}" y="164" width="${tw}" height="26" rx="7" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1"/><text x="${x + tw / 2}" y="181" font-size="12" font-weight="700" fill="${pal.muted}" text-anchor="middle">${esc(t)}</text>`;
  }).join('');

  const barSquares = [0, 1, 2, 3].map((s) =>
    `<rect class="psq" style="animation-delay:${(idx * 0.14 + s * 0.08).toFixed(2)}s" x="${28 + s * 14}" y="26" width="10" height="10" rx="2.5" fill="${pal.squares[(idx + s) % 4 + 1]}"/>`
  ).join('');

  const css = `
    .pcard{animation:pIn 12s infinite;}
    .psq{transform-box:fill-box;transform-origin:center;animation:pPop 12s infinite;}
    @keyframes pIn{0%,4%{opacity:0;transform:translateY(6px);}14%,88%{opacity:1;transform:translateY(0);}95%,100%{opacity:0;}}
    @keyframes pPop{0%,6%{opacity:0;transform:scale(0.3);}16%,88%{opacity:1;transform:scale(1);}95%,100%{opacity:0;}}
  `;
  const body = `
    ${cardFrame(w, h, pal)}
    <g class="pcard" style="animation-delay:${(idx * 0.12).toFixed(2)}s">
      ${barSquares}
      <text x="92" y="37" font-size="19" font-weight="700" fill="${pal.text}">${esc(proj.name)}</text>
      <text x="598" y="37" font-size="18" font-weight="700" fill="${pal.squares[3]}" text-anchor="end">-&gt;</text>
      <line x1="28" y1="56" x2="602" y2="56" stroke="${pal.border}" stroke-width="1.2"/>
      ${descLines.map((ln, li) => `<text x="28" y="${92 + li * 26}" font-size="14.5" fill="${pal.muted}">${esc(ln)}</text>`).join('')}
      <circle cx="36" cy="177" r="6" fill="${proj.languageColor || pal.squares[3]}"/>
      <text x="50" y="182" font-size="13.5" font-weight="700" fill="${pal.text}">${esc(proj.language)}</text>
      ${tagMarkup}
    </g>
  `;
  return svgWrap({ width: w, height: h, fontCss, css, body, ariaLabel: `Project ${proj.name}` });
}

function renderLinkCard(link, idx, pal, fontCss) {
  const w = 305, h = 84;
  const iconSvg = getIconSvgContent(link.slug, pal.squares[4]);
  const css = `.lk{animation:lkIn 12s infinite;}@keyframes lkIn{0%,4%{opacity:0;transform:translateY(5px);}14%,88%{opacity:1;transform:translateY(0);}95%,100%{opacity:0;}}`;
  const body = `
    ${cardFrame(w, h, pal)}
    <g class="lk" style="animation-delay:${(idx * 0.12).toFixed(2)}s">
      <rect x="16" y="17" width="50" height="50" rx="12" fill="${pal.squares[0]}" stroke="${pal.border}" stroke-width="1.2"/>
      <svg x="28" y="29" width="26" height="26" viewBox="0 0 24 24">${iconSvg}</svg>
      <text x="80" y="38" font-size="16" font-weight="700" fill="${pal.text}">${esc(link.name)}</text>
      <text x="80" y="60" font-size="12.5" fill="${pal.muted}">${esc(link.handle)}</text>
    </g>
  `;
  return svgWrap({ width: w, height: h, fontCss, css, body, ariaLabel: `Link ${link.name}` });
}

function renderFooter(pal, fontCss) {
  const w = 1280, h = 120;
  const totalSq = 28;
  const bars = [];
  for (let i = 0; i < totalSq; i++) {
    const x = 356 + i * 21;
    const delay = (0.35 + i * 0.08).toFixed(2);
    bars.push(`<rect x="${x}" y="52" width="16" height="16" rx="3.5" fill="${pal.squares[0]}"/>`);
    bars.push(`<rect class="fb" style="animation-delay:${delay}s" x="${x}" y="52" width="16" height="16" rx="3.5" fill="${pal.squares[Math.min(4, 2 + Math.floor(i / 10))]}"/>`);
  }
  const css = `
    .fb{transform-box:fill-box;transform-origin:center;animation:barSq 12s infinite;}
    .fmsg{animation:doneTxt 12s infinite;}
    @keyframes barSq{0%,4%{opacity:0;transform:scale(0.3);}10%,88%{opacity:1;transform:scale(1);}95%,100%{opacity:0;}}
    @keyframes doneTxt{0%,22%{opacity:0;}30%,88%{opacity:1;}95%,100%{opacity:0;}}
  `;
  const body = `
    ${cardFrame(w, h, pal)}
    <text x="36" y="66" font-size="17" font-weight="700" fill="${pal.text}">$ git push origin main</text>
    ${bars.join('')}
    <text class="fmsg" x="1244" y="66" font-size="16" font-weight="700" fill="${pal.squares[4]}" text-anchor="end">Everything up-to-date</text>
  `;
  return svgWrap({ width: w, height: h, fontCss, css, body, ariaLabel: 'Git push footer card' });
}

function buildReadme(config) {
  const pic = (name, alt, width) => [
    `<picture>`,
    `  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${name}-dark.svg">`,
    `  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${name}-light.svg">`,
    `  <img alt="${esc(alt)}" src="profile/cards/${name}-dark.svg" width="${width}">`,
    `</picture>`
  ].join('\n');

  const pLink = (i) => [
    `<a href="${esc(config.projects[i].url)}">`,
    pic(`project-${i + 1}`, `${config.projects[i].name} project card`, '49%'),
    `</a>`
  ].join('\n');

  const lLink = (i) => [
    `<a href="${esc(config.links[i].url)}">`,
    pic(`link-${i + 1}`, `${config.links[i].name} link button`, '23%'),
    `</a>`
  ].join('\n');

  return [
    pic('header', `${config.headerName} GitHub Profile Header`, '100%'),
    '',
    pic('about', `${config.fullName} git log About card`, '100%'),
    '',
    pic('stack', 'Tech Stack square tiles', '100%'),
    '',
    `<p align="center">`,
    pic('stats', 'GitHub Stats towers', '49%'),
    pic('languages', '10x10 Languages grid', '49%'),
    `</p>`,
    '',
    pic('streak', 'Contribution Calendar & Longest Streak', '100%'),
    '',
    pic('projects-heading', 'Featured Projects heading', '100%'),
    '',
    `<p align="center">`,
    pLink(0),
    pLink(1),
    `</p>`,
    '',
    `<p align="center">`,
    pLink(2),
    pLink(3),
    `</p>`,
    '',
    `<p align="center">`,
    lLink(0),
    lLink(1),
    lLink(2),
    lLink(3),
    `</p>`,
    '',
    pic('footer', 'git push origin main footer', '100%'),
    ''
  ].join('\n');
}

function buildPreviewHtml(config) {
  const renderCol = (mode) => {
    const bg = mode === 'dark' ? '#0d1117' : '#ffffff';
    const fg = mode === 'dark' ? '#f0f6fc' : '#1f2328';
    const border = mode === 'dark' ? '#30363d' : '#d0d7de';
    return `
      <section style="background:${bg};color:${fg};border:1px solid ${border};border-radius:12px;padding:24px;max-width:896px;width:100%;box-sizing:border-box;">
        <div style="font:700 13px/1 'JetBrains Mono',monospace;opacity:.75;margin-bottom:14px;">GITHUB ${mode.toUpperCase()} MODE PREVIEW (896px)</div>
        <img src="profile/cards/header-${mode}.svg" style="width:100%;display:block;margin-bottom:12px;" alt="header">
        <img src="profile/cards/about-${mode}.svg" style="width:100%;display:block;margin-bottom:12px;" alt="about">
        <img src="profile/cards/stack-${mode}.svg" style="width:100%;display:block;margin-bottom:12px;" alt="stack">
        <div style="display:flex;justify-content:space-between;gap:1.5%;margin-bottom:12px;">
          <img src="profile/cards/stats-${mode}.svg" style="width:49.2%;display:block;" alt="stats">
          <img src="profile/cards/languages-${mode}.svg" style="width:49.2%;display:block;" alt="languages">
        </div>
        <img src="profile/cards/streak-${mode}.svg" style="width:100%;display:block;margin-bottom:12px;" alt="streak">
        <img src="profile/cards/projects-heading-${mode}.svg" style="width:100%;display:block;margin-bottom:12px;" alt="projects">
        <div style="display:flex;justify-content:space-between;gap:1.5%;margin-bottom:12px;">
          <a href="${esc(config.projects[0].url)}" style="width:49.2%;display:block;"><img src="profile/cards/project-1-${mode}.svg" style="width:100%;display:block;" alt="p1"></a>
          <a href="${esc(config.projects[1].url)}" style="width:49.2%;display:block;"><img src="profile/cards/project-2-${mode}.svg" style="width:100%;display:block;" alt="p2"></a>
        </div>
        <div style="display:flex;justify-content:space-between;gap:1.5%;margin-bottom:12px;">
          <a href="${esc(config.projects[2].url)}" style="width:49.2%;display:block;"><img src="profile/cards/project-3-${mode}.svg" style="width:100%;display:block;" alt="p3"></a>
          <a href="${esc(config.projects[3].url)}" style="width:49.2%;display:block;"><img src="profile/cards/project-4-${mode}.svg" style="width:100%;display:block;" alt="p4"></a>
        </div>
        <div style="display:flex;justify-content:space-between;gap:2%;margin-bottom:12px;">
          ${[0, 1, 2, 3].map((i) => `<a href="${esc(config.links[i].url)}" style="width:23.5%;display:block;"><img src="profile/cards/link-${i + 1}-${mode}.svg" style="width:100%;display:block;" alt="l${i + 1}"></a>`).join('')}
        </div>
        <img src="profile/cards/footer-${mode}.svg" style="width:100%;display:block;" alt="footer">
      </section>
    `;
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(config.username)} — GitHub Profile Cards Preview</title>
<style>
  body{margin:0;padding:24px;background:#111827;font-family:system-ui,-apple-system,sans-serif;display:flex;flex-direction:column;align-items:center;gap:32px;}
</style>
</head>
<body>
${renderCol('dark')}
${renderCol('light')}
</body>
</html>\n`;
}

async function main() {
  const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
  const rawData = fs.existsSync(DATA_PATH) ? JSON.parse(fs.readFileSync(DATA_PATH, 'utf8')) : null;
  const data = rawData ? { ...rawData, isSample: false } : buildSampleData(config);

  fs.mkdirSync(CARDS_DIR, { recursive: true });
  const avatarMatrix = await computeAvatarMatrix(config);

  const fontForHeader = await buildFontCss(`${config.username} ${config.fullName} ${config.role} ${config.location} Theme: Cobalt Squares`);
  const fontForAbout = await buildFontCss(`$ git log --graph --oneline HEAD -> main commits ${config.about.map((a) => a.message + a.date).join(' ')} 0123456789abcdef`);
  const fontForStack = await buildFontCss(`Tech Stack tools ${config.stack.map((s) => s.name).join(' ')}`);
  const fontForStats = await buildFontCss(`GitHub Stats Commits PRs Issues Stars Repos Sample data 0123456789`);
  const fontForLangs = await buildFontCss(`Languages (10x10) Sample data ${data.languages.map((l) => l.name).join(' ')} 0123456789%`);
  const fontForStreak = await buildFontCss(`Contribution Year & Streak TOTAL CONTRIBUTIONS CURRENT STREAK LONGEST STREAK days Less More Highlighted squares show longest streak Sample data 0123456789-.`);
  const fontForProjHead = await buildFontCss(`Featured Projects @${config.username} builds click any card to open`);
  const fontForFooter = await buildFontCss(`$ git push origin main Everything up-to-date`);

  for (const mode of ['light', 'dark']) {
    const pal = config.theme[mode];
    const files = {
      [`header-${mode}.svg`]: renderHeader(config, avatarMatrix, pal, mode, fontForHeader),
      [`about-${mode}.svg`]: renderAbout(config, pal, fontForAbout),
      [`stack-${mode}.svg`]: renderStack(config, pal, fontForStack),
      [`stats-${mode}.svg`]: renderStats(data, pal, fontForStats),
      [`languages-${mode}.svg`]: renderLanguages(data, pal, mode, fontForLangs),
      [`streak-${mode}.svg`]: renderStreak(data, pal, mode, fontForStreak),
      [`projects-heading-${mode}.svg`]: renderProjectsHeading(config, pal, fontForProjHead),
      [`footer-${mode}.svg`]: renderFooter(pal, fontForFooter)
    };
    for (let i = 0; i < 4; i++) {
      const p = config.projects[i];
      const fProj = await buildFontCss(`${p.name} ${p.description} ${p.language} ${(p.tags || []).join(' ')} ->`);
      files[`project-${i + 1}-${mode}.svg`] = renderProjectCard(p, i, pal, fProj);
      const l = config.links[i];
      const fLink = await buildFontCss(`${l.name} ${l.handle}`);
      files[`link-${i + 1}-${mode}.svg`] = renderLinkCard(l, i, pal, fLink);
    }

    for (const [fn, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(CARDS_DIR, fn), content);
    }
  }

  fs.writeFileSync(path.join(ROOT, 'README.md'), buildReadme(config));
  fs.writeFileSync(path.join(ROOT, 'preview.html'), buildPreviewHtml(config));
  console.log(`Rendered 28 SVG cards (${data.isSample ? 'sample data' : 'real GitHub data'}), README.md, and preview.html`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
