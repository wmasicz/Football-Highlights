import { stampAdditions } from "./added.mjs";
﻿import { supplement } from "./uefa.mjs";
import { readFileSync, writeFileSync } from "node:fs";
import { clubEmbed } from "./club-embeds.mjs";
import { saveWaiting } from "./waiting.mjs";
import { ligue1Embed } from "./ligue1.mjs";
import { all, db, run } from "./store.mjs";
import { catalogue, leagues } from "../src/leagues.js";
export const read = (file) =>
  JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
db.exec(
  "CREATE TABLE IF NOT EXISTS manual(id TEXT PRIMARY KEY,league TEXT,title TEXT,date TEXT)",
);
export function seed() {
  for (const { id, title, league, date, embed } of read("src/catalogue.json")) {
    if (
      id &&
      !embed &&
      !id.startsWith("facebook-") &&
      !id.startsWith("vsports-") &&
      !all("SELECT id FROM clips WHERE id=?", id).length
    )
      run(
        "INSERT OR IGNORE INTO manual VALUES(?,?,?,?)",
        id,
        league,
        title,
        date ?? null,
      );
  }
  for (const [, , id, date] of read("candidates.json")) {
    if (date)
      run("UPDATE manual SET date=? WHERE id=? AND date IS NULL", date, id);
  }
  for (const m of all("SELECT * FROM manual")) {
    const g = all(
      "SELECT * FROM games WHERE league=? AND (lower(home||' vs '||away)=lower(?) AND date=? OR id IN(SELECT game FROM clips WHERE id=?))",
      m.league,
      m.title,
      m.date,
      m.id,
    )[0];
    if (g)
      run(
        "INSERT OR IGNORE INTO clips VALUES(?,?,?,'ok',?)",
        m.id,
        g.id,
        "catalogue",
        Date.now(),
      );
  }
}
export function publish() {
  const badges = {};
  if (all("SELECT name FROM sqlite_master WHERE name='cache'").length) {
    for (const { data } of all(
      "SELECT data FROM cache WHERE path LIKE 'eventsround%' ORDER BY stamp",
    )) {
      for (const m of JSON.parse(data).events ?? [])
        for (const side of ["Home", "Away"]) {
          const badge = m["str" + side + "TeamBadge"];
          if (badge?.startsWith("https://r2.thesportsdb.com/"))
            badges[m["str" + side + "Team"]] = badge;
        }
    }
    if (Object.keys(badges).length)
      writeFileSync("src/badges.json", JSON.stringify(badges, null, 2));
  }
  const games = supplement(
    all(
      "SELECT g.*, (SELECT id FROM clips WHERE game=g.id AND state='ok' ORDER BY checked DESC LIMIT 1) video FROM games g WHERE league!='Primeira Liga' AND finished=1 ORDER BY date DESC",
    ),
  );

  const fallback = (game) => ligue1Embed(game) ?? clubEmbed(game);
  const groups = {};
  for (const g of games) {
    const k = [g.league, g.season, g.round].join(" / ");
    const entry = (groups[k] ??= { played: 0, available: 0, missing: [] });
    entry.played++;
    if (g.video || fallback(g)) entry.available++;
    else entry.missing.push(g.home + " vs " + g.away);
  }
  writeFileSync(".local/coverage.json", JSON.stringify(groups, null, 2));
  const rows = catalogue([
    ...all("SELECT * FROM manual WHERE id NOT IN (SELECT id FROM clips)"),
    ...games
      .filter((g) => g.video || fallback(g))
      .map((g) => {
        const alternatives = !g.video
          ? []
          : all(
              "SELECT id FROM clips WHERE game=? AND state='ok' AND id!=? ORDER BY checked DESC",
              g.id,
              g.video,
            ).map((row) => row.id);
        return {
          league: g.league,
          title: g.home + " vs " + g.away,
          fixtureId: g.id,
          season: g.season,
          round: g.round,
          id: g.video,
          ...fallback(g),
          date: g.date,
          ...(alternatives.length ? { alternatives } : {}),
        };
      }),
  ]);
  if (rows.length) {
    stampAdditions(read("src/catalogue.json"), rows);
    saveWaiting(games, rows);
    writeFileSync("src/catalogue.json", JSON.stringify(rows, null, 2) + "\n");
  }
  console.log(
    leagues
      .map((name) => name + ": " + rows.filter((m) => m.league === name).length)
      .join(", "),
  );
}
