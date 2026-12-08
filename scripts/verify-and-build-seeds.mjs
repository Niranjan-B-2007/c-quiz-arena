import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const rootDir = path.resolve(import.meta.dirname, "..");
const dataDir = path.join(rootDir, "data");
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "c-quiz-gcc-"));

function sqlStr(val) {
  if (val === null || val === undefined) return "NULL";
  return `'${String(val).replace(/'/g, "''")}'`;
}

function checkGccAvailable() {
  try {
    execFileSync("gcc", ["--version"], { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

const hasGcc = checkGccAvailable();
if (!hasGcc) {
  console.error("ERROR: gcc was not found on PATH. Cannot verify C code snippets.");
  process.exit(1);
}

function verifyQuestion(q, mode) {
  if (!q.slug || !q.difficulty || !q.topic || !q.prompt) {
    throw new Error(`Invalid question metadata in ${mode}: ${JSON.stringify(q)}`);
  }
  if (!Array.isArray(q.options) || q.options.length !== 4) {
    throw new Error(`Question ${q.slug} must have exactly 4 options`);
  }
  if (typeof q.correctIndex !== "number" || q.correctIndex < 0 || q.correctIndex > 3) {
    throw new Error(`Question ${q.slug} has invalid correctIndex: ${q.correctIndex}`);
  }
  if (!q.explanation || q.explanation.trim().length < 3) {
    throw new Error(`Question ${q.slug} must include a clear explanation`);
  }

  // Enforce UB rule: no UB question may claim a fixed output
  if (q.isUndefinedBehavior) {
    if (q.expectedStdout !== undefined) {
      throw new Error(`UB question ${q.slug} must NOT set expectedStdout`);
    }
    const promptLower = q.prompt.toLowerCase();
    const correctOpt = q.options[q.correctIndex].toLowerCase();
    const identifiesUb =
      promptLower.includes("undefined") ||
      correctOpt.includes("undefined") ||
      correctOpt.includes("unspecified") ||
      correctOpt.includes("invalid") ||
      correctOpt.includes("error");
    if (!identifiesUb) {
      throw new Error(
        `UB question ${q.slug} should identify undefined/unspecified behavior, got: ${q.options[q.correctIndex]}`
      );
    }
    return false;
  }

  if (q.verifyC) {
    const srcPath = path.join(tempDir, `${q.slug}.c`);
    const binPath = path.join(tempDir, `${q.slug}${process.platform === "win32" ? ".exe" : ""}`);
    fs.writeFileSync(srcPath, q.verifyC, "utf8");

    try {
      const extraFlags = Array.isArray(q.gccFlags) ? q.gccFlags : [];
      execFileSync("gcc", ["-std=c11", "-Wall", "-Wextra", "-Werror", ...extraFlags, srcPath, "-o", binPath], {
        stdio: "pipe",
        encoding: "utf8",
      });
    } catch (err) {
      throw new Error(`GCC compile failed for ${q.slug}:\n${err.stderr || err.message}`);
    }

    let stdout;
    try {
      stdout = execFileSync(binPath, [], {
        stdio: "pipe",
        encoding: "utf8",
        timeout: 3000,
      });
    } catch (err) {
      throw new Error(`GCC execution failed for ${q.slug}:\n${err.stderr || err.message}`);
    }

    const normalizedActual = stdout.replace(/\r\n/g, "\n").replace(/\n+$/, "");
    const normalizedExpected = String(q.expectedStdout ?? "").replace(/\r\n/g, "\n").replace(/\n+$/, "");

    if (normalizedActual !== normalizedExpected) {
      throw new Error(
        `Output mismatch for ${q.slug}:\n  Expected: ${JSON.stringify(normalizedExpected)}\n  Actual:   ${JSON.stringify(normalizedActual)}`
      );
    }

    // Also ensure the correct option matches expectedStdout if matchOptionToStdout !== false
    if (q.matchOptionToStdout !== false) {
      const correctOpt = q.options[q.correctIndex].replace(/\r\n/g, "\n").replace(/\n+$/, "");
      if (correctOpt !== normalizedActual) {
        throw new Error(
          `Correct option text mismatch for ${q.slug}: option="${correctOpt}" vs gcc stdout="${normalizedActual}"`
        );
      }
    }
    return true;
  }

  return false;
}

function buildSeedSql(questions, mode) {
  const lines = [
    `-- Auto-generated seed file for mode='${mode}'. Do not edit manually.`,
    `DELETE FROM questions WHERE mode = ${sqlStr(mode)};`,
    "",
  ];

  let verifiedCount = 0;
  for (const q of questions) {
    const verified = verifyQuestion(q, mode);
    if (verified) verifiedCount++;

    lines.push(
      `INSERT INTO questions (slug, mode, difficulty, topic, prompt, code_snippet, options_json, correct_index, explanation, is_output_verified) VALUES (` +
        [
          sqlStr(q.slug),
          sqlStr(mode),
          sqlStr(q.difficulty),
          sqlStr(q.topic),
          sqlStr(q.prompt),
          sqlStr(q.codeSnippet ?? null),
          sqlStr(JSON.stringify(q.options)),
          Number(q.correctIndex),
          sqlStr(q.explanation),
          verified ? 1 : 0,
        ].join(", ") +
        ");"
    );
  }

  return { sql: lines.join("\n") + "\n", verifiedCount };
}

try {
  const practicePath = path.join(dataDir, "practice-questions.json");
  const bossPath = path.join(dataDir, "boss-questions.json");
  const rankedPath = path.join(dataDir, "ranked-questions.json");

  const practiceQuestions = JSON.parse(fs.readFileSync(practicePath, "utf8"));
  const practiceResult = buildSeedSql(practiceQuestions, "practice");
  fs.writeFileSync(path.join(dataDir, "practice-seed.sql"), practiceResult.sql, "utf8");
  console.log(
    `[practice] Verified ${practiceQuestions.length} questions (${practiceResult.verifiedCount} compiled & executed via gcc).`
  );

  if (fs.existsSync(bossPath)) {
    const bossQuestions = JSON.parse(fs.readFileSync(bossPath, "utf8"));
    const bossResult = buildSeedSql(bossQuestions, "boss");
    fs.writeFileSync(path.join(dataDir, "boss-seed.sql"), bossResult.sql, "utf8");
    console.log(
      `[boss]     Verified ${bossQuestions.length} questions (${bossResult.verifiedCount} compiled & executed via gcc).`
    );
  }

  if (fs.existsSync(rankedPath)) {
    const rankedQuestions = JSON.parse(fs.readFileSync(rankedPath, "utf8"));
    const rankedResult = buildSeedSql(rankedQuestions, "ranked");
    fs.writeFileSync(path.join(dataDir, "ranked-seed.sql"), rankedResult.sql, "utf8");
    console.log(
      `[ranked]   Verified ${rankedQuestions.length} questions (${rankedResult.verifiedCount} compiled & executed via gcc).`
    );
  } else {
    console.warn("[ranked]   data/ranked-questions.json not found; skipped ranked seed generation.");
  }
} finally {
  fs.rmSync(tempDir, { recursive: true, force: true });
}
