import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  buildScoresCsv,
  extractAdminPassword,
  timingSafeEqualStr,
} from "./admin.mjs";
import {
  BADGE_CATALOG,
  computeRankedXp,
  computeTopicBreakdown,
  evaluateRankedAnswer,
  evaluateUnlockedBadges,
  QUESTIONS_PER_ROUND,
  ROUND_ORDER,
  selectBalancedRoundQuestions,
  TIME_LIMITS_MS,
  TOTAL_RANKED_QUESTIONS,
} from "./scoring.mjs";

const ROOT_DIR = import.meta.dirname;
const PUBLIC_DIR = fs.existsSync(path.join(ROOT_DIR, "public"))
  ? path.join(ROOT_DIR, "public")
  : path.resolve(ROOT_DIR, "..", "public");
const DATA_DIR = fs.existsSync(path.join(ROOT_DIR, "data"))
  ? path.join(ROOT_DIR, "data")
  : path.resolve(ROOT_DIR, "..", "data");
const DB_PATH = path.join(DATA_DIR, "quiz.db");
const RUNTIME_PATH = path.join(DATA_DIR, ".runtime.json");
const SYNC_CONFIG_PATH = fs.existsSync(path.join(ROOT_DIR, "sync-config.json"))
  ? path.join(ROOT_DIR, "sync-config.json")
  : path.resolve(ROOT_DIR, "..", "sync-config.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".mp4": "video/mp4",
  ".ico": "image/x-icon",
};

fs.mkdirSync(DATA_DIR, { recursive: true });

// Open SQLite with immediate durability for removable USB storage
const db = new DatabaseSync(DB_PATH);
db.exec("PRAGMA journal_mode = DELETE;");
db.exec("PRAGMA synchronous = FULL;");
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
  CREATE TABLE IF NOT EXISTS questions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    mode TEXT NOT NULL CHECK (mode IN ('ranked', 'practice', 'boss')),
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard', 'boss')),
    topic TEXT NOT NULL,
    prompt TEXT NOT NULL,
    code_snippet TEXT,
    options_json TEXT NOT NULL,
    correct_index INTEGER NOT NULL CHECK (correct_index BETWEEN 0 AND 3),
    explanation TEXT NOT NULL,
    is_output_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_questions_mode_diff ON questions(mode, difficulty);

  CREATE TABLE IF NOT EXISTS players (
    device_token TEXT PRIMARY KEY,
    player_name TEXT NOT NULL UNIQUE COLLATE NOCASE,
    xp INTEGER NOT NULL DEFAULT 0,
    ranked_completed INTEGER NOT NULL DEFAULT 0,
    badges_json TEXT NOT NULL DEFAULT '[]',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE UNIQUE INDEX IF NOT EXISTS idx_players_name_nocase ON players(player_name COLLATE NOCASE);

  CREATE TABLE IF NOT EXISTS quiz_sessions (
    id TEXT PRIMARY KEY,
    device_token TEXT,
    player_name TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'ranked',
    question_ids_json TEXT NOT NULL,
    current_index INTEGER NOT NULL DEFAULT 0,
    question_started_at INTEGER,
    answers_json TEXT NOT NULL DEFAULT '[]',
    score INTEGER NOT NULL DEFAULT 0,
    raw_correct INTEGER NOT NULL DEFAULT 0,
    streak INTEGER NOT NULL DEFAULT 0,
    max_streak INTEGER NOT NULL DEFAULT 0,
    total_time_ms INTEGER NOT NULL DEFAULT 0,
    easy_correct INTEGER NOT NULL DEFAULT 0,
    medium_correct INTEGER NOT NULL DEFAULT 0,
    hard_correct INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'completed')),
    created_at INTEGER NOT NULL,
    completed_at INTEGER
  );

  CREATE TABLE IF NOT EXISTS leaderboard (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_id TEXT NOT NULL UNIQUE,
    device_token TEXT,
    player_name TEXT NOT NULL,
    score INTEGER NOT NULL,
    raw_correct INTEGER NOT NULL,
    total_questions INTEGER NOT NULL,
    easy_correct INTEGER NOT NULL,
    medium_correct INTEGER NOT NULL,
    hard_correct INTEGER NOT NULL,
    max_streak INTEGER NOT NULL,
    total_time_ms INTEGER NOT NULL,
    synced INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_leaderboard_rank ON leaderboard(score DESC, total_time_ms ASC);

  CREATE TABLE IF NOT EXISTS app_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  INSERT OR IGNORE INTO app_settings (key, value, updated_at) VALUES ('quiz_open', '1', 0);
`);

const lbCols = db.prepare("PRAGMA table_info(leaderboard)").all();
if (!lbCols.some((c) => c.name === "synced")) {
  db.exec("ALTER TABLE leaderboard ADD COLUMN synced INTEGER NOT NULL DEFAULT 0;");
}
if (!lbCols.some((c) => c.name === "device_token")) {
  db.exec("ALTER TABLE leaderboard ADD COLUMN device_token TEXT;");
}
const qsCols = db.prepare("PRAGMA table_info(quiz_sessions)").all();
if (!qsCols.some((c) => c.name === "device_token")) {
  db.exec("ALTER TABLE quiz_sessions ADD COLUMN device_token TEXT;");
}

function runTx(fn) {
  db.exec("BEGIN IMMEDIATE;");
  try {
    const res = fn();
    db.exec("COMMIT;");
    return res;
  } catch (err) {
    try {
      db.exec("ROLLBACK;");
    } catch {}
    throw err;
  }
}

function sanitizePlayerName(raw) {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[\x00-\x1F\x7F]/g, "").trim().replace(/\s+/g, " ");
  if (cleaned.length < 2 || cleaned.length > 24) return null;
  return cleaned;
}

function sanitizeDeviceToken(raw) {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim();
  if (cleaned.length < 8 || cleaned.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function formatPlayerProfile(row) {
  if (!row) {
    return {
      registered: false,
      playerName: null,
      xp: 0,
      rankedCompleted: 0,
      practiceUnlocked: false,
      bossUnlocked: false,
      badges: [],
      badgeCatalog: BADGE_CATALOG,
    };
  }
  const badgeIds = JSON.parse(row.badges_json || "[]");
  return {
    registered: true,
    playerName: row.player_name,
    xp: row.xp,
    rankedCompleted: row.ranked_completed,
    practiceUnlocked: row.ranked_completed >= 1,
    bossUnlocked: row.ranked_completed >= 3,
    badges: badgeIds.map((id) => BADGE_CATALOG.find((b) => b.id === id)).filter(Boolean),
    badgeCatalog: BADGE_CATALOG,
  };
}

function ensureUniquePlayer(deviceToken, playerName) {
  const existingByName = db
    .prepare("SELECT * FROM players WHERE player_name = ? COLLATE NOCASE")
    .get(playerName);

  if (existingByName && existingByName.device_token !== deviceToken) {
    return {
      ok: false,
      status: 409,
      error: "That player name is already taken. Choose another unique handle.",
      code: "NAME_TAKEN",
    };
  }

  const now = Date.now();
  const existingByToken = db
    .prepare("SELECT * FROM players WHERE device_token = ?")
    .get(deviceToken);

  if (existingByToken) {
    if (existingByToken.player_name !== playerName) {
      runTx(() => {
        db.prepare("UPDATE players SET player_name = ?, updated_at = ? WHERE device_token = ?").run(
          playerName,
          now,
          deviceToken
        );
      });
      existingByToken.player_name = playerName;
      existingByToken.updated_at = now;
    }
    return { ok: true, player: existingByToken };
  }

  const created = {
    device_token: deviceToken,
    player_name: playerName,
    xp: 0,
    ranked_completed: 0,
    badges_json: "[]",
    created_at: now,
    updated_at: now,
  };

  runTx(() => {
    db.prepare(
      `INSERT INTO players (device_token, player_name, xp, ranked_completed, badges_json, created_at, updated_at)
       VALUES (?, ?, 0, 0, '[]', ?, ?)`
    ).run(deviceToken, playerName, now, now);
  });

  return { ok: true, player: created };
}

function toClientQuestion(row, index) {
  const roundNumber = Math.floor(index / QUESTIONS_PER_ROUND) + 1;
  const roundIndex = index % QUESTIONS_PER_ROUND;
  return {
    id: row.id,
    index,
    roundNumber,
    roundIndex,
    round: row.difficulty,
    timeLimitMs: TIME_LIMITS_MS[row.difficulty],
    topic: row.topic,
    prompt: row.prompt,
    codeSnippet: row.code_snippet,
    options: JSON.parse(row.options_json),
  };
}

function getLanIpv4Addresses() {
  const results = [];
  const ifaces = os.networkInterfaces();
  for (const entries of Object.values(ifaces)) {
    if (!entries) continue;
    for (const info of entries) {
      if (info.family === "IPv4" && !info.internal) {
        results.push(info.address);
      }
    }
  }
  return results;
}

function loadSyncConfig() {
  if (!fs.existsSync(SYNC_CONFIG_PATH)) return null;
  try {
    const cfg = JSON.parse(fs.readFileSync(SYNC_CONFIG_PATH, "utf8"));
    const cloudUrl = typeof cfg.cloudUrl === "string" ? cfg.cloudUrl.trim().replace(/\/+$/, "") : "";
    const syncKey = typeof cfg.syncKey === "string" ? cfg.syncKey.trim() : "";
    const syncIntervalMs =
      Number.isFinite(cfg.syncIntervalMs) && cfg.syncIntervalMs >= 3000 ? cfg.syncIntervalMs : 10_000;

    if (
      !cloudUrl ||
      cloudUrl.includes("your-subdomain") ||
      !syncKey ||
      syncKey.includes("REPLACE_WITH")
    ) {
      return null;
    }
    return { cloudUrl, syncKey, syncIntervalMs };
  } catch {
    return null;
  }
}

const syncConfig = loadSyncConfig();
const syncState = {
  configured: Boolean(syncConfig),
  status: syncConfig ? "pending" : "unconfigured",
  lastSyncAt: null,
  lastError: null,
};

let syncInFlight = null;
let syncTimer = null;
let shuttingDown = false;
let boundPort = Number(process.env.PORT || 8787);
const shutdownToken = crypto.randomBytes(24).toString("hex");

async function syncWithCloud() {
  if (!syncConfig || shuttingDown) return { ok: false, skipped: true };
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    try {
      const unsynced = db
        .prepare(
          `SELECT session_id, player_name, score, raw_correct, total_questions,
                  easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, created_at
           FROM leaderboard
           WHERE synced = 0
           ORDER BY id ASC
           LIMIT 500`
        )
        .all();

      const payload = {
        entries: unsynced.map((r) => ({
          sessionId: r.session_id,
          playerName: r.player_name,
          score: r.score,
          rawCorrect: r.raw_correct,
          totalQuestions: r.total_questions,
          easyCorrect: r.easy_correct,
          mediumCorrect: r.medium_correct,
          hardCorrect: r.hard_correct,
          maxStreak: r.max_streak,
          totalTimeMs: r.total_time_ms,
          createdAt: r.created_at,
        })),
      };

      const res = await fetch(`${syncConfig.cloudUrl}/api/sync/leaderboard`, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          authorization: `Bearer ${syncConfig.syncKey}`,
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(4000),
      });

      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }

      const data = await res.json();
      if (!data || !Array.isArray(data.remoteEntries)) {
        throw new Error("Invalid sync response");
      }

      runTx(() => {
        const markSynced = db.prepare("UPDATE leaderboard SET synced = 1 WHERE session_id = ?");
        for (const u of unsynced) {
          markSynced.run(u.session_id);
        }

        const insertRemote = db.prepare(
          `INSERT OR IGNORE INTO leaderboard (
            session_id, player_name, score, raw_correct, total_questions,
            easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, synced, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, COALESCE(?, datetime('now')))`
        );

        for (const r of data.remoteEntries) {
          insertRemote.run(
            r.sessionId,
            r.playerName,
            r.score,
            r.rawCorrect,
            r.totalQuestions,
            r.easyCorrect,
            r.mediumCorrect,
            r.hardCorrect,
            r.maxStreak,
            r.totalTimeMs,
            r.createdAt ?? null
          );
        }
      });

      if (syncState.status !== "synced") {
        console.log(`[sync] Connected and synced with ${syncConfig.cloudUrl} (${data.remoteEntries.length} remote rows).`);
      }
      syncState.status = "synced";
      syncState.lastSyncAt = new Date().toISOString();
      syncState.lastError = null;
      return { ok: true, remoteCount: data.remoteEntries.length };
    } catch (err) {
      const msg = err?.message || "Sync failed";
      if (syncState.status !== "offline" || syncState.lastError !== msg) {
        console.log(`[sync] Offline or unreachable (${msg}) — retrying every ${(syncConfig.syncIntervalMs / 1000).toFixed(0)}s.`);
      }
      syncState.status = "offline";
      syncState.lastError = msg;
      return { ok: false, error: msg };
    } finally {
      syncInFlight = null;
    }
  })();

  return syncInFlight;
}

function sendJson(res, data, status = 200) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
    "content-length": Buffer.byteLength(body),
  });
  res.end(body);
}

function sendError(res, message, status = 400, extra = {}) {
  sendJson(res, { error: message, ...extra }, status);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 1024 * 1024) {
        reject(new Error("Payload too large"));
        req.destroy();
      }
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

function serveStaticAsset(reqPath, req, res) {
  const safePath =
    reqPath === "/"
      ? "/index.html"
      : reqPath === "/admin" || reqPath === "/admin/"
        ? "/admin.html"
        : reqPath;
  const resolved = path.resolve(PUBLIC_DIR, "." + safePath);
  if (!resolved.startsWith(path.resolve(PUBLIC_DIR))) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  let filePath = resolved;
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(PUBLIC_DIR, "index.html");
  }

  const ext = path.extname(filePath).toLowerCase();
  const mime = MIME_TYPES[ext] || "application/octet-stream";
  const stat = fs.statSync(filePath);

  // Support HTTP Range requests for video streaming (MP4 seeking/playback)
  const range = req.headers.range;
  if (range && ext === ".mp4") {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (match) {
      const start = Number(match[1]);
      const end = match[2] ? Math.min(Number(match[2]), stat.size - 1) : stat.size - 1;
      if (start <= end && start < stat.size) {
        res.writeHead(206, {
          "content-type": mime,
          "accept-ranges": "bytes",
          "content-range": `bytes ${start}-${end}/${stat.size}`,
          "content-length": end - start + 1,
        });
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }
  }

  res.writeHead(200, {
    "content-type": mime,
    "accept-ranges": "bytes",
    "content-length": stat.size,
  });
  fs.createReadStream(filePath).pipe(res);
}

function isQuizOpenDb() {
  try {
    const row = db.prepare("SELECT value FROM app_settings WHERE key = 'quiz_open'").get();
    return row ? row.value !== "0" : true;
  } catch {
    return true;
  }
}

function getPortableAdminSecret() {
  return String(process.env.ADMIN_PASSWORD || "").trim();
}

function requirePortableAdmin(req, res) {
  const expected = getPortableAdminSecret();
  if (!expected) {
    sendError(res, "Admin password not configured on server", 503);
    return false;
  }
  const provided = extractAdminPassword(req.headers);
  if (!provided || !timingSafeEqualStr(provided, expected)) {
    sendError(res, "Unauthorized", 401);
    return false;
  }
  return true;
}

async function handleApi(req, res, url) {
  if (url.pathname === "/api/health" && req.method === "GET") {
    const counts = db
      .prepare("SELECT mode, difficulty, COUNT(*) as count FROM questions GROUP BY mode, difficulty")
      .all();
    return sendJson(res, {
      ok: true,
      portable: true,
      quizOpen: isQuizOpenDb(),
      port: boundPort,
      lanUrls: getLanIpv4Addresses().map((ip) => `http://${ip}:${boundPort}`),
      sync: syncState,
      questions: counts,
    });
  }

  if (url.pathname === "/api/player/me" && req.method === "GET") {
    const deviceToken = sanitizeDeviceToken(url.searchParams.get("deviceToken"));
    if (!deviceToken) return sendJson(res, formatPlayerProfile(null));
    const player = db.prepare("SELECT * FROM players WHERE device_token = ?").get(deviceToken);
    return sendJson(res, formatPlayerProfile(player ?? null));
  }

  if (url.pathname === "/api/player/register" && req.method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
    }
    const deviceToken = sanitizeDeviceToken(body.deviceToken);
    if (!deviceToken) return sendError(res, "Invalid device token");
    const playerName = sanitizePlayerName(body.playerName);
    if (!playerName) return sendError(res, "Player name must be between 2 and 24 characters");

    const reg = ensureUniquePlayer(deviceToken, playerName);
    if (!reg.ok) return sendError(res, reg.error, reg.status, { code: reg.code });
    return sendJson(res, formatPlayerProfile(reg.player));
  }

  if (url.pathname === "/api/ranked/start" && req.method === "POST") {
    if (!isQuizOpenDb()) {
      return sendError(res, "The ranked quiz is currently closed by the organizer.", 403, {
        code: "QUIZ_CLOSED",
      });
    }
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
    }

    const deviceToken = sanitizeDeviceToken(body.deviceToken);
    if (!deviceToken) return sendError(res, "Missing or invalid device token");

    const playerName = sanitizePlayerName(body.playerName);
    if (!playerName) return sendError(res, "Player name must be between 2 and 24 characters");

    const reg = ensureUniquePlayer(deviceToken, playerName);
    if (!reg.ok) return sendError(res, reg.error, reg.status, { code: reg.code });

    const selectedIds = [];
    const pickStmt = db.prepare(
      "SELECT id, code_snippet FROM questions WHERE mode = 'ranked' AND difficulty = ?"
    );
    for (const difficulty of ROUND_ORDER) {
      const rows = pickStmt.all(difficulty);
      const pickedIds = selectBalancedRoundQuestions(rows, QUESTIONS_PER_ROUND);
      if (pickedIds.length < QUESTIONS_PER_ROUND) {
        return sendError(
          res,
          `Insufficient ranked questions seeded for '${difficulty}' (found ${rows.length}, need ${QUESTIONS_PER_ROUND})`,
          503
        );
      }
      for (const id of pickedIds) selectedIds.push(id);
    }

    const firstQuestion = db.prepare("SELECT * FROM questions WHERE id = ?").get(selectedIds[0]);
    if (!firstQuestion) return sendError(res, "Failed to load initial question", 500);

    const sessionId = crypto.randomUUID();
    const now = Date.now();

    runTx(() => {
      db.prepare(
        `INSERT INTO quiz_sessions (
          id, device_token, player_name, mode, question_ids_json, current_index, question_started_at,
          answers_json, score, raw_correct, streak, max_streak, total_time_ms,
          easy_correct, medium_correct, hard_correct, status, created_at
        ) VALUES (?, ?, ?, 'ranked', ?, 0, ?, '[]', 0, 0, 0, 0, 0, 0, 0, 0, 'active', ?)`
      ).run(sessionId, deviceToken, reg.player.player_name, JSON.stringify(selectedIds), now, now);
    });

    return sendJson(res, {
      sessionId,
      playerName: reg.player.player_name,
      totalQuestions: TOTAL_RANKED_QUESTIONS,
      questionsPerRound: QUESTIONS_PER_ROUND,
      roundTimersMs: TIME_LIMITS_MS,
      question: toClientQuestion(firstQuestion, 0),
    });
  }

  if (url.pathname === "/api/ranked/next" && req.method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
    }

    if (typeof body.sessionId !== "string" || !body.sessionId) {
      return sendError(res, "Missing sessionId");
    }

    const session = db.prepare("SELECT * FROM quiz_sessions WHERE id = ?").get(body.sessionId);
    if (!session) return sendError(res, "Session not found", 404);
    if (session.status !== "active") return sendError(res, "Session already completed", 409);

    const ids = JSON.parse(session.question_ids_json);
    if (session.current_index >= ids.length) return sendError(res, "No remaining questions", 409);

    const q = db.prepare("SELECT * FROM questions WHERE id = ?").get(ids[session.current_index]);
    if (!q) return sendError(res, "Question not found", 500);

    if (session.question_started_at === null) {
      runTx(() => {
        db.prepare(
          "UPDATE quiz_sessions SET question_started_at = ? WHERE id = ? AND question_started_at IS NULL"
        ).run(Date.now(), session.id);
      });
    }

    return sendJson(res, {
      sessionId: session.id,
      question: toClientQuestion(q, session.current_index),
    });
  }

  if (url.pathname === "/api/ranked/answer" && req.method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
    }

    if (typeof body.sessionId !== "string" || !body.sessionId) {
      return sendError(res, "Missing sessionId");
    }
    if (typeof body.questionIndex !== "number" || !Number.isInteger(body.questionIndex)) {
      return sendError(res, "Invalid questionIndex");
    }
    const selectedIndex =
      body.selectedIndex === null || body.selectedIndex === undefined
        ? null
        : typeof body.selectedIndex === "number" &&
            Number.isInteger(body.selectedIndex) &&
            body.selectedIndex >= 0 &&
            body.selectedIndex <= 3
          ? body.selectedIndex
          : undefined;

    if (selectedIndex === undefined) {
      return sendError(res, "selectedIndex must be 0..3 or null");
    }

    const session = db.prepare("SELECT * FROM quiz_sessions WHERE id = ?").get(body.sessionId);
    if (!session) return sendError(res, "Session not found", 404);
    if (session.status !== "active") return sendError(res, "Session already completed", 409);
    if (body.questionIndex !== session.current_index) {
      return sendError(res, "Question index out of sync", 409);
    }
    if (session.question_started_at === null) {
      return sendError(res, "Round has not started yet; call /api/ranked/next first", 409);
    }

    const ids = JSON.parse(session.question_ids_json);
    const q = db.prepare("SELECT * FROM questions WHERE id = ?").get(ids[session.current_index]);
    if (!q) return sendError(res, "Question missing", 500);

    const now = Date.now();
    const elapsedMs = now - session.question_started_at;
    const outcome = evaluateRankedAnswer({
      difficulty: q.difficulty,
      isCorrect: selectedIndex !== null && selectedIndex === q.correct_index,
      clientTimedOut: Boolean(body.timedOut) || selectedIndex === null,
      elapsedMs,
      currentStreak: session.streak,
    });

    const options = JSON.parse(q.options_json);
    const answers = JSON.parse(session.answers_json);
    answers.push({
      questionIndex: session.current_index,
      round: q.difficulty,
      topic: q.topic,
      prompt: q.prompt,
      codeSnippet: q.code_snippet,
      options,
      selectedIndex: outcome.timedOut ? null : selectedIndex,
      correctIndex: q.correct_index,
      isCorrect: outcome.acceptedAsCorrect,
      timedOut: outcome.timedOut,
      pointsEarned: outcome.pointsEarned,
      speedBonus: outcome.speedBonus,
      streakBonus: outcome.streakBonus,
      timeMs: outcome.countedTimeMs,
      explanation: q.explanation,
    });

    const newScore = session.score + outcome.pointsEarned;
    const newRawCorrect = session.raw_correct + (outcome.acceptedAsCorrect ? 1 : 0);
    const newStreak = outcome.nextStreak;
    const newMaxStreak = Math.max(session.max_streak, newStreak);
    const newTotalTimeMs = session.total_time_ms + outcome.countedTimeMs;
    const newEasyCorrect =
      session.easy_correct + (q.difficulty === "easy" && outcome.acceptedAsCorrect ? 1 : 0);
    const newMediumCorrect =
      session.medium_correct + (q.difficulty === "medium" && outcome.acceptedAsCorrect ? 1 : 0);
    const newHardCorrect =
      session.hard_correct + (q.difficulty === "hard" && outcome.acceptedAsCorrect ? 1 : 0);

    const nextIndex = session.current_index + 1;
    const isCompleted = nextIndex >= ids.length;
    const roundEnded = nextIndex % QUESTIONS_PER_ROUND === 0;

    if (isCompleted) {
      const timeouts = answers.filter((a) => a.timedOut).length;
      let xpEarned = computeRankedXp({
        rawCorrect: newRawCorrect,
        maxStreak: newMaxStreak,
        isFirstCompletion: false,
      });
      let totalXp = xpEarned;
      let rankedCompleted = 1;
      let allBadgeIds = [];
      let newlyUnlocked = [];

      runTx(() => {
        db.prepare(
          `UPDATE quiz_sessions SET
            current_index = ?, question_started_at = NULL, answers_json = ?,
            score = ?, raw_correct = ?, streak = ?, max_streak = ?, total_time_ms = ?,
            easy_correct = ?, medium_correct = ?, hard_correct = ?,
            status = 'completed', completed_at = ?
          WHERE id = ? AND current_index = ?`
        ).run(
          nextIndex,
          JSON.stringify(answers),
          newScore,
          newRawCorrect,
          newStreak,
          newMaxStreak,
          newTotalTimeMs,
          newEasyCorrect,
          newMediumCorrect,
          newHardCorrect,
          now,
          session.id,
          session.current_index
        );

        db.prepare(
          `INSERT INTO leaderboard (
            session_id, device_token, player_name, score, raw_correct, total_questions,
            easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, synced
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
        ).run(
          session.id,
          session.device_token,
          session.player_name,
          newScore,
          newRawCorrect,
          ids.length,
          newEasyCorrect,
          newMediumCorrect,
          newHardCorrect,
          newMaxStreak,
          newTotalTimeMs
        );

        if (session.device_token) {
          const player = db
            .prepare("SELECT * FROM players WHERE device_token = ?")
            .get(session.device_token);
          if (player) {
            const isFirst = player.ranked_completed === 0;
            xpEarned = computeRankedXp({
              rawCorrect: newRawCorrect,
              maxStreak: newMaxStreak,
              isFirstCompletion: isFirst,
            });
            rankedCompleted = player.ranked_completed + 1;
            totalXp = player.xp + xpEarned;

            const existingBadges = JSON.parse(player.badges_json || "[]");
            const badgeEval = evaluateUnlockedBadges({
              existingBadgeIds: existingBadges,
              rankedCompleted,
              rawCorrect: newRawCorrect,
              maxStreak: newMaxStreak,
              totalTimeMs: newTotalTimeMs,
              timeouts,
            });
            allBadgeIds = badgeEval.allBadgeIds;
            newlyUnlocked = badgeEval.newlyUnlocked;

            db.prepare(
              "UPDATE players SET xp = ?, ranked_completed = ?, badges_json = ?, updated_at = ? WHERE device_token = ?"
            ).run(totalXp, rankedCompleted, JSON.stringify(allBadgeIds), now, session.device_token);
          }
        }
      });

      if (syncConfig) void syncWithCloud();

      const rankRow = db
        .prepare(
          `SELECT COUNT(*) + 1 AS rank FROM leaderboard
           WHERE score > ? OR (score = ? AND total_time_ms < ?)`
        )
        .get(newScore, newScore, newTotalTimeMs);

      const roundReview = answers.slice(nextIndex - QUESTIONS_PER_ROUND, nextIndex);
      const topicBreakdown = computeTopicBreakdown(answers);

      return sendJson(res, {
        accepted: outcome.acceptedAsCorrect,
        timedOut: outcome.timedOut,
        pointsEarned: outcome.pointsEarned,
        speedBonus: outcome.speedBonus,
        streakBonus: outcome.streakBonus,
        score: newScore,
        rawCorrect: newRawCorrect,
        streak: newStreak,
        maxStreak: newMaxStreak,
        totalTimeMs: newTotalTimeMs,
        roundEnded: true,
        completedRound: q.difficulty,
        roundReview,
        completed: true,
        summary: {
          playerName: session.player_name,
          score: newScore,
          rawCorrect: newRawCorrect,
          totalQuestions: ids.length,
          totalTimeMs: newTotalTimeMs,
          maxStreak: newMaxStreak,
          rank: rankRow?.rank ?? 1,
          rounds: {
            easy: newEasyCorrect,
            medium: newMediumCorrect,
            hard: newHardCorrect,
          },
          topicBreakdown,
          xpEarned,
          totalXp,
          rankedCompleted,
          practiceUnlocked: rankedCompleted >= 1,
          bossUnlocked: rankedCompleted >= 3,
          badges: allBadgeIds.map((id) => BADGE_CATALOG.find((b) => b.id === id)).filter(Boolean),
          newBadges: newlyUnlocked,
        },
      });
    }

    const nextStartedAt = roundEnded ? null : now;
    runTx(() => {
      db.prepare(
        `UPDATE quiz_sessions SET
          current_index = ?, question_started_at = ?, answers_json = ?,
          score = ?, raw_correct = ?, streak = ?, max_streak = ?, total_time_ms = ?,
          easy_correct = ?, medium_correct = ?, hard_correct = ?
        WHERE id = ? AND current_index = ?`
      ).run(
        nextIndex,
        nextStartedAt,
        JSON.stringify(answers),
        newScore,
        newRawCorrect,
        newStreak,
        newMaxStreak,
        newTotalTimeMs,
        newEasyCorrect,
        newMediumCorrect,
        newHardCorrect,
        session.id,
        session.current_index
      );
    });

    let nextQuestion = null;
    if (!roundEnded) {
      const nextQ = db.prepare("SELECT * FROM questions WHERE id = ?").get(ids[nextIndex]);
      if (nextQ) nextQuestion = toClientQuestion(nextQ, nextIndex);
    }

    return sendJson(res, {
      accepted: outcome.acceptedAsCorrect,
      timedOut: outcome.timedOut,
      pointsEarned: outcome.pointsEarned,
      speedBonus: outcome.speedBonus,
      streakBonus: outcome.streakBonus,
      score: newScore,
      rawCorrect: newRawCorrect,
      streak: newStreak,
      maxStreak: newMaxStreak,
      totalTimeMs: newTotalTimeMs,
      roundEnded,
      completedRound: roundEnded ? q.difficulty : null,
      roundReview: roundEnded ? answers.slice(nextIndex - QUESTIONS_PER_ROUND, nextIndex) : null,
      completed: false,
      nextQuestion,
    });
  }

  if (url.pathname === "/api/leaderboard" && req.method === "GET") {
    const rawLimit = Number(url.searchParams.get("limit") ?? "50");
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100) : 50;

    const rows = db
      .prepare(
        `SELECT player_name, score, raw_correct, total_questions,
                easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, created_at
         FROM leaderboard
         ORDER BY score DESC, total_time_ms ASC, created_at ASC
         LIMIT ?`
      )
      .all(limit);

    const bestTimeRow = db
      .prepare(
        `SELECT player_name, score, raw_correct, total_time_ms
         FROM leaderboard
         WHERE raw_correct > 0
         ORDER BY total_time_ms ASC, score DESC
         LIMIT 1`
      )
      .get();

    return sendJson(res, {
      entries: rows.map((r, i) => ({
        rank: i + 1,
        playerName: r.player_name,
        score: r.score,
        rawCorrect: r.raw_correct,
        totalQuestions: r.total_questions,
        easyCorrect: r.easy_correct,
        mediumCorrect: r.medium_correct,
        hardCorrect: r.hard_correct,
        maxStreak: r.max_streak,
        totalTimeMs: r.total_time_ms,
        createdAt: r.created_at,
      })),
      highlights: {
        topScore: rows[0] ? { playerName: rows[0].player_name, score: rows[0].score } : null,
        fastestRun: bestTimeRow
          ? {
              playerName: bestTimeRow.player_name,
              totalTimeMs: bestTimeRow.total_time_ms,
              score: bestTimeRow.score,
            }
          : null,
      },
    });
  }

  if (url.pathname === "/api/practice/questions" && req.method === "GET") {
    const deviceToken = sanitizeDeviceToken(url.searchParams.get("deviceToken"));
    const difficulty = url.searchParams.get("difficulty") ?? "all";
    const topic = url.searchParams.get("topic") ?? "all";

    if (!deviceToken) {
      return sendError(res, "Untimed Practice unlocks after finishing 1 ranked quiz.", 403, {
        code: "PRACTICE_LOCKED",
        required: 1,
        rankedCompleted: 0,
      });
    }

    const player = db.prepare("SELECT * FROM players WHERE device_token = ?").get(deviceToken);
    if (!player || player.ranked_completed < 1) {
      return sendError(res, "Untimed Practice unlocks after finishing 1 ranked quiz.", 403, {
        code: "PRACTICE_LOCKED",
        required: 1,
        rankedCompleted: player?.ranked_completed ?? 0,
      });
    }

    if (difficulty === "boss" && player.ranked_completed < 3) {
      return sendError(res, "Boss Set unlocks after finishing 3 ranked quizzes.", 403, {
        code: "BOSS_LOCKED",
        required: 3,
        rankedCompleted: player.ranked_completed,
      });
    }

    const targetMode = difficulty === "boss" ? "boss" : "practice";
    const conditions = ["mode = ?"];
    const binds = [targetMode];

    if (targetMode === "practice" && (difficulty === "easy" || difficulty === "medium" || difficulty === "hard")) {
      conditions.push("difficulty = ?");
      binds.push(difficulty);
    }
    if (topic && topic !== "all") {
      conditions.push("topic = ?");
      binds.push(topic);
    }

    const sql = `SELECT id, difficulty, topic, prompt, code_snippet, options_json
                 FROM questions WHERE ${conditions.join(" AND ")} ORDER BY RANDOM()`;
    const rows = db.prepare(sql).all(...binds);
    const topicsRows = db
      .prepare("SELECT DISTINCT topic FROM questions WHERE mode = ? ORDER BY topic ASC")
      .all(targetMode);

    return sendJson(res, {
      questions: rows.map((q) => ({
        id: q.id,
        difficulty: q.difficulty,
        topic: q.topic,
        prompt: q.prompt,
        codeSnippet: q.code_snippet,
        options: JSON.parse(q.options_json),
      })),
      topics: topicsRows.map((t) => t.topic),
      rankedCompleted: player.ranked_completed,
      bossUnlocked: player.ranked_completed >= 3,
    });
  }

  if (url.pathname === "/api/practice/check" && req.method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
    }

    const deviceToken = sanitizeDeviceToken(body.deviceToken);
    if (!deviceToken) {
      return sendError(res, "Untimed Practice unlocks after finishing 1 ranked quiz.", 403, {
        code: "PRACTICE_LOCKED",
      });
    }

    const player = db.prepare("SELECT * FROM players WHERE device_token = ?").get(deviceToken);
    if (!player || player.ranked_completed < 1) {
      return sendError(res, "Untimed Practice unlocks after finishing 1 ranked quiz.", 403, {
        code: "PRACTICE_LOCKED",
      });
    }

    if (typeof body.questionId !== "number" || !Number.isInteger(body.questionId)) {
      return sendError(res, "Invalid questionId");
    }
    if (
      typeof body.selectedIndex !== "number" ||
      !Number.isInteger(body.selectedIndex) ||
      body.selectedIndex < 0 ||
      body.selectedIndex > 3
    ) {
      return sendError(res, "selectedIndex must be 0..3");
    }

    const q = db
      .prepare("SELECT id, mode, correct_index, explanation, topic FROM questions WHERE id = ? AND mode IN ('practice', 'boss')")
      .get(body.questionId);
    if (!q) return sendError(res, "Practice question not found", 404);

    if (q.mode === "boss" && player.ranked_completed < 3) {
      return sendError(res, "Boss Set unlocks after finishing 3 ranked quizzes.", 403, {
        code: "BOSS_LOCKED",
      });
    }

    const isCorrect = body.selectedIndex === q.correct_index;
    const xpEarned = isCorrect ? (q.mode === "boss" ? 25 : 10) : 0;
    let totalXp = player.xp;
    if (xpEarned > 0) {
      totalXp += xpEarned;
      runTx(() => {
        db.prepare("UPDATE players SET xp = ?, updated_at = ? WHERE device_token = ?").run(
          totalXp,
          Date.now(),
          deviceToken
        );
      });
    }

    return sendJson(res, {
      questionId: q.id,
      isCorrect,
      correctIndex: q.correct_index,
      explanation: q.explanation,
      topic: q.topic,
      xpEarned,
      totalXp,
    });
  }

  if (url.pathname === "/api/admin/login" && req.method === "POST") {
    const expected = getPortableAdminSecret();
    if (!expected) return sendError(res, "Admin password not configured on server", 503);
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
    }
    const provided = typeof body.password === "string" ? body.password.trim() : "";
    if (!provided || !timingSafeEqualStr(provided, expected)) {
      return sendError(res, "Invalid admin password", 401);
    }
    return sendJson(res, { ok: true });
  }

  if (url.pathname === "/api/admin/overview" && req.method === "GET") {
    if (!requirePortableAdmin(req, res)) return;
    const rows = db
      .prepare(
        `SELECT session_id, player_name, device_token, score, raw_correct, total_questions,
                easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, created_at
         FROM leaderboard
         ORDER BY score DESC, total_time_ms ASC, created_at ASC`
      )
      .all();
    const playersCount = db.prepare("SELECT COUNT(*) as c FROM players").get()?.c ?? 0;
    const activeSessionsCount =
      db.prepare("SELECT COUNT(*) as c FROM quiz_sessions WHERE status = 'active'").get()?.c ?? 0;
    return sendJson(res, {
      ok: true,
      quizOpen: isQuizOpenDb(),
      playersCount,
      activeSessionsCount,
      entries: rows.map((r, i) => ({
        rank: i + 1,
        sessionId: r.session_id,
        playerName: r.player_name,
        deviceToken: r.device_token,
        score: r.score,
        rawCorrect: r.raw_correct,
        totalQuestions: r.total_questions,
        easyCorrect: r.easy_correct,
        mediumCorrect: r.medium_correct,
        hardCorrect: r.hard_correct,
        maxStreak: r.max_streak,
        totalTimeMs: r.total_time_ms,
        createdAt: r.created_at,
      })),
    });
  }

  if (url.pathname === "/api/admin/export.csv" && req.method === "GET") {
    if (!requirePortableAdmin(req, res)) return;
    const rows = db
      .prepare(
        `SELECT session_id, player_name, score, raw_correct, total_questions,
                easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, created_at
         FROM leaderboard
         ORDER BY score DESC, total_time_ms ASC, created_at ASC`
      )
      .all();
    const csv = buildScoresCsv(
      rows.map((r, i) => ({
        rank: i + 1,
        sessionId: r.session_id,
        playerName: r.player_name,
        score: r.score,
        rawCorrect: r.raw_correct,
        totalQuestions: r.total_questions,
        easyCorrect: r.easy_correct,
        mediumCorrect: r.medium_correct,
        hardCorrect: r.hard_correct,
        maxStreak: r.max_streak,
        totalTimeMs: r.total_time_ms,
        createdAt: r.created_at,
      }))
    );
    res.writeHead(200, {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="c-quiz-arena-scores.csv"',
      "cache-control": "no-store",
      "content-length": Buffer.byteLength(csv),
    });
    res.end(csv);
    return;
  }

  if (url.pathname === "/api/admin/quiz-status" && req.method === "POST") {
    if (!requirePortableAdmin(req, res)) return;
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
    }
    if (typeof body.open !== "boolean") return sendError(res, "open must be a boolean");
    runTx(() => {
      db.prepare(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES ('quiz_open', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
      ).run(body.open ? "1" : "0", Date.now());
    });
    return sendJson(res, { ok: true, quizOpen: body.open });
  }

  if (url.pathname === "/api/admin/delete" && req.method === "POST") {
    if (!requirePortableAdmin(req, res)) return;
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
    }
    const playerNames = Array.isArray(body.playerNames)
      ? body.playerNames.map((n) => sanitizePlayerName(n)).filter(Boolean)
      : [];
    const sessionIds = Array.isArray(body.sessionIds)
      ? body.sessionIds
          .filter((s) => typeof s === "string" && s.trim().length >= 8 && s.trim().length <= 64)
          .map((s) => s.trim())
      : [];
    if (playerNames.length === 0 && sessionIds.length === 0) {
      return sendError(res, "Specify at least one valid playerName or sessionId to delete");
    }
    runTx(() => {
      const delLbName = db.prepare("DELETE FROM leaderboard WHERE player_name = ? COLLATE NOCASE");
      const delQsName = db.prepare("DELETE FROM quiz_sessions WHERE player_name = ? COLLATE NOCASE");
      const delPlName = db.prepare("DELETE FROM players WHERE player_name = ? COLLATE NOCASE");
      for (const name of playerNames.slice(0, 100)) {
        delLbName.run(name);
        delQsName.run(name);
        delPlName.run(name);
      }
      const delLbSid = db.prepare("DELETE FROM leaderboard WHERE session_id = ?");
      const delQsSid = db.prepare("DELETE FROM quiz_sessions WHERE id = ?");
      for (const sid of sessionIds.slice(0, 100)) {
        delLbSid.run(sid);
        delQsSid.run(sid);
      }
    });
    return sendJson(res, {
      ok: true,
      deletedPlayers: playerNames.length,
      deletedSessions: sessionIds.length,
    });
  }

  if (url.pathname === "/api/admin/shutdown" && req.method === "POST") {
    const remote = req.socket.remoteAddress || "";
    const isLoopback = remote === "127.0.0.1" || remote === "::1" || remote === "::ffff:127.0.0.1";
    const token = req.headers["x-shutdown-token"];
    if (!isLoopback || token !== shutdownToken) {
      return sendError(res, "Forbidden", 403);
    }
    sendJson(res, { ok: true, message: "Shutting down cleanly" });
    setTimeout(() => {
      void gracefulShutdown(0);
    }, 50);
    return;
  }

  return sendError(res, "Not found", 404);
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    serveStaticAsset(url.pathname, req, res);
  } catch (err) {
    console.error("Unhandled error:", err);
    if (!res.headersSent) {
      sendError(res, "Internal server error", 500);
    }
  }
});

async function gracefulShutdown(exitCode = 0) {
  if (shuttingDown) return;
  shuttingDown = true;

  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
  }
  if (syncInFlight) {
    try {
      await syncInFlight;
    } catch {}
  }

  await new Promise((resolve) => {
    server.close(() => resolve());
    server.closeAllConnections?.();
    setTimeout(resolve, 1500);
  });

  try {
    db.close();
  } catch {}

  try {
    if (fs.existsSync(RUNTIME_PATH)) fs.unlinkSync(RUNTIME_PATH);
  } catch {}

  console.log("[portable] Server and SQLite database closed cleanly.");
  process.exit(exitCode);
}

process.on("SIGINT", () => void gracefulShutdown(0));
process.on("SIGTERM", () => void gracefulShutdown(0));

function listenWithFallback(port, attemptsLeft = 10) {
  return new Promise((resolve, reject) => {
    server.once("error", (err) => {
      if (err.code === "EADDRINUSE" && attemptsLeft > 0) {
        resolve(listenWithFallback(port + 1, attemptsLeft - 1));
      } else {
        reject(err);
      }
    });
    server.listen(port, "0.0.0.0", () => {
      const addr = server.address();
      resolve(typeof addr === "object" && addr ? addr.port : port);
    });
  });
}

const openBrowser = process.argv.includes("--open");

boundPort = await listenWithFallback(boundPort);
fs.writeFileSync(
  RUNTIME_PATH,
  JSON.stringify(
    {
      pid: process.pid,
      port: boundPort,
      shutdownToken,
      startedAt: new Date().toISOString(),
    },
    null,
    2
  ),
  "utf8"
);

const lanIps = getLanIpv4Addresses();
console.log("");
console.log("==================================================");
console.log("  C Quiz Arena — Portable Edition");
console.log("==================================================");
console.log(`  Local Browser : http://localhost:${boundPort}`);
if (lanIps.length > 0) {
  for (const ip of lanIps) {
    console.log(`  LAN Players   : http://${ip}:${boundPort}`);
  }
} else {
  console.log("  LAN Players   : (No external LAN IPv4 detected)");
}
console.log(`  SQLite DB     : ${DB_PATH} (synchronous=FULL)`);
console.log(
  `  Cloud Sync    : ${syncConfig ? `Enabled every ${syncConfig.syncIntervalMs / 1000}s -> ${syncConfig.cloudUrl}` : "Local-only (no sync-config.json key configured)"}`
);
console.log("  Safe Eject    : Double-click STOP.bat before unplugging USB");
console.log("==================================================");
console.log("");

if (openBrowser && process.platform === "win32") {
  execFile("cmd.exe", ["/c", "start", "", `http://localhost:${boundPort}`], () => {});
}

if (syncConfig) {
  setTimeout(() => void syncWithCloud(), 1500);
  syncTimer = setInterval(() => void syncWithCloud(), syncConfig.syncIntervalMs);
}
