# Theater Auto camera

Open a recording in Theater and switch **Auto camera** on to follow active participants automatically. It starts off for every recording. The existing **Follow** label identifies the selected participant; no extra gameplay HUD is added.

The selector considers recorded health changes, kills, score changes, objective carrying, reviving and nearby opponents. It prefers participants who are not downed and excludes dead or benched soldiers. A minimum four-second shot and a score margin reduce unnecessary cuts. An invalid target can be replaced sooner. Proximity does not include a line-of-sight test. This is a bounded heuristic, not a cinematic camera system or a guarantee that every important moment will be shown.

Auto camera preserves a first-person or third-person choice. Enabling it from free camera returns to first person. A third-person subject change snaps to the new shoulder position on its first draw, then resumes normal follow smoothing. Selecting a participant, cycling the follow target, choosing a camera mode, entering Photo mode or playing the final kill turns it off. Pausing or opening the Players roster suspends selection without consuming replay time. Closing the roster without choosing a player resumes the previous setting. Seeking clears accumulated activity so events from the old position cannot influence the destination. Opening another recording or leaving Theater clears the setting.

## Playback boundaries

Selection reads only the current and previously observed replay states. Local and native input recordings supply un-interpolated simulation snapshots; presentation captures supply their stored frames in order. Replay ticks control evaluation and shot duration. There are no wall-clock timers, random choices, future-event scans or gameplay changes. Work is bounded to 64 soldier slots.

Changing display frame rate or playback speed does not skip selector observations. Capture recordings remain limited to their original sampling rate. A seek starts a fresh camera decision at its destination rather than reconstructing the previous camera edit. Names and slot mappings use the existing Theater observer rules in [THEATER-OBSERVER.md](THEATER-OBSERVER.md).

The director is replay-only. It adds no live spectator seats, network camera authority, multi-camera production or Zombies recording. Human editorial and physical-device usability reviews remain separate from automated tests.

## Verification

`test_theater_director.cjs` checks bounded selection, activity decay, stable ties, target eligibility and cut timing. `test_theater_director_browser.py` checks real local/native/captured recordings, playback cadence, pause/seek/manual override, lifecycle cleanup and desktop/touch controls. Current results and screenshots are recorded in `FRONT-END-VERIFICATION.json`.
