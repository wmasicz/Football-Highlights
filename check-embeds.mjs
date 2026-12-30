import { spawnSync } from "node:child_process";
const result = spawnSync(
  process.execPath,
  ["backend/process.mjs", "candidates.json"],
  { stdio: "inherit", windowsHide: true },
);
process.exitCode = result.status ?? 1;
