import test from "node:test";
import assert from "node:assert/strict";
import { day, recent } from "./src/feed.js";
import { clubEmbed } from "./backend/club-embeds.mjs";
import { ligue1Embed } from "./backend/ligue1.mjs";
test("Ligue 1 highlights require the reviewed fixture and yield to verified clips", () => {
  const game = {
    league: "Ligue 1",
    id: "2489561",
    date: "2026-11-28",
    home: "Angers",
    away: "Lens",
  };
  assert.equal(
    ligue1Embed(game).embed,
    "https://ligue1.com/en/videos/l1_video_content_MH2640658",
  );
  for (const change of [
    { video: "verified" },
    { id: "other" },
    { date: "2025-11-28" },
    { league: "Cup" },
    { home: "Lens" },
    { away: "Troyes" },
  ]) {
    assert.equal(ligue1Embed({ ...game, ...change }), null);
  }
});
test("Forest player only covers the reviewed match until a verified clip exists", () => {
  const game = {
    id: "2494171",
    date: "2026-12-30",
    home: "Newcastle United",
    away: "Nottingham Forest",
  };
  const url = new URL(clubEmbed(game).embed);
  assert.equal(url.origin, "https://www.facebook.com");
  assert.equal(
    url.searchParams.get("href"),
    "https://www.facebook.com/reel/1118807987837652/",
  );
  assert.equal(clubEmbed({ ...game, date: "2025-12-30" }), null);
  assert.equal(clubEmbed({ ...game, video: "available" }), null);
});
test("local calendar crosses year", () =>
  assert.equal(day(1, new Date(2026, 0, 1)), "2025-12-31"));
test("only YouTube IDs enter player", () => {
  assert.equal(
    recent({ strVideo: "https://evil.example/watch?v=abcdefghijk" }),
    undefined,
  );
  assert.equal(
    recent({ strVideo: "https://youtu.be/abcdefghijk" }).videos[0].src,
    "https://www.youtube.com/embed/abcdefghijk",
  );
});
import { leagueName, leagues } from "./src/leagues.js";
test("Nine target competitions are accepted", () => {
  assert.deepEqual(
    [
      "English Premier League",
      "Spanish La Liga",
      "German Bundesliga",
      "Italian Serie A",
      "French Ligue 1",
      "Polish Ekstraklasa",
      "UEFA Champions League",
      "UEFA Europa League",
      "UEFA Conference League",
    ].map(leagueName),
    leagues,
  );
  for (const name of [
    "Primeira Liga",
    "Portuguese Primeira Liga",
    "Eredivisie",
    "Brazilian Serie A",
    "French Ligue 2",
    "English Championship",
  ])
    assert.equal(leagueName(name), undefined);
});
import { catalogue } from "./src/leagues.js";
test("Duplicate fixtures and non-target leagues are excluded", () => {
  const match = {
    id: "one",
    league: "Spanish La Liga",
    title: "A vs B",
    date: "2026-12-01",
  };
  const result = catalogue([
    match,
    { ...match, id: "two" },
    { ...match, id: "three", league: "Eredivisie" },
    { ...match, id: "four", date: "2026-12-20" },
  ]);
  assert.deepEqual(
    result.map((m) => m.id),
    ["four", "one"],
  );
});

import { belongs, channelPath } from "./backend/match.mjs";
test("Only YouTube club URLs are resolved", () => {
  assert.equal(channelPath("www.youtube.com/@FCBarcelona"), "/@FCBarcelona");
  assert.equal(channelPath("https://fake.youtube.com/@FCBarcelona"), undefined);
});
test("Club feed matches must include an opponent and be near kickoff", () => {
  const game = {
    home: "Rayo Vallecano",
    homeId: "a",
    away: "Málaga",
    date: "2026-12-20",
  };
  assert(belongs(game, "a", "RESUMEN: Rayo vs Malaga", "2026-12-21"));
  assert(!belongs(game, "a", "Highlights: Malaga vs Rayo", "2026-11-20"));
  assert(!belongs(game, "a", "Highlights: women vs Malaga", "2026-12-20"));
  assert(!belongs(game, "a", "Highlights: Rayo vs Valencia", "2026-12-20"));
});
import { fixtureMatches } from "./src/search.js";
test("Team names, aliases, accents and two-team queries", () => {
  for (const [fixture, q] of [
    ["Śląsk Wrocław vs Wisła Płock", "slask"],
    ["Manchester United vs Arsenal", "man utd"],
    ["Borussia Dortmund vs Bayern Munich", "bvb"],
    ["Paris Saint-Germain vs Lyon", "PSG"],
    ["Barcelona vs Real Madrid", "real barca"],
    ["Barcelona vs Real Madrid", "barcelona real"],
  ])
    assert(fixtureMatches(fixture, q));
  assert(!fixtureMatches("Barcelona vs Valencia", "real barca"));
});

test("Only clips are published, without a 20-match cap", () => {
  const games = Array.from({ length: 40 }, (_, i) => ({
    fixtureId: String(i),
    league: "Premier League",
    title: "Home vs Team " + i,
    date: "2026-10-10",
    id: i < 30 ? "video" + i : null,
  }));
  const result = catalogue(games);
  assert.equal(result.length, 30);
  assert(result.every((m) => m.id));
});
import { seasonRounds, retryRound } from "./backend/rounds.mjs";
import { reviewedLabel } from "./backend/verify.mjs";
test("Older missing rounds rotate after a day, skipping the current pair", () => {
  const missing = [
    { round: "5", stamp: 0 },
    { round: "3", stamp: 100 },
    { round: "1", stamp: 10 },
  ];
  assert.equal(retryRound([5, 4, 3, 2, 1], missing, 90000000), "1");
  assert.equal(retryRound([5, 4, 3, 2, 1], missing, 80000000), undefined);
});
test("Only a reviewed fixture can use its club's unlabeled short recap", () => {
  const clip = { title: "AFC Bournemouth 0-2 Hull City", duration: 127 };
  const title = "Bournemouth vs Hull City";
  assert(
    isHighlight(reviewedLabel("AxuvzuP3k_E", "2026-12-05", title, clip), 127),
  );
  assert.equal(
    reviewedLabel("AxuvzuP3k_E", "2026-12-06", title, clip),
    clip.title,
  );
  assert.equal(
    reviewedLabel("AxuvzuP3k_E", "2026-12-05", title, {
      ...clip,
      duration: 5400,
    }),
    clip.title,
  );
});
test("Club titles in Catalan and Serbian", () => {
  assert(isHighlight("RESUM J1 Espanyol 3-0 Levante", 176));
  assert(!isHighlight("RESUM J1 Espanyol 3-0 Levante FULL MATCH", 176));
  assert(
    matchesFixture("Valencia vs Espanyol", "VALENCIA CF ANTE EL RCDESPANYOL"),
  );
  assert(
    matchesFixture(
      "Crvena Zvezda vs FC Copenhagen",
      "Црвена звезда - Копенхаген 2:2",
    ),
  );
});
test("A postponed fixture does not hide earlier or subsequent rounds", () => {
  const rounds = seasonRounds("4422", "4", 17);
  assert.deepEqual(rounds.slice(0, 3), [17, 4, 18]);
  assert.deepEqual(
    rounds.sort((a, b) => a - b),
    Array.from({ length: 18 }, (_, i) => i + 1),
  );
  assert.equal(seasonRounds("4328", "38", 37).length, 38);
  assert.deepEqual(seasonRounds("5071", "6", 5), [6, 5, 4, 3, 2, 1]);
});

import { isHighlight } from "./backend/match.mjs";
test("Reject replays, long recordings, live streams and unrelated clips", () => {
  assert(isHighlight("Match Highlights", 420));
  assert(isHighlight("SKRO\u0301T", 210));
  assert(!isHighlight("Full match and highlights", 600));
  assert(!isHighlight("Highlights", 5400));
  assert(!isHighlight("Highlights", Infinity));
  assert(!isHighlight("Press conference", 240));
});

import { matchesFixture } from "./backend/team-names.mjs";
test("Japanese short highlights match both clubs and exclude unrelated videos", () => {
  for (const [fixture, teams] of [
    ["Brighton and Hove Albion vs Everton", "ブライトン v エヴァートン"],
    ["Everton vs Fulham", "エヴァートン v フラム"],
    ["Coventry City vs Fulham", "コヴェントリー v フラム"],
    ["Coventry City vs Newcastle United", "コヴェントリー v ニューカッスル"],
    [
      "Coventry City vs Brighton and Hove Albion",
      "コヴェントリー v ブライトン",
    ],
    [
      "Brighton and Hove Albion vs Aston Villa",
      "ブライトン v アストン・ヴィラ",
    ],
  ]) {
    const title = `【${teams}｜ショートハイライト】プレミアリーグ2026/27`;
    assert(matchesFixture(fixture, title));
    assert(isHighlight(title, 180));
    assert(!isHighlight(teams, 180));
    assert(!matchesFixture("Fulham vs Newcastle United", title));
  }
});
test("Arabic recaps require the right teams and exclude replays and simulations", () => {
  const title =
    "ملخص مباراة برايتون آند هوف ألبيون وإيفرتون | الدوري الإنجليزي الممتاز - الجولة 15";
  assert(isHighlight(title, 180));
  assert(matchesFixture("Brighton and Hove Albion vs Everton", title));
  assert(!matchesFixture("Brighton and Hove Albion vs Aston Villa", title));
  assert(
    matchesFixture("Coventry City vs Fulham", "ملخص المباراة كوفنتري - فولهام"),
  );
  assert(!isHighlight(title + " المباراة كاملة", 180));
  assert(!isHighlight("محاكاة " + title, 180));
});
test("Thai highlights must identify both clubs", () => {
  const title =
    "[Highlights] Premier League 2026/27 : น็อตติ้งแฮม ฟอเรสต์ vs โคเวนทรี ซิตี้ (19-09-69)";
  assert.ok(matchesFixture("Nottingham Forest vs Coventry City", title));
  assert.ok(!matchesFixture("Nottingham Forest vs Fulham", title));
});
test("Correct highlight title must identify both clubs", () => {
  assert(
    matchesFixture(
      "Hamburg vs Borussia Mönchengladbach",
      "Hamburger SV - Borussia M'Gladbach | Highlights",
    ),
  );
  assert(
    !matchesFixture(
      "Paderborn vs Elversberg",
      "Stuttgart - Union Berlin | Highlights",
    ),
  );
  assert(
    !matchesFixture(
      "Chelsea vs Brighton and Hove Albion",
      "Chelsea 6-4 WSW | Highlights",
    ),
  );
});

import { descriptionConfirms } from "./backend/verify.mjs";
test("A club description must introduce the actual match highlights", () => {
  const game = "Tottenham Hotspur vs Bournemouth";
  assert(
    descriptionConfirms(
      game,
      "Watch highlights from Spurs win against Bournemouth",
    ),
  );
  assert(
    !descriptionConfirms(
      game,
      "Subscribe for highlights from Spurs against Bournemouth",
    ),
  );
  assert(!descriptionConfirms(game, "Highlights as Spurs win against Chelsea"));
});

import { includeUEFA } from "./backend/uefa.mjs";
test("UEFA qualifiers require a Polish participant regardless of home advantage", () => {
  assert.equal(includeUEFA({ qualifying: true, polish: false }), false);
  assert.equal(includeUEFA({ qualifying: true, polish: true }), true);
  assert.equal(includeUEFA({ qualifying: false, polish: false }), true);
});

import { vsportsClip } from "./backend/vsports.mjs";
test("VSPORTS requires a verified standalone recap for the right match", () => {
  const game = {
    league: "Primeira Liga",
    round: "1",
    home: "Porto",
    away: "Alverca",
  };
  const url =
    "https://vsports.pt/vsports/embd/liga-portugal-betclic-1-j-resumo-fc-porto-2-0-alverca-128333?autostart=false";
  const image =
    "https://vsports-images.ams3.cdn.digitaloceanspaces.com/images/thumbnails/video/vsports/liga/2627/128333_1.jpeg";
  assert.equal(vsportsClip(game, url, image, 250).id, "vsports-128333");
  assert(!vsportsClip({ ...game, away: "Benfica" }, url, image, 250));
  assert(!vsportsClip({ ...game, round: "2" }, url, image, 250));
  assert(!vsportsClip(game, url.replace("resumo", "golo"), image, 250));
  assert(!vsportsClip(game, url, image, NaN));
  assert(!vsportsClip(game, url, image, 5400));
});

test("Regional club highlights must describe the right match", () => {
  assert(isHighlight("Sažetak | Midtjylland 0:0 Hajduk", 118));
  assert(isHighlight("SESTŘIH: Bournemouth vs. FC Viktoria Plzeň", 210));
  assert(!isHighlight("Liga Next Gen | Resumo Moreirense - Braga", 210));
  const title = "Црвена звезда - Трабзонспор 2:1, најбољи моменти";
  assert(isHighlight(title, 118));
  assert(matchesFixture("Crvena Zvezda vs Trabzonspor", title));
  assert(!matchesFixture("Crvena Zvezda vs Gent", title));
});

import { publicationMatches } from "./backend/match.mjs";
test("Delayed match highlights require a matching date in the title", () => {
  const stamp = Date.parse("2026-12-14T16:30:00Z");
  assert(publicationMatches("2026-12-10", stamp, "FC Twente (10-12-2026)"));
  assert(publicationMatches("2026-12-10", stamp, "Highlights | 2026.12.10"));
  assert(!publicationMatches("2026-12-10", stamp, "FC Twente highlights"));
  assert(!publicationMatches("2026-12-13", stamp, "FC Twente (10-12-2026)"));
});
import { forOrigin, pagesOrigin } from "./src/playback.js";
test("Domain-specific clips only appear where they were confirmed", () => {
  const pageClip = { id: "f6J5uTffqso" };
  const shared = { id: "qp9QJqYmfYU" };
  const rows = [pageClip, shared];
  assert.deepEqual(forOrigin(rows, pagesOrigin), rows);
  assert.deepEqual(forOrigin(rows, "http://localhost:5173"), [shared]);
  const [backup] = forOrigin(
    [{ ...pageClip, alternatives: [shared.id] }],
    "http://localhost:5173",
  );
  assert.equal(backup.id, shared.id);
  assert.deepEqual(backup.alternatives, []);
});
test("Slovak match recaps are supported but full replays are excluded", () => {
  assert(isHighlight("Zostrih | GKS Katowice - MSK Zilina", 262));
  assert(!isHighlight("Zostrih | GKS Katowice - MSK Zilina", 5400));
});

import { appendVerified } from "./backend/append.mjs";
test("rolling sync keeps reviewed clips and only adds new fixtures once", () => {
  const match = {
    fixtureId: "1",
    league: "Premier League",
    title: "A vs B",
    date: "2027-01-02",
    id: "12345678901",
    alternatives: ["abcdefghijk"],
  };
  const added = {
    ...match,
    fixtureId: "2",
    title: "B vs A",
    id: "ABCDEFGHIJK",
  };
  assert.deepEqual(appendVerified([match], []), [match]);
  assert.deepEqual(
    appendVerified(
      [match],
      [
        { ...added, fixtureId: "1" },
        { ...added, id: "abcdefghijk" },
        added,
        added,
      ],
    ),
    [match, added],
  );
  assert.deepEqual(appendVerified([match, added], [added]), [match, added]);
});

import { rollingRounds } from "./backend/rounds.mjs";
test("scheduled updates follow the current season despite a postponed result", () => {
  const latest = { strSeason: "2026-2027", intRound: "4" };
  const previous = ["17", "19"].map((round) => ({
    league: "Premier League",
    season: latest.strSeason,
    date: "2026-12-30",
    round,
  }));
  previous.push({ ...previous[0], season: "2025-2026", round: "38" });
  const rounds = rollingRounds(
    "4328",
    "Premier League",
    latest,
    previous,
    Date.parse("2027-01-02"),
  );
  assert.deepEqual(rounds, [19, 4, 20, 18, 17]);
});

import { DatabaseSync } from "node:sqlite";
import { scheduler } from "./backend/scheduler.mjs";
test("local workers respect locks, retry failure and record only successful syncs", () => {
  const db = new DatabaseSync(":memory:");
  const a = scheduler(db),
    b = scheduler(db),
    minute = 60000;
  assert.ok(a.start(0));
  assert.ok(!b.start(minute, true));
  assert.ok(a.heartbeat(0, 8 * minute));
  assert.ok(!b.start(12 * minute));
  assert.ok(b.start(20 * minute));
  a.finish(0, 21 * minute, true);
  b.finish(20 * minute, 22 * minute, false);
  assert.equal(db.prepare("SELECT * FROM jobs").get(), undefined);
  assert.ok(!a.start(30 * minute));
  assert.ok(a.start(37 * minute));
  a.finish(37 * minute, 40 * minute, true);
  assert.equal(
    db.prepare("SELECT finished FROM jobs").get().finished,
    40 * minute,
  );
  assert.ok(!b.start(279 * minute));
  assert.ok(b.start(280 * minute));
  db.close();
});

import { confirmedFinal } from "./backend/finals.mjs";
import { waitingFixtures } from "./backend/waiting.mjs";
test("secondary results need a full-time signal, matching kickoff and ordered teams", () => {
  const game = {
    dateEvent: "2027-01-02",
    strTime: "11:30:00",
    strHomeTeam: "Cagliari",
    strAwayTeam: "Genoa",
  };
  const event = {
    date: "2027-01-02T11:30Z",
    status: { type: { completed: true, name: "STATUS_FULL_TIME" } },
    competitions: [
      {
        competitors: [
          { homeAway: "home", team: { name: "Cagliari" } },
          { homeAway: "away", team: { name: "Genoa" } },
        ],
      },
    ],
  };
  assert.ok(confirmedFinal(game, [event]));
  assert.ok(!confirmedFinal({ ...game, strHomeTeam: "Genoa" }, [event]));
  assert.ok(!confirmedFinal({ ...game, strTime: "11:00:00" }, [event]));
  assert.ok(
    !confirmedFinal(game, [
      {
        ...event,
        status: { type: { completed: false, name: "STATUS_SECOND_HALF" } },
      },
    ]),
  );
});
test("waiting list excludes live, old and already playable matches", () => {
  const g = {
    id: "42",
    home: "Cagliari",
    away: "Genoa",
    date: "2027-01-02",
    league: "Serie A",
    finished: 1,
  };
  const now = Date.parse("2027-01-02T16:00Z");
  assert.equal(
    waitingFixtures(
      [
        g,
        { ...g, id: "43", finished: 0 },
        { ...g, id: "44", date: "2026-12-20" },
      ],
      [],
      now,
    ).length,
    1,
  );
  assert.deepEqual(waitingFixtures([g], [{ fixtureId: "42" }], now), []);
});

import { alternateQuery, planRetries, resolveClips } from "./backend/retry.mjs";
test("a blocked clip triggers a different search and publishes only working alternatives", async () => {
  const game = {
    id: "a",
    league: "La Liga",
    date: "2027-01-02",
    home: "Rayo Vallecano",
    away: "Atlético Madrid",
    round: "18",
    season: "2026-2027",
  };
  const rows = [{ id: "blocked1111", game: "a" }],
    calls = [];
  const { additions, checked } = await resolveClips(
    [game],
    () => rows,
    async (queue) => {
      calls.push(queue.map((r) => r[2]));
      return queue
        .filter((r) => !r[2].startsWith("blocked"))
        .map((r) => ({ id: r[2] }));
    },
    async (remaining) => {
      assert.deepEqual(remaining, [game]);
      assert.notEqual(alternateQuery(game, 0), alternateQuery(game, 1));
      rows.push(
        { id: "working1111", game: "a" },
        { id: "working2222", game: "a" },
      );
    },
  );
  assert.equal(checked, 3);
  assert.deepEqual(calls, [["blocked1111"], ["working1111", "working2222"]]);
  const next = appendVerified([], additions);
  assert.equal(next[0].id, "working1111");
  assert.deepEqual(next[0].alternatives, ["working2222"]);
  assert.equal(
    planRetries([game], [], next, Date.parse("2027-01-02")).pending.length,
    0,
  );
});
test("unresolved fixtures survive a fresh runner and rotate after the recent window", async () => {
  const backlog = Array.from({ length: 13 }, (_, i) => ({
    fixtureId: String(i),
    league: "Serie A",
    date: "2026-09-10",
    title: "A vs B" + i,
  }));
  const tried = new Set();
  for (let i = 0; i < 3; i++) {
    const { pending, active } = planRetries(
      [],
      backlog,
      [],
      Date.parse("2027-01-02") + i * 14400000,
    );
    assert.equal(pending.length, 13);
    assert.equal(active.length, 5);
    const result = await resolveClips(
      active,
      () => [],
      async () => assert.fail(),
      (games) => games.forEach((g) => tried.add(g.id)),
    );
    assert.equal(result.additions.length, 0);
  }
  assert.equal(tried.size, 13);
});
import { fetchFeed, visibleGames } from "./src/live.js";
test("stale or malformed feed never replaces a validated version", async () => {
  const manifest = { version: "new", count: 2 };
  await assert.rejects(
    fetchFeed("old", async (path) =>
      path === "version.json"
        ? manifest
        : { version: "other", matches: [], pending: [] },
    ),
  );
  assert.equal(
    await fetchFeed("new", async (path) => {
      assert.equal(path, "version.json");
      return manifest;
    }),
    null,
  );
});
test("waiting cards expire after 48 hours and never duplicate a ready match", () => {
  const now = Date.parse("2027-01-03T19:00Z");
  const entry = {
    fixtureId: "test",
    title: "A vs B",
    league: "La Liga",
    date: "2027-01-02",
    since: "2027-01-02T18:00Z",
  };
  const data = { matches: [], pending: [entry] };
  assert.equal(visibleGames(data, "localhost", now)[0].age, 25);
  assert.equal(visibleGames(data, "localhost", now + 23 * 3600000).length, 0);
  data.matches = [{ ...entry, id: "abcdef12345" }];
  assert.equal(visibleGames(data, "localhost", now).length, 1);
});

import { playbackSources } from "./src/playback.js";
test("playback retries each verified clip in the privacy player before changing clips", () => {
  const match = { id: "one", alternatives: ["two", "one"] };
  const standard = "https://www.youtube.com",
    privacy = "https://www.youtube-nocookie.com";
  for (const query of ["", "?player=standard", "?player=https://example.com"])
    assert.deepEqual(playbackSources(match, query), [
      { id: "one", host: standard },
      { id: "one", host: privacy },
      { id: "two", host: standard },
      { id: "two", host: privacy },
    ]);
  assert.deepEqual(playbackSources(match, "?player=private"), [
    { id: "one", host: privacy },
    { id: "two", host: privacy },
  ]);
});
