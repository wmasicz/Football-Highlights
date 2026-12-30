import React, { useEffect, useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import { day, feed } from "./feed";
import "./style.css";

const format = (date) =>
  new Date(date + "T12:00").toLocaleDateString("pl-PL", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

function Player({ match }) {
  const dialog = useRef();
  const [index, setIndex] = useState(0);
  const video = match.videos[index];
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  return (
    <dialog
      ref={dialog}
      onClose={() => {
        location.replace("#/");
      }}
      aria-label={match.title}
    >
      <form method="dialog">
        <button aria-label="Zamknij">✕</button>
      </form>
      <small>
        {match.league} · {format(match.date)}
      </small>
      <h2>{match.title}</h2>
      <iframe
        src={video.src}
        title={match.title}
        allowFullScreen
        allow="encrypted-media; picture-in-picture"
      />
      {match.videos.length > 1 &&
        match.videos.map((v, i) => (
          <button
            key={i}
            aria-pressed={i === index}
            onClick={() => setIndex(i)}
          >
            {v.title}
          </button>
        ))}
      <p>
        <a href={video.link} target="_blank" rel="noreferrer">
          Otwórz w {video.title === "YouTube" ? "YouTube" : "Scorebat"} ↗
        </a>
      </p>
    </dialog>
  );
}

function App() {
  const [period, setPeriod] = useState(
    location.hash.startsWith("#/match_details/") ? "archive" : "week",
  );
  const [league, setLeague] = useState("");
  const [search, setSearch] = useState("");
  const [rows, setRows] = useState([]);
  const [status, setStatus] = useState("loading");
  const [retry, reload] = useState(0);
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const sync = () => setHash(location.hash);
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);
  useEffect(() => {
    let active = true;
    setStatus("loading");
    setRows([]);
    setLeague("");
    const dates =
      period === "week"
        ? Array.from({ length: 7 }, (_, i) => day(i))
        : [period];
    Promise.allSettled(dates.map(feed)).then((results) => {
      if (!active) return;
      const failed = results.filter((r) => r.status === "rejected").length;
      setRows(results.flatMap((r) => r.value || []));
      setStatus(failed === dates.length ? "error" : failed ? "partial" : "ok");
    });
    return () => {
      active = false;
    };
  }, [period, retry]);
  const matches = rows.filter(
    (m) =>
      (!league || league === m.league) &&
      m.title.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const selected = rows.find((m) => hash === "#/match_details/" + m.id);
  return (
    <main>
      <header>
        <strong>
          ⚽ Football <em>Highlights</em>
        </strong>
        <span>
          Źródło · {period === "archive" ? "Scorebat" : "TheSportsDB"}
        </span>
      </header>
      <h1>
        Skróty meczów<span>.</span>
      </h1>
      <nav>
        {[
          ["week", "Ostatnie 7 dni"],
          ["date", "Wybierz dzień"],
          ["archive", "Archiwum 2026"],
        ].map(([key, label]) => (
          <button
            key={key}
            aria-pressed={
              key === period || (key === "date" && period.includes("-"))
            }
            onClick={() => setPeriod(key === "date" ? day(1) : key)}
          >
            {label}
          </button>
        ))}
      </nav>
      <section>
        {period.includes("-") && (
          <input
            aria-label="Dzień"
            type="date"
            max={day()}
            value={period}
            onChange={(e) => e.target.value && setPeriod(e.target.value)}
          />
        )}
        <input
          type="search"
          aria-label="Szukaj drużyny"
          placeholder="Szukaj drużyny…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select
          aria-label="Liga"
          value={league}
          onChange={(e) => setLeague(e.target.value)}
        >
          <option value="">Wszystkie rozgrywki</option>
          {[...new Set(rows.map((m) => m.league))].sort().map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </section>
      <p role="status">
        {status === "loading"
          ? "Pobieranie skrótów…"
          : status === "error"
            ? "Nie udało się pobrać skrótów."
            : status === "partial"
              ? "Brakuje danych z części dni."
              : !matches.length
                ? "Brak wyników. Zmień datę lub filtry."
                : period === "archive"
                  ? "Archiwalne nagrania z kwietnia 2026."
                  : "Wybrane mecze · " + matches.length}
        {["partial", "error"].includes(status) && (
          <button onClick={() => reload(retry + 1)}>Spróbuj ponownie</button>
        )}
      </p>
      <div className="grid">
        {matches.map((m) => (
          <a
            key={m.id}
            href={
              period === "archive"
                ? "#/match_details/" + m.id
                : m.videos[0].link
            }
            target={period === "archive" ? undefined : "_blank"}
            rel="noopener noreferrer"
          >
            <div className="cover">
              <img loading="lazy" src={m.image} alt="" />
              <b>▶</b>
            </div>
            <article>
              <small>{m.league}</small>
              <h2>{m.title}</h2>
              {format(m.date)} {period !== "archive" && " · YouTube ↗"}
            </article>
          </a>
        ))}
      </div>
      {selected && <Player match={selected} />}
    </main>
  );
}
createRoot(document.getElementById("root")).render(<App />);
