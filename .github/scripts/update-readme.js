// Rebuilds the "Projects" section of README.md from the user's public GitHub repos.
const fs = require("fs");

const USER = process.env.GH_USER;
const TOKEN = process.env.GH_TOKEN;
const MAX_PROJECTS = 8;
const START = "<!-- PROJECTS:START -->";
const END = "<!-- PROJECTS:END -->";

async function main() {
  const res = await fetch(
    `https://api.github.com/users/${USER}/repos?per_page=100&sort=pushed&type=owner`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        ...(TOKEN ? { Authorization: `Bearer ${TOKEN}` } : {}),
      },
    }
  );
  if (!res.ok) throw new Error(`GitHub API error: ${res.status}`);
  const repos = await res.json();

  const projects = repos
    .filter((r) => !r.fork && !r.archived && r.name.toLowerCase() !== USER.toLowerCase())
    .filter((r) => !(r.topics || []).includes("hide-from-profile"))
    .sort((a, b) => new Date(b.pushed_at) - new Date(a.pushed_at))
    .slice(0, MAX_PROJECTS);

  const clean = (s) => (s || "No description yet.").replace(/\|/g, "\\|").replace(/\s+/g, " ").trim();

  const rows = projects.map((r) => {
    const name = `[**${r.name}**](${r.html_url})`;
    const stack = r.language || "-";
    const stars = r.stargazers_count > 0 ? ` (${r.stargazers_count} stars)` : "";
    return `| ${name}${stars} | ${clean(r.description)} | ${stack} |`;
  });

  const table = projects.length
    ? ["| Project | Description | Language |", "| --- | --- | --- |", ...rows].join("\n")
    : "_Projects will appear here automatically._";

  const readme = fs.readFileSync("README.md", "utf8");
  const pattern = new RegExp(`${START}[\\s\\S]*?${END}`);
  if (!pattern.test(readme)) throw new Error("Project markers not found in README.md");

  fs.writeFileSync("README.md", readme.replace(pattern, `${START}\n${table}\n${END}`));
  console.log(`Updated with ${projects.length} projects.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
