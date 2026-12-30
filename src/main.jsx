import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import matches from "./catalogue.json";
import "./style.css";

import { leagues } from "./leagues.js";
const normalize = (text) =>
  text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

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

function Video({ match }) {
  const host = useRef();
  const [state, setState] = useState("loading");
  const [source, switchSource] = useState(0);
  const clip = source === 0 ? match.id : match.alternatives[source - 1];
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true,
      player;
    const root = host.current;
    const frame = document.createElement("iframe");
    frame.title = match.title;
    frame.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    frame.src =
      "https://www.youtube-nocookie.com/embed/" +
      clip +
      "?hl=en&playsinline=1&enablejsapi=1&origin=" +
      encodeURIComponent(location.origin);
    root.replaceChildren(frame);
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
                target.mute();
                target.playVideo();
              }
            },
            onStateChange: ({ data }) => {
              if (data === 1) update("playing");
            },
            onAutoplayBlocked: () => update("manual"),
            onError: () => {
              if (!active) return;
              if (source < (match.alternatives?.length ?? 0)) {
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
      clearTimeout(timer);
      player?.destroy();
      root.replaceChildren();
    };
  }, [clip, attempt]);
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
                  location.origin + location.pathname + "#match/" + match.id
                }
              />
            </>
          )}
        </div>
      )}
    </>
  );
}
function Player({ match, onClose }) {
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
      <Video match={match} />{" "}
    </dialog>
  );
}

import premierLeague from "./marks/premier-league.png";
import laLiga from "./marks/la-liga.png";
import bundesliga from "./marks/bundesliga.png";
import serieA from "./marks/serie-a.png";
import ligue1 from "./marks/ligue-1.png";

import ekstraklasa from "./marks/196.png";
import portugal from "./marks/61.png";
import champions from "./marks/42.png";
import europa from "./marks/73.png";
import conference from "./marks/10216.png";
const logos = {
  Ekstraklasa: ekstraklasa,
  "Primeira Liga": portugal,
  "Champions League": champions,
  "Europa League": europa,
  "Conference League": conference,
  "Premier League": premierLeague,
  "La Liga": laLiga,
  Bundesliga: bundesliga,
  "Serie A": serieA,
  "Ligue 1": ligue1,
};
function App() {
  const [league, setLeague] = useState("");
  const [query, setQuery] = useState("");
  const [selected, select] = useState(() =>
    matches.find(
      (m) =>
        location.hash === "#match/" + m.id ||
        m.alternatives?.some((id) => location.hash === "#match/" + id),
    ),
  );
  const filtered = matches.filter(
    (m) =>
      (!league || league === m.league) &&
      normalize(m.title).includes(normalize(query.trim())),
  );
  return (
    <main>
      <header>
        <strong>
          ⚽ Football <em>Highlights</em>
        </strong>
      </header>
      <div className="heading">
        <h1>
          Match highlights<span>.</span>
        </h1>
        <label className="team-search">
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <circle cx="10.5" cy="10.5" r="7" />
            <path d="m16 16 5 5" />
          </svg>
          <input
            type="search"
            aria-label="Search teams"
            placeholder="Search teams"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
      </div>
      <div role="group" aria-label="League" className="league-bar">
        {["", ...leagues].map((name) => (
          <button
            type="button"
            key={name}
            aria-pressed={league === name}
            onClick={(e) => {
              setLeague(name);
              e.currentTarget.scrollIntoView({
                block: "nearest",
                inline: "nearest",
              });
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
            {name || "All"}
          </button>
        ))}
      </div>{" "}
      <p role="status">
        {filtered.length
          ? filtered.length === 1
            ? "1 match"
            : filtered.length + " matches"
          : "No matches found. Try another team or league."}
      </p>
      <div className="grid">
        {filtered.map((m) => (
          <button
            type="button"
            className="card"
            key={m.id}
            onClick={() => select(m)}
            aria-label={"Play " + m.title}
          >
            <span className="cover">
              <img
                loading="lazy"
                src={"https://i.ytimg.com/vi/" + m.id + "/hqdefault.jpg"}
                alt=""
              />
              <b>▶</b>
            </span>
            <span className="details">
              <small>{m.league}</small>
              <strong>{m.title}</strong>
              {m.date && (
                <time dateTime={m.date}>
                  {new Date(m.date + "T12:00").toLocaleDateString("en-GB", {
                    dateStyle: "medium",
                  })}
                </time>
              )}
            </span>
          </button>
        ))}
      </div>
      {selected && (
        <Player
          match={selected}
          onClose={() => {
            select(null);
            if (location.hash.startsWith("#match/"))
              history.replaceState(null, "", location.pathname);
          }}
        />
      )}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
