import { ClubBar, useTeams } from "./MyTeams";
import { clubs, keyOf, isNew, involves, follows } from "./favourites";
import Brand from "./Brand";
import { gsap } from "gsap";
import { useLayoutEffect } from "react";
import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import { LiveFeed, MatchArt, usePreference } from "./LiveFeed";
import { visibleGames } from "./live";
import { playbackSources } from "./playback";
import "./style.css";

import { leagues } from "./leagues.js";
import TeamSearch from "./TeamSearch";
import { fixtureMatches, canonical } from "./search";
let api;
function loadPlayer() {
  if (window.YT?.Player) return Promise.resolve(window.YT);
  if (!api)
    api = new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      window.onYouTubeIframeAPIReady = () => resolve(window.YT);
      script.onerror = () => {
        api = null;
        script.remove();
        reject(new Error("Player unavailable"));
      };
      document.head.append(script);
    });
  return api;
}

function Video({ match, onPlayed }) {
  const played = useRef(onPlayed);
  played.current = onPlayed;
  const host = useRef();
  const [state, setState] = useState("loading");
  const [source, switchSource] = useState(0);
  const sources = playbackSources(match, location.search);
  const { id: clip, host: domain } = sources[source];
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true,
      captionTimer,
      player;
    const root = host.current;
    const frame = document.createElement("iframe");
    frame.title = match.title;
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src =
      domain +
      "/embed/" +
      clip +
      "?hl=en&playsinline=1&rel=0&cc_load_policy=0&enablejsapi=1&origin=" +
      encodeURIComponent(location.origin);
    root.replaceChildren(frame);
    function fitPlayer(target) {
      const size = target.getSize?.();
      const ratio = window.devicePixelRatio;
      // Some mobile Chromium views report physical dimensions to the host
      // but give the embedded document a viewport smaller by the pixel ratio.
      if (
        !size ||
        ratio <= 1.05 ||
        Math.abs(size.width * ratio - frame.clientWidth) > 3 ||
        Math.abs(size.height * ratio - frame.clientHeight) > 3
      )
        return;
      root.style.setProperty("--frame-size", ratio * 100 + "%");
      root.style.setProperty("--frame-limit", 128 / ratio + "vw");
    }
    const timer = setTimeout(() => {
      if (active) setState("slow");
    }, 12000);
    function update(value) {
      if (!active) return;
      clearTimeout(timer);
      setState(value);
    }
    loadPlayer()
      .then((YT) => {
        if (!active) return;
        player = new YT.Player(frame, {
          events: {
            onReady: ({ target }) => {
              if (active) {
                fitPlayer(target);
                target.unMute();
                target.playVideo();
              }
            },
            onStateChange: ({ data, target }) => {
              if (!active || data !== 1) return;
              // Apply once on first playback, never on resume or after seeking.
              if (captionTimer === undefined) {
                played.current();
                // YouTube can restore an automatic track just after playback starts.
                captionTimer = setTimeout(() => {
                  target?.setOption?.("captions", "track", {});
                  target?.unloadModule?.("captions");
                }, 750);
              }
              update("playing");
            },
            onAutoplayBlocked: () => update("manual"),
            onError: () => {
              if (!active) return;
              if (source + 1 < sources.length) {
                update("loading");
                switchSource(source + 1);
              } else update("error");
            },
          },
        });
      })
      .catch(() => update("slow"));
    return () => {
      active = false;
      clearTimeout(captionTimer);
      clearTimeout(timer);
      player?.destroy();
      root.style.removeProperty("--frame-size");
      root.style.removeProperty("--frame-limit");
      root.replaceChildren();
    };
  }, [clip, domain, attempt, source, sources.length]);
  return (
    <>
      <div className="screen" ref={host} />
      {state !== "playing" && (
        <div role="status" className="feedback">
          {state === "loading"
            ? "Loading highlights…"
            : state === "manual"
              ? "Press Play in the player to start."
              : state === "error"
                ? "The video provider could not play this highlight."
                : "Playback has not started. Press Play or retry."}
          {state !== "loading" && (
            <>
              <button
                onClick={() => {
                  setState("loading");
                  switchSource(0);
                  retry((n) => n + 1);
                }}
              >
                Retry
              </button>
              <p>
                If the preview stays black, open this match in Edge or Chrome
                using the address below.
              </p>
              <input
                aria-label="Match address"
                readOnly
                onFocus={(e) => e.target.select()}
                value={
                  location.origin +
                  location.pathname +
                  (new URLSearchParams(location.search).get("player") ===
                  "private"
                    ? "?player=private"
                    : "") +
                  "#match/" +
                  match.id
                }
              />
            </>
          )}
        </div>
      )}
    </>
  );
}
function Player({ match, onClose, onPlayed, unread }) {
  const ref = useRef();
  useEffect(() => {
    ref.current.showModal();
  }, []);
  return (
    <dialog ref={ref} aria-label={match.title} onClose={onClose}>
      <form method="dialog">
        <button aria-label="Close player">✕</button>
      </form>
      <small>{match.league}</small>
      <h2>{match.title}</h2>
      {match.embed ? (
        <iframe
          title={match.title}
          src={match.embed}
          className={match.id.startsWith("ligue1-") ? "league-page" : undefined}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <Video match={match} onPlayed={onPlayed} />
      )}
      {match.embed && unread && (
        <button onClick={onPlayed}>Mark as seen</button>
      )}
    </dialog>
  );
}

import premierLeague from "./marks/premier-league.png";
import laLiga from "./marks/la-liga.png";
import bundesliga from "./marks/bundesliga.png";
import serieA from "./marks/serie-a.png";
import ligue1 from "./marks/ligue-1.png";

import ekstraklasa from "./marks/196.png";
import champions from "./marks/42.png";
import europa from "./marks/73.png";
import conference from "./marks/10216.png";
const logos = {
  Ekstraklasa: ekstraklasa,
  "Champions League": champions,
  "Europa League": europa,
  "Conference League": conference,
  "Premier League": premierLeague,
  "La Liga": laLiga,
  Bundesliga: bundesliga,
  "Serie A": serieA,
  "Ligue 1": ligue1,
};
function App({ data, now, available, spoilers }) {
  const matches = React.useMemo(
    () => visibleGames(data, location.origin, now),
    [data, now],
  );
  const teams = React.useMemo(
    () => [
      ...new Set(matches.flatMap((m) => m.title.split(" vs ").map(canonical))),
    ],
    [matches],
  );
  const prefs = useTeams(matches);
  const [mine, view] = useState(false);
  const [club, choose] = useState("");
  const active = follows(prefs.saved, club) ? club : "";
  const fresh = matches.filter((m) => isNew(prefs.saved, m));
  const unread = new Set(fresh.map(keyOf));
  const [savedLeague, setSavedLeague] = useState("");
  const [searchLeague, setSearchLeague] = useState("");
  const [expanded, expand] = useState(false);
  const [query, setQuery] = useState("");
  const [selected, select] = useState(() =>
    matches.find(
      (m) =>
        (m.id && location.hash === "#match/" + m.id) ||
        m.alternatives?.some((id) => location.hash === "#match/" + id),
    ),
  );
  const searching = !!query.trim();
  const league = searching ? searchLeague : savedLeague;
  const domestic = useRef(null);
  const [tip, setTip] = useState(null);
  const toolbar = useRef(null),
    toggle = useRef(null);
  function showTip(e) {
    const button = e.currentTarget;
    if (!button.dataset.label || button.getAttribute("aria-pressed") === "true")
      return;
    const rect = button.getBoundingClientRect();
    setTip({
      name: button.dataset.label,
      left: Math.max(
        78,
        rect.left +
          rect.width / 2 -
          toolbar.current.getBoundingClientRect().left,
      ),
    });
  }
  useLayoutEffect(() => {
    const row = domestic.current;
    function edges() {
      row.toggleAttribute("data-left", row.scrollLeft > 1);
      row.toggleAttribute(
        "data-right",
        row.scrollWidth - row.clientWidth - row.scrollLeft > 1,
      );
    }
    function scroll() {
      edges();
      setTip(null);
    }
    function wheel(e) {
      if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY))
        return;
      const max = row.scrollWidth - row.clientWidth;
      if (
        max <= 1 ||
        (e.deltaY < 0 ? row.scrollLeft <= 1 : row.scrollLeft >= max - 1)
      )
        return;
      e.preventDefault();
      row.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 16 : 1);
    }
    const observer = new ResizeObserver(edges);
    observer.observe(row);
    for (const button of row.children) observer.observe(button);
    row.addEventListener("scroll", scroll);
    row.addEventListener("wheel", wheel, { passive: false });
    edges();
    return () => {
      observer.disconnect();
      row.removeEventListener("scroll", scroll);
      row.removeEventListener("wheel", wheel);
    };
  }, []);
  useLayoutEffect(() => {
    const root = toolbar.current;
    setTip(null);
    function reveal() {
      const row = domestic.current;
      if (!matchMedia("(min-width:1080px)").matches) return;
      const active = row.querySelector('[aria-pressed="true"]');
      if (!active) return;
      const bounds = row.getBoundingClientRect(),
        rect = active.getBoundingClientRect();
      if (rect.left < bounds.left + 23)
        row.scrollLeft += rect.left - bounds.left - 23;
      else if (rect.right > bounds.right - 23)
        row.scrollLeft += rect.right - bounds.right + 23;
    }
    const labels = Array.from(root.querySelectorAll(".league-name"));
    const media = window.matchMedia(
      "(min-width: 1080px) and (prefers-reduced-motion: no-preference)",
    );
    function render() {
      gsap.killTweensOf(labels);
      if (!media.matches) {
        gsap.set(labels, { clearProps: "width,opacity" });
        reveal();
        return;
      }
      for (const el of labels) {
        const visible =
          el.parentElement.getAttribute("aria-pressed") === "true";
        gsap.to(el, {
          width: visible ? el.firstElementChild.offsetWidth : 0,
          opacity: visible ? 1 : 0,
          duration: 0.28,
          ease: "power3.out",
          overwrite: true,
          onUpdate: visible ? reveal : undefined,
        });
      }
    }
    render();
    media.addEventListener("change", render);
    return () => {
      media.removeEventListener("change", render);
      gsap.killTweensOf(labels);
    };
  }, [league, mine]);
  useLayoutEffect(() => {
    if (!expanded || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const panel = toolbar.current.querySelector(".league-bar");
    const animation = gsap.fromTo(
      panel,
      { opacity: 0, y: -6 },
      { opacity: 1, y: 0, duration: 0.18, clearProps: "opacity,transform" },
    );
    return () => animation.revert();
  }, [expanded]);
  useEffect(() => {
    if (!expanded) return;
    const dismiss = (e) => {
      if (
        !toolbar.current.querySelector(".league-bar").contains(e.target) &&
        !toggle.current.contains(e.target)
      )
        expand(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [expanded]);
  const scope = matches.filter((m) =>
    mine
      ? active
        ? involves(m, active)
        : clubs(m).some((t) => follows(prefs.saved, t))
      : (!league || league === m.league) && fixtureMatches(m.title, query),
  );
  const filtered = scope.filter((m) => !available || !m.pending);
  function switchView(next) {
    if (next === mine) return;
    expand(false);
    setTip(null);
    view(next);
    choose("");
  }
  return (
    <>
      <nav className="views" aria-label="Highlight views">
        <button aria-pressed={!mine} onClick={() => switchView(false)}>
          Latest
        </button>
        <button aria-pressed={mine} onClick={() => switchView(true)}>
          My teams
          {fresh.length > 0 && (
            <span className="count" aria-label={fresh.length + " new"}>
              {fresh.length}
            </span>
          )}
        </button>
      </nav>
      {prefs.temporary && (
        <p role="status">Team preferences are only saved for this visit.</p>
      )}
      {mine && (
        <ClubBar
          teams={teams}
          prefs={prefs}
          active={active}
          choose={choose}
          unread={new Set(fresh.flatMap(clubs))}
        />
      )}
      <div
        hidden={mine}
        className="toolbar"
        ref={toolbar}
        onKeyDown={(e) => {
          if (expanded && e.key === "Escape") {
            expand(false);
            toggle.current.focus();
          }
        }}
      >
        <button
          ref={toggle}
          className="competition-toggle"
          aria-expanded={expanded}
          aria-controls="competitions"
          onClick={() => expand(!expanded)}
        >
          {league && <img alt="" src={logos[league]} />}
          <span className="chosen">{league || "All"}</span>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16">
            <path
              d="M4 6l4 4 4-4"
              stroke="currentColor"
              fill="none"
              strokeWidth="2"
            />
          </svg>
        </button>
        <div
          role="group"
          id="competitions"
          aria-label="League"
          className={"league-bar" + (expanded ? " expanded" : "")}
        >
          {[["", ...leagues.slice(0, 6)], leagues.slice(6)].map((group, i) => (
            <div
              className="league-row"
              key={i}
              ref={i === 0 ? domestic : null}
              role="group"
              aria-label={
                i === 0 ? "Domestic leagues" : "European competitions"
              }
            >
              {group.map((name) => (
                <button
                  type="button"
                  key={name}
                  aria-label={name || "All"}
                  data-label={name || undefined}
                  onMouseEnter={showTip}
                  onFocus={showTip}
                  onMouseLeave={() => setTip(null)}
                  onBlur={() => setTip(null)}
                  aria-pressed={league === name}
                  onClick={() => {
                    if (searching) setSearchLeague(name);
                    else setSavedLeague(name);
                    if (expanded) toggle.current.focus();
                    expand(false);
                  }}
                >
                  {name && (
                    <img
                      className={
                        name === "Ligue 1"
                          ? "mono ligue-mark"
                          : [
                                "Premier League",
                                "Ekstraklasa",
                                "Champions League",
                              ].includes(name)
                            ? "mono"
                            : ""
                      }
                      src={logos[name]}
                      alt=""
                    />
                  )}
                  {name ? (
                    <span className="league-name">
                      <span>{name}</span>
                    </span>
                  ) : (
                    "All"
                  )}
                </button>
              ))}
            </div>
          ))}
        </div>
        {tip && (
          <span
            aria-hidden="true"
            className="league-tip"
            style={{ left: tip.left }}
          >
            {tip.name}
          </span>
        )}
        <TeamSearch
          prefs={prefs}
          teams={teams}
          value={query}
          onChange={(value) => {
            expand(false);
            setQuery(value);
            setSearchLeague("");
          }}
        />
      </div>
      {mine && !active && fresh.length > 0 && (
        <div className="seen-row">
          <button onClick={() => prefs.seen(fresh)}>Mark all as seen</button>
        </div>
      )}
      {filtered.length === 0 &&
        (!mine || Object.keys(prefs.saved).length > 0) && (
          <p role="status">
            {scope.length
              ? "Highlights are pending. Turn off Available only to show these matches."
              : mine
                ? "No matches for these teams yet."
                : "No matches found. Try another team or league."}
          </p>
        )}
      <div className="grid">
        {filtered.map((m) => (
          <button
            type="button"
            className={m.pending ? "card waiting" : "card"}
            disabled={!!m.pending}
            key={m.fixtureId ?? m.id}
            onClick={() => select(m)}
            aria-label={
              (m.pending ? "Awaiting highlights: " : "Play ") + m.title
            }
          >
            <span className="cover">
              {!m.pending && unread.has(keyOf(m)) && (
                <span className="new-tag">NEW</span>
              )}
              {m.pending || spoilers ? (
                <MatchArt match={m} />
              ) : (
                <img
                  className="thumbnail"
                  loading="lazy"
                  src={
                    m.image ??
                    "https://i.ytimg.com/vi/" + m.id + "/hqdefault.jpg"
                  }
                  alt=""
                />
              )}
              {!m.pending && <b>▶</b>}
            </span>
            <span className="details">
              <small>{m.league}</small>
              <strong title={m.title}>{m.title}</strong>
              {m.addedAt && (
                <span className="added">
                  Added{" "}
                  {new Date(m.addedAt).toLocaleString("en-GB", {
                    day: "numeric",
                    month: "short",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              )}
              {m.date ? (
                <time dateTime={m.date}>
                  {new Date(m.date + "T12:00").toLocaleDateString("en-GB", {
                    dateStyle: "medium",
                  })}
                </time>
              ) : (
                <time>Date unavailable</time>
              )}
            </span>
          </button>
        ))}
      </div>
      {selected && (
        <Player
          match={selected}
          unread={unread.has(keyOf(selected))}
          onPlayed={() => prefs.seen([selected])}
          onClose={() => {
            select(null);
            if (location.hash.startsWith("#match/"))
              history.replaceState(
                null,
                "",
                location.pathname + location.search,
              );
          }}
        />
      )}
    </>
  );
}
function Page() {
  const [available, toggleAvailable] = usePreference("available-only");
  const [spoilers, toggleSpoilers] = usePreference("hide-spoilers");
  return (
    <main>
      <header>
        <Brand />
        <div
          className="preferences"
          role="group"
          aria-label="Highlight preferences"
        >
          <label>
            <input
              type="checkbox"
              checked={spoilers}
              onChange={toggleSpoilers}
            />
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <path d="M3 3l18 18M9 5.4A10 10 0 0 1 12 5c6 0 10 7 10 7s-1 2-3 4M6 6.7A18 18 0 0 0 2 12s4 7 10 7c2 0 4-.6 5.5-1.6M10 10a3 3 0 0 0 4 4" />
            </svg>
            Hide spoilers
          </label>
          <label>
            <input
              type="checkbox"
              checked={available}
              onChange={toggleAvailable}
            />
            <svg aria-hidden="true" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="10" />
              <path fill="currentColor" stroke="none" d="M10 7.5v9l7-4.5z" />
            </svg>
            Available only
          </label>
        </div>
      </header>
      <LiveFeed>
        {(data, now) => (
          <App
            data={data}
            now={now}
            available={available}
            spoilers={spoilers}
          />
        )}
      </LiveFeed>
    </main>
  );
}
createRoot(document.getElementById("root")).render(<Page />);
