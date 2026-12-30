import { all } from "./store.mjs";
import { publish, seed } from "./publish.mjs";
seed();
publish();
console.table(
  all(`SELECT league,season,round,sum(finished) played,
sum(finished AND EXISTS(SELECT 1 FROM clips WHERE game=g.id AND state='ok')) available
FROM games g GROUP BY league,season,round ORDER BY league,MAX(date) DESC`),
);
console.log(
  "Club channels",
  all("SELECT count(channel) linked,count(*) total FROM clubs")[0],
);
console.log("See .local/coverage.json for missing fixtures.");
