import { createServer } from "vite";
import { spawn } from "node:child_process";
const server = await createServer({
  server: {
    host: "127.0.0.1",
    strictPort: true,
    fs: {
      deny: [".env", ".env.*", "*.{crt,pem}", "**/.git/**", "**/.local/**"],
    },
    watch: { ignored: ["**/.local/**"] },
  },
});
await server.listen();
server.printUrls();
const worker = spawn(process.execPath, ["backend/sync.mjs", "--watch"], {
  stdio: "inherit",
  windowsHide: true,
});
process.on("exit", () => worker.kill());
server.httpServer.once("close", () => worker.kill());
