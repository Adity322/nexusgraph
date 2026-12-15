
import { spawn } from "node:child_process";

const npm = process.platform === "win32" ? "npm.cmd" : "npm";

const processes = [
  spawn(npm, ["run", "start:web"], { stdio: "inherit" }),
  spawn(npm, ["run", "worker"], { stdio: "inherit" }),
];

let shuttingDown = false;

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of processes) {
    if (!child.killed) child.kill("SIGTERM");
  }

  process.exitCode = code;
}

for (const child of processes) {
  child.on("error", (error) => {
    console.error("[startup] Failed to start process:", error);
    shutdown(1);
  });

  child.on("exit", (code, signal) => {
    if (!shuttingDown) {
      console.error(
        `[startup] Process exited unexpectedly: code=${code}, signal=${signal}`
      );
      shutdown(code ?? 1);
    }
  });
}

process.on("SIGTERM", () => shutdown(0));
process.on("SIGINT", () => shutdown(0));
