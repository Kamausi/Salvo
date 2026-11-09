# Practice progression isolation

Offline Practice and Guided Training do not add combat statistics, weapon mastery,
ADS kills, camos, attachment levels or calling-card progress. Active double-XP
time is held while practising. Existing XP, credits, season-token, challenge and
offline match-record exclusions remain in effect.

The session records its practice status when it starts. Changing a menu rule
while that session is running, or restoring the previous settings when leaving
training, cannot turn practice events into earned progression. Fresh sessions
clear partial objective rewards, medal/mastery chain state and the previous
results reward panel; reconnecting to
the same online session keeps its existing session state.

Practice still runs the same simulation, scoreboard, hits, time-to-kill readout
and guided steps. Completing every training step still saves tutorial completion;
skipping remains distinct from completion. Exiting restores the previous match
settings. Calendar rollover may initialize the current daily/weekly set, and
explicit settings changes still save normally.

Starting a new simulation also restores the local player’s output view after
Theater; server replays explicitly select their recorded participant afterward.
This keeps new-match HUD, input feedback and event attribution aligned.

Existing saved totals are preserved. Older practice contributions cannot be
reliably separated from ordinary matches, so this update does not subtract or
reset them. Ordinary match progression remains device-local where it already
was; no account reward authority, native rules or network protocol changes are
introduced.

Verification uses real WASM combat and objective events, elapsed browser frames,
saved-profile comparisons, training lifecycle checks and ordinary-match positive
controls in `test_practice_progression_browser.py`. Reports are in
`verification/practice-progression/` and `FRONT-END-VERIFICATION.json`. Native
simulation and service binaries are hash-checked against the previous release;
this browser-side fix does not require a native rebuild.
