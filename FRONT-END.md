# SALVO operations front end

Open the standalone HTML, press any key or click/tap the start screen. Controllers can start with any button. Loading must finish before the gate accepts input.

The main menu has exactly four deployment choices:

- **Multiplayer** → **Standard** or **Competitive**. Standard contains the existing core, tactical, party and large-map playlists. Competitive uses the existing signed-in ranked service, placements and leaderboard; local games cannot award a rank.
- **Survival** → **Zombies** or **Holdout**, each with its own lobby. Zombies uses the supplied Sublevel Five map with saved camera/HUD/difficulty and 10/20/endless rounds. Holdout supports one to four defenders and 10/20/endless waves. Contagion is in **Multiplayer → Standard**.
- **Battle Royale** → a solo-contestant lobby, 8/16/32 participants and the three valley maps. See EXPEDITIONS.md.
- **Extraction** → an intel-recovery lobby, one to four defenders and the three valley maps. See EXPEDITIONS.md.

Back/Escape returns to the parent screen. From another tab, Escape first returns to the lobby; from a lobby it returns to the family hub. Home returns to the four choices. Arrow keys move through hub cards, Enter selects; gamepad stick/d-pad, A/B and shoulder buttons navigate. The same start press does not deploy a match. Lobby presets are stored independently under `frontLobbies`; existing progression and loadouts are retained.

All routes share the existing SALVO typography, charcoal/ivory/olive tokens and navigation rail. The measured loadout column is unchanged. Dedicated briefings, squad composition, mode options and action labels supply each lobby's identity. Opaque start/family screens pause hidden match rendering; the operator lobbies retain their live presentation.

The nine images supplied in **Pictures.zip** provide the menu artwork. The harbour scene backs the start screen, with the title and start prompt on its dark left side on desktop. Four portrait cards identify the main choices. Standard and Competitive have their own landscape cards; Survival stacks the Zombies card above Holdout. On portrait phones the start prompt moves to the darker lower area; short screens scroll rather than clipping the cards. Runtime copies use full-resolution WebP compression, with light CSS shading for readable labels. The original PNG bytes are preserved in the source archive; `assets/menu/PROVENANCE.json` maps every original ZIP entry to its role and SHA-256 hash. Artwork is illustrative; it does not replace in-game models or add the scenes' depicted mechanics.

`tools/menu_art.py` supplies a single nine-role runtime catalog to both builders. `tools/optimize_menu_art.py` produces the WebP copies in `assets/menu/runtime/` without replacing the source PNGs. The standalone HTML embeds the nine WebP images. The web build uses separate content-hashed WebP URLs, preloads the main background and includes all artwork in the existing offline cache. The runtime manifest records the conversion and hashes; `release-manifest.json` reports source and runtime counts and byte totals separately. Player packages include the runtime images and provenance metadata, while the source archive also includes the original PNGs. No external image host is required at runtime.

Settings now have Display, Controls, Audio & HUD, Accessibility, Reticle, Performance, All Settings and About/Credits categories plus text search. Original input handlers and saved values remain. Audio visualizations and subtitles stay opt-in.

Season Rewards adds a card/page overview alongside the existing sector map. It retains the five-sector graph, token costs, reward definitions and claim actions. The Armory is a catalog of the existing earned-credit weapon finishes, with ownership, balance, cost and equip actions. It has no payment provider, premium pass, rotating deadline or real-money checkout. Progression is local unless the existing services are configured; this change does not convert local cosmetics into an authoritative commercial inventory.

Competitor findings, dates, uncertainty and source links are in COMPETITOR-UI-RESEARCH.md. This is an original SALVO interface using the requested reference geometry; competitor art is not embedded. Player scripting remains backend-only, and no map-building UI is introduced.

## Build and checks

`sh build.sh && python3 make.py && python3 tools/build_web.py` builds the simulation, standalone and modular targets using the checked-in runtime artwork. After changing source artwork, run `python3 tools/optimize_menu_art.py` before the two Python build steps. An artwork-only change preserves the simulation and replay build ID. `front-end.html`, `front-end.css`, `front-end.js` and `expedition-ui.js` are composed by `make.py`. `test_front_end_browser.py` checks both formats via a local HTTP server, including genuine button navigation, family separation, saved configurations, original loadout geometry, settings search, reward views, purchases, deployments and responsive layouts. `test_menu_art_browser.py` checks image loading, role mapping, responsive artwork and cached offline images. `FRONT-END-VERIFICATION.json` records the actual result and build hashes.


Sublevel Five is now integrated under **Survival → Zombies** as a local solo mode, with its original round economy, barricades, power, perks and special enemies. **Contagion is Multiplayer → Standard.** See [SUBLEVEL-FIVE.md](SUBLEVEL-FIVE.md) for controls, implementation and the missing companion-model list. Network co-op and Theater recording for Zombies remain open.

Standard also offers Squad elimination (Guardian / Dodgeball) and Gridiron. The existing HUD carries authoritative leader/return/carrier state, round countdowns and endzone progress. See VERSUS-MODES.md.
