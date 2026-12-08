export const ROUND_ORDER = ["easy", "medium", "hard"];
export const QUESTIONS_PER_ROUND = 10;
export const TOTAL_RANKED_QUESTIONS = QUESTIONS_PER_ROUND * ROUND_ORDER.length;

export const TIME_LIMITS_MS = {
  easy: 20_000,
  medium: 15_000,
  hard: 10_000,
};

export const NETWORK_GRACE_MS = 1_500;

export const BASE_POINTS = {
  easy: 100,
  medium: 150,
  hard: 200,
};

export const MAX_SPEED_BONUS = 50;
export const STREAK_STEP_BONUS = 15;
export const MAX_STREAK_BONUS = 150;

/**
 * Evaluates a single ranked answer using server-measured elapsed time.
 * Answers arriving past limit + NETWORK_GRACE_MS are treated as timed out.
 */
export function evaluateRankedAnswer(input) {
  const limitMs = TIME_LIMITS_MS[input.difficulty];
  const rawElapsed = Number.isFinite(input.elapsedMs)
    ? Math.max(0, input.elapsedMs)
    : limitMs + NETWORK_GRACE_MS + 1;
  const serverTimedOut = Boolean(input.clientTimedOut) || rawElapsed > limitMs + NETWORK_GRACE_MS;

  if (serverTimedOut) {
    return {
      acceptedAsCorrect: false,
      timedOut: true,
      pointsEarned: 0,
      basePoints: 0,
      speedBonus: 0,
      streakBonus: 0,
      nextStreak: 0,
      countedTimeMs: limitMs,
    };
  }

  const countedTimeMs = Math.min(rawElapsed, limitMs);

  if (!input.isCorrect) {
    return {
      acceptedAsCorrect: false,
      timedOut: false,
      pointsEarned: 0,
      basePoints: 0,
      speedBonus: 0,
      streakBonus: 0,
      nextStreak: 0,
      countedTimeMs,
    };
  }

  const basePoints = BASE_POINTS[input.difficulty];
  const remainingRatio = Math.max(0, Math.min(1, 1 - countedTimeMs / limitMs));
  const speedBonus = Math.round(MAX_SPEED_BONUS * remainingRatio);
  const nextStreak = input.currentStreak + 1;
  const streakBonus =
    nextStreak > 1 ? Math.min((nextStreak - 1) * STREAK_STEP_BONUS, MAX_STREAK_BONUS) : 0;

  return {
    acceptedAsCorrect: true,
    timedOut: false,
    pointsEarned: basePoints + speedBonus + streakBonus,
    basePoints,
    speedBonus,
    streakBonus,
    nextStreak,
    countedTimeMs,
  };
}

/**
 * Summarizes per-topic accuracy sorted from weakest topic to strongest.
 */
export function computeTopicBreakdown(records) {
  const map = new Map();
  for (const r of records) {
    const entry = map.get(r.topic) ?? { correct: 0, total: 0 };
    entry.total += 1;
    if (r.isCorrect) entry.correct += 1;
    map.set(r.topic, entry);
  }

  return Array.from(map.entries())
    .map(([topic, { correct, total }]) => ({
      topic,
      correct,
      total,
      accuracyPct: total > 0 ? Math.round((correct / total) * 100) : 0,
    }))
    .sort((a, b) => a.accuracyPct - b.accuracyPct || b.total - a.total || a.topic.localeCompare(b.topic));
}
