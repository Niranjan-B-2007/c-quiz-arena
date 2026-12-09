import {
  buildScoresCsv,
  extractAdminPassword,
  timingSafeEqualStr,
} from "./admin.mjs";
import {
  BADGE_CATALOG,
  computeRankedXp,
  computeTopicBreakdown,
  Difficulty,
  evaluateRankedAnswer,
  evaluateUnlockedBadges,
  QUESTIONS_PER_ROUND,
  ROUND_ORDER,
  selectBalancedRoundQuestions,
  TIME_LIMITS_MS,
  TOTAL_RANKED_QUESTIONS,
} from "./scoring.mjs";

export interface Env {
  DB: D1Database;
  ASSETS: Fetcher;
  SYNC_SECRET?: string;
  ADMIN_PASSWORD?: string;
}

interface QuestionRow {
  id: number;
  slug: string;
  mode: "ranked" | "practice" | "boss";
  difficulty: Difficulty | "boss";
  topic: string;
  prompt: string;
  code_snippet: string | null;
  options_json: string;
  correct_index: number;
  explanation: string;
}

interface PlayerRow {
  device_token: string;
  player_name: string;
  xp: number;
  ranked_completed: number;
  badges_json: string;
  created_at: number;
  updated_at: number;
}

interface SessionRow {
  id: string;
  device_token: string | null;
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

function errorResponse(message: string, status = 400, extra: Record<string, unknown> = {}): Response {
  return jsonResponse({ error: message, ...extra }, status);
}

function sanitizePlayerName(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.replace(/[\x00-\x1F\x7F]/g, "").trim().replace(/\s+/g, " ");
  if (cleaned.length < 2 || cleaned.length > 24) return null;
  return cleaned;
}

function sanitizeDeviceToken(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const cleaned = raw.trim();
  if (cleaned.length < 8 || cleaned.length > 64 || !/^[a-zA-Z0-9_-]+$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function formatPlayerProfile(row: PlayerRow | null) {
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
  const badgeIds = JSON.parse(row.badges_json || "[]") as string[];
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

function toClientQuestion(row: QuestionRow, index: number) {
  const roundNumber = Math.floor(index / QUESTIONS_PER_ROUND) + 1;
  const roundIndex = index % QUESTIONS_PER_ROUND;
  const diff = row.difficulty as Difficulty;
  return {
    id: row.id,
    index,
    roundNumber,
    roundIndex,
    round: diff,
    timeLimitMs: TIME_LIMITS_MS[diff],
    topic: row.topic,
    prompt: row.prompt,
    codeSnippet: row.code_snippet,
    options: JSON.parse(row.options_json) as string[],
  };
}

async function ensureUniquePlayer(
  env: Env,
  deviceToken: string,
  playerName: string
): Promise<{ ok: true; player: PlayerRow } | { ok: false; response: Response }> {
  const existingByName = await env.DB.prepare(
    "SELECT * FROM players WHERE player_name = ? COLLATE NOCASE"
  )
    .bind(playerName)
    .first<PlayerRow>();

  if (existingByName && existingByName.device_token !== deviceToken) {
    return {
      ok: false,
      response: errorResponse("That player name is already taken. Choose another unique handle.", 409, {
        code: "NAME_TAKEN",
      }),
    };
  }

  const now = Date.now();
  const existingByToken = await env.DB.prepare("SELECT * FROM players WHERE device_token = ?")
    .bind(deviceToken)
    .first<PlayerRow>();

  if (existingByToken) {
    if (existingByToken.player_name !== playerName) {
      await env.DB.prepare("UPDATE players SET player_name = ?, updated_at = ? WHERE device_token = ?")
        .bind(playerName, now, deviceToken)
        .run();
      existingByToken.player_name = playerName;
      existingByToken.updated_at = now;
    }
    return { ok: true, player: existingByToken };
  }

  const created: PlayerRow = {
    device_token: deviceToken,
    player_name: playerName,
    xp: 0,
    ranked_completed: 0,
    badges_json: "[]",
    created_at: now,
    updated_at: now,
  };

  await env.DB.prepare(
    `INSERT INTO players (device_token, player_name, xp, ranked_completed, badges_json, created_at, updated_at)
     VALUES (?, ?, 0, 0, '[]', ?, ?)`
  )
    .bind(deviceToken, playerName, now, now)
    .run();

  return { ok: true, player: created };
}

async function isQuizOpen(env: Env): Promise<boolean> {
  try {
    const row = await env.DB.prepare("SELECT value FROM app_settings WHERE key = 'quiz_open'")
      .first<{ value: string }>();
    return row ? row.value !== "0" : true;
  } catch {
    return true;
  }
}

async function handleHealth(env: Env): Promise<Response> {
  const [counts, quizOpen] = await Promise.all([
    env.DB.prepare(
      "SELECT mode, difficulty, COUNT(*) as count FROM questions GROUP BY mode, difficulty"
    ).all<{ mode: string; difficulty: string; count: number }>(),
    isQuizOpen(env),
  ]);

  return jsonResponse({
    ok: true,
    quizOpen,
    questions: counts.results,
  });
}

async function handlePlayerMe(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const deviceToken = sanitizeDeviceToken(url.searchParams.get("deviceToken"));
  if (!deviceToken) {
    return jsonResponse(formatPlayerProfile(null));
  }

  const player = await env.DB.prepare("SELECT * FROM players WHERE device_token = ?")
    .bind(deviceToken)
    .first<PlayerRow>();

  return jsonResponse(formatPlayerProfile(player ?? null));
}

async function handlePlayerRegister(request: Request, env: Env): Promise<Response> {
  let body: { deviceToken?: unknown; playerName?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const deviceToken = sanitizeDeviceToken(body.deviceToken);
  if (!deviceToken) return errorResponse("Invalid device token");

  const playerName = sanitizePlayerName(body.playerName);
  if (!playerName) return errorResponse("Player name must be between 2 and 24 characters");

  const result = await ensureUniquePlayer(env, deviceToken, playerName);
  if (!result.ok) return result.response;

  return jsonResponse(formatPlayerProfile(result.player));
}

async function handleRankedStart(request: Request, env: Env): Promise<Response> {
  if (!(await isQuizOpen(env))) {
    return errorResponse("The ranked quiz is currently closed by the organizer.", 403, {
      code: "QUIZ_CLOSED",
    });
  }

  let body: { deviceToken?: unknown; playerName?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const deviceToken = sanitizeDeviceToken(body.deviceToken);
  if (!deviceToken) {
    return errorResponse("Missing or invalid device token");
  }

  const playerName = sanitizePlayerName(body.playerName);
  if (!playerName) {
    return errorResponse("Player name must be between 2 and 24 characters");
  }

  const reg = await ensureUniquePlayer(env, deviceToken, playerName);
  if (!reg.ok) return reg.response;

  const selectedIds: number[] = [];
  for (const difficulty of ROUND_ORDER) {
    const rows = await env.DB.prepare(
      "SELECT id, code_snippet FROM questions WHERE mode = 'ranked' AND difficulty = ?"
    )
      .bind(difficulty)
      .all<{ id: number; code_snippet: string | null }>();

    const pickedIds = selectBalancedRoundQuestions(rows.results, QUESTIONS_PER_ROUND);
    if (pickedIds.length < QUESTIONS_PER_ROUND) {
      return errorResponse(
        `Insufficient ranked questions seeded for '${difficulty}' (found ${rows.results.length}, need ${QUESTIONS_PER_ROUND})`,
        503
      );
    }
    for (const id of pickedIds) selectedIds.push(id);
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
      id, device_token, player_name, mode, question_ids_json, current_index, question_started_at,
      answers_json, score, raw_correct, streak, max_streak, total_time_ms,
      easy_correct, medium_correct, hard_correct, status, created_at
    ) VALUES (?, ?, ?, 'ranked', ?, 0, ?, '[]', 0, 0, 0, 0, 0, 0, 0, 0, 'active', ?)`
  )
    .bind(sessionId, deviceToken, reg.player.player_name, JSON.stringify(selectedIds), now, now)
    .run();

  return jsonResponse({
    sessionId,
    playerName: reg.player.player_name,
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
    await env.DB.prepare(
      "UPDATE quiz_sessions SET question_started_at = ? WHERE id = ? AND question_started_at IS NULL"
    )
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
  const diff = q.difficulty as Difficulty;
  const outcome = evaluateRankedAnswer({
    difficulty: diff,
    isCorrect: selectedIndex !== null && selectedIndex === q.correct_index,
    clientTimedOut: Boolean(body.timedOut) || selectedIndex === null,
    elapsedMs,
    currentStreak: session.streak,
  });

  const options = JSON.parse(q.options_json) as string[];
  const answers = JSON.parse(session.answers_json) as StoredAnswerRecord[];
  answers.push({
    questionIndex: session.current_index,
    round: diff,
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
    session.easy_correct + (diff === "easy" && outcome.acceptedAsCorrect ? 1 : 0);
  const newMediumCorrect =
    session.medium_correct + (diff === "medium" && outcome.acceptedAsCorrect ? 1 : 0);
  const newHardCorrect =
    session.hard_correct + (diff === "hard" && outcome.acceptedAsCorrect ? 1 : 0);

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
        session_id, device_token, player_name, score, raw_correct, total_questions,
        easy_correct, medium_correct, hard_correct, max_streak, total_time_ms
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
      .bind(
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
      )
      .run();

    // Update player progression (XP, ranked_completed, badges)
    const timeouts = answers.filter((a) => a.timedOut).length;
    let xpEarned = computeRankedXp({
      rawCorrect: newRawCorrect,
      maxStreak: newMaxStreak,
      isFirstCompletion: false,
    });
    let totalXp = xpEarned;
    let rankedCompleted = 1;
    let allBadgeIds: string[] = [];
    let newlyUnlocked: { id: string; title: string; desc: string }[] = [];

    if (session.device_token) {
      const player = await env.DB.prepare("SELECT * FROM players WHERE device_token = ?")
        .bind(session.device_token)
        .first<PlayerRow>();
      if (player) {
        const isFirst = player.ranked_completed === 0;
        xpEarned = computeRankedXp({
          rawCorrect: newRawCorrect,
          maxStreak: newMaxStreak,
          isFirstCompletion: isFirst,
        });
        rankedCompleted = player.ranked_completed + 1;
        totalXp = player.xp + xpEarned;

        const existingBadges = JSON.parse(player.badges_json || "[]") as string[];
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

        await env.DB.prepare(
          "UPDATE players SET xp = ?, ranked_completed = ?, badges_json = ?, updated_at = ? WHERE device_token = ?"
        )
          .bind(totalXp, rankedCompleted, JSON.stringify(allBadgeIds), now, session.device_token)
          .run();
      }
    }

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
      completedRound: diff,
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
    completedRound: roundEnded ? diff : null,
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
  const deviceToken = sanitizeDeviceToken(url.searchParams.get("deviceToken"));
  const difficulty = url.searchParams.get("difficulty") ?? "all";
  const topic = url.searchParams.get("topic") ?? "all";

  if (!deviceToken) {
    return errorResponse("Untimed Practice unlocks after finishing 1 ranked quiz.", 403, {
      code: "PRACTICE_LOCKED",
      required: 1,
      rankedCompleted: 0,
    });
  }

  const player = await env.DB.prepare("SELECT * FROM players WHERE device_token = ?")
    .bind(deviceToken)
    .first<PlayerRow>();

  if (!player || player.ranked_completed < 1) {
    return errorResponse("Untimed Practice unlocks after finishing 1 ranked quiz.", 403, {
      code: "PRACTICE_LOCKED",
      required: 1,
      rankedCompleted: player?.ranked_completed ?? 0,
    });
  }

  if (difficulty === "boss" && player.ranked_completed < 3) {
    return errorResponse("Boss Set unlocks after finishing 3 ranked quizzes.", 403, {
      code: "BOSS_LOCKED",
      required: 3,
      rankedCompleted: player.ranked_completed,
    });
  }

  const targetMode = difficulty === "boss" ? "boss" : "practice";
  const conditions = ["mode = ?"];
  const binds: string[] = [targetMode];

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
  const rows = await env.DB.prepare(sql)
    .bind(...binds)
    .all<{
      id: number;
      difficulty: Difficulty | "boss";
      topic: string;
      prompt: string;
      code_snippet: string | null;
      options_json: string;
    }>();

  const topicsRows = await env.DB.prepare(
    "SELECT DISTINCT topic FROM questions WHERE mode = ? ORDER BY topic ASC"
  )
    .bind(targetMode)
    .all<{ topic: string }>();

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
    rankedCompleted: player.ranked_completed,
    bossUnlocked: player.ranked_completed >= 3,
  });
}

async function handlePracticeCheck(request: Request, env: Env): Promise<Response> {
  let body: { deviceToken?: unknown; questionId?: unknown; selectedIndex?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const deviceToken = sanitizeDeviceToken(body.deviceToken);
  if (!deviceToken) {
    return errorResponse("Untimed Practice requires completing 1 ranked quiz first.", 403, {
      code: "PRACTICE_LOCKED",
    });
  }

  const player = await env.DB.prepare("SELECT * FROM players WHERE device_token = ?")
    .bind(deviceToken)
    .first<PlayerRow>();

  if (!player || player.ranked_completed < 1) {
    return errorResponse("Untimed Practice unlocks after finishing 1 ranked quiz.", 403, {
      code: "PRACTICE_LOCKED",
    });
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
    "SELECT id, mode, correct_index, explanation, topic FROM questions WHERE id = ? AND mode IN ('practice', 'boss')"
  )
    .bind(body.questionId)
    .first<{ id: number; mode: string; correct_index: number; explanation: string; topic: string }>();

  if (!q) return errorResponse("Practice question not found", 404);

  if (q.mode === "boss" && player.ranked_completed < 3) {
    return errorResponse("Boss Set unlocks after finishing 3 ranked quizzes.", 403, {
      code: "BOSS_LOCKED",
    });
  }

  const isCorrect = body.selectedIndex === q.correct_index;
  const xpEarned = isCorrect ? (q.mode === "boss" ? 25 : 10) : 0;
  let totalXp = player.xp;
  if (xpEarned > 0) {
    totalXp += xpEarned;
    await env.DB.prepare("UPDATE players SET xp = ?, updated_at = ? WHERE device_token = ?")
      .bind(totalXp, Date.now(), deviceToken)
      .run();
  }

  return jsonResponse({
    questionId: q.id,
    isCorrect,
    correctIndex: q.correct_index,
    explanation: q.explanation,
    topic: q.topic,
    xpEarned,
    totalXp,
  });
}

function requireAdmin(request: Request, env: Env): Response | null {
  const expected = env.ADMIN_PASSWORD?.trim();
  if (!expected) {
    return errorResponse("Admin password not configured on server", 503);
  }
  const provided = extractAdminPassword(request.headers);
  if (!provided || !timingSafeEqualStr(provided, expected)) {
    return errorResponse("Unauthorized", 401);
  }
  return null;
}

async function handleAdminLogin(request: Request, env: Env): Promise<Response> {
  const expected = env.ADMIN_PASSWORD?.trim();
  if (!expected) {
    return errorResponse("Admin password not configured on server", 503);
  }
  let body: { password?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }
  const provided = typeof body.password === "string" ? body.password.trim() : "";
  if (!provided || !timingSafeEqualStr(provided, expected)) {
    return errorResponse("Invalid admin password", 401);
  }
  return jsonResponse({ ok: true });
}

async function fetchAllAdminScores(env: Env) {
  const rows = await env.DB.prepare(
    `SELECT session_id, player_name, device_token, score, raw_correct, total_questions,
            easy_correct, medium_correct, hard_correct, max_streak, total_time_ms, created_at
     FROM leaderboard
     ORDER BY score DESC, total_time_ms ASC, created_at ASC`
  ).all<{
    session_id: string;
    player_name: string;
    device_token: string | null;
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

  return rows.results.map((r, i) => ({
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
  }));
}

async function handleAdminOverview(request: Request, env: Env): Promise<Response> {
  const authErr = requireAdmin(request, env);
  if (authErr) return authErr;

  const [entries, quizOpen, playerStats, activeStats] = await Promise.all([
    fetchAllAdminScores(env),
    isQuizOpen(env),
    env.DB.prepare("SELECT COUNT(*) as c FROM players").first<{ c: number }>(),
    env.DB.prepare("SELECT COUNT(*) as c FROM quiz_sessions WHERE status = 'active'").first<{ c: number }>(),
  ]);

  return jsonResponse({
    ok: true,
    quizOpen,
    entries,
    playersCount: playerStats?.c ?? 0,
    activeSessionsCount: activeStats?.c ?? 0,
  });
}

async function handleAdminExportCsv(request: Request, env: Env): Promise<Response> {
  const authErr = requireAdmin(request, env);
  if (authErr) return authErr;

  const entries = await fetchAllAdminScores(env);
  const csv = buildScoresCsv(entries);
  return new Response(csv, {
    status: 200,
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="c-quiz-arena-scores.csv"',
      "cache-control": "no-store",
    },
  });
}

async function handleAdminQuizStatus(request: Request, env: Env): Promise<Response> {
  const authErr = requireAdmin(request, env);
  if (authErr) return authErr;

  let body: { open?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }
  if (typeof body.open !== "boolean") {
    return errorResponse("open must be a boolean");
  }

  const now = Date.now();
  await env.DB.prepare(
    `INSERT INTO app_settings (key, value, updated_at)
     VALUES ('quiz_open', ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`
  )
    .bind(body.open ? "1" : "0", now)
    .run();

  return jsonResponse({ ok: true, quizOpen: body.open });
}

async function handleAdminDelete(request: Request, env: Env): Promise<Response> {
  const authErr = requireAdmin(request, env);
  if (authErr) return authErr;

  let body: { playerNames?: unknown; sessionIds?: unknown };
  try {
    body = await request.json();
  } catch {
    return errorResponse("Invalid JSON body");
  }

  const playerNames = Array.isArray(body.playerNames)
    ? body.playerNames
        .map((n) => sanitizePlayerName(n))
        .filter((n): n is string => Boolean(n))
    : [];
  const sessionIds = Array.isArray(body.sessionIds)
    ? body.sessionIds
        .filter((s): s is string => typeof s === "string" && s.trim().length >= 8 && s.trim().length <= 64)
        .map((s) => s.trim())
    : [];

  if (playerNames.length === 0 && sessionIds.length === 0) {
    return errorResponse("Specify at least one valid playerName or sessionId to delete");
  }

  const stmts: D1PreparedStatement[] = [];
  for (const name of playerNames.slice(0, 100)) {
    stmts.push(env.DB.prepare("DELETE FROM leaderboard WHERE player_name = ? COLLATE NOCASE").bind(name));
    stmts.push(env.DB.prepare("DELETE FROM quiz_sessions WHERE player_name = ? COLLATE NOCASE").bind(name));
    stmts.push(env.DB.prepare("DELETE FROM players WHERE player_name = ? COLLATE NOCASE").bind(name));
  }
  for (const sid of sessionIds.slice(0, 100)) {
    stmts.push(env.DB.prepare("DELETE FROM leaderboard WHERE session_id = ?").bind(sid));
    stmts.push(env.DB.prepare("DELETE FROM quiz_sessions WHERE id = ?").bind(sid));
  }

  await env.DB.batch(stmts);
  return jsonResponse({
    ok: true,
    deletedPlayers: playerNames.length,
    deletedSessions: sessionIds.length,
  });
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
      if (url.pathname === "/api/player/me" && request.method === "GET") {
        return handlePlayerMe(request, env);
      }
      if (url.pathname === "/api/player/register" && request.method === "POST") {
        return handlePlayerRegister(request, env);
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
      if (url.pathname === "/api/admin/login" && request.method === "POST") {
        return handleAdminLogin(request, env);
      }
      if (url.pathname === "/api/admin/overview" && request.method === "GET") {
        return handleAdminOverview(request, env);
      }
      if (url.pathname === "/api/admin/export.csv" && request.method === "GET") {
        return handleAdminExportCsv(request, env);
      }
      if (url.pathname === "/api/admin/quiz-status" && request.method === "POST") {
        return handleAdminQuizStatus(request, env);
      }
      if (url.pathname === "/api/admin/delete" && request.method === "POST") {
        return handleAdminDelete(request, env);
      }
      return errorResponse("Not found", 404);
    }

    return env.ASSETS.fetch(request);
  },
};
