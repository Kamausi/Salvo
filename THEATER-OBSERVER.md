# Theater observer roster

Open a recording in Theater and choose **Players** to select a recorded participant directly. The roster uses SALVO's existing compact charcoal, ivory and olive controls. It stays closed during normal playback. It is a replay tool, not a live-match spectator service.

Search by name or filter by team and alive status. Rows show health/status, kills, deaths and score at the current recorded moment. Downed survivors count as alive and retain a distinct status label. Recorded soldier slots, including bots, are selectable; inactive benched wave enemies are omitted. Free-for-all recordings disable the team filter and label participants Solo.

Opening the roster pauses the timeline. Closing it or choosing a participant restores the previous playback state. Choosing someone while using free camera returns to first person; an existing first/third-person choice is preserved. Selecting an eliminated participant places the free-camera fallback at their last recorded position until they respawn. Existing camera controls, next-soldier cycling, seeking, final-kill playback and Photo mode remain available.

## Recording identity

Names come from the recording and its current timeline position. Server recordings map the displayed indices back to canonical seats, including the recording's view-slot swap. Name changes are applied in time order and reversed when seeking backwards. A future occupant's name must not appear before that occupant's recorded arrival. Local recordings use their saved player name.

The roster follows recorded seats, not an account across seat changes. Historical recordings without a name-change log can only expose their saved name dictionary. This does not reconstruct missing identity history or distinguish a bot from a disconnected player reliably.

## Boundaries and checks

The roster reads replay presentation data. It does not change simulation state, replay inputs, account progress, network messages or the recording format. Work and list size are bounded by the existing 64-entity limit and validated name-log limits. Keyboard focus, Escape, touch selection and cleanup are checked alongside timeline and checksum preservation.

`test_theater_roster.cjs` covers the pure roster and identity rules. `test_theater_roster_browser.py` exercises the controls in both standalone and modular builds. Existing cadence, appearance, final-kill and Photo mode tests cover integration. Current results and screenshots are recorded in `FRONT-END-VERIFICATION.json`.

Optional Auto camera is described in [THEATER-DIRECTOR.md](THEATER-DIRECTOR.md). Selecting a roster participant disables it; closing the roster without selecting resumes its prior setting. Live spectators, cinematic direction, multi-camera production, observer-only network seats, Zombies recording and physical-device usability testing remain separate work.
