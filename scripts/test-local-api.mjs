import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:8787";
const rootDir = path.resolve(import.meta.dirname, "..");

const rankedData = JSON.parse(
  fs.readFileSync(path.join(rootDir, "data", "ranked-questions.json"), "utf8")
);
const answerLookup = new Map(rankedData.map((q) => [q.prompt + "||" + (q.codeSnippet ?? ""), q.correctIndex]));

async function api(pathname, options = {}) {
  const res = await fetch(`${BASE}${pathname}`, {
    headers: { "content-type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function run() {
  const health = await api("/api/health");
  assert.equal(health.status, 200);
  assert.equal(health.data.ok, true);
  console.log("Health check passed:", health.data.questions);

  const deviceToken = `e2e_token_${Date.now()}`;
  const playerName = `e2e_${Date.now()}`.slice(0, 20);

  const lockedPrac = await api(`/api/practice/questions?deviceToken=${deviceToken}&difficulty=easy`);
  assert.equal(lockedPrac.status, 403);
  assert.equal(lockedPrac.data.code, "PRACTICE_LOCKED");

  const start = await api("/api/ranked/start", {
    method: "POST",
    body: JSON.stringify({ deviceToken, playerName }),
  });
  assert.equal(start.status, 200);
  assert.equal(start.data.totalQuestions, 30);
  assert.equal(start.data.roundTimersMs.easy, 30_000);
  assert.equal(start.data.roundTimersMs.medium, 25_000);
  assert.equal(start.data.roundTimersMs.hard, 20_000);
  assert.equal(start.data.question.correctIndex, undefined, "correctIndex must never leak to client");
  assert.equal(start.data.question.explanation, undefined, "explanation must never leak to client");

  const dupName = await api("/api/ranked/start", {
    method: "POST",
    body: JSON.stringify({ deviceToken: `${deviceToken}_other`, playerName: playerName.toUpperCase() }),
  });
  assert.equal(dupName.status, 409);
  assert.equal(dupName.data.code, "NAME_TAKEN");

  const sessionId = start.data.sessionId;
  let currentQ = start.data.question;
  let finalPayload = null;
  const countsByRound = {
    easy: { theory: 0, code: 0 },
    medium: { theory: 0, code: 0 },
    hard: { theory: 0, code: 0 },
  };

  for (let i = 0; i < 30; i++) {
    assert.equal(currentQ.index, i);
    const roundDiff = i < 10 ? "easy" : i < 20 ? "medium" : "hard";
    if (currentQ.codeSnippet) countsByRound[roundDiff].code++;
    else countsByRound[roundDiff].theory++;
    const key = currentQ.prompt + "||" + (currentQ.codeSnippet ?? "");
    const correctIdx = answerLookup.get(key);
    assert.notEqual(correctIdx, undefined, `Missing lookup for question ${i}: ${currentQ.prompt}`);

    // Intentionally miss Q5 and time out Q15 to verify wrong/timeout handling
    let selectedIndex = correctIdx;
    let timedOut = false;
    if (i === 5) selectedIndex = (correctIdx + 1) % 4;
    if (i === 15) {
      selectedIndex = null;
      timedOut = true;
    }

    const ansRes = await api("/api/ranked/answer", {
      method: "POST",
      body: JSON.stringify({
        sessionId,
        questionIndex: i,
        selectedIndex,
        timedOut,
      }),
    });
    assert.equal(ansRes.status, 200);

    if (i === 5) assert.equal(ansRes.data.accepted, false);
    if (i === 15) {
      assert.equal(ansRes.data.accepted, false);
      assert.equal(ansRes.data.timedOut, true);
    }

    if (ansRes.data.completed) {
      finalPayload = ansRes.data;
    } else if (ansRes.data.roundEnded) {
      assert.equal(ansRes.data.roundReview.length, 10);
      const nextRes = await api("/api/ranked/next", {
        method: "POST",
        body: JSON.stringify({ sessionId }),
      });
      assert.equal(nextRes.status, 200);
      currentQ = nextRes.data.question;
    } else {
      currentQ = ansRes.data.nextQuestion;
    }
  }

  assert.ok(finalPayload, "Expected final completion payload");
  for (const d of ["easy", "medium", "hard"]) {
    assert.equal(countsByRound[d].theory, 5, `${d} expected 5 theory questions`);
    assert.equal(countsByRound[d].code, 5, `${d} expected 5 code-output questions`);
  }
  assert.equal(finalPayload.summary.rawCorrect, 28);
  assert.ok(finalPayload.summary.score > 0);
  assert.ok(finalPayload.summary.topicBreakdown.length > 0);

  const lb = await api("/api/leaderboard");
  assert.equal(lb.status, 200);
  assert.ok(lb.data.entries.some((e) => e.playerName === playerName));

  const prac = await api(`/api/practice/questions?deviceToken=${deviceToken}&difficulty=easy`);
  assert.equal(prac.status, 200);
  assert.equal(prac.data.questions.length, 30);
  assert.equal(prac.data.questions[0].correctIndex, undefined);

  const lockedBoss = await api(`/api/practice/questions?deviceToken=${deviceToken}&difficulty=boss`);
  assert.equal(lockedBoss.status, 403);
  assert.equal(lockedBoss.data.code, "BOSS_LOCKED");

  const check = await api("/api/practice/check", {
    method: "POST",
    body: JSON.stringify({ deviceToken, questionId: prac.data.questions[0].id, selectedIndex: 0 }),
  });
  assert.equal(check.status, 200);
  assert.equal(typeof check.data.isCorrect, "boolean");
  assert.ok(check.data.explanation.length > 5);

  const staticHome = await fetch(`${BASE}/`);
  assert.equal(staticHome.status, 200);
  const html = await staticHome.text();
  assert.ok(html.includes("C Quiz Arena"));

  console.log("ALL E2E CHECKS PASSED!", {
    score: finalPayload.summary.score,
    rawCorrect: finalPayload.summary.rawCorrect,
    rank: finalPayload.summary.rank,
  });
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
