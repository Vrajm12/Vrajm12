import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import * as simpleIcons from "simple-icons";
import subsetFont from "subset-font";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data", "github.json");
const CARDS_DIR = path.join(__dirname, "cards");
const README_PATH = path.join(ROOT, "README.md");

const FONT_REGULAR_PATH = path.join(
  ROOT,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-400-normal.woff2"
);
const FONT_BOLD_PATH = path.join(
  ROOT,
  "node_modules",
  "@fontsource",
  "jetbrains-mono",
  "files",
  "jetbrains-mono-latin-700-normal.woff2"
);

// 5x7 pixel font for header name
const PIXEL_FONT = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  " ": ["000", "000", "000", "000", "000", "000", "000"],
};

const LANG_COLORS = {
  TypeScript: "#3178C6",
  Python: "#3572A5",
  JavaScript: "#F1E05A",
  HTML: "#E34C26",
  CSS: "#A855F7",
  "C++": "#F34B7D",
  Dart: "#00B4AB",
  Shell: "#89E051",
  Go: "#00ADD8",
  Rust: "#DEA584",
  Other: "#8B7470",
};

const ICON_BY_SLUG = new Map();
for (const value of Object.values(simpleIcons)) {
  if (value && typeof value === "object" && value.slug) {
    ICON_BY_SLUG.set(value.slug, value);
  }
}

let fontRegularBuf;
let fontBoldBuf;

function esc(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function shortHash(text) {
  return crypto.createHash("sha1").update(text).digest("hex").slice(0, 7);
}

function seededRand(seed) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return () => {
    h += 0x6d2b79f5;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function formatDateShort(iso) {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00Z");
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${months[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

function formatDateRange(start, end) {
  if (!start || !end) return "No active run";
  if (start === end) return formatDateShort(start);
  return `${formatDateShort(start)} – ${formatDateShort(end)}`;
}

function wrapLines(text, maxChars, maxLines = 2) {
  const words = text.split(/\s+/);
  const lines = [];
  let cur = "";
  let idx = 0;
  for (; idx < words.length; idx++) {
    const word = words[idx];
    const next = cur ? `${cur} ${word}` : word;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (lines.length === maxLines - 1) {
        // Last line reached capacity — keep what fits and add ellipsis
        cur = cur.length > maxChars - 1 ? cur.slice(0, maxChars - 1).trimEnd() + "…" : cur + "…";
        break;
      }
      if (cur) lines.push(cur);
      cur = word;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

async function buildFontCss(usedText) {
  const uniqueChars = [...new Set((usedText + " ").split(""))].join("");
  const [subReg, subBold] = await Promise.all([
    subsetFont(fontRegularBuf, uniqueChars, { targetFormat: "woff2" }),
    subsetFont(fontBoldBuf, uniqueChars, { targetFormat: "woff2" }),
  ]);
  return `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url(data:font/woff2;base64,${subReg.toString("base64")}) format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url(data:font/woff2;base64,${subBold.toString("base64")}) format('woff2');
}
text { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
@media (prefers-reduced-motion: reduce) {
  * { animation: none !important; transition: none !important; }
}`;
}

function svgShell({ width, height, title, css, body, colors }) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${esc(title)}">
<title>${esc(title)}</title>
<style>${css}</style>
<rect x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="18" fill="${colors.card}" stroke="${colors.border}" stroke-width="1"/>
${body}
</svg>
`;
}

function sectionHeader(title, cmd, colors, rightText = "", width = 1280) {
  let out = `
  <rect x="36" y="28" width="9" height="9" rx="2" fill="${colors.accent}"/>
  <text x="54" y="37" font-size="14" font-weight="700" fill="${colors.text}">${esc(title)}</text>
  <text x="${54 + title.length * 9.2 + 12}" y="37" font-size="12.5" font-weight="400" fill="${colors.secondary}">${esc(cmd)}</text>`;
  if (rightText) {
    out += `
  <text x="${width - 36}" y="37" text-anchor="end" font-size="12" font-weight="400" fill="${colors.secondary}">${esc(rightText)}</text>`;
  }
  return out;
}

function sampleBadge(colors, width) {
  const bx = width - 134;
  return `
  <rect x="${bx}" y="20" width="98" height="22" rx="6" fill="${colors.tileBg}" stroke="${colors.border}" stroke-width="1"/>
  <text x="${bx + 49}" y="35" text-anchor="middle" font-size="10.5" font-weight="700" fill="${colors.secondary}">Sample data</text>`;
}

/**
 * Process avatar.jpg into a 40x40 grid of shade indices:
 * 0 = empty background square
 * 1..7 = 7 portrait shades from dark -> bright luminance
 */
async function buildPortraitGrid(avatarPath) {
  const N = 40;
  const img = sharp(avatarPath);
  const meta = await img.metadata();
  const w = meta.width || 1000;
  const h = meta.height || 1000;

  // Tight portrait crop centered on face from just above hair to collar
  const side = Math.round(Math.min(w * 0.80, h * 0.66));
  const left = Math.max(0, Math.round((w - side) / 2));
  const top = Math.max(0, Math.round(h * 0.13));
  const safeHeight = Math.min(side, h - top);
  const safeWidth = Math.min(side, w - left);

  const raw = await sharp(avatarPath)
    .extract({ left, top, width: safeWidth, height: safeHeight })
    .resize(N, N, { fit: "cover", kernel: sharp.kernel.lanczos3 })
    .greyscale()
    .raw()
    .toBuffer();

  // Estimate plain background luminance from top corners
  const borderSamples = [];
  for (let x = 0; x < 6; x++) {
    for (let y = 0; y < 6; y++) {
      borderSamples.push(raw[y * N + x], raw[y * N + (N - 1 - x)]);
    }
  }
  borderSamples.sort((a, b) => a - b);
  const bgLuma = borderSamples[Math.floor(borderSamples.length * 0.5)];
  const isLightBg = bgLuma > 180;

  // Flood-fill from outer borders with tight tolerance + head/shoulders guard so hair & collar stay intact
  const isBg = new Uint8Array(N * N);
  const queue = [];
  const bgTol = isLightBg ? 26 : 9;

  const isInsideHeadGuard = (x, y) => {
    const dx = (x - 19.5) / 11.2;
    const dy = (y - 18.5) / 14.2;
    if (dx * dx + dy * dy <= 1.0) return true;
    if (y >= 30 && Math.abs(x - 19.5) <= 13 + (y - 30) * 0.65) return true;
    return false;
  };

  const trySeed = (x, y) => {
    const idx = y * N + x;
    if (isBg[idx] || isInsideHeadGuard(x, y)) return;
    if (Math.abs(raw[idx] - bgLuma) <= bgTol) {
      isBg[idx] = 1;
      queue.push([x, y]);
    }
  };

  for (let x = 0; x < N; x++) trySeed(x, 0);
  for (let y = 0; y < N; y++) {
    trySeed(0, y);
    trySeed(N - 1, y);
  }

  let head = 0;
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  while (head < queue.length) {
    const [cx, cy] = queue[head++];
    for (const [dx, dy] of dirs) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
      const nidx = ny * N + nx;
      if (isBg[nidx] || isInsideHeadGuard(nx, ny)) continue;
      if (Math.abs(raw[nidx] - bgLuma) <= bgTol) {
        isBg[nidx] = 1;
        queue.push([nx, ny]);
      }
    }
  }

  // Gather foreground luminance range for crisp contrast stretching
  const fgVals = [];
  for (let i = 0; i < N * N; i++) {
    if (!isBg[i]) fgVals.push(raw[i]);
  }
  fgVals.sort((a, b) => a - b);
  const lo = fgVals[Math.floor(fgVals.length * 0.03)] ?? 0;
  const hi = fgVals[Math.floor(fgVals.length * 0.98)] ?? 255;
  const span = Math.max(1, hi - lo);

  const grid = [];
  for (let y = 0; y < N; y++) {
    const row = [];
    for (let x = 0; x < N; x++) {
      const idx = y * N + x;
      if (isBg[idx]) {
        row.push(0);
      } else {
        const norm = Math.max(0, Math.min(1, (raw[idx] - lo) / span));
        const boosted = Math.pow(norm, 0.88);
        const level = Math.max(1, Math.min(7, Math.round(1 + boosted * 6)));
        row.push(level);
      }
    }
    grid.push(row);
  }
  return grid;
}

async function renderHeader(config, portraitGrid, mode) {
  const colors = config.colors[mode];
  const width = 1280;
  const height = 420;
  const name = config.displayName.toUpperCase().slice(0, 8);
  const rand = seededRand(`header-${name}-${mode}`);

  // Left: 40x40 portrait grid
  const pX = 44;
  const pY = 40;
  const pCell = 7.2;
  const pGap = 1.3;
  const pStep = pCell + pGap;

  let portraitSvg = "";
  for (let r = 0; r < 40; r++) {
    for (let c = 0; c < 40; c++) {
      const lvl = portraitGrid[r][c];
      let fill;
      if (lvl === 0) {
        fill = colors.portrait[0];
      } else if (mode === "dark") {
        // Dark mode: brighter face pixels -> brighter red/coral shades
        fill = colors.portrait[lvl];
      } else {
        // Light mode: flip shades so facial contours/hair are rich crimson and highlights are soft coral
        fill = colors.portrait[8 - lvl];
      }
      const x = (pX + c * pStep).toFixed(1);
      const y = (pY + r * pStep).toFixed(1);
      if (lvl === 0) {
        portraitSvg += `<rect x="${x}" y="${y}" width="${pCell}" height="${pCell}" rx="1.6" fill="${fill}" opacity="0.55"/>`;
      } else {
        const delay = (((r + c) / 78) * 1.4).toFixed(2);
        portraitSvg += `<rect class="p-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${pCell}" height="${pCell}" rx="1.6" fill="${fill}"/>`;
      }
    }
  }

  // Right: 5x7 pixel font name on contribution grid
  const letters = name.split("");
  const glyphs = letters.map((ch) => PIXEL_FONT[ch] || PIXEL_FONT[" "]);
  const textCols = glyphs.reduce((acc, g, i) => acc + g[0].length + (i > 0 ? 1 : 0), 0);
  const padCols = 2;
  const totalCols = textCols + padCols * 2;
  const totalRows = 9; // 1 row top/bottom padding around 7-row glyphs

  const nAreaX = 428;
  const nAreaW = 808;
  const nStep = Math.floor(nAreaW / totalCols);
  const nGap = Math.max(2, Math.round(nStep * 0.16));
  const nCell = nStep - nGap;
  const gridW = totalCols * nStep - nGap;
  const startX = nAreaX + Math.round((nAreaW - gridW) / 2);
  const startY = 52;

  // Build bitmap of active letter cells
  const activeMap = Array.from({ length: totalRows }, () => Array(totalCols).fill(false));
  let colCursor = padCols;
  for (const glyph of glyphs) {
    const gw = glyph[0].length;
    for (let gr = 0; gr < 7; gr++) {
      for (let gc = 0; gc < gw; gc++) {
        if (glyph[gr][gc] === "1") {
          activeMap[gr + 1][colCursor + gc] = true;
        }
      }
    }
    colCursor += gw + 1;
  }

  let nameGridSvg = "";
  for (let r = 0; r < totalRows; r++) {
    for (let c = 0; c < totalCols; c++) {
      const x = startX + c * nStep;
      const y = startY + r * nStep;
      const isLetter = activeMap[r][c];
      const baseColor = colors.squares[0];
      const randShade = colors.squares[1 + Math.floor(rand() * 3)];

      if (isLetter) {
        const colDelay = (0.35 + (c / totalCols) * 1.15).toFixed(2);
        const sweepDelay = (1.9 + (c / totalCols) * 0.9).toFixed(2);
        nameGridSvg += `<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3.5" fill="${baseColor}"/>`;
        nameGridSvg += `<rect class="n-lit" style="animation-delay:${colDelay}s" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3.5" fill="${colors.accent}"/>`;
        nameGridSvg += `<rect class="n-sweep" opacity="0" style="animation-delay:${sweepDelay}s" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3.5" fill="${mode === "dark" ? "#9CF9F2" : "#7AECE7"}"/>`;
      } else {
        const flashDelay = (rand() * 0.4).toFixed(2);
        nameGridSvg += `<rect x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3.5" fill="${baseColor}"/>`;
        if (rand() > 0.42) {
          nameGridSvg += `<rect class="n-bg" opacity="0" style="animation-delay:${flashDelay}s" x="${x}" y="${y}" width="${nCell}" height="${nCell}" rx="3.5" fill="${randShade}"/>`;
        }
      }
    }
  }

  const textY = startY + totalRows * nStep + 48;
  const infoSvg = `
  <text x="${startX}" y="${textY}" font-size="18.5" font-weight="700" fill="${colors.text}">${esc(config.role)}</text>
  <rect x="${startX}" y="${textY + 21}" width="8" height="8" rx="2" fill="${colors.accent}"/>
  <text x="${startX + 16}" y="${textY + 29}" font-size="14" font-weight="400" fill="${colors.secondary}">${esc(config.location)}</text>
  <text x="${startX + gridW}" y="${textY + 29}" text-anchor="end" font-size="13.5" font-weight="400" fill="${colors.secondary}">@${esc(config.username)}</text>
  `;

  const css =
    (await buildFontCss(`${config.role}${config.location}@${config.username}`)) +
    `
@keyframes popIn {
  0%, 2% { opacity: 0; }
  10%, 84% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
@keyframes bgNoise {
  0%, 10% { opacity: 0.72; }
  18%, 88% { opacity: 0; }
  95%, 100% { opacity: 0.72; }
}
@keyframes letterLit {
  0%, 6% { opacity: 0; }
  14%, 84% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
@keyframes letterSweep {
  0%, 16% { opacity: 0; }
  22% { opacity: 0.85; }
  30%, 100% { opacity: 0; }
}
.p-sq { animation: popIn 12s ease-in-out infinite both; }
.n-bg { animation: bgNoise 12s ease-in-out infinite both; }
.n-lit { animation: letterLit 12s ease-in-out infinite both; }
.n-sweep { animation: letterSweep 12s ease-in-out infinite both; }
@media (prefers-reduced-motion: reduce) {
  .p-sq, .n-lit { opacity: 1 !important; }
  .n-bg, .n-sweep { opacity: 0 !important; }
}`;

  return svgShell({
    width,
    height,
    title: `${config.displayName} — ${config.role}`,
    css,
    body: portraitSvg + nameGridSvg + infoSvg,
    colors,
  });
}

async function renderAbout(config, mode) {
  const colors = config.colors[mode];
  const width = 1280;
  const rowH = 38;
  const startY = 84;
  const rows = config.about;
  const height = startY + rows.length * rowH + 22;
  const lineX = 54;
  const lineTop = startY;
  const lineBottom = startY + (rows.length - 1) * rowH;
  const lineLen = Math.max(1, lineBottom - lineTop);

  let usedText = "about git log --graph (HEAD -> main) ";
  let itemsSvg = `
  <line x1="${lineX}" y1="${lineTop}" x2="${lineX}" y2="${lineBottom}" stroke="${colors.border}" stroke-width="2.5" stroke-linecap="round"/>
  <line class="branch-line" x1="${lineX}" y1="${lineTop}" x2="${lineX}" y2="${lineBottom}" stroke="${colors.accent}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="${lineLen}" stroke-dashoffset="0"/>`;

  rows.forEach((item, idx) => {
    const y = startY + idx * rowH;
    const hash = shortHash(item.message + item.date);
    const delay = (idx * 0.22).toFixed(2);
    usedText += hash + item.message + item.date;

    const isHead = idx === 0;
    const msgX = isHead ? 298 : 162;

    itemsSvg += `
  <g class="commit-row" style="animation-delay:${delay}s">
    ${isHead ? `<circle cx="${lineX}" cy="${y}" r="9" fill="${colors.accent}" opacity="0.22"/>` : ""}
    <circle cx="${lineX}" cy="${y}" r="${isHead ? 5.5 : 4.5}" fill="${isHead ? colors.accent : colors.squares[3]}" stroke="${colors.card}" stroke-width="1.5"/>
    <text x="78" y="${y + 4.5}" font-size="13.5" font-weight="400" fill="${colors.secondary}">${hash}</text>
    ${
      isHead
        ? `<text x="162" y="${y + 4.5}" font-size="13.5" font-weight="700" fill="${colors.accent}">(HEAD -&gt; main)</text>`
        : ""
    }
    <text x="${msgX}" y="${y + 4.5}" font-size="14" font-weight="400" fill="${colors.text}">${esc(item.message)}</text>
    <text x="${width - 36}" y="${y + 4.5}" text-anchor="end" font-size="12.5" font-weight="400" fill="${colors.secondary}">${esc(item.date)}</text>
  </g>`;
  });

  const css =
    (await buildFontCss(usedText)) +
    `
@keyframes drawLine {
  0%, 3% { stroke-dashoffset: ${lineLen}; }
  20%, 84% { stroke-dashoffset: 0; }
  92%, 100% { stroke-dashoffset: ${lineLen}; }
}
@keyframes commitIn {
  0%, 3% { opacity: 0; transform: translateX(-8px); }
  12%, 84% { opacity: 1; transform: translateX(0); }
  92%, 100% { opacity: 0; transform: translateX(-8px); }
}
.branch-line { animation: drawLine 12s ease-in-out infinite both; }
.commit-row { animation: commitIn 12s ease-out infinite both; }
@media (prefers-reduced-motion: reduce) {
  .branch-line { stroke-dashoffset: 0 !important; }
  .commit-row { opacity: 1 !important; transform: none !important; }
}`;

  return svgShell({
    width,
    height,
    title: "About — git log --graph",
    css,
    body: sectionHeader("about", "git log --graph", colors) + itemsSvg,
    colors,
  });
}

function resolveIconColor(hex, mode) {
  // Ensure dark/black brand icons (Next.js, Prisma, Linux, GitHub) are crisp in dark mode
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const luma = 0.299 * r + 0.587 * g + 0.114 * b;
  if (mode === "dark" && luma < 55) return "#FBF3EC";
  if (mode === "light" && luma > 215) return "#1E0B0C";
  return `#${hex}`;
}

async function renderStack(config, mode) {
  const colors = config.colors[mode];
  const width = 1280;
  const cols = 8;
  const items = config.stack.slice(0, 16);
  const rows = Math.ceil(items.length / cols);
  const padX = 36;
  const gap = 14;
  const tileW = Math.floor((width - padX * 2 - gap * (cols - 1)) / cols);
  const tileH = 104;
  const startY = 66;
  const height = startY + rows * tileH + (rows - 1) * gap + 32;

  let usedText = `stack ls ~/stack | wc -l ${items.length} `;
  let tilesSvg = "";

  items.forEach((tool, idx) => {
    const r = Math.floor(idx / cols);
    const c = idx % cols;
    const x = padX + c * (tileW + gap);
    const y = startY + r * (tileH + gap);
    const delay = (idx * 0.09).toFixed(2);
    usedText += tool.name;

    const icon = ICON_BY_SLUG.get(tool.slug);
    const iconColor = icon ? resolveIconColor(icon.hex, mode) : colors.accent;
    const iconSize = 34;
    const ix = x + (tileW - iconSize) / 2;
    const iy = y + 20;

    const iconGraphic = icon
      ? `<g transform="translate(${ix.toFixed(1)}, ${iy.toFixed(1)}) scale(${(iconSize / 24).toFixed(3)})">
          <path d="${icon.path}" fill="${iconColor}"/>
        </g>`
      : `<rect x="${ix + 4}" y="${iy + 4}" width="${iconSize - 8}" height="${iconSize - 8}" rx="6" fill="none" stroke="${colors.accent}" stroke-width="2"/>`;

    const cx = x + tileW / 2;
    const cy = y + tileH / 2;
    tilesSvg += `
  <g class="stack-tile" style="transform-origin:${cx}px ${cy}px; animation-delay:${delay}s">
    <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${colors.tileBg}" stroke="${colors.tileBorder}" stroke-width="1"/>
    ${iconGraphic}
    <text x="${cx}" y="${y + 82}" text-anchor="middle" font-size="12.5" font-weight="400" fill="${colors.text}">${esc(tool.name)}</text>
  </g>`;
  });

  const css =
    (await buildFontCss(usedText)) +
    `
@keyframes flipIn {
  0%, 2% { opacity: 0; transform: scaleX(0.15) scaleY(0.92); }
  10%, 84% { opacity: 1; transform: scaleX(1) scaleY(1); }
  92%, 100% { opacity: 0; transform: scaleX(0.15) scaleY(0.92); }
}
.stack-tile { animation: flipIn 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
@media (prefers-reduced-motion: reduce) {
  .stack-tile { opacity: 1 !important; transform: none !important; }
}`;

  return svgShell({
    width,
    height,
    title: "Tech Stack",
    css,
    body: sectionHeader("stack", `ls ~/stack | wc -l  ${items.length}`, colors) + tilesSvg,
    colors,
  });
}

async function renderStats(config, data, mode) {
  const colors = config.colors[mode];
  const width = 630;
  const height = 340;

  const metrics = [
    { label: "Commits", value: data.stats.commits },
    { label: "PRs", value: data.stats.prs },
    { label: "Issues", value: data.stats.issues },
    { label: "Stars", value: data.stats.stars },
    { label: "Repos", value: data.stats.repos },
  ];

  const maxBlocks = 8;
  const blockW = 54;
  const blockH = 16;
  const blockGap = 5;
  const baseY = 282;
  const colSpacing = 112;
  const startX = 64;

  let usedText = "stats gh api /stats Sample data ";
  let towersSvg = "";

  metrics.forEach((m, colIdx) => {
    const valStr = m.value.toLocaleString("en-US");
    usedText += m.label + valStr;

    const count =
      m.value <= 0 ? 1 : Math.max(1, Math.min(maxBlocks, Math.round(Math.log10(m.value + 1) * 2.9)));
    const x = startX + colIdx * colSpacing;
    const cx = x + blockW / 2;

    // Ghost slots only for the tower itself (up to maxBlocks), keeping number area clean above
    for (let b = 0; b < maxBlocks; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      towersSvg += `<rect x="${x}" y="${by}" width="${blockW}" height="${blockH}" rx="3.5" fill="${colors.squares[0]}" opacity="0.45"/>`;
    }

    // Active dropping blocks from bottom (0) to top (count - 1)
    for (let b = 0; b < count; b++) {
      const by = baseY - (b + 1) * (blockH + blockGap);
      const shadeIdx = Math.min(4, 1 + Math.floor((b / Math.max(1, maxBlocks - 1)) * 3.5));
      const delay = (colIdx * 0.16 + b * 0.08).toFixed(2);
      towersSvg += `<rect class="st-blk" style="animation-delay:${delay}s" x="${x}" y="${by}" width="${blockW}" height="${blockH}" rx="3.5" fill="${colors.squares[shadeIdx]}"/>`;
    }

    const numY = baseY - maxBlocks * (blockH + blockGap) - 12;
    const numDelay = (colIdx * 0.16 + count * 0.08 + 0.05).toFixed(2);
    towersSvg += `<text class="st-num" style="animation-delay:${numDelay}s" x="${cx}" y="${numY}" text-anchor="middle" font-size="16" font-weight="700" fill="${colors.text}">${esc(valStr)}</text>`;
    towersSvg += `<text x="${cx}" y="${baseY + 24}" text-anchor="middle" font-size="12.5" font-weight="400" fill="${colors.secondary}">${esc(m.label)}</text>`;
  });

  const css =
    (await buildFontCss(usedText)) +
    `
@keyframes dropIn {
  0%, 2% { opacity: 0; transform: translateY(-22px); }
  10%, 84% { opacity: 1; transform: translateY(0); }
  92%, 100% { opacity: 0; transform: translateY(8px); }
}
@keyframes numFade {
  0%, 4% { opacity: 0; }
  12%, 84% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
.st-blk { animation: dropIn 12s cubic-bezier(0.22, 1, 0.36, 1) infinite both; }
.st-num { animation: numFade 12s ease-out infinite both; }
@media (prefers-reduced-motion: reduce) {
  .st-blk, .st-num { opacity: 1 !important; transform: none !important; }
}`;

  const body =
    sectionHeader("stats", "gh api /stats", colors) +
    (data.isSample ? sampleBadge(colors, width) : "") +
    towersSvg;

  return svgShell({ width, height, title: "GitHub Stats", css, body, colors });
}

function allocate100Squares(languages) {
  if (!languages.length) return [];
  const top = languages.slice(0, 5);
  const restPct = languages.slice(5).reduce((s, l) => s + l.percent, 0);
  const buckets = top.map((l) => ({
    name: l.name,
    color: LANG_COLORS[l.name] || l.color || "#E1141A",
    percent: l.percent,
  }));
  if (restPct >= 0.5) {
    buckets.push({ name: "Other", color: LANG_COLORS.Other, percent: Number(restPct.toFixed(2)) });
  }

  const totalPct = buckets.reduce((s, b) => s + b.percent, 0) || 100;
  const exact = buckets.map((b) => (b.percent / totalPct) * 100);
  const floors = exact.map((v) => Math.floor(v));
  let remainder = 100 - floors.reduce((s, v) => s + v, 0);

  const order = exact
    .map((v, i) => ({ i, frac: v - floors[i] }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < remainder; k++) {
    floors[order[k % order.length].i] += 1;
  }

  return buckets.map((b, i) => ({ ...b, squares: floors[i] }));
}

async function renderLanguages(config, data, mode) {
  const colors = config.colors[mode];
  const width = 630;
  const height = 340;
  const buckets = allocate100Squares(data.languages);

  // Build 100-square flat array
  const flatColors = [];
  for (const b of buckets) {
    for (let i = 0; i < b.squares; i++) flatColors.push(b.color);
  }
  while (flatColors.length < 100) flatColors.push(colors.squares[0]);

  const gX = 36;
  const gY = 74;
  const cell = 19;
  const gap = 4;
  const step = cell + gap;

  let gridSvg = "";
  for (let i = 0; i < 100; i++) {
    const r = Math.floor(i / 10);
    const c = i % 10;
    const x = gX + c * step;
    const y = gY + r * step;
    const delay = (i * 0.022).toFixed(2);
    gridSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.5" fill="${colors.squares[0]}"/>`;
    gridSvg += `<rect class="lg-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3.5" fill="${flatColors[i]}"/>`;
  }

  let usedText = "languages cloc --percent 1 square = 1% Sample data ";
  let legendSvg = "";
  const legX = 300;
  const legY = 88;
  buckets.forEach((b, idx) => {
    const y = legY + idx * 36;
    const pctStr = `${b.squares}%`;
    usedText += b.name + pctStr;
    const delay = (0.25 + idx * 0.14).toFixed(2);
    legendSvg += `
  <g class="lg-row" style="animation-delay:${delay}s">
    <rect x="${legX}" y="${y - 11}" width="13" height="13" rx="3" fill="${b.color}"/>
    <text x="${legX + 24}" y="${y}" font-size="14" font-weight="700" fill="${colors.text}">${esc(b.name)}</text>
    <text x="${width - 36}" y="${y}" text-anchor="end" font-size="14" font-weight="400" fill="${colors.secondary}">${pctStr}</text>
  </g>`;
  });

  legendSvg += `<text x="${legX}" y="302" font-size="11.5" font-weight="400" fill="${colors.secondary}">1 square = 1% of codebase</text>`;

  const css =
    (await buildFontCss(usedText)) +
    `
@keyframes sqFill {
  0%, 2% { opacity: 0; }
  8%, 84% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
.lg-sq { animation: sqFill 12s ease-out infinite both; }
.lg-row { animation: sqFill 12s ease-out infinite both; }
@media (prefers-reduced-motion: reduce) {
  .lg-sq, .lg-row { opacity: 1 !important; }
}`;

  const body =
    sectionHeader("languages", "cloc --percent", colors) +
    (data.isSample ? sampleBadge(colors, width) : "") +
    gridSvg +
    legendSvg;

  return svgShell({ width, height, title: "Top Languages", css, body, colors });
}

async function renderStreak(config, data, mode) {
  const colors = config.colors[mode];
  const width = 1280;
  const height = 286;

  const weeks = data.calendar.weeks.slice(-53);
  const maxDayCount = Math.max(
    1,
    ...weeks.flatMap((w) => w.contributionDays.map((d) => d.contributionCount))
  );
  const longestSet = new Map();
  (data.streaks.longest.dates || []).forEach((date, i) => longestSet.set(date, i));

  const gX = 36;
  const gY = 90;
  const cell = 11.5;
  const gap = 3;
  const step = cell + gap;

  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let usedText = "streak git log --since=\"1 year\" Total Contributions Current Streak Longest Streak Sample data days d – ";

  let calSvg = "";
  let lastMonth = -1;
  weeks.forEach((week, wIdx) => {
    const firstDay = week.contributionDays[0];
    if (firstDay) {
      const m = new Date(firstDay.date + "T00:00:00Z").getUTCMonth();
      if (m !== lastMonth && wIdx < weeks.length - 1) {
        lastMonth = m;
        const mLabel = months[m];
        usedText += mLabel;
        calSvg += `<text x="${(gX + wIdx * step).toFixed(1)}" y="${gY - 12}" font-size="11" font-weight="400" fill="${colors.secondary}">${mLabel}</text>`;
      }
    }

    week.contributionDays.forEach((day) => {
      const x = (gX + wIdx * step).toFixed(1);
      const y = (gY + day.weekday * step).toFixed(1);
      const cnt = day.contributionCount;
      let level = 0;
      if (cnt > 0) {
        const ratio = cnt / maxDayCount;
        level = ratio > 0.7 ? 4 : ratio > 0.4 ? 3 : ratio > 0.15 ? 2 : 1;
      }

      const baseDelay = ((wIdx / Math.max(1, weeks.length)) * 0.9).toFixed(2);
      calSvg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${colors.squares[0]}"/>`;
      if (level > 0) {
        calSvg += `<rect class="cal-sq" style="animation-delay:${baseDelay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${colors.squares[level]}"/>`;
      }

      if (longestSet.has(day.date)) {
        const sIdx = longestSet.get(day.date);
        const sDelay = (1.3 + sIdx * 0.11).toFixed(2);
        const glowColor = mode === "dark" ? "#6CF7EC" : "#076363";
        calSvg += `<rect class="streak-hi" style="animation-delay:${sDelay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${glowColor}" stroke="${colors.text}" stroke-width="0.9"/>`;
      }
    });
  });

  // Legend below graph
  const legY = gY + 7 * step + 20;
  usedText += "LessMoreLongest streak";
  calSvg += `<text x="${gX}" y="${legY + 9}" font-size="11" fill="${colors.secondary}">Less</text>`;
  colors.squares.forEach((col, i) => {
    calSvg += `<rect x="${gX + 36 + i * 15}" y="${legY}" width="11" height="11" rx="2.5" fill="${col}"/>`;
  });
  calSvg += `<text x="${gX + 116}" y="${legY + 9}" font-size="11" fill="${colors.secondary}">More</text>`;
  calSvg += `<rect x="${gX + 178}" y="${legY}" width="11" height="11" rx="2.5" fill="${mode === "dark" ? "#6CF7EC" : "#076363"}" stroke="${colors.text}" stroke-width="0.8"/>`;
  calSvg += `<text x="${gX + 196}" y="${legY + 9}" font-size="11" fill="${colors.secondary}">Longest streak</text>`;

  // Right stats panel
  const pX = 838;
  const pW = width - pX - 36;
  const totalStr = data.calendar.totalContributions.toLocaleString("en-US");
  const curStr = `${data.streaks.current.count}d`;
  const longStr = `${data.streaks.longest.count}d`;
  const totalRange = "Last 12 months";
  const curRange = formatDateRange(data.streaks.current.start, data.streaks.current.end);
  const longRange = formatDateRange(data.streaks.longest.start, data.streaks.longest.end);
  usedText += totalStr + curStr + longStr + totalRange + curRange + longRange;

  const cards = [
    { label: "Total Contributions", value: totalStr, sub: totalRange, accent: false },
    { label: "Current Streak", value: curStr, sub: curRange, accent: false },
    { label: "Longest Streak", value: longStr, sub: longRange, accent: true },
  ];

  let statsPanel = "";
  cards.forEach((c, idx) => {
    const cy = 62 + idx * 68;
    const delay = (0.3 + idx * 0.18).toFixed(2);
    statsPanel += `
  <g class="cal-sq" style="animation-delay:${delay}s">
    <rect x="${pX}" y="${cy}" width="${pW}" height="58" rx="10" fill="${colors.tileBg}" stroke="${c.accent ? colors.accent : colors.tileBorder}" stroke-width="1"/>
    <text x="${pX + 16}" y="${cy + 24}" font-size="12" font-weight="400" fill="${colors.secondary}">${esc(c.label)}</text>
    <text x="${pX + 16}" y="${cy + 44}" font-size="11" font-weight="400" fill="${colors.secondary}" opacity="0.85">${esc(c.sub)}</text>
    <text x="${pX + pW - 16}" y="${cy + 37}" text-anchor="end" font-size="23" font-weight="700" fill="${c.accent ? colors.accent : colors.text}">${esc(c.value)}</text>
  </g>`;
  });

  const css =
    (await buildFontCss(usedText)) +
    `
@keyframes calIn {
  0%, 2% { opacity: 0; }
  10%, 84% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
@keyframes streakPulse {
  0%, 10% { opacity: 0; }
  18%, 84% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
.cal-sq { animation: calIn 13s ease-out infinite both; }
.streak-hi { animation: streakPulse 13s ease-out infinite both; }
@media (prefers-reduced-motion: reduce) {
  .cal-sq, .streak-hi { opacity: 1 !important; }
}`;

  const body =
    sectionHeader("streak", 'git log --since="1 year"', colors) +
    (data.isSample ? sampleBadge(colors, width) : "") +
    calSvg +
    statsPanel;

  return svgShell({ width, height, title: "Contribution Streak", css, body, colors });
}

async function renderActivity(config, data, mode) {
  const colors = config.colors[mode];
  const width = 1280;
  const height = 264;

  const allDays = data.calendar.weeks.flatMap((w) => w.contributionDays);
  const last30 = allDays.slice(-30);
  const last30Total = last30.reduce((s, d) => s + d.contributionCount, 0);
  const max30 = Math.max(1, ...last30.map((d) => d.contributionCount));

  // Weekday rhythm across full year (0=Sun..6=Sat -> display Mon..Sun)
  const weekdayTotals = [0, 0, 0, 0, 0, 0, 0];
  for (const d of allDays) {
    if (d.weekday >= 0 && d.weekday <= 6) weekdayTotals[d.weekday] += d.contributionCount;
  }
  const orderedDays = [
    { label: "Mon", val: weekdayTotals[1] },
    { label: "Tue", val: weekdayTotals[2] },
    { label: "Wed", val: weekdayTotals[3] },
    { label: "Thu", val: weekdayTotals[4] },
    { label: "Fri", val: weekdayTotals[5] },
    { label: "Sat", val: weekdayTotals[6] },
    { label: "Sun", val: weekdayTotals[0] },
  ];
  const maxWd = Math.max(1, ...orderedDays.map((d) => d.val));

  let usedText = `activity git shortlog --since="30 days" ${last30Total} contributions (30d) Weekly rhythm Mon Tue Wed Thu Fri Sat Sun Sample data `;

  // Left: 30-day contribution square equalizer (30 cols x 8 rows)
  const eqX = 36;
  const eqBaseY = 222;
  const eqCols = last30.length;
  const eqRows = 8;
  const eqCell = 13;
  const eqGap = 4;
  const eqStepX = 24.5;
  const eqStepY = eqCell + eqGap;

  let eqSvg = `<text x="${eqX}" y="68" font-size="11.5" font-weight="400" fill="${colors.secondary}">Last 30 days · ${last30Total} contributions</text>`;

  last30.forEach((day, colIdx) => {
    const x = (eqX + colIdx * eqStepX).toFixed(1);
    const activeRows =
      day.contributionCount === 0
        ? 0
        : Math.max(1, Math.min(eqRows, Math.ceil((day.contributionCount / max30) * eqRows)));

    for (let r = 0; r < eqRows; r++) {
      const y = eqBaseY - (r + 1) * eqStepY;
      eqSvg += `<rect x="${x}" y="${y}" width="${eqCell}" height="${eqCell}" rx="3" fill="${colors.squares[0]}" opacity="0.5"/>`;
      if (r < activeRows) {
        const shadeIdx = Math.min(4, 1 + Math.floor((r / Math.max(1, eqRows - 1)) * 3.5));
        const delay = (colIdx * 0.045 + r * 0.05).toFixed(2);
        eqSvg += `<rect class="eq-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${eqCell}" height="${eqCell}" rx="3" fill="${colors.squares[shadeIdx]}"/>`;
      }
    }
    if (colIdx === 0 || colIdx === 14 || colIdx === eqCols - 1) {
      const lbl = formatDateShort(day.date);
      usedText += lbl;
      const anchor = colIdx === 0 ? "start" : colIdx === eqCols - 1 ? "end" : "middle";
      const lx = colIdx === eqCols - 1 ? Number(x) + eqCell : colIdx === 14 ? Number(x) + eqCell / 2 : Number(x);
      eqSvg += `<text x="${lx.toFixed(1)}" y="${eqBaseY + 20}" text-anchor="${anchor}" font-size="10.5" fill="${colors.secondary}">${esc(lbl)}</text>`;
    }
  });

  // Divider
  const divX = 804;
  eqSvg += `<line x1="${divX}" y1="62" x2="${divX}" y2="232" stroke="${colors.border}" stroke-width="1"/>`;

  // Right: Weekly rhythm (Mon..Sun, 14 squares per row)
  const rX = 832;
  const rSqX = 876;
  const rSquares = 14;
  const rCell = 12;
  const rGap = 4;
  let rhythmSvg = `<text x="${rX}" y="68" font-size="11.5" font-weight="400" fill="${colors.secondary}">Weekly shipping rhythm (1y)</text>`;

  orderedDays.forEach((d, rowIdx) => {
    const y = 90 + rowIdx * 21;
    const filled = d.val === 0 ? 0 : Math.max(1, Math.round((d.val / maxWd) * rSquares));
    const valStr = String(d.val);
    usedText += valStr;
    rhythmSvg += `<text x="${rX}" y="${y + 10}" font-size="11.5" font-weight="700" fill="${colors.secondary}">${d.label}</text>`;
    for (let s = 0; s < rSquares; s++) {
      const sx = rSqX + s * (rCell + rGap);
      rhythmSvg += `<rect x="${sx}" y="${y}" width="${rCell}" height="${rCell}" rx="2.5" fill="${colors.squares[0]}" opacity="0.55"/>`;
      if (s < filled) {
        const shadeIdx = Math.min(4, 1 + Math.floor((s / Math.max(1, rSquares - 1)) * 3.5));
        const delay = (0.2 + rowIdx * 0.08 + s * 0.035).toFixed(2);
        rhythmSvg += `<rect class="eq-sq" style="animation-delay:${delay}s" x="${sx}" y="${y}" width="${rCell}" height="${rCell}" rx="2.5" fill="${colors.squares[shadeIdx]}"/>`;
      }
    }
    rhythmSvg += `<text x="${width - 36}" y="${y + 10}" text-anchor="end" font-size="11.5" font-weight="400" fill="${colors.text}">${valStr}</text>`;
  });

  const css =
    (await buildFontCss(usedText)) +
    `
@keyframes eqPop {
  0%, 2% { opacity: 0; transform: scale(0.75); }
  10%, 84% { opacity: 1; transform: scale(1); }
  92%, 100% { opacity: 0; transform: scale(0.75); }
}
.eq-sq { transform-box: fill-box; transform-origin: center; animation: eqPop 12s ease-out infinite both; }
@media (prefers-reduced-motion: reduce) {
  .eq-sq { opacity: 1 !important; transform: none !important; }
}`;

  const body =
    sectionHeader("activity", 'git shortlog --since="30 days"', colors) +
    (data.isSample ? sampleBadge(colors, width) : "") +
    eqSvg +
    rhythmSvg;

  return svgShell({ width, height, title: "30-Day Activity Velocity & Weekly Rhythm", css, body, colors });
}

async function renderHighlightsHeader(config, mode) {
  const colors = config.colors[mode];
  const width = 1280;
  const height = 66;
  const right = "venture & publication";
  const usedText = `highlights cat ~/venture-and-research.md ${right}`;
  const css = await buildFontCss(usedText);

  const body = `
  <rect x="36" y="29" width="9" height="9" rx="2" fill="${colors.accent}"/>
  <text x="54" y="38" font-size="14" font-weight="700" fill="${colors.text}">highlights</text>
  <text x="158" y="38" font-size="12.5" font-weight="400" fill="${colors.secondary}">cat ~/venture-and-research.md</text>
  <text x="${width - 36}" y="38" text-anchor="end" font-size="12.5" font-weight="400" fill="${colors.secondary}">${esc(right)}</text>`;

  return svgShell({ width, height, title: "Venture & Research Highlights", css, body, colors });
}

async function renderHighlightCard({ kind, badge, title, subtitle, summary, footerLeft, tags }, config, mode) {
  const colors = config.colors[mode];
  const width = 630;
  const height = 208;
  const descLines = wrapLines(summary, 52, 2);
  const usedText = `${badge} ${title} ${subtitle} ${descLines.join(" ")} ${footerLeft} ${tags.join(" ")} ↗`;

  // Animated 4x4 square emblem top-right
  const rand = seededRand(`hi-${kind}-${title}`);
  const emX = width - 86;
  const emY = 24;
  let emblemSvg = "";
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const x = emX + c * 11;
      const y = emY + r * 11;
      const on = kind === "venture" ? (r === 0 || c === 1 || c === 2) : ((r + c) % 2 === 0 || r === 3);
      const shade = on ? colors.squares[2 + Math.floor(rand() * 3)] : colors.squares[0];
      const delay = ((r + c) * 0.1).toFixed(2);
      emblemSvg += `<rect class="${on ? "hi-sq" : ""}" ${on ? `style="animation-delay:${delay}s"` : ""} x="${x}" y="${y}" width="8" height="8" rx="2" fill="${shade}" ${on ? "" : 'opacity="0.45"'}/>`;
    }
  }

  let tagsSvg = "";
  let tagCursor = width - 30;
  for (let i = tags.length - 1; i >= 0; i--) {
    const tag = tags[i];
    const tw = Math.max(54, Math.round(tag.length * 7.2 + 18));
    tagCursor -= tw;
    tagsSvg += `
    <rect x="${tagCursor}" y="156" width="${tw}" height="24" rx="6" fill="${colors.tileBg}" stroke="${colors.tileBorder}" stroke-width="1"/>
    <text x="${tagCursor + tw / 2}" y="172" text-anchor="middle" font-size="11" font-weight="400" fill="${colors.secondary}">${esc(tag)}</text>`;
    tagCursor -= 8;
  }

  const body = `
  <g class="hi-card">
    <rect x="30" y="24" width="${Math.round(badge.length * 7.4 + 20)}" height="22" rx="6" fill="${colors.tileBg}" stroke="${colors.accent}" stroke-width="1"/>
    <text x="${30 + Math.round(badge.length * 7.4 + 20) / 2}" y="39" text-anchor="middle" font-size="10.5" font-weight="700" fill="${colors.accent}">${esc(badge)}</text>
    ${emblemSvg}
    <text x="30" y="74" font-size="17" font-weight="700" fill="${colors.text}">${esc(title)} ↗</text>
    <text x="30" y="95" font-size="12" font-weight="700" fill="${colors.secondary}">${esc(subtitle)}</text>
    <text x="30" y="121" font-size="13" font-weight="400" fill="${colors.secondary}">${esc(descLines[0] || "")}</text>
    ${descLines[1] ? `<text x="30" y="140" font-size="13" font-weight="400" fill="${colors.secondary}">${esc(descLines[1])}</text>` : ""}
    <rect x="30" y="164" width="8" height="8" rx="2" fill="${colors.accent}"/>
    <text x="45" y="172" font-size="11.5" font-weight="700" fill="${colors.text}">${esc(footerLeft)}</text>
    ${tagsSvg}
  </g>`;

  const css =
    (await buildFontCss(usedText)) +
    `
@keyframes hiIn {
  0%, 2% { opacity: 0; transform: translateY(6px); }
  12%, 84% { opacity: 1; transform: translateY(0); }
  92%, 100% { opacity: 0; transform: translateY(6px); }
}
@keyframes hiSq {
  0%, 5% { opacity: 0; }
  14%, 84% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
.hi-card { animation: hiIn 12s ease-out infinite both; }
.hi-sq { animation: hiSq 12s ease-out infinite both; }
@media (prefers-reduced-motion: reduce) {
  .hi-card, .hi-sq { opacity: 1 !important; transform: none !important; }
}`;

  return svgShell({ width, height, title: `${title} — ${subtitle}`, css, body, colors });
}

async function renderProjectsHeader(config, mode) {
  const colors = config.colors[mode];
  const width = 1280;
  const height = 66;
  const right = `${config.projects.length} repositories`;
  const usedText = `projects ls ~/projects ${right}`;
  const css = await buildFontCss(usedText);

  const body = `
  <rect x="36" y="29" width="9" height="9" rx="2" fill="${colors.accent}"/>
  <text x="54" y="38" font-size="14" font-weight="700" fill="${colors.text}">projects</text>
  <text x="142" y="38" font-size="12.5" font-weight="400" fill="${colors.secondary}">ls ~/projects</text>
  <text x="${width - 36}" y="38" text-anchor="end" font-size="12.5" font-weight="400" fill="${colors.secondary}">${esc(right)}</text>`;

  return svgShell({ width, height, title: "Projects", css, body, colors });
}

async function renderProjectCard(project, index, config, mode) {
  const colors = config.colors[mode];
  const width = 630;
  const height = 192;
  const langColor = LANG_COLORS[project.language] || colors.accent;
  const descLines = wrapLines(project.description, 56, 2);

  let usedText = `${project.name} ${project.language} ${descLines.join(" ")} ${project.tags.join(" ")} ↗`;

  // Decorative mini contribution strip across top-right
  let stripSvg = "";
  const rand = seededRand(`proj-${project.name}`);
  for (let i = 0; i < 8; i++) {
    const shade = colors.squares[1 + Math.floor(rand() * 4)];
    const delay = (i * 0.08 + index * 0.06).toFixed(2);
    const sx = width - 36 - (8 - i) * 12 - 22;
    stripSvg += `<rect class="pr-sq" style="animation-delay:${delay}s" x="${sx}" y="27" width="8.5" height="8.5" rx="2" fill="${shade}"/>`;
  }

  // Tags right-aligned at bottom
  let tagsSvg = "";
  let tagCursor = width - 30;
  for (let i = project.tags.length - 1; i >= 0; i--) {
    const tag = project.tags[i];
    const tw = Math.max(48, Math.round(tag.length * 7.6 + 20));
    tagCursor -= tw;
    tagsSvg += `
    <rect x="${tagCursor}" y="138" width="${tw}" height="24" rx="6" fill="${colors.tileBg}" stroke="${colors.tileBorder}" stroke-width="1"/>
    <text x="${tagCursor + tw / 2}" y="154" text-anchor="middle" font-size="11.5" font-weight="400" fill="${colors.secondary}">${esc(tag)}</text>`;
    tagCursor -= 8;
  }

  const body = `
  <g class="pr-card" style="animation-delay:${(index * 0.1).toFixed(2)}s">
    <rect x="30" y="27" width="10" height="10" rx="2.5" fill="${colors.accent}"/>
    <text x="49" y="37" font-size="16.5" font-weight="700" fill="${colors.text}">${esc(project.name)}</text>
    ${stripSvg}
    <text x="${width - 30}" y="37" text-anchor="end" font-size="15" font-weight="700" fill="${colors.secondary}">↗</text>
    <text x="30" y="76" font-size="13.5" font-weight="400" fill="${colors.secondary}">${esc(descLines[0] || "")}</text>
    ${descLines[1] ? `<text x="30" y="98" font-size="13.5" font-weight="400" fill="${colors.secondary}">${esc(descLines[1])}</text>` : ""}
    <circle cx="36" cy="150" r="5" fill="${langColor}"/>
    <text x="49" y="154" font-size="12.5" font-weight="700" fill="${colors.text}">${esc(project.language)}</text>
    ${tagsSvg}
  </g>`;

  const css =
    (await buildFontCss(usedText)) +
    `
@keyframes prIn {
  0%, 2% { opacity: 0; transform: translateY(6px); }
  12%, 84% { opacity: 1; transform: translateY(0); }
  92%, 100% { opacity: 0; transform: translateY(6px); }
}
@keyframes sqPop {
  0%, 4% { opacity: 0; }
  12%, 84% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
.pr-card { animation: prIn 12s ease-out infinite both; }
.pr-sq { animation: sqPop 12s ease-out infinite both; }
@media (prefers-reduced-motion: reduce) {
  .pr-card, .pr-sq { opacity: 1 !important; transform: none !important; }
}`;

  return svgShell({
    width,
    height,
    title: `${project.name} — ${project.description}`,
    css,
    body,
    colors,
  });
}

function customLinkIcon(name, color) {
  if (name === "globe") {
    return `<g stroke="${color}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="9.5"/>
      <line x1="2.5" y1="12" x2="21.5" y2="12"/>
      <path d="M12 2.5a14.5 14.5 0 0 1 0 19a14.5 14.5 0 0 1 0-19z"/>
    </g>`;
  }
  if (name === "mail") {
    return `<g stroke="${color}" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/>
      <path d="M3.5 6l8.5 6.5L20.5 6"/>
    </g>`;
  }
  if (name === "linkedin") {
    return `<g fill="${color}">
      <path d="M4.98 3.5C4.98 4.88 3.87 6 2.5 6S0 4.88 0 3.5 1.12 1 2.5 1 4.98 2.12 4.98 3.5zM.5 8h4V23h-4V8zm7.5 0h3.8v2.05h.05c.53-1 1.83-2.05 3.77-2.05 4.03 0 4.78 2.65 4.78 6.1V23h-4v-7.85c0-1.87-.03-4.28-2.61-4.28-2.61 0-3.01 2.04-3.01 4.14V23h-4V8z"/>
    </g>`;
  }
  const si = ICON_BY_SLUG.get(name);
  if (si) {
    return `<path d="${si.path}" fill="${color}"/>`;
  }
  return `<rect x="4" y="4" width="16" height="16" rx="3" fill="none" stroke="${color}" stroke-width="2"/>`;
}

async function renderLinkCard(link, index, config, mode) {
  const colors = config.colors[mode];
  const width = 296;
  const height = 84;
  const usedText = `${link.label} ${link.handle} ↗`;
  const delay = (index * 0.14).toFixed(2);

  const body = `
  <g class="lk-card" style="animation-delay:${delay}s">
    <rect x="16" y="18" width="48" height="48" rx="11" fill="${colors.tileBg}" stroke="${colors.tileBorder}" stroke-width="1"/>
    <g transform="translate(28, 30) scale(1)">
      ${customLinkIcon(link.icon, colors.accent)}
    </g>
    <text x="78" y="38" font-size="14.5" font-weight="700" fill="${colors.text}">${esc(link.label)}</text>
    <text x="78" y="58" font-size="11.5" font-weight="400" fill="${colors.secondary}">${esc(link.handle)}</text>
    <text x="${width - 18}" y="38" text-anchor="end" font-size="13" font-weight="700" fill="${colors.secondary}">↗</text>
  </g>`;

  const css =
    (await buildFontCss(usedText)) +
    `
@keyframes lkIn {
  0%, 2% { opacity: 0; transform: translateY(5px); }
  12%, 84% { opacity: 1; transform: translateY(0); }
  92%, 100% { opacity: 0; transform: translateY(5px); }
}
.lk-card { animation: lkIn 12s ease-out infinite both; }
@media (prefers-reduced-motion: reduce) {
  .lk-card { opacity: 1 !important; transform: none !important; }
}`;

  return svgShell({
    width,
    height,
    title: `${link.label} — ${link.handle}`,
    css,
    body,
    colors,
  });
}

async function renderFooter(config, mode) {
  const colors = config.colors[mode];
  const width = 1280;
  const height = 96;
  const count = 34;
  const barX = 330;
  const barY = 41;
  const cell = 14;
  const gap = 4;

  let barSvg = "";
  for (let i = 0; i < count; i++) {
    const x = barX + i * (cell + gap);
    const delay = (0.3 + i * 0.055).toFixed(2);
    const shadeIdx = i < 8 ? 2 : i < 20 ? 3 : 4;
    barSvg += `<rect x="${x}" y="${barY}" width="${cell}" height="${cell}" rx="3" fill="${colors.squares[0]}"/>`;
    barSvg += `<rect class="ft-sq" style="animation-delay:${delay}s" x="${x}" y="${barY}" width="${cell}" height="${cell}" rx="3" fill="${colors.squares[shadeIdx]}"/>`;
  }

  const usedText = "$ git push origin main Everything up-to-date";
  const body = `
  <text x="36" y="53" font-size="14.5" font-weight="700" fill="${colors.accent}">$</text>
  <text x="54" y="53" font-size="14.5" font-weight="400" fill="${colors.text}">git push origin main</text>
  ${barSvg}
  <text class="ft-done" x="${width - 36}" y="53" text-anchor="end" font-size="14" font-weight="700" fill="${colors.secondary}">Everything up-to-date</text>`;

  const css =
    (await buildFontCss(usedText)) +
    `
@keyframes ftFill {
  0%, 3% { opacity: 0; }
  8%, 84% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
@keyframes ftDone {
  0%, 19% { opacity: 0; }
  25%, 84% { opacity: 1; }
  92%, 100% { opacity: 0; }
}
.ft-sq { animation: ftFill 12s ease-out infinite both; }
.ft-done { animation: ftDone 12s ease-out infinite both; }
@media (prefers-reduced-motion: reduce) {
  .ft-sq, .ft-done { opacity: 1 !important; }
}`;

  return svgShell({
    width,
    height,
    title: "git push origin main — Everything up-to-date",
    css,
    body,
    colors,
  });
}

function buildSampleData(username) {
  const rand = seededRand(`sample-${username}`);
  const weeks = [];
  const today = new Date();
  const start = new Date(today);
  start.setUTCDate(start.getUTCDate() - 52 * 7 - start.getUTCDay());

  let total = 0;
  const cursor = new Date(start);
  for (let w = 0; w < 53; w++) {
    const days = [];
    for (let d = 0; d < 7; d++) {
      const iso = cursor.toISOString().slice(0, 10);
      const count = rand() > 0.45 ? Math.floor(rand() * 8) + 1 : 0;
      total += count;
      days.push({ date: iso, contributionCount: count, weekday: d });
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
    weeks.push({ contributionDays: days });
  }

  return {
    isSample: true,
    username,
    stats: { commits: 420, prs: 28, issues: 19, stars: 24, repos: 18, followers: 42 },
    languages: [
      { name: "TypeScript", color: "#3178C6", percent: 46 },
      { name: "Python", color: "#3572A5", percent: 28 },
      { name: "JavaScript", color: "#F1E05A", percent: 14 },
      { name: "HTML", color: "#E34C26", percent: 7 },
      { name: "CSS", color: "#A855F7", percent: 5 },
    ],
    calendar: { totalContributions: total, weeks },
    streaks: {
      longest: { count: 14, start: weeks[20].contributionDays[0].date, end: weeks[21].contributionDays[6].date, dates: weeks.slice(20, 22).flatMap((w) => w.contributionDays.map((d) => d.date)) },
      current: { count: 5, start: weeks[51].contributionDays[2].date, end: weeks[51].contributionDays[6].date },
    },
  };
}

function pictureTag(name, alt, widthAttr) {
  return `<picture><source media="(prefers-color-scheme: dark)" srcset="./profile/cards/${name}-dark.svg"><source media="(prefers-color-scheme: light)" srcset="./profile/cards/${name}-light.svg"><img src="./profile/cards/${name}-dark.svg" width="${widthAttr}" alt="${esc(alt)}"></picture>`;
}

function buildReadme(config) {
  const lines = [];
  lines.push(`<div align="center">`);
  lines.push("");
  lines.push(pictureTag("header", `${config.displayName} — ${config.role}`, "100%"));
  lines.push("");
  lines.push(pictureTag("about", `About ${config.displayName} as git log`, "100%"));
  lines.push("");
  lines.push(pictureTag("stack", `Tech stack of ${config.displayName}`, "100%"));
  lines.push("");
  lines.push(
    `<p align="center">${pictureTag("stats", `GitHub stats for @${config.username}`, "49%")} ${pictureTag("languages", `Top languages for @${config.username}`, "49%")}</p>`
  );
  lines.push("");
  lines.push(pictureTag("streak", `Contribution graph and streak for @${config.username}`, "100%"));
  lines.push("");
  lines.push(pictureTag("activity", `30-day activity velocity and weekly shipping rhythm for @${config.username}`, "100%"));
  lines.push("");
  lines.push(pictureTag("projects-header", "Projects", "100%"));
  lines.push("");

  // Pair projects 2 per row at 49% width
  for (let i = 0; i < config.projects.length; i += 2) {
    const p1 = config.projects[i];
    const p2 = config.projects[i + 1];
    const a1 = `<a href="${p1.url}">${pictureTag(`project-${i + 1}`, `${p1.name}: ${p1.description}`, "49%")}</a>`;
    if (p2) {
      const a2 = `<a href="${p2.url}">${pictureTag(`project-${i + 2}`, `${p2.name}: ${p2.description}`, "49%")}</a>`;
      lines.push(`<p align="center">${a1} ${a2}</p>`);
    } else {
      lines.push(`<p align="center">${a1}</p>`);
    }
  }

  if (config.venture && config.research) {
    lines.push("");
    lines.push(pictureTag("highlights-header", "Venture & Research Highlights", "100%"));
    lines.push("");
    const vLink = `<a href="${config.venture.url}">${pictureTag("venture", `${config.venture.name} — ${config.venture.role}`, "49%")}</a>`;
    const rLink = `<a href="${config.research.url}">${pictureTag("research", `${config.research.title} — ${config.research.venue}`, "49%")}</a>`;
    lines.push(`<p align="center">${vLink} ${rLink}</p>`);
  }

  lines.push("");
  const linkTags = config.links.map(
    (l, idx) => `<a href="${l.url}">${pictureTag(`link-${idx + 1}`, `${l.label}: ${l.handle}`, "23%")}</a>`
  );
  lines.push(`<p align="center">${linkTags.join(" ")}</p>`);
  lines.push("");
  lines.push(pictureTag("footer", "git push origin main — Everything up-to-date", "100%"));
  lines.push("");
  lines.push(`</div>`);
  lines.push("");
  return lines.join("\n");
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  [fontRegularBuf, fontBoldBuf] = await Promise.all([
    fs.readFile(FONT_REGULAR_PATH),
    fs.readFile(FONT_BOLD_PATH),
  ]);

  let data;
  try {
    data = JSON.parse(await fs.readFile(DATA_PATH, "utf8"));
  } catch {
    console.log("No profile/data/github.json found; rendering with sample data.");
    data = buildSampleData(config.username);
  }

  const avatarPath = path.resolve(ROOT, config.avatar);
  const portraitGrid = await buildPortraitGrid(avatarPath);

  await fs.mkdir(CARDS_DIR, { recursive: true });

  const tasks = [];
  for (const mode of ["dark", "light"]) {
    tasks.push(["header", mode, () => renderHeader(config, portraitGrid, mode)]);
    tasks.push(["about", mode, () => renderAbout(config, mode)]);
    tasks.push(["stack", mode, () => renderStack(config, mode)]);
    tasks.push(["stats", mode, () => renderStats(config, data, mode)]);
    tasks.push(["languages", mode, () => renderLanguages(config, data, mode)]);
    tasks.push(["streak", mode, () => renderStreak(config, data, mode)]);
    tasks.push(["activity", mode, () => renderActivity(config, data, mode)]);
    tasks.push(["projects-header", mode, () => renderProjectsHeader(config, mode)]);
    config.projects.forEach((p, i) => {
      tasks.push([`project-${i + 1}`, mode, () => renderProjectCard(p, i, config, mode)]);
    });
    if (config.venture && config.research) {
      tasks.push(["highlights-header", mode, () => renderHighlightsHeader(config, mode)]);
      tasks.push([
        "venture",
        mode,
        () =>
          renderHighlightCard(
            {
              kind: "venture",
              badge: "VENTURE",
              title: config.venture.name,
              subtitle: config.venture.role,
              summary: config.venture.summary,
              footerLeft: config.venture.location,
              tags: config.venture.tags,
            },
            config,
            mode
          ),
      ]);
      tasks.push([
        "research",
        mode,
        () =>
          renderHighlightCard(
            {
              kind: "research",
              badge: "RESEARCH",
              title: config.research.title,
              subtitle: config.research.venue,
              summary: config.research.summary,
              footerLeft: `DOI ${config.research.doi.slice(0, 18)}…`,
              tags: config.research.tags,
            },
            config,
            mode
          ),
      ]);
    }
    config.links.forEach((l, i) => {
      tasks.push([`link-${i + 1}`, mode, () => renderLinkCard(l, i, config, mode)]);
    });
    tasks.push(["footer", mode, () => renderFooter(config, mode)]);
  }

  for (const [name, mode, fn] of tasks) {
    const svg = await fn();
    await fs.writeFile(path.join(CARDS_DIR, `${name}-${mode}.svg`), svg, "utf8");
  }

  const readme = buildReadme(config);
  await fs.writeFile(README_PATH, readme, "utf8");

  console.log(`Rendered ${tasks.length} SVG cards into profile/cards/ and updated README.md (sample=${Boolean(data.isSample)}).`);
}

main().catch((err) => {
  console.error("Render failed:", err);
  process.exit(1);
});
