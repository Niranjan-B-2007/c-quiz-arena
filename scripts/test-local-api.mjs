import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { GATE_QUESTIONS } from "../src/gate.mjs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:8787";
const rootDir = path.resolve(import.meta.dirname, "..");

const rankedData = JSON.parse(
  fs.readFileSync(path.join(rootDir, "data", "ranked-questions.json"), "utf8")
);
const answerLookup = new Map(rankedData.map((q) => [q.prompt + "||" + (q.codeSnippet ?? ""), q.correctIndex]));
const gateLookup = new Map(GATE_QUESTIONS.map((q) => [q.prompt, q.correctIndex]));

async function api(pathname, options = {}) {
  const res = await fetch(`${BASE}${pathname}`, {
    headers: { "content-type": "application/json" },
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

  const blocked = await api("/api/ranked/start", {
    method: "POST",
    body: JSON.stringify({ playerName: "e2e_tester" }),
  });
  assert.equal(blocked.status, 403);

  const g1 = await api("/api/ranked/gate");
  assert.equal(g1.status, 200);
  const g1Correct = gateLookup.get(g1.data.prompt);
  assert.notEqual(g1Correct, undefined);

  const wrongGate = await api("/api/ranked/start", {
    method: "POST",
    body: JSON.stringify({
      playerName: "e2e_tester",
      gateId: g1.data.gateId,
      gateAnswerIndex: (g1Correct + 1) % 4,
    }),
  });
  assert.equal(wrongGate.status, 403);

  const g2 = await api("/api/ranked/gate");
  assert.equal(g2.status, 200);
  const g2Correct = gateLookup.get(g2.data.prompt);

  const start = await api("/api/ranked/start", {
    method: "POST",
    body: JSON.stringify({
      playerName: "e2e_tester",
      gateId: g2.data.gateId,
      gateAnswerIndex: g2Correct,
    }),
  });
  assert.equal(start.status, 200);
  assert.equal(start.data.totalQuestions, 30);
  assert.equal(start.data.question.correctIndex, undefined, "correctIndex must never leak to client");
  assert.equal(start.data.question.explanation, undefined, "explanation must never leak to client");

  const sessionId = start.data.sessionId;
  let currentQ = start.data.question;
  let finalPayload = null;

  for (let i = 0; i < 30; i++) {
    assert.equal(currentQ.index, i);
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
  assert.equal(finalPayload.summary.rawCorrect, 28);
  assert.ok(finalPayload.summary.score > 0);
  assert.ok(finalPayload.summary.topicBreakdown.length > 0);

  const lb = await api("/api/leaderboard");
  assert.equal(lb.status, 200);
  assert.ok(lb.data.entries.some((e) => e.playerName === "e2e_tester"));

  const prac = await api("/api/practice/questions?difficulty=easy");
  assert.equal(prac.status, 200);
  assert.equal(prac.data.questions.length, 10);
  assert.equal(prac.data.questions[0].correctIndex, undefined);

  const check = await api("/api/practice/check", {
    method: "POST",
    body: JSON.stringify({ questionId: prac.data.questions[0].id, selectedIndex: 0 }),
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
