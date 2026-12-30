import { verifyClips } from "./verify.mjs";
import { all, run } from "./store.mjs";
import { seed, publish, read } from "./publish.mjs";
seed();
const manual = process.argv[2] ? read(process.argv[2]) : [];
const rows = all(
  `SELECT * FROM (SELECT c.id,league,home||' vs '||away title,date,row_number() OVER(PARTITION BY league ORDER BY checked,source LIKE 'UC%' DESC,date DESC) priority FROM clips c JOIN games g ON g.id=c.game WHERE c.checked < ? AND g.finished=1) ORDER BY priority,league LIMIT 20`,
  Date.now() - 86400000 * 7,
);
const queue = manual.length
  ? manual
  : rows.map((m) => [m.league, m.title, m.id, m.date]);
if (queue.length)
  await verifyClips(queue, (id, passed) => {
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
  });
publish();
