import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
mkdirSync(".local", { recursive: true });
export const db = new DatabaseSync(".local/football.sqlite");
db.exec(`PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS games(id TEXT PRIMARY KEY,league TEXT,season TEXT,round TEXT,date TEXT,home TEXT,away TEXT,homeId TEXT,awayId TEXT,finished INTEGER);
CREATE TABLE IF NOT EXISTS clips(id TEXT PRIMARY KEY,game TEXT,source TEXT,state TEXT DEFAULT 'pending',checked INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS clubs(id TEXT PRIMARY KEY,name TEXT,channel TEXT,checked INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS feeds(id TEXT PRIMARY KEY,checked INTEGER);`);
export const all = (q, ...args) => db.prepare(q).all(...args);
export const run = (q, ...args) => db.prepare(q).run(...args);
export const competitions = {
  4328: "Premier League",
  4335: "La Liga",
  4331: "Bundesliga",
  4332: "Serie A",
  4334: "Ligue 1",
  4422: "Ekstraklasa",
  4344: "Primeira Liga",
  4480: "Champions League",
  4481: "Europa League",
  5071: "Conference League",
};
export async function api(path, attempt = 0) {
  db.exec(
    "CREATE TABLE IF NOT EXISTS cache(path TEXT PRIMARY KEY,data TEXT,stamp INTEGER)",
  );
  const old = all("SELECT * FROM cache WHERE path=?", path)[0];
  if (old && Date.now() - old.stamp < 3 * 3600000) return JSON.parse(old.data);
  await new Promise((resolve) => setTimeout(resolve, 7200));
  const r = await fetch("https://www.thesportsdb.com/api/v1/json/123/" + path, {
    signal: AbortSignal.timeout(12000),
  });
  if (r.status === 429) {
    const wait = Math.max(65, Number(r.headers.get("retry-after")) || 120);
    console.log("Rate limit, waiting", wait);
    await new Promise((resolve) => setTimeout(resolve, wait * 1000));
    if (attempt < 1) return api(path, attempt + 1);
    throw Error("429");
  }
  if (!r.ok) throw Error("TheSportsDB " + r.status);
  const json = await r.json();
  run(
    "INSERT OR REPLACE INTO cache VALUES(?,?,?)",
    path,
    JSON.stringify(json),
    Date.now(),
  );
  return json;
}
export function addClip(id, game, source) {
  if (/^[\w-]{11}$/.test(id))
    run(
      "INSERT OR IGNORE INTO clips(id,game,source) VALUES(?,?,?)",
      id,
      game,
      source,
    );
}
