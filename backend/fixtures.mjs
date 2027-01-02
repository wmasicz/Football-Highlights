import { secondaryFinal } from "./finals.mjs";
import { api, competitions, run, addClip, all } from "./store.mjs";
import { seasonRounds, retryRound, rollingRounds } from "./rounds.mjs";
import { recent } from "../src/feed.js";
const requested = process.argv.slice(2);
const rolling = process.env.ROLLING_SYNC === "1";
const previous = rolling
  ? (await import("../src/catalogue.json", { with: { type: "json" } })).default
  : [];
let received = 0;
const order = Object.entries(competitions).sort(
  (a, b) =>
    all("SELECT count(*) n FROM games WHERE league=?", a[1])[0].n -
    all("SELECT count(*) n FROM games WHERE league=?", b[1])[0].n,
);
const plans = new Map();
for (
  let offset = 0;
  offset === 0 || [...plans.values()].some((p) => p.rounds.length > offset);
  offset++
)
  for (const [id, league] of order) {
    try {
      if (requested.length && !requested.includes(id)) continue;
      if (!offset) {
        const forced = process.env["ROUND_" + id];
        const latest = forced
          ? { idLeague: id, strSeason: process.env.SEASON, intRound: forced }
          : (await api("eventspastleague.php?id=" + id)).events?.[0];
        if (
          !latest?.strSeason ||
          !latest.intRound ||
          String(latest.idLeague) !== id
        ) {
          console.warn("Missing round", league);
          process.exitCode = 1;
          if (rolling) {
            console.warn("::warning::Missing latest round for " + league);
          }
          continue;
        }
        const highest = all(
          "SELECT max(CAST(round AS INTEGER)) n FROM games WHERE league=? AND season=? AND finished=1 AND CAST(round AS INTEGER)<50",
          league,
          latest.strSeason,
        )[0].n;
        const rounds = forced
          ? [Number(forced)]
          : seasonRounds(id, latest.intRound, highest);
        const season = latest.strSeason;
        const missing = forced
          ? []
          : all(
              `SELECT DISTINCT g.round, COALESCE(c.stamp,0) stamp FROM games g
           LEFT JOIN cache c ON c.path = ? || g.round || '&s=' || g.season
           WHERE g.league=? AND g.season=? AND g.finished=1
           AND NOT EXISTS (SELECT 1 FROM clips x WHERE x.game=g.id AND x.state IN ('ok','pending'))`,
              "eventsround.php?id=" + id + "&r=",
              league,
              season,
            );
        plans.set(id, {
          rounds:
            rolling && !forced
              ? rollingRounds(id, league, latest, previous, Date.now())
              : rounds,
          season,
          revisit: retryRound(rounds, missing, Date.now()),
        });
      }
      const plan = plans.get(id);
      const round = plan?.rounds[offset];
      if (!round) continue;
      const season = plan.season;
      const expected = ["4480", "4481", "5071"].includes(id)
        ? 18
        : ["4328", "4335", "4332"].includes(id)
          ? 10
          : 9;
      if (
        offset > 1 &&
        String(round) !== plan.revisit &&
        all(
          "SELECT count(*) n FROM games WHERE league=? AND season=? AND round=? AND finished=1",
          league,
          season,
          String(round),
        )[0].n >= expected
      )
        continue;
      const rows =
        (
          await api(
            "eventsround.php?id=" +
              id +
              "&r=" +
              round +
              "&s=" +
              encodeURIComponent(season),
          )
        ).events || [];
      let count = 0;
      for (const m of rows) {
        if (
          String(m.idLeague) !== id ||
          m.strSeason !== season ||
          String(m.intRound) !== String(round) ||
          !m.idEvent ||
          !m.idHomeTeam ||
          !m.idAwayTeam
        )
          continue;
        const finished = Number(
          [
            "FT",
            "AET",
            "PEN",
            "Match Finished",
            "After Extra Time",
            "After Penalties",
          ].includes(m.strStatus) || (await secondaryFinal(m)),
        );
        if (
          rolling &&
          (!finished ||
            !(Date.parse(m.dateEvent) >= Date.now() - 14 * 86400000))
        )
          continue;
        received++;
        run(
          "INSERT OR REPLACE INTO games VALUES(?,?,?,?,?,?,?,?,?,?)",
          String(m.idEvent),
          league,
          m.strSeason,
          String(m.intRound),
          m.dateEvent,
          m.strHomeTeam,
          m.strAwayTeam,
          String(m.idHomeTeam),
          String(m.idAwayTeam),
          finished,
        );
        for (const side of ["Home", "Away"])
          run(
            "INSERT OR IGNORE INTO clubs(id,name) VALUES(?,?)",
            String(m["id" + side + "Team"]),
            m["str" + side + "Team"],
          );
        const v = recent(m, m.dateEvent);
        if (finished && v) {
          addClip(
            new URL(v.videos[0].link).searchParams.get("v"),
            String(m.idEvent),
            "TheSportsDB",
          );
          count++;
        }
      }
      console.log(league, round, rows.length, count);
    } catch (e) {
      console.warn(league, e.message);
      process.exitCode = 1;
      if (rolling) {
        console.warn("::warning::Fixture fetch failed for " + league);
      }
      if (e.message.includes("429")) process.exit(2);
    }
  }
if (rolling && !received)
  console.warn("::warning::No recent finished fixtures returned");
