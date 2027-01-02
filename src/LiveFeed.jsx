import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { fetchFeed } from "./live";
import badges from "./badges.json";
import { canonical } from "./search";

async function get(path) {
  const url = new URL("./data/" + path, document.baseURI);
  url.searchParams.set("check", String(Date.now()));
  const response = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  return response.json();
}
export function LiveFeed({ children }) {
  const [feed, setFeed] = useState(null),
    [failed, setFailed] = useState(false);
  const [now, setNow] = useState(Date.now);
  const anchor = useRef(null);
  useEffect(() => {
    let active = true,
      busy = false,
      version;
    async function refresh() {
      if (document.hidden || busy) return;
      busy = true;
      try {
        const next = await fetchFeed(version, get);
        if (!active) return;
        if (next) {
          if (scrollY > 250) {
            const el = Array.from(
              document.querySelectorAll(".grid .card"),
            ).find((e) => e.getBoundingClientRect().bottom > 90);
            if (el)
              anchor.current = { el, top: el.getBoundingClientRect().top };
          }
          version = next.version;
          setFeed(next);
        }
        setFailed(false);
      } catch (error) {
        if (active) setFailed(true);
      } finally {
        busy = false;
        if (active) setNow(Date.now());
      }
    }
    refresh();
    const timer = setInterval(refresh, 180000);
    document.addEventListener("visibilitychange", refresh);
    window.addEventListener("online", refresh);
    window.addEventListener("refresh-matches", refresh);
    return () => {
      active = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
      window.removeEventListener("online", refresh);
      window.removeEventListener("refresh-matches", refresh);
    };
  }, []);
  useLayoutEffect(() => {
    const ref = anchor.current;
    if (ref?.el.isConnected)
      window.scrollBy(0, ref.el.getBoundingClientRect().top - ref.top);
    anchor.current = null;
  }, [feed]);
  if (!feed)
    return (
      <main>
        <p role="status">
          {failed ? "Could not load highlights." : "Loading highlights…"}
        </p>
        {failed && (
          <button
            onClick={() => window.dispatchEvent(new Event("refresh-matches"))}
          >
            Retry
          </button>
        )}
      </main>
    );
  return (
    <>
      {children(feed, now)}
      {failed && (
        <p role="status" className="offline-note">
          Showing saved highlights. Retrying automatically.
        </p>
      )}
    </>
  );
}

export function usePreference(key) {
  const [value, setValue] = useState(() => {
    try {
      return localStorage.getItem(key) === "true";
    } catch {
      return false;
    }
  });
  return [
    value,
    () => {
      try {
        localStorage.setItem(key, String(!value));
      } catch {}
      setValue(!value);
    },
  ];
}

function Crest({ team }) {
  const [error, setError] = useState(false);
  const src = badges[canonical(team)] ?? badges[team];
  return src && !error ? (
    <img loading="lazy" src={src} alt="" onError={() => setError(true)} />
  ) : (
    <span className="initials">
      {team
        .split(" ")
        .slice(0, 2)
        .map((s) => s[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
export function MatchArt({ match }) {
  const [home, away] = match.title.split(" vs ");
  return (
    <span
      aria-hidden="true"
      className={"match-art" + (match.age >= 24 ? " older" : "")}
    >
      <span className="crests">
        <Crest team={home} />
        <span>VS</span>
        <Crest team={away ?? "?"} />
      </span>
      {match.pending && (
        <span className={"await-label" + (match.age < 6 ? " fresh" : "")}>
          Awaiting highlights
        </span>
      )}
    </span>
  );
}
