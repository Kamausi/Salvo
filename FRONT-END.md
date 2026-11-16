# SALVO operations front end

Open the standalone HTML, press any key or click/tap the start screen. Controllers can start with any button. Loading must finish before the gate accepts input.

The main menu has exactly four deployment choices:

- **Multiplayer** → **Standard** or **Competitive**. Standard contains the existing core, tactical, party and large-map playlists. Competitive uses the existing signed-in ranked service, placements and leaderboard; local games cannot award a rank.
- **Survival** → **Zombies** or **Holdout**, each with its own lobby. Zombies uses the supplied Sublevel Five map with saved camera/HUD/difficulty and 10/20/endless rounds. Holdout supports one to four defenders and 10/20/endless waves. Contagion is in **Multiplayer → Standard**.
- **Battle Royale** → a solo-contestant lobby, 8/16/32 participants and the three valley maps. See EXPEDITIONS.md.
- **Extraction** → an intel-recovery lobby, one to four defenders and the three valley maps. See EXPEDITIONS.md.

Back/Escape returns to the parent screen. From another tab, Escape first returns to the lobby; from a lobby it returns to the family hub. Home returns to the four choices. Arrow keys move through hub cards, Enter selects; gamepad stick/d-pad, A/B and shoulder buttons navigate. The same start press does not deploy a match. Lobby presets are stored independently under `frontLobbies`; existing progression and loadouts are retained.

All routes share the existing SALVO typography, charcoal/ivory/olive tokens and navigation rail. The measured loadout column is unchanged. Dedicated briefings, squad composition, mode options and action labels supply each lobby's identity. Opaque start/family screens pause hidden match rendering; the operator lobbies retain their live presentation.

Career, leaderboards, Friends/messages, party chat, public servers, account recovery and shared replay dialogs also support D-pad/stick navigation, left/right selection changes, A activation and B/Start cancellation. Their existing cleanup and focus-return paths are retained. Text entry uses keyboard or touch. See DIALOG-NAVIGATION.md.

At widths up to 1100 px, **Online & friends** beneath Squad expands the existing Online card so sign-in, Friends and server controls remain reachable when the right column is hidden. Wider layouts retain the original right-column placement. Friends includes accepted-friend activity, online filtering and a saved visibility preference; see FRIEND-PRESENCE.md.

The nine images supplied in **Pictures.zip** provide the menu artwork. The harbour scene backs the start screen, with the title and start prompt on its dark left side on desktop. Four portrait cards identify the main choices. Standard and Competitive have their own landscape cards; Survival stacks the Zombies card above Holdout. On portrait phones the start prompt moves to the darker lower area; short screens scroll rather than clipping the cards. Runtime copies use full-resolution WebP compression, with light CSS shading for readable labels. The original PNG bytes are preserved in the source archive; `assets/menu/PROVENANCE.json` maps every original ZIP entry to its role and SHA-256 hash. Artwork is illustrative; it does not replace in-game models or add the scenes' depicted mechanics.

`tools/menu_art.py` supplies a single nine-role runtime catalog to both builders. `tools/optimize_menu_art.py` produces the WebP copies in `assets/menu/runtime/` without replacing the source PNGs. The standalone HTML embeds the nine WebP images. The web build uses separate content-hashed WebP URLs, preloads the main background and includes all artwork in the existing offline cache. The runtime manifest records the conversion and hashes; `release-manifest.json` reports source and runtime counts and byte totals separately. Player packages include the runtime images and provenance metadata, while the source archive also includes the original PNGs. No external image host is required at runtime.

Settings now have Display, Controls, Audio & HUD, Accessibility, Reticle, Performance, All Settings and About/Credits categories plus text search. Original input handlers and saved values remain. Audio visualizations and subtitles stay opt-in.

**HUD layout** offers saved Classic, Compact and Minimal choices for each native match family. It is reachable from Audio & HUD, Accessibility and the match pause screen; controller Y opens it while paused. Classic is the unchanged default. Zombies retains its own lobby choice, and audio accessibility remains independent. See HUD-LAYOUTS.md.

Season Rewards adds a card/page overview alongside the existing sector map. It retains the five-sector graph, token costs, reward definitions and claim actions. The Armory is a catalog of the existing earned-credit weapon finishes, with ownership, balance, cost and equip actions. It has no payment provider, premium pass, rotating deadline or real-money checkout. Progression is local unless the existing services are configured; this change does not convert local cosmetics into an authoritative commercial inventory.

Competitor findings, dates, uncertainty and source links are in COMPETITOR-UI-RESEARCH.md. This is an original SALVO interface using the requested reference geometry; competitor art is not embedded. Player scripting remains backend-only, and no map-building UI is introduced.

## Build and checks

`sh build.sh && python3 make.py && python3 tools/build_web.py` builds the simulation, standalone and modular targets using the checked-in runtime artwork. After changing source artwork, run `python3 tools/optimize_menu_art.py` before the two Python build steps. An artwork-only change preserves the simulation and replay build ID. `front-end.html`, `front-end.css`, `front-end.js` and `expedition-ui.js` are composed by `make.py`. `test_front_end_browser.py` checks both formats via a local HTTP server, including genuine button navigation, family separation, saved configurations, original loadout geometry, settings search, reward views, purchases, deployments and responsive layouts. `test_menu_art_browser.py` checks image loading, role mapping, responsive artwork and cached offline images. `FRONT-END-VERIFICATION.json` records the actual result and build hashes.


Sublevel Five is now integrated under **Survival → Zombies** as a local solo mode, with its original round economy, barricades, power, perks and special enemies. **Contagion is Multiplayer → Standard.** See [SUBLEVEL-FIVE.md](SUBLEVEL-FIVE.md) for controls, implementation and the missing companion-model list. Network co-op and Theater recording for Zombies remain open.

Standard also offers Squad elimination (Guardian / Dodgeball) and Gridiron. The existing HUD carries authoritative leader/return/carrier state, round countdowns and endzone progress. See VERSUS-MODES.md.

Standard, Holdout and Extraction expose the optional Active reload custom rule. Each lobby preserves its own setting; Competitive forces it off. The meter occupies the ammunition cluster and uses the existing input bindings. Pause/results scoreboards and the MVP summary now use server-owned mode contributions, with full totals after late join/reconnect and unavailable data marked as an em dash. See COMBAT-CONTRIBUTIONS.md.

Cover movement now includes wall attachment, lateral travel, peeking and outside-corner turns. Its contextual HUD prompt follows the existing input bindings and shows touch Use only where a corner turn is available. See COVER-LOCOMOTION.md.

Standard now offers **Control & Demolition** (4v4), with both modes also in Core quick play and Custom match. Existing rail, typography, cards and HUD geometry are retained. Demolition fixes the target at two rounds; Control offers two, three or four. Neither is offered in Competitive. See OBJECTIVE-ROUNDS.md.

The Competitive lobby’s existing leaderboard now covers the full current-season ladder, with global ranks, name/division filters and My rank navigation. It preserves the current dialog and mobile row styles. Older services display their top-50 limitation explicitly; see LEADERBOARD.md.

**Compare classes** on the Loadout overview compares saved classes, their equipment differences and Pick 10 totals. **Use class** selects the validated candidate slot without copying either build. See CLASS-COMPARISON.md.

**Compare weapons** in the Loadout weapon/attachment picker compares the equipped weapon with a candidate attachment draft without changing the class. Locked weapons and attachments can be previewed. **Apply build** saves both together after checking slot eligibility, ownership, levels, attachment limits and Pick 10. Expand **Damage at range** to compare body/head damage and handling at a chosen distance against 100 or 30 HP. Ideal timing estimates exclude match modifiers and spread. See WEAPON-COMPARISON.md.

**Controller** in Settings → Controls offers saved native-match Standard/Tactical/Custom layouts, independent controller sensitivity, inverted look and stick deadzones. **Look response** adds Classic, Linear, Precision and Custom, with a 1–3 exponent control shown only for Custom. Its graph and midpoint use the live response helper. Classic preserves the exact existing signed-square response; older version-1 profiles keep their tuning and acquire Classic/2. The curves affect live native matches and practice, with menu/Theater behavior unchanged and Zombies controls separate. Custom reassigns 14 gameplay actions with occupied-button swaps; menu and pause controls remain fixed. Arbitrary axis remapping and physical-device validation remain open. See CONTROLLER-SETTINGS.md.

The same Controller card can remember up to eight optional controller profiles. A known selected controller loads its saved tuning automatically; an unknown or disconnected controller uses the shared settings. Creating a profile copies the shared settings, and subsequent edits/reset affect the active scope. The saved-profile list supports explicit removal. Matching browser-reported identifiers share one profile, even if the physical devices differ. See CONTROLLER-PROFILES.md for storage and identity limits.

**Vibration** in the same Controller card is off by default, with saved **Vibration strength** starting at 60% and an explicit **Test vibration** button. Preferences can be edited before connecting a pad; the test explains unavailable, off, zero-strength or busy output. Compatible dual-rumble devices receive local shot/damage feedback only during active controller use in live native matches and practice. Settings changes and lifecycle exits stop old output; menu navigation, Theater/photo playback and Zombies do not generate gameplay vibration. Search and existing keyboard/controller controls include these settings. See CONTROLLER-HAPTICS.md; physical-device compatibility and comfort remain unverified.

**Challenges → Weekly** adds three local goals per Monday-start week. Daily and weekly goals share one optional HUD pin, near-complete sorting and the existing result-bank boundary. See WEEKLY-CHALLENGES.md for rewards, session rollover and scope.

The Challenges dialog now separates **Current** goals from read-only **History**, with Daily/Weekly and saved-date selection. It retains up to 30 daily sets and 12 weekly sets, preserves banked progress after rollover and offers no expired-goal tracking, reward claim or restoration. The existing dialog styles, focus-return behavior and optional HUD pin remain. See CHALLENGE-HISTORY.md.

**Stick layout** in the Controller settings card offers Standard, Southpaw, Legacy and Legacy Southpaw independently of the button layout. The inline description explains movement, turning and vertical look for each preset. Move/look deadzones follow those actions; L3/R3 remain physical button assignments. Saved older profiles acquire Standard while retaining their other tuning.

**Damage screen effect** in Accessibility controls only the red damage overlay: Standard, Reduced (half opacity) or Off. Standard retains the previous default. The preference also applies to Zombies, whose pause button saves the same choice. Health and damage direction remain visible. See DAMAGE-FEEDBACK.md.

Native match results now keep actions visible on compact screens and support physical controller A/B, D-pad/left-stick navigation and right-stick scrolling. Keyboard Space respects the focused result control. See RESULTS-LAYOUT.md.
