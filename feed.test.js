import test from "node:test";
import assert from "node:assert/strict";
import { day, recent } from "./src/feed.js";
test("local calendar crosses year", () =>
  assert.equal(day(1, new Date(2026, 0, 1)), "2025-12-31"));
test("only YouTube IDs enter player", () => {
  assert.equal(
    recent({ strVideo: "https://evil.example/watch?v=abcdefghijk" }),
    undefined,
  );
  assert.equal(
    recent({ strVideo: "https://youtu.be/abcdefghijk" }).videos[0].src,
    "https://www.youtube-nocookie.com/embed/abcdefghijk",
  );
});
import { leagueName, leagues } from "./src/leagues.js";
test("Ten target competitions are accepted", () => {
  assert.deepEqual(
    [
      "English Premier League",
      "Spanish La Liga",
      "German Bundesliga",
      "Italian Serie A",
      "French Ligue 1",
      "Polish Ekstraklasa",
      "Portuguese Primeira Liga",
      "UEFA Champions League",
      "UEFA Europa League",
      "UEFA Conference League",
    ].map(leagueName),
    leagues,
  );
  for (const name of [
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
