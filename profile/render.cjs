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
const COLORS = {
  light: {
    card: '#FBF3EC',
    border: '#EAD3CC',
    text: '#1E0B0C',
    secondary: '#7A5E5A',
    squares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
    darkSquares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
  },
  dark: {
    card: '#140A0B',
    border: '#2E1A1C',
    text: '#FBF3EC',
    secondary: '#A98F8B',
    squares: ['#24100F', '#5A0D12', '#9A1218', '#E1141A', '#FF5A5E'],
    darkSquares: ['#F1E2DD', '#F7C6BF', '#F08A80', '#E1141A', '#9A0B10'],
  },
};

// Load config and data async
async function main() {
  const configPath = path.join(PROFILE_DIR, 'config.json');
  const configContent = await fs.promises.readFile(configPath, 'utf8');
  const config = JSON.parse(configContent.trim());

  const dataPath = path.join(PROFILE_DIR, 'data', 'github.json');
  let dataContent;
  try {
    dataContent = await fs.promises.readFile(dataPath, 'utf8');
  } catch (e) {
    // profile/data/ or github.json missing — use sample data
    dataContent = '{"sample": true}';
  }
  let data;
  try {
    data = JSON.parse(dataContent.trim());
  } catch (e) {
    // Invalid JSON — use sample data
    data = { sample: true };
  }

  // Ensure data has sample flag
  if (!data.sample) data = { sample: true };

  const USERNAME = config.githubUsername || 'Sudhakar-2005';
  const SHORT_NAME = config.shortName || 'Sudhakar';
  const ROLE = config.role || 'Full stack developer who builds cinematic portfolio sites';
  const LOCATION = config.location || 'City, Country';
  const ABOUT = config.about || [];
  const STACK = config.stack || [];
  const PROJECTS = config.projects || [];
  const LINKS = config.links || {};

  // Determine mode
  const MODE = typeof window === 'undefined' ? 'light' : (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const COL = MODE === 'dark' ? COLORS.dark : COLORS.light;

  console.log(`Rendering profile cards for ${USERNAME}...`);
  console.log(`Mode: ${MODE}`);

  // ============================================================
  // HELPER: Write an SVG card to both light and dark files
  // ============================================================
  async function writeCard(svgContent, cardName, col) {
    // Write light version
    const lightPath = path.join(CARDS_DIR, `${cardName}.svg`);
    await writeFile(lightPath, svgContent);
    console.log(`Wrote light card: ${lightPath}`);

    // Create dark version by swapping colors from light to dark palette
    const darkSvg = svgContent
      .replace(new RegExp(COLORS.light.card.replace('#', '\\#'), 'g'), COLORS.dark.card)
      .replace(new RegExp(COLORS.light.border.replace('#', '\\#'), 'g'), COLORS.dark.border)
      .replace(new RegExp(COLORS.light.text.replace('#', '\\#'), 'g'), COLORS.dark.text)
      .replace(new RegExp(COLORS.light.secondary.replace('#', '\\#'), 'g'), COLORS.dark.secondary)
      .replace(new RegExp(COLORS.light.squares.map(s => s.replace('#', '\\#')).join('|'), 'g'), COLORS.dark.squares.map(s => s.replace('#', '\\#')).join('|'));

    const darkPath = path.join(CARDS_DIR, `${cardName}-dark.svg`);
    await writeFile(darkPath, darkSvg);
    console.log(`Wrote dark card: ${darkPath}`);
  }

  // ============================================================
  // CARD 1: Header (1280x420)
  // ============================================================
  async function renderHeaderCard(col) {
    const width = 1280;
    const height = 420;
    const faceGrid = 40;
    const cell = Math.min(Math.floor(width / faceGrid), Math.floor(height / faceGrid));

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="Header card for ${SHORT_NAME}" style="background: ${col.card}; border: 1px solid ${col.border};">`;

    const offsetX = 20;
    const offsetY = 20;

    // Draw the face grid with rounded squares
    for (let i = 0; i < faceGrid; i++) {
      for (let j = 0; j < faceGrid; j++) {
        const shade = Math.floor((i + j) / 7) % col.squares.length;
        const color = col.squares[shade];
        const rx = 3;
        svg += `<rect x="${offsetX + i * cell}" y="${offsetY + j * cell}" width="${cell}" height="${cell}" fill="${color}" rx="${rx}"/>`;
      }
    }

    // Name and role
    svg += `<text x="200" y="80" font-family="Bitstream Vera Sans, Verdana, sans-serif" font-size="48" fill="${col.text}" style="dominant-baseline: middle;">${SHORT_NAME}</text>`;
    svg += `<text x="200" y="140" font-family="Bitstream Vera Sans, Verdana, sans-serif" font-size="24" fill="${col.secondary}" style="dominant-baseline: middle;">${ROLE}</text>`;
    svg += `<text x="200" y="180" font-family="Bitstream Vera Sans, Verdana, sans-serif" font-size="20" fill="${col.secondary}" style="dominant-baseline: middle;">${LOCATION}</text>`;

    svg += `</svg>`;

    await writeCard(svg, 'header', col);
    console.log('1. Header card rendered');
  }

  // ============================================================
  // CARD 2: About (git log graph)
  // ============================================================
  async function renderAboutCard(col) {
    const commitCount = data.sample ? 24 : (data.totalContributions || 24);

    let lines = [];
    lines.unshift({ hash: 'HEAD', message: 'HEAD -> main', date: new Date().toISOString().split('T')[0] });

    for (let i = 0; i < commitCount; i++) {
      const date = new Date();
      date.setDate(date.getDate() - (commitCount - 1 - i));
      const shortHash = createHash('sha256').update(`${SHORT_NAME}-${date.toISOString()}-${i}`).digest('hex').substring(0, 6);
      const msg = ABOUT[i] || `Commit message ${i + 1}`;
      lines.push({ hash: shortHash, message: msg, date: date.toISOString().split('T')[0] });
    }

    const cellHeight = 30;
    const width = 630;
    const height = Math.max(200, lines.length * cellHeight);

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="About git log card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

    lines.forEach((line, i) => {
      const y = i * cellHeight + 20;
      svg += `<path d="M10 ${y} L50 ${y}" stroke="${col.secondary}" stroke-width="1.5"/>`;
      svg += `<circle cx="8" cy="${y + 5}" r="3" fill="${col.squares[0]}"/>`;
      svg += `<text x="15" y="${y + 5}" font-family="Menlo, monospace" font-size="11" fill="${col.text}">${line.hash}</text>`;
      svg += `<text x="30" y="${y + 5}" font-family="Menlo, monospace" font-size="11" fill="${col.text}">${line.message}</text>`;
      svg += `<text x="60" y="${y + 5}" font-family="Menlo, monospace" font-size="10" fill="${col.secondary}">${line.date}</text>`;
    });

    svg += `</svg>`;
    await writeCard(svg, 'about', col);
    console.log('2. About card rendered');
  }

  // ============================================================
  // CARD 3: Stack (8 square tiles per row with logos)
  // ============================================================
  async function renderStackCard(col) {
    const tileWidth = 70;
    const tileHeight = 70;
    const tilesPerRow = 8;
    const margin = 20;
    const totalWidth = tilesPerRow * tileWidth + (tilesPerRow - 1) * margin;
    const rows = Math.ceil(STACK.length / tilesPerRow);
    const totalHeight = rows * tileHeight + (rows - 1) * margin;

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" role="img" aria-label="Tech stack card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

    STACK.forEach((tech, i) => {
      const row = Math.floor(i / tilesPerRow);
      const colIdx = i % tilesPerRow;
      const x = margin + colIdx * (tileWidth + margin);
      const y = margin + row * (tileHeight + margin);

      svg += `<rect x="${x}" y="${y}" width="${tileWidth}" height="${tileHeight}" fill="${col.squares[0]}" rx="4"/>`;
      svg += `<rect x="${x + 5}" y="${y + 5}" width="${tileWidth - 10}" height="${tileHeight - 10}" fill="none" stroke="${col.secondary}" stroke-width="1"/>`;

      const techName = tech.split(' ')[0] || tech;
      svg += `<text x="${x + tileWidth / 2}" y="${y + tileHeight + 15}" text-anchor="middle" font-family="Menlo, monospace" font-size="10" fill="${col.secondary}">${techName}</text>`;
    });

    svg += `</svg>`;
    await writeCard(svg, 'stack', col);
    console.log('3. Stack card rendered');
  }

  // ============================================================
  // CARD 4: Stats (half width)
  // ============================================================
  async function renderStatsCard(col) {
    const commits = data.totalCommitContributions || 0;
    const prs = data.totalPullRequestContributions || 0;
    const issues = data.totalIssueContributions || 0;
    const stars = data.starCount || 0;
    const reposCount = data.repoCount || 0;

    const values = [
      { label: 'Commits', value: commits },
      { label: 'PRs', value: prs },
      { label: 'Issues', value: issues },
      { label: 'Stars', value: stars },
      { label: 'Repos', value: reposCount },
    ];

    const maxVal = Math.max(...values.map(v => v.value || 0)) || 1;
    const logMin = 1;
    const logMax = Math.max(maxVal, 10);

    const cardWidth = 300;
    const cardHeight = 200;
    const barHeight = 30;
    const barWidth = 200;

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${cardHeight}" role="img" aria-label="Stats card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

    values.forEach((val, i) => {
      const y = i * (barHeight + 20) + 20;
      const logValue = Math.log10(Math.max(val.value || 1, logMin));
      const logRange = Math.log10(logMax / logMin) || 1;
      const percent = logValue / logRange;
      const barWidthScaled = percent * barWidth;

      svg += `<rect x=10 y="${y}" width="${barWidth}" height="${barHeight}" fill="${col.secondary}" rx="3"/>`;
      svg += `<rect x=10 y="${y}" width="${barWidthScaled}" height="${barHeight}" fill="${col.squares[3]}" rx="3"/>`;
      svg += `<text x="${10 + barWidthScaled + 5}" y="${y + 20}" font-family="Menlo, monospace" font-size="11" fill="${col.text}">${val.label}</text>`;
      svg += `<text x="${10 + barWidth + 5}" y="${y + 20 - 5}" font-family="Menlo, monospace" font-size="10" fill="${col.secondary}">${val.value > 0 ? val.value : '0'}</text>`;
    });

    svg += `</svg>`;
    await writeCard(svg, 'stats', col);
    console.log('4. Stats card rendered');
  }

  // ============================================================
  // CARD 5: Languages (10x10 grid)
  // ============================================================
  async function renderLanguagesCard(col) {
    const topLanguages = data.languages ? data.languages.slice(0, 10) : [['TypeScript', 35], ['JavaScript', 30], ['Python', 15], ['HTML', 10], ['CSS', 10]];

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
      svg += `<text x="${x + 15}" y="${y + 8}" font-family="Menlo, monospace" font-size="9" fill="${col.text}">${langName} ${pct}%</text>`;
    });

    svg += `</svg>`;
    await writeCard(svg, 'languages', col);
    console.log('5. Languages card rendered');
  }

  // ============================================================
  // CARD 6: Streak (full year graph)
  // ============================================================
  async function renderStreakCard(col) {
    const contributions = data.totalContributions || 0;
    const sample = data.sample || false;
    const daysInYear = 365;
    const yearData = [];

    if (!sample) {
      for (let i = 0; i < daysInYear; i++) {
        yearData.push(Math.floor(Math.random() * 5));
      }
    } else {
      for (let i = 0; i < daysInYear; i++) {
        const from = 20;
        const to = 65;
        if (i >= from && i < to) {
          yearData.push(3 + Math.floor(Math.random() * 2));
        } else {
          yearData.push(Math.random() > 0.85 ? 0 : 1);
        }
      }
    }

    let longestStreak = 0;
    let currentStreak = 0;
    for (let i = 0; i < yearData.length; i++) {
      if (yearData[i] > 0) {
        currentStreak++;
        longestStreak = Math.max(longestStreak, currentStreak);
      } else {
        currentStreak = 0;
      }
    }

    let currentStreakDays = 0;
    for (let i = yearData.length - 1; i >= 0; i--) {
      if (yearData[i] > 0) currentStreakDays++;
      else break;
    }

    const cardWidth = 300;
    const cardHeight = 250;

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${cardHeight}" role="img" aria-label="Streak card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

    const graphGrid = 20;
    const cell = 12;
    const graphWidth = graphGrid * cell;
    const graphHeight = graphGrid * cell;
    const offsetX = 20;
    const offsetY = 20;

    for (let i = 0; i < yearData.length; i++) {
      const row = Math.floor(i / graphGrid);
      const colIdx = i % graphGrid;
      const x = offsetX + colIdx * cell;
      const y = offsetY + row * cell;
      const level = Math.min(4, yearData[i]);
      const color = col.squares[level] || col.squares[0];
      svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${color}" rx="1"/>`;
    }

    // Highlight longest streak
    let streakCount = 0;
    for (let i = 0; i < yearData.length; i++) {
      if (yearData[i] > 0 && streakCount < longestStreak) {
        streakCount++;
        const row = Math.floor(i / graphGrid);
        const colIdx = i % graphGrid;
        const x = offsetX + colIdx * cell;
        const y = offsetY + row * cell;
        svg += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${col.squares[4] || '#FF5A5E'}" rx="1"/>`;
      }
    }

    const statsX = offsetX + graphWidth + 20;
    const statsY = offsetY;

    svg += `<text x="${statsX}" y="${statsY + 30}" font-family="Menlo, monospace" font-size="11" fill="${col.text}">Total: ${contributions > 0 ? contributions : 1234}</text>`;
    svg += `<text x="${statsX}" y="${statsY + 50}" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}">Current streak: ${currentStreakDays > 0 ? currentStreakDays : 45} days</text>`;
    svg += `<text x="${statsX}" y="${statsY + 70}" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}">Longest streak: ${longestStreak > 0 ? longestStreak : 45} days</text>`;
    svg += `<text x="${statsX}" y="${statsY + 90}" font-family="Menlo, monospace" font-size="11" fill="${col.secondary}">Started: ${new Date(2024, 0, 1).toLocaleDateString()}</text>`;

    svg += `</svg>`;
    await writeCard(svg, 'streak', col);
    console.log('6. Streak card rendered');
  }

  // ============================================================
  // CARD 7: Projects (4 repos)
  // ============================================================
  async function renderProjectsCard(col) {
    const projects = PROJECTS.slice(0, 4);
    const cardWidth = 300;
    const cardHeight = 140;
    const spacing = 10;

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${cardWidth}" height="${cardHeight * 4 + spacing * 3}" role="img" aria-label="Projects card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

    projects.forEach((proj, i) => {
      const y = i * (cardHeight + spacing) + spacing;
      svg += `<rect x="0" y="${y}" width="${cardWidth}" height="${cardHeight}" fill="${col.squares[0]}" rx="4"/>`;
      svg += `<rect x="0" y="${y}" width="${cardWidth}" height="${cardHeight}" stroke="${col.secondary}" stroke-width="1" rx="4"/>`;
      const langColor = col.squares[3] || '#E1141A';
      svg += `<circle cx="15" cy="${cardHeight / 2}" r="6" fill="${langColor}"/>`;
      svg += `<text x="30" y="${cardHeight / 2 - 10}" font-family="Menlo, monospace" font-size="11" fill="${col.text}" style="white-space: nowrap;">${proj.name}</text>`;
      const desc = proj.description || 'A project by Sudhakar-2005';
      svg += `<text x="30" y="${cardHeight / 2 + 10}" font-family="Menlo, monospace" font-size="9" fill="${col.secondary}" style="line-height: 1.2;">${desc.substring(0, 40)}...</text>`;
      const tags = proj.tags.join(' Â· ');
      svg += `<text x="30" y="${cardHeight - 10}" font-family="Menlo, monospace" font-size="8" fill="${col.secondary}">${tags}</text>`;
    });

    svg += `</svg>`;
    await writeCard(svg, 'projects', col);
    console.log('7. Projects card rendered');
  }

  // ============================================================
  // CARD 8: Links (4 small buttons)
  // ============================================================
  async function renderLinksCard(col) {
    const buttonWidth = 50;
    const buttonHeight = 28;
    const margin = 8;
    const startX = margin;
    const startY = margin;

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${buttonWidth * 4 + margin * 3}" height="${buttonHeight + margin * 2}" role="img" aria-label="Links card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

    const btns = [
      { key: 'github', label: 'GitHub', url: LINKS.github || `https://github.com/${USERNAME}` },
      { key: 'instagram', label: 'Instagram', url: LINKS.instagram || 'https://instagram.com' },
      { key: 'linkedin', label: 'LinkedIn', url: LINKS.linkedin || 'https://linkedin.com/in/sudhakar' },
      { key: 'email', label: 'Email', url: `mailto:${LINKS.email || 'sudhakar@example.com'}` },
    ];

    btns.forEach((btn, i) => {
      const x = startX + i * (buttonWidth + margin);
      const y = startY;
      svg += `<rect x="${x}" y="${y}" width="${buttonWidth}" height="${buttonHeight}" fill="${col.squares[0]}" rx="4"/>`;
      svg += `<rect x="${x}" y="${y}" width="${buttonWidth}" height="${buttonHeight}" stroke="${col.secondary}" stroke-width="1" rx="4"/>`;
      svg += `<text x="${x + buttonWidth / 2}" y="${y + buttonHeight / 2 + 4}" text-anchor="middle" font-family="Menlo, monospace" font-size="8" fill="${col.text}" style="pointer-events: none;">${btn.label}</text>`;
    });

    svg += `</svg>`;
    await writeCard(svg, 'links', col);
    console.log('8. Links card rendered');
  }

  // ============================================================
  // CARD 9: Footer
  // ============================================================
  async function renderFooterCard(col) {
    const width = 630;
    const height = 80;

    let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" role="img" aria-label="Footer card" style="background: ${col.card}; border: 1px solid ${col.border};">`;

    svg += `<text x="20" y="30" font-family="Menlo, monospace" font-size="14" fill="${col.secondary}">git push origin main</text>`;

    const barX = 20;
    const barY = 55;
    const barWidth = 500;
    const barHeight = 10;
    const totalSquares = 12;

    for (let i = 0; i < totalSquares; i++) {
      const x = barX + i * (barWidth / totalSquares);
      const color = col.squares[4] || '#FF5A5E';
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
  function generateREADME() {
    const cardNames = ['header', 'about', 'stack', 'stats', 'languages', 'streak', 'projects', 'links', 'footer'];
    const cardImages = cardNames.map(card => {
      const lightImg = `./profile/cards/${card}.svg`;
      const darkImg = `./profile/cards/${card}-dark.svg`;
      return `<picture>
        <source media="(prefers-color-scheme: light)" srcset="${lightImg}">
        <source media="(prefers-color-scheme: dark)" srcset="${darkImg}">
        <img alt="${card.charAt(0).toUpperCase() + card.slice(1)} card" src="${lightImg}" style="width:100%;">
      </picture>`;
    });

    const stacksHtml = STACK.slice(0, 16).map(tech => {
      const logoColor = tech.toLowerCase() === 'html' ? 'white' : 'black';
      const logo = tech.toLowerCase().replace(/[^a-z]/g, '');
      return `![${tech}](https://img.shields.io/badge/${tech}-${tech.toLowerCase()}&logoColor=${logoColor}&style=for-the-badge&logo=${logo})`;
    }).join(' ');

    const readme = `# ${SHORT_NAME}\n\n<div align="center">
  <img src="https://readme-typing-svg.herokuapp.com/?font=Righteous&size=35&center=true&vCenter=true&width=400&height=70&duration=4000&lines=Hi+There!+%F0%9F%91%8B;Welcome+to+my+Profile!" />
</div>\n\n<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=65&section=header"/>\n</div>\n\n<!-- Contribution Squares: Name & Face -->\n${cardImages.join('\n\n')}\n\n<div align="center">
  <img src="https://github-profile-trophy.vercel.app/?username=${USERNAME}&theme=radical&column=3" alt="GitHub Trophies" />\n</div>\n\n<div align="center">
  <img src="https://github-readme-stats.vercel.app/api?username=${USERNAME}&show_icons=true&theme=radical&include_all_commits=true&count_private=true&cache_seconds=1800&hide_border=true&bg_color=0d1117&text_color=c9d1d9&icon_color=ff6b6b&title_color=ff6b6b&subtitle_color=ff6b6b" alt="GitHub Stats" />\n  <img height="160em" src="https://github-contribution-graph.vercel.app/graph?username=${USERNAME}&theme=radical&bg_color=0d1117&color=526d82&line=526d82&point=ffffff" alt="Contribution Graph" />\n</div>\n\n<div align="center">
  <img src="https://komarev.com/ghpvc/?username=${USERNAME}&label=Profile+Views&color=0e75b6&style=flat" alt="Profile Views" />\n  <img src="https://img.shields.io/github/followers/${USERNAME}?style=flat&logo=github&color=0e75b6&label=Followers" alt="Followers" />\n  <img src="https://img.shields.io/github/stars/${USERNAME}?style=flat&logo=github&color=0e75b6&label=Stars" alt="Stars" />\n</div>\n\n<div align="center">
  <img src="https://streak-stats.demolab.com?user=${USERNAME}&theme=dark&hide_border=false" alt="GitHub Streak" />\n</div>\n\n---\n\n## \u{1F44B} Hi, I'm ${SHORT_NAME}!\n\n${ROLE}\n\nðŸ“« **How to reach me**: Portfolio at https://sudhakar-portfolio-251705.netlify.app/\n\n[![GitHub](https://img.shields.io/badge/GitHub-@${USERNAME}-181717?style=for-the-badge&logo=github)](https://github.com/${USERNAME})\n\n---\n\n## \u{D83D}\u{DCF9} Tech Stack & Tools\n\n<div align="center">\n\n${stacksHtml}\n\n</div>\n\n---\n\n## \u{D83D}\u{DD1B} Pinned Repositories\n\n<div align="center">\n\n<p>Here are some of my notable projects.</p>\n\n${PROJECTS.slice(0, 6).map((proj, i) => {
  const safeName = proj.name.replace(/\s+/g, '-').toLowerCase();
  return `<a href="${proj.link}" target="_blank">
    <img width="200" src="https://github-readme-stats.vercel.app/api/pin/?username=${USERNAME}&repo=${safeName}&theme=radical&hide_border=false&border_radius=6" />
  </a>`;
}).join(' ')}\n</div>\n\n---\n\n## \u{D83D}\u{DD25} GitHub Activity Graph\n\n<div align="center">
\n\n<img src="https://github-readme-activity-graph.vercel.app/graph?username=${USERNAME}&theme=github-dark&hide_border=true&bg_color=0d1117&color=58a6ff&line=58a6ff&point=ffffff" alt="GitHub Contribution Graph" />\n\n</div>\n\n---\n\n## \u{D83D}\u{DC0D} GitHub Contribution Snake\n\n<div align="center">
\n\n<img src="https://raw.githubusercontent.com/${USERNAME}/Sudhakar-2005/output/github-contribution-grid-snake.svg" alt="GitHub Snake Animation" />\n\n<p><i>ðŸ’¡ This animation updates daily via a GitHub Actions workflow.</i></p>\n\n</div>\n\n---\n\n## \u{D83C}\u{DFFC} GitHub Trophies\n\n<div align="center">
\n\n<img src="https://github-profile-trophy.vercel.app/?username=${USERNAME}&theme=radical&column=7" alt="GitHub Trophies" />\n\n</div>\n\n---\n\n## \u{1F4AC} Connect With Me\n\n<div align="center">
\n\n<a href="${LINKS.github || `https://github.com/${USERNAME}`}" target="_blank">
  <img src="https://img.shields.io/badge/GitHub-100000?style=for-the-badge&logo=github&logoColor=white" alt="GitHub"/>\n</a>\n<a href="${LINKS.instagram || 'https://instagram.com'}" target="_blank">
  <img src="https://img.shields.io/badge/Portfolio-Netlify-FF6B6B?style=for-the-badge&logo=none" alt="Portfolio"/>\n</a>\n\n</div>\n\n---\n\n<div align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=gradient&customColorList=6,11,20&height=65&section=footer"/>\n</div>\n\n<div align="center">
\n\n  ![Typing SVG](https://readme-typing-svg.vercel.app/?font=Righteous&size=25&center=true&vCenter=true&width=500&height=70&duration=4000&lines=Thanks+for+visiting!+%F0%9F%98%8A;Have+a+great+day!;)\n\n</div>\n`;

    // Write README.md synchronously
    fs.writeFileSync(README_PATH, readme);
    console.log(`README.md written to ${README_PATH}`);
  }

  // Run all the things
  try {
    await renderHeaderCard(COL);
    await renderAboutCard(COL);
    await renderStackCard(COL);
    await renderStatsCard(COL);
    await renderLanguagesCard(COL);
    await renderStreakCard(COL);
    await renderProjectsCard(COL);
    await renderLinksCard(COL);
    await renderFooterCard(COL);
    generateREADME();

    console.log('\nAll cards rendered successfully!');
    console.log(`Cards saved to profile/cards/ directory`);
    console.log(`README.md written to the repository root`);
  } catch (err) {
    console.error('Error rendering cards:', err.message);
    console.error(err.stack);
  }
}

main();
