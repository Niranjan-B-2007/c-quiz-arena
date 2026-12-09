export const ROUND_ORDER = ["easy", "medium", "hard"];
export const QUESTIONS_PER_ROUND = 10;
export const TOTAL_RANKED_QUESTIONS = QUESTIONS_PER_ROUND * ROUND_ORDER.length;

export const TIME_LIMITS_MS = {
  easy: 30_000,
  medium: 25_000,
  hard: 20_000,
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

export const BADGE_CATALOG = [
  { id: "first_compile", title: "First Compile", desc: "Finished 1 ranked quiz" },
  { id: "practice_unlocked", title: "Practice Key", desc: "Unlocked Untimed Practice" },
  { id: "boss_challenger", title: "Boss Challenger", desc: "Completed 3 ranked quizzes & unlocked Boss Set" },
  { id: "streak_master", title: "Hot Streak", desc: "Reached an 8+ answer streak" },
  { id: "zero_timeouts", title: "Zero Timeouts", desc: "Answered all 30 questions before time ran out" },
  { id: "speed_runner", title: "Speed Runner", desc: "20+ correct in under 180s total time" },
  { id: "c11_centurion", title: "C11 Centurion", desc: "Scored 25/30 or higher in a ranked run" },
];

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

export function computeRankedXp({ rawCorrect, maxStreak, isFirstCompletion }) {
  return 50 + rawCorrect * 10 + maxStreak * 5 + (isFirstCompletion ? 50 : 0);
}

export function evaluateUnlockedBadges({
  existingBadgeIds,
  rankedCompleted,
  rawCorrect,
  maxStreak,
  totalTimeMs,
  timeouts,
}) {
  const owned = new Set(existingBadgeIds || []);
  const newlyUnlocked = [];

  const grant = (id) => {
    if (!owned.has(id)) {
      owned.add(id);
      const meta = BADGE_CATALOG.find((b) => b.id === id);
      if (meta) newlyUnlocked.push(meta);
    }
  };

  if (rankedCompleted >= 1) {
    grant("first_compile");
    grant("practice_unlocked");
  }
  if (rankedCompleted >= 3) grant("boss_challenger");
  if (maxStreak >= 8) grant("streak_master");
  if (timeouts === 0) grant("zero_timeouts");
  if (rawCorrect >= 20 && totalTimeMs < 180_000) grant("speed_runner");
  if (rawCorrect >= 25) grant("c11_centurion");

  return {
    allBadgeIds: Array.from(owned),
    newlyUnlocked,
  };
}

function shuffleInPlace(items, rng = Math.random) {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * Picks a shuffled round of `perRound` question IDs balanced half theory (no codeSnippet)
 * and half code-output (non-empty codeSnippet), topping up from the other pool if needed.
 */
export function selectBalancedRoundQuestions(
  rows,
  perRound = QUESTIONS_PER_ROUND,
  rng = Math.random
) {
  const theory = [];
  const code = [];
  for (const row of rows) {
    const snippet = row.code_snippet ?? row.codeSnippet ?? null;
    if (snippet && String(snippet).trim().length > 0) {
      code.push(row.id);
    } else {
      theory.push(row.id);
    }
  }

  shuffleInPlace(theory, rng);
  shuffleInPlace(code, rng);

  const half = Math.floor(perRound / 2);
  const pickedTheory = theory.slice(0, half);
  const pickedCode = code.slice(0, perRound - pickedTheory.length);

  if (pickedTheory.length + pickedCode.length < perRound) {
    const extraTheory = theory.slice(pickedTheory.length);
    const extraCode = code.slice(pickedCode.length);
    const remaining = [...extraTheory, ...extraCode];
    shuffleInPlace(remaining, rng);
    const needed = perRound - (pickedTheory.length + pickedCode.length);
    pickedTheory.push(...remaining.slice(0, needed));
  }

  return shuffleInPlace([...pickedTheory, ...pickedCode], rng);
}
