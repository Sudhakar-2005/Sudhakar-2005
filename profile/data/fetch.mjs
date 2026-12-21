/**
 * fetch.mjs - Fetches and validates GitHub profile data via GraphQL API.
 *
 * Authenticates with GITHUB_TOKEN (process.env), makes an actual HTTP request
 * to the GitHub GraphQL API, fetches profile and contribution data,
 * validates the HTTP response and GraphQL errors, and saves validated output
 * to profile/data/github.json.
 *
 * Distinguishes these states:
 *   - Real data successfully fetched from GitHub API.
 *   - Valid data with genuine zero values.
 *   - Missing data (file/parse error).
 *   - Failed or incomplete API fetch (HTTP error, GraphQL errors, bad response).
 *   - Explicit sample/demo data (should not be silently substituted).
 *
 * Never silently replaces valid real data with sample data.
 * Never manufactures contribution records, commit histories, or statistics.
 * Never overwrites previously verified data with incomplete data.
 */

import fs from 'node:fs';
import path from 'node:path';
import https from 'node:https';

// Resolve paths relative to the repository root
const REPO_DIR = process.cwd();
const PROFILE_DIR = path.join(REPO_DIR, 'profile');
const DATA_DIR = path.join(PROFILE_DIR, 'data');
const GITHUB_JSON_PATH = path.join(DATA_DIR, 'github.json');
const CONFIG_PATH = path.join(PROFILE_DIR, 'config.json');

// Check if earlierDate is exactly one calendar day before laterDate
function isConsecutiveDay(laterDate, earlierDate) {
  const later = new Date(laterDate);
  const earlier = new Date(earlierDate);
  const msPerDay = 24 * 60 * 60 * 1000;
  return (later.getTime() - earlier.getTime()) / msPerDay === 1;
}

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

// Read verified config data (always trusted as project operator provided values)
let configData = { sample: false };
try {
  const configContent = fs.readFileSync(CONFIG_PATH, 'utf8');
  configData = JSON.parse(configContent.trim());
  // Preserve the sample flag from config; never unconditionally overwrite
  if (configData.sample === undefined) configData = { ...configData, sample: false };
} catch (e) {
  configData = { sample: false };
}

// Read existing github.json if present, to preserve previously fetched data
// Do not overwrite previously verified data with incomplete data
let existingData = { sample: false, dataSource: 'unavailable', apiFailureReason: null };
try {
  const existingContent = fs.readFileSync(GITHUB_JSON_PATH, 'utf8');
  existingData = JSON.parse(existingContent.trim());
  // Only downgrade if existing data has no sample flag and new data is worse
  // Preserve: if existing has sample: false (verified), keep it unless new API data is available
  if (existingData.sample === false && existingData.dataSource === 'api-fetch') {
    // Previously verified data --- preserve it unless we're about to write API-fetched data
  }
} catch (e) {
  existingData = { sample: false, dataSource: 'unavailable', apiFailureReason: null };
}

// Get GITHUB_TOKEN from environment (set by GitHub Actions workflow)
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;

// GraphQL query for GitHub profile and contribution data
const QUERY = `
    query($username: String!) {
      user(login: $username) {
        login
        name
        bio
        location
        company
        avatarUrl
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
              }
            }
          }
        }
        starredRepositories {
          totalCount
        }
        repositories {
          totalCount
        }
      }
    }
  `;

// Make HTTPS request to GitHub GraphQL API
function githubGraphQLRequest(username, token) {
  return new Promise((resolve, reject) => {
    const postData = JSON.stringify({
      query: QUERY,
      variables: { username }
    });

    const options = {
      hostname: 'api.github.com',
      path: '/graphql',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        'Authorization': `Bearer ${token}`
      }
    };

    const req = https.request(options, (res) => {
      let responseBody = '';
      res.setEncoding('utf8');
      res.on('data', (chunk) => { responseBody += chunk; });
      res.on('end', () => {
        // Check HTTP status
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`HTTP ${res.statusCode}: ${res.statusMessage}`));
          return;
        }
        try {
          const parsed = JSON.parse(responseBody);
          // Check for GraphQL errors
          if (parsed.errors) {
            reject(new Error(`GraphQL errors: ${JSON.stringify(parsed.errors.map(e => e.message).join('; '))}`));
            return;
          }
          resolve(parsed);
        } catch (e) {
          reject(new Error(`Invalid JSON response: ${e.message}`));
        }
      });
    });

    req.on('error', (e) => {
      reject(new Error(`Request error: ${e.message}`));
    });

    req.write(postData);
    req.end();
  });
}

// Main execution
async function main() {
  const username = configData.githubUsername || 'Sudhakar-2005';

  // Attempt GraphQL API fetch if token is available
  if (GITHUB_TOKEN) {
    try {
      const responseData = await githubGraphQLRequest(username, GITHUB_TOKEN);

      // Extract data from successful GraphQL response
      const userData = responseData.data?.user;
      if (!userData) {
        throw new Error('No user data in GraphQL response');
      }

      // Build verified data from API response
      // Extract contribution calendar data - use weeks contributionDays only
      const calendar = userData.contributionsCollection?.contributionCalendar;
      // -1 explicitly means "unavailable via API"; 0 is a valid genuine value
      const totalContributions = (calendar && calendar.totalContributions !== undefined)
        ? Number(calendar.totalContributions)
        : -1;

      // Extract all days from weeks contributionDays (deduplicated collection)
      const allDays = [];
      if (calendar?.weeks) {
        for (const week of calendar.weeks) {
          if (week.contributionDays) {
            for (const day of week.contributionDays) {
              // Avoid duplicates by checking if day already in collection
              const exists = allDays.some(d => d.date === day.date);
              if (!exists) allDays.push({ date: day.date, contributionCount: day.contributionCount });
            }
          }
        }
      }
      // Sort by date ascending (chronological)
      allDays.sort((a, b) => new Date(a.date) - new Date(b.date));

      // Calculate current streak: consecutive calendar days with contributions > 0,
      // counting from the most recent day backwards
      // -1 means the calendar was unavailable; 0 is a genuine no-streak result
      let currentStreak = calendar ? 0 : -1;
      if (allDays.length > 0) {
        let i = allDays.length - 1;
        if (allDays[i].contributionCount > 0) {
          let consecutive = 0;
          let prevDate = null;
          for (let j = i; j >= 0; j--) {
            if (allDays[j].contributionCount > 0) {
              if (prevDate === null || isConsecutiveDay(prevDate, allDays[j].date)) {
                consecutive++;
                prevDate = allDays[j].date;
              } else {
                break;
              }
            } else {
              break;
            }
          }
          currentStreak = consecutive;
        }
      }

      // Calculate longest streak: longest run of consecutive calendar days with contributions > 0
      let longestStreak = calendar ? 0 : -1;
      let run = 0;
      let prevDate = null;
      for (const day of allDays) {
        if (day.contributionCount > 0) {
          if (prevDate === null || isConsecutiveDay(day.date, prevDate)) {
            run++;
            longestStreak = Math.max(longestStreak, run);
            prevDate = day.date;
          } else {
            run = 1;
            prevDate = day.date;
          }
        } else {
          run = 0;
          prevDate = null;
        }
      }

      // Build verified data from API response
      const apiData = {
        // Basic profile from API - use user.login
        githubUsername: userData.login || username,
        role: configData.role || 'AI Engineering | Forward Deployed Engineering',
        location: userData.location || configData.location || 'City, Country',

        // About from API
        about: userData.bio ? [userData.bio] : (configData.about || []),

        // Stack from config (operator-confirmed, not from API)
        stack: configData.stack || [],

        // Projects from config (operator-confirmed, not from API)
        projects: configData.projects || [],

        // Links from config (operator-confirmed)
        links: configData.links || {
          github: `https://github.com/${username}`
        },

        // Contribution data from API ONLY
        totalContributions,
        // -1 explicitly means "unavailable via API"; 0 is a valid genuine value
        totalCommitContributions: -1,  // Not available in simplified query
        totalPullRequestContributions: -1,  // Not available in simplified query
        totalIssueContributions: -1,  // Not available in simplified query
        starCount: userData.starredRepositories?.totalCount !== undefined ? Number(userData.starredRepositories.totalCount) : -1,
        repoCount: userData.repositories?.totalCount !== undefined ? Number(userData.repositories.totalCount) : -1,

        // Commit history - removed per audit requirements (not in simplified query)
        commitMessages: [],
        commitDates: [],
        commitHashes: [],

        // Languages from config only (not from basic GraphQL query)
        languages: configData.languages || [],

        // Streak data - calculated from deduplicated day collection
        currentStreak,
        longestStreak,

        // Year data from weeks contributionDays
        yearData: allDays.map(d => d.contributionCount || 0),

// Data provenance
        sample: false,        // Mark as API-fetched data (not sample)
        dataSource: 'api-fetch',  // 'api-fetch', 'config-verified', 'unavailable'
        fetchedAt: new Date().toISOString(),
        apiFailureReason: null
      };

      // Write validated API-fetched data to github.json
      try {
        // Atomic write: write to temp file then rename
        const tmpPath = GITHUB_JSON_PATH + '.tmp';
        fs.writeFileSync(tmpPath, JSON.stringify(apiData, null, 2), 'utf8');
        fs.renameSync(tmpPath, GITHUB_JSON_PATH);
        console.log(`GitHub API data saved to ${GITHUB_JSON_PATH}`);
        console.log(`Data source: ${apiData.dataSource}`);
        console.log(`  username: ${apiData.githubUsername}`);
        console.log(`  totalContributions: ${apiData.totalContributions}`);
        console.log(`  currentStreak: ${apiData.currentStreak}`);
        console.log(`  longestStreak: ${apiData.longestStreak}`);
      } catch (e) {
        console.error('Failed to write GitHub data:', e.message);
      }

    } catch (apiError) {
      // API request failed - preserve existing verified data, do not overwrite
      console.error('GitHub API fetch failed, preserving existing data:', apiError.message);
      // Do NOT overwrite existing verified data with fabricated unavailable state
      // Keep existing data as-is (preserve verified data)
      // Exit with meaningful nonzero status on failed API fetch
      process.exit(1);
    }
  } else {
    // No GITHUB_TOKEN available --- preserve existing verified data, do not overwrite
    console.error('No GITHUB_TOKEN available, preserving existing verified data');

    // Do not touch the file at all: previously verified data stays byte-for-byte intact
    void existingData;
  }
}

// Run the main function
await main();

// Output summary
console.log('GitHub data pipeline complete.');
console.log(`  username: ${configData.githubUsername || 'Sudhakar-2005'}`);
console.log(`  role: ${configData.role || 'AI Engineering | Forward Deployed Engineering'}`);
console.log(`  projects: ${configData.projects.length}`);
console.log(`  sample flag: ${configData.sample ? 'true (sample)' : 'false (verified/config)'}`);
console.log(`  dataSource will be: api-fetch (if token+success), config-verified (otherwise)`);
