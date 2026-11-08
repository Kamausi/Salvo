# HUD layouts

Open **HUD layout** in Settings → Audio & HUD or Accessibility, or from the
native match pause screen. Each family saves its own choice on this device:
Multiplayer, Competitive, Holdout, Battle Royale and Extraction. **Classic** is
the default and retains the existing SALVO HUD.

**Compact** reduces secondary decoration and spacing. **Minimal** additionally
removes the minimap, compass, kill feed and reward popups. Health, ammunition,
weapon identity, equipment, objectives, interactions, abilities and combat
warnings remain available in every layout. An explicitly pinned daily challenge
also remains visible.

The menu picker can configure any family. During a match, it edits the current
family. On a controller, press **Y** while paused to open it; use the D-pad/stick
and **A** to select, then **B** or **Start** to return to pause. Closing the picker
does not resume gameplay. Short screens scroll within the existing SALVO dialog
style.

## Boundaries

Layout choice is presentation only. It changes no simulation state, gameplay
rules, rewards, network packets or recording data. The global HUD size and touch
button size remain separate preferences. Hardcore's restrictions still apply;
selecting Classic does not restore information hidden by that ruleset.

Sound captions and visual audio cues keep their independent, default-off
preferences. A layout cannot enable them or hide them after the player has
enabled them. Reduced motion and colour-vision settings remain independent.

The active family follows the actual match mode, including remote joins and
mode changes. Competitive uses the accepted session's ranked status, retained
across reconnects. A lobby selection cannot override a server's actual mode.
Training and Theater use Classic presentation so their guidance and observer
tools retain their usual arrangement. Sublevel Five keeps its existing,
independent Zombies HUD choices.

Profiles are a bounded, versioned local record with five allowed families and
three allowed values. Invalid saved data falls back to Classic. Profiles do not
sync through account services.

## Evidence and verification

This implements the mode-specific HUD preset pattern already documented for
BO6 Season 2 in [COMPETITOR-UI-RESEARCH.md](COMPETITOR-UI-RESEARCH.md). It uses
SALVO's own HUD and assets and does not claim new retail-menu inspection.

`test_hud_layouts.cjs` validates profile and family selection.
`test_hud_layouts_browser.py` checks the production settings/pause controls,
actual native deployments, presentation-only fixtures for critical indicators,
gameplay-state preservation and desktop/touch layouts in both browser builds.
Current evidence is recorded in `FRONT-END-VERIFICATION.json` and
`verification/hud-layouts/`.

Free-position HUD editing, additional custom element toggles, account-synced
preferences and physical-device usability testing remain separate work.
