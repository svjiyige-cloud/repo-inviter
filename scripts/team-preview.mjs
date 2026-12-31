import { randomBytes } from "node:crypto";
import { spawn } from "node:child_process";
import { createRequire } from "node:module";

const port = process.env.PORT || "3471";
const next = createRequire(import.meta.url).resolve("next/dist/bin/next");
const child = spawn(process.execPath, [next, "dev", "-H", "localhost", "-p", port], {
  stdio: "inherit",
  env: {
    ...process.env,
    TEAM_ORIGIN: "http://localhost:" + port,
    TEAM_PREVIEW: "1",
    TEAM_SESSION_SECRET: randomBytes(32).toString("hex"),
    DATABASE_URL: "",
    TEAM_DATABASE_URL: "",
  },
});
child.on("exit", (code) => {
  process.exitCode = code ?? 0;
});
