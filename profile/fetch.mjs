import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_DIR = path.join(__dirname, "data");
const OUTPUT_PATH = path.join(DATA_DIR, "github.json");

const QUERY = `
query ($login: String!) {
  user(login: $login) {
    login
    name
    followers {
      totalCount
    }
    contributionsCollection {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      totalRepositoryContributions
      restrictedContributionsCount
      contributionCalendar {
        totalContributions
        weeks {
          contributionDays {
            date
            contributionCount
            weekday
          }
        }
      }
    }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: { field: UPDATED_AT, direction: DESC }) {
      totalCount
      nodes {
        name
        stargazerCount
        isPrivate
        languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
          edges {
            size
            node {
              name
              color
            }
          }
        }
      }
    }
  }
}
`;

function computeStreaks(weeks) {
  const days = weeks.flatMap((w) => w.contributionDays);
  if (days.length === 0) {
    return {
      longest: { count: 0, start: null, end: null, dates: [] },
      current: { count: 0, start: null, end: null },
    };
  }

  let longestCount = 0;
  let longestStart = null;
  let longestEnd = null;
  let longestDates = [];

  let runCount = 0;
  let runStart = null;
  let runDates = [];

  for (const day of days) {
    if (day.contributionCount > 0) {
      if (runCount === 0) runStart = day.date;
      runCount += 1;
      runDates.push(day.date);
      if (runCount >= longestCount) {
        longestCount = runCount;
        longestStart = runStart;
        longestEnd = day.date;
        longestDates = [...runDates];
      }
    } else {
      runCount = 0;
      runStart = null;
      runDates = [];
    }
  }

  // Current streak: walk backwards from last day (allow today to be 0 if yesterday > 0)
  let currentCount = 0;
  let currentEnd = null;
  let currentStart = null;
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) {
    idx -= 1;
  }
  while (idx >= 0 && days[idx].contributionCount > 0) {
    if (currentCount === 0) currentEnd = days[idx].date;
    currentStart = days[idx].date;
    currentCount += 1;
    idx -= 1;
  }

  return {
    longest: {
      count: longestCount,
      start: longestStart,
      end: longestEnd,
      dates: longestDates,
    },
    current: {
      count: currentCount,
      start: currentStart,
      end: currentEnd,
    },
  };
}

function aggregateLanguages(repos) {
  const map = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges ?? []) {
      const name = edge.node.name;
      const existing = map.get(name) ?? { name, color: edge.node.color || "#E1141A", size: 0 };
      existing.size += edge.size;
      map.set(name, existing);
    }
  }
  const sorted = [...map.values()].sort((a, b) => b.size - a.size);
  const total = sorted.reduce((acc, item) => acc + item.size, 0);
  if (total === 0) return [];

  return sorted.map((item) => ({
    name: item.name,
    color: item.color,
    size: item.size,
    percent: Number(((item.size / total) * 100).toFixed(2)),
  }));
}

async function main() {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    console.log("No GITHUB_TOKEN set; skipping GitHub API fetch (cards will use sample data if no cached data exists).");
    process.exit(0);
  }

  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const username = config.username;

  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      "User-Agent": `${username}-profile-cards`,
    },
    body: JSON.stringify({ query: QUERY, variables: { login: username } }),
  });

  if (!res.ok) {
    const text = await res.text();
    throw new Error(`GitHub GraphQL error ${res.status}: ${text}`);
  }

  const payload = await res.json();
  if (payload.errors?.length) {
    throw new Error(`GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user '${username}' not found.`);
  }

  const cc = user.contributionsCollection;
  const calendar = cc.contributionCalendar;
  const repos = user.repositories.nodes ?? [];
  const stars = repos.reduce((sum, r) => sum + (r.stargazerCount || 0), 0);
  const streaks = computeStreaks(calendar.weeks);
  const languages = aggregateLanguages(repos);

  const result = {
    fetchedAt: new Date().toISOString(),
    isSample: false,
    username: user.login,
    stats: {
      commits: cc.totalCommitContributions + (cc.restrictedContributionsCount || 0),
      prs: cc.totalPullRequestContributions,
      issues: cc.totalIssueContributions,
      stars,
      repos: user.repositories.totalCount,
      followers: user.followers.totalCount,
    },
    languages,
    calendar: {
      totalContributions: calendar.totalContributions,
      weeks: calendar.weeks,
    },
    streaks,
  };

  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(result, null, 2) + "\n", "utf8");
  console.log(
    `Fetched GitHub data for @${username}: ${result.calendar.totalContributions} contributions, ` +
      `${result.stats.commits} commits, ${result.stats.repos} repos, ${result.stats.stars} stars, ` +
      `longest streak ${result.streaks.longest.count}d -> ${path.relative(ROOT, OUTPUT_PATH)}`
  );
}

main().catch((err) => {
  console.error("Failed to fetch GitHub data:", err.message);
  process.exit(1);
});
