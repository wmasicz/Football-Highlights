import { api, competitions, run, addClip, all } from "./store.mjs";
import { recent } from "../src/feed.js";
const requested = process.argv.slice(2);
const order = Object.entries(competitions).sort(
  (a, b) =>
    all("SELECT count(*) n FROM games WHERE league=?", a[1])[0].n -
    all("SELECT count(*) n FROM games WHERE league=?", b[1])[0].n,
);
for (const offset of [0, 1, 2])
  for (const [id, league] of order) {
    try {
      if (requested.length && !requested.includes(id)) continue;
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
        continue;
      }
      const highest = all(
        "SELECT max(CAST(round AS INTEGER)) n FROM games WHERE league=? AND season=? AND finished=1 AND CAST(round AS INTEGER)<50",
        league,
        latest.strSeason,
      )[0].n;
      const current = Math.max(
        Number(latest.intRound),
        highest || 0,
        Number(process.env["ROUND_" + id]) || 0,
      );
      const rounds = new Set([current]);
      if (current > 1 && current < 50) rounds.add(current - 1);
      rounds.add(Number(latest.intRound));
      for (const round of [...rounds].slice(offset, offset + 1)) {
        const rows =
          (
            await api(
              "eventsround.php?id=" +
                id +
                "&r=" +
                round +
                "&s=" +
                encodeURIComponent(latest.strSeason),
            )
          ).events || [];
        let count = 0;
        for (const m of rows) {
          if (
            String(m.idLeague) !== id ||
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
            ].includes(m.strStatus),
          );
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
      }
    } catch (e) {
      console.warn(league, e.message);
      if (e.message.includes("429")) process.exit(2);
    }
  }
