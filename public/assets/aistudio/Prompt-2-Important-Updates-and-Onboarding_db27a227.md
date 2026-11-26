# Prompt 2 — Important Updates, Onboarding, and Healthy Engagement

```text
Continue the existing “Grandmaster Circuit — Offline AI Chess Universe” project. Improve the experience for a new commissioner while preserving the current React/TypeScript/Vite PWA, local engine, offline saves, game history, and visual style. The user is the organizer and spectator; AI players and teams play the chess. Do not add a human-vs-AI player path unless it is a clearly separate optional mode.

PRODUCT GOAL
Make the game easy to understand in its first few minutes and rewarding to revisit over many seasons. Create healthy engagement through meaningful choices, visible cause-and-effect, evolving rivalries, and satisfying season stories. Do not use manipulative retention mechanics: no login streak penalties, FOMO timers, forced daily tasks, fake scarcity, endless notification loops, or pressure to keep playing. Every simulation can be paused, skipped, or fast-forwarded; the commissioner can stop and resume without losing completed results.

BUILD IN PRIORITY ORDER

P0 — Make the first session understandable
1. Add a welcoming commissioner start screen with three plain-language choices:
   - Watch a ready-made exhibition world.
   - Start a guided world with a recommended tournament.
   - Customize a new world.
   Explain that the player is the commissioner and the AIs play both sides.
2. Add a short, skippable first-run guide: create/choose a world → choose a tournament → watch or fast-forward matches → review standings → advance the season. Keep each step optional and let the user reopen help later.
3. Replace unexplained chess and management jargon with brief definitions and examples. Explain Swiss, Round Robin, Knockout, team board points, Elo/Glicko, byes, withdrawals, tiebreaks, season advancement, and rivalries at the point where the user encounters each term. Use progressive disclosure; keep advanced settings available without showing every rule at once.
4. Give the dashboard one clear next action, such as “Watch round,” “Simulate round,” “Review results,” or “Set up next season.” State why the action is available and what it will change. Distinguish live, pending, completed, and archived events visually and in accessible text.
5. Make every visible control do what its label says. If a control is unavailable, explain the condition and show a route to enable it. Confirm irreversible-looking actions such as deleting a world/tournament and provide an undo or recovery path where feasible.

P1 — Create a satisfying commissioner loop
6. Build an optional season rhythm around anticipation, competition, results, and reflection:
   - Before a round: concise matchup previews, stakes, form, and relevant rivalry context.
   - During a round: watch selected boards, switch boards, pause, speed up, or simulate the remaining games.
   - After a round: clean results summary, standings movement, upsets, tiebreak impact, rating changes, and new records.
   - At season end: awards, champions, team results, career milestones, rivalry changes, promotions/relegations if they are truly implemented, and clear next-season choices.
   Keep recaps short by default and expandable for detailed analysis.
7. Let the commissioner curate tournaments: choose participants, format, time control, round count where relevant, board count for team events, seed policy, tiebreak order, and color-balance rules. Show a preview of the exact field and schedule before starting. Prevent unsupported combinations instead of silently ignoring settings.
8. Make team identity matter in the actual competition. Provide lineups and substitutes with clear board order, coach strategy, strengths, player availability, chemistry, and team goals. If salary/contracts/loyalty appear in the UI, implement their actual consequences or remove them. Explain roster validation and incomplete lineup behavior.
9. Make AI adaptation understandable and fair. Offer distinct strength and behavior settings, then explain visible changes using evidence from games: opening preparation, tactical risk, endgame choices, clock use, opponent tendencies, and training. Never claim an AI learned something unless its stored memory changes future play. Keep personalities distinct but calibrated so ratings and tournament results remain meaningful.
10. Give rivalries a factual story layer. Show accurate head-to-head scores, decisive games, finals, color records, recent form, and verified turning points. Generate short narrative summaries only from recorded facts; label predictions as predictions. Let the commissioner pin favorite rivalries and follow a pair through the season.
11. Add optional commissioner objectives that reward exploration rather than time spent: host a first tournament, run a team match, review a rivalry, train a prospect, or complete a season. Objectives are skippable, have no expiry penalty, and never block normal play.

P2 — Improve clarity, accessibility, and presentation
12. Make the app comfortable on small phones, tablets, and desktops. Use thumb-friendly controls, readable board sizing, clear board focus, and layouts that do not require horizontal scrolling. Show the same board-size setting everywhere a board is displayed. Test portrait and landscape layouts.
13. Make accessibility settings complete and real: Full/Reduced/Off motion, high contrast with verified text and control contrast, text sizing, keyboard navigation, visible focus, screen-reader announcements for game/status updates, and dialogs that manage focus and close with Escape. Respect the operating system’s reduced-motion preference.
14. Ensure sound/music controls work offline and immediately reflect mute, volume, and music toggles. Provide a quiet mode and avoid surprise playback. If ambient music uses synthesized audio, describe that plainly.
15. Give board themes and piece sets distinct, accurately named previews. A “piece set” should visibly change the piece design, not only its color palette. Keep coordinate labels, last-move markers, legal-move targets, and captured pieces legible in every theme.
16. Add compact explanations and examples for ratings, rating uncertainty, career peaks, streaks, upsets, and team points. Separate verified results from estimates and unknown imported metadata. Provide exportable PGN/world backups without requiring an account or network access.

OFFLINE AND PRIVACY REQUIREMENTS
- Keep tournament simulation, AI moves, audio, settings, world saves, records, and help content local and usable offline after first install/load.
- Do not require Gemini or another hosted AI API, login, analytics, or account service.
- Show clear online/offline and save status. If a save cannot be persisted, tell the commissioner before they leave or reset the world.
- Test service-worker installation, updates, offline reload, and local save recovery.

HEALTHY ENGAGEMENT RULES
- Optimize for memorable events and satisfying stopping points, not session length.
- No punishing streak loss, daily deadlines, deceptive alerts, or unrequested sound/animation.
- Keep notifications off by default unless a user opts in; do not add analytics without an explicit product/privacy decision.
- Let users pause, save, close, and return later with their tournament state intact.
- Use accurate language: do not label a format, statistic, feature, or AI behavior as implemented unless it is implemented and tested.

DELIVERY PROCESS
Implement one priority phase at a time. Start by mapping each requested experience to the existing screen and data model. Keep code changes focused, preserve working features, and add tests for new tournament rules, ratings, imports, persistence, and user flows. After each phase, run lint, the test suite, and a production build; then verify desktop, tablet, and phone layouts, keyboard access, offline launch, and local save recovery. Report what changed, what was verified, and what remains. Do not claim a visual, device, or offline test that you did not perform.
```
