import React, { useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import matches from "./catalogue.json";
import "./style.css";

const leagues = [...new Set(matches.map((match) => match.league))].sort();
const normalize = (text) =>
  text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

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
      <iframe
        title={match.title}
        src={
          "https://www.youtube-nocookie.com/embed/" +
          match.id +
          "?hl=en&autoplay=1&playsinline=1"
        }
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
        allowFullScreen
      />
    </dialog>
  );
}

function App() {
  const [league, setLeague] = useState("");
  const [query, setQuery] = useState("");
  const [selected, select] = useState(null);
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
      <h1>
        Match highlights<span>.</span>
      </h1>
      <section aria-label="Filter matches">
        <select
          aria-label="League"
          value={league}
          onChange={(e) => setLeague(e.target.value)}
        >
          <option value="">All leagues</option>
          {leagues.map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
        <input
          type="search"
          aria-label="Search teams"
          placeholder="Search teams"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
      </section>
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
      {selected && <Player match={selected} onClose={() => select(null)} />}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
