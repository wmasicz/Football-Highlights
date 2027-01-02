import { writeFileSync } from "node:fs";
export function waitingFixtures(games, catalogue, now = Date.now()) {
  const available = new Set(catalogue.map((x) => x.fixtureId));
  const titles = new Set(
    catalogue.map((x) => [x.league, x.date, x.title].join("|")),
  );
  return games
    .filter(
      (g) =>
        g.finished !== 0 &&
        !available.has(g.id) &&
        Date.parse(g.date) >= now - 48 * 3600000 &&
        Date.parse(g.date) <= now &&
        !titles.has([g.league, g.date, g.home + " vs " + g.away].join("|")),
    )
    .map((g) => ({
      fixtureId: g.id,
      league: g.league,
      title: g.home + " vs " + g.away,
      date: g.date,
    }))
    .sort(
      (a, b) =>
        b.date.localeCompare(a.date) || a.fixtureId.localeCompare(b.fixtureId),
    );
}
export function saveWaiting(games, catalogue) {
  writeFileSync(
    "src/awaiting.json",
    JSON.stringify(waitingFixtures(games, catalogue), null, 2) + "\n",
  );
}
