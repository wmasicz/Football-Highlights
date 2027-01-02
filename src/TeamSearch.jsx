import { Star } from "./MyTeams";
import React, { useState, useRef } from "react";
import badges from "./badges.json";
import { normalize, teamMatches } from "./search";
export default function TeamSearch({ teams, value, onChange, prefs }) {
  const input = useRef();
  const [open, show] = useState(false);
  const [index, focus] = useState(-1);
  const q = normalize(value);
  const options =
    q && open
      ? teams
          .filter((t) => teamMatches(t, q))
          .sort(
            (a, b) =>
              Number(normalize(b).startsWith(q)) -
                Number(normalize(a).startsWith(q)) || a.localeCompare(b),
          )
          .slice(0, 6)
      : [];
  function change(text, editing = false) {
    onChange(text);
    focus(-1);
    show(editing);
  }
  return (
    <div
      className="team-search"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false);
      }}
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      >
        <circle cx="10.5" cy="10.5" r="7" />
        <path d="m16 16 5 5" />
      </svg>
      <input
        ref={input}
        type="search"
        role="combobox"
        aria-label="Search teams"
        aria-controls="team-list"
        aria-expanded={!!options.length}
        aria-autocomplete="list"
        aria-activedescendant={options[index] ? "team-" + index : undefined}
        placeholder="Search teams"
        value={value}
        onChange={(e) => change(e.target.value, true)}
        onFocus={() => show(true)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            if (options.length) show(false);
            else change("");
          }
          if (["ArrowDown", "ArrowUp"].includes(e.key)) {
            e.preventDefault();
            show(true);
            if (options.length)
              focus(
                e.key === "ArrowDown"
                  ? (index + 1) % options.length
                  : index <= 0
                    ? options.length - 1
                    : index - 1,
              );
          }
          if (e.key === "Enter") {
            if (options[index]) change(options[index]);
            else show(false);
          }
        }}
      />
      {value && (
        <button
          className="clear"
          aria-label="Clear search"
          onClick={() => {
            input.current.focus();
            change("");
          }}
        >
          ×
        </button>
      )}
      <ul
        id="team-list"
        role="listbox"
        aria-label="Teams"
        hidden={!options.length}
      >
        {options.map((team, i) => (
          <li key={team} role="presentation">
            <span
              className="team-option"
              role="option"
              id={"team-" + i}
              aria-selected={index === i}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => change(team)}
            >
              {badges[team] && (
                <img
                  src={badges[team]}
                  alt=""
                  onError={(e) => (e.currentTarget.hidden = true)}
                />
              )}
              {team}
            </span>
            <Star team={team} prefs={prefs} />
          </li>
        ))}
      </ul>
    </div>
  );
}
