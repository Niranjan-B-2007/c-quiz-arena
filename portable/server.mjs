import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import {
  checkGateAnswer,
  GATE_TTL_MS,
  getPublicGateQuestion,
  pickRandomGateIndex,
} from "./gate.mjs";
import {
  computeTopicBreakdown,
  evaluateRankedAnswer,
  QUESTIONS_PER_ROUND,
  ROUND_ORDER,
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
    mode TEXT NOT NULL CHECK (mode IN ('ranked', 'practice')),
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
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

  CREATE TABLE IF NOT EXISTS quiz_sessions (
    id TEXT PRIMARY KEY,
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

  CREATE TABLE IF NOT EXISTS gate_challenges (
    id TEXT PRIMARY KEY,
    question_index INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_gate_expires ON gate_challenges(expires_at);

  CREATE TABLE IF NOT EXISTS entry_passes (
    token TEXT PRIMARY KEY,
    player_name TEXT NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_entry_passes_expires ON entry_passes(expires_at);
`);

// Ensure 'synced' column exists if DB was initialized from base schema
const lbCols = db.prepare("PRAGMA table_info(leaderboard)").all();
if (!lbCols.some((c) => c.name === "synced")) {
  db.exec("ALTER TABLE leaderboard ADD COLUMN synced INTEGER NOT NULL DEFAULT 0;");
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

function sendError(res, message, status = 400) {
  sendJson(res, { error: message }, status);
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

function serveStaticAsset(reqPath, res) {
  const safePath = reqPath === "/" ? "/index.html" : reqPath;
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
  const content = fs.readFileSync(filePath);
  res.writeHead(200, {
    "content-type": mime,
    "content-length": content.length,
  });
  res.end(content);
}

async function handleApi(req, res, url) {
  if (url.pathname === "/api/health" && req.method === "GET") {
    const counts = db
      .prepare("SELECT mode, difficulty, COUNT(*) as count FROM questions GROUP BY mode, difficulty")
      .all();
    return sendJson(res, {
      ok: true,
      portable: true,
      port: boundPort,
      lanUrls: getLanIpv4Addresses().map((ip) => `http://${ip}:${boundPort}`),
      sync: syncState,
      questions: counts,
    });
  }

  if (url.pathname === "/api/ranked/gate" && req.method === "GET") {
    const now = Date.now();
    const questionIndex = pickRandomGateIndex();
    const q = getPublicGateQuestion(questionIndex);
    if (!q) return sendError(res, "Gate question unavailable", 500);

    const gateId = crypto.randomUUID();
    const expiresAt = now + GATE_TTL_MS;
    runTx(() => {
      db.prepare("DELETE FROM gate_challenges WHERE expires_at < ?").run(now);
      db.prepare("INSERT INTO gate_challenges (id, question_index, expires_at) VALUES (?, ?, ?)").run(
        gateId,
        questionIndex,
        expiresAt
      );
    });

    return sendJson(res, {
      gateId,
      prompt: q.prompt,
      options: q.options,
      expiresAt,
    });
  }

  if (url.pathname === "/api/ranked/gate/verify" && req.method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
    }

    const playerName = sanitizePlayerName(body.playerName);
    if (!playerName) {
      return sendError(res, "Player handle must be between 2 and 24 characters");
    }
    if (typeof body.gateId !== "string" || !body.gateId) {
      return sendError(res, "Entry gate challenge is required", 403);
    }
    if (
      typeof body.gateAnswerIndex !== "number" ||
      !Number.isInteger(body.gateAnswerIndex) ||
      body.gateAnswerIndex < 0 ||
      body.gateAnswerIndex > 3
    ) {
      return sendError(res, "Please select an answer option (1-4)", 400);
    }

    const now = Date.now();
    const gateRow = db
      .prepare("SELECT id, question_index, expires_at FROM gate_challenges WHERE id = ?")
      .get(body.gateId);

    if (!gateRow || gateRow.expires_at < now) {
      if (gateRow) {
        runTx(() => {
          db.prepare("DELETE FROM gate_challenges WHERE id = ?").run(gateRow.id);
        });
      }
      return sendJson(
        res,
        { error: "Entry challenge expired. Try a fresh question.", code: "GATE_EXPIRED" },
        403
      );
    }

    runTx(() => {
      db.prepare("DELETE FROM gate_challenges WHERE id = ?").run(gateRow.id);
    });

    const gateCheck = checkGateAnswer(gateRow.question_index, body.gateAnswerIndex);
    if (!gateCheck.valid) {
      return sendJson(
        res,
        {
          error: "Not quite right — try a fresh entry question.",
          hint: gateCheck.hint,
          code: "GATE_WRONG",
        },
        403
      );
    }

    const entryToken = crypto.randomUUID();
    const expiresAt = now + 2 * 60 * 60 * 1000;
    runTx(() => {
      db.prepare("DELETE FROM entry_passes WHERE expires_at < ?").run(now);
      db.prepare("INSERT INTO entry_passes (token, player_name, expires_at) VALUES (?, ?, ?)").run(
        entryToken,
        playerName,
        expiresAt
      );
    });

    return sendJson(res, {
      ok: true,
      entryToken,
      playerName,
      expiresAt,
    });
  }

  if (url.pathname === "/api/ranked/start" && req.method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
    }

    const gateNow = Date.now();
    let playerName = null;

    if (typeof body.entryToken === "string" && body.entryToken) {
      const pass = db
        .prepare("SELECT token, player_name, expires_at FROM entry_passes WHERE token = ?")
        .get(body.entryToken);

      if (!pass || pass.expires_at < gateNow) {
        if (pass) {
          runTx(() => {
            db.prepare("DELETE FROM entry_passes WHERE token = ?").run(pass.token);
          });
        }
        return sendJson(
          res,
          { error: "Entry session expired. Please complete the entry check again.", code: "ENTRY_EXPIRED" },
          403
        );
      }
      playerName = pass.player_name;
    } else {
      playerName = sanitizePlayerName(body.playerName);
      if (!playerName) {
        return sendError(res, "Player name must be between 2 and 24 characters");
      }

      if (typeof body.gateId !== "string" || !body.gateId) {
        return sendError(res, "Arena entry gate verification is required", 403);
      }
      if (
        typeof body.gateAnswerIndex !== "number" ||
        !Number.isInteger(body.gateAnswerIndex) ||
        body.gateAnswerIndex < 0 ||
        body.gateAnswerIndex > 3
      ) {
        return sendError(res, "Please select a valid gate answer (0..3)", 400);
      }

      const gateRow = db
        .prepare("SELECT id, question_index, expires_at FROM gate_challenges WHERE id = ?")
        .get(body.gateId);

      if (!gateRow || gateRow.expires_at < gateNow) {
        if (gateRow) {
          runTx(() => {
            db.prepare("DELETE FROM gate_challenges WHERE id = ?").run(gateRow.id);
          });
        }
        return sendJson(
          res,
          { error: "Entry challenge expired. Try a fresh question.", code: "GATE_EXPIRED" },
          403
        );
      }

      runTx(() => {
        db.prepare("DELETE FROM gate_challenges WHERE id = ?").run(gateRow.id);
      });

      const gateCheck = checkGateAnswer(gateRow.question_index, body.gateAnswerIndex);
      if (!gateCheck.valid) {
        return sendJson(
          res,
          {
            error: "Not quite right — answer a fresh entry question to enter.",
            hint: gateCheck.hint,
            code: "GATE_WRONG",
          },
          403
        );
      }
    }

    const selectedIds = [];
    const pickStmt = db.prepare(
      "SELECT id FROM questions WHERE mode = 'ranked' AND difficulty = ? ORDER BY RANDOM() LIMIT ?"
    );
    for (const difficulty of ROUND_ORDER) {
      const rows = pickStmt.all(difficulty, QUESTIONS_PER_ROUND);
      if (rows.length < QUESTIONS_PER_ROUND) {
        return sendError(
          res,
          `Insufficient ranked questions seeded for '${difficulty}' (found ${rows.length}, need ${QUESTIONS_PER_ROUND})`,
          503
        );
      }
      for (const r of rows) selectedIds.push(r.id);
    }

    const firstQuestion = db.prepare("SELECT * FROM questions WHERE id = ?").get(selectedIds[0]);
    if (!firstQuestion) return sendError(res, "Failed to load initial question", 500);

    const sessionId = crypto.randomUUID();
    const now = Date.now();

    runTx(() => {
      db.prepare(
        `INSERT INTO quiz_sessions (
          id, player_name, mode, question_ids_json, current_index, question_started_at,
          answers_json, score, raw_correct, streak, max_streak, total_time_ms,
          easy_correct, medium_correct, hard_correct, status, created_at
        ) VALUES (?, ?, 'ranked', ?, 0, ?, '[]', 0, 0, 0, 0, 0, 0, 0, 0, 'active', ?)`
      ).run(sessionId, playerName, JSON.stringify(selectedIds), now, now);
    });

    return sendJson(res, {
      sessionId,
      playerName,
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
            session_id, player_name, score, raw_correct, total_questions,
            easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, synced
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
        ).run(
          session.id,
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
      });

      // Trigger non-blocking immediate sync attempt if online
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
    const difficulty = url.searchParams.get("difficulty") ?? "all";
    const topic = url.searchParams.get("topic") ?? "all";

    const conditions = ["mode = 'practice'"];
    const binds = [];

    if (difficulty === "easy" || difficulty === "medium" || difficulty === "hard") {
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
      .prepare("SELECT DISTINCT topic FROM questions WHERE mode = 'practice' ORDER BY topic ASC")
      .all();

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
    });
  }

  if (url.pathname === "/api/practice/check" && req.method === "POST") {
    let body;
    try {
      body = await readJsonBody(req);
    } catch (e) {
      return sendError(res, e.message);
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
      .prepare("SELECT id, correct_index, explanation, topic FROM questions WHERE id = ? AND mode = 'practice'")
      .get(body.questionId);
    if (!q) return sendError(res, "Practice question not found", 404);

    return sendJson(res, {
      questionId: q.id,
      isCorrect: body.selectedIndex === q.correct_index,
      correctIndex: q.correct_index,
      explanation: q.explanation,
      topic: q.topic,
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
    serveStaticAsset(url.pathname, res);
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
