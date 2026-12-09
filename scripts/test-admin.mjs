import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE_URL || "http://127.0.0.1:8787";
const rootDir = path.resolve(import.meta.dirname, "..");

function resolveAdminPassword() {
  if (process.env.ADMIN_PASSWORD) return process.env.ADMIN_PASSWORD.trim();
  const devVars = path.join(rootDir, ".dev.vars");
  if (fs.existsSync(devVars)) {
    for (const line of fs.readFileSync(devVars, "utf8").split(/\r?\n/)) {
      const m = line.match(/^ADMIN_PASSWORD=(.+)$/);
      if (m) return m[1].trim();
    }
  }
  throw new Error("Set ADMIN_PASSWORD env var or add ADMIN_PASSWORD to .dev.vars before running test-admin.mjs");
}

const ADMIN_PW = resolveAdminPassword();

const rankedData = JSON.parse(
  fs.readFileSync(path.join(rootDir, "data", "ranked-questions.json"), "utf8")
);
const answerLookup = new Map(rankedData.map((q) => [q.prompt + "||" + (q.codeSnippet ?? ""), q.correctIndex]));

async function api(pathname, options = {}) {
  const res = await fetch(`${BASE}${pathname}`, {
    ...options,
    headers: {
      "content-type": "application/json",
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch {
    data = text;
  }
  return { status: res.status, data, headers: res.headers };
}

async function run() {
  const adminHeaders = { authorization: `Bearer ${ADMIN_PW}` };

  // 1. /admin page serves cleanly without leaking secrets
  const adminPage = await fetch(`${BASE}/admin`);
  assert.equal(adminPage.status, 200);
  const adminHtml = await adminPage.text();
  assert.ok(adminHtml.includes("Admin Sign In"));
  assert.ok(!adminHtml.includes(ADMIN_PW), "Admin password must never appear in HTML");
  console.log("1) /admin HTML served cleanly without leaking password.");

  // 2. Unauthenticated & bad password requests must be rejected with 401
  const unauthOverview = await api("/api/admin/overview");
  assert.equal(unauthOverview.status, 401);

  const unauthCsv = await fetch(`${BASE}/api/admin/export.csv`);
  assert.equal(unauthCsv.status, 401);

  const badLogin = await api("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ password: "wrong-password-123" }),
  });
  assert.equal(badLogin.status, 401);
  console.log("2) Unauthenticated /api/admin/* and bad password rejected with 401.");

  // 3. Valid admin login succeeds
  const goodLogin = await api("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ password: ADMIN_PW }),
  });
  assert.equal(goodLogin.status, 200);
  assert.equal(goodLogin.data.ok, true);
  console.log("3) Valid admin password login succeeded (200).");

  // 4. Play a temporary ranked run so we verify overview, CSV export, and delete
  const token = `admin_e2e_${Date.now()}`;
  const playerName = `test_adm_${Date.now()}`.slice(0, 22);
  const start = await api("/api/ranked/start", {
    method: "POST",
    body: JSON.stringify({ deviceToken: token, playerName }),
  });
  assert.equal(start.status, 200);

  let currentQ = start.data.question;
  let score = 0;
  for (let i = 0; i < 30; i++) {
    const idx = answerLookup.get(currentQ.prompt + "||" + (currentQ.codeSnippet ?? ""));
    assert.notEqual(idx, undefined, `Missing answer for ${currentQ.prompt}`);
    const ans = await api("/api/ranked/answer", {
      method: "POST",
      body: JSON.stringify({
        sessionId: start.data.sessionId,
        questionIndex: i,
        selectedIndex: idx,
        timedOut: false,
      }),
    });
    assert.equal(ans.status, 200);
    if (ans.data.completed) {
      score = ans.data.summary.score;
    } else if (ans.data.roundEnded) {
      const nxt = await api("/api/ranked/next", {
        method: "POST",
        body: JSON.stringify({ sessionId: start.data.sessionId }),
      });
      assert.equal(nxt.status, 200);
      currentQ = nxt.data.question;
    } else {
      currentQ = ans.data.nextQuestion;
    }
  }
  assert.ok(score > 0);
  console.log("4) Saved temporary test run for admin verification:", { playerName, score });

  // 5. Verify /api/admin/overview includes the score
  const overview1 = await api("/api/admin/overview", { headers: adminHeaders });
  assert.equal(overview1.status, 200);
  assert.ok(overview1.data.entries.some((e) => e.playerName === playerName && e.score === score));
  console.log("5) /api/admin/overview lists all scores including temporary player.");

  // 6. Verify /api/admin/export.csv returns valid CSV containing the test player
  const csvRes = await fetch(`${BASE}/api/admin/export.csv`, { headers: adminHeaders });
  assert.equal(csvRes.status, 200);
  assert.ok((csvRes.headers.get("content-type") || "").includes("text/csv"));
  const csvText = await csvRes.text();
  assert.ok(csvText.includes("Rank,Player Name,Score,"));
  assert.ok(csvText.includes(playerName));
  console.log("6) /api/admin/export.csv returned valid CSV containing score row.");

  // 7. Close quiz -> /api/health reports quizOpen: false & /api/ranked/start blocks with 403 QUIZ_CLOSED -> reopen
  const closeRes = await api("/api/admin/quiz-status", {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({ open: false }),
  });
  assert.equal(closeRes.status, 200);
  assert.equal(closeRes.data.quizOpen, false);

  const healthClosed = await api("/api/health");
  assert.equal(healthClosed.data.quizOpen, false);

  const blockedStart = await api("/api/ranked/start", {
    method: "POST",
    body: JSON.stringify({ deviceToken: `${token}_b`, playerName: "blocked_check" }),
  });
  assert.equal(blockedStart.status, 403);
  assert.equal(blockedStart.data.code, "QUIZ_CLOSED");

  const openRes = await api("/api/admin/quiz-status", {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({ open: true }),
  });
  assert.equal(openRes.status, 200);
  assert.equal(openRes.data.quizOpen, true);

  const healthOpen = await api("/api/health");
  assert.equal(healthOpen.data.quizOpen, true);
  console.log("7) Quiz close/open toggle verified (403 QUIZ_CLOSED when closed, restored when open).");

  // 8. Delete the temporary test player via /api/admin/delete & verify removal
  const delRes = await api("/api/admin/delete", {
    method: "POST",
    headers: adminHeaders,
    body: JSON.stringify({ playerNames: [playerName] }),
  });
  assert.equal(delRes.status, 200);
  assert.equal(delRes.data.ok, true);

  const overview2 = await api("/api/admin/overview", { headers: adminHeaders });
  assert.equal(overview2.status, 200);
  assert.equal(
    overview2.data.entries.some((e) => e.playerName === playerName),
    false,
    "Deleted test player should not remain in overview"
  );
  const lb = await api("/api/leaderboard");
  assert.equal(
    lb.data.entries.some((e) => e.playerName === playerName),
    false,
    "Deleted test player should not remain in public leaderboard"
  );
  console.log("8) Deleted temporary test player cleanly via /api/admin/delete.");

  console.log("ALL ADMIN TESTS PASSED!");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
