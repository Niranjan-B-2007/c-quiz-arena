"use strict";

const SESSION_PW_KEY = "c_quiz_admin_pw";

const state = {
  password: sessionStorage.getItem(SESSION_PW_KEY) || "",
  quizOpen: true,
  entries: [],
  selectedNames: new Set(),
  filter: "",
};

const $ = (id) => document.getElementById(id);

function isLikelyTestName(name) {
  const s = String(name || "").trim().toLowerCase();
  return (
    /^(test|e2e|real_run|d_offline|usb_offline|cloud_player|verify|demo|tmp|dummy)/.test(s) ||
    /(_test|test_|-test)/.test(s)
  );
}

function formatMs(ms) {
  return `${(Number(ms || 0) / 1000).toFixed(1)}s`;
}

function showFeedback(message, isError = false) {
  const el = $("admin-feedback");
  el.textContent = message;
  el.classList.remove("hidden");
  el.style.borderColor = isError ? "var(--hard)" : "var(--accent)";
  el.style.color = isError ? "var(--hard)" : "var(--text)";
}

function setLoggedOut(errorMsg = "") {
  state.password = "";
  state.entries = [];
  state.selectedNames.clear();
  sessionStorage.removeItem(SESSION_PW_KEY);
  $("admin-dashboard").classList.add("hidden");
  $("admin-logout-btn").classList.add("hidden");
  $("admin-login-section").classList.remove("hidden");
  const errEl = $("admin-login-error");
  if (errorMsg) {
    errEl.textContent = errorMsg;
    errEl.classList.remove("hidden");
  } else {
    errEl.classList.add("hidden");
  }
}

async function adminFetch(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      authorization: `Bearer ${state.password}`,
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) {
    setLoggedOut("Session expired or invalid admin password.");
    throw new Error("Unauthorized");
  }
  return res;
}

function updateSelectedUi() {
  const count = state.selectedNames.size;
  const btn = $("admin-delete-selected-btn");
  btn.textContent = `Delete Selected (${count})`;
  btn.disabled = count === 0;
}

function getVisibleEntries() {
  const q = state.filter.trim().toLowerCase();
  if (!q) return state.entries;
  return state.entries.filter((e) => String(e.playerName).toLowerCase().includes(q));
}

function renderDashboard() {
  const statusEl = $("stat-quiz-status");
  statusEl.textContent = state.quizOpen ? "OPEN" : "CLOSED";
  statusEl.style.color = state.quizOpen ? "var(--easy)" : "var(--hard)";

  const toggleBtn = $("admin-toggle-quiz-btn");
  toggleBtn.textContent = state.quizOpen ? "Close Quiz" : "Open Quiz";
  toggleBtn.className = state.quizOpen ? "btn btn-danger btn-sm" : "btn btn-primary btn-sm";

  $("stat-score-count").textContent = String(state.entries.length);

  const visible = getVisibleEntries();
  const tbody = $("admin-scores-body");
  tbody.textContent = "";

  if (visible.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 10;
    td.className = "muted";
    td.textContent = state.entries.length === 0 ? "No scores recorded yet." : "No matching players.";
    tr.appendChild(td);
    tbody.appendChild(tr);
    $("admin-select-all").checked = false;
    updateSelectedUi();
    return;
  }

  let allVisibleChecked = true;
  for (const row of visible) {
    const tr = document.createElement("tr");

    const tdCheck = document.createElement("td");
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.checked = state.selectedNames.has(row.playerName);
    if (!cb.checked) allVisibleChecked = false;
    cb.setAttribute("aria-label", `Select ${row.playerName}`);
    cb.addEventListener("change", () => {
      if (cb.checked) state.selectedNames.add(row.playerName);
      else state.selectedNames.delete(row.playerName);
      updateSelectedUi();
    });
    tdCheck.appendChild(cb);
    tr.appendChild(tdCheck);

    const cells = [
      { text: `#${row.rank}`, cls: "mono" },
      { text: row.playerName + (isLikelyTestName(row.playerName) ? " [test?]" : "") },
      { text: `${row.score} pts`, cls: "mono" },
      { text: `${row.rawCorrect}/${row.totalQuestions}`, cls: "mono" },
      { text: `${row.easyCorrect}/${row.mediumCorrect}/${row.hardCorrect}`, cls: "mono" },
      { text: `x${row.maxStreak}`, cls: "mono" },
      { text: formatMs(row.totalTimeMs), cls: "mono" },
      { text: String(row.createdAt || "—"), cls: "mono" },
    ];
    for (const c of cells) {
      const td = document.createElement("td");
      if (c.cls) td.className = c.cls;
      td.textContent = c.text;
      tr.appendChild(td);
    }

    const tdAct = document.createElement("td");
    const delBtn = document.createElement("button");
    delBtn.type = "button";
    delBtn.className = "btn btn-ghost btn-sm";
    delBtn.textContent = "Delete";
    delBtn.addEventListener("click", () => {
      void deletePlayers([row.playerName]);
    });
    tdAct.appendChild(delBtn);
    tr.appendChild(tdAct);

    tbody.appendChild(tr);
  }

  $("admin-select-all").checked = visible.length > 0 && allVisibleChecked;
  updateSelectedUi();
}

async function loadOverview() {
  const res = await adminFetch("/api/admin/overview");
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to load admin overview");

  state.quizOpen = Boolean(data.quizOpen);
  state.entries = Array.isArray(data.entries) ? data.entries : [];
  $("stat-player-count").textContent = String(data.playersCount ?? 0);
  $("stat-active-count").textContent = String(data.activeSessionsCount ?? 0);

  const validNames = new Set(state.entries.map((e) => e.playerName));
  for (const name of Array.from(state.selectedNames)) {
    if (!validNames.has(name)) state.selectedNames.delete(name);
  }

  $("admin-login-section").classList.add("hidden");
  $("admin-dashboard").classList.remove("hidden");
  $("admin-logout-btn").classList.remove("hidden");
  renderDashboard();
}

async function deletePlayers(names) {
  if (!Array.isArray(names) || names.length === 0) return;
  const label = names.length === 1 ? `"${names[0]}"` : `${names.length} selected players`;
  if (!window.confirm(`Delete ${label} from scores, sessions, and registered players?`)) {
    return;
  }

  try {
    const res = await adminFetch("/api/admin/delete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ playerNames: names }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Delete failed");
    for (const n of names) state.selectedNames.delete(n);
    showFeedback(`Deleted ${names.length} player record(s).`);
    await loadOverview();
  } catch (err) {
    if (err.message !== "Unauthorized") showFeedback(err.message, true);
  }
}

async function toggleQuizStatus() {
  const nextOpen = !state.quizOpen;
  try {
    const res = await adminFetch("/api/admin/quiz-status", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ open: nextOpen }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Failed to update quiz status");
    state.quizOpen = Boolean(data.quizOpen);
    renderDashboard();
    showFeedback(state.quizOpen ? "Quiz is now OPEN for players." : "Quiz is now CLOSED for new runs.");
  } catch (err) {
    if (err.message !== "Unauthorized") showFeedback(err.message, true);
  }
}

async function exportCsv() {
  try {
    const res = await adminFetch("/api/admin/export.csv");
    if (!res.ok) throw new Error("Failed to export CSV");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "c-quiz-arena-scores.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showFeedback("Exported c-quiz-arena-scores.csv.");
  } catch (err) {
    if (err.message !== "Unauthorized") showFeedback(err.message, true);
  }
}

function setupEvents() {
  $("admin-login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const pw = $("admin-password-input").value.trim();
    const errEl = $("admin-login-error");
    errEl.classList.add("hidden");
    if (!pw) {
      errEl.textContent = "Enter the admin password.";
      errEl.classList.remove("hidden");
      return;
    }

    const btn = $("admin-login-btn");
    btn.disabled = true;
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ password: pw }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Sign in failed");
      state.password = pw;
      sessionStorage.setItem(SESSION_PW_KEY, pw);
      $("admin-password-input").value = "";
      await loadOverview();
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    } finally {
      btn.disabled = false;
    }
  });

  $("admin-logout-btn").addEventListener("click", () => setLoggedOut());
  $("admin-toggle-quiz-btn").addEventListener("click", () => void toggleQuizStatus());
  $("admin-export-btn").addEventListener("click", () => void exportCsv());
  $("admin-refresh-btn").addEventListener("click", () => {
    void loadOverview().then(() => showFeedback("Scores refreshed.")).catch((err) => {
      if (err.message !== "Unauthorized") showFeedback(err.message, true);
    });
  });

  $("admin-filter-input").addEventListener("input", (e) => {
    state.filter = e.target.value;
    renderDashboard();
  });

  $("admin-select-tests-btn").addEventListener("click", () => {
    let matched = 0;
    for (const row of state.entries) {
      if (isLikelyTestName(row.playerName)) {
        state.selectedNames.add(row.playerName);
        matched++;
      }
    }
    renderDashboard();
    showFeedback(
      matched > 0
        ? `Selected ${matched} likely test player(s). Click Delete Selected to remove them.`
        : "No likely test player names matched."
    );
  });

  $("admin-delete-selected-btn").addEventListener("click", () => {
    void deletePlayers(Array.from(state.selectedNames));
  });

  $("admin-select-all").addEventListener("change", (e) => {
    const visible = getVisibleEntries();
    for (const row of visible) {
      if (e.target.checked) state.selectedNames.add(row.playerName);
      else state.selectedNames.delete(row.playerName);
    }
    renderDashboard();
  });
}

(function init() {
  setupEvents();
  if (state.password) {
    void loadOverview().catch(() => {});
  }
})();
