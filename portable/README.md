# C Quiz Arena — Portable Pendrive Edition

Run the full C Programming Quiz Arena from any Windows x64 PC with **zero installs** and **zero internet required**.

## Usage
1. Double-click **`START.bat`**.
   - A server console opens showing `http://localhost:8787` and your **LAN address** (so other players on the same Wi-Fi/network can join from their phones or laptops).
   - Your browser opens automatically to the quiz.
2. Play Ranked or Practice mode. Every ranked score is saved immediately inside `data\quiz.db` using `PRAGMA synchronous = FULL`.
3. If the PC has internet and `sync-config.json` is configured, the pendrive automatically syncs both ways with Cloudflare D1 every 10 seconds without duplicates.
4. Before unplugging your pendrive, double-click **`STOP.bat`** to flush and close the server and SQLite database cleanly.

## Optional: Auto-Launch When Plugging Pendrive Back In
Modern Windows (10/11) blocks `autorun.inf` code execution on USB flash drives at the OS level, so an untouched PC will never auto-run code from any USB stick (`autorun.inf` sets the drive label only).

On **your own Windows PC(s)** where you want the web app to open automatically whenever you plug this pendrive back in:
1. Run **`INSTALL-AUTO-LAUNCH-THIS-PC.bat`** once on that PC. It installs a user-level background watcher (`CQuizArena-USB-Watcher` under `%LOCALAPPDATA%\CQuizArena`).
2. Whenever you plug this pendrive back in on that PC, it automatically runs `START.bat` and opens the quiz in your browser.
3. To completely uninstall it from that PC at any time, run **`REMOVE-AUTO-LAUNCH-THIS-PC.bat`**.
