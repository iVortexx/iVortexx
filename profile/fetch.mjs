import { mkdir, readFile, writeFile } from "node:fs/promises";

const config = JSON.parse(await readFile("profile/config.json", "utf8"));
const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log("No GITHUB_TOKEN set — skipping fetch, keeping existing/sample data.");
  process.exit(0);
}

const query = `
query($login: String!) {
  user(login: $login) {
    followers { totalCount }
    pullRequests { totalCount }
    issues { totalCount }
    repositories(first: 100, ownerAffiliations: OWNER, isFork: false) {
      totalCount
      nodes {
        stargazerCount
        languages(first: 20) { edges { size node { name } } }
      }
    }
    contributionsCollection {
      totalCommitContributions
      contributionCalendar {
        totalContributions
        weeks { contributionDays { date contributionCount weekday } }
      }
    }
  }
}`;

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify({ query, variables: { login: config.username } }),
});
if (!res.ok) throw new Error(`GitHub GraphQL failed: ${res.status} ${await res.text()}`);
const json = await res.json();
if (json.errors) throw new Error(JSON.stringify(json.errors));
const u = json.data.user;

const langMap = new Map();
let stars = 0;
for (const repo of u.repositories.nodes) {
  stars += repo.stargazerCount;
  for (const e of repo.languages.edges) langMap.set(e.node.name, (langMap.get(e.node.name) || 0) + e.size);
}
const days = u.contributionsCollection.contributionCalendar.weeks
  .flatMap((w) => w.contributionDays)
  .map((d) => ({ date: d.date, count: d.contributionCount, level: d.contributionCount === 0 ? 0 : d.contributionCount < 3 ? 1 : d.contributionCount < 6 ? 2 : d.contributionCount < 10 ? 3 : 4 }))
  .sort((a, b) => a.date.localeCompare(b.date));

let cur = 0, best = { len: 0, start: null, end: null }, runStart = null;
for (const d of days) {
  if (d.count > 0) { if (!cur) runStart = d.date; cur++; if (cur > best.len) best = { len: cur, start: runStart, end: d.date }; }
  else cur = 0;
}
let current = 0;
for (let i = days.length - 1; i >= 0; i--) {
  if (days[i].count > 0) current++;
  else if (i === days.length - 1) continue;
  else break;
}

const data = {
  sample: false,
  fetchedAt: new Date().toISOString(),
  followers: u.followers.totalCount,
  repos: u.repositories.totalCount,
  stars,
  commits: u.contributionsCollection.totalCommitContributions,
  pullRequests: u.pullRequests.totalCount,
  issues: u.issues.totalCount,
  languages: [...langMap.entries()].map(([name, size]) => ({ name, size })).sort((a, b) => b.size - a.size),
  contributions: {
    total: u.contributionsCollection.contributionCalendar.totalContributions,
    days, currentStreak: current,
    longestStreak: best.len, longestStart: best.start, longestEnd: best.end,
  },
};
await mkdir("profile/data", { recursive: true });
await writeFile("profile/data/github.json", JSON.stringify(data, null, 2));
console.log(`Fetched GitHub data for ${config.username}: ${data.contributions.total} contributions, ${data.stars} stars.`);
