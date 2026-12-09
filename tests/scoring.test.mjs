import assert from "node:assert/strict";
import test from "node:test";
import {
  computeRankedXp,
  computeTopicBreakdown,
  evaluateRankedAnswer,
  evaluateUnlockedBadges,
  NETWORK_GRACE_MS,
  selectBalancedRoundQuestions,
  TIME_LIMITS_MS,
} from "../src/scoring.mjs";

test("TIME_LIMITS_MS uses 30s easy, 25s medium, 20s hard", () => {
  assert.equal(TIME_LIMITS_MS.easy, 30_000);
  assert.equal(TIME_LIMITS_MS.medium, 25_000);
  assert.equal(TIME_LIMITS_MS.hard, 20_000);
});

test("evaluateRankedAnswer awards base + speed + streak bonuses accurately", () => {
  const first = evaluateRankedAnswer({
    difficulty: "easy",
    isCorrect: true,
    elapsedMs: 0,
    currentStreak: 0,
  });
  assert.equal(first.acceptedAsCorrect, true);
  assert.equal(first.basePoints, 100);
  assert.equal(first.speedBonus, 50);
  assert.equal(first.streakBonus, 0);
  assert.equal(first.pointsEarned, 150);
  assert.equal(first.nextStreak, 1);

  const third = evaluateRankedAnswer({
    difficulty: "hard",
    isCorrect: true,
    elapsedMs: TIME_LIMITS_MS.hard / 2,
    currentStreak: 2,
  });
  assert.equal(third.acceptedAsCorrect, true);
  assert.equal(third.basePoints, 200);
  assert.equal(third.speedBonus, 25);
  assert.equal(third.streakBonus, 30);
  assert.equal(third.pointsEarned, 255);
  assert.equal(third.nextStreak, 3);
});

test("evaluateRankedAnswer enforces server-side timeout beyond grace window", () => {
  const late = evaluateRankedAnswer({
    difficulty: "hard",
    isCorrect: true,
    elapsedMs: TIME_LIMITS_MS.hard + NETWORK_GRACE_MS + 100,
    currentStreak: 5,
  });
  assert.equal(late.acceptedAsCorrect, false);
  assert.equal(late.timedOut, true);
  assert.equal(late.pointsEarned, 0);
  assert.equal(late.nextStreak, 0);
  assert.equal(late.countedTimeMs, TIME_LIMITS_MS.hard);
});

test("evaluateRankedAnswer resets streak on wrong answer", () => {
  const wrong = evaluateRankedAnswer({
    difficulty: "medium",
    isCorrect: false,
    elapsedMs: 3_500,
    currentStreak: 4,
  });
  assert.equal(wrong.acceptedAsCorrect, false);
  assert.equal(wrong.timedOut, false);
  assert.equal(wrong.pointsEarned, 0);
  assert.equal(wrong.nextStreak, 0);
  assert.equal(wrong.countedTimeMs, 3_500);
});

test("computeTopicBreakdown sorts weakest accuracy topics first", () => {
  const breakdown = computeTopicBreakdown([
    { topic: "Pointers", isCorrect: false },
    { topic: "Pointers", isCorrect: true },
    { topic: "Loops", isCorrect: true },
    { topic: "Loops", isCorrect: true },
    { topic: "Memory", isCorrect: false },
  ]);
  assert.deepEqual(
    breakdown.map((b) => [b.topic, b.accuracyPct]),
    [
      ["Memory", 0],
      ["Pointers", 50],
      ["Loops", 100],
    ]
  );
});

test("XP and badge unlocks progress across 1 and 3 ranked completions", () => {
  const xp1 = computeRankedXp({ rawCorrect: 26, maxStreak: 9, isFirstCompletion: true });
  assert.equal(xp1, 50 + 260 + 45 + 50);

  const b1 = evaluateUnlockedBadges({
    existingBadgeIds: [],
    rankedCompleted: 1,
    rawCorrect: 26,
    maxStreak: 9,
    totalTimeMs: 120_000,
    timeouts: 0,
  });
  assert.ok(b1.allBadgeIds.includes("first_compile"));
  assert.ok(b1.allBadgeIds.includes("practice_unlocked"));
  assert.ok(b1.allBadgeIds.includes("c11_centurion"));
  assert.ok(!b1.allBadgeIds.includes("boss_challenger"));

  const b3 = evaluateUnlockedBadges({
    existingBadgeIds: b1.allBadgeIds,
    rankedCompleted: 3,
    rawCorrect: 28,
    maxStreak: 12,
    totalTimeMs: 100_000,
    timeouts: 0,
  });
  assert.ok(b3.allBadgeIds.includes("boss_challenger"));
  assert.equal(b3.newlyUnlocked.length, 1);
});

test("selectBalancedRoundQuestions picks 5 theory and 5 code-output questions", () => {
  const rows = [];
  for (let i = 1; i <= 12; i++) rows.push({ id: i, code_snippet: null });
  for (let i = 101; i <= 112; i++) rows.push({ id: i, code_snippet: `int x = ${i};` });

  const picked = selectBalancedRoundQuestions(rows, 10);
  assert.equal(picked.length, 10);
  assert.equal(new Set(picked).size, 10);
  const theoryCount = picked.filter((id) => id < 100).length;
  const codeCount = picked.filter((id) => id > 100).length;
  assert.equal(theoryCount, 5);
  assert.equal(codeCount, 5);
});
