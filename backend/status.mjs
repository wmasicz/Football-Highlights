const base =
  "https://api.github.com/repos/wmasicz/Football-Highlights/actions/workflows/highlights.yml";
const site = "https://wmasicz.github.io/Football-Highlights/beta/";
async function read(url) {
  const request = new URL(url);
  request.searchParams.set("checked", String(Date.now()));
  const response = await fetch(request, {
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw Error(url + " returned HTTP " + response.status);
  return response;
}
const [{ workflow_runs: runs }, workflow, page] = await Promise.all([
  read(base + "/runs?per_page=20").then((r) => r.json()),
  read(base).then((r) => r.json()),
  read(site).then((r) => r.text()),
]);
const latest = runs[0];
const completed = runs.find((r) => r.status === "completed");
const success = runs.find((r) => r.conclusion === "success");
console.log("Schedule", workflow.state);
console.log(
  "Latest run",
  latest?.created_at,
  latest?.conclusion ?? latest?.status,
  latest?.html_url,
);
console.log(
  "Last successful run",
  success?.updated_at ?? "none in the latest 20 runs",
);
const bundle = page.match(/src="\.\/(assets\/index-[\w-]+\.js)"/)?.[1];
if (!bundle) throw Error("Beta script missing");
const js = await (await read(site + bundle)).text();
if (!js.includes("Premier League")) throw Error("Unexpected beta bundle");
console.log("Live beta", site + bundle);
const { fetchFeed } = await import("../src/live.js");
const feed = await fetchFeed(null, async (path) =>
  (await read(site + "data/" + path)).json(),
);
console.log("Live catalogue", feed.version, feed.matches.length, "highlights");
if (
  workflow.state !== "active" ||
  !success ||
  Date.now() - Date.parse(success.updated_at) > 9 * 3600000 ||
  completed?.conclusion !== "success"
)
  process.exitCode = 1;
