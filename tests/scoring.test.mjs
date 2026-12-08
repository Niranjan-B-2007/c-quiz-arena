import assert from "node:assert/strict";
import test from "node:test";
import { checkGateAnswer, GATE_QUESTIONS, getPublicGateQuestion } from "../src/gate.mjs";
import { computeTopicBreakdown, evaluateRankedAnswer, NETWORK_GRACE_MS, TIME_LIMITS_MS } from "../src/scoring.mjs";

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
    elapsedMs: 5_000,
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

test("Arena Gate questions hide correctIndex and validate accurately", () => {
  assert.ok(GATE_QUESTIONS.length >= 8);
  const pub = getPublicGateQuestion(0);
  assert.ok(pub);
  assert.equal("correctIndex" in pub, false);
  assert.equal(pub.options.length, 4);

  const ok = checkGateAnswer(0, GATE_QUESTIONS[0].correctIndex);
  assert.equal(ok.valid, true);
  assert.equal(ok.hint, null);

  const bad = checkGateAnswer(0, (GATE_QUESTIONS[0].correctIndex + 1) % 4);
  assert.equal(bad.valid, false);
  assert.ok(bad.hint && bad.hint.length > 5);
});
