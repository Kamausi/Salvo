# Damage screen effect

Choose **Settings → Accessibility → Damage screen effect** to control the red
screen-edge overlay in native matches, practice and Sublevel Five Zombies.
The choice is saved on this device.

- **Standard** retains the existing overlay intensity.
- **Reduced** halves the overlay opacity.
- **Off** hides the overlay.

Health values, health bars, directional damage indicators, hit markers,
flashbang effects and damage rules remain unchanged. This setting does not
change screen shake or remove blood from characters or the world.

Existing saves and invalid stored values default to Standard. The shared helper
accepts only the three named choices. It scales the current overlay after the
mode's existing hit/low-health calculation; it does not alter combat cooldowns,
health regeneration, inputs, random draws or simulation state.

Zombies receives the saved choice when launched. Its pause-menu button cycles
through the same three choices and saves back through the existing session
message checks. Returning to the lobby or relaunching retains the preference.
Missing or invalid incoming choices cannot overwrite the parent's preference.
Stale red tint clears when leaving a session, retrying Zombies or respawning
in native modes. Changing the choice while Zombies is paused updates the
existing tint immediately without advancing the game clock.

This implements SALVO's own control over the less intense damage-feedback
pattern documented in COMPETITOR-UI-RESEARCH.md (MWII / Warzone Season 3).
It does not claim those games expose these exact choices or that new retail
menu captures were inspected.

Verification uses `test_damage_feedback.cjs` and
`test_damage_feedback_browser.py`, with results in
`verification/damage-feedback/` and FRONT-END-VERIFICATION.json.
Browser checks cover native and Zombies damage, saved settings, lifecycle,
unchanged combat information and desktop/mobile controls. Synthetic controller
checks do not replace physical-device or human comfort testing. No new image,
audio, native simulation or network-protocol payload is introduced.
