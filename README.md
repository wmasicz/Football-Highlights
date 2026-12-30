# Football Highlights

Run npm ci and npm run dev with Node.js LTS. The English interface filters by league and team. Clicking a match opens an embedded player on the same page. Playback requires internet access and may change with region or publisher restrictions.

## Local catalogue

The app reads src/catalogue.json. It stores metadata and YouTube IDs only. The site does not call a sports API when visitors browse.

Run npm run refresh locally with Microsoft Edge installed. It checks TheSportsDB's public test feed for the previous five calendar days and the entries in candidates.json. Each manual entry is an array containing league, fixture, YouTube ID and optional ISO date. Only candidates whose embedded player advances in the local test are added. Older entries outside the batch remain until displaced by the 100-entry cap. Review the catalogue diff before publishing. Refresh is manual. Check the provider's production terms before deploying.

## Checks

- npm test runs unit tests.
- npm run smoke uses Edge with the dev server running on http://127.0.0.1:5173/ and checks filters, layout and one live embedded player.
- npm run build produces a static site in dist.
