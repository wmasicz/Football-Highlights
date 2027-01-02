import { api, all, run, addClip } from "./store.mjs";
import { matchesFixture } from "./team-names.mjs";
import {
  belongs,
  channelPath,
  isHighlightTitle,
  publicationMatches,
} from "./match.mjs";
const now = Date.now();
async function youtube(path) {
  const r = await fetch("https://www.youtube.com" + path, {
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) throw Error("YouTube " + r.status);
  return r.text();
}
const discovered = new Map();
if (
  !process.argv.includes("--feeds-only") &&
  !process.argv.includes("--remaining")
) {
  for (const league of [
    "Spanish La Liga",
    "English Premier League",
    "Polish Ekstraklasa",
    "German Bundesliga",
    "Italian Serie A",
    "French Ligue 1",
  ]) {
    try {
      const teams =
        (await api("search_all_teams.php?l=" + encodeURIComponent(league)))
          .teams ?? [];
      for (const team of teams)
        if (team.strYoutube) discovered.set(String(team.idTeam), team);
    } catch (e) {
      if (e.message.includes("429")) break;
    }
  }
}
const due = all(
  `SELECT DISTINCT c.* FROM clubs c JOIN games g ON c.id IN(g.homeId,g.awayId) WHERE g.league!='Primeira Liga' AND c.checked<? ORDER BY c.checked,g.league IN ('Premier League','Bundesliga','Serie A','La Liga','Ligue 1') DESC,g.league='Ekstraklasa' DESC LIMIT 16`,
  now - 30 * 86400000,
);
if (!process.argv.includes("--feeds-only"))
  for (const club of all(
    "SELECT * FROM clubs WHERE checked<?",
    now - 30 * 86400000,
  ).filter((c) => discovered.has(c.id) || due.some((d) => d.id === c.id))) {
    try {
      const team =
        discovered.get(club.id) ??
        (await api("lookupteam.php?id=" + club.id)).teams?.[0];
      if (String(team?.idTeam) !== club.id) continue;
      let channel = channelPath(team.strYoutube);
      if (channel?.startsWith("/"))
        channel = (await youtube(channel)).match(
          /"externalId":"(UC[\w-]{22})"/,
        )?.[1];
      run(
        "UPDATE clubs SET checked=?,channel=COALESCE(?,channel) WHERE id=?",
        now,
        channel ?? null,
        club.id,
      );
      console.log(club.name, channel || "No channel");
    } catch (e) {
      console.warn(club.name, e.message);
      if (e.message.includes("429")) break;
    }
  }
const covered = new Set(
  process.env.ROLLING_SYNC === "1"
    ? (
        await import("../src/catalogue.json", { with: { type: "json" } })
      ).default.map((r) => r.fixtureId)
    : [],
);
let attempts = 0,
  successes = 0;
if (!process.argv.includes("--discover-only"))
  for (const club of all(
    "SELECT c.* FROM clubs c LEFT JOIN feeds f ON f.id=c.id WHERE channel IS NOT NULL AND COALESCE(f.checked,0)<? ORDER BY COALESCE(f.checked,0) LIMIT 250",
    now - 3 * 3600000,
  )) {
    try {
      const games = all(
        "SELECT * FROM games WHERE finished=1 AND league!='Primeira Liga' AND ? IN(homeId,awayId)",
        club.id,
      ).filter((g) => !covered.has(g.id));
      if (!games.length) continue;
      attempts++;
      const xml = await youtube("/feeds/videos.xml?channel_id=" + club.channel);
      if (!xml.includes("<feed")) throw Error("Invalid channel feed");
      successes++;
      for (const entry of xml.split("<entry>").slice(1)) {
        const title = entry.match(/<title>(.*?)<\/title>/)?.[1];
        const id = entry.match(/<yt:videoId>([\w-]{11})</)?.[1];
        const stamp = entry.match(/<published>(.*?)</)?.[1];
        if (!title || !id) continue;
        const hits = games.filter((g) => belongs(g, club.id, title, stamp));
        if (hits.length === 1) addClip(id, hits[0].id, club.channel);
      }
      run("INSERT OR REPLACE INTO feeds VALUES(?,?)", club.id, Date.now());
    } catch (e) {
      console.warn(club.name, e.message);
      if (e.message.includes("429")) break;
    }
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

if (process.env.ROLLING_SYNC === "1" && attempts && !successes) {
  console.warn("::warning::No club feed responded");
  process.exitCode = 1;
}

// Channel feeds can expose new recaps before search indexes them.
if (process.argv.includes("--recent")) {
  const feeds = [
    ["UCBJeMCIeLQos7wacox4hmLQ", ["Serie A"]],
    ["UCTv-XvfzLX3i4IGWAm4sbmA", ["La Liga"]],
    [
      "UCTVB8m2FcbwBsi6DHsGSuVw",
      ["La Liga", "Premier League", "Champions League"],
    ],
  ];
  const targets = all(
    "SELECT * FROM games WHERE finished=1 AND date>=?",
    new Date(Date.now() - 14 * 86400000).toISOString().slice(0, 10),
  ).filter((g) => !covered.has(g.id));
  for (const [channel, leagues] of feeds) {
    const fixtures = targets.filter((g) => leagues.includes(g.league));
    if (!fixtures.length) continue;
    try {
      const xml = await youtube("/feeds/videos.xml?channel_id=" + channel);
      for (const entry of xml.split("<entry>").slice(1)) {
        const id = entry.match(/<yt:videoId>([\w-]{11})</)?.[1];
        const title = entry.match(/<title>(.*?)<\/title>/)?.[1];
        const stamp = Date.parse(entry.match(/<published>(.*?)</)?.[1]);
        if (!id || !title || !isHighlightTitle(title)) continue;
        const hits = fixtures.filter(
          (g) =>
            publicationMatches(g.date, stamp, title) &&
            matchesFixture(g.home + " vs " + g.away, title),
        );
        if (hits.length === 1) addClip(id, hits[0].id, channel);
      }
    } catch (error) {
      console.warn("Broadcaster feed unavailable", channel, error.message);
      if (error.message.includes("429")) break;
    }
  }
}
