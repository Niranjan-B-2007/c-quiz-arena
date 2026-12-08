import {
  checkGateAnswer,
  GATE_TTL_MS,
  getPublicGateQuestion,
  pickRandomGateIndex,
} from "./gate.mjs";
import {
  computeTopicBreakdown,
  Difficulty,
  evaluateRankedAnswer,
  QUESTIONS_PER_ROUND,
  ROUND_ORDER,
  TIME_LIMITS_MS,
  TOTAL_RANKED_QUESTIONS,
} from "./scoring.mjs";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  SYNC_SECRET?: string;
}

interface QuestionRow {
  id: number;
  slug: string;
  mode: "ranked" | "practice";
  difficulty: Difficulty;
  topic: string;
  prompt: string;
  code_snippet: string | null;
  options_json: string;
  correct_index: number;
  explanation: string;
}

interface SessionRow {
  id: string;
  player_name: string;
  mode: string;
  question_ids_json: string;
  current_index: number;
  question_started_at: number | null;
  answers_json: string;
  score: number;
  raw_correct: number;
  streak: number;
  max_streak: number;
  total_time_ms: number;
  easy_correct: number;
  medium_correct: number;
  hard_correct: number;
  status: "active" | "completed";
  created_at: number;
  completed_at: number | null;
}

interface StoredAnswerRecord {
  questionIndex: number;
  round: Difficulty;
  topic: string;
  prompt: string;
  codeSnippet: string | null;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number;
  isCorrect: boolean;
  timedOut: boolean;
  pointsEarned: number;
  speedBonus: number;
  streakBonus: number;
  timeMs: number;
  explanation: string;
}

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "content-type": "application/json; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

function errorResponse(message: string, status = 400): Response {
  return jsonResponse({ error: message }, status);
}

function sanitizePlayerName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[\x00-\x1F\x7F]/g, "").trim().replace(/\s+/g, " ");
  if (cleaned.length < 2 || cleaned.length > 24) return null;
  return cleaned;
}

function toClientQuestion(row: QuestionRow, index: number) {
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
    options: JSON.parse(row.options_json) as string[],
  };
}

async function handleHealth(env: Env): Promise<Response> {
  const counts = await env.DB.prepare(
    "SELECT mode, difficulty, COUNT(*) as count FROM questions GROUP BY mode, difficulty"
  ).all<{ mode: string; difficulty: string; count: number }>();

  return jsonResponse({
    ok: true,
    questions: counts.results,
  });
}

async function handleRankedGate(env: Env): Promise<Response> {
  const now = Date.now();
  await env.DB.prepare("DELETE FROM gate_challenges WHERE expires_at < ?").bind(now).run();

  const questionIndex = pickRandomGateIndex();
  const q = getPublicGateQuestion(questionIndex);
  if (!q) return errorResponse("Gate question unavailable", 500);

  const gateId = crypto.randomUUID();
  const expiresAt = now + GATE_TTL_MS;
  await env.DB.prepare(
    "INSERT INTO gate_challenges (id, question_index, expires_at) VALUES (?, ?, ?)"
  )
    .bind(gateId, questionIndex, expiresAt)
    .run();

  return jsonResponse({
    gateId,
    prompt: q.prompt,
    options: q.options,
    expiresAt,
  });
}

const ENTRY_PASS_TTL_MS = 2 * 60 * 60 * 1000;

async function handleRankedGateVerify(request: Request, env: Env): Promise<Response> {
  let body: { playerName?: unknown; gateId?: unknown; gateAnswerIndex?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const playerName = sanitizePlayerName(body.playerName);
  if (!playerName) {
    return errorResponse("Player handle must be between 2 and 24 characters");
  }
  if (typeof body.gateId !== "string" || !body.gateId) {
    return errorResponse("Entry gate challenge is required", 403);
  }
  if (
    typeof body.gateAnswerIndex !== "number" ||
    !Number.isInteger(body.gateAnswerIndex) ||
    body.gateAnswerIndex < 0 ||
    body.gateAnswerIndex > 3
  ) {
    return errorResponse("Please select an answer option (1-4)", 400);
  }

  const now = Date.now();
  await env.DB.prepare("DELETE FROM entry_passes WHERE expires_at < ?").bind(now).run();

  const gateRow = await env.DB.prepare(
    "SELECT id, question_index, expires_at FROM gate_challenges WHERE id = ?"
  )
    .bind(body.gateId)
    .first<{ id: string; question_index: number; expires_at: number }>();

  if (!gateRow || gateRow.expires_at < now) {
    if (gateRow) {
      await env.DB.prepare("DELETE FROM gate_challenges WHERE id = ?").bind(gateRow.id).run();
    }
    return jsonResponse(
      { error: "Entry challenge expired. Try a fresh question.", code: "GATE_EXPIRED" },
      403
    );
  }

  await env.DB.prepare("DELETE FROM gate_challenges WHERE id = ?").bind(gateRow.id).run();

  const gateCheck = checkGateAnswer(gateRow.question_index, body.gateAnswerIndex);
  if (!gateCheck.valid) {
    return jsonResponse(
      {
        error: "Not quite right — try a fresh entry question.",
        hint: gateCheck.hint,
        code: "GATE_WRONG",
      },
      403
    );
  }

  const entryToken = crypto.randomUUID();
  const expiresAt = now + ENTRY_PASS_TTL_MS;
  await env.DB.prepare(
    "INSERT INTO entry_passes (token, player_name, expires_at) VALUES (?, ?, ?)"
  )
    .bind(entryToken, playerName, expiresAt)
    .run();

  return jsonResponse({
    ok: true,
    entryToken,
    playerName,
    expiresAt,
  });
}

async function handleRankedStart(request: Request, env: Env): Promise<Response> {
  let body: {
    entryToken?: unknown;
    playerName?: unknown;
    gateId?: unknown;
    gateAnswerIndex?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const gateNow = Date.now();
  let playerName: string | null = null;

  if (typeof body.entryToken === "string" && body.entryToken) {
    const pass = await env.DB.prepare(
      "SELECT token, player_name, expires_at FROM entry_passes WHERE token = ?"
    )
      .bind(body.entryToken)
      .first<{ token: string; player_name: string; expires_at: number }>();

    if (!pass || pass.expires_at < gateNow) {
      if (pass) {
        await env.DB.prepare("DELETE FROM entry_passes WHERE token = ?").bind(pass.token).run();
      }
      return jsonResponse(
        { error: "Entry session expired. Please complete the entry check again.", code: "ENTRY_EXPIRED" },
        403
      );
    }
    playerName = pass.player_name;
  } else {
    playerName = sanitizePlayerName(body.playerName);
    if (!playerName) {
      return errorResponse("Player name must be between 2 and 24 characters");
    }

    if (typeof body.gateId !== "string" || !body.gateId) {
      return errorResponse("Arena entry gate verification is required", 403);
    }
    if (
      typeof body.gateAnswerIndex !== "number" ||
      !Number.isInteger(body.gateAnswerIndex) ||
      body.gateAnswerIndex < 0 ||
      body.gateAnswerIndex > 3
    ) {
      return errorResponse("Please select a valid gate answer (0..3)", 400);
    }

    const gateRow = await env.DB.prepare(
      "SELECT id, question_index, expires_at FROM gate_challenges WHERE id = ?"
    )
      .bind(body.gateId)
      .first<{ id: string; question_index: number; expires_at: number }>();

    if (!gateRow || gateRow.expires_at < gateNow) {
      if (gateRow) {
        await env.DB.prepare("DELETE FROM gate_challenges WHERE id = ?").bind(gateRow.id).run();
      }
      return jsonResponse(
        { error: "Entry challenge expired. Try a fresh question.", code: "GATE_EXPIRED" },
        403
      );
    }

    await env.DB.prepare("DELETE FROM gate_challenges WHERE id = ?").bind(gateRow.id).run();

    const gateCheck = checkGateAnswer(gateRow.question_index, body.gateAnswerIndex);
    if (!gateCheck.valid) {
      return jsonResponse(
        {
          error: "Not quite right — answer a fresh entry question to enter.",
          hint: gateCheck.hint,
          code: "GATE_WRONG",
        },
        403
      );
    }
  }

  const selectedIds: number[] = [];
  for (const difficulty of ROUND_ORDER) {
    const rows = await env.DB.prepare(
      "SELECT id FROM questions WHERE mode = 'ranked' AND difficulty = ? ORDER BY RANDOM() LIMIT ?"
    )
      .bind(difficulty, QUESTIONS_PER_ROUND)
      .all<{ id: number }>();

    if (rows.results.length < QUESTIONS_PER_ROUND) {
      return errorResponse(
        `Insufficient ranked questions seeded for '${difficulty}' (found ${rows.results.length}, need ${QUESTIONS_PER_ROUND})`,
        503
      );
    }
    for (const r of rows.results) selectedIds.push(r.id);
  }

  const firstQuestion = await env.DB.prepare("SELECT * FROM questions WHERE id = ?")
    .bind(selectedIds[0])
    .first<QuestionRow>();

  if (!firstQuestion) {
    return errorResponse("Failed to load initial question", 500);
  }

  const sessionId = crypto.randomUUID();
  const now = Date.now();

  await env.DB.prepare(
    `INSERT INTO quiz_sessions (
      id, player_name, mode, question_ids_json, current_index, question_started_at,
      answers_json, score, raw_correct, streak, max_streak, total_time_ms,
      easy_correct, medium_correct, hard_correct, status, created_at
    ) VALUES (?, ?, 'ranked', ?, 0, ?, '[]', 0, 0, 0, 0, 0, 0, 0, 0, 'active', ?)`
  )
    .bind(sessionId, playerName, JSON.stringify(selectedIds), now, now)
    .run();

  return jsonResponse({
    sessionId,
    playerName,
    totalQuestions: TOTAL_RANKED_QUESTIONS,
    questionsPerRound: QUESTIONS_PER_ROUND,
    roundTimersMs: TIME_LIMITS_MS,
    question: toClientQuestion(firstQuestion, 0),
  });
}

async function handleRankedNext(request: Request, env: Env): Promise<Response> {
  let body: { sessionId?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }

  if (typeof body.sessionId !== "string" || !body.sessionId) {
    return errorResponse("Missing sessionId");
  }

  const session = await env.DB.prepare("SELECT * FROM quiz_sessions WHERE id = ?")
    .bind(body.sessionId)
    .first<SessionRow>();

  if (!session) return errorResponse("Session not found", 404);
  if (session.status !== "active") return errorResponse("Session already completed", 409);

  const ids = JSON.parse(session.question_ids_json) as number[];
  if (session.current_index >= ids.length) {
    return errorResponse("No remaining questions", 409);
  }

  const q = await env.DB.prepare("SELECT * FROM questions WHERE id = ?")
    .bind(ids[session.current_index])
    .first<QuestionRow>();

  if (!q) return errorResponse("Question not found", 500);

  if (session.question_started_at === null) {
    const now = Date.now();
    await env.DB.prepare("UPDATE quiz_sessions SET question_started_at = ? WHERE id = ? AND question_started_at IS NULL")
      .bind(now, session.id)
      .run();
  }

  return jsonResponse({
    sessionId: session.id,
    question: toClientQuestion(q, session.current_index),
  });
}

async function handleRankedAnswer(request: Request, env: Env): Promise<Response> {
  let body: {
    sessionId?: unknown;
    questionIndex?: unknown;
    selectedIndex?: unknown;
    timedOut?: unknown;
  };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }

  if (typeof body.sessionId !== "string" || !body.sessionId) {
    return errorResponse("Missing sessionId");
  }
  if (typeof body.questionIndex !== "number" || !Number.isInteger(body.questionIndex)) {
    return errorResponse("Invalid questionIndex");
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
    return errorResponse("selectedIndex must be 0..3 or null");
  }

  const session = await env.DB.prepare("SELECT * FROM quiz_sessions WHERE id = ?")
    .bind(body.sessionId)
    .first<SessionRow>();

  if (!session) return errorResponse("Session not found", 404);
  if (session.status !== "active") return errorResponse("Session already completed", 409);
  if (body.questionIndex !== session.current_index) {
    return errorResponse("Question index out of sync", 409);
  }
  if (session.question_started_at === null) {
    return errorResponse("Round has not started yet; call /api/ranked/next first", 409);
  }

  const ids = JSON.parse(session.question_ids_json) as number[];
  const q = await env.DB.prepare("SELECT * FROM questions WHERE id = ?")
    .bind(ids[session.current_index])
    .first<QuestionRow>();

  if (!q) return errorResponse("Question missing", 500);

  const now = Date.now();
  const elapsedMs = now - session.question_started_at;
  const outcome = evaluateRankedAnswer({
    difficulty: q.difficulty,
    isCorrect: selectedIndex !== null && selectedIndex === q.correct_index,
    clientTimedOut: Boolean(body.timedOut) || selectedIndex === null,
    elapsedMs,
    currentStreak: session.streak,
  });

  const options = JSON.parse(q.options_json) as string[];
  const answers = JSON.parse(session.answers_json) as StoredAnswerRecord[];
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
    await env.DB.prepare(
      `UPDATE quiz_sessions SET
        current_index = ?, question_started_at = NULL, answers_json = ?,
        score = ?, raw_correct = ?, streak = ?, max_streak = ?, total_time_ms = ?,
        easy_correct = ?, medium_correct = ?, hard_correct = ?,
        status = 'completed', completed_at = ?
      WHERE id = ? AND current_index = ?`
    )
      .bind(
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
      )
      .run();

    await env.DB.prepare(
      `INSERT INTO leaderboard (
        session_id, player_name, score, raw_correct, total_questions,
        easy_correct, medium_correct, hard_correct, max_streak, total_time_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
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
      )
      .run();

    const rankRow = await env.DB.prepare(
      `SELECT COUNT(*) + 1 AS rank FROM leaderboard
       WHERE score > ? OR (score = ? AND total_time_ms < ?)`
    )
      .bind(newScore, newScore, newTotalTimeMs)
      .first<{ rank: number }>();

    const roundReview = answers.slice(nextIndex - QUESTIONS_PER_ROUND, nextIndex);
    const topicBreakdown = computeTopicBreakdown(answers);

    return jsonResponse({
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

  // Pause timer between rounds so player can read the "Why?" explanations
  const nextStartedAt = roundEnded ? null : now;

  await env.DB.prepare(
    `UPDATE quiz_sessions SET
      current_index = ?, question_started_at = ?, answers_json = ?,
      score = ?, raw_correct = ?, streak = ?, max_streak = ?, total_time_ms = ?,
      easy_correct = ?, medium_correct = ?, hard_correct = ?
    WHERE id = ? AND current_index = ?`
  )
    .bind(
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
    )
    .run();

  let nextQuestion = null;
  if (!roundEnded) {
    const nextQ = await env.DB.prepare("SELECT * FROM questions WHERE id = ?")
      .bind(ids[nextIndex])
      .first<QuestionRow>();
    if (nextQ) {
      nextQuestion = toClientQuestion(nextQ, nextIndex);
    }
  }

  return jsonResponse({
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

async function handleLeaderboard(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const rawLimit = Number(url.searchParams.get("limit") ?? "50");
  const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100) : 50;

  const rows = await env.DB.prepare(
    `SELECT player_name, score, raw_correct, total_questions,
            easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, created_at
     FROM leaderboard
     ORDER BY score DESC, total_time_ms ASC, created_at ASC
     LIMIT ?`
  )
    .bind(limit)
    .all<{
      player_name: string;
      score: number;
      raw_correct: number;
      total_questions: number;
      easy_correct: number;
      medium_correct: number;
      hard_correct: number;
      max_streak: number;
      total_time_ms: number;
      created_at: string;
    }>();

  const bestTimeRow = await env.DB.prepare(
    `SELECT player_name, score, raw_correct, total_time_ms
     FROM leaderboard
     WHERE raw_correct > 0
     ORDER BY total_time_ms ASC, score DESC
     LIMIT 1`
  ).first<{ player_name: string; score: number; raw_correct: number; total_time_ms: number }>();

  return jsonResponse({
    entries: rows.results.map((r, i) => ({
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
      topScore: rows.results[0]
        ? { playerName: rows.results[0].player_name, score: rows.results[0].score }
        : null,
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

async function handlePracticeQuestions(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const difficulty = url.searchParams.get("difficulty") ?? "all";
  const topic = url.searchParams.get("topic") ?? "all";

  const conditions = ["mode = 'practice'"];
  const binds: string[] = [];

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
  const stmt = binds.length > 0 ? env.DB.prepare(sql).bind(...binds) : env.DB.prepare(sql);
  const rows = await stmt.all<{
    id: number;
    difficulty: Difficulty;
    topic: string;
    prompt: string;
    code_snippet: string | null;
    options_json: string;
  }>();

  const topicsRows = await env.DB.prepare(
    "SELECT DISTINCT topic FROM questions WHERE mode = 'practice' ORDER BY topic ASC"
  ).all<{ topic: string }>();

  return jsonResponse({
    questions: rows.results.map((q) => ({
      id: q.id,
      difficulty: q.difficulty,
      topic: q.topic,
      prompt: q.prompt,
      codeSnippet: q.code_snippet,
      options: JSON.parse(q.options_json) as string[],
    })),
    topics: topicsRows.results.map((t) => t.topic),
  });
}

async function handlePracticeCheck(request: Request, env: Env): Promise<Response> {
  let body: { questionId?: unknown; selectedIndex?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }

  if (typeof body.questionId !== "number" || !Number.isInteger(body.questionId)) {
    return errorResponse("Invalid questionId");
  }
  if (
    typeof body.selectedIndex !== "number" ||
    !Number.isInteger(body.selectedIndex) ||
    body.selectedIndex < 0 ||
    body.selectedIndex > 3
  ) {
    return errorResponse("selectedIndex must be 0..3");
  }

  const q = await env.DB.prepare(
    "SELECT id, correct_index, explanation, topic FROM questions WHERE id = ? AND mode = 'practice'"
  )
    .bind(body.questionId)
    .first<{ id: number; correct_index: number; explanation: string; topic: string }>();

  if (!q) return errorResponse("Practice question not found", 404);

  return jsonResponse({
    questionId: q.id,
    isCorrect: body.selectedIndex === q.correct_index,
    correctIndex: q.correct_index,
    explanation: q.explanation,
    topic: q.topic,
  });
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

interface SyncEntryPayload {
  sessionId?: unknown;
  playerName?: unknown;
  score?: unknown;
  rawCorrect?: unknown;
  totalQuestions?: unknown;
  easyCorrect?: unknown;
  mediumCorrect?: unknown;
  hardCorrect?: unknown;
  maxStreak?: unknown;
  totalTimeMs?: unknown;
  createdAt?: unknown;
}

async function handleLeaderboardSync(request: Request, env: Env): Promise<Response> {
  if (!env.SYNC_SECRET) {
    return errorResponse("Sync secret not configured on server", 503);
  }

  const auth = request.headers.get("authorization") ?? "";
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (!match || !timingSafeEqualStr(match[1].trim(), env.SYNC_SECRET)) {
    return errorResponse("Unauthorized", 401);
  }

  let body: { entries?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }

  if (!Array.isArray(body.entries) || body.entries.length > 500) {
    return errorResponse("entries must be an array of at most 500 items");
  }

  const stmts: D1PreparedStatement[] = [];
  for (const raw of body.entries as SyncEntryPayload[]) {
    if (typeof raw.sessionId !== "string" || raw.sessionId.length < 8 || raw.sessionId.length > 64) continue;
    const playerName = sanitizePlayerName(raw.playerName);
    if (!playerName) continue;
    const score = Number(raw.score);
    const rawCorrect = Number(raw.rawCorrect);
    const totalQuestions = Number(raw.totalQuestions);
    const easyCorrect = Number(raw.easyCorrect);
    const mediumCorrect = Number(raw.mediumCorrect);
    const hardCorrect = Number(raw.hardCorrect);
    const maxStreak = Number(raw.maxStreak);
    const totalTimeMs = Number(raw.totalTimeMs);
    const createdAt = typeof raw.createdAt === "string" && raw.createdAt.length <= 32 ? raw.createdAt : null;

    if (
      !Number.isInteger(score) || score < 0 || score > 50_000 ||
      !Number.isInteger(rawCorrect) || rawCorrect < 0 || rawCorrect > 30 ||
      totalQuestions !== 30 ||
      !Number.isInteger(easyCorrect) || easyCorrect < 0 || easyCorrect > 10 ||
      !Number.isInteger(mediumCorrect) || mediumCorrect < 0 || mediumCorrect > 10 ||
      !Number.isInteger(hardCorrect) || hardCorrect < 0 || hardCorrect > 10 ||
      !Number.isInteger(maxStreak) || maxStreak < 0 || maxStreak > 30 ||
      !Number.isInteger(totalTimeMs) || totalTimeMs < 0 || totalTimeMs > 3_600_000
    ) {
      continue;
    }

    stmts.push(
      env.DB.prepare(
        `INSERT OR IGNORE INTO leaderboard (
          session_id, player_name, score, raw_correct, total_questions,
          easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')))`
      ).bind(
        raw.sessionId,
        playerName,
        score,
        rawCorrect,
        totalQuestions,
        easyCorrect,
        mediumCorrect,
        hardCorrect,
        maxStreak,
        totalTimeMs,
        createdAt
      )
    );
  }

  if (stmts.length > 0) {
    await env.DB.batch(stmts);
  }

  const remote = await env.DB.prepare(
    `SELECT session_id, player_name, score, raw_correct, total_questions,
            easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, created_at
     FROM leaderboard
     ORDER BY score DESC, total_time_ms ASC, created_at ASC
     LIMIT 500`
  ).all<{
    session_id: string;
    player_name: string;
    score: number;
    raw_correct: number;
    total_questions: number;
    easy_correct: number;
    medium_correct: number;
    hard_correct: number;
    max_streak: number;
    total_time_ms: number;
    created_at: string;
  }>();

  return jsonResponse({
    ok: true,
    received: stmts.length,
    remoteEntries: remote.results.map((r) => ({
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
  });
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname.startsWith("/api/")) {
      if (url.pathname === "/api/health" && request.method === "GET") {
        return handleHealth(env);
      }
      if (url.pathname === "/api/ranked/gate" && request.method === "GET") {
        return handleRankedGate(env);
      }
      if (url.pathname === "/api/ranked/gate/verify" && request.method === "POST") {
        return handleRankedGateVerify(request, env);
      }
      if (url.pathname === "/api/ranked/start" && request.method === "POST") {
        return handleRankedStart(request, env);
      }
      if (url.pathname === "/api/ranked/next" && request.method === "POST") {
        return handleRankedNext(request, env);
      }
      if (url.pathname === "/api/ranked/answer" && request.method === "POST") {
        return handleRankedAnswer(request, env);
      }
      if (url.pathname === "/api/leaderboard" && request.method === "GET") {
        return handleLeaderboard(request, env);
      }
      if (url.pathname === "/api/sync/leaderboard" && request.method === "POST") {
        return handleLeaderboardSync(request, env);
      }
      if (url.pathname === "/api/practice/questions" && request.method === "GET") {
        return handlePracticeQuestions(request, env);
      }
      if (url.pathname === "/api/practice/check" && request.method === "POST") {
        return handlePracticeCheck(request, env);
      }
      return errorResponse("Not found", 404);
    }

    return env.ASSETS.fetch(request);
  },
};
