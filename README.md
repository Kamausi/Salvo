# SALVO

Extract this ZIP, then open **Salvo.html** in a current Chrome, Edge or Firefox browser. On phones, use landscape orientation. This is the standalone offline game; it does not require the source archive or server binaries.

Press any button to start. Choose **Multiplayer**, **Survival**, **Battle Royale** or **Extraction**. Multiplayer separates **Standard** and **Competitive**; Survival separates **Zombies** and **Holdout**. Each has its own lobby. See FRONT-END.md for navigation, settings, season rewards and the earned-credit Armory.

This build includes all nine supplied menu artworks: the harbour start screen, four portrait mode cards and four distinct landscape submode cards. Zombies appears above Holdout. Full-resolution WebP copies are embedded to reduce the download size; the standalone game does not need a network connection to display them. The untouched original PNGs are preserved in the separate source archive. Source and runtime image hashes are recorded in the included provenance and runtime manifests.

For survival, select **Survival → Holdout**, choose **Solo / Duo / Trio / Squad**, then **10 waves / 20 waves / Endless**. Near a supply station, hold **F**, controller **X**, or touch **Use** to buy. The **S** station buys support into the existing streak slots; keyboard **4 / 5 / 6** activates those slots. See HOLDOUT.md for prices and rules.

Battle Royale is a one-life solo contest with caches and a closing perimeter. Extraction is a one-to-four-player PvE intel raid with an extraction hold; it has no persistent stash. **Cover movement**, in Standard's custom rules, adds a low sprint, cover bracing and a grounded push-off. See EXPEDITIONS.md. These additions have automated checks but still need human balance testing.

The new light pool, shared equipment assets and automatic resolution controller are described in SURVIVAL-RENDERING.md. Graphics changes affect rendering, while gameplay keeps the fixed 60 Hz simulation. Character assets and grips remain included.

Online play requires a separately hosted SALVO match server and services. This download does not create a live multiplayer service. The modular web archive is the hosting/PWA target; this HTML is the offline target. Backend scripts and map-building tools are not exposed in the game.

Third-party notices are in `licenses/` and the embedded source. `release-manifest.json` identifies the simulation build and its file hashes.


Sublevel Five is now integrated under **Survival → Zombies** as a local solo mode, with its original round economy, barricades, power, perks and special enemies. **Contagion is Multiplayer → Standard.** See [SUBLEVEL-FIVE.md](SUBLEVEL-FIVE.md) for controls, implementation and the missing companion-model list. Network co-op and Theater recording for Zombies remain open.

Multiplayer → Standard now includes **Squad elimination** (Guardian / Dodgeball) and **Gridiron**, with 4v4 quick presets and custom matches. See VERSUS-MODES.md for leader lives, teammate returns, five-second endzone holds and scoring. These modes are outside ranked.
