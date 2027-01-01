# Football Highlights

Use Node.js 26, Microsoft Edge and npm ci. Run npm run dev from the project directory. The local site listens at http://127.0.0.1:5173/. It serves the last saved catalogue while the background worker updates it.

## Synchronisation

- npm run refresh runs one pass. npm run sync runs the worker alone. The dev server already starts a worker. SQLite coordinates workers and the four-hour schedule. Updates only run while the machine and worker are running.
- The UEFA match feed supplements missing fixtures in European competitions, including qualifiers only when a Polish club participates. TheSportsDB's public test API supplies recent results, rounds, team profiles and video links. Requests are cached and spaced out. The worker backs off on HTTP 429. Check the provider’s production terms before public deployment.
- The worker checks recent rounds and fills gaps back to round one of the current season. It skips older complete rounds. It retains history, including postponed fixtures. To request a specific round in PowerShell set SEASON and ROUND_<competition ID> in the environment for backend/fixtures.mjs. IDs are in backend/store.mjs.
- backend/club-channels.json contains initial club mappings. The worker discovers additional profiles in batches and checks public YouTube channel feeds. Club uploads are matched by opponent, publication date and highlight keywords. Matching is heuristic. Channel availability and playback vary by location.
- For private use, backend/portugal.mjs checks official VSPORTS embeds for missing Primeira Liga fixtures in 2026/27. It matches both clubs and round, then confirms playback in Edge before saving the player and thumbnail URLs in backend/vsports.json. Keep the official player intact. Review https://vsports.pt/termos_condicoes before deploying elsewhere.
- Edge checks the entire pending queue and updates the catalogue every 50 checks and at completion. Verified players must advance and decode frames. Only metadata and IDs are stored. A player error triggers a switch when another verified video exists. Only verified highlights appear in the catalogue. Fixtures without videos stay in the coverage report.
- The worker searches broadcaster and club uploads for uncovered matches from the last ten days. For a season backfill run node backend/broadcasts.mjs 2026-2027 --pairs followed by node backend/process.mjs. Successful queries are cached for a day. Use node backend/process.mjs --retry to recheck failed sources for missing fixtures.
- npm run coverage regenerates the catalogue and .local/coverage.json from .local/football.sqlite. Counts refer to completed fixtures received from the provider. Unmatched manually curated clips can appear on the site without contributing to round coverage. Pending and unplayable clips both count as missing until verified.
- node check-embeds.mjs tests manual candidates from candidates.json. Each entry contains competition, fixture, YouTube ID and optionally date (YYYY-MM-DD).

## Validation

Use npm test for unit tests and npm run smoke with the local server running for live Edge tests. npm run build produces a static snapshot in dist. A static deployment has no worker.
