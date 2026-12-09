import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const rootDir = path.resolve(import.meta.dirname, "..");
const pendriveDir = path.join(rootDir, "pendrive-release");
const nodeBin = path.join(pendriveDir, "bin", "node.exe");
const serverScript = path.join(pendriveDir, "server.mjs");
const runtimePath = path.join(pendriveDir, "data", ".runtime.json");
const syncCfgPath = path.join(pendriveDir, "sync-config.json");
const rankedPath = path.join(rootDir, "data", "ranked-questions.json");

const rankedData = JSON.parse(fs.readFileSync(rankedPath, "utf8"));
const answerLookup = new Map(rankedData.map((q) => [q.prompt + "||" + (q.codeSnippet ?? ""), q.correctIndex]));

async function waitForHealth(baseUrl, timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${baseUrl}/api/health`);
      if (res.ok) return await res.json();
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error(`Timed out waiting for ${baseUrl}/api/health`);
}

async function api(baseUrl, pathname, options = {}) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    headers: { "content-type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json();
  return { status: res.status, data };
}

async function playFullRankedRun(baseUrl, deviceToken, playerName) {
  const start = await api(baseUrl, "/api/ranked/start", {
    method: "POST",
    body: JSON.stringify({ deviceToken, playerName }),
  });
  assert.equal(start.status, 200, `Start failed on ${baseUrl}: ${JSON.stringify(start.data)}`);
  assert.equal(start.data.roundTimersMs.easy, 30_000);
  assert.equal(start.data.roundTimersMs.medium, 25_000);
  assert.equal(start.data.roundTimersMs.hard, 20_000);

  const sessionId = start.data.sessionId;
  let currentQ = start.data.question;
  let summary = null;
  const countsByRound = {
    easy: { theory: 0, code: 0 },
    medium: { theory: 0, code: 0 },
    hard: { theory: 0, code: 0 },
  };

  for (let i = 0; i < 30; i++) {
    const roundDiff = i < 10 ? "easy" : i < 20 ? "medium" : "hard";
    if (currentQ.codeSnippet) countsByRound[roundDiff].code++;
    else countsByRound[roundDiff].theory++;
    const key = currentQ.prompt + "||" + (currentQ.codeSnippet ?? "");
    const correctIdx = answerLookup.get(key);
    assert.notEqual(correctIdx, undefined, `Missing answer lookup for ${currentQ.prompt}`);

    const ans = await api(baseUrl, "/api/ranked/answer", {
      method: "POST",
      body: JSON.stringify({
        sessionId,
        questionIndex: i,
        selectedIndex: correctIdx,
        timedOut: false,
      }),
    });
    assert.equal(ans.status, 200);
    if (ans.data.completed) {
      summary = ans.data.summary;
    } else if (ans.data.roundEnded) {
      const next = await api(baseUrl, "/api/ranked/next", {
        method: "POST",
        body: JSON.stringify({ sessionId }),
      });
      assert.equal(next.status, 200);
      currentQ = next.data.question;
    } else {
      currentQ = ans.data.nextQuestion;
    }
  }
  for (const d of ["easy", "medium", "hard"]) {
    assert.equal(countsByRound[d].theory, 5, `${d} expected 5 theory questions on ${baseUrl}`);
    assert.equal(countsByRound[d].code, 5, `${d} expected 5 code-output questions on ${baseUrl}`);
  }
  return summary;
}

function startPendriveProcess(port) {
  const proc = spawn(nodeBin, [serverScript], {
    cwd: pendriveDir,
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  return { proc };
}

async function stopPendriveCleanly(port, proc) {
  assert.ok(fs.existsSync(runtimePath), "Expected .runtime.json before shutdown");
  const rt = JSON.parse(fs.readFileSync(runtimePath, "utf8"));
  const res = await fetch(`http://127.0.0.1:${port}/api/admin/shutdown`, {
    method: "POST",
    headers: { "x-shutdown-token": rt.shutdownToken },
  });
  assert.equal(res.status, 200);

  const code = await new Promise((resolve, reject) => {
    const t = setTimeout(() => reject(new Error("Pendrive server did not exit in time")), 5000);
    proc.once("exit", (c) => {
      clearTimeout(t);
      resolve(c);
    });
  });
  assert.equal(code, 0, "Expected clean exit code 0 on shutdown");
  assert.equal(fs.existsSync(runtimePath), false, "Expected .runtime.json removed on clean shutdown");
}

async function main() {
  const origSyncCfg = fs.readFileSync(syncCfgPath, "utf8");
  const parsedSyncCfg = JSON.parse(origSyncCfg);

  const PORT_USB = 8790;
  const PORT_CLOUD = 8787;
  const USB_URL = `http://127.0.0.1:${PORT_USB}`;
  const CLOUD_URL = `http://127.0.0.1:${PORT_CLOUD}`;

  const USB_TOKEN = "dev_usb_test_token_001";
  const OTHER_TOKEN = "dev_other_test_token_002";
  const CLOUD_TOKEN = "dev_cloud_test_token_003";

  let wranglerProc = null;
  let usbHandle = null;

  try {
    // 1. Offline pendrive start & video asset check
    fs.writeFileSync(
      syncCfgPath,
      JSON.stringify({ ...parsedSyncCfg, cloudUrl: "http://127.0.0.1:59999", syncIntervalMs: 10000 }, null, 2)
    );

    usbHandle = startPendriveProcess(PORT_USB);
    const h1 = await waitForHealth(USB_URL);
    assert.equal(h1.portable, true);

    const videoRes = await fetch(`${USB_URL}/brag.mp4`);
    assert.equal(videoRes.status, 200);
    assert.ok(Number(videoRes.headers.get("content-length")) > 100_000, "Expected non-empty brag.mp4");
    console.log("1) Portable server ready and serving brag.mp4.");

    // 2. Practice & Boss server locks BEFORE completing any ranked quiz
    const lockedPractice = await api(USB_URL, `/api/practice/questions?deviceToken=${USB_TOKEN}`);
    assert.equal(lockedPractice.status, 403);
    assert.equal(lockedPractice.data.code, "PRACTICE_LOCKED");

    const lockedCheck = await api(USB_URL, "/api/practice/check", {
      method: "POST",
      body: JSON.stringify({ deviceToken: USB_TOKEN, questionId: 1, selectedIndex: 0 }),
    });
    assert.equal(lockedCheck.status, 403);
    console.log("2) Verified server-enforced Practice lock (403) before 1st ranked run.");

    // 3. Complete 1st ranked quiz + verify unique name collision (409)
    const usbSummary1 = await playFullRankedRun(USB_URL, USB_TOKEN, "usb_offline_hero");
    assert.equal(usbSummary1.rawCorrect, 30);
    assert.equal(usbSummary1.practiceUnlocked, true);
    assert.equal(usbSummary1.bossUnlocked, false);

    const dupName = await api(USB_URL, "/api/ranked/start", {
      method: "POST",
      body: JSON.stringify({ deviceToken: OTHER_TOKEN, playerName: "USB_OFFLINE_HERO" }),
    });
    assert.equal(dupName.status, 409);
    assert.equal(dupName.data.code, "NAME_TAKEN");
    console.log("3) Completed 1st ranked run, unlocked Practice, verified unique name 409.");

    // 4. Verify Practice now unlocks (90 Q), while Boss remains locked (403)
    const unlockedPractice = await api(USB_URL, `/api/practice/questions?deviceToken=${USB_TOKEN}&difficulty=all`);
    assert.equal(unlockedPractice.status, 200);
    assert.equal(unlockedPractice.data.questions.length, 90);

    const lockedBoss = await api(USB_URL, `/api/practice/questions?deviceToken=${USB_TOKEN}&difficulty=boss`);
    assert.equal(lockedBoss.status, 403);
    assert.equal(lockedBoss.data.code, "BOSS_LOCKED");
    console.log("4) Verified Practice (90 Q) unlocked after 1 run while Boss stays locked (403).");

    // 5. Complete 2 more ranked runs -> unlock Boss Set (15 Q)
    await playFullRankedRun(USB_URL, USB_TOKEN, "usb_offline_hero");
    const usbSummary3 = await playFullRankedRun(USB_URL, USB_TOKEN, "usb_offline_hero");
    assert.equal(usbSummary3.rankedCompleted, 3);
    assert.equal(usbSummary3.bossUnlocked, true);

    const unlockedBoss = await api(USB_URL, `/api/practice/questions?deviceToken=${USB_TOKEN}&difficulty=boss`);
    assert.equal(unlockedBoss.status, 200);
    assert.equal(unlockedBoss.data.questions.length, 15);
    console.log("5) Verified Boss Set (15 Q) unlocked after 3 ranked runs.");

    // 6. Stop cleanly & restart from pendrive -> verify score, XP, and device token recall persist
    await stopPendriveCleanly(PORT_USB, usbHandle.proc);
    usbHandle = null;

    wranglerProc = spawn("npx.cmd", ["wrangler", "dev", "--local", "--port", String(PORT_CLOUD)], {
      cwd: rootDir,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    await waitForHealth(CLOUD_URL, 25000);

    fs.writeFileSync(
      syncCfgPath,
      JSON.stringify({ ...parsedSyncCfg, cloudUrl: CLOUD_URL, syncIntervalMs: 10000 }, null, 2)
    );

    usbHandle = startPendriveProcess(PORT_USB);
    await waitForHealth(USB_URL);

    const me = await api(USB_URL, `/api/player/me?deviceToken=${USB_TOKEN}`);
    assert.equal(me.status, 200);
    assert.equal(me.data.registered, true);
    assert.equal(me.data.playerName, "usb_offline_hero");
    assert.equal(me.data.rankedCompleted, 3);
    assert.equal(me.data.bossUnlocked, true);
    assert.ok(me.data.xp > 0);
    console.log("6) Verified score, XP, and unlocks persisted across pendrive stop & restart.");

    // 7. Save score on local Cloudflare D1 and confirm 10s two-way sync converges cleanly with zero duplicates
    await playFullRankedRun(CLOUD_URL, CLOUD_TOKEN, "cloud_player_one");

    let converged = false;
    for (let i = 0; i < 16; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      const usbLb = await api(USB_URL, "/api/leaderboard");
      const cloudLb = await api(CLOUD_URL, "/api/leaderboard");
      const usbNames = usbLb.data.entries.map((e) => e.playerName);
      const cloudNames = cloudLb.data.entries.map((e) => e.playerName);
      if (
        usbNames.includes("usb_offline_hero") &&
        usbNames.includes("cloud_player_one") &&
        cloudNames.includes("usb_offline_hero") &&
        cloudNames.includes("cloud_player_one")
      ) {
        assert.equal(usbLb.data.entries.length, 4, "Expected 3 USB runs + 1 Cloud run = 4 unique rows");
        assert.equal(cloudLb.data.entries.length, 4, "Expected 4 unique rows in D1");
        converged = true;
        break;
      }
    }
    assert.ok(converged, "Two-way sync did not converge within timeout");
    console.log("7) Verified 10s two-way sync converged D1 & Pendrive SQLite with zero duplicates!");

    await stopPendriveCleanly(PORT_USB, usbHandle.proc);
    usbHandle = null;
  } finally {
    if (usbHandle?.proc && !usbHandle.proc.killed) {
      usbHandle.proc.kill();
    }
    if (wranglerProc && wranglerProc.pid) {
      if (process.platform === "win32") {
        spawnSync("taskkill", ["/PID", String(wranglerProc.pid), "/T", "/F"], { stdio: "ignore" });
      } else {
        wranglerProc.kill();
      }
    }
    fs.writeFileSync(syncCfgPath, origSyncCfg, "utf8");

    const db = new DatabaseSync(path.join(pendriveDir, "data", "quiz.db"));
    db.exec("PRAGMA journal_mode = DELETE; PRAGMA synchronous = FULL;");
    db.exec("DELETE FROM leaderboard WHERE player_name IN ('usb_offline_hero', 'cloud_player_one');");
    db.exec("DELETE FROM quiz_sessions WHERE player_name IN ('usb_offline_hero', 'cloud_player_one');");
    db.exec("DELETE FROM players WHERE device_token IN ('dev_usb_test_token_001', 'dev_other_test_token_002', 'dev_cloud_test_token_003');");
    db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
