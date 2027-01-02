import { stampAdditions } from "./added.mjs";
import { planRetries, resolveClips } from "./retry.mjs";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { appendVerified } from "./append.mjs";
import { saveBacklog } from "./waiting.mjs";

// Run in a fresh checkout. Never use a developer's persistent SQLite database.
if (existsSync(".local/football.sqlite"))
  throw Error("Use a fresh checkout for rolling sync");
process.env.ROLLING_SYNC = "1";
const { all } = await import("./store.mjs");
const { refreshUEFA, supplement } = await import("./uefa.mjs");
const { verifyClips } = await import("./verify.mjs");
const path = "src/catalogue.json";
const previous = JSON.parse(readFileSync(path, "utf8"));
const backlog = JSON.parse(readFileSync("src/awaiting.json", "utf8"));
const warnings = [];
function stage(name, ...args) {
  const result = spawnSync(
    process.execPath,
    ["backend/" + name + ".mjs", ...args],
    { stdio: "inherit", timeout: 720000 },
  );
  if (result.status !== 0) {
    warnings.push(name);
    console.warn("::warning::Incomplete stage " + name);
  }
  return result.status;
}
const now = new Date();
await refreshUEFA(now.getFullYear() + Number(now.getMonth() >= 6));
stage("fixtures", ...process.argv.slice(2));
const games = all("SELECT * FROM games WHERE finished=1 ORDER BY date DESC");
if (
  !games.length &&
  !all(
    "SELECT 1 FROM cache WHERE path LIKE 'eventsround%' AND length(data)>100",
  ).length
) {
  if (!backlog.length) throw Error("No usable round responses");
  console.warn(
    "::warning::Using stored fixtures while round data is unavailable",
  );
  warnings.push("round data");
}
const { pending, active, slot } = planRetries(
  supplement([...games]),
  backlog,
  previous,
  now.getTime(),
);
stage("handles");
stage("channels", "--feeds-only", "--recent");
const searchStatus = stage("broadcasts", "--recent");
const { additions, checked } = await resolveClips(
  active,
  () => all("SELECT id,game FROM clips"),
  verifyClips,
  (remaining) => {
    if (searchStatus === 2 || searchStatus === null) return;
    writeFileSync(
      ".local/secondary-search.json",
      JSON.stringify({ games: remaining, slot }),
    );
    stage("broadcasts", "--secondary");
  },
);
const next = stampAdditions(previous, appendVerified(previous, additions));
saveBacklog(pending, next);
if (checked && !additions.length) {
  console.warn("::warning::No candidate passed playback and metadata checks");
  if (checked >= 3) warnings.push("playback");
}
const published = new Set(next.map((row) => row.fixtureId));
const waiting = pending.filter((g) => !published.has(g.id));
const summary = [
  now.toISOString(),
  games.length + " recent fixtures",
  waiting.length + " awaiting highlights",
  checked + " candidates",
  next.length - previous.length + " added",
  "Incomplete stages: " + (warnings.join(", ") || "none"),
].join(" | ");
console.log(summary);
if (process.env.GITHUB_STEP_SUMMARY) {
  const lines = waiting.map((g) =>
    [g.date, g.league, g.home + " vs " + g.away]
      .join(" | ")
      .replace(/[^\p{L}\p{N} .|'-]/gu, " "),
  );
  writeFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    [
      summary,
      "",
      "### Waiting for verified highlights",
      "",
      ...lines.map((line) => "    " + line),
      "",
    ].join("\n"),
  );
}

if (next.length > previous.length)
  writeFileSync(path, JSON.stringify(next, null, 2) + "\n");
if (warnings.length) writeFileSync(".local/incomplete", warnings.join(", "));
