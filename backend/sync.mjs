import { refreshUEFA } from "./uefa.mjs";
import { spawn } from "node:child_process";
import { run, db } from "./store.mjs";
db.exec(
  "CREATE TABLE IF NOT EXISTS jobs(name TEXT PRIMARY KEY,started INTEGER,finished INTEGER)",
);
db.exec(
  "INSERT OR IGNORE INTO jobs SELECT 'sync',max(checked),max(checked) FROM clips HAVING max(checked)>0",
);
const interval = 4 * 3600000;

const watch = process.argv.includes("--watch");
function stage(script, ...args) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      process.execPath,
      ["backend/" + script + ".mjs", ...args],
      {
        stdio: "inherit",
        windowsHide: true,
      },
    );
    child.once("error", reject);
    child.once("exit", (code) => resolve(code));
  });
}
async function refresh() {
  const time = Date.now();
  const lock = run(
    `INSERT INTO jobs VALUES('sync',?,NULL)
 ON CONFLICT(name) DO UPDATE SET started=excluded.started,finished=NULL
 WHERE (jobs.finished IS NULL AND jobs.started<?) OR (jobs.finished IS NOT NULL AND jobs.started<=?)`,
    time,
    time - 3600000,
    time - (watch ? interval : 0),
  );
  if (!lock.changes) return;
  try {
    const now = new Date();
    await refreshUEFA(now.getFullYear() + Number(now.getMonth() >= 6));
    const fixtures = await stage("fixtures");
    if (fixtures === 0) {
      await stage("handles");
      await stage("channels");
      await stage("broadcasts", "--recent");
    } else console.warn("Partial fixture sync", fixtures);
    if ((await stage("process")) !== 0)
      throw Error("Playback validation failed");
  } finally {
    run(
      "UPDATE jobs SET finished=? WHERE name='sync' AND started=?",
      Date.now(),
      time,
    );
  }
}
do {
  try {
    await refresh();
  } catch (e) {
    console.error(e);
    if (!watch) process.exitCode = 1;
  }
  if (watch) await new Promise((r) => setTimeout(r, 300000));
} while (watch);
