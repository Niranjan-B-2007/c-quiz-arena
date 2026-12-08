# C Quiz Arena

A fast, mobile-friendly **C Programming Quiz Arena** built on **Cloudflare Workers + Cloudflare D1**.

## Features
- **3 Progressive Ranked Rounds (30 Questions Total):**
  - **Round 1 — Easy:** 10 questions · `20s` per question · `100` base pts
  - **Round 2 — Medium:** 10 questions · `15s` per question · `150` base pts
  - **Round 3 — Hard:** 10 questions · `10s` per question · `200` base pts
- **Speed + Streak Bonuses:** Faster answers earn up to `+50` speed bonus; consecutive correct answers earn `+15` per streak step (up to `+150`).
- **Post-Round "Why?" Review:** Review all 10 questions and explanations after each round before starting the next timer.
- **Topic Weak-Spot Breakdown:** Ranked summary highlights your weakest C topics (`Pointers`, `Memory Management`, `Bitwise`, `Undefined Behavior`, etc.).
- **Untimed Practice Mode:** Filter by difficulty or topic with a separate practice question set and immediate explanations.
- **Server-Authoritative Anti-Cheat:** Answers, explanations, timers, and scoring stay on the Worker/D1 server; ranked questions are excluded from the public repository and loaded directly into D1.
- **Global Leaderboard:** Shared across all players via Cloudflare D1, sorted by **Highest Score** with ties broken by **Best Total Time**.
- **Controls:** Responsive touch UI + keyboard shortcuts `1–4`.

## Local Development (Wrangler + D1)

1. Install dependencies:
   ```bash
   npm install
   ```
2. Verify C snippets with `gcc` and build SQL seed files:
   ```bash
   npm run verify:questions
   ```
   *(Note: Ranked questions live in gitignored `data/ranked-questions.json` and `data/ranked-seed.sql` so they are never exposed in the public repo.)*
3. Apply D1 migrations and seed local D1:
   ```bash
   npm run db:migrate:local
   npm run db:seed:practice:local
   # If you have your private ranked seed locally:
   npm run db:seed:ranked:local
   ```
4. Start local dev server:
   ```bash
   npm run dev
   ```

## Tests

```bash
npm test
```

## Portable Windows x64 Pendrive Edition

Build a self-contained USB folder (`pendrive-release/`) bundling portable Node.js x64, all assets, `START.bat`, `STOP.bat`, and SQLite (`PRAGMA synchronous = FULL`) with automatic 10-second two-way sync to Cloudflare D1:

```bash
npm run build:pendrive
```

Copy `pendrive-release/` to your USB drive, double-click `START.bat` to play (locally or over LAN), and double-click `STOP.bat` before ejecting. See `sync-config.example.json` for sync configuration format (the real `sync-config.json` and `SYNC_SECRET` stay gitignored).

