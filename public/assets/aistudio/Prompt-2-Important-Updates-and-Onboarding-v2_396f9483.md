# Prompt 2 — Important updates and healthy engagement (newer archive)

```text
Continue the existing “Grandmaster Circuit — AI Chess Universe.” Build on its local React/TypeScript/Vite PWA, chess engine and worker, saved worlds, tournaments, team championships, adaptations, careers, rivalries, archives, help/glossary, audio, and settings. Preserve working features and existing architecture. The user is the commissioner and spectator; AI players and AI clubs play every game. Do not add a required online service, API key, login, or human-vs-AI player mode.

PRODUCT GOAL
Make the first five minutes obvious, then create a deep offline chess world whose teams and players evolve between seasons. Keep engagement healthy: memorable matchups, clear choices, satisfying recaps, and optional goals. No streak penalties, FOMO timers, forced daily tasks, fake scarcity, manipulative notifications, or pressure to keep playing. Let the commissioner pause, save, leave, and return whenever they choose.

BUILD IN PRIORITY ORDER

P0 — Autonomous clubs (the core next update)
1. Make every club an autonomous organization, not just a roster panel. Give each club a stable identity, priorities, budget, coach philosophy, transfer aggression, youth policy, and goals. Advance clubs when the commissioner advances the season; explain that timing clearly.
2. Give the commissioner three simple controls per club: Commissioner Managed (club suggests, commissioner decides), Approve Proposals (approve/reject a batch), and Fully Autonomous (club executes within the chosen rules). Include pause, veto, undo where feasible, budget caps, transfer restrictions, squad limits, and a global autonomy setting. Never silently overwrite a manually locked lineup or captain.
3. Let clubs independently make and explain meaningful decisions:
   - scout and sign free agents;
   - make transfer offers to other clubs, respond to bids, negotiate fee/contract terms, and sell players when the club’s policy supports it;
   - renew, renegotiate, loan, release, or decline expiring contracts;
   - manage real transfer fees, wages, bonuses, sponsorship/prize income, and operating costs with a visible balanced budget;
   - appoint or replace captains based on clear leadership, form, tenure, chemistry, and club philosophy factors;
   - set the four-board lineup, board order, substitutes, and match strategy using availability, ratings, form, color comfort, player style, opponent, and chemistry;
   - scout prospects, promote academy players, choose training priorities, and balance immediate results with long-term development;
   - set seasonal goals (promotion, title challenge, youth development, budget stability, rivalry win) and change plans when results demand it.
4. Make outcomes fair, understandable, and deterministic offline. Prevent duplicate ownership, illegal lineups, impossible contracts, negative budgets, and double-spending. Show a short “why this happened” note for each important move and preserve a searchable transfer/club history. Keep player ratings and results meaningful; don’t make chemistry or captaincy a secret overpowering bonus.
5. Give the commissioner a “Club World” summary: transfer window, club budgets, outstanding bids, expiring deals, captain/lineup changes, injuries only if injury rules are fully implemented, standings, club goals, and news. Clearly mark proposals, completed decisions, and commissioner overrides. Avoid fake activity when nothing changed.

P0 — Onboarding and first session
6. Start with a clear commissioner welcome: “You organize; the AIs play.” Offer Watch a ready-made world, Guided first season, or Customize a world. Let the user skip and reopen the guide.
7. Guide one short loop: select world → choose event → watch or simulate AI games → review standings/rivalries → review club moves → advance season. Put one clear next action on the Dashboard, say why it is available, and preview what it will change.
8. Explain tournament formats, Elo/Glicko, byes, board points, contracts, budgets, club autonomy, captaincy, and tiebreaks where they appear. Use concise examples and progressive disclosure; keep advanced options available.

P1 — Build a memorable, understandable chess universe
9. Before games, show stakes, form, key rivalry history, team lineup, and what a result could change. During games, let the commissioner watch selected boards, change boards, pause, alter speed, or simulate the remaining event. Afterward, summarize scores, standings movement, upsets, rating changes, rivalries, club consequences, and records. At season end, show awards, champions, team table, promotions only if implemented, transfers, contract decisions, academy graduates, and next-season options.
10. Make rivalry stories factual and evolving: verified H2H scores, decisive games, finals, color records, streaks, recent form, and rematch stakes. Distinguish recorded facts from forecasts and generated commentary. Never invent historical significance or assign an important victory to a draw.
11. Make AI adaptation visible and honest. Distinguish skill strength from playing style. Show evidence that stored opponent memory, training, or openings changed later play. Explain rating uncertainty and avoid claiming learning when only a profile label changed.
12. Make every visible button work as labeled. Explain unavailable actions, invalid roster/event settings, and save failures in plain language. Preview destructive actions and offer recovery where practical. Clearly label incomplete mechanics rather than presenting them as finished simulation.

P1 — Signature identity, deeper careers, and real club stories
13. Add signature board and piece identity. Let each player and club select or customize a board surface/theme and a distinct piece set, including their own recognizable pawn design. During a match, use the home/host player’s or club’s board surface for the shared board, while White’s pieces use White’s player/club piece set and Black’s pieces use Black’s set. Keep both sides’ pawns visually distinct and readable. Define a deterministic home-side rule for neutral events and show the selected designs in the matchup preview. Include clear previews, accessible contrast, coordinates, last-move/legal-move markers, color-blind-safe options, and a simple reset-to-default. Customization must work offline and be saved per player/club without changing chess rules.
14. Give players and clubs polished identity cards with small, consistent icons and a restrained information hierarchy. Player cards can show avatar/flag, rating and rating trend, style, form, intelligence profile, team/contract, key career facts, and signature set. Club cards can show crest/colors, philosophy, coach, captain, budget health, league position, goals, roster strength, and signature board/pieces. Let users expand for detail; avoid cramming every number onto the card.
15. Model “intelligence” as visible, understandable capabilities rather than a mysterious single score. Show relevant dimensions such as tactical calculation, positional judgment, opening preparation, endgame skill, clock management, adaptability, memory confidence, teamwork, and leadership only when those values exist and affect play. Explain the evidence behind a rating and how it changes. Separate chess strength from personality/style; never claim a player learned an opponent unless stored experience actually changes later decisions.
16. Deepen careers with factual biographies and season-by-season histories: origins/background, style, development, team moves, coaches, major games, rivalries, awards, rating milestones, records, and retirement/Hall of Fame status. Keep generated biography text grounded in saved events and label any fictional flavor as narrative. Add a readable career timeline and filters; do not fabricate dates, achievements, or causes.
17. Make rivalries and grudges develop from actual events. Track accurate H2H results, score with draws, colors, tournament/final meetings, decisive games, streaks, rematches, teammate/club context, and relevant incidents such as a final loss, transfer between rivals, or repeated close games. Let grudges/respect affect only defined, modest behavior (for example preparation priority or narrative tone) and never distort chess rules, ratings, or results. Explain the recorded event behind each rivalry milestone; distinguish facts from AI-generated commentary and predictions. Allow rivalries to cool naturally and avoid assigning a grudge without evidence.
18. Add accurate trophy cabinets and Hall of Fame records for players and clubs. Store trophy name, event/season, winner/runner-up, team/player scope, and source tournament result. Define induction criteria visibly and make them consistent, reviewable, and persistent across seasons. Do not grant decorative trophies as if they were official tournament wins.

P1 — A complete but uncluttered settings and visual system
19. Rework Settings into a modern, organized control center with all important settings: theme/light-dark, text size, contrast, motion, board and piece sets, custom board colors, coordinates/highlights, sound/music/mute/volumes, simulation speed, AI strength/think time, concurrency/performance mode, language if supported, privacy/offline/save/export options, onboarding/help reset, and notification/quiet mode. Group related options, provide short descriptions and previews, sensible defaults, search or categories if needed, and a clear reset. Show advanced choices progressively so the first screen stays simple.
20. Keep screens minimal and calm without hiding core information. Use clear spacing, a modern readable font system, consistent type scale, restrained colors, compact icons, and strong contrast. Prioritize the match, result, next action, and essential context; move secondary stats into expandable details. Avoid dashboards full of cards, repeated labels, decorative metrics, or dense tables. Make the same hierarchy work on phone, tablet, and desktop.

P1 — Healthy progression and replay value
21. Add optional, non-expiring commissioner goals: stage a club rivalry, develop an academy player, complete a tournament, review a season, or build a balanced division. Reward with cosmetic trophies, archive moments, or world history only; never block play or punish inactivity.
22. Add multi-season club stories with promotion/relegation only after the league rules, schedule, finances, and records are implemented consistently. Add cup and league calendars, scouting reports, academy graduates, coach changes, transfer rumors clearly labeled as rumors, and season records from actual game data.
23. Allow commissioners to choose recap detail and notification level. Notifications are off by default. Add quiet mode and satisfying stop points after a round/season.

P2 — Device, accessibility, and presentation
24. Test phone portrait/landscape, tablet, and desktop. Keep boards and touch targets usable without horizontal scrolling. Apply board-size settings consistently across every board.
25. Verify keyboard navigation, focus visibility, screen-reader labels/status announcements, dialog focus and Escape handling, text sizing, high contrast, and reduced-motion preference. Avoid relying on color alone for chess results or standings.
26. Keep player/club signature board themes and piece sets meaningfully distinct; label previews accurately. Keep coordinates, last move, legal targets, pawn identity, and piece contrast clear in every pairing of board and set.
27. Keep music/SFX local, optional, muted by default unless user enables them, and controlled by separate immediate volume/mute settings. Make animations adjustable and avoid surprise audio.
28. Improve first-load performance and offline reliability. The current production bundle warns with a ~664 kB main JS chunk; split screens only where it helps. Confirm offline install, reload, update, and save recovery on actual supported browsers and devices.

OFFLINE AND DATA RULES
- Tournament play, club decisions, engine, help, settings, audio, records, and saves work without internet after install.
- No required Gemini/API key, login, analytics, or account. Remove obsolete setup instructions that imply otherwise.
- Keep full career, H2H, team, tournament, and rating history derived from recorded results. Imported records retain honest unknown metadata.
- Ensure biography facts, trophies, Hall of Fame entries, rivalry/grudge events, transfer history, and personal career statistics are derived from persistent records, with clear provenance and no duplicates.
- Save each player's/club's identity customization and the match's chosen home-board/side-piece-set combination in versioned local data; older saves migrate safely and retain their existing defaults.
- Make local backup/export and restore discoverable. Show save status and explain recovery if a save fails.
- Store club autonomy settings, pending proposals, transaction history, contract counts, and budgets in versioned local saves with safe migration from older worlds.

ACCEPTANCE
- Add tests for club bidding, transfers, budget accounting, captaincy, lineup decisions, contract renewal/expiry, autonomy settings, override behavior, and migration of existing saves.
- Add tests that a match selects the correct home board and both sides' piece sets, that piece/board customization persists, that H2H/career statistics and trophies match source game records, and that rivalry milestones/grudges have a recorded cause.
- Test deterministic simulation from the same world seed/state; test that clubs cannot duplicate players or exceed budget/roster limits.
- Run lint, full tests, production build, offline reload/save recovery, and real phone/tablet/browser checks where available. Report exact results and any unverified parts.
- Keep the update staged and understandable. Implement complete, explainable systems before adding more decorative panels. Preserve all working parts of the existing game.
```
