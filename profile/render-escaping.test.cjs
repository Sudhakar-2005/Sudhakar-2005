// Regression tests for the render.cjs escaping / URL-validation /
// missing-date fixes. Executes the real renderer against temporarily
// mutated config + github.json, asserts on generated SVGs, then
// restores both files and regenerates the original artifacts.
// Run: node profile/render-escaping.test.cjs
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const REPO_DIR = 'D:\\GitHub-Profile-Publish';
const CONFIG_PATH = path.join(REPO_DIR, 'profile', 'config.json');
const DATA_PATH = path.join(REPO_DIR, 'profile', 'data', 'github.json');
const RENDER_PATH = path.join(REPO_DIR, 'profile', 'render.cjs');
const CARDS_DIR = path.join(REPO_DIR, 'profile', 'cards');

let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}: ${msg}`); if (!cond) failures++; };
const readCard = (name) => fs.readFileSync(path.join(CARDS_DIR, name), 'utf8');

function runRenderer() {
  const r = spawnSync('node', [RENDER_PATH], { cwd: REPO_DIR, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`renderer exited ${r.status}\n${r.stdout}\n${r.stderr}`);
}

function validateAllSvgsXml() {
  const py = [
    'import glob, os, sys, xml.etree.ElementTree as ET',
    'files = sorted(glob.glob(os.path.join(sys.argv[1], "*.svg")))',
    'bad = []',
    'for f in files:',
    '    try: ET.parse(f)',
    '    except Exception as e: bad.append((f, str(e)))',
    'print(f"parsed {len(files)} svgs, failures: {bad if bad else \'NONE\'}")',
    'sys.exit(1 if bad else 0)',
  ].join('\n');
  const scriptPath = path.join(os.tmpdir(), 'svg-xml-check.py');
  fs.writeFileSync(scriptPath, py, 'utf8');
  const r = spawnSync('python3', [scriptPath, CARDS_DIR], { encoding: 'utf8' });
  if (r.status === 0) {
    console.log(r.stdout.trim());
    return true;
  }
  if (r.error) {
    // Fallback: every & must be a valid entity and text must contain no raw '<'
    console.log(`python3 unavailable (${r.error.code}); using entity/markup fallback checks`);
    return fs.readdirSync(CARDS_DIR).filter(f => f.endsWith('.svg')).every(f => {
      const t = fs.readFileSync(path.join(CARDS_DIR, f), 'utf8');
      const noBadAmp = !/&(?!(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(t);
      const textOnly = t.replace(/<[^>]*>/g, '');
      return noBadAmp && !textOnly.includes('<');
    });
  }
  console.log(r.stdout, r.stderr);
  return false;
}

const originalConfig = fs.readFileSync(CONFIG_PATH, 'utf8');
const originalData = fs.existsSync(DATA_PATH) ? fs.readFileSync(DATA_PATH, 'utf8') : null;
const config = JSON.parse(originalConfig);

const apiFile = (extra) => JSON.stringify({
  sample: false,
  dataSource: 'api-fetch',
  githubUsername: 'Sudhakar-2005',
  totalContributions: 5,
  totalCommitContributions: 1,
  totalPullRequestContributions: 1,
  totalIssueContributions: 1,
  starCount: 1,
  repoCount: 1,
  currentStreak: 1,
  longestStreak: 1,
  yearData: [1],
  languages: [['C<Lang>&', 10]],
  commitMessages: ['fix <bug> & "crash" \'now\''],
  commitDates: ['2024-03-03'],
  commitHashes: ['abc<123'],
  ...extra,
}, null, 2);

try {
  // ---- Phase A: special characters, unsafe URLs, missing dates ----
  config.shortName = 'A&B';
  config.role = 'Lead <Dev> "Q" \'x\' & Co';
  config.location = 'City <One> & "Two"';
  config.stack = ['C<Tag>&"Lang"', 'Go'];
  config.projects = [
    { name: 'P&<Proj> "X"', link: 'https://example.com/p?a=1&b=2', description: 'Desc <i>& \'d\'</i> "quoted" padding', language: 'X', tags: ['a&b', '<t>'] },
    { name: 'UNSAFEJS', link: 'javascript:alert(1)', description: 'evil', language: 'X', tags: [] },
    { name: 'UNSAFEDATA', link: 'data:text/html,<script>alert(1)</script>', description: 'evil', language: 'X', tags: [] },
  ];
  config.links = {
    github: 'https://github.com/Sudhakar-2005',
    instagram: 'https://instagram.com/a.b?x=1&y=2',
    linkedin: 'javascript:alert(2)',
    email: 'me@example.com',
  };
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf8');
  fs.writeFileSync(DATA_PATH, apiFile({}), 'utf8'); // no startDate, no headDate
  runRenderer();

  // Header: text + attribute escaping (role is no longer rendered in hero by design)
  const header = readCard('header-dark.svg');
  check(header.includes('City &lt;One&gt; &amp; "Two"'), 'location text escaped');
  check(header.includes('aria-label="Header card for A&amp;B"'), 'shortName attribute escaped (&)');
  check(!header.includes('<Dev>'), 'no raw <Dev> tag injected into header');
  check(!header.includes('Lead &lt;Dev&gt;'), 'role label not rendered in hero (identity rule)');

  // About: API commit hash/message escaped, missing headDate -> Unavailable (not today)
  const about = readCard('about-dark.svg');
  check(about.includes('fix &lt;bug&gt; &amp; "crash" \'now\''), 'commit message escaped');
  check(about.includes('abc&lt;123'), 'commit hash escaped');
  const todayIso = new Date().toISOString().split('T')[0];
  check(about.includes('Unavailable'), 'missing headDate displays Unavailable');
  check(!about.includes(todayIso), 'today\'s date NOT fabricated as headDate');

  // Stack + languages
  check(readCard('stack-dark.svg').includes('C&lt;Tag&gt;&amp;"Lang"'), 'stack label escaped');
  check(readCard('languages-dark.svg').includes('C&lt;Lang&gt;&amp;'), 'language name escaped');

  // Projects: escaping, unsafe project URLs excluded entirely
  const projects = readCard('projects-dark.svg');
  check(projects.includes('P&amp;&lt;Proj&gt; "X"'), 'project name escaped');
  check(projects.includes('Desc &lt;i&gt;&amp; \'d\'&lt;/i&gt; "quoted"'), 'project description escaped');
  check(projects.includes('a&amp;b'), 'project tags escaped');
  check(projects.includes('UNSAFEJS') && projects.includes('UNSAFEDATA') && !projects.includes('href="javascript:') && !projects.includes('href="data:'),
    'unsafe-URL projects render as unlinked text only (no anchor)');

  // No unsafe hrefs anywhere; mailto allowed; & in href attribute-escaped
  const allSvgs = fs.readdirSync(CARDS_DIR).filter(f => f.endsWith('.svg'))
    .map(f => readCard(f)).join('\n');
  check(!allSvgs.includes('href="javascript:'), 'no javascript: href in any SVG');
  check(!allSvgs.includes('href="data:'), 'no data: href in any SVG');
  const links = readCard('links-dark.svg');
  check(links.includes('href="https://instagram.com/a.b?x=1&amp;y=2"'), 'instagram href attribute-escaped (& -> &amp;)');
  check(links.includes('href="mailto:me@example.com"'), 'mailto: email href allowed');
  check(!links.includes('LinkedIn'), 'unsafe LinkedIn URL not rendered');

  // Streak: missing startDate -> Unavailable, no fabricated 1/1/2024
  const streak = readCard('streak-dark.svg');
  check(streak.includes('Started: Unavailable') || streak.includes('Unavailable'), 'missing startDate displays Unavailable');
  check(!streak.includes('1/1/2024'), 'fabricated 1/1/2024 start date absent');

  check(validateAllSvgsXml(), 'all generated SVGs are well-formed XML');

  // ---- Phase B: genuine dates preserved ----
  fs.writeFileSync(DATA_PATH, apiFile({ startDate: '2020-05-05', headDate: '2024-02-02', headHash: 'deadbeef', headMessage: 'genuine head' }), 'utf8');
  runRenderer();
  check(readCard('streak-dark.svg').includes('2020-05-05'), 'genuine startDate preserved');
  check(readCard('about-dark.svg').includes('2024-02-02'), 'genuine headDate preserved');
  check(validateAllSvgsXml(), 'SVGs still well-formed XML with genuine dates');
} catch (e) {
  console.log(`FAIL: ${e.message}`);
  failures++;
} finally {
  fs.writeFileSync(CONFIG_PATH, originalConfig, 'utf8');
  if (originalData !== null) fs.writeFileSync(DATA_PATH, originalData, 'utf8');
  else if (fs.existsSync(DATA_PATH)) fs.unlinkSync(DATA_PATH);
  runRenderer();
  console.log('\nRestored original config/data and regenerated cards.');
}

console.log(`\n=== Results: ${failures === 0 ? 'ALL PASS' : failures + ' FAILED'} ===`);
process.exit(failures > 0 ? 1 : 0);
