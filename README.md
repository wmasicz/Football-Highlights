# Football Highlights

Use Node.js 26, Microsoft Edge and npm ci. Run npm run dev from the project directory. The local site listens at http://127.0.0.1:5173/. It serves the last saved catalogue while the background worker updates it.

## Synchronisation

- npm run refresh runs one pass. npm run sync runs the worker alone. The dev server already starts a worker. SQLite coordinates workers and the four-hour schedule. Updates only run while the machine and worker are running.
- TheSportsDB's public test API supplies recent results, rounds, team profiles and video links. Requests are cached and spaced out. The worker backs off on HTTP 429. Check the provider’s production terms before public deployment.
- The worker requests the latest known round and its predecessor. It retains history, including postponed fixtures. To request a specific round in PowerShell set SEASON and ROUND_<competition ID> in the environment for backend/fixtures.mjs. IDs are in backend/store.mjs.
- backend/club-channels.json contains initial club mappings. The worker discovers additional profiles in batches and checks public YouTube channel feeds. Club uploads are matched by opponent, publication date and highlight keywords. Matching is heuristic. Channel availability and playback vary by location.
- Edge checks a batch of up to 20 candidates per pass. Verified players must advance and decode frames. Only metadata and IDs are stored. A player error triggers a switch when another verified video exists. The catalogue displays up to 20 fixtures per competition. The database retains older records.
- npm run coverage regenerates the catalogue and .local/coverage.json from .local/football.sqlite. Counts refer to completed fixtures received from the provider. Unmatched manually curated clips can appear on the site without contributing to round coverage. Pending and unplayable clips both count as missing until verified.
- node check-embeds.mjs tests manual candidates from candidates.json. Each entry contains competition, fixture, YouTube ID and optionally date (YYYY-MM-DD).

## Validation

Use npm test for unit tests and npm run smoke with the local server running for live Edge tests. npm run build produces a static snapshot in dist. A static deployment has no worker.
