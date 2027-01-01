import { verifyClips } from "./verify.mjs";
import { all, run } from "./store.mjs";
import { seed, publish, read } from "./publish.mjs";
seed();
const retry = process.argv[2] === "--retry";
const manual = !retry && process.argv[2] ? read(process.argv[2]) : [];
const rows = all(
  `SELECT * FROM (SELECT c.id,league,home||' vs '||away title,date,row_number() OVER(PARTITION BY league ORDER BY checked,source LIKE 'UC%' DESC,date DESC) priority FROM clips c JOIN games g ON g.id=c.game WHERE g.league!='Primeira Liga' AND g.finished=1 AND (c.checked < ? OR (? AND c.state='failed' AND NOT EXISTS(SELECT 1 FROM clips x WHERE x.game=g.id AND x.state='ok')))) ORDER BY priority,league `,
  Date.now() - 86400000 * 7,
  Number(retry),
);
const queue = manual.length
  ? manual
  : rows.map((m) => [m.league, m.title, m.id, m.date]);
run(
  "CREATE TABLE IF NOT EXISTS clip_checks(id TEXT PRIMARY KEY, checked INTEGER, result TEXT)",
);
let checked = 0;
if (queue.length)
  await verifyClips(queue, (id, passed, reason) => {
    run(
      "INSERT OR REPLACE INTO clip_checks VALUES(?,?,?)",
      id,
      Date.now(),
      passed ? "ok" : (reason ?? "unconfirmed"),
    );
    const row = manual.find((m) => m[2] === id);
    if (row && passed)
      run(
        "INSERT OR REPLACE INTO manual VALUES(?,?,?,?)",
        id,
        row[0],
        row[1],
        row[3] ?? null,
      );
    if (!row)
      run(
        "UPDATE clips SET checked=?,state=? WHERE id=?",
        Date.now(),
        passed ? "ok" : "failed",
        id,
      );
    if (++checked % 50 === 0) publish();
  });
publish();
