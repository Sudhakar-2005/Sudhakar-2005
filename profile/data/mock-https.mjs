// Mock HTTPS preload for testing fetch.mjs
// Usage: node --import ./mock-https.mjs fetch.mjs
// Scenario controlled via process.env.SCENARIO

import https from 'node:https';

function getScenarioResponse(scenario) {
  switch (scenario) {
    case 'httpError':
      return { statusCode: 500, body: 'Internal Server Error' };
    case 'graphqlError':
      return { statusCode: 200, body: JSON.stringify({ errors: [{ message: 'Field not found' }] }) };
    case 'invalidJson':
      return { statusCode: 200, body: 'not json' };
    case 'missingUser':
      return { statusCode: 200, body: JSON.stringify({ data: {} }) };
    default:
      // success or zeroContributions or duplicateDates
      return null; // handled by caller
  }
}

function createSuccessResponse() {
  return { statusCode: 200, body: JSON.stringify({
    data: {
      user: {
        login: 'testuser',
        name: 'Test User',
        bio: 'Test bio',
        location: 'Test City',
        company: 'Test Corp',
        avatarUrl: 'https://example.com/avatar.png',
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: 10,
            weeks: [
              { contributionDays: [
                { date: '2024-01-01', contributionCount: 1 },
                { date: '2024-01-02', contributionCount: 1 },
                { date: '2024-01-03', contributionCount: 1 }
              ] },
              { contributionDays: [
                { date: '2024-01-10', contributionCount: 1 },
                { date: '2024-01-11', contributionCount: 1 }
              ] }
            ]
          }
        },
        starredRepositories: { totalCount: 15 },
        repositories: { totalCount: 8 }
      }
    }
  }) };
}

function createZeroResponse() {
  return { statusCode: 200, body: JSON.stringify({
    data: {
      user: {
        login: 'testuser',
        name: 'Test User',
        bio: 'Test bio',
        location: 'Test City',
        company: 'Test Corp',
        avatarUrl: 'https://example.com/avatar.png',
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: 0,
            weeks: [
              { contributionDays: [
                { date: '2024-01-01', contributionCount: 0 },
                { date: '2024-01-02', contributionCount: 0 }
              ] }
            ]
          }
        },
        starredRepositories: { totalCount: 0 },
        repositories: { totalCount: 0 }
      }
    }
  }) };
}

function createDuplicateResponse() {
  return { statusCode: 200, body: JSON.stringify({
    data: {
      user: {
        login: 'testuser',
        name: 'Test User',
        bio: 'Test bio',
        location: 'Test City',
        company: 'Test Corp',
        avatarUrl: 'https://example.com/avatar.png',
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: 4,
            weeks: [
              { contributionDays: [
                { date: '2024-01-01', contributionCount: 1 },
                { date: '2024-01-02', contributionCount: 1 }
              ] },
              { contributionDays: [
                { date: '2024-01-01', contributionCount: 1 },
                { date: '2024-01-02', contributionCount: 1 }
              ] }
            ]
          }
        },
        starredRepositories: { totalCount: 0 },
        repositories: { totalCount: 0 }
      }
    }
  }) };
}

function createOneDayResponse() {
  return { statusCode: 200, body: JSON.stringify({
    data: {
      user: {
        login: 'testuser',
        name: 'Test User',
        bio: 'Test bio',
        location: 'Test City',
        company: 'Test Corp',
        avatarUrl: 'https://example.com/avatar.png',
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: 1,
            weeks: [
              { contributionDays: [
                { date: '2024-01-01', contributionCount: 1 }
              ] }
            ]
          }
        },
        starredRepositories: { totalCount: 0 },
        repositories: { totalCount: 0 }
      }
    }
  }) };
}

function createCrossWeekResponse() {
  return { statusCode: 200, body: JSON.stringify({
    data: {
      user: {
        login: 'testuser',
        name: 'Test User',
        bio: 'Test bio',
        location: 'Test City',
        company: 'Test Corp',
        avatarUrl: 'https://example.com/avatar.png',
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: 2,
            weeks: [
              { contributionDays: [
                { date: '2023-12-31', contributionCount: 1 }
              ] },
              { contributionDays: [
                { date: '2024-01-01', contributionCount: 1 }
              ] }
            ]
          }
        },
        starredRepositories: { totalCount: 0 },
        repositories: { totalCount: 0 }
      }
    }
  }) };
}

function createTodayZeroResponse() {
  return { statusCode: 200, body: JSON.stringify({
    data: {
      user: {
        login: 'testuser',
        name: 'Test User',
        bio: 'Test bio',
        location: 'Test City',
        company: 'Test Corp',
        avatarUrl: 'https://example.com/avatar.png',
        contributionsCollection: {
          contributionCalendar: {
            totalContributions: 1,
            weeks: [
              { contributionDays: [
                { date: '2024-01-01', contributionCount: 1 },
                { date: '2024-01-02', contributionCount: 0 }
              ] }
            ]
          }
        },
        starredRepositories: { totalCount: 0 },
        repositories: { totalCount: 0 }
      }
    }
  }) };
}

function createMissingCalendarResponse() {
  return { statusCode: 200, body: JSON.stringify({
    data: {
      user: {
        login: 'testuser',
        name: 'Test User',
        bio: 'Test bio',
        location: 'Test City',
        company: 'Test Corp',
        avatarUrl: 'https://example.com/avatar.png',
        contributionsCollection: {},
        starredRepositories: { totalCount: 0 },
        repositories: { totalCount: 0 }
      }
    }
  }) };
}

const scenario = process.env.SCENARIO || 'success';

https.request = function(options, callback) {
  return {
    write: () => {},
    on: () => {},
    end: () => {
      let mock;
      if (scenario === 'httpError') {
        mock = getScenarioResponse('httpError');
      } else if (scenario === 'graphqlError') {
        mock = getScenarioResponse('graphqlError');
      } else if (scenario === 'invalidJson') {
        mock = getScenarioResponse('invalidJson');
      } else if (scenario === 'missingUser') {
        mock = getScenarioResponse('missingUser');
      } else if (scenario === 'zeroContributions') {
        mock = createZeroResponse();
      } else if (scenario === 'oneDay') {
        mock = createOneDayResponse();
      } else if (scenario === 'crossWeek') {
        mock = createCrossWeekResponse();
      } else if (scenario === 'todayZero') {
        mock = createTodayZeroResponse();
      } else if (scenario === 'missingCalendar') {
        mock = createMissingCalendarResponse();
      } else if (scenario === 'duplicateDates') {
        mock = createDuplicateResponse();
      } else {
        mock = createSuccessResponse();
      }

      const res = {
        statusCode: mock.statusCode,
        statusMessage: mock.statusCode >= 400 ? 'Error' : 'OK',
        setEncoding: () => {},
        on: (event, handler) => {
          if (event === 'data') {
            handler(mock.body);
          }
          if (event === 'end') {
            handler();
          }
        }
      };
      callback(res);
    }
  };
};
