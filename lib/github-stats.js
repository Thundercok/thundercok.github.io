// Pure parsing and aggregation helpers for GitHub contribution & repository stats

const MONTH_SHORT = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

function parseDateUTC(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function diffDaysUTC(aStr, bStr) {
  const ms = parseDateUTC(bStr).getTime() - parseDateUTC(aStr).getTime();
  return Math.round(ms / 86400000);
}

/**
 * Parse GitHub's public /users/<username>/contributions HTML fragment
 * into structured daily contribution entries and the headline total.
 */
function parseContributionsHtml(html) {
  if (typeof html !== 'string' || !html.trim()) {
    throw new Error('Empty GitHub contributions response');
  }

  let totalFromHeader = null;
  const h2Match = html.match(/<h2[^>]*>([\s\S]*?)<\/h2>/i);
  if (h2Match) {
    const cleanText = h2Match[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const numMatch = cleanText.match(/([\d,]+)\s+contribution/i);
    if (numMatch) {
      totalFromHeader = Number(numMatch[1].replace(/,/g, ''));
    }
  }

  // Map tooltip id -> exact contribution count
  const tooltipCounts = new Map();
  const tooltipRegex = /<tool-tip[^>]*\bfor="([^"]+)"[^>]*>([\s\S]*?)<\/tool-tip>/gi;
  let ttMatch;
  while ((ttMatch = tooltipRegex.exec(html)) !== null) {
    const id = ttMatch[1];
    const text = ttMatch[2].replace(/\s+/g, ' ').trim();
    if (/^No\s+contributions/i.test(text)) {
      tooltipCounts.set(id, 0);
    } else {
      const countMatch = text.match(/([\d,]+)\s+contribution/i);
      if (countMatch) {
        tooltipCounts.set(id, Number(countMatch[1].replace(/,/g, '')));
      }
    }
  }

  // Extract all <td ... class="ContributionCalendar-day" ...> cells regardless of attribute order
  const days = [];
  const tdRegex = /<td\b[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*>/gi;
  let tdMatch;
  while ((tdMatch = tdRegex.exec(html)) !== null) {
    const tag = tdMatch[0];
    const date = tdMatch[1];
    const levelMatch = tag.match(/\bdata-level="(\d)"/i);
    const idMatch = tag.match(/\bid="([^"]+)"/i);

    const level = levelMatch ? Number(levelMatch[1]) : 0;
    const id = idMatch ? idMatch[1] : null;
    const count = id && tooltipCounts.has(id)
      ? tooltipCounts.get(id)
      : (level > 0 ? level : 0);

    days.push({ date, count, level });
  }

  if (days.length === 0) {
    throw new Error('Could not locate contribution calendar cells in GitHub response');
  }

  days.sort((a, b) => a.date.localeCompare(b.date));

  return { days, totalFromHeader };
}

/**
 * Compute summary statistics and Sunday–Saturday week columns from sorted day records.
 */
function computeContributionMetrics(days, totalFromHeader = null) {
  if (!Array.isArray(days) || days.length === 0) {
    return {
      total: 0,
      activeDays: 0,
      longestStreak: 0,
      currentStreak: 0,
      last30Days: 0,
      busiestDay: null,
      dateRange: null,
      weeks: [],
    };
  }

  const sorted = [...days].sort((a, b) => a.date.localeCompare(b.date));

  let summedTotal = 0;
  let activeDays = 0;
  let longestStreak = 0;
  let runningStreak = 0;
  let busiestDay = null;

  for (let i = 0; i < sorted.length; i++) {
    const day = sorted[i];
    summedTotal += day.count;

    if (day.count > 0) {
      activeDays += 1;
      if (i > 0 && diffDaysUTC(sorted[i - 1].date, day.date) === 1 && sorted[i - 1].count > 0) {
        runningStreak += 1;
      } else {
        runningStreak = 1;
      }
      if (runningStreak > longestStreak) {
        longestStreak = runningStreak;
      }
      if (!busiestDay || day.count > busiestDay.count || (day.count === busiestDay.count && day.date > busiestDay.date)) {
        busiestDay = { date: day.date, count: day.count };
      }
    } else {
      runningStreak = 0;
    }
  }

  // Current streak: count backwards from the last day (or second-to-last if the latest day is still 0)
  let currentStreak = 0;
  let idx = sorted.length - 1;
  if (idx >= 0 && sorted[idx].count === 0 && idx - 1 >= 0 && diffDaysUTC(sorted[idx - 1].date, sorted[idx].date) === 1) {
    idx -= 1;
  }
  while (idx >= 0 && sorted[idx].count > 0) {
    if (
      currentStreak > 0 &&
      diffDaysUTC(sorted[idx].date, sorted[idx + 1].date) !== 1
    ) {
      break;
    }
    currentStreak += 1;
    idx -= 1;
  }

  // Last 30 days sum
  const last30Slice = sorted.slice(-30);
  const last30Days = last30Slice.reduce((acc, d) => acc + d.count, 0);

  // Build Sunday (0) .. Saturday (6) columns for the heatmap grid
  const weeks = [];
  let currentWeek = new Array(7).fill(null);

  for (const day of sorted) {
    const dow = parseDateUTC(day.date).getUTCDay();
    if (dow === 0 && currentWeek.some((c) => c !== null)) {
      weeks.push({ days: currentWeek, monthLabel: '' });
      currentWeek = new Array(7).fill(null);
    }
    currentWeek[dow] = day;
  }
  if (currentWeek.some((c) => c !== null)) {
    weeks.push({ days: currentWeek, monthLabel: '' });
  }

  // Label month transitions cleanly on the first week where a month begins
  let lastMonth = -1;
  for (let w = 0; w < weeks.length; w++) {
    const firstPresent = weeks[w].days.find((d) => d !== null);
    if (!firstPresent) continue;
    const monthIdx = parseDateUTC(firstPresent.date).getUTCMonth();
    if (monthIdx !== lastMonth) {
      // Avoid crowding the very first partial week if the next week is already a new month
      const nextPresent = weeks[w + 1]?.days.find((d) => d !== null);
      const nextMonthIdx = nextPresent ? parseDateUTC(nextPresent.date).getUTCMonth() : monthIdx;
      if (!(w === 0 && nextMonthIdx !== monthIdx)) {
        weeks[w].monthLabel = MONTH_SHORT[monthIdx];
      }
      lastMonth = monthIdx;
    }
  }

  return {
    total: typeof totalFromHeader === 'number' && !Number.isNaN(totalFromHeader)
      ? totalFromHeader
      : summedTotal,
    activeDays,
    longestStreak,
    currentStreak,
    last30Days,
    busiestDay,
    dateRange: {
      start: sorted[0].date,
      end: sorted[sorted.length - 1].date,
    },
    weeks,
  };
}

/**
 * Summarize public non-fork repositories from GitHub REST API.
 */
function summarizeRepositories(repos, userProfile = null) {
  const list = Array.isArray(repos) ? repos.filter((r) => r && !r.fork) : [];
  let totalStars = 0;
  const langCounts = new Map();
  let latestPush = null;

  for (const repo of list) {
    totalStars += Number(repo.stargazers_count) || 0;
    if (repo.language) {
      langCounts.set(repo.language, (langCounts.get(repo.language) || 0) + 1);
    }
    if (repo.pushed_at) {
      if (!latestPush || repo.pushed_at > latestPush.pushedAt) {
        latestPush = {
          name: repo.name,
          pushedAt: repo.pushed_at,
          url: repo.html_url,
        };
      }
    }
  }

  const topLanguages = [...langCounts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
    .slice(0, 5);

  const publicRepos = userProfile && typeof userProfile.public_repos === 'number'
    ? userProfile.public_repos
    : list.length;

  return {
    publicRepos,
    totalStars,
    topLanguages,
    latestPush,
  };
}

module.exports = {
  parseContributionsHtml,
  computeContributionMetrics,
  summarizeRepositories,
};
