/**
 * Pure shared helpers for /admin authentication, CSV export, and test-player filtering.
 */

export function timingSafeEqualStr(a, b) {
  if (typeof a !== "string" || typeof b !== "string") return false;
  const enc = new TextEncoder();
  const ab = enc.encode(a);
  const bb = enc.encode(b);
  if (ab.length !== bb.length) return false;
  let diff = 0;
  for (let i = 0; i < ab.length; i++) {
    diff |= ab[i] ^ bb[i];
  }
  return diff === 0;
}

export function extractAdminPassword(headers) {
  const getHeader = (name) => {
    if (!headers) return "";
    if (typeof headers.get === "function") return headers.get(name) ?? "";
    return String(headers[name.toLowerCase()] ?? headers[name] ?? "");
  };

  const auth = getHeader("authorization");
  const match = auth.match(/^Bearer\s+(.+)$/i);
  if (match) return match[1].trim();

  const xPass = getHeader("x-admin-password");
  return xPass ? xPass.trim() : "";
}

export function formatCsvCell(value) {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return Number.isFinite(value) ? String(value) : "";
  let str = String(value).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  if (/^[=+\-@\t]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildScoresCsv(entries) {
  const header = [
    "Rank",
    "Player Name",
    "Score",
    "Correct",
    "Total Questions",
    "Easy",
    "Medium",
    "Hard",
    "Max Streak",
    "Time (ms)",
    "Time (s)",
    "Session ID",
    "Created At",
  ].join(",");

  const lines = [header];
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    const rank = e.rank ?? i + 1;
    const secs = Number.isFinite(Number(e.totalTimeMs))
      ? (Number(e.totalTimeMs) / 1000).toFixed(2)
      : "0.00";
    lines.push(
      [
        rank,
        e.playerName,
        e.score,
        e.rawCorrect,
        e.totalQuestions,
        e.easyCorrect,
        e.mediumCorrect,
        e.hardCorrect,
        e.maxStreak,
        e.totalTimeMs,
        secs,
        e.sessionId ?? "",
        e.createdAt ?? "",
      ]
        .map(formatCsvCell)
        .join(",")
    );
  }
  return `${lines.join("\r\n")}\r\n`;
}

export function isLikelyTestPlayerName(name) {
  if (typeof name !== "string") return false;
  const s = name.trim().toLowerCase();
  return /^(test|e2e|real_run|d_offline|usb_offline|cloud_player|verify|demo|tmp|dummy)/.test(s) ||
    /(_test|test_|-test)/.test(s);
}
