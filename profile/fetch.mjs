import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const CONFIG_PATH = path.join(ROOT, 'profile', 'config.json');
const DATA_DIR = path.join(ROOT, 'profile', 'data');
const OUT_PATH = path.join(DATA_DIR, 'github.json');

const config = JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8'));
const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || '';

if (!token) {
  console.log('No GITHUB_TOKEN provided — skipping GitHub API fetch (render.mjs will use sample data).');
  process.exit(0);
}

const query = `
query($login: String!, $from: DateTime!, $to: DateTime!) {
  user(login: $login) {
    login
    name
    followers { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false, orderBy: {field: STARGAZERS, direction: DESC}) {
      totalCount
      nodes {
        name
        stargazerCount
        isPrivate
        languages(first: 10, orderBy: {field: SIZE, direction: DESC}) {
          edges {
            size
            node { name color }
          }
        }
      }
    }
    contributionsCollection(from: $from, to: $to) {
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
            weekday
            contributionCount
            contributionLevel
          }
        }
      }
    }
  }
}
`;

function computeStreaks(days) {
  let longest = 0;
  let longestStart = null;
  let longestEnd = null;
  let run = 0;
  let runStart = null;

  for (const d of days) {
    if (d.contributionCount > 0) {
      if (run === 0) runStart = d.date;
      run += 1;
      if (run >= longest) {
        longest = run;
        longestStart = runStart;
        longestEnd = d.date;
      }
    } else {
      run = 0;
      runStart = null;
    }
  }

  // Current streak: walk backwards from today (skipping today only if 0 while yesterday > 0)
  let current = 0;
  let curStart = null;
  let curEnd = null;
  if (days.length > 0) {
    let idx = days.length - 1;
    if (days[idx].contributionCount === 0 && idx > 0 && days[idx - 1].contributionCount > 0) {
      idx -= 1;
    }
    while (idx >= 0 && days[idx].contributionCount > 0) {
      if (current === 0) curEnd = days[idx].date;
      curStart = days[idx].date;
      current += 1;
      idx -= 1;
    }
  }

  return {
    current: { count: current, start: curStart, end: curEnd },
    longest: { count: longest, start: longestStart, end: longestEnd }
  };
}

async function main() {
  const to = new Date();
  const from = new Date(to);
  from.setUTCFullYear(from.getUTCFullYear() - 1);

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'phiphaicc-profile-cards'
    },
    body: JSON.stringify({
      query,
      variables: {
        login: config.username,
        from: from.toISOString(),
        to: to.toISOString()
      }
    })
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`GitHub GraphQL HTTP ${res.status}: ${body}`);
  }

  const payload = await res.json();
  if (payload.errors) {
    throw new Error(`GitHub GraphQL errors: ${JSON.stringify(payload.errors)}`);
  }

  const user = payload.data?.user;
  if (!user) {
    throw new Error(`GitHub user '${config.username}' not found.`);
  }

  const repos = user.repositories.nodes || [];
  const totalStars = repos.reduce((acc, r) => acc + (r.stargazerCount || 0), 0);

  const langTotals = new Map();
  for (const repo of repos) {
    for (const edge of repo.languages?.edges || []) {
      const name = edge.node?.name;
      if (!name) continue;
      langTotals.set(name, (langTotals.get(name) || 0) + (edge.size || 0));
    }
  }

  const totalLangBytes = Array.from(langTotals.values()).reduce((a, b) => a + b, 0);
  const languages = Array.from(langTotals.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([name, size]) => ({
      name,
      size,
      percent: totalLangBytes > 0 ? Number(((size / totalLangBytes) * 100).toFixed(1)) : 0
    }));

  const cc = user.contributionsCollection;
  const weeks = cc.contributionCalendar.weeks || [];
  const allDays = weeks.flatMap((w) => w.contributionDays || []);
  const streaks = computeStreaks(allDays);

  const data = {
    fetchedAt: new Date().toISOString(),
    username: user.login,
    followers: user.followers.totalCount,
    stats: {
      commits: cc.totalCommitContributions + (cc.restrictedContributionsCount || 0),
      prs: cc.totalPullRequestContributions,
      issues: cc.totalIssueContributions,
      stars: totalStars,
      repos: user.repositories.totalCount
    },
    languages,
    calendar: {
      totalContributions: cc.contributionCalendar.totalContributions,
      weeks
    },
    streaks
  };

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(data, null, 2));
  console.log(`Saved GitHub stats for ${user.login} to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
