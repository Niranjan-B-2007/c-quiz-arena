const state = {
  activeView: "gate",
  entryToken: null,
  verifiedPlayerName: "",
  gate: {
    gateId: null,
    prompt: "",
    options: [],
    selectedIndex: null,
    locked: false,
  },
  ranked: {
    sessionId: null,
    playerName: "",
    currentQuestion: null,
    score: 0,
    streak: 0,
    timerId: null,
    questionStartPerf: 0,
    locked: false,
  },
  practice: {
    questions: [],
    index: 0,
    answered: 0,
    correct: 0,
    locked: false,
    topicsLoaded: false,
  },
};

const ROUND_LABELS = {
  easy: "ROUND 1 · EASY",
  medium: "ROUND 2 · MEDIUM",
  hard: "ROUND 3 · HARD",
};

const NEXT_ROUND_CTA = {
  easy: "Start Round 2 (15s/q)",
  medium: "Start Round 3 (10s/q)",
};

const C_KEYWORDS = new Set([
  "auto", "break", "case", "const", "continue", "default", "do", "else",
  "enum", "extern", "for", "goto", "if", "inline", "register", "restrict",
  "return", "sizeof", "static", "struct", "switch", "typedef", "union",
  "volatile", "while", "_Alignas", "_Alignof", "_Atomic", "_Bool",
  "_Generic", "_Noreturn", "_Static_assert", "_Thread_local",
]);

const C_TYPES = new Set([
  "void", "char", "short", "int", "long", "float", "double", "signed",
  "unsigned", "size_t", "ptrdiff_t", "uint8_t", "int32_t", "FILE", "NULL",
]);

function $(id) {
  return document.getElementById(id);
}

function formatMs(ms) {
  const totalSec = ms / 1000;
  if (totalSec < 60) return `${totalSec.toFixed(1)}s`;
  const mins = Math.floor(totalSec / 60);
  const rem = (totalSec % 60).toFixed(1).padStart(4, "0");
  return `${mins}m ${rem}s`;
}

function renderHighlightedCCode(codeEl, source) {
  codeEl.textContent = "";
  const tokenRegex =
    /(\/\/[^\n]*|\/\*[\s\S]*?\*\/|^\s*#\s*[a-zA-Z_]+(?:[^\n]*)|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\b0[xX][0-9a-fA-F]+[uUlL]*\b|\b\d+(?:\.\d+)?[uUlLfF]*\b|\b[a-zA-Z_][a-zA-Z0-9_]*\b)/gm;

  let lastIndex = 0;
  let match;
  while ((match = tokenRegex.exec(source)) !== null) {
    if (match.index > lastIndex) {
      codeEl.appendChild(document.createTextNode(source.slice(lastIndex, match.index)));
    }
    const tok = match[0];
    let cls = null;
    if (tok.startsWith("//") || tok.startsWith("/*")) cls = "tok-cmt";
    else if (tok.trimStart().startsWith("#")) cls = "tok-prep";
    else if (tok.startsWith('"') || tok.startsWith("'")) cls = "tok-str";
    else if (/^\d/.test(tok)) cls = "tok-num";
    else if (C_KEYWORDS.has(tok)) cls = "tok-kw";
    else if (C_TYPES.has(tok)) cls = "tok-type";

    if (cls) {
      const span = document.createElement("span");
      span.className = cls;
      span.textContent = tok;
      codeEl.appendChild(span);
    } else {
      codeEl.appendChild(document.createTextNode(tok));
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < source.length) {
    codeEl.appendChild(document.createTextNode(source.slice(lastIndex)));
  }
}

function updateGateLockChrome() {
  const unlocked = Boolean(state.entryToken);
  $("topbar-nav").classList.toggle("hidden", !unlocked);
  $("gate-locked-status").classList.toggle("hidden", unlocked);
  if (unlocked) {
    $("arena-handle-eyebrow").textContent = `Signed in as ${state.verifiedPlayerName}`;
  }
}

function showView(name) {
  if (!state.entryToken && name !== "gate") {
    name = "gate";
  }
  if (state.activeView === "quiz" && name !== "quiz") {
    stopQuestionTimer();
  }
  state.activeView = name;
  document.querySelectorAll(".view").forEach((el) => {
    el.classList.toggle("active", el.id === `view-${name}`);
  });
  document.querySelectorAll(".nav-btn[data-nav]").forEach((btn) => {
    const target = btn.getAttribute("data-nav");
    const isHomeFamily = name === "home" || name === "quiz" || name === "round-review" || name === "results";
    btn.classList.toggle("active", target === (isHomeFamily ? "home" : name));
  });
}

async function apiJson(url, options = {}) {
  const res = await fetch(url, {
    headers: { "content-type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.payload = data;
    err.status = res.status;
    throw err;
  }
  return data;
}

/* ---------------- OPENING ENTRY GATE ---------------- */

async function loadFreshGateQuestion() {
  state.gate.locked = true;
  state.gate.selectedIndex = null;
  $("gate-prompt").textContent = "Loading entry question...";
  const optsEl = $("gate-options");
  optsEl.textContent = "";

  try {
    const data = await apiJson("/api/ranked/gate");
    state.gate.gateId = data.gateId;
    state.gate.prompt = data.prompt;
    state.gate.options = data.options;
    state.gate.locked = false;

    $("gate-prompt").textContent = data.prompt;
    data.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "option-btn";
      btn.setAttribute("role", "radio");
      btn.setAttribute("aria-checked", "false");

      const keySpan = document.createElement("span");
      keySpan.className = "option-key";
      keySpan.textContent = String(idx + 1);

      const textSpan = document.createElement("span");
      textSpan.textContent = optText;

      btn.append(keySpan, textSpan);
      btn.addEventListener("click", () => selectGateOption(idx));
      optsEl.appendChild(btn);
    });
  } catch (err) {
    $("gate-prompt").textContent = "Could not load entry question.";
    const fb = $("gate-feedback");
    fb.textContent = err.message;
    fb.classList.remove("hidden");
  }
}

function selectGateOption(idx) {
  if (state.gate.locked) return;
  state.gate.selectedIndex = idx;
  const buttons = Array.from($("gate-options").querySelectorAll("button"));
  buttons.forEach((btn, i) => {
    const isSel = i === idx;
    btn.classList.toggle("selected", isSel);
    btn.setAttribute("aria-checked", isSel ? "true" : "false");
  });
  $("gate-feedback").classList.add("hidden");
}

async function submitOpeningGate(e) {
  e.preventDefault();
  if (state.gate.locked) return;

  const feedbackEl = $("gate-feedback");
  feedbackEl.classList.add("hidden");

  const name = $("gate-player-name").value.trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 24) {
    feedbackEl.textContent = "Enter a player handle between 2 and 24 characters.";
    feedbackEl.classList.remove("hidden");
    $("gate-player-name").focus();
    return;
  }
  if (state.gate.selectedIndex === null) {
    feedbackEl.textContent = "Select one answer to the lite entry question first.";
    feedbackEl.classList.remove("hidden");
    return;
  }

  state.gate.locked = true;
  const submitBtn = $("gate-submit-btn");
  submitBtn.disabled = true;
  const buttons = Array.from($("gate-options").querySelectorAll("button"));
  buttons.forEach((b) => (b.disabled = true));

  try {
    const res = await apiJson("/api/ranked/gate/verify", {
      method: "POST",
      body: JSON.stringify({
        playerName: name,
        gateId: state.gate.gateId,
        gateAnswerIndex: state.gate.selectedIndex,
      }),
    });

    if (buttons[state.gate.selectedIndex]) {
      buttons[state.gate.selectedIndex].classList.remove("selected");
      buttons[state.gate.selectedIndex].classList.add("correct");
    }

    state.entryToken = res.entryToken;
    state.verifiedPlayerName = res.playerName;
    localStorage.setItem("c_quiz_handle", res.playerName);
    updateGateLockChrome();
    showView("home");
    void loadLeaderboard();
  } catch (err) {
    if (buttons[state.gate.selectedIndex]) {
      buttons[state.gate.selectedIndex].classList.remove("selected");
      buttons[state.gate.selectedIndex].classList.add("wrong");
    }
    const hint = err.payload?.hint ? ` Hint: ${err.payload.hint}` : "";
    feedbackEl.textContent = `${err.message}${hint}`;
    feedbackEl.classList.remove("hidden");

    setTimeout(() => {
      if (state.activeView === "gate") {
        void loadFreshGateQuestion();
      }
    }, 950);
  } finally {
    submitBtn.disabled = false;
  }
}

function lockToGate() {
  stopQuestionTimer();
  state.entryToken = null;
  state.verifiedPlayerName = "";
  $("gate-feedback").classList.add("hidden");
  updateGateLockChrome();
  showView("gate");
  void loadFreshGateQuestion();
}

/* ---------------- LEADERBOARD ---------------- */

async function loadLeaderboard() {
  if (!state.entryToken) return;
  try {
    const data = await apiJson("/api/leaderboard?limit=50");
    const top = data.highlights?.topScore;
    const fast = data.highlights?.fastestRun;

    $("highlight-top-score").textContent = top ? `${top.score} pts` : "—";
    $("highlight-top-player").textContent = top ? top.playerName : "No runs recorded";
    $("highlight-best-time").textContent = fast ? formatMs(fast.totalTimeMs) : "—";
    $("highlight-best-player").textContent = fast ? `${fast.playerName} (${fast.score} pts)` : "No runs recorded";

    $("lb-top-score").textContent = top ? `${top.score} pts` : "—";
    $("lb-top-player").textContent = top ? top.playerName : "—";
    $("lb-best-time").textContent = fast ? formatMs(fast.totalTimeMs) : "—";
    $("lb-best-player").textContent = fast ? `${fast.playerName} (${fast.score} pts)` : "—";

    const mini = $("home-mini-board");
    mini.textContent = "";
    if (!data.entries || data.entries.length === 0) {
      const li = document.createElement("li");
      li.className = "mini-empty";
      li.textContent = "No completed runs yet.";
      mini.appendChild(li);
    } else {
      for (const row of data.entries.slice(0, 5)) {
        const li = document.createElement("li");
        const left = document.createElement("span");
        const rankSpan = document.createElement("span");
        rankSpan.className = "mini-rank";
        rankSpan.textContent = `#${row.rank}`;
        left.append(rankSpan, document.createTextNode(row.playerName));

        const right = document.createElement("span");
        right.className = "mini-score";
        right.textContent = `${row.score} pts · ${formatMs(row.totalTimeMs)}`;
        li.append(left, right);
        mini.appendChild(li);
      }
    }

    const tbody = $("leaderboard-body");
    tbody.textContent = "";

    if (!data.entries || data.entries.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = 7;
      td.className = "muted";
      td.textContent = "No ranked completions yet. Finish a run to claim #1.";
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }

    for (const row of data.entries) {
      const tr = document.createElement("tr");
      const cells = [
        { text: `#${row.rank}`, cls: "mono" },
        { text: row.playerName },
        { text: `${row.score} pts`, cls: "mono" },
        { text: `${row.rawCorrect}/${row.totalQuestions}`, cls: "mono" },
        { text: formatMs(row.totalTimeMs), cls: "mono" },
        { text: `${row.easyCorrect}/${row.mediumCorrect}/${row.hardCorrect}`, cls: "mono" },
        { text: `x${row.maxStreak}`, cls: "mono" },
      ];
      for (const c of cells) {
        const td = document.createElement("td");
        if (c.cls) td.className = c.cls;
        td.textContent = c.text;
        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
  } catch (err) {
    console.error("Failed to load leaderboard:", err);
  }
}

/* ---------------- RANKED QUIZ ---------------- */

function stopQuestionTimer() {
  if (state.ranked.timerId !== null) {
    clearInterval(state.ranked.timerId);
    state.ranked.timerId = null;
  }
}

function startQuestionTimer(limitMs) {
  stopQuestionTimer();
  state.ranked.questionStartPerf = performance.now();

  const timerText = $("quiz-timer-text");
  const timerFill = $("quiz-timer-fill");

  const tick = () => {
    const elapsed = performance.now() - state.ranked.questionStartPerf;
    const remaining = Math.max(0, limitMs - elapsed);
    const pct = (remaining / limitMs) * 100;

    timerText.textContent = `${(remaining / 1000).toFixed(1)}s`;
    timerFill.style.width = `${pct.toFixed(1)}%`;

    timerText.classList.remove("warn", "urgent");
    timerFill.classList.remove("warn", "urgent");
    if (pct <= 30) {
      timerText.classList.add("urgent");
      timerFill.classList.add("urgent");
    } else if (pct <= 55) {
      timerText.classList.add("warn");
      timerFill.classList.add("warn");
    }

    if (remaining <= 0 && !state.ranked.locked) {
      stopQuestionTimer();
      submitRankedAnswer(null, true);
    }
  };

  tick();
  state.ranked.timerId = setInterval(tick, 50);
}

function renderRankedQuestion(q) {
  state.ranked.currentQuestion = q;
  state.ranked.locked = false;

  const badge = $("quiz-round-badge");
  badge.textContent = ROUND_LABELS[q.round] || q.round.toUpperCase();
  badge.className = `round-tag ${q.round}`;

  $("quiz-progress").textContent = `Q ${q.roundIndex + 1} / 10 (${q.index + 1}/30)`;
  $("quiz-topic").textContent = q.topic;
  $("quiz-score").textContent = `${state.ranked.score} pts`;
  $("quiz-streak").textContent = `Streak ${state.ranked.streak}`;
  $("quiz-prompt").textContent = q.prompt;

  const codeWrap = $("quiz-code-wrap");
  if (q.codeSnippet) {
    codeWrap.classList.remove("hidden");
    renderHighlightedCCode($("quiz-code"), q.codeSnippet);
  } else {
    codeWrap.classList.add("hidden");
    $("quiz-code").textContent = "";
  }

  $("quiz-feedback").classList.add("hidden");
  const optionsEl = $("quiz-options");
  optionsEl.textContent = "";

  q.options.forEach((optText, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option-btn";
    btn.dataset.index = String(idx);

    const keySpan = document.createElement("span");
    keySpan.className = "option-key";
    keySpan.textContent = String(idx + 1);

    const textSpan = document.createElement("span");
    textSpan.textContent = optText;

    btn.append(keySpan, textSpan);
    btn.addEventListener("click", () => submitRankedAnswer(idx, false));
    optionsEl.appendChild(btn);
  });

  showView("quiz");
  startQuestionTimer(q.timeLimitMs);
}

async function startRankedArena() {
  const errEl = $("start-error");
  errEl.classList.add("hidden");
  const btn = $("start-ranked-btn");
  btn.disabled = true;

  try {
    const data = await apiJson("/api/ranked/start", {
      method: "POST",
      body: JSON.stringify({ entryToken: state.entryToken }),
    });
    state.ranked.sessionId = data.sessionId;
    state.ranked.playerName = data.playerName;
    state.ranked.score = 0;
    state.ranked.streak = 0;
    renderRankedQuestion(data.question);
  } catch (err) {
    if (err.payload?.code === "ENTRY_EXPIRED") {
      lockToGate();
      const fb = $("gate-feedback");
      fb.textContent = err.message;
      fb.classList.remove("hidden");
      return;
    }
    errEl.textContent = err.message;
    errEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
  }
}

async function submitRankedAnswer(selectedIndex, timedOut) {
  if (state.ranked.locked || !state.ranked.currentQuestion) return;
  state.ranked.locked = true;
  stopQuestionTimer();

  const buttons = Array.from($("quiz-options").querySelectorAll("button"));
  buttons.forEach((b) => (b.disabled = true));

  try {
    const res = await apiJson("/api/ranked/answer", {
      method: "POST",
      body: JSON.stringify({
        sessionId: state.ranked.sessionId,
        questionIndex: state.ranked.currentQuestion.index,
        selectedIndex,
        timedOut,
      }),
    });

    state.ranked.score = res.score;
    state.ranked.streak = res.streak;
    $("quiz-score").textContent = `${res.score} pts`;
    $("quiz-streak").textContent = `Streak ${res.streak}`;

    const toast = $("quiz-feedback");
    toast.classList.remove("hidden", "ok", "bad");
    if (res.accepted) {
      if (selectedIndex !== null && buttons[selectedIndex]) {
        buttons[selectedIndex].classList.add("correct");
      }
      const bonusParts = [];
      if (res.speedBonus > 0) bonusParts.push(`+${res.speedBonus} speed`);
      if (res.streakBonus > 0) bonusParts.push(`+${res.streakBonus} streak`);
      const bonusStr = bonusParts.length > 0 ? ` (${bonusParts.join(", ")})` : "";
      toast.classList.add("ok");
      toast.textContent = `Correct · +${res.pointsEarned} pts${bonusStr}`;
    } else {
      if (selectedIndex !== null && buttons[selectedIndex]) {
        buttons[selectedIndex].classList.add("wrong");
      }
      toast.classList.add("bad");
      toast.textContent = res.timedOut ? "Time expired · 0 pts · Streak reset" : "Incorrect · 0 pts · Streak reset";
    }

    setTimeout(() => {
      if (res.completed) {
        renderFinalResults(res.summary, res.roundReview);
        loadLeaderboard();
      } else if (res.roundEnded) {
        renderRoundReview(res.completedRound, res.roundReview);
      } else if (res.nextQuestion) {
        renderRankedQuestion(res.nextQuestion);
      }
    }, 520);
  } catch (err) {
    const toast = $("quiz-feedback");
    toast.classList.remove("hidden", "ok");
    toast.classList.add("bad");
    toast.textContent = `Could not submit answer: ${err.message}`;
  }
}

function buildReviewItems(container, items) {
  container.textContent = "";
  items.forEach((item, idx) => {
    const card = document.createElement("article");
    card.className = `review-item ${item.isCorrect ? "ok" : ""}`;

    const head = document.createElement("div");
    head.className = "review-item-head";

    const left = document.createElement("div");
    const qTitle = document.createElement("strong");
    qTitle.textContent = `Q${idx + 1} · ${item.topic}`;
    left.appendChild(qTitle);

    const statusBadge = document.createElement("span");
    statusBadge.className = `hud-chip ${item.isCorrect ? "accent" : ""}`;
    if (item.isCorrect) {
      statusBadge.textContent = `Correct · +${item.pointsEarned} pts · ${(item.timeMs / 1000).toFixed(1)}s`;
    } else if (item.timedOut) {
      statusBadge.textContent = "Timed out · 0 pts";
    } else {
      statusBadge.textContent = `Wrong · 0 pts · ${(item.timeMs / 1000).toFixed(1)}s`;
    }

    head.append(left, statusBadge);
    card.appendChild(head);

    const prompt = document.createElement("p");
    prompt.style.margin = "6px 0 10px";
    prompt.textContent = item.prompt;
    card.appendChild(prompt);

    if (item.codeSnippet) {
      const pre = document.createElement("pre");
      pre.className = "code-block";
      const code = document.createElement("code");
      renderHighlightedCCode(code, item.codeSnippet);
      pre.appendChild(code);
      card.appendChild(pre);
    }

    const ansWrap = document.createElement("div");
    ansWrap.className = "review-answers";

    const yourLine = document.createElement("div");
    yourLine.textContent =
      item.selectedIndex === null
        ? "Your answer: (Timed out)"
        : `Your answer: [${item.selectedIndex + 1}] ${item.options[item.selectedIndex]}`;
    yourLine.style.color = item.isCorrect ? "var(--ok)" : "var(--err)";

    const correctLine = document.createElement("div");
    correctLine.textContent = `Correct answer: [${item.correctIndex + 1}] ${item.options[item.correctIndex]}`;
    correctLine.style.color = "var(--ok)";

    ansWrap.append(yourLine, correctLine);
    card.appendChild(ansWrap);

    const why = document.createElement("div");
    why.className = "why-box";
    const whyLabel = document.createElement("strong");
    whyLabel.textContent = "Why: ";
    why.append(whyLabel, document.createTextNode(item.explanation));
    card.appendChild(why);

    container.appendChild(card);
  });
}

function renderRoundReview(completedRound, reviewItems) {
  const correctInRound = reviewItems.filter((r) => r.isCorrect).length;
  const roundNum = completedRound === "easy" ? 1 : completedRound === "medium" ? 2 : 3;

  const badge = $("review-round-badge");
  badge.textContent = `ROUND ${roundNum} COMPLETE`;
  badge.className = `round-tag ${completedRound}`;

  $("review-title").textContent = `Round ${roundNum} (${completedRound}) explanations`;
  $("review-subtitle").textContent = `${correctInRound} of ${reviewItems.length} correct · Current score: ${state.ranked.score} pts`;

  const ctaLabel = NEXT_ROUND_CTA[completedRound] || "Continue";
  $("next-round-btn").textContent = ctaLabel;
  $("next-round-btn-bottom").textContent = ctaLabel;

  buildReviewItems($("round-review-list"), reviewItems);
  showView("round-review");
}

async function advanceToNextRound() {
  const topBtn = $("next-round-btn");
  const botBtn = $("next-round-btn-bottom");
  topBtn.disabled = true;
  botBtn.disabled = true;

  try {
    const res = await apiJson("/api/ranked/next", {
      method: "POST",
      body: JSON.stringify({ sessionId: state.ranked.sessionId }),
    });
    renderRankedQuestion(res.question);
  } catch (err) {
    $("review-subtitle").textContent = `Could not start next round: ${err.message}`;
  } finally {
    topBtn.disabled = false;
    botBtn.disabled = false;
  }
}

function renderFinalResults(summary, lastRoundReview) {
  $("results-headline").textContent = `${summary.playerName} completed all 3 rounds`;
  $("results-sub").textContent = `Saved to global standings at rank #${summary.rank}.`;

  $("res-score").textContent = `${summary.score} pts`;
  $("res-accuracy").textContent = `${summary.rawCorrect} / ${summary.totalQuestions}`;
  $("res-time").textContent = formatMs(summary.totalTimeMs);
  $("res-rank").textContent = `#${summary.rank}`;
  $("res-streak").textContent = `x${summary.maxStreak}`;

  const splitEl = $("res-round-split");
  splitEl.textContent = "";
  [
    { label: "Easy (20s)", val: `${summary.rounds.easy}/10`, cls: "easy" },
    { label: "Medium (15s)", val: `${summary.rounds.medium}/10`, cls: "medium" },
    { label: "Hard (10s)", val: `${summary.rounds.hard}/10`, cls: "hard" },
  ].forEach((r) => {
    const chip = document.createElement("span");
    chip.className = `round-tag ${r.cls}`;
    chip.textContent = `${r.label}: ${r.val}`;
    splitEl.appendChild(chip);
  });

  const breakdownEl = $("topic-breakdown-list");
  breakdownEl.textContent = "";
  for (const stat of summary.topicBreakdown) {
    const row = document.createElement("div");
    row.className = "breakdown-row";

    const label = document.createElement("div");
    const nameEl = document.createElement("strong");
    nameEl.textContent = stat.topic;
    label.appendChild(nameEl);

    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = "bar-fill";
    if (stat.accuracyPct < 50) fill.classList.add("low");
    else if (stat.accuracyPct < 80) fill.classList.add("mid");
    fill.style.width = `${Math.max(stat.accuracyPct, 4)}%`;
    track.appendChild(fill);

    const right = document.createElement("div");
    right.className = "hud-chip";
    right.textContent = `${stat.correct}/${stat.total} (${stat.accuracyPct}%)`;

    row.append(label, track, right);
    breakdownEl.appendChild(row);
  }

  buildReviewItems($("final-round-review-list"), lastRoundReview || []);
  showView("results");
}

/* ---------------- PRACTICE MODE ---------------- */

async function loadPracticeSet() {
  const diff = $("practice-difficulty").value;
  const topic = $("practice-topic").value;

  const params = new URLSearchParams({ difficulty: diff, topic });
  const data = await apiJson(`/api/practice/questions?${params.toString()}`);

  if (!state.practice.topicsLoaded && Array.isArray(data.topics)) {
    const topicSelect = $("practice-topic");
    const prev = topicSelect.value;
    topicSelect.textContent = "";
    const allOpt = document.createElement("option");
    allOpt.value = "all";
    allOpt.textContent = "All topics";
    topicSelect.appendChild(allOpt);
    for (const t of data.topics) {
      const opt = document.createElement("option");
      opt.value = t;
      opt.textContent = t;
      topicSelect.appendChild(opt);
    }
    topicSelect.value = prev;
    state.practice.topicsLoaded = true;
  }

  state.practice.questions = data.questions || [];
  state.practice.index = 0;
  state.practice.answered = 0;
  state.practice.correct = 0;
  renderPracticeQuestion();
}

function renderPracticeQuestion() {
  const list = state.practice.questions;
  $("practice-score").textContent = `${state.practice.correct} / ${state.practice.answered}`;
  $("practice-explanation").classList.add("hidden");

  if (!list.length) {
    $("practice-prompt").textContent = "No practice questions match this filter.";
    $("practice-code-wrap").classList.add("hidden");
    $("practice-options").textContent = "";
    $("practice-counter").textContent = "0 / 0";
    return;
  }

  const q = list[state.practice.index];
  state.practice.locked = false;

  const badge = $("practice-diff-badge");
  badge.textContent = q.difficulty.toUpperCase();
  badge.className = `round-tag ${q.difficulty}`;

  $("practice-topic-badge").textContent = q.topic;
  $("practice-counter").textContent = `${state.practice.index + 1} / ${list.length}`;
  $("practice-prompt").textContent = q.prompt;

  const codeWrap = $("practice-code-wrap");
  if (q.codeSnippet) {
    codeWrap.classList.remove("hidden");
    renderHighlightedCCode($("practice-code"), q.codeSnippet);
  } else {
    codeWrap.classList.add("hidden");
    $("practice-code").textContent = "";
  }

  const optsEl = $("practice-options");
  optsEl.textContent = "";
  q.options.forEach((optText, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option-btn";

    const keySpan = document.createElement("span");
    keySpan.className = "option-key";
    keySpan.textContent = String(idx + 1);

    const textSpan = document.createElement("span");
    textSpan.textContent = optText;

    btn.append(keySpan, textSpan);
    btn.addEventListener("click", () => submitPracticeAnswer(idx));
    optsEl.appendChild(btn);
  });
}

async function submitPracticeAnswer(selectedIndex) {
  if (state.practice.locked) return;
  const q = state.practice.questions[state.practice.index];
  if (!q) return;
  state.practice.locked = true;

  const buttons = Array.from($("practice-options").querySelectorAll("button"));
  buttons.forEach((b) => (b.disabled = true));

  try {
    const res = await apiJson("/api/practice/check", {
      method: "POST",
      body: JSON.stringify({ questionId: q.id, selectedIndex }),
    });

    state.practice.answered += 1;
    if (res.isCorrect) state.practice.correct += 1;
    $("practice-score").textContent = `${state.practice.correct} / ${state.practice.answered}`;

    if (buttons[res.correctIndex]) buttons[res.correctIndex].classList.add("correct");
    if (!res.isCorrect && buttons[selectedIndex]) buttons[selectedIndex].classList.add("wrong");

    const expBox = $("practice-explanation");
    expBox.classList.remove("hidden");
    $("practice-exp-title").textContent = res.isCorrect ? "Correct — Why" : "Incorrect — Why";
    $("practice-exp-title").style.color = res.isCorrect ? "var(--ok)" : "var(--err)";
    $("practice-exp-body").textContent = res.explanation;
  } catch (err) {
    const expBox = $("practice-explanation");
    expBox.classList.remove("hidden");
    $("practice-exp-title").textContent = "Error";
    $("practice-exp-title").style.color = "var(--err)";
    $("practice-exp-body").textContent = err.message;
  }
}

function nextPracticeQuestion() {
  if (!state.practice.questions.length) return;
  state.practice.index = (state.practice.index + 1) % state.practice.questions.length;
  renderPracticeQuestion();
}

/* ---------------- EVENTS & KEYBOARD ---------------- */

function setupEvents() {
  document.querySelectorAll(".nav-btn[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-nav");
      showView(target);
      if (target === "leaderboard") loadLeaderboard();
      if (target === "practice" && state.practice.questions.length === 0) loadPracticeSet();
    });
  });

  $("nav-home").addEventListener("click", () => showView(state.entryToken ? "home" : "gate"));
  $("switch-handle-btn").addEventListener("click", lockToGate);
  $("gate-refresh-btn").addEventListener("click", () => {
    $("gate-feedback").classList.add("hidden");
    void loadFreshGateQuestion();
  });
  $("gate-entry-form").addEventListener("submit", submitOpeningGate);

  $("start-ranked-btn").addEventListener("click", startRankedArena);
  $("go-practice-btn").addEventListener("click", () => {
    showView("practice");
    if (state.practice.questions.length === 0) loadPracticeSet();
  });
  $("go-leaderboard-btn").addEventListener("click", () => {
    showView("leaderboard");
    loadLeaderboard();
  });
  $("results-leaderboard-btn").addEventListener("click", () => {
    showView("leaderboard");
    loadLeaderboard();
  });
  $("play-again-btn").addEventListener("click", () => showView("home"));
  $("refresh-leaderboard-btn").addEventListener("click", loadLeaderboard);

  $("next-round-btn").addEventListener("click", advanceToNextRound);
  $("next-round-btn-bottom").addEventListener("click", advanceToNextRound);

  $("practice-difficulty").addEventListener("change", loadPracticeSet);
  $("practice-topic").addEventListener("change", loadPracticeSet);
  $("practice-reload-btn").addEventListener("click", loadPracticeSet);
  $("practice-next-btn").addEventListener("click", nextPracticeQuestion);

  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    if (e.key >= "1" && e.key <= "4") {
      const idx = Number(e.key) - 1;
      if (state.activeView === "gate" && !state.gate.locked) {
        e.preventDefault();
        selectGateOption(idx);
      } else if (state.activeView === "quiz" && !state.ranked.locked) {
        e.preventDefault();
        submitRankedAnswer(idx, false);
      } else if (state.activeView === "practice" && !state.practice.locked) {
        e.preventDefault();
        submitPracticeAnswer(idx);
      }
    } else if ((e.key === "Enter" || e.key === " ") && state.activeView === "practice" && state.practice.locked) {
      e.preventDefault();
      nextPracticeQuestion();
    }
  });
}

async function refreshPortableStatus() {
  try {
    const health = await apiJson("/api/health");
    const bar = $("portable-bar");
    if (!bar) return;
    if (health.portable) {
      bar.classList.remove("hidden");
      const lan =
        Array.isArray(health.lanUrls) && health.lanUrls.length > 0
          ? `LAN: ${health.lanUrls[0]}`
          : `Local: http://localhost:${health.port}`;
      $("portable-lan-info").textContent = `USB Portable · ${lan}`;
      const syncStatus = health.sync?.status || "unconfigured";
      $("portable-sync-info").textContent =
        syncStatus === "synced"
          ? "Cloud Sync: Connected (10s)"
          : syncStatus === "offline"
            ? "Cloud Sync: Offline (retrying)"
            : syncStatus === "pending"
              ? "Cloud Sync: Connecting"
              : "Cloud Sync: Local-only";
    }
  } catch {
    // Ignore health polling errors
  }
}

(function init() {
  const savedHandle = localStorage.getItem("c_quiz_handle");
  if (savedHandle) $("gate-player-name").value = savedHandle;
  setupEvents();
  updateGateLockChrome();
  showView("gate");
  void loadFreshGateQuestion();
  refreshPortableStatus();
  setInterval(refreshPortableStatus, 10000);
})();
