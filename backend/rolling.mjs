import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { appendVerified } from "./append.mjs";
import { saveWaiting } from "./waiting.mjs";

// Run in a fresh checkout. Never use a developer's persistent SQLite database.
if (existsSync(".local/football.sqlite"))
  throw Error("Use a fresh checkout for rolling sync");
process.env.ROLLING_SYNC = "1";
const { all } = await import("./store.mjs");
const { refreshUEFA, supplement } = await import("./uefa.mjs");
const { verifyClips } = await import("./verify.mjs");
const path = "src/catalogue.json";
const previous = JSON.parse(readFileSync(path, "utf8"));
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
)
  throw Error("No usable round responses");
const known = new Set(previous.map((x) => x.fixtureId));
stage("handles");
stage("channels", "--feeds-only", "--recent");
stage("broadcasts", "--recent");
const missing = supplement([...games]).filter(
  (g) => !known.has(g.id) && Date.parse(g.date) >= Date.now() - 14 * 86400000,
);
const byGame = new Map(missing.map((g) => [g.id, g]));
const candidates = all("SELECT id,game FROM clips").filter((c) =>
  byGame.has(c.game),
);
const queue = candidates.map(({ id, game }) => {
  const g = byGame.get(game);
  return [g.league, g.home + " vs " + g.away, id, g.date];
});
const verified = queue.length ? await verifyClips(queue, () => {}) : [];
const additions = verified.map((row) => {
  const g = byGame.get(candidates.find((c) => c.id === row.id).game);
  return { ...row, fixtureId: g.id, season: g.season, round: g.round };
});
const next = appendVerified(previous, additions);
saveWaiting(missing, next);
if (queue.length && !verified.length) {
  console.warn("::warning::No candidate passed playback and metadata checks");
  if (queue.length >= 3) warnings.push("playback");
}
const published = new Set(next.map((row) => row.fixtureId));
const waiting = missing.filter((g) => !published.has(g.id));
const summary = [
  now.toISOString(),
  games.length + " recent fixtures",
  waiting.length + " awaiting highlights",
  queue.length + " candidates",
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
