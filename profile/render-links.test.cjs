// Regression test for renderLinksCard (profile/render.cjs).
// Scenario: Instagram URL is the generic invalid placeholder while
// LinkedIn is valid. The old index-based mapping rendered an Instagram
// button with href="null" and dropped/misaligned LinkedIn.
// This test executes the real renderer against a temporarily mutated
// config, asserts on the generated SVGs, then restores the original
// config and regenerates the original cards.
// Run: node profile/render-links.test.cjs
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

const REPO_DIR = __dirname === path.join(__dirname, '..') ? path.dirname(__dirname) : 'D:\\GitHub-Profile-Publish';
const CONFIG_PATH = path.join(REPO_DIR, 'profile', 'config.json');
const RENDER_PATH = path.join(REPO_DIR, 'profile', 'render.cjs');
const LINKEDIN_URL = 'https://linkedin.com/in/regression-test-user';

function runRenderer() {
  const r = spawnSync('node', [RENDER_PATH], { cwd: REPO_DIR, encoding: 'utf8' });
  if (r.status !== 0) {
    throw new Error(`renderer exited ${r.status}\n${r.stdout}\n${r.stderr}`);
  }
}

function anchorsOf(file) {
  const svg = fs.readFileSync(file, 'utf8');
  return [...svg.matchAll(/<a href="([^"]*)"[^>]*>(.*?)<\/a>/g)].map(m => ({ href: m[1], inner: m[2] }));
}

const originalConfig = fs.readFileSync(CONFIG_PATH, 'utf8');
const config = JSON.parse(originalConfig);
const expectedGithub = config.links.github;
let failures = 0;
const check = (cond, msg) => { console.log(`${cond ? 'PASS' : 'FAIL'}: ${msg}`); if (!cond) failures++; };

try {
  config.links.instagram = 'https://instagram.com'; // generic/invalid
  config.links.linkedin = LINKEDIN_URL; // valid and unique
  fs.writeFileSync(CONFIG_PATH, JSON.stringify(config, null, 2) + '\n', 'utf8');

  runRenderer();

  for (const name of ['links.svg', 'links-dark.svg']) {
    const anchors = anchorsOf(path.join(REPO_DIR, 'profile', 'cards', name));
    console.log(`\n${name}: ${anchors.length} anchor(s)`);
    check(anchors.length === 3, 'exactly 3 buttons rendered (GitHub + Portfolio + LinkedIn)');
    check(anchors.every(a => a.href && a.href !== 'null'), 'no empty/null href');
    check(!anchors.some(a => a.href === 'https://instagram.com'), 'generic Instagram URL not rendered');
    check(anchors.some(a => a.href === expectedGithub), `GitHub button href is ${expectedGithub}`);
    check(anchors.some(a => a.href === 'https://sudhakar-portfolio-251705.netlify.app/'), 'Portfolio button rendered with its own validated URL');
    const linkedin = anchors.find(a => a.href === LINKEDIN_URL);
    check(!!linkedin, `LinkedIn button href is its own validated URL (${LINKEDIN_URL})`);
    check(!!linkedin && linkedin.inner.includes('<rect') && linkedin.inner.includes('<text') && linkedin.inner.includes('LinkedIn'),
      'LinkedIn anchor wraps its rect + text label');
    check(anchors.every(a => a.inner.includes('<rect') && a.inner.includes('<text')), 'every anchor wraps rect + text');
  }
} catch (e) {
  console.log(`FAIL: ${e.message}`);
  failures++;
} finally {
  // Restore original config and regenerate the original artifacts
  fs.writeFileSync(CONFIG_PATH, originalConfig, 'utf8');
  runRenderer();
  console.log('\nRestored original config and regenerated cards.');
}

console.log(`\n=== Results: ${failures === 0 ? 'ALL PASS' : failures + ' FAILED'} ===`);
process.exit(failures > 0 ? 1 : 0);
