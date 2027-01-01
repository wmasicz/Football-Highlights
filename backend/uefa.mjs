import { readFileSync, writeFileSync, existsSync } from "node:fs";
import names from "./uefa-names.json" with { type: "json" };
const competitions = {
  1: "Champions League",
  14: "Europa League",
  2019: "Conference League",
};
const file = (id, year) => ".local/uefa-" + id + "-" + year + ".json";

export function includeUEFA(game) {
  return !game.qualifying || game.polish === true;
}

export async function refreshUEFA(year) {
  for (const [id, league] of Object.entries(competitions)) {
    try {
      const url =
        "https://match.uefa.com/v5/matches?competitionId=" +
        id +
        "&seasonYear=" +
        year +
        "&limit=500&offset=0";
      const response = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw Error("HTTP " + response.status);
      const rows = await response.json();
      const team = (t) => names[t.id] ?? t.internationalName;
      const games = rows
        .filter(
          (m) =>
            m.status === "FINISHED" &&
            String(m.competition.id) === id &&
            Number(m.seasonYear) === year,
        )
        .map((m) => ({
          id: "uefa-" + m.id,
          qualifying: m.round.phase === "QUALIFYING",
          polish: [m.homeTeam, m.awayTeam].some(
            (t) => t.countryCode === "POL" || t.associationId === "POL",
          ),
          league,
          season: year - 1 + "-" + year,
          round:
            m.round.metaData.name === "League Phase"
              ? m.matchday.sequenceNumber
              : m.round.metaData.name,
          home: team(m.homeTeam),
          away: team(m.awayTeam),
          date: m.kickOffTime.date,
          video: null,
        }));
      if (games.length) writeFileSync(file(id, year), JSON.stringify(games));
      console.log(league, games.length, "UEFA results");
    } catch (error) {
      console.warn(league, error.message);
    }
  }
}

// Qualifiers and league matches share round numbers in TheSportsDB.
// Its 50-event response can omit entire matchdays.
export function supplement(games) {
  const key = (g) => JSON.stringify([g.league, g.date, g.home, g.away]);
  const seen = new Map(games.map((g) => [key(g), g]));
  const excluded = new Set();
  const seasons = new Set(games.map((g) => g.season));
  for (const season of seasons)
    for (const id of Object.keys(competitions)) {
      const path = file(id, Number(season.split("-")[1]));
      if (!existsSync(path)) continue;
      for (const game of JSON.parse(readFileSync(path, "utf8"))) {
        const existing = seen.get(key(game));
        if (!includeUEFA(game)) {
          if (existing) excluded.add(existing);
          continue;
        }
        if (!existing) games.push(game);
        else if (game.qualifying) existing.round = game.round;
      }
    }
  return games
    .filter((g) => !excluded.has(g))
    .sort((a, b) => b.date.localeCompare(a.date));
}
