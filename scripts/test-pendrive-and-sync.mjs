import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { GATE_QUESTIONS } from "../src/gate.mjs";

const rootDir = path.resolve(import.meta.dirname, "..");
const pendriveDir = path.join(rootDir, "pendrive-release");
const nodeBin = path.join(pendriveDir, "bin", "node.exe");
const serverScript = path.join(pendriveDir, "server.mjs");
const runtimePath = path.join(pendriveDir, "data", ".runtime.json");
const syncCfgPath = path.join(pendriveDir, "sync-config.json");
const rankedPath = path.join(rootDir, "data", "ranked-questions.json");

const rankedData = JSON.parse(fs.readFileSync(rankedPath, "utf8"));
const answerLookup = new Map(rankedData.map((q) => [q.prompt + "||" + (q.codeSnippet ?? ""), q.correctIndex]));
const gateLookup = new Map(GATE_QUESTIONS.map((q) => [q.prompt, q.correctIndex]));

async function waitForHealth(baseUrl, timeoutMs = 15000) {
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

async function playFullRankedRun(baseUrl, playerName) {
  const blocked = await api(baseUrl, "/api/ranked/start", {
    method: "POST",
    body: JSON.stringify({ playerName }),
  });
  assert.equal(blocked.status, 403, "Expected gate block when gateId omitted");

  const gateRes = await api(baseUrl, "/api/ranked/gate");
  assert.equal(gateRes.status, 200);
  const gateAnswerIndex = gateLookup.get(gateRes.data.prompt);
  assert.notEqual(gateAnswerIndex, undefined, `Missing gate answer for ${gateRes.data.prompt}`);

  const verifyRes = await api(baseUrl, "/api/ranked/gate/verify", {
    method: "POST",
    body: JSON.stringify({
      playerName,
      gateId: gateRes.data.gateId,
      gateAnswerIndex,
    }),
  });
  assert.equal(verifyRes.status, 200);
  assert.ok(verifyRes.data.entryToken);

  const start = await api(baseUrl, "/api/ranked/start", {
    method: "POST",
    body: JSON.stringify({
      entryToken: verifyRes.data.entryToken,
    }),
  });
  assert.equal(start.status, 200, `Start failed on ${baseUrl}: ${JSON.stringify(start.data)}`);
  const sessionId = start.data.sessionId;
  let currentQ = start.data.question;
  let summary = null;

  for (let i = 0; i < 30; i++) {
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
  return summary;
}

function startPendriveProcess(port) {
  const proc = spawn(nodeBin, [serverScript], {
    cwd: pendriveDir,
    env: { ...process.env, PORT: String(port) },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let logs = "";
  proc.stdout.on("data", (d) => (logs += d.toString()));
  proc.stderr.on("data", (d) => (logs += d.toString()));
  return { proc, getLogs: () => logs };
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

  let wranglerProc = null;
  let usbHandle = null;

  try {
    // 1. Offline persistence test: point sync at unreachable port
    fs.writeFileSync(
      syncCfgPath,
      JSON.stringify({ ...parsedSyncCfg, cloudUrl: "http://127.0.0.1:59999", syncIntervalMs: 10000 }, null, 2)
    );

    usbHandle = startPendriveProcess(PORT_USB);
    const h1 = await waitForHealth(USB_URL);
    assert.equal(h1.portable, true);
    assert.ok(Array.isArray(h1.lanUrls));

    const usbSummary = await playFullRankedRun(USB_URL, "usb_offline_hero");
    assert.equal(usbSummary.rawCorrect, 30);
    console.log("1) Saved offline score on pendrive:", usbSummary.score);

    // Confirm offline status works without crashing
    await new Promise((r) => setTimeout(r, 1800));
    const hOffline = await waitForHealth(USB_URL);
    assert.equal(hOffline.sync.status, "offline");

    // 2. Clean stop (same shutdown mechanism as STOP.bat)
    await stopPendriveCleanly(PORT_USB, usbHandle.proc);
    usbHandle = null;
    console.log("2) Stopped pendrive server cleanly and verified .runtime.json cleanup.");

    // 3. Start local Wrangler dev (Cloudflare D1 simulator) and restart Pendrive pointed at it
    wranglerProc = spawn("npx.cmd", ["wrangler", "dev", "--local", "--port", String(PORT_CLOUD)], {
      cwd: rootDir,
      shell: true,
      stdio: ["ignore", "pipe", "pipe"],
    });
    await waitForHealth(CLOUD_URL, 25000);
    console.log("3) Local Wrangler D1 worker ready.");

    fs.writeFileSync(
      syncCfgPath,
      JSON.stringify({ ...parsedSyncCfg, cloudUrl: CLOUD_URL, syncIntervalMs: 10000 }, null, 2)
    );

    usbHandle = startPendriveProcess(PORT_USB);
    await waitForHealth(USB_URL);

    // Immediately verify score persisted across restart!
    const lbAfterRestart = await api(USB_URL, "/api/leaderboard");
    assert.ok(
      lbAfterRestart.data.entries.some((e) => e.playerName === "usb_offline_hero"),
      "Saved score must persist immediately after pendrive restart!"
    );
    console.log("4) Confirmed score persisted in SQLite across stop & restart.");

    // Play a ranked run directly on Cloudflare Worker too
    const cloudSummary = await playFullRankedRun(CLOUD_URL, "cloud_player_one");
    console.log("5) Saved score on local Cloudflare D1:", cloudSummary.score);

    // Wait for 10s two-way sync tick to converge both databases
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
        assert.equal(usbLb.data.entries.length, 2, "Expected zero duplicates on pendrive");
        assert.equal(cloudLb.data.entries.length, 2, "Expected zero duplicates on cloud D1");
        converged = true;
        break;
      }
    }
    assert.ok(converged, "Two-way sync did not converge within timeout");
    console.log("6) Verified two-way sync converged both D1 & Pendrive SQLite with zero duplicates!");

    // Wait 11 seconds to confirm a second 10s sync cycle creates zero duplicates
    await new Promise((r) => setTimeout(r, 11000));
    const usbLb2 = await api(USB_URL, "/api/leaderboard");
    const cloudLb2 = await api(CLOUD_URL, "/api/leaderboard");
    assert.equal(usbLb2.data.entries.length, 2);
    assert.equal(cloudLb2.data.entries.length, 2);
    console.log("7) Verified repeated 10s sync cycle causes zero duplicates.");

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

    // Clean test rows from pendrive SQLite DB so shipped pendrive starts with clean leaderboard
    const db = new DatabaseSync(path.join(pendriveDir, "data", "quiz.db"));
    db.exec("PRAGMA journal_mode = DELETE; PRAGMA synchronous = FULL;");
    db.exec("DELETE FROM leaderboard WHERE player_name IN ('usb_offline_hero', 'cloud_player_one');");
    db.exec("DELETE FROM quiz_sessions WHERE player_name IN ('usb_offline_hero', 'cloud_player_one');");
    db.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
