# Controller navigation in menu dialogs

Standard-mapping controllers can navigate the existing Career records,
leaderboard, Friends, direct messages, party chat, public server browser,
account recovery, shared-replay and saved-class comparison dialogs.

- Use the **D-pad or left stick** to move focus between available controls.
- Use **left/right** on a selection or slider to adjust it.
- Press **A** to activate the focused button or toggle.
- Press **B or Start** to close the current dialog. Existing cancellation
  handlers still abort requests, clear private state and return focus.

The focus outline uses SALVO's olive accent. Hidden, disabled and inert controls
are excluded. Navigation follows current rows and pages as data changes. Entering
a dialog does not reuse a held button to activate its first control; closing a
child conversation consumes the press before returning to Friends.

These are physical menu controls for Standard, Tactical and Custom layouts. Text
fields can receive focus, but names, chat messages, passwords and replay links
still require keyboard or touch text entry. No virtual keyboard is added, and
moving focus never sends a message or submits a form.

Weapon comparison, HUD layout and challenge pickers retain their specialized
handlers. Live-match, pause and Theater controls remain separate. Viewing Zombies
run records uses Career's menu dialog; Sublevel Five's gameplay controls are not
changed.

The implementation is in `front-end.js`. Browser fixtures exercise the actual
`pollPad` path, dialog actions and cancellation callbacks in both bundles,
including changing lists, delayed requests and nested conversations. HTTP
fixtures test browser behavior, not service authorization or hosted connectivity.
Evidence is recorded in `verification/dialog-navigation/` and
`FRONT-END-VERIFICATION.json`. Physical-controller compatibility and human
usability remain separate validation work.

With the source tree served on `http://127.0.0.1:8776/`, run
`python3 test_dialog_navigation_browser.py` and
`python3 test_social_dialog_navigation_browser.py` sequentially. They require
the existing Playwright/Chromium test environment.

Saved-class comparison now also uses this shared menu-dialog controller path. Its owner handles candidate selection, read-only filtering, validated Use class, stale-context cleanup and focus restoration; physical A/B/Start retain their menu meanings. See CLASS-COMPARISON.md.
