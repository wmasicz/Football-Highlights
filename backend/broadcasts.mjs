import { alternateQuery } from "./retry.mjs";
import { readFileSync } from "node:fs";
import { all, run, addClip } from "./store.mjs";
import { supplement } from "./uefa.mjs";
import { normalize } from "../src/search.js";
import { isHighlight, publicationMatches } from "./match.mjs";
import { setTimeout as wait } from "node:timers/promises";
const broadcasters = {
  "Champions League": [
    "Liga Mistrzów skrót",
    "canalplussportpolska",
    "tvp_sport",
    "polsat_sport",
  ],
  "Premier League": [
    "Premier League skrót",
    "canalplussportpolska",
    "monomaxsports",
  ],
  "La Liga": ["LaLiga skrót", "canalplussportpolska", "elevensportsplofficial"],
  "Europa League": ["Liga Europy skrót", "polsat_sport", "tvp_sport"],
  "Conference League": ["Liga Konferencji skrót", "polsat_sport", "tvp_sport"],
  "Ligue 1": [
    "Ligue 1 highlights",
    "ligue1",
    "ligue1international",
    "elevensportsplofficial",
  ],
  Ekstraklasa: [
    "Ekstraklasa skrót",
    "ekstraklasa",
    "ekstraklasatv",
    "canalplussportpolska",
  ],
  Bundesliga: ["Bundesliga highlights", "bundesliga", "elevensportsplofficial"],
  "Serie A": ["Serie A highlights", "seriea", "elevensportsplofficial"],
};
import { matches, matchesFixture } from "./team-names.mjs";
const recent = process.argv.includes("--recent");
const secondary = process.argv.includes("--secondary")
  ? JSON.parse(readFileSync(".local/secondary-search.json", "utf8"))
  : null;
const games =
  secondary?.games ??
  supplement(
    all(
      "SELECT * FROM games WHERE league!='Primeira Liga' AND finished=1 AND season=? ORDER BY date DESC",
      process.argv.slice(2).find((arg) => /^\d{4}-\d{4}$/.test(arg)) ??
        all(
          "SELECT max(season) season FROM games WHERE league!='Primeira Liga' AND finished=1",
        )[0].season,
    ),
  );
const covered = new Set(
  all("SELECT game FROM clips WHERE state='ok'").map((c) => c.game),
);
if (process.env.ROLLING_SYNC === "1") {
  for (const row of JSON.parse(readFileSync("src/catalogue.json", "utf8")))
    covered.add(row.fixtureId);
}
const known = new Set(all("SELECT id FROM clips").map((c) => c.id));
const channels = new Set(
  all("SELECT channel FROM clubs WHERE channel IS NOT NULL").map(
    (c) => c.channel,
  ),
);
const seen = new Set();
async function get(path) {
  await wait(850);
  const r = await fetch("https://www.youtube.com/" + path, {
    signal: AbortSignal.timeout(15000),
  }).catch(async () => {
    await wait(6000);
    return fetch("https://www.youtube.com/" + path, {
      signal: AbortSignal.timeout(15000),
    });
  });
  if (!r.ok) throw Error(String(r.status));
  return r.text();
}
let browser, page;
async function results(q) {
  const path = "results?search_query=" + encodeURIComponent(q);
  if (secondary) {
    // Use the rendered results for the second pass, including dynamically loaded results.
    if (!browser) {
      const { chromium } = await import("playwright-core");
      browser = await chromium.launch({
        channel: process.platform === "linux" ? "chrome" : "msedge",
      });
      page = await browser.newPage();
    }
    await wait(1000);
    const response = await page.goto("https://www.youtube.com/" + path, {
      waitUntil: "domcontentloaded",
      timeout: 20000,
    });
    if (!response?.ok()) throw Error(String(response?.status()));
    return page.evaluate(() => window.ytInitialData);
  }
  const t = await get(path);
  if (!t.includes("var ytInitialData = "))
    throw Error("No search results page");
  return JSON.parse(t.split("var ytInitialData = ")[1].split(";</script>")[0]);
}
async function search(q, league) {
  const data = await results(q);
  const rows =
    data.contents.twoColumnSearchResultsRenderer.primaryContents.sectionListRenderer.contents.flatMap(
      (s) => s.itemSectionRenderer?.contents ?? [],
    );
  for (const { videoRenderer: v } of rows) {
    if (!v || known.has(v.videoId) || seen.has(v.videoId)) continue;
    const ch = v.ownerText?.runs[0]?.navigationEndpoint?.browseEndpoint;
    const handle = ch?.canonicalBaseUrl?.slice(2).toLowerCase();
    const official =
      channels.has(ch?.browseId) || broadcasters[league].includes(handle);
    const verified = v.ownerBadges?.some(
      (b) => b.metadataBadgeRenderer?.style === "BADGE_STYLE_TYPE_VERIFIED",
    );
    if (!official && !verified) continue;
    const title = v.title.runs.map((r) => r.text).join("");
    const duration = v.lengthText?.simpleText
      ?.split(":")
      .reduce((n, s) => n * 60 + Number(s), 0);
    if (!isHighlight(title, duration)) continue;
    const hits = games.filter(
      (g) =>
        g.league === league &&
        !covered.has(g.id) &&
        matchesFixture(g.home + " vs " + g.away, title),
    );
    if (!hits.length) continue;
    const owner = " " + normalize(v.ownerText.runs[0].text) + " ";
    if (
      !official &&
      !hits.some((g) => matches(g.home, owner) || matches(g.away, owner))
    )
      continue;
    seen.add(v.videoId);
    const page = await get("watch?v=" + v.videoId);
    const stamp = Date.parse(page.match(/"publishDate":"([^"]+)"/)?.[1]);
    const valid = hits.filter((g) => publicationMatches(g.date, stamp, title));
    if (valid.length !== 1 || page.includes('"playableInEmbed":false'))
      continue;
    const g = valid[0];
    if (secondary || g.id.startsWith("uefa-"))
      run(
        "INSERT OR IGNORE INTO games VALUES(?,?,?,?,?,?,?,?,?,1)",
        g.id,
        g.league,
        g.season,
        g.round,
        g.date,
        g.home,
        g.away,
        null,
        null,
      );
    addClip(v.videoId, g.id, ch.browseId);
    known.add(v.videoId);
    console.log(g.league, g.date, g.home, g.away, v.videoId, title);
  }
}
const extra = {
  "Ligue 1": "résumé Ligue 1",
  "La Liga": "highlights laliga",
  "Premier League": "skrót meczu canal plus",
  "Conference League": "highlights conference league",
  "Europa League": "highlights europa league",
  "Champions League": "skrót meczu canal plus",
};
const lists = Object.entries(broadcasters).map(([league, [query]]) => {
  if (process.argv.includes("--clubs")) {
    query = extra[league];
    if (!query) return [];
  }
  const missing = games.filter(
    (g) => g.league === league && !covered.has(g.id),
  );
  if (secondary)
    return missing.flatMap((g) =>
      [secondary.slot, secondary.slot + 1].map((slot) => [
        alternateQuery(g, slot),
        league,
      ]),
    );
  if (process.argv.includes("--international")) {
    if (
      ![
        "Conference League",
        "Europa League",
        "Champions League",
        "Premier League",
        "La Liga",
        "Ligue 1",
      ].includes(league)
    )
      return [];
    const term = {
      "Conference League": "skrót",
      "Europa League": "skrót",
      "Champions League": "highlights",
      "Premier League": "highlights",
      "La Liga": "resumen",
      "Ligue 1": "résumé",
    }[league];
    return missing.map((g) => [
      g.home +
        " " +
        g.away +
        " " +
        term +
        " " +
        g.season.slice(0, 4) +
        "/" +
        g.season.slice(-2),
      league,
    ]);
  }
  if (process.argv.includes("--local")) {
    const phrase = {
      "Ligue 1": "le résumé du match",
      "La Liga": "resumen jornada 26/27",
      "Premier League": "extended highlights premier league",
      "Champions League": "UEFA Champions League highlights 26/27",
      "Conference League": "skrót Liga Konferencji Polsat Sport",
      "Europa League": "skrót Liga Europy Polsat Sport",
    }[league];
    if (!phrase) return [];
    const teams = new Set(
      missing
        .filter(
          (g) =>
            !league.endsWith("League") ||
            g.date >= g.season.slice(0, 4) + "-09-01",
        )
        .flatMap((g) => [g.home, g.away]),
    );
    return [...teams].map((team) => [
      team + " " + phrase + " after:" + games[0].season.slice(0, 4) + "-07-01",
      league,
    ]);
  }
  if (recent || process.argv.includes("--pairs")) {
    const term =
      {
        "Ligue 1": "résumé",
        "La Liga": "skrót meczu",
        "Premier League": "skrót meczu",
        "Champions League": "skrót meczu",
        Ekstraklasa: "skrót",
      }[league] ?? "highlights";
    return missing
      .filter(
        (g) => !recent || Date.parse(g.date) >= Date.now() - 14 * 86400000,
      )
      .filter(
        (g) =>
          process.env.ROLLING_SYNC === "1" ||
          !all("SELECT id FROM clips WHERE game=? AND state='ok'", g.id).length,
      )
      .flatMap((g) => {
        const terms = recent ? [...new Set(["highlights", term])] : [term];
        const from = new Date(Date.parse(g.date) - 86400000)
          .toISOString()
          .slice(0, 10);
        const until = new Date(Date.parse(g.date) + 5 * 86400000)
          .toISOString()
          .slice(0, 10);
        return terms.map((word) => [
          g.home +
            " " +
            g.away +
            " " +
            word +
            " after:" +
            from +
            " before:" +
            until,
          league,
        ]);
      });
  }
  if (
    process.argv.includes("--clubs") &&
    league.includes("League") &&
    league !== "Premier League"
  )
    return [
      ...new Set(
        missing
          .filter((g) => g.date >= g.season.slice(0, 4) + "-09-01")
          .map((g) => g.home),
      ),
    ].map((team) => [
      team + " " + query + " after:" + games[0].season.slice(0, 4) + "-09-01",
      league,
    ]);
  return [...new Set(missing.map((g) => g.home))].map((team) => [
    team + " " + query + " after:" + games[0].season.slice(0, 4) + "-07-01",
    league,
  ]);
});
run(
  "CREATE TABLE IF NOT EXISTS searches(query TEXT PRIMARY KEY,stamp INTEGER)",
);
let errors = 0;
try {
  outer: while (lists.some((l) => l.length))
    for (const list of lists) {
      if (!list.length) continue;
      const [q, l] = list.shift();
      try {
        if (
          all(
            "SELECT 1 FROM searches WHERE query=? AND stamp>?",
            q,
            Date.now() - (recent ? 4 * 3600000 : 86400000),
          ).length
        )
          continue;
        await search(q, l);
        run("INSERT OR REPLACE INTO searches VALUES(?,?)", q, Date.now());
        errors = 0;
      } catch (e) {
        console.warn(q, e.message);
        if (e.message === "429" || ++errors >= 4) {
          process.exitCode = e.message === "429" ? 2 : 1;
          break outer;
        }
      }
    }
} finally {
  await browser?.close();
}
