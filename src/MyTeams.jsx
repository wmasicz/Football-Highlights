import React, { useEffect, useRef, useState } from "react";
import { Crest } from "./LiveFeed";
import { normalize, teamMatches } from "./search";
import { isNew, follows, toggleTeam, markSeen } from "./favourites";

const storage = "football-highlights:my-teams:v1";
export function useTeams(matches) {
  function readTeams() {
    try {
      const value = JSON.parse(localStorage.getItem(storage));
      if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        Object.values(value).every(Array.isArray)
      )
        return value;
    } catch {}
    return {};
  }
  const [saved, setSaved] = useState(readTeams);
  const [temporary, setTemporary] = useState(false);
  useEffect(() => {
    function sync(event) {
      if (event.key === storage || event.key === null) setSaved(readTeams());
    }
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function update(change) {
    const next = change(temporary ? saved : readTeams());
    setSaved(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
    } catch {
      setTemporary(true);
    }
  }
  return {
    saved,
    temporary,
    toggle: (t) => update((old) => toggleTeam(old, t, matches)),
    seen: (list) => {
      if (list.some((m) => isNew(saved, m)))
        update((old) => markSeen(old, list));
    },
  };
}

export function Star({ team, prefs }) {
  const active = follows(prefs.saved, team);
  return (
    <button
      type="button"
      className="star"
      aria-label={(active ? "Unfollow " : "Follow ") + team}
      aria-pressed={active}
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => {
        e.stopPropagation();
        prefs.toggle(team);
      }}
    >
      {active ? "★" : "☆"}
    </button>
  );
}

function Manager({ prefs, teams, close }) {
  const dialog = useRef(null);
  const [search, query] = useState("");
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const [initial] = useState(prefs.saved);
  const list = [...new Set([...teams, ...Object.keys(prefs.saved)])]
    .filter((t) => teamMatches(t, normalize(search)))
    .sort(
      (a, b) =>
        Number(follows(initial, b)) - Number(follows(initial, a)) ||
        a.localeCompare(b),
    );
  return (
    <dialog
      className="manager"
      ref={dialog}
      aria-label="Manage teams"
      onClose={close}
    >
      <form method="dialog">
        <button aria-label="Close team manager">×</button>
      </form>
      <h2>My teams</h2>
      <input
        type="search"
        placeholder="Find a team"
        aria-label="Find a team"
        value={search}
        onChange={(e) => query(e.target.value)}
      />
      <div className="team-list">
        {list.map((t) => (
          <div key={t}>
            <Crest team={t} />
            {t}
            <Star team={t} prefs={prefs} />
          </div>
        ))}
        {!list.length && <p>No teams found.</p>}
      </div>
      <button className="done" onClick={() => dialog.current.close()}>
        Done
      </button>
    </dialog>
  );
}

export function ClubBar({ prefs, teams, active, choose, unread }) {
  const [open, manage] = useState(false);
  const saved = Object.keys(prefs.saved);
  return (
    <>
      {saved.length ? (
        <div className="toolbar club-bar">
          <div className="club-strip">
            <button aria-pressed={!active} onClick={() => choose("")}>
              All
            </button>
            {saved.map((t) => (
              <button
                key={t}
                title={t}
                aria-label={t}
                aria-pressed={active === t}
                onClick={() => choose(t === active ? "" : t)}
              >
                <Crest team={t} />
                {unread.has(t) && <span className="dot" />}
              </button>
            ))}
          </div>
          <button
            className="manage"
            aria-label="Manage teams"
            onClick={() => manage(true)}
          >
            +
          </button>
        </div>
      ) : (
        <div className="empty-teams">
          <h2>Follow your teams</h2>
          <p>See their highlights across all competitions.</p>
          <button className="done" onClick={() => manage(true)}>
            + Add teams
          </button>
        </div>
      )}
      {open && (
        <Manager teams={teams} prefs={prefs} close={() => manage(false)} />
      )}
    </>
  );
}
