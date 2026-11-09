# Weekly challenges

Open **Challenges** from a native-mode lobby, Career or the pause screen, then
choose **Weekly**. Three goals rotate on Monday at local midnight. Each set
contains a combat goal, an objective goal and a participation goal, selected
deterministically from the week’s starting date.

| Group | Possible goal | Local XP |
| --- | --- | --- |
| Combat | 75 kills, 20 headshot kills, 30 assists or 10 frag-grenade kills | 5,000 |
| Objective | 12 Domination captures or 25 confirmed tags | 5,000 |
| Objective | 6 bomb plants/defuses or 4 flag captures | 6,000 |
| Participation | 10 finished matches or 12 killstreak calls | 5,000 |
| Participation | 5 wins | 6,000 |

The picker uses the existing SALVO layout and supports near-complete or original
ordering. Tracking is optional and off by default. Only one daily or weekly goal
can be pinned: selecting a weekly goal replaces the daily pin, and vice versa.
The HUD identifies the selected period. Existing daily progress and saved daily
pins retain their meaning; installing this update does not convert earlier
matches or lifetime totals into weekly progress.

## Progress and rewards

Weekly records use a separate, bounded device-local profile record. During a
native match, the picker and HUD show saved progress plus eligible session
counters. These previews grant no rewards. Wins and finished matches are added
only when the match result is committed. Leaving a match banks eligible combat
and objective progress, but does not count as finishing or winning.

Daily and weekly goals can complete in the same match. Each has an independent
session credit latch, and each goal awards XP only on its first completion in
that period. Weekly awards appear in the existing results breakdown. They use
the existing local XP path, including its credit conversion, level progression
and associated season tokens; the challenge award itself is added after the
existing double-XP calculation. This is separate from signed account rewards.

Practice, training, Theater and Sublevel Five Zombies do not contribute. Zombies
keeps its own run records. There are no new simulation rules, network fields,
gameplay timers or artwork downloads.

## Week and session boundaries

A match captures both its daily and weekly sets at the start. Crossing midnight
or Monday does not move that match’s counters into a new set. A paused reconnect
to the same accepted session retains the captured week and counters. An explicit
new session follows the existing session banking rules. Returning to the menu
loads the current periods and clears expired pins. Daily rollover does not clear
a still-valid weekly pin.

Weeks follow the device’s local calendar, including daylight-saving and year
boundaries. These are local, editable records, not a server-clock competitive
schedule. Cross-device synchronization, multi-tab transactions, challenge history,
server-owned rewards and seasonal event scheduling remain separate work.

## Verification

`test_weekly_challenges.cjs` covers the weekly model, calendar boundaries,
validation, provisional rows and reward deduplication.
`test_weekly_challenges_browser.py` exercises the production UI and native result
paths in standalone and modular browser builds. Evidence is recorded in
`FRONT-END-VERIFICATION.json` and `verification/weekly-challenges/`. Automated
software-rendered checks do not establish human balance or physical-device
performance.
