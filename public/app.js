const DEVICE_TOKEN_KEY = "c_quiz_device_token";
const HANDLE_KEY = "c_quiz_handle";
const MUTE_KEY = "c_quiz_muted";

function getOrCreateDeviceToken() {
  let tok = localStorage.getItem(DEVICE_TOKEN_KEY);
  if (!tok || tok.length < 8) {
    tok = (crypto.randomUUID ? crypto.randomUUID() : `dev_${Date.now()}_${Math.random().toString(36).slice(2)}`).replace(/[^a-zA-Z0-9_-]/g, "");
    localStorage.setItem(DEVICE_TOKEN_KEY, tok);
  }
  return tok;
}

const state = {
  activeView: "home",
  deviceToken: getOrCreateDeviceToken(),
  muted: localStorage.getItem(MUTE_KEY) === "1",
  reducedMotion: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false,
  profile: {
    registered: false,
    playerName: "",
    xp: 0,
    rankedCompleted: 0,
    practiceUnlocked: false,
    bossUnlocked: false,
    badges: [],
    badgeCatalog: [],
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
    loadedModeKey: null,
  },
};

const ROUND_LABELS = {
  easy: "ROUND 1 · EASY",
  medium: "ROUND 2 · MEDIUM",
  hard: "ROUND 3 · HARD",
};

const NEXT_ROUND_CTA = {
  easy: "Start Round 2 (25s/q)",
  medium: "Start Round 3 (20s/q)",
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

/* ---------------- WEB AUDIO SOUND SYNTH ---------------- */

let audioCtx = null;

function playSound(kind) {
  if (state.muted) return;
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === "suspended") void audioCtx.resume();

    const now = audioCtx.currentTime;
    const tone = (freq, dur, type = "sine", delay = 0, gainVal = 0.08) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now + delay);
      gain.gain.setValueAtTime(gainVal, now + delay);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + dur);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + delay);
      osc.stop(now + delay + dur);
    };

    if (kind === "correct") {
      tone(587.33, 0.11, "triangle", 0, 0.09);
      tone(880, 0.16, "triangle", 0.07, 0.09);
    } else if (kind === "wrong") {
      tone(220, 0.16, "sawtooth", 0, 0.06);
      tone(174.61, 0.2, "sawtooth", 0.09, 0.05);
    } else if (kind === "round") {
      tone(523.25, 0.12, "triangle", 0, 0.09);
      tone(659.25, 0.12, "triangle", 0.09, 0.09);
      tone(783.99, 0.22, "triangle", 0.18, 0.1);
    } else if (kind === "unlock") {
      tone(523.25, 0.12, "sine", 0, 0.09);
      tone(659.25, 0.12, "sine", 0.08, 0.09);
      tone(783.99, 0.12, "sine", 0.16, 0.09);
      tone(1046.5, 0.28, "sine", 0.24, 0.11);
    } else {
      tone(440, 0.05, "sine", 0, 0.04);
    }
  } catch {
    // Audio unavailable
  }
}

function updateMuteUi() {
  const btn = $("sound-toggle-btn");
  btn.textContent = state.muted ? "Sound: Muted" : "Sound: On";
  btn.setAttribute("aria-pressed", String(state.muted));
}

/* ---------------- CONFETTI (RESPECTS REDUCED MOTION) ---------------- */

let confettiRafId = null;

function stopConfetti() {
  if (confettiRafId !== null) {
    cancelAnimationFrame(confettiRafId);
    confettiRafId = null;
  }
  const canvas = $("confetti-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function launchConfetti() {
  stopConfetti();
  if (state.reducedMotion) return;
  const canvas = $("confetti-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;

  const colors = ["#f8ed43", "#e2b540", "#cc1236", "#96d1aa", "#ffffff"];
  const pieces = Array.from({ length: 75 }, () => ({
    x: Math.random() * canvas.width,
    y: -20 - Math.random() * 140,
    vx: (Math.random() - 0.5) * 4,
    vy: 2.5 + Math.random() * 4.5,
    w: 6 + Math.random() * 6,
    h: 4 + Math.random() * 5,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.2,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  let frames = 0;
  function step() {
    frames++;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const alpha = frames > 50 ? Math.max(0, 1 - (frames - 50) / 25) : 1;
    ctx.globalAlpha = alpha;
    for (const p of pieces) {
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vrot;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    if (frames < 75) {
      confettiRafId = requestAnimationFrame(step);
    } else {
      confettiRafId = null;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }
  confettiRafId = requestAnimationFrame(step);
}

/* ---------------- C SYNTAX HIGHLIGHTER ---------------- */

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

function showView(name) {
  if (state.activeView === "quiz" && name !== "quiz") {
    stopQuestionTimer();
  }
  if (name !== "results") {
    stopConfetti();
  }
  state.activeView = name;
  document.body.classList.toggle("in-quiz", name === "quiz");

  const bar = $("app-topbar");
  const menuBtn = $("mobile-menu-btn");
  bar?.classList.remove("menu-open");
  menuBtn?.setAttribute("aria-expanded", "false");

  document.querySelectorAll(".view").forEach((el) => {
    el.classList.toggle("active", el.id === `view-${name}`);
  });
  document.querySelectorAll(".nav-btn[data-nav]").forEach((btn) => {
    const target = btn.getAttribute("data-nav");
    const isHomeFamily = name === "home" || name === "quiz" || name === "round-review" || name === "results";
    btn.classList.toggle("active", target === (isHomeFamily ? "home" : name));
  });

  if (name === "home" && window.innerWidth >= 820 && window.ScrollTrigger) {
    requestAnimationFrame(() => {
      updateMotifLayout();
      window.ScrollTrigger.refresh();
      syncClosestStageToCard();
    });
  }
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

/* ---------------- PROFILE, XP & BADGES ---------------- */

function renderProfileState() {
  const p = state.profile;
  $("topbar-xp").textContent = `${p.xp} XP`;
  $("profile-runs-tag").textContent = `${p.rankedCompleted} ${p.rankedCompleted === 1 ? "quiz finished" : "quizzes finished"}`;

  const navLock = $("nav-practice-lock");
  navLock.textContent = p.practiceUnlocked ? "Open" : "Locked";
  navLock.style.color = p.practiceUnlocked ? "var(--ok)" : "var(--muted)";

  const pBox = $("card-practice-status");
  pBox.classList.toggle("unlocked", p.practiceUnlocked);
  $("card-practice-sub").textContent = p.practiceUnlocked
    ? "Unlocked"
    : `${p.rankedCompleted} / 1 quizzes`;

  const bBox = $("card-boss-status");
  bBox.classList.toggle("unlocked", p.bossUnlocked);
  $("card-boss-sub").textContent = p.bossUnlocked
    ? "Unlocked"
    : `${p.rankedCompleted} / 3 quizzes`;

  const bossOpt = $("boss-option");
  if (bossOpt) {
    bossOpt.textContent = p.bossUnlocked
      ? "Boss Set (15 · Unlocked)"
      : `Boss Set (15 · Finish ${Math.max(0, 3 - p.rankedCompleted)} more quiz)`;
    bossOpt.disabled = !p.bossUnlocked;
  }

  const bossDeckPill = $("practice-boss-deck-pill");
  if (bossDeckPill) {
    bossDeckPill.textContent = p.bossUnlocked ? "Unlocked" : `${p.rankedCompleted} / 3 quizzes`;
  }
  const bossDeckBtn = $("practice-boss-deck-btn");
  if (bossDeckBtn) {
    bossDeckBtn.classList.toggle("unlocked", p.bossUnlocked);
  }

  if (p.registered && p.playerName) {
    $("player-name").value = p.playerName;
    localStorage.setItem(HANDLE_KEY, p.playerName);
    $("returning-banner").textContent = `Welcome back, ${p.playerName} — ${p.xp} XP, ${p.rankedCompleted} ${p.rankedCompleted === 1 ? "quiz" : "quizzes"} finished.`;
    $("profile-summary-line").textContent = `Signed in on this device as ${p.playerName}.`;
  }

  const earnedIds = new Set((p.badges || []).map((b) => b.id));
  const grid = $("home-badges-grid");
  grid.textContent = "";
  for (const b of p.badgeCatalog || []) {
    const tile = document.createElement("div");
    tile.className = `badge-tile ${earnedIds.has(b.id) ? "earned" : ""}`;
    const t = document.createElement("strong");
    t.textContent = b.title;
    const d = document.createElement("span");
    d.textContent = b.desc;
    tile.append(t, d);
    grid.appendChild(tile);
  }
}

async function loadPlayerProfile() {
  try {
    const data = await apiJson(`/api/player/me?deviceToken=${encodeURIComponent(state.deviceToken)}`);
    state.profile = data;
    renderProfileState();
  } catch (err) {
    console.error("Profile load error:", err);
  }
}

/* ---------------- LEADERBOARD ---------------- */

async function loadLeaderboard() {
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
  const roundName = q.round.charAt(0).toUpperCase() + q.round.slice(1);
  badge.textContent = `${roundName} · Q${q.roundIndex + 1}/10`;
  badge.className = `round-tag ${q.round}`;

  $("quiz-prompt").textContent = q.prompt;

  const tickBar = $("quiz-tick-bar");
  if (tickBar) {
    tickBar.textContent = "";
    for (let i = 0; i < 10; i++) {
      const seg = document.createElement("span");
      seg.className = "quiz-tick-seg";
      if (i < q.roundIndex) seg.classList.add("done");
      else if (i === q.roundIndex) seg.classList.add("current");
      tickBar.appendChild(seg);
    }
  }

  const codeWrap = $("quiz-code-wrap");
  if (q.codeSnippet) {
    codeWrap.classList.remove("hidden");
    renderHighlightedCCode($("quiz-code"), q.codeSnippet);
    codeWrap.scrollTop = 0;
  } else {
    codeWrap.classList.add("hidden");
    $("quiz-code").textContent = "";
  }

  $("quiz-feedback").classList.add("hidden");
  const optionsEl = $("quiz-options");
  optionsEl.textContent = "";

  const OPTION_LETTERS = ["A", "B", "C", "D"];
  q.options.forEach((optText, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option-btn";

    const keySpan = document.createElement("span");
    keySpan.className = "option-key";
    keySpan.textContent = OPTION_LETTERS[idx] || String(idx + 1);

    const textSpan = document.createElement("span");
    textSpan.textContent = optText;

    btn.append(keySpan, textSpan);
    btn.addEventListener("click", () => submitRankedAnswer(idx, false));
    optionsEl.appendChild(btn);
  });

  showView("quiz");
  startQuestionTimer(q.timeLimitMs);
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
    if ($("quiz-score")) $("quiz-score").textContent = `${res.score} pts`;
    if ($("quiz-streak")) $("quiz-streak").textContent = `Streak ${res.streak}`;

    const toast = $("quiz-feedback");
    toast.classList.remove("hidden", "ok", "bad");
    if (res.accepted) {
      playSound("correct");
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
      playSound("wrong");
      if (selectedIndex !== null && buttons[selectedIndex]) {
        buttons[selectedIndex].classList.add("wrong");
      }
      toast.classList.add("bad");
      toast.textContent = res.timedOut ? "Time expired · 0 pts · Streak reset" : "Incorrect · 0 pts · Streak reset";
    }

    setTimeout(() => {
      if (res.completed) {
        renderFinalResults(res.summary, res.roundReview);
        void loadLeaderboard();
        void loadPlayerProfile();
      } else if (res.roundEnded) {
        playSound("round");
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
  playSound("click");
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
  playSound("unlock");

  $("results-headline").textContent = `${summary.playerName} completed all 3 rounds`;
  $("results-sub").textContent = `Global rank #${summary.rank} · ${summary.rankedCompleted} ranked runs`;

  $("res-score").textContent = `${summary.score} pts`;
  $("res-accuracy").textContent = `${summary.rawCorrect} / ${summary.totalQuestions}`;
  $("res-time").textContent = formatMs(summary.totalTimeMs);
  $("res-rank").textContent = `#${summary.rank}`;

  const splitEl = $("res-round-split");
  splitEl.textContent = "";
  [
    { label: "Easy (30s)", val: `${summary.rounds.easy}/10`, cls: "easy" },
    { label: "Medium (25s)", val: `${summary.rounds.medium}/10`, cls: "medium" },
    { label: "Hard (20s)", val: `${summary.rounds.hard}/10`, cls: "hard" },
    { label: "Max streak", val: `x${summary.maxStreak}`, cls: "medium" },
  ].forEach((r) => {
    const chip = document.createElement("span");
    chip.className = `round-tag ${r.cls}`;
    chip.textContent = `${r.label}: ${r.val}`;
    splitEl.appendChild(chip);
  });

  const nbEl = $("res-new-badges");
  if (Array.isArray(summary.newBadges) && summary.newBadges.length > 0) {
    nbEl.classList.remove("hidden");
    nbEl.textContent = `New badges unlocked: ${summary.newBadges.map((b) => b.title).join(" · ")}`;
  } else {
    nbEl.classList.add("hidden");
  }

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
  launchConfetti();
}

/* ---------------- PRACTICE & BOSS MODE ---------------- */

async function loadPracticeSet() {
  const diff = $("practice-difficulty").value;
  const topic = $("practice-topic").value;

  try {
    const params = new URLSearchParams({
      deviceToken: state.deviceToken,
      difficulty: diff,
      topic,
    });
    const data = await apiJson(`/api/practice/questions?${params.toString()}`);

    $("practice-locked-card").classList.add("hidden");
    $("practice-unlocked-wrap").classList.remove("hidden");

    const modeKey = diff === "boss" ? "boss" : "practice";
    if (state.practice.loadedModeKey !== modeKey && Array.isArray(data.topics)) {
      const topicSelect = $("practice-topic");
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
      state.practice.loadedModeKey = modeKey;
    }

    state.practice.questions = data.questions || [];
    state.practice.index = 0;
    state.practice.answered = 0;
    state.practice.correct = 0;
    renderPracticeQuestion();
  } catch (err) {
    if (err.payload?.code === "PRACTICE_LOCKED") {
      $("practice-locked-card").classList.remove("hidden");
      $("practice-unlocked-wrap").classList.add("hidden");
      $("practice-locked-msg").textContent = `${err.message} (${err.payload.rankedCompleted ?? 0} / 1 ranked runs completed).`;
      return;
    }
    if (err.payload?.code === "BOSS_LOCKED") {
      $("practice-difficulty").value = "all";
      $("practice-prompt").textContent = `${err.message} (${err.payload.rankedCompleted ?? 0} / 3 ranked runs completed).`;
      return;
    }
    $("practice-prompt").textContent = err.message;
  }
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
  const OPTION_LETTERS = ["A", "B", "C", "D"];
  q.options.forEach((optText, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option-btn";

    const keySpan = document.createElement("span");
    keySpan.className = "option-key";
    keySpan.textContent = OPTION_LETTERS[idx] || String(idx + 1);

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
      body: JSON.stringify({
        deviceToken: state.deviceToken,
        questionId: q.id,
        selectedIndex,
      }),
    });

    state.practice.answered += 1;
    if (res.isCorrect) {
      state.practice.correct += 1;
      playSound("correct");
      if (res.totalXp !== undefined) {
        state.profile.xp = res.totalXp;
        $("topbar-xp").textContent = `${res.totalXp} XP`;
      }
    } else {
      playSound("wrong");
    }

    $("practice-score").textContent = `${state.practice.correct} / ${state.practice.answered}`;

    if (buttons[res.correctIndex]) buttons[res.correctIndex].classList.add("correct");
    if (!res.isCorrect && buttons[selectedIndex]) buttons[selectedIndex].classList.add("wrong");

    const expBox = $("practice-explanation");
    expBox.classList.remove("hidden");
    $("practice-exp-title").textContent = res.isCorrect
      ? `Correct (+${res.xpEarned} XP) — Why`
      : "Incorrect — Why";
    $("practice-exp-title").style.color = res.isCorrect ? "var(--ok)" : "var(--err)";
    $("practice-exp-body").textContent = res.explanation;
  } catch (err) {
    const expBox = $("practice-explanation");
    expBox.classList.remove("hidden");
    $("practice-exp-title").textContent = "Locked";
    $("practice-exp-title").style.color = "var(--err)";
    $("practice-exp-body").textContent = err.message;
  }
}

function nextPracticeQuestion() {
  if (!state.practice.questions.length) return;
  state.practice.index = (state.practice.index + 1) % state.practice.questions.length;
  renderPracticeQuestion();
}

/* ---------------- SCROLL REVEAL & VIDEO ---------------- */

const MOTIF_STAGES = {
  write: {
    filename: "quiz.c",
    pill: "01. Write",
    cmd: "edit quiz.c",
    code: '#include <stdio.h>\n\nint main(void) {\n    int x = 5;\n    printf("%d\\n", x++);\n    return 0;\n}',
  },
  compile: {
    filename: "quiz.c",
    pill: "02. Compile",
    cmd: "gcc -std=c11 -Wall -c quiz.c",
    code: '#include <stdio.h>\n// Checking syntax & types...\nint x = 5;           // ok: int\nprintf("%d\\n", x++); // ok: int\n// 0 errors, 0 warnings',
  },
  link: {
    filename: "quiz",
    pill: "03. Link",
    cmd: "gcc quiz.c -o quiz",
    code: '// Linking C standard library:\n#include <stdio.h>\nint printf(const char *fmt, ...);\n// printf linked -> quiz ready',
  },
  run: {
    filename: "./quiz",
    pill: "04. Run",
    cmd: "./quiz",
    code: '// Terminal output:\n5\n\n// x++ prints 5, then adds 1.',
  },
};

function setMotifStage(stageKey) {
  const cfg = MOTIF_STAGES[stageKey] || MOTIF_STAGES.write;
  const card = $("motif-card");
  if (!card) return;
  if (card.dataset.activeStage === stageKey) return;
  card.dataset.activeStage = stageKey;

  card.classList.remove("stage-write", "stage-compile", "stage-link", "stage-run");
  card.classList.add(`stage-${stageKey}`);

  const fileEl = $("motif-filename");
  const pillEl = $("motif-stage-pill");
  const cmdEl = $("motif-cmd");
  const codeEl = $("motif-code");

  if (fileEl) fileEl.textContent = cfg.filename;
  if (pillEl) pillEl.textContent = cfg.pill;
  if (cmdEl) cmdEl.textContent = cfg.cmd;
  if (codeEl) {
    window.gsap?.killTweensOf?.(codeEl);
    renderHighlightedCCode(codeEl, cfg.code);
  }

  document.querySelectorAll(".pipe-node[data-pipe]").forEach((n) => {
    n.classList.toggle("active", n.dataset.pipe === stageKey);
  });
  document.querySelectorAll(".stage-tab[data-stage-btn]").forEach((b) => {
    b.classList.toggle("active", b.dataset.stageBtn === stageKey);
  });
  document.querySelectorAll(".story-step[data-stage]").forEach((s) => {
    s.classList.toggle("is-active", s.dataset.stage === stageKey);
  });

  if (!state.reducedMotion && window.gsap && codeEl) {
    window.gsap.fromTo(codeEl, { opacity: 0.4, y: 6 }, { opacity: 1, y: 0, duration: 0.24, ease: "power2.out" });
  }
}

function getMotifGeometry() {
  const bar = $("app-topbar");
  const card = $("motif-card");
  const barBottom = bar ? Math.ceil(bar.getBoundingClientRect().bottom) : 74;
  const cardH = card ? card.offsetHeight : 440;
  const pinnedTop = Math.max(barBottom + 16, Math.round(barBottom + (window.innerHeight - barBottom - cardH) / 2));
  return {
    pinnedTop,
    cardH,
    cardCenterY: pinnedTop + cardH / 2,
  };
}

function updateMotifLayout() {
  const stepsCol = document.querySelector(".motif-steps-col");
  const card = $("motif-card");
  const step1 = $("step-write");
  const step4 = $("step-run");
  if (!stepsCol || !card || !step1 || !step4 || window.innerWidth < 820) return;

  const cardH = card.offsetHeight;
  const padTop = Math.max(16, Math.round((cardH - step1.offsetHeight) / 2));
  const padBottom = Math.max(16, Math.round((cardH - step4.offsetHeight) / 2));
  stepsCol.style.setProperty("--motif-step-pad-top", `${padTop}px`);
  stepsCol.style.setProperty("--motif-step-pad-bottom", `${padBottom}px`);
}

function syncClosestStageToCard() {
  if (window.innerWidth < 820) return;
  const card = $("motif-card");
  const steps = Array.from(document.querySelectorAll(".story-step[data-stage]"));
  if (!card || !steps.length) return;

  const cardRect = card.getBoundingClientRect();
  if (cardRect.height === 0) return;
  const cardCenterY = cardRect.top + cardRect.height / 2;

  let bestStage = steps[0].dataset.stage;
  let bestDist = Infinity;
  for (const stepEl of steps) {
    const r = stepEl.getBoundingClientRect();
    const stepCenterY = r.top + r.height / 2;
    const dist = Math.abs(stepCenterY - cardCenterY);
    if (dist < bestDist) {
      bestDist = dist;
      bestStage = stepEl.dataset.stage;
    }
  }
  setMotifStage(bestStage);
}

function setupScrollStory() {
  setMotifStage("write");

  document.querySelectorAll(".stage-tab[data-stage-btn]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const targetStage = btn.dataset.stageBtn;
      setMotifStage(targetStage);
      if (window.innerWidth >= 820) {
        const stepEl = document.getElementById(`step-${targetStage}`);
        if (stepEl) {
          updateMotifLayout();
          const { cardCenterY } = getMotifGeometry();
          const rect = stepEl.getBoundingClientRect();
          const stepCenterY = rect.top + rect.height / 2;
          const targetScrollY = Math.max(0, window.scrollY + (stepCenterY - cardCenterY));
          window.scrollTo({
            top: targetScrollY,
            behavior: state.reducedMotion ? "auto" : "smooth",
          });
        }
      }
    });
  });

  if (window.gsap && window.ScrollTrigger) {
    window.gsap.registerPlugin(window.ScrollTrigger);
    const mm = window.gsap.matchMedia();

    mm.add("(max-width: 819px)", () => {
      setMotifStage("write");
    });

    mm.add("(min-width: 820px)", () => {
      document.body.classList.add("gsap-pin-active");
      updateMotifLayout();

      const onRefreshInit = () => updateMotifLayout();
      window.ScrollTrigger.addEventListener("refreshInit", onRefreshInit);
      window.ScrollTrigger.addEventListener("refresh", syncClosestStageToCard);

      const pinST = window.ScrollTrigger.create({
        id: "motif-card-pin",
        trigger: ".motif-stage",
        pin: "#motif-card",
        pinSpacing: false,
        start: () => `top ${getMotifGeometry().pinnedTop}px`,
        endTrigger: "#step-run",
        end: () => `center ${getMotifGeometry().cardCenterY}px`,
        invalidateOnRefresh: true,
        onEnter: syncClosestStageToCard,
        onLeave: syncClosestStageToCard,
        onEnterBack: syncClosestStageToCard,
        onLeaveBack: syncClosestStageToCard,
        onUpdate: syncClosestStageToCard,
      });

      document.querySelectorAll(".story-step[data-stage]").forEach((stepEl) => {
        window.ScrollTrigger.create({
          id: `motif-step-${stepEl.dataset.stage}`,
          trigger: stepEl,
          start: () => `top ${getMotifGeometry().cardCenterY + 220}px`,
          end: () => `bottom ${getMotifGeometry().cardCenterY - 220}px`,
          invalidateOnRefresh: true,
          onEnter: syncClosestStageToCard,
          onEnterBack: syncClosestStageToCard,
          onLeave: syncClosestStageToCard,
          onLeaveBack: syncClosestStageToCard,
          onUpdate: syncClosestStageToCard,
        });
      });

      if (!state.reducedMotion) {
        window.gsap.utils.toArray(".little-card").forEach((card, i) => {
          window.gsap.from(card, {
            opacity: 0,
            y: 18,
            duration: 0.45,
            delay: (i % 3) * 0.06,
            ease: "power2.out",
            scrollTrigger: { trigger: card, start: "top 90%", once: true },
          });
        });
      }

      syncClosestStageToCard();
      requestAnimationFrame(() => {
        updateMotifLayout();
        window.ScrollTrigger.refresh();
        syncClosestStageToCard();
      });

      return () => {
        document.body.classList.remove("gsap-pin-active");
        window.ScrollTrigger.removeEventListener("refreshInit", onRefreshInit);
        window.ScrollTrigger.removeEventListener("refresh", syncClosestStageToCard);
        const stepsCol = document.querySelector(".motif-steps-col");
        if (stepsCol) {
          stepsCol.style.removeProperty("--motif-step-pad-top");
          stepsCol.style.removeProperty("--motif-step-pad-bottom");
        }
        pinST.kill();
      };
    });

    const settleLayout = () => {
      if (window.innerWidth >= 820) {
        updateMotifLayout();
        window.ScrollTrigger.refresh();
        syncClosestStageToCard();
      }
    };
    window.addEventListener("load", settleLayout);
    document.fonts?.ready?.then(settleLayout);
  } else if ("IntersectionObserver" in window && !state.reducedMotion) {
    const obs = new IntersectionObserver(
      (entries) => {
        if (window.innerWidth < 820) return;
        for (const entry of entries) {
          if (entry.isIntersecting) syncClosestStageToCard();
        }
      },
      { threshold: 0.5 }
    );
    document.querySelectorAll(".story-step[data-stage]").forEach((s) => obs.observe(s));
  }

  const video = $("launch-video");
  const soundBtn = $("video-sound-btn");
  const fallback = $("video-fallback");

  if (video) {
    video.addEventListener("error", () => {
      video.classList.add("hidden");
      fallback?.classList.remove("hidden");
      soundBtn?.classList.add("hidden");
    });

    const toggleVideoAudio = () => {
      video.muted = !video.muted;
      if (!video.muted && video.paused) void video.play().catch(() => {});
      soundBtn.textContent = video.muted ? "Tap for sound" : "Mute video";
      soundBtn.setAttribute("aria-pressed", String(!video.muted));
    };

    soundBtn?.addEventListener("click", toggleVideoAudio);
    video.addEventListener("click", toggleVideoAudio);
  }
}

/* ---------------- EVENTS & KEYBOARD ---------------- */

function setupEvents() {
  $("mobile-menu-btn")?.addEventListener("click", () => {
    const bar = $("app-topbar");
    const btn = $("mobile-menu-btn");
    if (!bar || !btn) return;
    const isOpen = bar.classList.toggle("menu-open");
    btn.setAttribute("aria-expanded", String(isOpen));
  });

  document.querySelectorAll(".nav-btn[data-nav]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.getAttribute("data-nav");
      showView(target);
      if (target === "leaderboard") void loadLeaderboard();
      if (target === "practice") void loadPracticeSet();
    });
  });

  $("nav-home").addEventListener("click", () => showView("home"));
  const scrollToNameBox = () => {
    $("entry-section").scrollIntoView({ behavior: state.reducedMotion ? "auto" : "smooth" });
    $("player-name").focus({ preventScroll: true });
  };
  $("skip-intro-btn").addEventListener("click", scrollToNameBox);
  $("hero-start-btn")?.addEventListener("click", (e) => {
    e.preventDefault();
    scrollToNameBox();
  });
  $("profile-start-btn")?.addEventListener("click", () => {
    showView("home");
    scrollToNameBox();
  });
  $("profile-practice-btn")?.addEventListener("click", () => {
    showView("practice");
    void loadPracticeSet();
  });

  $("sound-toggle-btn").addEventListener("click", () => {
    state.muted = !state.muted;
    localStorage.setItem(MUTE_KEY, state.muted ? "1" : "0");
    updateMuteUi();
    if (!state.muted) playSound("click");
  });

  $("go-practice-btn").addEventListener("click", () => {
    showView("practice");
    void loadPracticeSet();
  });
  $("results-practice-btn").addEventListener("click", () => {
    showView("practice");
    void loadPracticeSet();
  });
  $("locked-start-ranked-btn").addEventListener("click", () => {
    showView("home");
    $("entry-section").scrollIntoView({ behavior: state.reducedMotion ? "auto" : "smooth" });
    $("player-name").focus();
  });

  $("go-leaderboard-btn").addEventListener("click", () => {
    showView("leaderboard");
    void loadLeaderboard();
  });
  $("results-leaderboard-btn").addEventListener("click", () => {
    showView("leaderboard");
    void loadLeaderboard();
  });
  $("play-again-btn").addEventListener("click", () => {
    showView("home");
    $("entry-section").scrollIntoView({ behavior: state.reducedMotion ? "auto" : "smooth" });
  });
  $("refresh-leaderboard-btn").addEventListener("click", () => void loadLeaderboard());

  $("start-ranked-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = $("start-error");
    errEl.classList.add("hidden");

    const name = $("player-name").value.trim().replace(/\s+/g, " ");
    if (name.length < 2 || name.length > 24) {
      errEl.textContent = "Player name must be between 2 and 24 characters.";
      errEl.classList.remove("hidden");
      $("player-name").focus();
      return;
    }

    const btn = $("start-ranked-btn");
    btn.disabled = true;

    try {
      const data = await apiJson("/api/ranked/start", {
        method: "POST",
        body: JSON.stringify({
          deviceToken: state.deviceToken,
          playerName: name,
        }),
      });
      playSound("click");
      state.ranked.sessionId = data.sessionId;
      state.ranked.playerName = data.playerName;
      state.ranked.score = 0;
      state.ranked.streak = 0;
      localStorage.setItem(HANDLE_KEY, data.playerName);
      renderRankedQuestion(data.question);
    } catch (err) {
      errEl.textContent = err.message;
      errEl.classList.remove("hidden");
    } finally {
      btn.disabled = false;
    }
  });

  $("next-round-btn").addEventListener("click", advanceToNextRound);
  $("next-round-btn-bottom").addEventListener("click", advanceToNextRound);

  $("practice-difficulty").addEventListener("change", () => {
    $("practice-topic").value = "all";
    void loadPracticeSet();
  });
  document.querySelectorAll(".practice-deck-btn[data-pdiff]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $("practice-difficulty").value = btn.dataset.pdiff;
      $("practice-topic").value = "all";
      void loadPracticeSet();
    });
  });
  $("practice-topic").addEventListener("change", () => void loadPracticeSet());
  $("practice-reload-btn").addEventListener("click", () => void loadPracticeSet());
  $("practice-next-btn").addEventListener("click", nextPracticeQuestion);

  window.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

    const letterMap = { a: 0, b: 1, c: 2, d: 3 };
    const kLower = e.key.toLowerCase();
    const keyIdx = e.key >= "1" && e.key <= "4" ? Number(e.key) - 1 : letterMap[kLower];

    if (keyIdx !== undefined) {
      if (state.activeView === "quiz" && !state.ranked.locked) {
        e.preventDefault();
        void submitRankedAnswer(keyIdx, false);
      } else if (state.activeView === "practice" && !state.practice.locked) {
        e.preventDefault();
        void submitPracticeAnswer(keyIdx);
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
    const closedBanner = $("quiz-closed-banner");
    const startBtn = $("start-ranked-btn");
    if (closedBanner && startBtn) {
      const isClosed = health.quizOpen === false;
      closedBanner.classList.toggle("hidden", !isClosed);
      startBtn.disabled = isClosed;
    }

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
  const savedHandle = localStorage.getItem(HANDLE_KEY);
  if (savedHandle) $("player-name").value = savedHandle;
  updateMuteUi();
  setupScrollStory();
  setupEvents();
  void loadPlayerProfile();
  void loadLeaderboard();
  void refreshPortableStatus();
  setInterval(refreshPortableStatus, 10000);
})();
