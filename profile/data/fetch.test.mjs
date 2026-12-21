// Test runner for fetch.mjs scenarios using mock preload
// Run with: node D:\GitHub-Profile-Publish\profile\data\fetch.test.mjs

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const REPO_DIR = 'D:\\GitHub-Profile-Publish';
const FETCH_PATH = path.join(REPO_DIR, 'profile', 'data', 'fetch.mjs');
const MOCK_PATH = path.join(REPO_DIR, 'profile', 'data', 'mock-https.mjs');
const DATA_PATH = path.join(REPO_DIR, 'profile', 'data', 'github.json');

const scenarios = [
  {
    name: 'success',
    env: { SCENARIO: 'success', GITHUB_TOKEN: 'test-token' },
    expectExit: 0,
    check: (data) => {
      if (data.totalContributions !== 10) throw new Error('totalContributions should be 10');
      if (data.starCount !== 15) throw new Error('starCount should be 15');
      if (data.repoCount !== 8) throw new Error('repoCount should be 8');
      if (data.currentStreak !== 2) throw new Error('currentStreak should be 2');
      if (data.longestStreak !== 3) throw new Error('longestStreak should be 3');
    }
  },
  {
    name: 'zeroContributions',
    env: { SCENARIO: 'zeroContributions', GITHUB_TOKEN: 'test-token' },
    expectExit: 0,
    check: (data) => {
      if (data.totalContributions !== 0) throw new Error('totalContributions should be 0 (genuine zero)');
      if (data.currentStreak !== 0) throw new Error('currentStreak should be 0');
    }
  },
  {
    name: 'oneDay',
    env: { SCENARIO: 'oneDay', GITHUB_TOKEN: 'test-token' },
    expectExit: 0,
    check: (data) => {
      if (data.totalContributions !== 1) throw new Error('totalContributions should be 1');
      if (data.currentStreak !== 1) throw new Error('currentStreak should be 1');
      if (data.longestStreak !== 1) throw new Error('longestStreak should be 1');
    }
  },
  {
    name: 'crossWeek',
    env: { SCENARIO: 'crossWeek', GITHUB_TOKEN: 'test-token' },
    expectExit: 0,
    check: (data) => {
      // Dec 31 and Jan 1 are consecutive across week boundary
      if (data.longestStreak !== 2) throw new Error('longestStreak should be 2 (cross-week consecutive)');
      if (data.currentStreak !== 2) throw new Error('currentStreak should be 2');
    }
  },
  {
    name: 'todayZero',
    env: { SCENARIO: 'todayZero', GITHUB_TOKEN: 'test-token' },
    expectExit: 0,
    check: (data) => {
      // Most recent day (Jan 2) has 0, so currentStreak should be 0
      if (data.currentStreak !== 0) throw new Error('currentStreak should be 0 (today zero)');
      if (data.longestStreak !== 1) throw new Error('longestStreak should be 1');
    }
  },
  {
    name: 'missingCalendar',
    env: { SCENARIO: 'missingCalendar', GITHUB_TOKEN: 'test-token' },
    expectExit: 0,
    check: (data) => {
      if (data.totalContributions !== -1) throw new Error('totalContributions should be -1 (unavailable)');
      if (data.currentStreak !== -1) throw new Error('currentStreak should be -1 (unavailable)');
      if (data.longestStreak !== -1) throw new Error('longestStreak should be -1 (unavailable)');
    }
  },
  {
    name: 'duplicateDates',
    env: { SCENARIO: 'duplicateDates', GITHUB_TOKEN: 'test-token' },
    expectExit: 0,
    check: (data) => {
      // Should deduplicate: 2 unique days
      if (data.yearData.length !== 2) throw new Error('yearData should have 2 entries (deduplicated)');
    }
  },
  {
    name: 'httpError',
    env: { SCENARIO: 'httpError', GITHUB_TOKEN: 'test-token' },
    expectExit: 1,
    check: null
  },
  {
    name: 'graphqlError',
    env: { SCENARIO: 'graphqlError', GITHUB_TOKEN: 'test-token' },
    expectExit: 1,
    check: null
  },
  {
    name: 'invalidJson',
    env: { SCENARIO: 'invalidJson', GITHUB_TOKEN: 'test-token' },
    expectExit: 1,
    check: null
  },
  {
    name: 'missingUser',
    env: { SCENARIO: 'missingUser', GITHUB_TOKEN: 'test-token' },
    expectExit: 1,
    check: null
  }
];

function runScenario(scenarioDef) {
  return spawnSync('node', [
    '--import', `file://${MOCK_PATH}`,
    FETCH_PATH
  ], {
    cwd: REPO_DIR,
    env: scenarioDef.env,
    encoding: 'utf8'
  });
}

function main() {
  let passed = 0;
  let failed = 0;

  // Backup the real github.json so tests never leave pollution behind
  const originalData = fs.existsSync(DATA_PATH) ? fs.readFileSync(DATA_PATH, 'utf8') : null;
  const restoreOriginal = () => {
    if (originalData !== null) {
      fs.writeFileSync(DATA_PATH, originalData);
    } else if (fs.existsSync(DATA_PATH)) {
      fs.unlinkSync(DATA_PATH);
    }
  };

  for (const scenario of scenarios) {
    // Reset github.json before each test
    if (fs.existsSync(DATA_PATH)) {
      fs.unlinkSync(DATA_PATH);
    }
    
    console.log(`\n=== Scenario: ${scenario.name} ===`);
    const result = runScenario(scenario);
    console.log(`Exit code: ${result.status}`);
    
    if (scenario.expectExit !== result.status) {
      console.log(`FAIL: expected exit ${scenario.expectExit}, got ${result.status}`);
      console.log(result.stderr || result.stdout);
      failed++;
      continue;
    }
    
    if (scenario.check) {
      if (!fs.existsSync(DATA_PATH)) {
        console.log('FAIL: github.json not found');
        failed++;
        continue;
      }
      try {
        const data = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
        scenario.check(data);
        console.log('PASS');
        passed++;
      } catch (e) {
        console.log(`FAIL: ${e.message}`);
        failed++;
      }
    } else {
      console.log('PASS (exit code correct)');
      passed++;
    }
  }

  // Test missing token: run without GITHUB_TOKEN
  console.log('\n=== Scenario: missingToken ===');
  if (fs.existsSync(DATA_PATH)) {
    fs.unlinkSync(DATA_PATH);
  }
  // Run without GITHUB_TOKEN
  const result = spawnSync('node', [FETCH_PATH], {
    cwd: REPO_DIR,
    env: { ...process.env, GITHUB_TOKEN: '' },
    encoding: 'utf8'
  });
  console.log(`Exit code: ${result.status}`);
  // Should exit 0 (no token is not a failure)
  if (result.status === 0) {
    console.log('PASS (missing token, exit 0)');
    passed++;
  } else {
    console.log('FAIL: expected exit 0 for missing token');
    failed++;
  }

  // Test data preservation: create existing github.json, run failing scenario, verify unchanged
  console.log('\n=== Scenario: dataPreservation ===');
  if (fs.existsSync(DATA_PATH)) {
    fs.unlinkSync(DATA_PATH);
  }
  // Create existing data
  const existingData = {
    sample: false,
    dataSource: 'api-fetch',
    githubUsername: 'existinguser',
    totalContributions: 999
  };
  fs.writeFileSync(DATA_PATH, JSON.stringify(existingData, null, 2));
  
  // Run failing scenario (httpError)
  const httpResult = spawnSync('node', [
    '--import', `file://${MOCK_PATH}`,
    FETCH_PATH
  ], {
    cwd: REPO_DIR,
    env: { SCENARIO: 'httpError', GITHUB_TOKEN: 'test-token' },
    encoding: 'utf8'
  });
  
  if (httpResult.status === 1) {
    console.log('PASS (httpError exit 1)');
    passed++;
  } else {
    console.log('FAIL: expected exit 1 for httpError');
    failed++;
  }
  
  // Check github.json still has original content
  if (fs.existsSync(DATA_PATH)) {
    try {
      const data = JSON.parse(fs.readFileSync(DATA_PATH, 'utf8'));
      if (data.githubUsername === 'existinguser' && data.totalContributions === 999) {
        console.log('PASS (existing data preserved)');
        passed++;
      } else {
        console.log('FAIL: existing data was overwritten');
        failed++;
      }
    } catch (e) {
      console.log('FAIL: could not read github.json');
      failed++;
    }
  } else {
    console.log('FAIL: github.json missing');
    failed++;
  }

  console.log(`\n=== Results: ${passed} passed, ${failed} failed ===`);
  restoreOriginal();
  process.exit(failed > 0 ? 1 : 0);
}

main();
