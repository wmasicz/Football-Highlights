import { snapshot } from "./backend/export.mjs";
export default {
  plugins: [
    {
      name: "live-match-data",
      configureServer(server) {
        server.middlewares.use((req, res, next) => {
          const name = req.url
            .split("?")[0]
            .match(/^\/data\/(version\.json|matches\.json)$/)?.[1];
          if (!name) return next();
          res.setHeader("Content-Type", "application/json");
          res.setHeader("Cache-Control", "no-store");
          res.end(snapshot()[name]);
        });
      },
    },
  ],
};
