# ManaTide — Codex & Playtesting Guidelines

## Repository Overview
ManaTide is a browser-based auto-battler / action-roguelite served as static ES modules, HTML, CSS, and assets.

## Startup
- **Local preview server:** Run `npm run dev` (or `npm run serve`, or `node tools/serve.mjs 4173`) from the repository root.
  - Default URL: `http://127.0.0.1:8000/` (or `http://127.0.0.1:<port>/` when passing a port argument).
- **Live production read-only playtesting:** `https://playmanatide.com` — strictly guest/read-only mode ONLY. Never register accounts, submit leaderboard scores, or write to live APIs.

## Execution (Playwright MCP + Audio Mute)
- Use the configured Playwright MCP server (`playwright`, `@playwright/mcp@latest`) with the `game-playtest` skill.
- **CRITICAL — Audio Mute:** All automated Chromium/Playwright runs MUST launch headless and with `--mute-audio` (configured in `C:/Users/Admin/.codex/playwright-mcp.json`) so game audio never plays through desktop speakers.
- Test desktop viewport (`1280x800`) as primary and spot-check mobile viewport (`390x844`) for layout overlap, clipped controls, and readability.

## Human Simulation (Blind New-Player Protocol)
When asked to perform a blind first-time player playtest:
1. **No Source Peeking:** Do NOT inspect source code (`js/`, `data/`, `index.html`, or `tools/`) to learn controls, mechanics, upgrades, or boss solutions.
2. **Realistic Inputs:** Interact using realistic keyboard inputs (`WASD` / Arrow keys, `Space`, `Enter`, `Escape`, number keys if discovered) and mouse clicks.
3. **Human Pacing:** Pause briefly (300–1200 ms) between actions to simulate human reaction time and confirm visual/HUD feedback before acting again.
4. **Full First-Time Journey:**
   - Title / landing screen -> Guest entry
   - Champion & Plane selection
   - Pre-plane interactive demo (if presented)
   - First run combat, movement, dodging, and objectives
   - World chests / relics (if reached)
   - Level-up upgrade tree navigation and choice clarity
   - Bestiary 1v1 boss practice arena (on builds that include it): try multiple bosses across different planes without prior knowledge of their mechanics, judging telegraph readability and fairness purely from visuals and on-screen cues
   - Game over / run summary flow
5. **Visual Inspection:** Capture screenshots after every major state change (title screen, demo, active combat/HUD, chest/relic screen, level-up upgrade tree, boss intro & combat, game over, mobile spot-check) and visually inspect them for UI overlap, text legibility, contrast, playfield obstruction, or stuck states.

## Reporting Format
Log all findings in strict severity order:
- **P0 Blocker:** Crashes, soft-locks, unplayable controls, console/page errors that break progression.
- **P1 High:** Severe onboarding confusion, unreadable critical HUD/telegraphs, unresponsive inputs, major UI overlap blocking gameplay.
- **P2 Medium:** Moderate clarity friction, awkward upgrade tree or menu navigation, minor visual/layout issues, mobile clipping.
- **P3 Polish:** Small visual blemishes, copy tweaks, subtle pacing or feedback improvements.

For each finding include: exact reproduction steps, what a new player expected vs. observed, and the corresponding screenshot filename.

## Repository Guardrails
- **Protected License/Credit/Font Files:** Never modify the 43 protected files (`README.md`, `LICENSE`, `NOTICE`, `THIRD_PARTY/`, OFL font notices in `assets/fonts/`, `CREDITS.md`).
- **Verification:** Before committing code changes, run `npm run build:data`, `npm run check:data`, `npm run check:originality`, and `npm test`.
- **Production Safety:** Never push to or deploy over live production (`playmanatide.com` / branch `manatide`).
