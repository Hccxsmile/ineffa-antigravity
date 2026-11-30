# Dev preview tools

Node.js + `playwright-core` (`npm install` at the repo root) + Microsoft Edge.

- `dev.mjs <repo> <outDir> <w> <h> <script.mjs>` — starts an **isolated, hidden** Antigravity (throwaway `--user-data-dir`), injects `web/` exactly like the launcher does, then runs `script.mjs` with `{ page, cdp, shot, wait, inject, repo }`.
- `frames.mjs` — renders `web/opening.html` in headless Edge at given timestamps.
- `montage.mjs <out.png> <cols> <imgs...>` — contact sheet.
- `s-*.mjs` — example scripts (docs screenshots with demo data, activity states, transitions).

Rules when previewing: the isolated client shares your real sign-in and conversation store. Never type-and-send in the composer, never accept the first-run consent dialog (the harness hides it), and only open the **oldest** conversation (the newest may be open in your real window).
