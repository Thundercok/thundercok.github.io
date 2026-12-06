const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseContributionsHtml,
  filterDaysByYear,
  computeContributionMetrics,
  summarizeRepositories,
} = require('./github-stats');

test('parseContributionsHtml extracts total, dates, levels, and exact tooltip counts', () => {
  const sampleHtml = `
    <h2 id="js-contribution-activity-description">
      1,234 contributions in the last year
    </h2>
    <table>
      <tbody>
        <tr>
          <td id="day-0-1" data-date="2026-11-29" data-level="2" class="ContributionCalendar-day"></td>
          <td id="day-0-0" data-date="2026-11-28" data-level="0" class="ContributionCalendar-day"></td>
          <td id="day-0-2" data-date="2026-11-30" data-level="1" class="ContributionCalendar-day"></td>
        </tr>
      </tbody>
    </table>
    <tool-tip for="day-0-0">No contributions on November 28th.</tool-tip>
    <tool-tip for="day-0-1">12 contributions on November 29th.</tool-tip>
    <tool-tip for="day-0-2">1 contribution on November 30th.</tool-tip>
  `;

  const parsed = parseContributionsHtml(sampleHtml);
  assert.equal(parsed.totalFromHeader, 1234);
  assert.equal(parsed.days.length, 3);
  // Sorted chronologically
  assert.deepEqual(parsed.days, [
    { date: '2026-11-28', count: 0, level: 0 },
    { date: '2026-11-29', count: 12, level: 2 },
    { date: '2026-11-30', count: 1, level: 1 },
  ]);
});

test('computeContributionMetrics calculates streaks, busiest day, last 30 days, and week columns', () => {
  const days = [
    { date: '2026-11-22', count: 3, level: 1 }, // Sun
    { date: '2026-11-23', count: 5, level: 2 }, // Mon
    { date: '2026-11-24', count: 8, level: 3 }, // Tue
    { date: '2026-11-25', count: 0, level: 0 }, // Wed
    { date: '2026-11-26', count: 2, level: 1 }, // Thu
    { date: '2026-11-27', count: 14, level: 4 }, // Fri
    { date: '2026-11-28', count: 0, level: 0 }, // Sat (today still 0 -> preserves active 2-day streak ending yesterday)
  ];

  const metrics = computeContributionMetrics(days, null);
  assert.equal(metrics.total, 32);
  assert.equal(metrics.activeDays, 5);
  assert.equal(metrics.longestStreak, 3);
  assert.equal(metrics.currentStreak, 2);
  assert.equal(metrics.last30Days, 32);
  assert.deepEqual(metrics.busiestDay, { date: '2026-11-27', count: 14 });
  assert.equal(metrics.weeks.length, 1);
  assert.equal(metrics.weeks[0].days.length, 7);
  assert.equal(metrics.weeks[0].monthLabel, 'Nov');
});

test('computeContributionMetrics resets current streak when last two days have zero contributions', () => {
  const days = [
    { date: '2026-11-25', count: 4, level: 2 },
    { date: '2026-11-26', count: 0, level: 0 },
    { date: '2026-11-27', count: 0, level: 0 },
  ];

  const metrics = computeContributionMetrics(days, 4);
  assert.equal(metrics.currentStreak, 0);
  assert.equal(metrics.longestStreak, 1);
});

test('summarizeRepositories aggregates stars, languages, and latest push while excluding forks', () => {
  const repos = [
    {
      name: 'repo-a',
      fork: false,
      stargazers_count: 2,
      language: 'Python',
      pushed_at: '2026-11-29T10:00:00Z',
      html_url: 'https://github.com/Thundercok/repo-a',
    },
    {
      name: 'repo-b',
      fork: false,
      stargazers_count: 1,
      language: 'Python',
      pushed_at: '2026-12-01T08:00:00Z',
      html_url: 'https://github.com/Thundercok/repo-b',
    },
    {
      name: 'repo-c',
      fork: false,
      stargazers_count: 0,
      language: 'Swift',
      pushed_at: '2026-11-20T05:00:00Z',
      html_url: 'https://github.com/Thundercok/repo-c',
    },
    {
      name: 'forked-repo',
      fork: true,
      stargazers_count: 999,
      language: 'Java',
      pushed_at: '2026-12-01T09:00:00Z',
      html_url: 'https://github.com/Thundercok/forked-repo',
    },
  ];

  const summary = summarizeRepositories(repos, { public_repos: 11 });
  assert.equal(summary.publicRepos, 11);
  assert.equal(summary.totalStars, 3);
  assert.deepEqual(summary.topLanguages, [
    { name: 'Python', count: 2 },
    { name: 'Swift', count: 1 },
  ]);
  assert.deepEqual(summary.latestPush, {
    name: 'repo-b',
    pushedAt: '2026-12-01T08:00:00Z',
    url: 'https://github.com/Thundercok/repo-b',
  });
});

test('filterDaysByYear isolates current-year days and computeContributionMetrics computes levelCounts and monthlyTotals', () => {
  const mixedDays = [
    { date: '2025-12-31', count: 10, level: 3 },
    { date: '2026-01-01', count: 0, level: 0 },
    { date: '2026-01-02', count: 4, level: 2 },
    { date: '2026-02-10', count: 12, level: 4 },
  ];

  const yearDays = filterDaysByYear(mixedDays);
  assert.equal(yearDays.length, 3);
  assert.equal(yearDays[0].date, '2026-01-01');

  const metrics = computeContributionMetrics(yearDays, null);
  assert.equal(metrics.year, 2026);
  assert.equal(metrics.total, 16);
  assert.deepEqual(metrics.levelCounts, [1, 0, 1, 0, 1]);
  assert.equal(metrics.monthlyTotals.length, 2);
  assert.equal(metrics.monthlyTotals[0].label, 'Jan');
  assert.equal(metrics.monthlyTotals[0].total, 4);
  assert.equal(metrics.monthlyTotals[1].label, 'Feb');
  assert.equal(metrics.monthlyTotals[1].total, 12);
  assert.equal(metrics.monthlyTotals[1].level, 4);
});
