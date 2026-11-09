# Daily challenges

SALVO's three daily challenges can be viewed under **Challenges → Daily** from
the lobby, Career and the native match pause screen. Choose **Track** to show one compact objective on the
HUD, choose another to replace it, or stop tracking to hide it. Nothing is pinned
by default. The single pin is shared with the Weekly view: selecting either
period replaces the other period's pin. See WEEKLY-CHALLENGES.md. The picker works
on desktop and touch layouts, including screens
where the lobby's right column is hidden. On a controller, press **X** while
paused to open it; use the D-pad/stick and **A** to select, and **B** or **Start**
to return to pause. Closing the picker does not resume gameplay.

Short touch screens use a compact left status column while a goal is pinned so
it fits alongside health and ammunition. The picker keeps the full objective
text and scrolls on short screens.

Unfinished challenges are ordered by completion fraction, with completed rows
last and stable ties. This adapts the tracked/near-complete challenge pattern
already documented for BO6 Season 2 in
[COMPETITOR-UI-RESEARCH.md](COMPETITOR-UI-RESEARCH.md). It does not add competitor
assets or claim a new inspection of retail menus.

## Progress and rewards

Daily progress, the selected tracker and its rewards belong to this browser's
device-local profile. They are separate from signed account progression and do
not synchronize through the services server. Signing into another account does
not turn these local records into account-owned records.

During a native match, the tracker previews saved progress plus the current
session's eligible counters. Previewing or selecting a challenge never awards
XP or credits. Reaching a target before the result is committed is pending
progress, not a second reward. Wins and completed matches count only when the
actual result is committed. The existing quit policy remains: eligible combat
and objective progress counts, but quitting does not count as a finished match
or a win. Committing the same session again cannot award a second completion.

Practice/training, Theater and the isolated Sublevel Five Zombies runtime do not
contribute to these native-match dailies. Zombies retains its separate run
records. This feature adds no gameplay timers, simulation rules or packet fields.

## Day and connection boundaries

A match uses the daily set from its start. Crossing local midnight does not move
that match's kills or objectives into a different set. After leaving the match,
the lobby loads the current day and clears an expired pin. Dates follow the
device's local clock; these are not server-timed competitive challenges.

An online session is associated with the server address, match identity,
connection attempt, assigned player slot and accepted resume token. Retrying that same active session
preserves counters and the daily set, including when the player had paused. An
explicit new connection, different server/match or changed slot banks eligible
old progress once and starts a new session. This boundary protects the existing
session counters as well as the tracker; it does not introduce cross-device
challenge persistence.

## Verification and limits

`test_daily_challenges.cjs` checks the bounded challenge model;
`test_daily_challenges_browser.py` exercises production UI, reward and lifecycle
paths in standalone and modular browser builds. Current test evidence and
desktop/mobile screenshots are recorded in `FRONT-END-VERIFICATION.json` and
`verification/daily-challenges/`.

These are local, editable browser records. Multi-tab storage transactions,
server-verified daily rewards, challenge history and seasonal event scheduling
remain separate work. Device-local weekly goals are documented in
WEEKLY-CHALLENGES.md. Browser software-rendering screenshots
do not establish physical-device performance or human usability.
