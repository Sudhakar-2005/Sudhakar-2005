/**
 * Render.cjs - Neural Dimension profile renderer.
 * Draws every card twice (light and dark) into profile/cards/
 * and writes README.md with color-scheme switching.
 * Static, self-contained SVGs only (GitHub-compatible).
 */

const fs = require('node:fs');
const path = require('node:path');
const { writeFile } = require('node:fs/promises');

const REPO_DIR = process.cwd();
const PROFILE_DIR = path.join(REPO_DIR, 'profile');
const CARDS_DIR = path.join(PROFILE_DIR, 'cards');
const README_PATH = path.join(REPO_DIR, 'README.md');

if (!fs.existsSync(CARDS_DIR)) {
  fs.mkdirSync(CARDS_DIR, { recursive: true });
}

// Neural Dimension palette: deep midnight / space, cyan + violet accents,
// blue/silver support. Light and dark are fully disjoint for one-to-one
// writeCard() color swapping.
const COLORS = {
  light: {
    card: '#EEF3FD',
    border: '#A9BCE4',
    text: '#0F172A',
    secondary: '#5B6B86',
    squares: ['#E6EEFF', '#A9C8F0', '#4FB6E8', '#0E7490', '#6D28D9'],
    darkSquares: ['#111B2E', '#183B63', '#155E75', '#22D3EE', '#8B5CF6'],
  },
  dark: {
    card: '#0A0F1C',
    border: '#22304A',
    text: '#E8EEF8',
    secondary: '#9AAAC2',
    squares: ['#111B2E', '#183B63', '#155E75', '#22D3EE', '#8B5CF6'],
    darkSquares: ['#E6EEFF', '#BFD8FF', '#7DD3FC', '#22D3EE', '#8B5CF6'],
  },
};

const SKILL_GROUPS = [
  ['Languages', ['Python', 'JavaScript', 'TypeScript']],
  ['Frontend', ['HTML', 'CSS', 'React', 'Next.js', 'Tailwind CSS']],
  ['Backend & Data', ['Node.js', 'Express', 'Django', 'Flask', 'PostgreSQL']],
  ['Tools & Delivery', ['Git', 'GitHub Actions', 'Docker']],
];
const PORTFOLIO_URL = 'https://sudhakar-portfolio-251705.netlify.app/';

function escapeXmlText(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function escapeXmlAttribute(value) {
  return escapeXmlText(value).replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

const SAFE_URL_PROTOCOLS = new Set(['https:', 'http:', 'mailto:']);
function safeHttpUrl(value) {
  if (typeof value !== 'string') return null;
  const url = value.trim();
  if (!url || /[\u0000-\u0020\u007f]/.test(url)) return null;
  try {
    const parsed = new URL(url);
    return SAFE_URL_PROTOCOLS.has(parsed.protocol.toLowerCase()) ? url : null;
  } catch {
    return null;
  }
}

async function writeCard(svgContent, cardName, col) {
  const lightPath = path.join(CARDS_DIR, `${cardName}.svg`);
  await writeFile(lightPath, svgContent);
  console.log(`Wrote light card: ${lightPath}`);

  let darkSvg = svgContent;
  darkSvg = darkSvg.replace(new RegExp(COLORS.light.card.replace('#', '\\#'), 'g'), COLORS.dark.card);
  darkSvg = darkSvg.replace(new RegExp(COLORS.light.border.replace('#', '\\#'), 'g'), COLORS.dark.border);
  darkSvg = darkSvg.replace(new RegExp(COLORS.light.text.replace('#', '\\#'), 'g'), COLORS.dark.text);
  darkSvg = darkSvg.replace(new RegExp(COLORS.light.secondary.replace('#', '\\#'), 'g'), COLORS.dark.secondary);
  for (let i = 0; i < COLORS.light.squares.length; i++) {
    darkSvg = darkSvg.replace(new RegExp(COLORS.light.squares[i].replace('#', '\\#'), 'g'), COLORS.dark.squares[i]);
  }

  const darkPath = path.join(CARDS_DIR, `${cardName}-dark.svg`);
  await writeFile(darkPath, darkSvg);
  console.log(`Wrote dark card: ${darkPath}`);
}

async function loadData() {
  const configPath = path.join(PROFILE_DIR, 'config.json');
  const config = JSON.parse((await fs.promises.readFile(configPath, 'utf8')).trim());
  const dataPath = path.join(PROFILE_DIR, 'data', 'github.json');
  let data;
  let hasApiData = false;
  try {
    data = JSON.parse((await fs.promises.readFile(dataPath, 'utf8')).trim());
    hasApiData = data && data.dataSource === 'api-fetch';
  } catch {
    data = { sample: false, dataSource: 'unavailable' };
  }

  const GITHUB_USERNAME = config.githubUsername || 'Sudhakar-2005';
  const safe = (val, fallback) => (val === null || val === undefined || val === '') ? fallback : val;
  const calcLongestStreak = (startDateStr, endDateStr) => {
    if (!startDateStr || !endDateStr || startDateStr === 'Unavailable' || endDateStr === 'Unavailable') return -1;
    try {
      const start = new Date(startDateStr + 'T00:00:00Z');
      const end = new Date(endDateStr + 'T00:00:00Z');
      const days = Math.floor((end - start) / (1000 * 60 * 60 * 24)) + 1;
      return days >= 0 ? days : -1;
    } catch { return -1; }
  };
  const longestStreak = hasApiData ? safe(data.longestStreak, calcLongestStreak(data.startDate, data.headDate)) : -1;

  const VERIFIED = {
    githubUsername: safe(data.githubUsername, GITHUB_USERNAME),
    yearData: Array.isArray(data.yearData) ? data.yearData : [],
    headDate: safe(data.headDate, 'Unavailable'),
    headHash: safe(data.headHash, ''),
    headMessage: safe(data.headMessage, 'Unavailable'),
    commitMessages: Array.isArray(data.commitMessages) ? data.commitMessages : [],
    commitHashes: Array.isArray(data.commitHashes) ? data.commitHashes : [],
    commitDates: Array.isArray(data.commitDates) ? data.commitDates : [],
    totalCommits: safe(data.totalCommits, -1),
    totalContributions: safe(data.totalContributions, -1),
    totalCommitContributions: safe(data.totalCommitContributions, -1),
    totalPullRequestContributions: safe(data.totalPullRequestContributions, -1),
    totalIssueContributions: safe(data.totalIssueContributions, -1),
    startDate: safe(data.startDate, 'Unavailable'),
    starCount: safe(data.starCount, -1),
    repoCount: safe(data.repoCount, -1),
    currentStreak: safe(data.currentStreak, -1),
    longestStreak,
    languages: Array.isArray(data.languages) ? data.languages : [],
    projects: Array.isArray(config.projects) ? config.projects : [],
    links: config.links || {},
    stack: Array.isArray(config.stack) ? config.stack : [],
    location: isPlaceholderLocation(config.location) ? '' : config.location,
    about: Array.isArray(config.about) ? config.about : [],
  };

  return {
    USERNAME: GITHUB_USERNAME,
    SHORT_NAME: config.shortName || 'Sudhakar',
    ROLE: config.role || '', // preserved in config; not rendered as title
    LOCATION: isPlaceholderLocation(config.location) ? '' : config.location,
    ABOUT: Array.isArray(config.about) ? config.about : [],
    STACK: Array.isArray(config.stack) ? config.stack : [],
    PROJECTS: Array.isArray(config.projects) ? config.projects : [],
    LINKS: config.links || {},
    VERIFIED,
    hasVerifiedData: hasApiData,
    hasApiData,
    apiFailureReason: data.apiFailureReason || null,
    safe,
  };
}

function defs(col, idPrefix) {
  return `<defs>
    <linearGradient id="${idPrefix}accent" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="${col.squares[3]}"/><stop offset="100%" stop-color="${col.squares[4]}"/>
    </linearGradient>
    <linearGradient id="${idPrefix}panel" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${col.squares[1]}" stop-opacity="0.28"/>
      <stop offset="100%" stop-color="${col.squares[0]}" stop-opacity="0.08"/>
    </linearGradient>
    <linearGradient id="${idPrefix}glow" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${col.squares[3]}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="${col.squares[4]}" stop-opacity="0.08"/>
    </linearGradient>
  </defs>`;
}

function bgGrid(width, height, col, ox=0, oy=0) {
  let s = '';
  const step = 40;
  for (let x = ox % step; x < width; x += step) s += `<line x1="${x}" y1="0" x2="${x}" y2="${height}" stroke="${col.border}" stroke-width="0.6" opacity="0.35"/>`;
  for (let y = oy % step; y < height; y += step) s += `<line x1="0" y1="${y}" x2="${width}" y2="${y}" stroke="${col.border}" stroke-width="0.6" opacity="0.35"/>`;
  // perspective floor lines
  const cx = width * 0.72;
  const hy = height * 0.55;
  for (let i = -6; i <= 6; i++) s += `<line x1="${cx + i*140}" y1="${height}" x2="${cx + i*35}" y2="${hy}" stroke="${col.squares[3]}" stroke-width="0.5" opacity="0.10"/>`;
  for (let j = 0; j < 6; j++) {
    const yy = hy + j * ((height-hy)/5);
    const spread = 120 + j*90;
    s += `<line x1="${cx-spread}" y1="${yy}" x2="${cx+spread}" y2="${yy}" stroke="${col.squares[3]}" stroke-width="0.5" opacity="${0.06 + j*0.015}"/>`;
  }
  return s;
}

const FONT = "'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = 'Menlo, monospace';

function isPlaceholderLocation(value) {
  const v = String(value || '').trim();
  return !v || /^city,\s*country$/i.test(v);
}

// Raised panel: front face + extruded top and right faces (pseudo-3D).
function raisedPanel(x, y, w, h, col, prefix, opts = {}) {
  const d = opts.depth ?? 10;
  const rx = opts.rx ?? 6;
  let s = '';
  s += `<rect x="${x + d + 4}" y="${y + 6}" width="${w}" height="${h}" rx="${rx}" fill="${col.squares[0]}" opacity="0.38"/>`;
  s += `<polygon points="${x},${y} ${x + d},${y - d} ${x + w + d},${y - d} ${x + w},${y}" fill="${col.squares[1]}" opacity="0.9"/>`;
  s += `<polygon points="${x + w},${y} ${x + w + d},${y - d} ${x + w + d},${y + h - d} ${x + w},${y + h}" fill="${col.squares[2]}" opacity="0.65"/>`;
  s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="url(#${prefix}panel)" stroke="${col.border}" stroke-width="1"/>`;
  s += `<line x1="${x + rx}" y1="${y + 1}" x2="${x + w - rx}" y2="${y + 1}" stroke="${col.squares[3]}" stroke-width="1" opacity="0.6"/>`;
  return s;
}

// Isometric node marker with an extruded base.
function isoNode(cx, cy, r, col, accent) {
  return `<polygon points="${cx},${cy - r - 5} ${cx + r},${cy - 5} ${cx},${cy + r - 5} ${cx - r},${cy - 5}" fill="${accent}" opacity="0.95"/>` +
         `<polygon points="${cx - r},${cy - 5} ${cx},${cy + r - 5} ${cx},${cy + r} ${cx - r},${cy}" fill="${col.squares[2]}" opacity="0.55"/>` +
         `<polygon points="${cx + r},${cy - 5} ${cx},${cy + r - 5} ${cx},${cy + r} ${cx + r},${cy}" fill="${col.squares[1]}" opacity="0.65"/>`;
}

// Dashboard chrome shared by every card: corner brackets, section index and
// a status header. Keeps all nine panels visually part of one system.
function cornerMarks(width, height, col) {
  const b = 12, o = 5;
  const mark = (d) => `<path d="${d}" fill="none" stroke="${col.squares[3]}" stroke-width="1.2" opacity="0.55"/>`;
  return mark(`M${o} ${o + b} V${o} H${o + b}`) +
    mark(`M${width - o - b} ${o} H${width - o} V${o + b}`) +
    mark(`M${width - o} ${height - o - b} V${height - o} H${width - o - b}`) +
    mark(`M${o + b} ${height - o} H${o} V${height - o - b}`);
}

function cardShell(width, height, col, prefix, index, title, opts = {}) {
  const aria = opts.ariaLabel || `${title} card`;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="${escapeXmlAttribute(aria)}" style="background: ${col.card}; border: 1px solid ${col.border};">`;
  s += defs(col, prefix);
  s += `<rect width="${width}" height="${height}" fill="${col.card}"/>`;
  s += bgGrid(width, height, col, 10, 10);
  if (opts.corners !== false) s += cornerMarks(width, height, col);
  if (opts.header !== false) {
    s += `<text x="20" y="26" font-family="${MONO}" font-size="9.5" letter-spacing="2.5" fill="${col.squares[3]}">${index} / ${escapeXmlText(title.toUpperCase())}</text>`;
    s += `<circle cx="${width - 24}" cy="22" r="3" fill="${col.squares[3]}" opacity="0.9"/>`;
    s += `<circle cx="${width - 33}" cy="22" r="3" fill="${col.squares[4]}" opacity="0.55"/>`;
    s += `<line x1="20" y1="36" x2="${width - 20}" y2="36" stroke="${col.border}" stroke-width="1"/>`;
  }
  return s;
}

// CARD 1: Hero Dimension
async function renderHeaderCard(col, SHORT_NAME, ROLE, LOCATION) {
  const width = 1280;
  const height = 420;
  const p = 'h';
  const showLocation = !!LOCATION && LOCATION !== 'Unknown';
  let svg = cardShell(width, height, col, p, '01', 'Hero Dimension', { ariaLabel: `Header card for ${SHORT_NAME}` });

  const cx = 960;
  const cy = 196;

  // Ambient light behind the core (vertical falloff, not a flat disc)
  svg += `<ellipse cx="${cx}" cy="180" rx="150" ry="120" fill="${col.squares[4]}" opacity="0.05"/>`;
  svg += `<ellipse cx="${cx}" cy="250" rx="90" ry="70" fill="${col.squares[3]}" opacity="0.06"/>`;
  // Vertical holographic axis through the core
  svg += `<line x1="${cx}" y1="96" x2="${cx}" y2="300" stroke="${col.squares[3]}" stroke-width="1" stroke-dasharray="2 7" opacity="0.25"/>`;

  const halfArc = (rx, ry, yy, which, color, opacity, sw, dash = '') => {
    const d = which === 'back'
      ? `M ${cx - rx} ${yy} A ${rx} ${ry} 0 0 1 ${cx + rx} ${yy}`
      : `M ${cx + rx} ${yy} A ${rx} ${ry} 0 0 1 ${cx - rx} ${yy}`;
    return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${sw}" opacity="${opacity}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
  };
  const ringNodes = (rx, ry, yy, n, phase) => {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const a = phase + (Math.PI * 2 * i) / n;
      pts.push({ x: cx + Math.cos(a) * rx, y: yy + Math.sin(a) * ry, front: Math.sin(a) >= 0 });
    }
    return pts;
  };
  const stalk = (n, lift, r, accent) => {
    const ty = (n.y - lift).toFixed(1);
    return `<line x1="${n.x.toFixed(1)}" y1="${n.y.toFixed(1)}" x2="${n.x.toFixed(1)}" y2="${ty}" stroke="${accent}" stroke-width="1" opacity="0.45"/>` +
      `<ellipse cx="${n.x.toFixed(1)}" cy="${n.y.toFixed(1)}" rx="${(r * 1.7).toFixed(1)}" ry="${(r * 0.55).toFixed(1)}" fill="${col.squares[0]}" opacity="0.85"/>` +
      `<circle cx="${n.x.toFixed(1)}" cy="${ty}" r="${r}" fill="${col.card}" stroke="${accent}" stroke-width="1.2"/>` +
      `<circle cx="${n.x.toFixed(1)}" cy="${ty}" r="${Math.max(1, r / 2.4).toFixed(1)}" fill="${accent}"/>`;
  };
  const nodesOf = (pts, lift, r, alt) => pts.map((n, i) => stalk(n, lift, r, i % 2 ? col.squares[4] : alt)).join('');

  // Perspective pathways from the identity panel toward the core
  svg += `<path d="M 588 168 C 672 168, 706 190, 800 200" fill="none" stroke="url(#${p}accent)" stroke-width="1.4" stroke-dasharray="5 5" opacity="0.75"/>`;
  svg += `<path d="M 588 214 C 676 226, 700 262, 762 288" fill="none" stroke="${col.squares[3]}" stroke-width="1" stroke-dasharray="3 5" opacity="0.5"/>`;
  svg += `<circle cx="800" cy="200" r="3" fill="${col.squares[3]}"/>`;
  svg += `<circle cx="762" cy="288" r="3" fill="${col.squares[4]}"/>`;

  // FARTHEST RING: full orbit sits behind the platform and core
  const backY = 170;
  svg += halfArc(190, 68, backY, 'back', col.border, 0.9, 1, '2 7');
  svg += halfArc(190, 68, backY, 'front', col.border, 0.45, 1, '2 7');
  svg += nodesOf(ringNodes(190, 68, backY, 8, Math.PI / 8), 18, 2.6, col.squares[3]);

  // Isometric platform (two stacked slabs)
  const slab = (px, py, pw, pd, ph, topOp) => {
    let o = '';
    o += `<ellipse cx="${px}" cy="${py + pd + ph + 2}" rx="${pw * 0.82}" ry="9" fill="${col.squares[0]}" opacity="0.5"/>`;
    o += `<polygon points="${px - pw},${py} ${px},${py + pd} ${px},${py + pd + ph} ${px - pw},${py + ph}" fill="${col.squares[1]}" opacity="0.85"/>`;
    o += `<polygon points="${px + pw},${py} ${px},${py + pd} ${px},${py + pd + ph} ${px + pw},${py + ph}" fill="${col.squares[2]}" opacity="0.7"/>`;
    o += `<polyline points="${px - pw},${py + ph} ${px},${py + pd + ph} ${px + pw},${py + ph}" fill="none" stroke="${col.squares[3]}" stroke-width="1" opacity="0.35"/>`;
    o += `<polygon points="${px},${py - pd} ${px + pw},${py} ${px},${py + pd} ${px - pw},${py}" fill="${col.squares[0]}" opacity="${topOp}" stroke="${col.border}" stroke-width="1"/>`;
    for (let i = 1; i < 4; i++) {
      const t = i / 4;
      o += `<line x1="${(px + pw * t).toFixed(1)}" y1="${(py - pd + pd * t).toFixed(1)}" x2="${(px - pw + pw * t).toFixed(1)}" y2="${(py + pd * t).toFixed(1)}" stroke="${col.squares[3]}" stroke-width="0.5" opacity="0.2"/>`;
      o += `<line x1="${(px - pw * t).toFixed(1)}" y1="${(py - pd + pd * t).toFixed(1)}" x2="${(px + pw - pw * t).toFixed(1)}" y2="${(py + pd * t).toFixed(1)}" stroke="${col.squares[3]}" stroke-width="0.5" opacity="0.2"/>`;
    }
    o += `<polyline points="${px - pw},${py} ${px},${py - pd} ${px + pw},${py}" fill="none" stroke="${col.squares[3]}" stroke-width="1.2" opacity="0.7"/>`;
    return o;
  };
  svg += slab(960, 320, 215, 66, 20, 0.95);
  svg += slab(960, 300, 132, 44, 13, 0.97);

  // MIDDLE RING: behind the raised core
  const midY = 192;
  svg += halfArc(132, 48, midY, 'back', col.squares[3], 0.6, 1);
  svg += halfArc(132, 48, midY, 'front', col.squares[3], 0.35, 1);
  svg += nodesOf(ringNodes(132, 48, midY, 8, Math.PI / 8 + 0.25), 13, 3.4, col.squares[3]);

  // RAISED CORE: cylinder with a crystal on top
  const baseY = 302;
  const topY = 232;
  const rx = 58, ry = 18;
  svg += `<ellipse cx="${cx}" cy="${baseY + 4}" rx="${rx + 10}" ry="${ry}" fill="${col.squares[0]}" opacity="0.6"/>`;
  svg += `<path d="M${cx - rx},${topY} L${cx - rx},${baseY} A${rx},${ry} 0 0 0 ${cx + rx},${baseY} L${cx + rx},${topY} Z" fill="url(#${p}accent)" opacity="0.22"/>`;
  svg += `<line x1="${cx - rx}" y1="${topY}" x2="${cx - rx}" y2="${baseY}" stroke="${col.squares[3]}" stroke-width="1.2" opacity="0.7"/>`;
  svg += `<line x1="${cx + rx}" y1="${topY}" x2="${cx + rx}" y2="${baseY}" stroke="${col.squares[4]}" stroke-width="1" opacity="0.5"/>`;
  svg += `<ellipse cx="${cx}" cy="${baseY}" rx="${rx}" ry="${ry}" fill="none" stroke="${col.squares[4]}" stroke-width="1" opacity="0.6"/>`;
  svg += `<ellipse cx="${cx}" cy="${topY}" rx="${rx}" ry="${ry}" fill="${col.squares[0]}" stroke="${col.squares[3]}" stroke-width="1.2"/>`;
  svg += `<ellipse cx="${cx}" cy="${topY - 6}" rx="44" ry="13" fill="${col.squares[1]}" opacity="0.9" stroke="${col.squares[4]}" stroke-width="1"/>`;
  // Crystal: front-left, front-right and top facets
  svg += `<polygon points="${cx},${topY - 58} ${cx + 18},${topY - 20} ${cx},${topY - 6} ${cx - 18},${topY - 20}" fill="${col.squares[3]}" opacity="0.9"/>`;
  svg += `<polygon points="${cx - 18},${topY - 20} ${cx},${topY - 6} ${cx},${topY + 8} ${cx - 18},${topY - 6}" fill="${col.squares[4]}" opacity="0.5"/>`;
  svg += `<polygon points="${cx + 18},${topY - 20} ${cx},${topY - 6} ${cx},${topY + 8} ${cx + 18},${topY - 6}" fill="${col.squares[2]}" opacity="0.65"/>`;
  svg += `<circle cx="${cx}" cy="${topY - 26}" r="5" fill="${col.card}" stroke="${col.squares[3]}" stroke-width="1.5"/>`;

  // NEAREST RING: back half behind the core, front half in front of it
  const frontY = 214;
  const near = ringNodes(86, 32, frontY, 6, Math.PI / 8);
  svg += halfArc(86, 32, frontY, 'back', col.squares[4], 0.5, 1.2);
  svg += nodesOf(near.filter(n => !n.front), 20, 4.6, col.squares[4]);

  // (core front layers already drawn) - front arc of the nearest ring
  svg += halfArc(86, 32, frontY, 'front', col.squares[4], 0.9, 1.4);
  svg += nodesOf(near.filter(n => n.front), 26, 4.6, col.squares[4]);

  // Identity panel (raised glass)
  svg += raisedPanel(56, 88, 520, 205, col, p, { depth: 12, rx: 12 });
  svg += `<text x="86" y="128" font-family="${FONT}" font-size="14" letter-spacing="4" fill="${col.squares[3]}">NEURAL DIMENSION</text>`;
  svg += `<text x="86" y="186" font-family="${FONT}" font-size="56" font-weight="700" fill="${col.text}">${escapeXmlText(SHORT_NAME)}</text>`;
  svg += `<rect x="88" y="208" width="240" height="3" fill="url(#${p}accent)" rx="1"/>`;
  if (showLocation) {
    svg += `<text x="86" y="242" font-family="${FONT}" font-size="18" fill="${col.secondary}">${escapeXmlText(LOCATION)}</text>`;
  }
  svg += `<polygon points="88,268 93,263 98,268 93,273" fill="${col.squares[3]}" opacity="0.9"/>`;
  svg += `<text x="106" y="272" font-family="${MONO}" font-size="10" fill="${col.secondary}">projects / systems / experiments</text>`;

  svg += `</svg>`;
  await writeCard(svg, 'header', col);
  console.log('1. Header card rendered');
}

// CARD 2: Identity Layer
async function renderAboutCard(col, VERIFIED, safe) {
  let lines = [];
  const hasRealCommitData = VERIFIED.commitMessages && VERIFIED.commitMessages.length > 0;
  if (!hasRealCommitData) {
    lines.unshift({ hash: '', message: 'No contribution data available', date: '' });
  } else {
    const apiContributions = VERIFIED.totalContributions;
    const displayCount = apiContributions !== undefined && apiContributions >= 0 ? Math.min(apiContributions, 24) : 0;
    lines.unshift({ hash: VERIFIED.headHash || '', message: VERIFIED.headMessage || 'Unavailable', date: VERIFIED.headDate || 'Unavailable' });
    if (displayCount > 0 && VERIFIED.commitMessages && VERIFIED.commitMessages.length > 0) {
      for (let i = 0; i < displayCount; i++) {
        const msg = VERIFIED.commitMessages[i] || null;
        const realDate = VERIFIED.commitDates && VERIFIED.commitDates[i] ? VERIFIED.commitDates[i] : null;
        if (msg) lines.push({ hash: VERIFIED.commitHashes && VERIFIED.commitHashes[i] ? VERIFIED.commitHashes[i] : '', message: msg, date: realDate ? realDate : 'Unavailable' });
      }
    }
  }

  const statements = Array.isArray(VERIFIED.about) ? VERIFIED.about : [];
  const rowH = 30;
  const width = 630;
  const firstY = 78;
  const stmtRows = Math.max(statements.length, 1);
  const dividerY = firstY + stmtRows * rowH + 12;
  const height = dividerY + 30 + lines.length * rowH + 22;
  const p = 'a';

  let svg = cardShell(width, height, col, p, '02', 'Identity Layer');

  // glass panel for statements
  svg += raisedPanel(16, 46, width - 32, stmtRows * rowH + 16, col, p, { depth: 8, rx: 10 });
  if (statements.length > 1) {
    svg += `<line x1="34" y1="${firstY-6}" x2="34" y2="${firstY + (statements.length-1)*rowH + 6}" stroke="${col.squares[3]}" stroke-width="1" opacity="0.45"/>`;
  }
  if (statements.length > 0) {
    statements.forEach((line, i) => {
      const y = firstY + i * rowH;
      const accent = i%2?col.squares[4]:col.squares[3];
      svg += `<polygon points="34,${y-5} 39,${y} 34,${y+5} 29,${y}" fill="${accent}" opacity="0.9"/>`;
      svg += `<text x="50" y="${y + 4}" font-family="'Segoe UI', Helvetica, Arial, sans-serif" font-size="13" fill="${col.text}">${escapeXmlText(line)}</text>`;
    });
  } else {
    svg += `<text x="50" y="${firstY+4}" font-family="'Segoe UI', Helvetica, Arial, sans-serif" font-size="13" fill="${col.secondary}">Unavailable</text>`;
  }

  // contribution signals
  svg += `<line x1="20" y1="${dividerY}" x2="${width-20}" y2="${dividerY}" stroke="${col.border}" stroke-width="1"/>`;
  svg += `<text x="28" y="${dividerY + 20}" font-family="Menlo, monospace" font-size="9" letter-spacing="2" fill="${col.secondary}">CONTRIBUTION SIGNALS</text>`;
  lines.forEach((line, i) => {
    const y = dividerY + 30 + i * rowH;
    svg += `<circle cx="28" cy="${y}" r="3" fill="${col.squares[0]}" stroke="${col.squares[3]}" stroke-width="1.2"/>`;
    svg += `<text x="42" y="${y + 4}" font-family="Menlo, monospace" font-size="10" fill="${col.secondary}">${escapeXmlText(line.hash)}</text>`;
    svg += `<text x="132" y="${y + 4}" font-family="Menlo, monospace" font-size="10" fill="${col.text}">${escapeXmlText(line.message)}</text>`;
    svg += `<text x="${width - 24}" y="${y + 4}" text-anchor="end" font-family="Menlo, monospace" font-size="10" fill="${col.secondary}">${escapeXmlText(line.date)}</text>`;
  });
  svg += `</svg>`;
  await writeCard(svg, 'about', col);
  console.log('2. About card rendered');
}

// CARD 3: Technology Dimension
async function renderStackCard(col, STACK) {
  const groups = SKILL_GROUPS
    .map(([name, items]) => ({ name, items: items.filter(t => STACK.includes(t)) }))
    .filter(g => g.items.length > 0);
  const groupedTech = new Set(SKILL_GROUPS.flatMap(([, items]) => items));
  const ungrouped = STACK.filter(t => !groupedTech.has(t));
  if (ungrouped.length > 0) groups.push({ name: 'Additional', items: ungrouped });

  const width = 720;
  const pad = 22;
  const gap = 18;
  const headerH = 30;
  const rowH = 34;
  const panelTop = 52;
  const maxRows = Math.max(1, ...groups.map(g => g.items.length));
  const panelH = headerH + maxRows * rowH + 16;
  const height = panelTop + panelH + 30;
  const colW = Math.floor((width - pad * 2 - (groups.length - 1) * gap) / Math.max(groups.length, 1));
  const p = 's';

  let svg = cardShell(width, height, col, p, '03', 'Technology Dimension');

  const monogram = (label) => {
    const words = label.split(/[\s.]+/).filter(Boolean);
    return (words.length > 1 ? words[0][0] + words[1][0] : label.slice(0, 2)).toUpperCase();
  };
  const techTile = (x, y, w, label, i) => {
    const d = 5;
    const accent = i % 2 ? col.squares[4] : col.squares[3];
    let t = '';
    t += `<rect x="${x}" y="${y}" width="${w}" height="22" rx="3" fill="${col.squares[0]}" opacity="0.7"/>`;
    t += `<polygon points="${x},${y} ${x + d},${y - d} ${x + w + d},${y - d} ${x + w},${y}" fill="${col.squares[1]}" opacity="0.55"/>`;
    t += `<polygon points="${x + w},${y} ${x + w + d},${y - d} ${x + w + d},${y + 22 - d} ${x + w},${y + 22}" fill="${col.squares[2]}" opacity="0.45"/>`;
    t += `<polygon points="${x + 9},${y + 4} ${x + 13},${y + 7} ${x + 13},${y + 15} ${x + 9},${y + 18} ${x + 5},${y + 15} ${x + 5},${y + 7}" fill="${accent}" opacity="0.9"/>`;
    t += `<text x="${x + 9}" y="${y + 14}" text-anchor="middle" font-family="${MONO}" font-size="6" font-weight="700" fill="${col.card}">${escapeXmlText(monogram(label))}</text>`;
    t += `<text x="${x + 20}" y="${y + 15}" font-family="${FONT}" font-size="11" fill="${col.text}">${escapeXmlText(label)}</text>`;
    return t;
  };

  groups.forEach((g, ci) => {
    const x = pad + ci * (colW + gap);
    svg += raisedPanel(x, panelTop, colW, panelH, col, p, { depth: 10, rx: 8 });
    svg += `<text x="${x + 10}" y="${panelTop + 20}" font-family="${FONT}" font-size="9.5" font-weight="700" letter-spacing="1" fill="${col.squares[3]}">${escapeXmlText(g.name.toUpperCase())}</text>`;
    svg += `<line x1="${x + 8}" y1="${panelTop + 26}" x2="${x + colW - 8}" y2="${panelTop + 26}" stroke="${col.border}" stroke-width="1"/>`;
    const firstY = panelTop + 48;
    if (g.items.length > 1) {
      svg += `<line x1="${x + 12}" y1="${firstY - 4}" x2="${x + 12}" y2="${firstY + (g.items.length - 1) * rowH - 4}" stroke="${col.squares[3]}" stroke-width="0.8" opacity="0.3" stroke-dasharray="3 3"/>`;
    }
    g.items.forEach((tech, ri) => {
      svg += techTile(x + 8, firstY + ri * rowH - 10, colW - 22, tech, ri);
    });
  });

  svg += `</svg>`;
  await writeCard(svg, 'stack', col);
  console.log('3. Skill network card rendered');
}

// CARD 4: Activity Dimension (stats)
async function renderStatsCard(col, VERIFIED, safe) {
  const commits = VERIFIED.totalCommitContributions;
  const prs = VERIFIED.totalPullRequestContributions;
  const issues = VERIFIED.totalIssueContributions;
  const stars = VERIFIED.starCount;
  const reposCount = VERIFIED.repoCount;
  const values = [
    { label: 'Commits', value: commits },
    { label: 'PRs', value: prs },
    { label: 'Issues', value: issues },
    { label: 'Stars', value: stars },
    { label: 'Repos', value: reposCount },
  ];
  const validValues = values.map(v => v.value).filter(v => v >= 0);
  const maxVal = validValues.length > 0 ? Math.max(...validValues) : 0;
  const logMin = 1;
  const logMax = validValues.length > 0 ? Math.max(maxVal, 10) : 10;

  const cardWidth = 330;
  const barHeight = 26;
  const barMax = 180;
  const x0 = 22;
  const rowH = 50;
  const top = 58;
  const cardHeight = top + values.length * rowH + 16;
  const p = 'st';

  let svg = cardShell(cardWidth, cardHeight, col, p, '06', 'GitHub Activity');

  values.forEach((val, i) => {
    const y = top + i * rowH;
    const displayValue = val.value >= 0 ? val.value : 'Unavailable';
    const logValue = Math.log10(Math.max(val.value || 1, logMin));
    const logRange = Math.log10(logMax / logMin) || 1;
    const percent = logValue / logRange;
    const bw = Math.max(0, percent * barMax);

    // Extruded track slab: top face, front face and right face
    svg += `<rect x="${x0}" y="${y + barHeight}" width="${barMax}" height="7" fill="${col.squares[1]}" opacity="0.7"/>`;
    svg += `<polygon points="${x0 + barMax},${y + barHeight} ${x0 + barMax + 7},${y + barHeight - 7} ${x0 + barMax + 7},${y + barHeight} ${x0 + barMax},${y + barHeight + 7}" fill="${col.squares[2]}" opacity="0.6"/>`;
    svg += `<rect x="${x0}" y="${y}" width="${barMax}" height="${barHeight}" fill="${col.squares[0]}" rx="2"/>`;
    svg += `<polygon points="${x0 + 1},${y} ${x0 + barMax - 1},${y} ${x0 + barMax + 6},${y - 6} ${x0 + 7},${y - 6}" fill="${col.card}" opacity="0.55"/>`;

    if (bw > 1) {
      // Extruded 3D bar: front, top and right faces
      svg += `<polygon points="${x0 + 2},${y} ${x0 + bw},${y} ${x0 + bw + 6},${y - 6} ${x0 + 8},${y - 6}" fill="${col.squares[2]}" opacity="0.6"/>`;
      svg += `<polygon points="${x0 + bw},${y} ${x0 + bw + 6},${y - 6} ${x0 + bw + 6},${y + barHeight - 6} ${x0 + bw},${y + barHeight}" fill="${col.squares[4]}" opacity="0.5"/>`;
      svg += `<rect x="${x0}" y="${y}" width="${bw}" height="${barHeight}" fill="${col.squares[3]}" rx="2" opacity="0.9"/>`;
      svg += `<line x1="${x0 + 2}" y1="${y + 2}" x2="${x0 + Math.max(2, bw - 2)}" y2="${y + 2}" stroke="${col.squares[2]}" stroke-width="1" opacity="0.5"/>`;
    }
    svg += `<circle cx="${x0 + 5}" cy="${y + barHeight / 2}" r="2.5" fill="${col.squares[4]}"/>`;
    svg += `<text x="${x0}" y="${y + barHeight + 14}" font-family="${MONO}" font-size="10" fill="${col.text}">${escapeXmlText(val.label)}</text>`;
    svg += `<text x="${x0 + barMax + 14}" y="${y + 17}" font-family="${MONO}" font-size="10" fill="${col.secondary}">${escapeXmlText(displayValue)}</text>`;
  });

  svg += `</svg>`;
  await writeCard(svg, 'stats', col);
  console.log('4. Stats card rendered');
}

// CARD 5: Languages
async function renderLanguagesCard(col, VERIFIED) {
  const topLanguages = Array.isArray(VERIFIED.languages) ? VERIFIED.languages.slice(0, 10) : [];
  const p = 'l';
  if (topLanguages.length === 0) {
    let svg = cardShell(240, 300, col, p, '07', 'Skills Overview');
    svg += raisedPanel(22, 104, 180, 84, col, p, { depth: 8, rx: 10 });
    svg += `<text x="112" y="152" text-anchor="middle" font-family="${MONO}" font-size="12" fill="${col.secondary}">Unavailable</text>`;
    svg += `</svg>`;
    await writeCard(svg, 'languages', col);
    console.log('5. Languages card rendered');
    return;
  }

  // Every square represents 1% of the genuine language shares; squares are
  // assigned by cumulative percentage so the grid stays proportional.
  const totalPercent = topLanguages.reduce((sum, [, pct]) => sum + pct, 0) || 1;
  const langColor = (i) => (i % 2 ? col.squares[3] : col.squares[4]);
  const thresholds = [];
  let acc = 0;
  topLanguages.forEach(([name, pct], i) => { acc += pct; thresholds.push({ name, pct, upTo: acc, color: langColor(i) }); });

  const gridSize = 10;
  const cellSize = 20;
  const width = gridSize * cellSize;
  const legendRows = Math.ceil(topLanguages.length / 2);
  const gridTop = 46;
  const height = gridTop + gridSize * cellSize + 18 + legendRows * 13 + 6;
  let svg = cardShell(width, height, col, p, '07', 'Skills Overview');

  for (let idx = 0; idx < gridSize * gridSize; idx++) {
    const pos = ((idx + 0.5) / (gridSize * gridSize)) * totalPercent;
    const lang = thresholds.find(t => pos <= t.upTo);
    const x = (idx % gridSize) * cellSize;
    const y = gridTop + Math.floor(idx / gridSize) * cellSize;
    if (lang) {
      svg += `<polygon points="${x},${y} ${x + 2},${y - 2} ${x + cellSize},${y - 2} ${x + cellSize - 1},${y}" fill="${col.squares[1]}" opacity="0.35"/>`;
      svg += `<rect x="${x}" y="${y}" width="${cellSize - 1}" height="${cellSize - 1}" fill="${lang.color}" rx="2"/>`;
    } else {
      svg += `<rect x="${x}" y="${y}" width="${cellSize - 1}" height="${cellSize - 1}" fill="${col.squares[0]}" rx="2"/>`;
    }
  }

  const legendY = gridTop + gridSize * cellSize + 12;
  svg += `<text x="0" y="${legendY}" font-family="${MONO}" font-size="10" fill="${col.text}">Top Languages</text>`;
  topLanguages.forEach(([langName, pct], i) => {
    const x = (i % 2) * (width / 2) + 4;
    const y = Math.floor(i / 2) * 13 + legendY + 14;
    svg += `<rect x="${x}" y="${y - 7}" width="7" height="7" fill="${langColor(i)}" rx="1.5"/>`;
    svg += `<text x="${x + 11}" y="${y}" font-family="${MONO}" font-size="8.5" fill="${col.text}">${escapeXmlText(langName)} ${pct}%</text>`;
  });
  svg += `</svg>`;
  await writeCard(svg, 'languages', col);
  console.log('5. Languages card rendered');
}

// CARD 6: Activity Dimension (streak)
async function renderStreakCard(col, VERIFIED, safe) {
  const hasRealYearData = VERIFIED.yearData && Array.isArray(VERIFIED.yearData) && VERIFIED.yearData.length > 0;
  const p = 'sk';
  const cardHeight = hasRealYearData ? 430 : 260;
  let svg = cardShell(320, cardHeight, col, p, '08', 'Contribution Field');

  if (!hasRealYearData) {
    svg += raisedPanel(30, 100, 260, 84, col, p, { depth: 8, rx: 10 });
    svg += `<text x="160" y="146" font-family="${MONO}" font-size="14" fill="${col.secondary}" text-anchor="middle">Unavailable</text>`;
  } else {
    const contributions = VERIFIED.totalContributions;
    const totalDisplay = contributions >= 0 ? contributions : 'Unavailable';
    const streakDisplay = VERIFIED.currentStreak >= 0 ? `${VERIFIED.currentStreak} days` : 'Unavailable';
    const longestDisplay = VERIFIED.longestStreak >= 0 ? `${VERIFIED.longestStreak} days` : 'Unavailable';
    const startDisplay = VERIFIED.startDate === 'Unavailable' ? 'Unavailable' : VERIFIED.startDate;

    svg += raisedPanel(18, 42, 284, 86, col, p, { depth: 8, rx: 8 });
    svg += `<text x="30" y="64" font-family="${MONO}" font-size="10" fill="${col.text}">Total: ${escapeXmlText(totalDisplay)}</text>`;
    svg += `<text x="30" y="82" font-family="${MONO}" font-size="10" fill="${col.secondary}">Current streak: ${escapeXmlText(streakDisplay)}</text>`;
    svg += `<text x="30" y="100" font-family="${MONO}" font-size="10" fill="${col.secondary}">Longest streak: ${escapeXmlText(longestDisplay)}</text>`;
    svg += `<text x="30" y="118" font-family="${MONO}" font-size="10" fill="${col.secondary}">Started: ${escapeXmlText(startDisplay)}</text>`;

    // Extruded contribution cells (genuine API levels only)
    const graphGrid = 26;
    const cell = 10;
    const offsetX = 30;
    const offsetY = 142;
    for (let i = 0; i < VERIFIED.yearData.length; i++) {
      const level = Number(VERIFIED.yearData[i]);
      const clampedLevel = Number.isFinite(level) ? Math.min(4, Math.max(0, level)) : 0;
      const color = col.squares[clampedLevel] || col.squares[0];
      const x = offsetX + (i % graphGrid) * cell;
      const y = offsetY + Math.floor(i / graphGrid) * cell;
      if (clampedLevel > 0) {
        svg += `<polygon points="${x},${y} ${x + 2},${y - 2} ${x + cell - 1},${y - 2} ${x + cell - 3},${y}" fill="${col.squares[3]}" opacity="0.4"/>`;
        svg += `<polygon points="${x + cell - 3},${y} ${x + cell - 1},${y - 2} ${x + cell - 1},${y + cell - 3} ${x + cell - 3},${y + cell - 1}" fill="${col.squares[4]}" opacity="0.3"/>`;
      }
      svg += `<rect x="${x}" y="${y}" width="${cell - 1}" height="${cell - 1}" fill="${color}" rx="1.5"/>`;
    }
    if (VERIFIED.longestStreak >= 0) {
      let streakCount = 0;
      for (let i = 0; i < VERIFIED.yearData.length && streakCount < VERIFIED.longestStreak; i++) {
        if (Number(VERIFIED.yearData[i]) > 0) {
          streakCount++;
          const x = offsetX + (i % graphGrid) * cell;
          const y = offsetY + Math.floor(i / graphGrid) * cell;
          svg += `<rect x="${x}" y="${y}" width="${cell - 1}" height="${cell - 1}" fill="${col.squares[4]}" rx="1.5" opacity="0.95"/>`;
        }
      }
    }

    const statsY = 330;
    svg += `<line x1="18" y1="${statsY - 22}" x2="302" y2="${statsY - 22}" stroke="${col.border}" stroke-width="1"/>`;
    svg += `<text x="20" y="${statsY}" font-family="${MONO}" font-size="11" fill="${col.text}">Total: ${escapeXmlText(totalDisplay)}</text>`;
    svg += `<text x="20" y="${statsY + 20}" font-family="${MONO}" font-size="11" fill="${col.secondary}">Current streak: ${escapeXmlText(streakDisplay)}</text>`;
    svg += `<text x="20" y="${statsY + 40}" font-family="${MONO}" font-size="11" fill="${col.secondary}">Longest streak: ${escapeXmlText(longestDisplay)}</text>`;
    svg += `<text x="20" y="${statsY + 60}" font-family="${MONO}" font-size="11" fill="${col.secondary}">Started: ${escapeXmlText(startDisplay)}</text>`;
  }

  svg += `</svg>`;
  await writeCard(svg, 'streak', col);
  console.log('6. Streak card rendered');
}

// CARD 7: Project Universe
async function renderProjectsCard(col, VERIFIED, safe) {
  const projects = Array.isArray(VERIFIED.projects) ? VERIFIED.projects : [];
  const wrapText = (text, maxChars, maxLines) => {
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    const pushWord = (word) => {
      if (!line) line = word;
      else if ((line + ' ' + word).length <= maxChars) line += ' ' + word;
      else { lines.push(line); line = word; }
    };
    for (const raw of words) {
      let word = raw;
      while (word.length > maxChars) {
        pushWord(word.slice(0, maxChars));
        lines.push(line); line = '';
        word = word.slice(maxChars);
      }
      if (word) pushWord(word);
    }
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      const kept = lines.slice(0, maxLines);
      kept[maxLines - 1] = kept[maxLines - 1].replace(/\s+$/, '') + '.';
      return kept;
    }
    return lines;
  };

  const width = 680;
  const cellW = 300;
  const cellH = 132;
  const gapX = 22;
  const gapY = 22;
  const pad = 18;
  const top = 48;
  const depth = 10;
  const cols = 2;
  const rows = Math.max(1, Math.ceil(projects.length / cols));
  const height = top + rows * cellH + Math.max(0, rows - 1) * gapY + depth + 12;
  const p = 'pr';

  let svg = cardShell(width, height, col, p, '04', 'Project Universe');

  if (projects.length === 0) {
    svg += `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" font-family="${MONO}" font-size="12" fill="${col.secondary}">Unavailable</text>`;
  }

  projects.forEach((proj, i) => {
    const x = pad + (i % cols) * (cellW + gapX);
    const y = top + Math.floor(i / cols) * (cellH + gapY);
    const url = safeHttpUrl(proj.link);
    const nameLines = wrapText(proj.name || 'Project', 26, 3);
    const descLines = proj.description ? wrapText(proj.description, 36, 2) : [];
    const tech = [proj.language, ...(Array.isArray(proj.tags) ? proj.tags : [])].filter(Boolean).join(' \u00b7 ');
    const techLine = tech.length > 46 ? tech.slice(0, 45).trimEnd() + '.' : tech;

    let cell = '';
    // cast shadow + extruded top/right faces
    cell += `<rect x="${x + depth + 6}" y="${y + 8}" width="${cellW}" height="${cellH}" rx="6" fill="${col.squares[0]}" opacity="0.35"/>`;
    cell += `<polygon points="${x},${y} ${x + depth},${y - depth} ${x + cellW + depth},${y - depth} ${x + cellW},${y}" fill="${col.squares[1]}" opacity="0.95"/>`;
    cell += `<polygon points="${x + cellW},${y} ${x + cellW + depth},${y - depth} ${x + cellW + depth},${y + cellH - depth} ${x + cellW},${y + cellH}" fill="${col.squares[2]}" opacity="0.75"/>`;
    // front face
    cell += `<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="6" fill="url(#${p}panel)" stroke="${col.border}" stroke-width="1"/>`;
    cell += `<line x1="${x + 8}" y1="${y + 1}" x2="${x + cellW - 8}" y2="${y + 1}" stroke="${col.squares[3]}" stroke-width="1.2" opacity="0.75"/>`;
    // raised title plate
    cell += `<rect x="${x + 8}" y="${y + 8}" width="${cellW - 16}" height="${nameLines.length * 15 + 6}" rx="4" fill="${col.squares[0]}" opacity="0.55"/>`;
    cell += `<line x1="${x + 8}" y1="${y + 8}" x2="${x + cellW - 8}" y2="${y + 8}" stroke="${col.squares[4]}" stroke-width="1" opacity="0.5"/>`;
    nameLines.forEach((line, li) => {
      cell += `<text x="${x + 16}" y="${y + 21 + li * 15}" font-family="${FONT}" font-size="12" font-weight="700" fill="${col.text}">${escapeXmlText(line)}</text>`;
    });
    descLines.forEach((line, li) => {
      cell += `<text x="${x + 14}" y="${y + 34 + nameLines.length * 15 + li * 14}" font-family="${FONT}" font-size="10" fill="${col.secondary}">${escapeXmlText(line)}</text>`;
    });
    // dimensional separator + tech label
    cell += `<line x1="${x + 12}" y1="${y + cellH - 26}" x2="${x + cellW - 12}" y2="${y + cellH - 26}" stroke="${col.border}" stroke-width="1" opacity="0.9"/>`;
    if (techLine) {
      cell += `<text x="${x + 14}" y="${y + cellH - 10}" font-family="${MONO}" font-size="9" fill="${col.squares[3]}">${escapeXmlText(techLine)}</text>`;
    }
    svg += url ? `<a href="${escapeXmlAttribute(url)}" target="_blank">${cell}</a>` : cell;
  });

  svg += `</svg>`;
  await writeCard(svg, 'projects', col);
  console.log('7. Project network card rendered');
}

// CARD 5: Experience Timeline (verified statements only)
async function renderTimelineCard(col, ABOUT) {
  const entries = [ABOUT[0], ABOUT[2], ABOUT[3]].filter(Boolean);
  const width = 630;
  const rowH = 62;
  const top = 62;
  const height = top + Math.max(entries.length, 1) * rowH + 20;
  const p = 'tl';
  let svg = cardShell(width, height, col, p, '05', 'Experience Timeline');

  const x0 = 46;
  const wrap = (text, maxChars, maxLines) => {
    const words = String(text).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    for (const w of words) {
      if (!line) line = w;
      else if ((line + ' ' + w).length <= maxChars) line += ' ' + w;
      else { lines.push(line); line = w; }
    }
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      const kept = lines.slice(0, maxLines);
      kept[maxLines - 1] = kept[maxLines - 1].replace(/\s+$/, '') + '.';
      return kept;
    }
    return lines;
  };

  if (entries.length === 0) {
    svg += `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" font-family="${MONO}" font-size="12" fill="${col.secondary}">Unavailable</text>`;
  }
  if (entries.length > 1) {
    svg += `<line x1="${x0}" y1="${top}" x2="${x0}" y2="${top + (entries.length - 1) * rowH}" stroke="url(#${p}accent)" stroke-width="2" opacity="0.65"/>`;
  }
  entries.forEach((line, i) => {
    const y = top + i * rowH;
    // A year chip appears only when the statement itself contains a year.
    const year = (line.match(/\b(?:19|20)\d{2}\b/) || [])[0] || null;
    svg += raisedPanel(x0 + 20, y - 20, width - x0 - 42, 44, col, p, { depth: 6, rx: 8 });
    svg += `<polygon points="${x0},${y - 7} ${x0 + 7},${y} ${x0},${y + 7} ${x0 - 7},${y}" fill="${col.card}" stroke="${col.squares[3]}" stroke-width="1.5"/>`;
    svg += `<circle cx="${x0}" cy="${y}" r="2.5" fill="${col.squares[4]}"/>`;
    svg += `<line x1="${x0 + 8}" y1="${y}" x2="${x0 + 20}" y2="${y}" stroke="${col.border}" stroke-width="1"/>`;
    const lines = wrap(line, 70, 2);
    lines.forEach((l, li) => {
      svg += `<text x="${x0 + 30}" y="${y - 6 + li * 14}" font-family="${FONT}" font-size="11" fill="${col.text}">${escapeXmlText(l)}</text>`;
    });
    if (year) {
      const chipW = year.length * 6.5 + 12;
      const chipX = x0 + 20 + (width - x0 - 42) - chipW - 8;
      svg += `<rect x="${chipX}" y="${y - 9}" width="${chipW}" height="15" rx="7" fill="${col.squares[0]}" stroke="${col.squares[3]}" stroke-width="0.8"/>`;
      svg += `<text x="${chipX + chipW / 2}" y="${y + 2}" text-anchor="middle" font-family="${MONO}" font-size="8.5" fill="${col.squares[3]}">${escapeXmlText(year)}</text>`;
    }
  });

  svg += `</svg>`;
  await writeCard(svg, 'timeline', col);
  console.log('Experience timeline rendered');
}

// CARD 8: Connection Layer
async function renderLinksCard(col, VERIFIED, safe, margin) {
  const links = VERIFIED.links || {};
  const username = VERIFIED.githubUsername || 'Sudhakar-2005';
  const btns = [
    { label: 'GitHub', url: safeHttpUrl(links.github) || `https://github.com/${username}` },
  ];
  const portfolioUrl = safeHttpUrl(PORTFOLIO_URL);
  if (portfolioUrl) btns.push({ label: 'Portfolio', url: portfolioUrl });
  const instagramUrl = safeHttpUrl(links.instagram);
  if (instagramUrl && instagramUrl.replace(/\/+$/, '') !== 'https://instagram.com') {
    btns.push({ label: 'Instagram', url: instagramUrl });
  }
  const linkedinUrl = safeHttpUrl(links.linkedin);
  if (linkedinUrl && linkedinUrl !== 'https://linkedin.com/in/sudhakar') {
    btns.push({ label: 'LinkedIn', url: linkedinUrl });
  }
  if (links.email && links.email.trim() !== '' && !links.email.includes('placeholder')) {
    btns.push({ label: 'Email', url: `mailto:${links.email.trim()}` });
  }

  const pillW = 110;
  const pillH = 32;
  const gap = 12;
  const totalWidth = margin * 2 + btns.length * pillW + Math.max(0, btns.length - 1) * gap;
  const totalHeight = 36 + pillH + 24;
  const p = 'ln';

  let svg = cardShell(totalWidth, totalHeight, col, p, '09', 'Connect');

  btns.forEach((btn, i) => {
    const x = margin + i * (pillW + gap);
    const y = 44;
    svg += `<a href="${escapeXmlAttribute(btn.url)}" target="_blank">`;
    svg += `<rect x="${x+2}" y="${y+3}" width="${pillW}" height="${pillH}" rx="16" fill="${col.squares[0]}" opacity="0.35"/>`;
    svg += `<rect x="${x}" y="${y}" width="${pillW}" height="${pillH}" fill="${col.squares[0]}" stroke="${col.border}" stroke-width="1" rx="16"/>`;
    svg += `<line x1="${x+16}" y1="${y+1}" x2="${x+pillW-16}" y2="${y+1}" stroke="${col.squares[3]}" stroke-width="1" opacity="0.6"/>`;
    svg += `<circle cx="${x + 16}" cy="${y + pillH / 2}" r="4" fill="${col.squares[4]}"/>`;
    svg += `<text x="${x + 28}" y="${y + pillH / 2 + 4}" font-family="'Segoe UI', Helvetica, Arial, sans-serif" font-size="11" font-weight="600" fill="${col.text}">${escapeXmlText(btn.label)}</text>`;
    svg += `</a>`;
  });

  svg += `</svg>`;
  await writeCard(svg, 'links', col);
  console.log('8. Connection layer card rendered');
}

// CARD 9: Footer
async function renderFooterCard(col) {
  const width = 630;
  const height = 96;
  const p = 'f';
  let svg = cardShell(width, height, col, p, '10', 'Footer', { header: false });
  svg += `<text x="20" y="30" font-family="Menlo, monospace" font-size="12" letter-spacing="2" fill="${col.secondary}">NEURAL DIMENSION</text>`;
  svg += `<line x1="480" y1="30" x2="600" y2="30" stroke="${col.border}" stroke-width="1"/>`;
  svg += `<circle cx="480" cy="30" r="3" fill="${col.squares[3]}"/>`;
  svg += `<circle cx="540" cy="30" r="5" fill="none" stroke="${col.squares[4]}" stroke-width="1.5"/>`;
  svg += `<circle cx="540" cy="30" r="2" fill="${col.squares[3]}"/>`;
  svg += `<circle cx="600" cy="30" r="3" fill="${col.squares[3]}"/>`;
  const barX = 20;
  const barY = 55;
  const barWidth = 500;
  const barHeight = 10;
  const totalSquares = 12;
  for (let i = 0; i < totalSquares; i++) {
    const x = barX + i * (barWidth / totalSquares);
    const color = i % 3 === 0 ? col.squares[4] : col.squares[3];
    svg += `<rect x="${x}" y="${barY}" width="${barWidth / totalSquares - 2}" height="${barHeight}" fill="${color}" rx="2" opacity="0.45"/>`;
  }
  svg += `<text x="${barX}" y="${barY + barHeight + 20}" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}" style="dominant-baseline: center;">Everything up-to-date</text>`;
  svg += `</svg>`;
  await writeCard(svg, 'footer', col);
  console.log('9. Footer card rendered');
}

// README
function generateREADME(VERIFIED, safe, USERNAME, SHORT_NAME, ROLE, LOCATION, ABOUT, STACK, PROJECTS, LINKS) {
  const pic = (card) => {
    const lightImg = `./profile/cards/${card}.svg`;
    const darkImg = `./profile/cards/${card}-dark.svg`;
    const alt = `${card.charAt(0).toUpperCase() + card.slice(1)} card`;
    // Natural size for small cards; GitHub's max-width caps the wide ones.
    return `<picture>\n  <source media="(prefers-color-scheme: light)" srcset="${lightImg}">\n  <source media="(prefers-color-scheme: dark)" srcset="${darkImg}">\n  <img alt="${escapeXmlAttribute(alt)}" src="${lightImg}" style="max-width:100%;">\n</picture>`;
  };

  const skillGroups = SKILL_GROUPS;
  const groupedTech = new Set(skillGroups.flatMap(([, items]) => items));
  const skillLines = skillGroups
    .map(([name, items]) => ({ name, items: items.filter(t => STACK.includes(t)) }))
    .filter(g => g.items.length > 0);
  const ungrouped = STACK.filter(t => !groupedTech.has(t));
  if (ungrouped.length > 0) skillLines.push({ name: 'Additional', items: ungrouped });
  const skillsMd = skillLines
    .map(g => `- **${escapeXmlText(g.name)}:** ${g.items.map(t => escapeXmlText(t)).join(', ')}`)
    .join('\n');

  const projectsMd = PROJECTS.map(proj => {
    const url = safeHttpUrl(proj.link);
    const name = escapeXmlText(proj.name || 'Project');
    const title = url ? `[${name}](${escapeXmlAttribute(url)})` : name;
    const meta = [proj.language, ...(Array.isArray(proj.tags) ? proj.tags : [])]
      .filter(Boolean).map(t => escapeXmlText(t)).join(' \u00b7 ');
    const desc = proj.description ? `\n  ${escapeXmlText(proj.description)}` : '';
    const metaLine = meta ? `\n  Technologies: ${meta}` : '';
    return `- **${title}**${desc}${metaLine}`;
  }).join('\n');

  const githubUrl = `https://github.com/${USERNAME}`;
  const portfolioUrl = PORTFOLIO_URL;
  const instagramUrl = safeHttpUrl(LINKS.instagram);
  const connectionLines = [
    `- GitHub: [${escapeXmlText(USERNAME)}](${escapeXmlAttribute(safeHttpUrl(LINKS.github) || githubUrl)})`,
    `- Portfolio: [${escapeXmlText(portfolioUrl)}](${escapeXmlAttribute(portfolioUrl)})`,
  ];
  if (instagramUrl) {
    connectionLines.push(`- Instagram: [${escapeXmlText(instagramUrl)}](${escapeXmlAttribute(instagramUrl)})`);
  }
  const connectionMd = connectionLines.join('\n');

  // No role/title label in headline or tagline (identity rule).
  const readme = [
    `# ${escapeXmlText(SHORT_NAME)}`,
    '',
    'Building practical AI systems across real projects, products, and experiments.',
    '',
    '## Hero Dimension',
    '',
    pic('header'),
    '',
    '---',
    '',
    '## Identity Layer',
    '',
    pic('about'),
    '',
    '---',
    '',
    '## Technology Dimension',
    '',
    skillsMd,
    '',
    pic('stack'),
    '',
    '---',
    '',
    '## Project Universe',
    '',
    projectsMd,
    '',
    pic('projects'),
    '',
    '---',
    '',
    '## Experience Timeline',
    '',
    pic('timeline'),
    '',
    '---',
    '',
    '## Activity Dimension',
    '',
    'Contribution statistics are fetched from the GitHub API; any metric that is unavailable is shown as "Unavailable" rather than estimated.',
    '',
    '<table>',
    '<tr>',
    `<td>${pic('stats')}</td>`,
    `<td>${pic('languages')}</td>`,
    '</tr>',
    '</table>',
    '',
    pic('streak'),
    '',
    '---',
    '',
    '## Connection Layer',
    '',
    connectionMd,
    '',
    pic('links'),
    '',
    '---',
    '',
    pic('footer'),
    '',
  ].join('\n');

  fs.writeFileSync(README_PATH, readme);
  console.log(`README.md written to ${README_PATH}`);
}

async function main() {
  try {
    const loadResult = await loadData();
    const { USERNAME, SHORT_NAME, ROLE, LOCATION, ABOUT, STACK, PROJECTS, LINKS, VERIFIED, hasVerifiedData, hasApiData, apiFailureReason, safe } = loadResult;

    console.log(`Rendering profile cards for ${USERNAME}...`);
    console.log(`hasApiData: ${hasApiData}, hasVerifiedData: ${hasVerifiedData}`);
    if (apiFailureReason) console.log(`API failure reason: ${apiFailureReason}`);

    const MODE = typeof window === 'undefined' ? 'light' : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const COL = MODE === 'dark' ? COLORS.dark : COLORS.light;
    const margin = 8;

    await renderHeaderCard(COL, SHORT_NAME, ROLE, LOCATION);
    await renderAboutCard(COL, VERIFIED, safe);
    await renderStackCard(COL, STACK);
    await renderStatsCard(COL, VERIFIED, safe);
    await renderLanguagesCard(COL, VERIFIED);
    await renderStreakCard(COL, VERIFIED, safe);
    await renderProjectsCard(COL, VERIFIED, safe);
    await renderTimelineCard(COL, ABOUT);
    await renderLinksCard(COL, VERIFIED, safe, margin);
    await renderFooterCard(COL);
    generateREADME(VERIFIED, safe, USERNAME, SHORT_NAME, ROLE, LOCATION, ABOUT, STACK, PROJECTS, LINKS);

    console.log('\nAll cards rendered successfully!');
    console.log(`Cards saved to profile/cards/ directory`);
    console.log(`README.md written to the repository root`);
    console.log(`API data available: ${hasApiData}, Verified data: ${hasVerifiedData}`);
  } catch (err) {
    console.error('Error rendering cards:', err.message);
    console.error(err.stack);
    process.exit(1);
  }
}

main();
