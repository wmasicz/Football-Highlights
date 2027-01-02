const minute = 60_000;

// Keep check-ins separate from the time of the last successful refresh.
// A second worker may take over only once the previous lease has expired.
export function scheduler(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS jobs(name TEXT PRIMARY KEY,started INTEGER,finished INTEGER);
    CREATE TABLE IF NOT EXISTS refresh_state(
      name TEXT PRIMARY KEY, started INTEGER, lease INTEGER, retry INTEGER, status TEXT
    );
  `);
  const acquire = db.prepare(`
    INSERT INTO refresh_state VALUES('sync',?,?,0,'running')
    ON CONFLICT(name) DO UPDATE SET started=excluded.started,lease=excluded.lease,status='running'
    WHERE refresh_state.lease <= ? AND (refresh_state.retry <= ? OR ?)
  `);
  const checkIn = db.prepare(
    "UPDATE refresh_state SET lease=? WHERE name='sync' AND started=? AND status='running'",
  );
  const finish = db.prepare(
    "UPDATE refresh_state SET lease=0,retry=?,status=? WHERE name='sync' AND started=? AND status='running'",
  );
  return {
    start(time, manual = false) {
      return !!acquire.run(time, time + 10 * minute, time, time, Number(manual))
        .changes;
    },
    heartbeat(time, now) {
      return !!checkIn.run(now + 10 * minute, time).changes;
    },
    finish(time, now, ok) {
      db.exec("BEGIN IMMEDIATE");
      try {
        const updated = finish.run(
          now + (ok ? 240 : 15) * minute,
          ok ? "ok" : "failed",
          time,
        );
        if (ok && updated.changes)
          db.prepare(
            "INSERT OR REPLACE INTO jobs(name,started,finished) VALUES('sync',?,?)",
          ).run(time, now);
        db.exec("COMMIT");
      } catch (error) {
        db.exec("ROLLBACK");
        throw error;
      }
    },
  };
}
