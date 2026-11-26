# Prompt 1 — Bug Fixes, Data Integrity, and Refactor

```text
You are continuing an existing project named “Grandmaster Circuit — Offline AI Chess Universe.” Work in the supplied project; do not replace it with a new scaffold. Inspect the current source and changes first. The audit below identifies concrete paths to verify, not permission to assume every finding is still present.

PRODUCT INTENT
The user is the commissioner, not a chess player. AI players and teams compete autonomously in tournaments and seasons. The commissioner creates or manages worlds, players, teams, events, settings, and records. The game should work offline after install/load, support phones/tablets/desktop, and keep career, tournament, and head-to-head records factual.

PRESERVE THE EXISTING WORKING FOUNDATION
Keep the React + TypeScript + Vite PWA, local chess.js integration, custom local chess engine, worker path, current screens, local saves, themes, synthesized audio, and current visual identity where sensible. Do not add a network AI dependency or require API credentials. The current project already includes repairs for localStorage save fallback, active-live pairing preservation, worker timeout fallback, PGN attribution/FEN handling, semifinal detection, keyboard board controls, motion settings, sound resume, and the Vite/esbuild mismatch. Inspect those changes and preserve them; add regression coverage so they do not regress.

WORK IN REVIEWABLE BATCHES
Before each batch, name the exact files and behavior you will change. After each batch, run the relevant checks, report results, and keep unrelated UI untouched. Do not claim a fix unless the code path and a regression check demonstrate it.

P0 — Protect games, scores, and saves
1. Recheck IndexedDB and localStorage behavior in `src/storage/db.ts`. Test normal IndexedDB, IndexedDB unavailable, localStorage unavailable/quota errors, corrupt JSON, save-slot listing, delete, world switching, backup recovery, and reload. A save operation must report failure instead of silently appearing durable when both stores fail. Do not lose a localStorage fallback when IndexedDB later becomes available.
2. Recheck all live-match transitions in `src/context/UniverseContext.tsx`: Pending → Live → Paused/Active → Finished; add a board without dropping another; respect max concurrency; recover an orphaned Live pairing; do not let batch simulation race an active pairing; do not duplicate a game or apply ratings twice; complete empty/bye-only rounds safely. Test resume, pause, speed changes, and world reload.
3. Replace the current “Safety Limit Draw” score treatment with an explicit system-safety result that cannot masquerade as a chess-rule draw. A capped game must be clearly identified and excluded from official tournament points, Elo/Glicko updates, career totals, and rivalry totals unless the commissioner explicitly chooses a documented adjudication rule. Never call a position dead unless the chess rules establish it.
4. Harden imported PGN records in `src/engine/arbiter.ts` and `src/context/UniverseContext.tsx`. Keep strict player matching or provide a deliberate “create/link external player” flow; never silently attach an outside name to the first roster entries. Honor SetUp/FEN, verify legal SAN replay, reconcile result and terminal board position, map termination only when supported, parse date/rating/time control/clocks when present, and preserve unknown values as unknown. Do not assign the current season, current ratings, invented clocks, invented duration, current team affiliation, or standard time control to a historical game without a visible reason. Make custom-position openings explicit. Test malformed PGN, missing headers, external players, nonstandard FEN, resignations, agreements, contradictory results, and archive replay.
5. Ensure all tournament formats shown in the UI match the rules actually generated. In particular, implement a genuine Double Elimination tournament with distinct winners/losers brackets, two-loss elimination, a grand final, and reset final when the undefeated finalist loses. If a format cannot be implemented now, remove/disable it and explain that clearly instead of simulating another format under its name.

P1 — Make tournaments and statistics truthful
6. Make withdrawals affect future pairings. Define what happens to Pending pairings and a player already in a Live pairing; preserve completed games and assign any walkover/forfeit transparently. Add tests for Swiss, round robin, knockout, team events, and withdrawal in mid-round.
7. Fix team scoring in `src/simulation/tournaments.ts`. Team head-to-head must use team-match outcomes, not compare team IDs with player IDs. Validate roster size/board count before event start; support a clear short-lineup rule, or reject invalid rosters. Do not mark an empty schedule as a completed round without advancing or reporting why.
8. Make batch tournament simulation non-blocking on mobile. Move full-game simulation into a worker or use bounded, cancellable chunks. Show genuine progress, allow pause/cancel, preserve completed games on cancellation, and prevent concurrent actions from corrupting world state. Respect the saved `performanceMode`, `aiThinkingTimeMs`, strength scale, and relevant resource settings; do not hard-code battery-saver in batch mode.
9. Fix factual career/H2H summaries in `src/simulation/universe.ts`: select an “important victory” only from a verified decisive win by one of the two players; use accurate final flags; sort timelines and label them consistently; exclude or mark imported/uncertain records where appropriate. Ensure old saved semifinal flags are migrated or corrected safely.
10. Fix rating bookkeeping in `src/simulation/adaptation.ts`: every rating adjustment updates the corresponding peak and history, with a source/reason and timestamp. Training, season drift, matches, transfers, and retirement must not make current ratings disagree with peaks, charts, or ranking history.
11. Audit `LocalChessEngine`’s transposition table in `src/engine/chessEngine.ts`. Its cached scores must not leak between different player search profiles. Include the evaluation profile and draw-state requirements in the cache key or otherwise isolate the cache. Test identical positions searched under contrasting AI profiles.

P2 — Make the controls honest and accessible
12. Audit every tournament form field and format alias. Apply or remove UI for seed mode, participant selection, tiebreak order, color balance, draws, disqualification, board count, rounds, and stage settings. A displayed control must change the corresponding rule and saved tournament data.
13. Make `preferredColor` affect AI strategy in a documented, bounded way or remove the option. Verify each AI attribute/profile field either changes play or is not shown as a functional attribute. Explain that the built-in engine is local/custom and expose its strength limits honestly.
14. Apply board size consistently where a board appears. Distinguish actual piece designs from color palettes, or implement the advertised geometries. Keep all settings persistent and visible in context.
15. Complete accessibility: formal chessboard grid semantics, single tab stop plus arrow movement, descriptive square/piece labels, keyboard operability for all actions, focus-managed modals/menus, Escape and focus-return behavior, visible focus states, and verified high-contrast ratios. Respect Full/Reduced/Off motion and screen-reader labels for status updates.
16. Confirm the install prompt is one-shot-safe; verify offline service-worker install/update behavior and stale-cache recovery. Avoid claiming “offline active” unless required assets and saves truly work offline.

REGRESSION AND ACCEPTANCE CHECKS
- Add focused tests for every repaired rule path; do not rely only on broad snapshot tests.
- `npm run lint`, `npm test`, and `npm run build` must all pass with the project’s documented commands. Keep npm and Bun manifests/lockfiles synchronized.
- Test the production PWA in a browser: fresh install, first online load, reload offline, create/save/reload a world, recover a save, run and pause AI games, export/import PGN, and update the service worker.
- Check phone, tablet, and desktop widths; keyboard only; screen reader labels; reduced motion; high contrast; sound mute/unmute; and no-overflow board layout.
- Keep AI game history deterministic under a saved seed where the UI promises reproducibility. Verify legal moves and prevent duplicate result/rating commits.

At the end, report exact changes, paths, migration needs, checks and results, and remaining limitations. Do not describe untested functionality as verified.
```
