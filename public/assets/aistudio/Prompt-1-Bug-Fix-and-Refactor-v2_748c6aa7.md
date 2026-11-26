# Prompt 1 — Bug fixes and focused refactor (newer archive)

```text
Continue the existing “Grandmaster Circuit — AI Chess Universe” project from the supplied source archive. Preserve the current React, TypeScript, Vite, local chess engine, worker, IndexedDB/localStorage persistence, PWA, and visual direction wherever they work. The user is the commissioner and spectator; AI players and AI clubs play. Do not replace the project with a new app or add a required hosted AI/API/account.

Before editing, inspect the current files and confirm each issue below against the code. Keep valid existing behavior. Work in small, reviewable batches. After each batch, run the relevant tests, then run the full test suite, TypeScript check, and production build. Do not hide failures or weaken tests to make them pass. Report what changed, what passed, and what remains unverified.

P0 — Fix real club-season and finance defects
1. Repair contract countdowns. `src/simulation/teams.ts` only resolves contracts already at `seasonsRemaining === 0`; the season cycle does not decrement positive values. Decrement active contracts once per season, with an explicit rule for whether a 1-year contract expires at the end of that season. Renew eligible contracts or release the player to free agency consistently. Do not decrement a just-created contract twice in its signing season.
2. Make money fields honest and consistent. The current transfer signing fee is stored as annual salary, the destination is charged, the seller is not credited, regular annual wages are not charged, and a renewal bonus is charged only at expiry. Separate transfer fee, annual wage, signing bonus, revenue, and expenses (or simplify and rename the UI fields if a full economy is intentionally out of scope). Document and enforce budget rules; prevent negative or duplicated charges; add a transaction ledger.
3. Add regression tests for a contract across several season advances: year count changes exactly once, a renewal charges once, an ineligible contract expires into free agency, a retired player is handled, and transfer/release updates both club rosters, captain, budget, role, and contract consistently.

P0 — Make club autonomy real and safe
4. Add per-club autonomy settings: Commissioner Managed, Approve Club Proposals, and Fully Autonomous. In managed mode do not silently replace the commissioner’s lineup/captain decisions. In approval mode show proposals before applying them. In autonomous mode execute legal decisions and publish a concise reason in a club transaction/news ledger. The commissioner remains the organizer, never a player.
5. Build rules-based club decisions for transfers and free agents, renewals/releases, captain assignment, board order and reserves, scouting, academy prospects, coach focus, and season goals. Clubs may negotiate transfers with other clubs as well as sign free agents. Use the existing coach philosophy/aggression data where relevant; do not leave fields that appear to control behavior as text-only advice.
6. Enforce invariants on every decision: no player belongs to two clubs; no transfer duplicates a roster entry; no club overspends or exceeds roster/lineup limits; board assignments are unique; only an active club member can be captain; captain changes update player roles; expiring contracts, transfer fees, wages, and budget balances resolve once; unavailable/retired players cannot be recruited. Make all decisions deterministic from the saved world seed/state where practical so offline saves replay consistently.
7. Add tests for two clubs competing for one player, a transfer accepted/rejected by both budgets, club-to-club seller proceeds, a club already at roster capacity, short roster recruitment, captain departure and replacement, autonomy-mode behavior, and commissioner override/undo.

P1 — Correct data and operation paths
8. Update README setup instructions. It currently says to configure `GEMINI_API_KEY` and frames this as an AI Studio app, while the current source has a local chess engine and no Gemini client. Remove unused dependencies such as `@google/genai`, `express`, and `dotenv` only after confirming the build and PWA do not depend on them. Document local install/run, offline behavior, saves/backups, and known limitations.
9. Keep tournament, live-match, H2H, rating, PGN, and save records truthful. Preserve the newer implementation for real double elimination/reset, withdrawal walkovers, team H2H, PGN validation, live recovery, IndexedDB/localStorage recovery, and safety-cap exclusion. Add regressions only where a concrete gap is found; do not reintroduce earlier defects.
10. Check every visible control against its label, loading/empty/error states, and keyboard/screen-reader semantics. Audit all screens and responsive breakpoints. Treat build success as different from browser verification; report device/browser checks that were actually performed.

P1 — Performance and offline reliability
11. The production build currently emits a ~664 kB main JS chunk (~180 kB gzip) and warns above the 500 kB threshold. Split rarely used routes/modals where appropriate, inspect actual imports, and test cold startup and navigation. Keep chess-engine worker behavior and offline asset caching intact.
12. Use configured concurrency/performance mode and selected AI thinking budget consistently; batch simulation must remain responsive on slower phones and allow pause/cancel/resume without losing completed games. Test worker-unavailable fallback.
13. Migrate the `__dirname` use in `vite.config.ts` to a Vite-supported ESM path pattern while preserving its asset-copy and PWA behavior. Remove generated `dist`/`dev-dist` artifacts from source control/archive unless intentionally required.

QUALITY GATES
- Add/adjust tests for every corrected rule and user-visible transaction.
- Run `npm run lint`, `npm test`, and `npm run build`; state exact pass/fail counts.
- Test save/load recovery, new install, offline reload, and service-worker update in a real browser when available. If browser/device verification cannot be performed, say so plainly.
- Verify no network/API key is required for game play, club decisions, persistence, settings, sound, or help.
- Preserve working features and architecture. Do not invent completed screens or report verification that was not performed.
```
