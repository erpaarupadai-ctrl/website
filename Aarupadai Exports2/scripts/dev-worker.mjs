import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";

const node = process.execPath;
const vite = "node_modules/vite/bin/vite.js";
const wrangler = "node_modules/wrangler/bin/wrangler.js";
const port = process.env.PORT || "8080";
process.env.XDG_CONFIG_HOME ||= `${process.cwd()}/.wrangler/user-config`;
const children = new Set();

function start(command, args, options = {}) {
  const child = spawn(command, args, { stdio: "inherit", ...options });
  children.add(child);
  child.once("exit", () => children.delete(child));
  return child;
}

function build() {
  return new Promise((resolve, reject) => {
    const child = start(node, [vite, "build"]);
    child.once("error", reject);
    child.once("exit", (code) => code === 0 ? resolve() : reject(new Error(`Vite build exited with code ${code}`)));
  });
}

function applyLocalMigrations() {
  return new Promise((resolve, reject) => {
    const child = start(node, [
      wrangler,
      "d1",
      "migrations",
      "apply",
      "aarupadai-stitching-job-orders",
      "--local",
      "--persist-to",
      ".wrangler/state",
      "--config",
      "wrangler.toml",
      "--force",
    ]);
    child.once("error", reject);
    child.once("exit", (code) => code === 0 ? resolve() : reject(new Error(`D1 migrations exited with code ${code}`)));
  });
}

function repairLocalSchema() {
  return import("node:sqlite").then(({ DatabaseSync }) => {
    const databaseDirectory = ".wrangler/state/v3/d1/miniflare-D1DatabaseObject";
    const databasePath = readdirSync(databaseDirectory)
      .filter((file) => file.endsWith(".sqlite"))
      .map((file) => `${databaseDirectory}/${file}`)
      .find((file) => {
        const candidate = new DatabaseSync(file, { readOnly: true });
        try {
          return candidate.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'stitching_job_orders'").get() !== undefined;
        } finally {
          candidate.close();
        }
      });
    if (!databasePath) throw new Error("Could not locate local D1 database with stitching_job_orders table.");
    const database = new DatabaseSync(databasePath);
    try {
      const addMissingColumns = (table, columns) => {
        const existing = new Set(database.prepare(`PRAGMA table_info(${table})`).all().map((column) => column.name));
        for (const [name, definition] of columns) {
          if (!existing.has(name)) database.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${definition}`);
        }
      };
      addMissingColumns("stitching_job_orders", [["pi_total_pieces", "REAL"]]);
    } finally {
      database.close();
    }
  });
}

function stop() {
  for (const child of children) child.kill("SIGTERM");
}

async function waitForWorker(worker) {
  const endpoint = `http://localhost:${port}/api/stitching/job-orders`;
  const deadline = Date.now() + 90_000;
  while (Date.now() < deadline) {
    if (worker.exitCode !== null) throw new Error(`Wrangler exited with code ${worker.exitCode}`);
    try {
      const response = await fetch(endpoint, { signal: AbortSignal.timeout(2_000) });
      if (response.ok) return;
    } catch {
      // Wrangler is still starting.
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("Wrangler did not become ready on the development port.");
}

process.once("SIGINT", stop);
process.once("SIGTERM", stop);

try {
  await build();
  const remote = process.env.WRANGLER_REMOTE === "true";
  if (!remote) {
    await applyLocalMigrations();
    await repairLocalSchema();
  }
  const modeArgs = remote ? ["--remote"] : ["--persist-to", ".wrangler/state"];
  const worker = start(node, [wrangler, "dev", ".output/server/index.mjs", "--config", ".output/server/wrangler.json", ...modeArgs, "--port", port, "--show-interactive-dev-session", "false"]);
  await waitForWorker(worker);
} catch (error) {
  console.error(error);
  stop();
  process.exitCode = 1;
}
