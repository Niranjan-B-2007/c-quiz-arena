import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const rootDir = path.resolve(import.meta.dirname, "..");
const outDir = path.join(rootDir, "pendrive-release");
const binDir = path.join(outDir, "bin");
const dataDir = path.join(outDir, "data");
const publicOutDir = path.join(outDir, "public");

if (process.platform !== "win32" || process.arch !== "x64") {
  console.warn(`Warning: bundling Node binary from ${process.platform}/${process.arch} (expected win32/x64).`);
}

const practiceSeedPath = path.join(rootDir, "data", "practice-seed.sql");
const bossSeedPath = path.join(rootDir, "data", "boss-seed.sql");
const rankedSeedPath = path.join(rootDir, "data", "ranked-seed.sql");
const migrationPath = path.join(rootDir, "migrations", "0001_init.sql");
const gateMigrationPath = path.join(rootDir, "migrations", "0002_gate.sql");
const entryMigrationPath = path.join(rootDir, "migrations", "0003_entry_passes.sql");
const progressionMigrationPath = path.join(rootDir, "migrations", "0004_players_progression.sql");
const adminMigrationPath = path.join(rootDir, "migrations", "0005_admin_settings.sql");

if (!fs.existsSync(practiceSeedPath) || !fs.existsSync(bossSeedPath) || !fs.existsSync(rankedSeedPath)) {
  console.error("Missing seed SQL files. Run `npm run verify:questions` first.");
  process.exit(1);
}

fs.rmSync(outDir, { recursive: true, force: true });
fs.mkdirSync(binDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(publicOutDir, { recursive: true });

// 1. Copy portable Windows x64 Node.js binary
const nodeDest = path.join(binDir, "node.exe");
fs.copyFileSync(process.execPath, nodeDest);

// 2. Copy static web assets & portable runtime files
fs.cpSync(path.join(rootDir, "public"), publicOutDir, { recursive: true });
fs.copyFileSync(path.join(rootDir, "portable", "server.mjs"), path.join(outDir, "server.mjs"));
fs.copyFileSync(path.join(rootDir, "src", "scoring.mjs"), path.join(outDir, "scoring.mjs"));
fs.copyFileSync(path.join(rootDir, "src", "gate.mjs"), path.join(outDir, "gate.mjs"));
fs.copyFileSync(path.join(rootDir, "src", "admin.mjs"), path.join(outDir, "admin.mjs"));
fs.copyFileSync(path.join(rootDir, "portable", "START.bat"), path.join(outDir, "START.bat"));
fs.copyFileSync(path.join(rootDir, "portable", "STOP.bat"), path.join(outDir, "STOP.bat"));
fs.copyFileSync(path.join(rootDir, "portable", "autorun.inf"), path.join(outDir, "autorun.inf"));
fs.copyFileSync(path.join(rootDir, "portable", "usb-watcher.ps1"), path.join(outDir, "usb-watcher.ps1"));
fs.copyFileSync(path.join(rootDir, "portable", "INSTALL-AUTO-LAUNCH-THIS-PC.bat"), path.join(outDir, "INSTALL-AUTO-LAUNCH-THIS-PC.bat"));
fs.copyFileSync(path.join(rootDir, "portable", "REMOVE-AUTO-LAUNCH-THIS-PC.bat"), path.join(outDir, "REMOVE-AUTO-LAUNCH-THIS-PC.bat"));
fs.copyFileSync(path.join(rootDir, "portable", "README.md"), path.join(outDir, "README.md"));

// 3. Create & seed pendrive SQLite DB with synchronous=FULL
const dbPath = path.join(dataDir, "quiz.db");
const db = new DatabaseSync(dbPath);
db.exec("PRAGMA journal_mode = DELETE;");
db.exec("PRAGMA synchronous = FULL;");
db.exec(fs.readFileSync(migrationPath, "utf8"));
db.exec(fs.readFileSync(gateMigrationPath, "utf8"));
db.exec(fs.readFileSync(entryMigrationPath, "utf8"));
db.exec(fs.readFileSync(progressionMigrationPath, "utf8"));
db.exec(fs.readFileSync(adminMigrationPath, "utf8"));
db.exec("ALTER TABLE leaderboard ADD COLUMN synced INTEGER NOT NULL DEFAULT 0;");
db.exec(fs.readFileSync(practiceSeedPath, "utf8"));
db.exec(fs.readFileSync(bossSeedPath, "utf8"));
db.exec(fs.readFileSync(rankedSeedPath, "utf8"));

const counts = db
  .prepare("SELECT mode, difficulty, COUNT(*) as count FROM questions GROUP BY mode, difficulty ORDER BY mode, difficulty")
  .all();
db.close();

// 4. Manage gitignored sync-config.json & .dev.vars without ever committing secrets
const rootSyncConfigPath = path.join(rootDir, "sync-config.json");
let syncCfg;
if (fs.existsSync(rootSyncConfigPath)) {
  syncCfg = JSON.parse(fs.readFileSync(rootSyncConfigPath, "utf8"));
} else {
  syncCfg = {
    cloudUrl: "https://c-quiz-arena.your-subdomain.workers.dev",
    syncKey: crypto.randomBytes(32).toString("hex"),
    syncIntervalMs: 10000,
  };
  fs.writeFileSync(rootSyncConfigPath, JSON.stringify(syncCfg, null, 2) + "\n", "utf8");
}
fs.writeFileSync(path.join(outDir, "sync-config.json"), JSON.stringify(syncCfg, null, 2) + "\n", "utf8");

const devVarsPath = path.join(rootDir, ".dev.vars");
if (!fs.existsSync(devVarsPath)) {
  fs.writeFileSync(devVarsPath, `SYNC_SECRET=${syncCfg.syncKey}\n`, "utf8");
}

console.log("Built portable pendrive bundle at:", outDir);
console.log("Bundled Node.js:", `${process.version} (${process.platform}/${process.arch})`);
console.log("Seeded SQLite DB:", dbPath);
console.log("Question counts:", counts);
