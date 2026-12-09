import assert from "node:assert/strict";
import test from "node:test";
import {
  buildScoresCsv,
  extractAdminPassword,
  formatCsvCell,
  isLikelyTestPlayerName,
  timingSafeEqualStr,
} from "../src/admin.mjs";

test("timingSafeEqualStr validates exact strings safely", () => {
  assert.equal(timingSafeEqualStr("secret123", "secret123"), true);
  assert.equal(timingSafeEqualStr("secret123", "secret124"), false);
  assert.equal(timingSafeEqualStr("short", "longer"), false);
});

test("extractAdminPassword reads Bearer and x-admin-password headers", () => {
  const h1 = new Headers({ authorization: "Bearer my-pass" });
  assert.equal(extractAdminPassword(h1), "my-pass");

  assert.equal(extractAdminPassword({ "x-admin-password": "alt-pass" }), "alt-pass");
  assert.equal(extractAdminPassword({}), "");
});

test("formatCsvCell quotes commas/newlines and mitigates formula injection", () => {
  assert.equal(formatCsvCell("Alice, Bob"), '"Alice, Bob"');
  assert.equal(formatCsvCell('Say "Hi"'), '"Say ""Hi"""');
  assert.equal(formatCsvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
  assert.equal(formatCsvCell(4200), "4200");
});

test("buildScoresCsv outputs header and score rows", () => {
  const csv = buildScoresCsv([
    {
      rank: 1,
      playerName: "Alice",
      score: 9100,
      rawCorrect: 29,
      totalQuestions: 30,
      easyCorrect: 10,
      mediumCorrect: 10,
      hardCorrect: 9,
      maxStreak: 15,
      totalTimeMs: 45120,
      sessionId: "sess-1",
      createdAt: "2026-12-09 10:00:00",
    },
  ]);
  const lines = csv.trim().split("\r\n");
  assert.equal(lines.length, 2);
  assert.ok(lines[0].startsWith("Rank,Player Name,Score,"));
  assert.equal(lines[1], "1,Alice,9100,29,30,10,10,9,15,45120,45.12,sess-1,2026-12-09 10:00:00");
});

test("isLikelyTestPlayerName flags obvious test names only", () => {
  assert.equal(isLikelyTestPlayerName("test_user"), true);
  assert.equal(isLikelyTestPlayerName("real_run_check"), true);
  assert.equal(isLikelyTestPlayerName("e2e_12345"), true);
  assert.equal(isLikelyTestPlayerName("Abubakar Sidiq"), false);
  assert.equal(isLikelyTestPlayerName("Priya"), false);
});
