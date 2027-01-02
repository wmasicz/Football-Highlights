# Football Highlights

Use Node.js 26, Microsoft Edge and npm ci. Run npm run dev from the project directory. The local site listens at http://127.0.0.1:5173/. It serves the last saved catalogue while the background worker updates it.

## Hosted beta

[Refresh football highlights](https://github.com/wmasicz/Football-Highlights/actions/workflows/highlights.yml) runs from master at minute 23 every four hours UTC. GitHub may delay scheduled jobs. Use Run workflow on master for an extra pass. No local computer is required.

The job checks out modernization, tests it and runs backend/rolling.mjs in a clean checkout. It checks recent rounds for completed fixtures from the last 14 days, searches club feeds and broadcasters and checks candidate playback in Chrome on the Pages domain. The runner's region can affect availability. Previously published entries stay in place when sources fail. The job commits verified additions to modernization, updates only beta/ on gh-pages and checks the published bundle. A concurrent change stops a stale push. The next run rebuilds from the latest branch.

Run npm run status to check the workflow and public beta without starting a refresh. It exits unsuccessfully if the schedule is disabled, the last completed attempt failed, no recent success is available within nine hours or the site cannot be read. Inspect the Actions summary and failed step for details. Partial results may be published before an incomplete run is flagged. A finished game can await a verified video for several passes. The queue in src/awaiting.json survives clean runs. Recent fixtures are retried every pass. Five older games rotate through each run. After an unsuccessful first pass the worker searches again with alternate names and languages, checks new IDs, and keeps any verified backup videos. Waiting cards disappear 48 hours after first detection, independently of background retries.

## Live catalogue

The site reads data/version.json on load, every three minutes while visible and on returning to the tab. It loads data/matches.json only when the version changes. A version mismatch or failed request leaves the previous list in memory. The two switches persist in local storage. Hide spoilers replaces thumbnails only until the external player opens.

The hosted build uses node backend/build-beta.mjs published/beta to reuse unchanged assets and validate the generated site. Run npm run build for a standalone dist folder or npm run data to update only the two JSON files in an existing build. Run node check-refresh.mjs after building for a browser test of live replacement.

## Local synchronisation

- npm run refresh runs one pass. npm run sync runs the worker alone. The dev server already starts a worker. The local database updates only while the worker is running. It is separate from GitHub Actions. SQLite records the last successful local pass in jobs and the current attempt in refresh_state. Workers check every five minutes and wait four hours after success or 15 minutes after failure. An abandoned lock expires after ten minutes.
- The UEFA match feed supplements missing fixtures in European competitions, including qualifiers only when a Polish club participates. TheSportsDB's public test API supplies recent results, rounds, team profiles and video links. Requests are cached and spaced out. The worker backs off on HTTP 429. Check the provider’s production terms before public deployment.
- The worker checks recent rounds and fills gaps back to round one of the current season. It skips older complete rounds. It retains history, including postponed fixtures. To request a specific round in PowerShell set SEASON and ROUND_<competition ID> in the environment for backend/fixtures.mjs. IDs are in backend/store.mjs.
- backend/club-channels.json contains initial club mappings. The worker discovers additional profiles in batches and checks public YouTube channel feeds. Club uploads are matched by opponent, publication date and highlight keywords. Matching is heuristic. Channel availability and playback vary by location.
- For private use, backend/portugal.mjs checks official VSPORTS embeds for missing Primeira Liga fixtures in 2026/27. It matches both clubs and round, then confirms playback in Edge before saving the player and thumbnail URLs in backend/vsports.json. Keep the official player intact. Review https://vsports.pt/termos_condicoes before deploying elsewhere.
- Edge checks the entire pending queue and updates the catalogue every 50 checks and at completion. Verified players must advance and decode frames. Only metadata and IDs are stored. A player error triggers a switch when another verified video exists. Only verified highlights appear in the catalogue. Fixtures without videos stay in the coverage report.
- The worker searches broadcaster and club uploads for uncovered matches from the last 14 days. For a season backfill run node backend/broadcasts.mjs 2026-2027 --pairs followed by node backend/process.mjs. Successful queries are cached for a day. Use node backend/process.mjs --retry to recheck failed sources for missing fixtures.
- npm run coverage regenerates the catalogue and .local/coverage.json from .local/football.sqlite. Counts refer to completed fixtures received from the provider. Unmatched manually curated clips can appear on the site without contributing to round coverage. Pending and unplayable clips both count as missing until verified.
- node check-embeds.mjs tests manual candidates from candidates.json. Each entry contains competition, fixture, YouTube ID and optionally date (YYYY-MM-DD).

## Validation

Use npm test for unit tests and npm run smoke with the local server running for live Edge tests. npm run build produces a static snapshot in dist. A static deployment has no worker.
