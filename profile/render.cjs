/**
 * Render.cjs - Draws every card twice (light and dark) into profile/cards/
 * and writes README.md with color-scheme switching.
 * Uses: simple-icons (logo URLs).
 *
 * Reads: profile/config.json and profile/data/github.json
 * Writes: profile/cards/*.svg and README.md
 */

const fs = require('node:fs');
const path = require('node:path');
const { writeFile } = require('node:fs/promises');
const { createHash } = require('node:crypto');

// Resolve paths relative to the repository root
const REPO_DIR = process.cwd();
const PROFILE_DIR = path.join(REPO_DIR, 'profile');
const CARDS_DIR = path.join(PROFILE_DIR, 'cards');
const README_PATH = path.join(REPO_DIR, 'README.md');

// Ensure cards directory exists
if (!fs.existsSync(CARDS_DIR)) {
  fs.mkdirSync(CARDS_DIR, { recursive: true });
}

// Color palette (light / dark) - used by all card functions
// Neural design system: deep-navy surfaces, electric cyan primary
// accent, violet secondary accent. Light and dark palettes are kept
// fully disjoint so writeCard's one-to-one color derivation stays exact.
const COLORS = {
  light: {
    card: '#EEF2FF',
    border: '#C4B5FD',
    text: '#101828',
    secondary: '#64748B',
    squares: ['#E0E7FF', '#C7D2FE', '#A5B4FC', '#818CF8', '#6366F1'],
    darkSquares: ['#0B1E33', '#16405F', '#155E75', '#22D3EE', '#8B5CF6'],
  },
  dark: {
    card: '#070B14',
    border: '#263449',
    text: '#E6EDF7',
    secondary: '#94A3B8',
    squares: ['#0B1E33', '#16405F', '#155E75', '#22D3EE', '#8B5CF6'],
    darkSquares: ['#E0E7FF', '#C7D2FE', '#A5B4FC', '#818CF8', '#6366F1'],
  },
};

// Shared skill grouping (Skill Network card + README) and portfolio URL.
// Only technologies present in config.stack are ever rendered.
const SKILL_GROUPS = [
  ['Languages', ['Python', 'JavaScript', 'TypeScript']],
  ['Frontend', ['HTML', 'CSS', 'React', 'Next.js', 'Tailwind CSS']],
  ['Backend & Data', ['Node.js', 'Express', 'Django', 'Flask', 'PostgreSQL']],
  ['Tools & Delivery', ['Git', 'GitHub Actions', 'Docker']],
];
const PORTFOLIO_URL = 'https://sudhakar-portfolio-251705.netlify.app/';

// Escape a value for safe insertion as XML text content
function escapeXmlText(value) {
  return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Escape a value for safe insertion inside a double-quoted XML attribute
function escapeXmlAttribute(value) {
  return escapeXmlText(value).replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

// Return the trimmed URL only if it parses and uses an allowed protocol
// (https/http for web links, mailto for email); null otherwise. This
// rejects javascript:, data:, vbscript:, protocol-relative and
// control-character-smuggled URLs.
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

/**
 * writeCard(svgContent, cardName, col) - Writes an SVG card to both light and dark files.
 * Individual one-to-one color mappings — never pipe-separated.
 */
async function writeCard(svgContent, cardName, col) {
  // Write light version
  const lightPath = path.join(CARDS_DIR, `${cardName}.svg`);
  await writeFile(lightPath, svgContent);
  console.log(`Wrote light card: ${lightPath}`);

  // Create dark version by swapping colors from light to dark palette
  // Individual one-to-one color mappings — never pipe-separated
  let darkSvg = svgContent;
  darkSvg = darkSvg.replace(new RegExp(COLORS.light.card.replace('#', '\\#'), 'g'), COLORS.dark.card);
  darkSvg = darkSvg.replace(new RegExp(COLORS.light.border.replace('#', '\\#'), 'g'), COLORS.dark.border);
  darkSvg = darkSvg.replace(new RegExp(COLORS.light.text.replace('#', '\\#'), 'g'), COLORS.dark.text);
  darkSvg = darkSvg.replace(new RegExp(COLORS.light.secondary.replace('#', '\\#'), 'g'), COLORS.dark.secondary);
  // Individual square color mappings (one-to-one, no pipes)
  for (let i = 0; i < COLORS.light.squares.length; i++) {
    const lightSquare = COLORS.light.squares[i];
    const darkSquare = COLORS.dark.squares[i];
    darkSvg = darkSvg.replace(new RegExp(lightSquare.replace('#', '\\#'), 'g'), darkSquare);
  }

  const darkPath = path.join(CARDS_DIR, `${cardName}-dark.svg`);
  await writeFile(darkPath, darkSvg);
  console.log(`Wrote dark card: ${darkPath}`);
}
async function loadData() {
  const configPath = path.join(PROFILE_DIR, 'config.json');
  const configContent = await fs.promises.readFile(configPath, 'utf8');
  const config = JSON.parse(configContent.trim());

  const dataPath = path.join(PROFILE_DIR, 'data', 'github.json');
  let data;
  let hasApiData = false;
  let apiFailureReason = null;

  // Try to read github.json — if present, parse it; if missing, that's OK
  try {
    const dataContent = await fs.promises.readFile(dataPath, 'utf8');
    data = JSON.parse(dataContent.trim());

    // Determine if this is API-fetched data or verified config data
    // RULE: Never infer API verification from sample:false or totalContributions >= 0
    // RULE: Represent unavailable values explicitly
    if (data.dataSource === 'api-fetch') {
      // This was fetched from the GitHub API — treat as real API data
      hasApiData = true;
    } else if (data.dataSource === 'config-verified') {
      // This is operator-verified config data — keep as verified
      hasApiData = false;
    } else {
      // Unknown or missing dataSource — treat as unverified, fall back to config
      hasApiData = false;
      data = { sample: false, dataSource: 'config-verified' }; // reset to config-verified base
    }

    // Store any API failure reason for reference
    apiFailureReason = data.apiFailureReason || null;
  } catch (e) {
    // profile/data/ or github.json missing — that's OK, fall back to config
    data = { sample: false, dataSource: 'config-verified', totalContributions: 0 };
    hasApiData = false;
    apiFailureReason = 'github.json missing — using operator config';
  }

  // RULE: Never overwrite previously verified data with incomplete data
  // If we have previously verified (api-fetched) data, preserve it unless API just failed
  // If no API data and no config data, use neutral unavailable state

  // Helper: safely get a field, returning neutral unavailable state when missing
  const safe = (value, fallback) => (value !== undefined && value !== null) ? value : fallback;

  // === VERIFIED OPERATOR INFORMATION from config.json (always trusted) ===
  // This is the base data that never changes unless the operator edits config.json
  const VERIFIED = {
    // Verified operator information from config.json — never fabricated
    username: config.githubUsername || 'Sudhakar-2005',
    role: config.role || 'AI Engineering | Forward Deployed Engineering',
    location: config.location || 'City, Country',

    // About from config (operator-confirmed)
    about: config.about || [],

    // Stack from config (operator-confirmed)
    stack: config.stack || [],

    // Projects from verified config (operator-confirmed)
    projects: config.projects || [],

    // Links from verified config — no placeholder email
    links: config.links || {
      github: `https://github.com/${config.githubUsername || 'Sudhakar-2005'}`,
      instagram: config.links?.instagram || 'https://instagram.com',
      linkedin: config.links?.linkedin || 'https://linkedin.com/in/sudhakar'
    },

    // === API CONTRIBUTION DATA (only from successful GraphQL fetch) ===
    // These are filled in only when real API data is available
    totalContributions: hasApiData ? (data.totalContributions !== undefined ? Number(data.totalContributions) : -1) : -1,
    // -1 explicitly means "unavailable via API"; 0 is a valid genuine value
    totalCommitContributions: hasApiData ? (data.totalCommitContributions !== undefined ? Number(data.totalCommitContributions) : -1) : -1,
    totalPullRequestContributions: hasApiData ? (data.totalPullRequestContributions !== undefined ? Number(data.totalPullRequestContributions) : -1) : -1,
    totalIssueContributions: hasApiData ? (data.totalIssueContributions !== undefined ? Number(data.totalIssueContributions) : -1) : -1,
    starCount: hasApiData ? (data.starCount !== undefined ? Number(data.starCount) : -1) : -1,
    repoCount: hasApiData ? (data.repoCount !== undefined ? Number(data.repoCount) : -1) : -1,

    // Commit data — only from API, never fabricated
    // When hasApiData is false, these are explicitly "unavailable" (-1)
    headHash: hasApiData ? (data.headHash || '') : '',
    headMessage: hasApiData ? (data.headMessage || 'Unavailable') : 'Unavailable',
    headDate: hasApiData ? (data.headDate || 'Unavailable') : 'Unavailable',
    commitMessages: hasApiData ? (data.commitMessages || []) : [],
    commitDates: hasApiData ? (data.commitDates || []) : [],
    commitHashes: hasApiData ? (data.commitHashes || []) : [],

    // Languages — from config only (not typically from basic GraphQL)
    languages: data.languages || config.languages || [],

    // Streak data — only from API when available; -1 = unavailable
    currentStreak: hasApiData ? (data.currentStreak !== undefined ? Number(data.currentStreak) : -1) : -1,
    longestStreak: hasApiData ? (data.longestStreak !== undefined ? Number(data.longestStreak) : -1) : -1,
    startDate: hasApiData ? (data.startDate || config.startDate || 'Unavailable') : 'Unavailable',
    yearData: hasApiData ? (data.yearData || []) : [],
  };

  // === DERIVE SIMPLE VARIABLES from merged data source ===
  // These provide backward-compatible simple access for card functions
  const USERNAME = VERIFIED.username;
  const SHORT_NAME = config.shortName || 'Sudhakar';
  const ROLE = VERIFIED.role;
  const LOCATION = VERIFIED.location;
  const ABOUT = config.about || [];
  const STACK = config.stack || [];
  const PROJECTS = VERIFIED.projects;
  const LINKS = VERIFIED.links;

  // === FLAG: do we have verified API contribution data? ===
  // hasVerifiedData is true ONLY when API data was successfully fetched
  // It is NOT true just because sample===false or totalContributions>=0
  const hasVerifiedApiData = hasApiData;

  return {
    config,
    USERNAME,
    SHORT_NAME,
    ROLE,
    LOCATION,
    ABOUT,
    STACK,
    PROJECTS,
    LINKS,
    VERIFIED,
    hasVerifiedData: hasVerifiedApiData,  // true only when API fetch succeeded
    hasApiData,
    apiFailureReason,
    safe
  };
}

// ============================================================
// CARD 1: Header (1280x420)
// ============================================================
async function renderHeaderCard(col, SHORT_NAME, ROLE, LOCATION) {
  const width = 1280;
  const height = 420;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="Header card for ${escapeXmlAttribute(SHORT_NAME)}" style="background: ${col.card}; border: 1px solid ${col.border};">`;
  svg += `<defs><linearGradient id="neuralGrad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${col.squares[3]}"/><stop offset="1" stop-color="${col.squares[4]}"/></linearGradient></defs>`;

  // Deterministic constellation (seeded PRNG — identical on every render)
  let seed = 42;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const nodes = [];
  for (let i = 0; i < 26; i++) {
    nodes.push({ x: Math.round(660 + rand() * 580), y: Math.round(28 + rand() * 364), r: 2 + rand() * 3 });
  }
  nodes.forEach((a, i) => {
    nodes.forEach((b, j) => {
      if (j <= i) return;
      if (Math.hypot(a.x - b.x, a.y - b.y) < 180) {
        svg += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col.border}" stroke-width="1"/>`;
      }
    });
  });
  nodes.forEach((n) => {
    svg += `<circle cx="${n.x}" cy="${n.y}" r="${n.r.toFixed(1)}" fill="${col.squares[3]}" opacity="0.5"/>`;
  });

  // Neural core hub with satellite nodes
  const hub = { x: 985, y: 205 };
  const satellites = [
    { dx: -120, dy: -85, r: 7 }, { dx: 95, dy: -110, r: 6 }, { dx: 130, dy: 25, r: 8 },
    { dx: 60, dy: 120, r: 6 }, { dx: -105, dy: 95, r: 7 }, { dx: -165, dy: -10, r: 5 },
  ];
  satellites.forEach((sat, i) => {
    const x = hub.x + sat.dx, y = hub.y + sat.dy;
    svg += `<line x1="${hub.x}" y1="${hub.y}" x2="${x}" y2="${y}" stroke="${col.squares[4]}" stroke-width="1.5" opacity="0.65"/>`;
    svg += `<circle cx="${x}" cy="${y}" r="${sat.r}" fill="none" stroke="${i % 2 ? col.squares[4] : col.squares[3]}" stroke-width="2"/>`;
    svg += `<circle cx="${x}" cy="${y}" r="2" fill="${i % 2 ? col.squares[3] : col.squares[4]}"/>`;
  });
  svg += `<circle cx="${hub.x}" cy="${hub.y}" r="26" fill="none" stroke="${col.squares[4]}" stroke-width="2.5"/>`;
  svg += `<circle cx="${hub.x}" cy="${hub.y}" r="11" fill="${col.squares[3]}"/>`;
  svg += `<circle cx="${hub.x}" cy="${hub.y}" r="4" fill="${col.squares[4]}"/>`;

  // Signal pathway from the identity block toward the core
  svg += `<polyline points="70,300 420,300 560,255 820,205" fill="none" stroke="${col.squares[3]}" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.7"/>`;
  svg += `<circle cx="70" cy="300" r="4" fill="${col.squares[3]}"/>`;

  // Profile identity — use VERIFIED data (from config, never fabricated)
  const font = `'Segoe UI', Helvetica, Arial, sans-serif`;
  svg += `<text x="70" y="150" font-family="${font}" font-size="54" font-weight="700" fill="${col.text}">${escapeXmlText(SHORT_NAME)}</text>`;
  svg += `<rect x="72" y="178" width="300" height="3" fill="url(#neuralGrad)"/>`;
  svg += `<text x="70" y="222" font-family="${font}" font-size="25" font-weight="600" fill="url(#neuralGrad)">${escapeXmlText(ROLE)}</text>`;
  svg += `<text x="70" y="262" font-family="${font}" font-size="19" fill="${col.secondary}">${escapeXmlText(LOCATION)}</text>`;

  svg += `</svg>`;

  await writeCard(svg, 'header', col);
  console.log('1. Header card rendered');
}

// ============================================================
// CARD 2: About (git log graph)
// ============================================================
async function renderAboutCard(col, VERIFIED, safe) {
  // Input Layer: the operator's genuine about statements on a connected
  // input bus. Genuine commit records (when API data provides them) are
  // shown below as contribution signals. Nothing is fabricated.

  let lines = [];
  const hasRealCommitData = VERIFIED.commitMessages && VERIFIED.commitMessages.length > 0;

  if (!hasRealCommitData) {
    lines.unshift({ hash: '', message: 'No contribution data available', date: '' });
  } else {
    const apiContributions = VERIFIED.totalContributions;
    const displayCount = apiContributions !== undefined && apiContributions >= 0 ? Math.min(apiContributions, 24) : 0;

    lines.unshift({
      hash: VERIFIED.headHash || '',
      message: VERIFIED.headMessage || 'Unavailable',
      date: VERIFIED.headDate || 'Unavailable'
    });

    if (displayCount > 0 && VERIFIED.commitMessages && VERIFIED.commitMessages.length > 0) {
      for (let i = 0; i < displayCount; i++) {
        const msg = VERIFIED.commitMessages[i] || null;
        const realDate = VERIFIED.commitDates && VERIFIED.commitDates[i] ? VERIFIED.commitDates[i] : null;
        const date = realDate ? realDate : 'Unavailable';
        if (msg) {
          lines.push({
            hash: VERIFIED.commitHashes && VERIFIED.commitHashes[i] ? VERIFIED.commitHashes[i] : '',
            message: msg,
            date: date
          });
        }
      }
    }
  }

  const statements = Array.isArray(VERIFIED.about) ? VERIFIED.about : [];
  const rowH = 30;
  const width = 630;
  const firstY = 64;
  const stmtRows = Math.max(statements.length, 1);
  const dividerY = firstY + stmtRows * rowH + 8;
  const height = dividerY + 26 + lines.length * rowH + 18;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="About input layer card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

  // Panel title with node icon
  svg += `<circle cx="26" cy="24" r="7" fill="none" stroke="${col.squares[4]}" stroke-width="2"/>`;
  svg += `<circle cx="26" cy="24" r="2.5" fill="${col.squares[3]}"/>`;
  svg += `<text x="44" y="29" font-family="Menlo, monospace" font-size="12" font-weight="700" letter-spacing="3" fill="${col.squares[3]}">INPUT LAYER</text>`;

  // Input bus connecting the statement nodes
  if (statements.length > 1) {
    svg += `<line x1="26" y1="${firstY}" x2="26" y2="${firstY + (statements.length - 1) * rowH}" stroke="${col.border}" stroke-width="2"/>`;
  }
  if (statements.length > 0) {
    statements.forEach((line, i) => {
      const y = firstY + i * rowH;
      svg += `<circle cx="26" cy="${y}" r="5" fill="${i % 2 ? col.squares[4] : col.squares[3]}"/>`;
      svg += `<text x="44" y="${y + 4}" font-family="'Segoe UI', Helvetica, Arial, sans-serif" font-size="13" fill="${col.text}">${escapeXmlText(line)}</text>`;
    });
  } else {
    svg += `<circle cx="26" cy="${firstY}" r="5" fill="${col.squares[3]}"/>`;
    svg += `<text x="44" y="${firstY + 4}" font-family="'Segoe UI', Helvetica, Arial, sans-serif" font-size="13" fill="${col.secondary}">Unavailable</text>`;
  }

  // Contribution signals (genuine API commit records only)
  svg += `<line x1="20" y1="${dividerY}" x2="${width - 20}" y2="${dividerY}" stroke="${col.border}" stroke-width="1"/>`;
  svg += `<text x="26" y="${dividerY + 20}" font-family="Menlo, monospace" font-size="9" letter-spacing="2" fill="${col.secondary}">CONTRIBUTION SIGNALS</text>`;
  lines.forEach((line, i) => {
    const y = dividerY + 26 + i * rowH;
    svg += `<circle cx="26" cy="${y}" r="3" fill="${col.squares[0]}" stroke="${col.squares[3]}" stroke-width="1.5"/>`;
    svg += `<text x="40" y="${y + 4}" font-family="Menlo, monospace" font-size="10" fill="${col.secondary}">${escapeXmlText(line.hash)}</text>`;
    svg += `<text x="130" y="${y + 4}" font-family="Menlo, monospace" font-size="10" fill="${col.text}">${escapeXmlText(line.message)}</text>`;
    svg += `<text x="${width - 20}" y="${y + 4}" text-anchor="end" font-family="Menlo, monospace" font-size="10" fill="${col.secondary}">${escapeXmlText(line.date)}</text>`;
  });

  svg += `</svg>`;
  await writeCard(svg, 'about', col);
  console.log('2. About card rendered');
}

// ============================================================
// CARD 3: Stack (8 square tiles per row with logos)
// ============================================================
async function renderStackCard(col, STACK) {
  // Skill Network: one node per configured technology, clustered by the
  // shared SKILL_GROUPS definitions. Placement is deterministic
  // (fixed grid per group) and collision-free by construction.
  const groups = SKILL_GROUPS
    .map(([name, items]) => ({ name, items: items.filter(t => STACK.includes(t)) }))
    .filter(g => g.items.length > 0);
  const groupedTech = new Set(SKILL_GROUPS.flatMap(([, items]) => items));
  const ungrouped = STACK.filter(t => !groupedTech.has(t));
  if (ungrouped.length > 0) groups.push({ name: 'Additional', items: ungrouped });

  const width = 700;
  const pad = 20;
  const gap = 16;
  const headerH = 38;
  const rowH = 34;
  const maxRows = Math.max(1, ...groups.map(g => g.items.length));
  const height = headerH + maxRows * rowH + 20;
  const colW = Math.floor((width - pad * 2 - (groups.length - 1) * gap) / Math.max(groups.length, 1));

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="Skill network card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

  const font = `'Segoe UI', Helvetica, Arial, sans-serif`;
  groups.forEach((g, ci) => {
    const x0 = pad + ci * (colW + gap);
    // Group header with node icon
    svg += `<circle cx="${x0 + 6}" cy="24" r="5" fill="none" stroke="${col.squares[4]}" stroke-width="2"/>`;
    svg += `<text x="${x0 + 18}" y="28" font-family="${font}" font-size="11" font-weight="700" letter-spacing="1" fill="${col.squares[3]}">${escapeXmlText(g.name.toUpperCase())}</text>`;
    svg += `<line x1="${x0}" y1="36" x2="${x0 + colW}" y2="36" stroke="${col.border}" stroke-width="1"/>`;

    // Vertical pathway connecting this cluster's nodes
    const firstY = headerH + 16;
    const lastY = firstY + (g.items.length - 1) * rowH;
    if (g.items.length > 1) {
      svg += `<line x1="${x0 + 8}" y1="${firstY}" x2="${x0 + 8}" y2="${lastY}" stroke="${col.border}" stroke-width="2"/>`;
    }
    g.items.forEach((tech, ri) => {
      const y = firstY + ri * rowH;
      svg += `<circle cx="${x0 + 8}" cy="${y}" r="5" fill="${ri % 2 ? col.squares[4] : col.squares[3]}"/>`;
      svg += `<text x="${x0 + 20}" y="${y + 4}" font-family="${font}" font-size="12" fill="${col.text}">${escapeXmlText(tech)}</text>`;
    });

    // Pathway connector to the next cluster
    if (ci < groups.length - 1) {
      const midY = headerH + 16 + Math.floor(Math.min(g.items.length, groups[ci + 1].items.length) / 2) * rowH;
      svg += `<line x1="${x0 + colW}" y1="${midY}" x2="${x0 + colW + gap}" y2="${midY}" stroke="${col.squares[4]}" stroke-width="1.5" stroke-dasharray="3 3" opacity="0.7"/>`;
    }
  });

  svg += `</svg>`;
  await writeCard(svg, 'stack', col);
  console.log('3. Skill network card rendered');
}

// ============================================================
// CARD 4: Stats (half width)
// ============================================================
async function renderStatsCard(col, VERIFIED, safe) {
  // Use genuine values; -1 explicitly means "unavailable via API"
  // RULE: Do not use || 0 fallbacks that hide unavailable state
  const commits = VERIFIED.totalCommitContributions;  // may be -1 (unavailable) or 0 (genuine)
  const prs = VERIFIED.totalPullRequestContributions;  // may be -1 (unavailable) or 0 (genuine)
  const issues = VERIFIED.totalIssueContributions;    // may be -1 (unavailable) or 0 (genuine)
  const stars = VERIFIED.starCount;                    // may be -1 (unavailable) or 0 (genuine)
  const reposCount = VERIFIED.repoCount;               // may be -1 (unavailable) or 0 (genuine)

  const values = [
    { label: 'Commits', value: commits },
    { label: 'PRs', value: prs },
    { label: 'Issues', value: issues },
    { label: 'Stars', value: stars },
    { label: 'Repos', value: reposCount },
  ];

  // Calculate max value, treating -1 as unavailable (skip it)
  // Only use values >= 0 for the range calculation
  const validValues = values.map(v => v.value).filter(v => v >= 0);
  const maxVal = validValues.length > 0 ? Math.max(...validValues) : 0;
  const logMin = 1;
  // If all values are -1 (unavailable), logMax defaults to 10
  const logMax = validValues.length > 0 ? Math.max(maxVal, 10) : 10;

  const cardWidth = 300;
  const cardHeight = 260; // fits all 5 bars (last row ends at y=250)
  const barHeight = 30;
  const barWidth = 200;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${cardHeight}" role="img" aria-label="Stats card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

  values.forEach((val, i) => {
    const y = i * (barHeight + 20) + 20;
    // Display "Unavailable" when value is -1; otherwise display the value
    const displayValue = val.value >= 0 ? val.value : 'Unavailable';
    const logValue = Math.log10(Math.max(val.value || 1, logMin));
    const logRange = Math.log10(logMax / logMin) || 1;
    const percent = logValue / logRange;
    const barWidthScaled = percent * barWidth;

    svg += `<rect x="10" y="${y}" width="${barWidth}" height="${barHeight}" fill="${col.squares[0]}" rx="3"/>`;
    svg += `<rect x="10" y="${y}" width="${barWidthScaled}" height="${barHeight}" fill="${col.squares[3]}" rx="3"/>`;
    svg += `<circle cx="15" cy="${y + barHeight / 2}" r="3" fill="${col.squares[4]}"/>`;
    svg += `<text x="${10 + barWidthScaled + 5}" y="${y + 20}" font-family="Menlo, monospace" font-size="11" fill="${col.text}">${escapeXmlText(val.label)}</text>`;
    // Show "Unavailable" when the value was -1; otherwise show the number
    svg += `<text x="${10 + barWidth + 5}" y="${y + 20 - 5}" font-family="Menlo, monospace" font-size="10" fill="${col.secondary}">${escapeXmlText(displayValue)}</text>`;
  });

  svg += `</svg>`;
  await writeCard(svg, 'stats', col);
  console.log('4. Stats card rendered');
}

// ============================================================
// CARD 5: Languages (10x10 grid)
// ============================================================
async function renderLanguagesCard(col, VERIFIED) {
  const topLanguages = Array.isArray(VERIFIED.languages) ? VERIFIED.languages.slice(0, 10) : [];
  if (topLanguages.length === 0) {
    // No genuine language data — show Unavailable, never invented percentages
    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="240" role="img" aria-label="Languages card" style="background: ${col.card}; border: 1px solid ${col.border};">`;
    svg += `<text x="100" y="125" text-anchor="middle" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}">Unavailable</text>`;
    svg += `</svg>`;
    await writeCard(svg, 'languages', col);
    console.log('5. Languages card rendered');
    return;
  }

  const totalPercent = topLanguages.reduce((sum, [, p]) => sum + p, 0);
  const percentPerSquare = totalPercent / 100 || 1;

  const gridSize = 10;
  const cellSize = 20;
  const width = gridSize * cellSize;
  const height = (gridSize + 2) * cellSize;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="Languages card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

  let squareIndex = 0;
  for (let y = 0; y < gridSize; y++) {
    for (let x = 0; x < gridSize; x++) {
      const langIndex = Math.floor(squareIndex / gridSize);
      if (langIndex < topLanguages.length) {
        const [langName, pct] = topLanguages[langIndex];
        const fillPct = Math.min(100, Math.max(0, Math.floor(pct / percentPerSquare)));
        const color = col.squares[Math.min(fillPct, col.squares.length - 1)];
        svg += `<rect x="${x * cellSize}" y="${y * cellSize}" width="${cellSize}" height="${cellSize}" fill="${color}"/>`;
      } else {
        svg += `<rect x="${x * cellSize}" y="${y * cellSize}" width="${cellSize}" height="${cellSize}" fill="${col.squares[0]}"/>`;
      }
      squareIndex++;
    }
  }

  const legendY = gridSize * cellSize + 10;
  svg += `<text x="0" y="${legendY}" font-family="Menlo, monospace" font-size="10" fill="${col.text}">Top Languages</text>`;

  topLanguages.forEach(([langName, pct], i) => {
    const squareIndex = i;
    const x = (squareIndex % 5) * cellSize + 10;
    const y = Math.floor(squareIndex / 5) * cellSize + legendY + 15;
    const fillPct = Math.min(100, Math.floor(pct / percentPerSquare));
    const color = col.squares[Math.min(fillPct, col.squares.length - 1)];
    svg += `<rect x="${x}" y="${y}" width="10" height="10" fill="${color}"/>`;
    svg += `<text x="${x + 15}" y="${y + 8}" font-family="Menlo, monospace" font-size="9" fill="${col.text}">${escapeXmlText(langName)} ${pct}%</text>`;
  });

  svg += `</svg>`;
  await writeCard(svg, 'languages', col);
  console.log('5. Languages card rendered');
}

// ============================================================
// CARD 6: Streak (full year graph)
// ============================================================
async function renderStreakCard(col, VERIFIED, safe) {
  // RULE: Remove all || 0 metric fallbacks that hide unavailable state
  // RULE: Remove hardcoded dates
  // RULE: Display Unavailable for missing metrics
  // RULE: Validate yearData levels and array shape

  // hasRealData is true ONLY when we have genuine API yearData
  // -1 for totalContributions/currentStreak/longestStreak means "unavailable via API"
  const hasRealYearData = VERIFIED.yearData && Array.isArray(VERIFIED.yearData) && VERIFIED.yearData.length > 0;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="360" role="img" aria-label="Streak card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

  if (!hasRealYearData) {
    // Show clean unavailable state — no random or fabricated data
    // RULE: Display "Unavailable" not "0"
    svg += `<text x="150" y="125" font-family="Menlo, monospace" font-size="14" fill="${col.secondary}" text-anchor="middle">Unavailable</text>`;
  } else {
    // Use genuine API data only
    const contributions = VERIFIED.totalContributions;  // may be -1 or a genuine number >= 0

    // Display total: show the number if >=0, otherwise "Unavailable"
    const totalDisplay = contributions >= 0 ? contributions : 'Unavailable';

    // Display current streak: -1 means Unavailable
    const streakDisplay = VERIFIED.currentStreak >= 0 ? `${VERIFIED.currentStreak} days` : 'Unavailable';

    // Display longest streak: -1 means Unavailable
    const longestDisplay = VERIFIED.longestStreak >= 0 ? `${VERIFIED.longestStreak} days` : 'Unavailable';

    // Display start date: from API data only, no hardcoded 2024
    const startDisplay = VERIFIED.startDate === 'Unavailable' ? 'Unavailable' : VERIFIED.startDate;

    svg += `<text x="150" y="50" font-family="Menlo, monospace" font-size="11" fill="${col.text}">Total: ${escapeXmlText(totalDisplay)}</text>`;
    svg += `<text x="150" y="80" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}">Current streak: ${escapeXmlText(streakDisplay)}</text>`;
    svg += `<text x="150" y="110" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}">Longest streak: ${escapeXmlText(longestDisplay)}</text>`;
    svg += `<text x="150" y="140" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}">Started: ${escapeXmlText(startDisplay)}</text>`;

    // Render contribution squares from real API yearData if available
    if (hasRealYearData && VERIFIED.yearData.length > 0) {
      const graphGrid = 20;
      const cell = 12;
      const graphWidth = graphGrid * cell;
      const graphHeight = graphGrid * cell;
      const offsetX = 20;
      const offsetY = 20;

      for (let i = 0; i < VERIFIED.yearData.length; i++) {
        // Validate yearData level — must be a number
        const level = Number(VERIFIED.yearData[i]);
        // Clamp level to 0-4 range (4 = darkest)
        const clampedLevel = Number.isFinite(level) ? Math.min(4, Math.max(0, level)) : 0;
        const color = col.squares[clampedLevel] || col.squares[0];

        const row = Math.floor(i / graphGrid);
        const colIdx = i % graphGrid;
        const x = offsetX + colIdx * cell;
        const y = offsetY + row * cell;

        svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${color}" rx="1"/>`;
      }

      // Highlight longest streak from real data
      // Only highlight when we have genuine longestStreak >= 0
      if (VERIFIED.longestStreak >= 0) {
        let streakCount = 0;
        // Count actual consecutive days with contributions > 0
        for (let i = 0; i < VERIFIED.yearData.length && streakCount < VERIFIED.longestStreak; i++) {
          if (Number(VERIFIED.yearData[i]) > 0) {
            streakCount++;
            const row = Math.floor(i / graphGrid);
            const colIdx = i % graphGrid;
            const x = offsetX + colIdx * cell;
            const y = offsetY + row * cell;
            svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${col.squares[4]}" rx="1"/>`;
          }
        }
      }
    }
  }

  // Stats section below the graph
  const statsY = 255; // below the 240px graph; last line at y=345 fits height 360
  // Display values, showing "Unavailable" when -1
  const totalDisplay = VERIFIED.totalContributions >= 0 ? VERIFIED.totalContributions : 'Unavailable';
  const currentStreakDisplay = VERIFIED.currentStreak >= 0 ? `${VERIFIED.currentStreak} days` : 'Unavailable';
  const longestStreakDisplay = VERIFIED.longestStreak >= 0 ? `${VERIFIED.longestStreak} days` : 'Unavailable';
  const startDisplay = VERIFIED.startDate === 'Unavailable' ? 'Unavailable' : VERIFIED.startDate;

  svg += `<text x="20" y="${statsY + 30}" font-family="Menlo, monospace" font-size="11" fill="${col.text}">Total: ${escapeXmlText(totalDisplay)}</text>`;
  svg += `<text x="20" y="${statsY + 50}" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}">Current streak: ${escapeXmlText(currentStreakDisplay)}</text>`;
  svg += `<text x="20" y="${statsY + 70}" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}">Longest streak: ${escapeXmlText(longestStreakDisplay)}</text>`;
  svg += `<text x="20" y="${statsY + 90}" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}">Started: ${escapeXmlText(startDisplay)}</text>`;

  svg += `</svg>`;
  await writeCard(svg, 'streak', col);
  console.log('6. Streak card rendered');
}

// ============================================================
// CARD 7: Projects (4 repos)
// ============================================================
async function renderProjectsCard(col, VERIFIED, safe) {
  // Project Network: every configured project as a node card in a
  // two-column grid. Names/descriptions are word-wrapped (long words
  // hard-split) so nothing overlaps or clips at the cell edge.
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
      kept[maxLines - 1] = kept[maxLines - 1].replace(/\s+$/, '') + '…';
      return kept;
    }
    return lines;
  };

  const width = 630;
  const cellW = 300;
  const cellH = 124;
  const gapX = 14;
  const gapY = 12;
  const pad = 12;
  const cols = 2;
  const rows = Math.max(1, Math.ceil(projects.length / cols));
  const height = pad * 2 + rows * cellH + Math.max(0, rows - 1) * gapY;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="Project network card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

  if (projects.length === 0) {
    svg += `<text x="${width / 2}" y="${height / 2}" text-anchor="middle" font-family="Menlo, monospace" font-size="12" fill="${col.secondary}">Unavailable</text>`;
  }

  projects.forEach((proj, i) => {
    const x = pad + (i % cols) * (cellW + gapX);
    const y = pad + Math.floor(i / cols) * (cellH + gapY);
    const url = safeHttpUrl(proj.link);
    const nameLines = wrapText(proj.name || 'Project', 26, 3);
    const descLines = proj.description ? wrapText(proj.description, 36, 2) : [];
    const tech = [proj.language, ...(Array.isArray(proj.tags) ? proj.tags : [])].filter(Boolean).join(' · ');
    const techLine = tech.length > 44 ? tech.slice(0, 43).trimEnd() + '…' : tech;

    let cell = `<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" fill="${col.squares[0]}" rx="6"/>`;
    cell += `<rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" fill="none" stroke="${col.squares[3]}" stroke-width="1" rx="6"/>`;
    cell += `<circle cx="${x + 18}" cy="${y + 20}" r="6" fill="none" stroke="${col.squares[4]}" stroke-width="2"/>`;
    cell += `<circle cx="${x + 18}" cy="${y + 20}" r="2" fill="${col.squares[3]}"/>`;
    nameLines.forEach((line, li) => {
      cell += `<text x="${x + 32}" y="${y + 25 + li * 15}" font-family="'Segoe UI', Helvetica, Arial, sans-serif" font-size="12" font-weight="700" fill="${col.text}">${escapeXmlText(line)}</text>`;
    });
    descLines.forEach((line, li) => {
      cell += `<text x="${x + 32}" y="${y + 28 + nameLines.length * 15 + li * 14}" font-family="'Segoe UI', Helvetica, Arial, sans-serif" font-size="10" fill="${col.secondary}">${escapeXmlText(line)}</text>`;
    });
    if (techLine) {
      cell += `<text x="${x + 18}" y="${y + cellH - 12}" font-family="Menlo, monospace" font-size="9" fill="${col.squares[3]}">${escapeXmlText(techLine)}</text>`;
    }
    svg += url ? `<a href="${escapeXmlAttribute(url)}" target="_blank">${cell}</a>` : cell;
  });

  svg += `</svg>`;
  await writeCard(svg, 'projects', col);
  console.log('7. Project network card rendered');
}

// ============================================================
// CARD 8: Links (4 small buttons)
// ============================================================
async function renderLinksCard(col, VERIFIED, safe, margin) {
  // Connection Layer: one pill per verified link. Each pill carries its
  // own validated URL; filtering one link can never shift another
  // button onto the wrong href.
  const links = VERIFIED.links || {};
  const btns = [
    { label: 'GitHub', url: safeHttpUrl(links.github) || `https://github.com/${USERNAME}` },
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

  const pillW = 104;
  const pillH = 30;
  const totalWidth = margin * 2 + btns.length * pillW + Math.max(0, btns.length - 1) * margin;
  const totalHeight = pillH + margin * 2;

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" role="img" aria-label="Connection layer card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

  btns.forEach((btn, i) => {
    const x = margin + i * (pillW + margin);
    const y = margin;
    svg += `<a href="${escapeXmlAttribute(btn.url)}" target="_blank">`;
    svg += `<rect x="${x}" y="${y}" width="${pillW}" height="${pillH}" fill="${col.squares[0]}" stroke="${col.squares[3]}" stroke-width="1" rx="15"/>`;
    svg += `<circle cx="${x + 15}" cy="${y + pillH / 2}" r="4" fill="${col.squares[4]}"/>`;
    svg += `<text x="${x + 25}" y="${y + pillH / 2 + 4}" font-family="'Segoe UI', Helvetica, Arial, sans-serif" font-size="11" font-weight="600" fill="${col.text}">${escapeXmlText(btn.label)}</text>`;
    svg += `</a>`;
  });

  svg += `</svg>`;
  await writeCard(svg, 'links', col);
  console.log('8. Connection layer card rendered');
}

// ============================================================
// CARD 9: Footer
// ============================================================
async function renderFooterCard(col) {
  const width = 630;
  const height = 96; // text line sits at y=85

  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="Footer card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

  svg += `<text x="20" y="30" font-family="Menlo, monospace" font-size="14" fill="${col.secondary}">Profile cards</text>`;
  svg += `<line x1="540" y1="30" x2="600" y2="30" stroke="${col.border}" stroke-width="1.5"/>`;
  svg += `<circle cx="540" cy="30" r="4" fill="${col.squares[3]}"/>`;
  svg += `<circle cx="570" cy="30" r="5" fill="none" stroke="${col.squares[4]}" stroke-width="2"/>`;
  svg += `<circle cx="600" cy="30" r="4" fill="${col.squares[3]}"/>`;

  const barX = 20;
  const barY = 55;
  const barWidth = 500;
  const barHeight = 10;
  const totalSquares = 12;

  for (let i = 0; i < totalSquares; i++) {
    const x = barX + i * (barWidth / totalSquares);
    const color = col.squares[4];
    const rx = 3;
    svg += `<rect x="${x}" y="${barY}" width="${barWidth / totalSquares}" height="${barHeight}" fill="${color}" rx="${rx}"/>`;
  }

  svg += `<text x="${barX}" y="${barY + barHeight + 20}" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}" style="dominant-baseline: center;">Everything up-to-date</text>`;

  svg += `</svg>`;
  await writeCard(svg, 'footer', col);
  console.log('9. Footer card rendered');
}

// ============================================================
// GENERATE README.MD
// ============================================================
function generateREADME(VERIFIED, safe, USERNAME, SHORT_NAME, ROLE, LOCATION, ABOUT, STACK, PROJECTS, LINKS) {
  const pic = (card) => {
    const lightImg = `./profile/cards/${card}.svg`;
    const darkImg = `./profile/cards/${card}-dark.svg`;
    const alt = `${card.charAt(0).toUpperCase() + card.slice(1)} card`;
    return `<picture>\n  <source media="(prefers-color-scheme: light)" srcset="${lightImg}">\n  <source media="(prefers-color-scheme: dark)" srcset="${darkImg}">\n  <img alt="${escapeXmlAttribute(alt)}" src="${lightImg}" style="width:100%;">\n</picture>`;
  };

  // Skill Network: group the operator-configured stack logically.
  // Only technologies present in STACK are listed; anything ungrouped
  // falls back into an "Additional" line so no skill is ever dropped.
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

  const aboutMd = (ABOUT || []).map(line => `- ${escapeXmlText(line)}`).join('\n');

  // Experience: only statements already present in the operator's
  // configured about lines (building / shipped / contributing).
  // No employers, titles, or achievements are claimed.
  const experienceLines = [ABOUT[0], ABOUT[2], ABOUT[3]].filter(Boolean);
  const experienceMd = experienceLines.map(line => `- ${escapeXmlText(line)}`).join('\n');

  // Project Network: every configured project with a validated URL.
  // Description/technology lines appear only when genuinely configured.
  const projectsMd = PROJECTS.map(proj => {
    const url = safeHttpUrl(proj.link);
    const name = escapeXmlText(proj.name || 'Project');
    const title = url ? `[${name}](${escapeXmlAttribute(url)})` : name;
    const meta = [proj.language, ...(Array.isArray(proj.tags) ? proj.tags : [])]
      .filter(Boolean).map(t => escapeXmlText(t)).join(' · ');
    const desc = proj.description ? `\n  ${escapeXmlText(proj.description)}` : '';
    const metaLine = meta ? `\n  Technologies: ${meta}` : '';
    return `- **${title}**${desc}${metaLine}`;
  }).join('\n');

  // Connection Layer: verified links only (config-provided, URL-validated).
  // No email is configured, so none is shown.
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

  const readme = [
    `# ${escapeXmlText(SHORT_NAME)}`,
    '',
    `**${escapeXmlText(ROLE)}**`,
    '',
    'Building practical AI-powered systems across frontend, backend, APIs, and applied machine learning.',
    '',
    '## Neural Core',
    '',
    pic('header'),
    '',
    '---',
    '',
    '## Input Layer',
    '',
    aboutMd,
    '',
    pic('about'),
    '',
    '---',
    '',
    '## Skill Network',
    '',
    skillsMd,
    '',
    pic('stack'),
    '',
    '---',
    '',
    '## Project Network',
    '',
    projectsMd,
    '',
    pic('projects'),
    '',
    '---',
    '',
    '## Experience',
    '',
    experienceMd,
    '',
    '---',
    '',
    '## GitHub Activity',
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

  // Write README.md synchronously
  fs.writeFileSync(README_PATH, readme);
  console.log(`README.md written to ${README_PATH}`);
}

// ============================================================
// RUN ALL THE THINGS
// ============================================================
async function main() {
  try {
    // Load config and data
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
  }
}

main();