#!/usr/bin/env node
// Runs beside every `dev` task (turbo.json "with") and keeps `ssh ppidk-db` open, so DATABASE_URL can
// point at 127.0.0.1:3307 (docs/development.md). It never fails `pnpm dev`: without the tunnel the
// apps still start and only pages that read the database fail.
import { spawn } from "node:child_process";

const OPEN_MS = 10_000; // ssh that ran this long had the tunnel open, so a later drop is retried
const RETRY_MS = 5_000;
let wasOpen = false;

function open() {
  const started = Date.now();
  const ssh = spawn("ssh", ["-N", "-o", "BatchMode=yes", "ppidk-db"], { stdio: "inherit" });
  ssh.on("error", (error) => console.warn(`ssh did not start: ${error.message}`));
  ssh.on("close", () => {
    wasOpen ||= Date.now() - started >= OPEN_MS;
    if (wasOpen) {
      console.warn("Database tunnel closed; reconnecting.");
      setTimeout(open, RETRY_MS);
    } else {
      console.warn("Database tunnel not opened (ssh says why above); the apps run without it.");
    }
  });
}

open();
