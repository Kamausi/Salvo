# Controller settings

Open **Settings → Controls → Controller** to configure a standard-mapping
gamepad for Multiplayer, Holdout, Battle Royale, Extraction and practice.
Settings are saved on this device.

- **Standard** keeps B for crouch/hold for prone and R3 for melee.
- **Tactical** swaps those two actions: R3 crouches/holds for prone; B melees.
- **Custom** starts from the selected preset and lets you reassign the 14 native
  gameplay actions. Assigning an occupied button swaps the two actions, so every
  action stays available. Reload/use and crouch/hold-prone remain paired actions.
- Controller look and aiming sensitivity are independent of mouse/touch tuning.
- Invert vertical look reverses only the controller's vertical aiming axis.
- Separate move/look deadzones suppress small stick inputs. Each is adjustable
  from 0 to 0.40; 0.14 preserves the existing native default.
- **Look response** offers Classic, Linear, Precision and Custom. Custom exposes
  an exponent from 1 to 3 in steps of 0.05.
- Reset restores Standard button and stick layouts, sensitivity 1, no inversion, both 0.14 deadzones,
  Classic response and a saved custom exponent of 2.

On first use, valid existing look/aim sensitivity values seed the new controller
profile so returning players retain their tuning. Later changes to mouse/touch
sensitivity do not alter the saved controller profile. Invalid saved fields fall
back to valid defaults independently. Revision 88 adds `curve` and `curvePower`
to the existing version-1 profile under `salvo.controllerSettings`; older
version-1 profiles retain their tuned values and acquire Classic/2. There is no
second migration from mouse sensitivity when those fields are absent.

Revision 90 adds a complete `bindings` map only when `preset` is `custom`.
Standard and Tactical profiles keep their existing shape. Custom maps must be
complete, unique assignments to standard gamepad buttons 0–7 and 10–15. Invalid
maps fall back together to the Standard assignments while preserving valid
sensitivity, deadzone and response settings. Selecting a preset replaces the
custom assignments; Reset controller defaults restores the entire default profile.

Custom layouts can move aim/fire to digital buttons and other actions to the
triggers. In Custom, physical triggers activate above 0.3 travel; digital buttons
use their pressed state. Stance still uses the existing tap/380 ms hold behavior,
and reload/use keeps its contextual interaction rules. Changing a layout clears
controller-owned input and requires held buttons to be released before reuse.
Gameplay hints, guided practice and cover/interaction prompts follow the layout.
Dead-player skip follows the assigned jump/fire actions in Custom.

View, Start and Guide remain reserved. Menus and dialogs keep physical A/B and
directional navigation, Start still pauses/resumes, and Theater keeps its own
controls. Stick presets are independent of button assignments; no chords, macros, extra paddle buttons or
unbound actions are introduced. Settings remain device-local.

**Stick layout** offers four choices independently of the button layout:

| Layout | Left horizontal | Left vertical | Right horizontal | Right vertical |
| --- | --- | --- | --- | --- |
| Standard | Strafe | Move forward/back | Turn | Look up/down |
| Southpaw | Turn | Look up/down | Strafe | Move forward/back |
| Legacy | Turn | Move forward/back | Strafe | Look up/down |
| Legacy Southpaw | Strafe | Look up/down | Turn | Move forward/back |

Movement and look deadzones apply to their logical actions after this mapping.
Vertical inversion applies only to look up/down. Response curves and aiming
sensitivity affect only the mapped look axes. Stick-click buttons L3/R3 keep
following the independent button layout; choosing Southpaw does not move sprint
or melee to a different physical button. Custom buttons can change those actions.

Revision 93 adds `stickLayout` to the version-1 saved profile. Missing or invalid
values become `standard`; valid sensitivity, deadzones, response and custom
button assignments remain intact. Selecting a layout uses the existing input
cleanup and held-button release guard. Sticks retain continuous input behavior.
Menus still navigate with the physical left stick/D-pad, Theater retains its
existing controls, and Zombies continues receiving its original raw axes.

The response curve acts on look-stick travel **after its deadzone**. Classic is
the unchanged signed-square default: `Math.sign(v) * v * v`. Linear uses `v`;
Precision uses `v * v * v`; Custom uses the signed magnitude raised to the saved
exponent. Custom 1 and 2 use the exact Linear and Classic arithmetic. All curves
reach the same full-travel response and introduce no time-based acceleration.
At 50% travel after the deadzone, Linear gives 50%, Classic 25% and Precision
12.5% response.

The small graph and textual midpoint use the same response helper as live input.
They show stick response before sensitivity, aiming/FOV scaling, stun and frame
time; they are not measured turn-speed or aim-accuracy results. The existing
ordering of those factors, including vertical scaling, is preserved. Standard movement
stick output is unchanged; the other layouts change which physical axes supply it.

Curves apply only to live controller look in native matches and practice. Menu,
dialog, pause and Theater behavior retain their existing mappings; Tactical
changes live stance and melee controls. Cover prompts display the active
stance button. Controller disconnect/replacement clears held controller input
and stale button history to prevent stuck firing, aiming or sprinting.

**Zombies retains its separate controls and sensitivity.** Sublevel Five has no
crouch/prone action and uses B to reload. This controller profile is not sent to
that runtime. The current mouse/touch sensitivity controls continue to supply
its existing tuning.

This implements a bounded control-choice application of the Gears of War:
Reloaded remapping reference in COMPETITOR-COVERAGE-EXPANSION.md. It does not
claim retail-menu parity. Arbitrary axis remapping, per-device profiles, vibration and
physical-controller validation remain open.

Verification is recorded in FRONT-END-VERIFICATION.json and
`verification/controller-settings/` and `verification/controller-response/`; response checks use
`test_controller_response.cjs` and `test_controller_response_browser.py`.
Input fixtures exercise the actual browser gamepad path in both builds.
Custom layouts are covered by `test_controller_remap.cjs`,
`test_controller_remap_browser.py` and `verification/controller-remap/`.
They do not establish physical-device compatibility
or human comfort. Simulation, protocol and service rules are unchanged.

Stick layouts are covered by `test_controller_sticks.cjs`, `test_controller_sticks_browser.py` and `verification/controller-sticks/`. The browser fixtures exercise actual pollPad, quantized liveTick inputs and a native WASM tick; synthetic gamepads do not replace physical-controller validation.
