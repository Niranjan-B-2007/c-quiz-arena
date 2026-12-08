# C Quiz Arena — Portable Pendrive Edition

Run the full C Programming Quiz Arena from any Windows x64 PC with **zero installs** and **zero internet required**.

## Usage
1. Double-click **`START.bat`**.
   - A server console opens showing `http://localhost:8787` and your **LAN address** (so other players on the same Wi-Fi/network can join from their phones or laptops).
   - Your browser opens automatically to the quiz.
2. Play Ranked or Practice mode. Every ranked score is saved immediately inside `data\quiz.db` using `PRAGMA synchronous = FULL`.
3. If the PC has internet and `sync-config.json` is configured, the pendrive automatically syncs both ways with Cloudflare D1 every 10 seconds without duplicates.
4. Before unplugging your pendrive, double-click **`STOP.bat`** to flush and close the server and SQLite database cleanly.
