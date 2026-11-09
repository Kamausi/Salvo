# Zombies run records

Open **Survival → Zombies → Run records**, or **Career → Mode records & match history → This device → Zombies · Sublevel Five**. The existing Career dialog now supports Zombies, with difficulty filters, selectable run details and pages of 20 results. Its controls, typography and colours use the existing SALVO theme; both mobile orientations are supported.

The device keeps the latest 50 runs and lifetime totals for Recruit, Standard and Veteran. Each result records the deployed difficulty, Endless/10/20-round target, active-reload setting, completed rounds, round reached, kills, headshots, total points and active play time. Total points include the starting allowance and are not the player's remaining wallet. Pauses do not count as play time.

Completed sessions, overruns, early exits and restarts are separate outcomes. Clearing a target's final horde completes the session. Dying in round 10 after clearing round 9 records nine completed rounds and round 10 reached. Leaving the results screen cannot create a second result.

Existing per-difficulty personal bests remain visible. They do not contain enough information to reconstruct old runs, so the history and lifetime counters begin with this update. A higher earlier best is labelled **Saved personal best**.

## Runtime boundary

`zombies-records.js` owns the bounded device ledger. `zombies-shell.js` accepts results only from the active sandboxed frame with its deployment token, an announced sequential run number and valid integer counters. Duplicate, old, future and malformed results are rejected. Difficulty/session/reload metadata comes from the options captured at deployment. Camera and sensitivity changes cannot relabel the run.

The child reports an unfinished run before a retry resets its clock and counters. A parent-requested exit reports before disposing the renderer/audio context. Starting the loading screen alone creates no record. Abrupt browser closure or a crashed child can still lose an unfinished run; this is a result ledger, not a save-game or crash-recovery system.

The ledger uses the separate `zombiesCareer` storage key, alongside the retained `zombiesRecords` personal bests. It does not write native-mode records, account XP, credits, ratings or leaderboard results, and sends no result to services. Account Career continues to show server-recorded matches. Zombies is still solo and browser-local; network co-op, authoritative Zombies progression and Theater recording remain separate work.

## Verification

- `node test_zombies_records.cjs`: validated outcomes/counters, bounded history and totals, all difficulty filters, pagination, immutable saves, malformed storage, old-best preservation and ordered single-result sessions.
- `python3 test_zombies_career_browser.py`: both production builds, actual headshot and death paths, round-target completion, pause exclusion, retry, parent exit, new deployment options, persistence, duplicate/foreign results, native-profile isolation and desktop/portrait/landscape layouts. Five lifecycle runs per build are inspected through a test-only child probe; additional generated rows exercise pagination. The account endpoint in this particular test is a GET-only UI fixture.
- `python3 test_career_browser.py`: existing native Career flow against the real local services fixture, including native C++ results, account filtering/pagination and stale-account protection.
- `test_zombies_browser.py` and `test_zombies_offline.py`: existing gameplay, fixed-clock, disposal and offline launch/exit coverage.

Inspection probes and generated test records are not shipped in the game. The native simulation is unchanged; its replay build ID remains `2q5lz7`. Current logs, screenshots and artifact hashes are listed in `FRONT-END-VERIFICATION.json`.
