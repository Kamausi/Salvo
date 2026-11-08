# SALVO interface and mode audit — 5 November 2026

This is a source-backed comparison of **documented revisions**, not a claim to have inspected every shipped build, platform port, localization or seasonal shop rotation. Sources are dated where the page provides a date; later edits can supersede launch announcements. The raw search extracts are in `research/competitor-search-evidence.json`. Existing MW4 images, measurements and source URLs are recorded in `MW4-REFERENCE-MANIFEST.json` and `MW4-UI-RESEARCH.md`.

## Visual evidence and implementation

The inspected MW4 Create-a-Class reference (`MW4-MP-DEEP-DIVE-025.webp`, 1920×1080) establishes the 84 px navigation rail, x=144 content edge, x=425 equipment column and 420 px column width. These measurements remain intact in SALVO. The October 2024 Call of Duty HQ article's BO6 menu screenshot shows top-level Play/Store navigation and separate Multiplayer/Zombies/Campaign tiles over an operator scene. The same article also contains a preload timetable: that image is **not** evidence of menu layout. Promotional character art is likewise not treated as proof of UI geometry.

Sublevel Five integration adds dedicated Zombies HUD presets, an optional active reload and SALVO weapon/hand reuse. See [SUBLEVEL-FIVE.md](SUBLEVEL-FIVE.md) for verified scope and the supplied asset inventory.

SALVO now has a press-any-button gate, a four-option operations hub, Multiplayer → Standard/Competitive, Survival → Zombies/Holdout, and separate Battle Royale and Extraction lobbies. Each lobby has its own saved configuration, briefing and action labels. The shared account/appearance/settings rail stays consistent. Searchable settings categories preserve the existing controls; a reward-page view complements the existing sector map; the Armory exposes existing earned-credit finishes and ownership. Menu imagery is captured from SALVO's own scenes (`assets/menu/PROVENANCE.json`), not downloaded competitor art.

| Evidence | Decision applied in this pass |
| --- | --- |
| COD HQ's move to individual game fronts; Fortnite experience-specific lobbies | Separate mode-family hubs and dedicated lobbies, explicit Back/Home paths |
| MW4 measured loadout screenshot | Preserve rail, equipment column and numbered class geometry; new controls use existing typography/palette |
| Hunt's published UI repair list | Keep vertical lists and direct actions; use a searchable settings sidebar rather than putting every setting on one screen |
| MWII sector map → BO6 reward pages | Add a readable page/card reward overview without changing SALVO's existing sector unlock graph |
| Gears Coins and Halo's earned Exchange distinction | Label the armory as earned cosmetics; display ownership, exact credit price and remaining balance; no payment placeholder |
| BO6 per-mode HUD presets and Battlefield contextual HUD refinements | New modes use SALVO's existing compact score strip, minimap and interaction bar; audio accessibility remains optional |
| Gears Core/Competitive split | Competitive route requires existing online ranked services and keeps custom movement/modifiers out of ranked |

## Versioned competitor inventory

“Documented” means the linked guide/patch notes were inspected. It does not imply a hands-on session in that release. Screenshots were inspected for the MW4 layout and BO6 front-end above; other rows are documentary comparisons.

| Family / revision | GUI, HUD, settings, pass/shop observations | Relevant modes and caution |
| --- | --- | --- |
| COD MW (2019) | Official PC guide documents graphics/display, render resolution, menu/game frame caps, controls and HUD. Settings depend on platform. [C1] | Separate Multiplayer and Special Ops contexts; useful model for mode-specific deployment settings. |
| MWII / Warzone Season 3 (2023) | Sector-map Battle Pass, BlackCell, keybind presets/gyro changes, less intense HUD damage feedback. [C2] | Seasonal and ranked changes are version-specific, not one timeless COD ruleset. |
| COD HQ redesign / BO6 launch (October 2024) | Home/All Games/Store; individual game fronts, direct access, less horizontal scrolling; BO6 MP/Zombies/Campaign tile menu. [C3,C4] | The launcher and the in-game lobby are different screens. SALVO does not need a launcher/store-first catalog. |
| BO6 Season 1 (November 2024) | **Page-based pass starts in Season 1**, with 17 pages/100 tiers and distinct free/premium claim behavior. [C5] | Do not misdate this transition to Season 2. |
| BO6 Season 2 (2025) | Tracked/near-complete challenges and unique MP/Zombies HUD presets. TMNT event, Infected/private-match fixes and other playlist rotations. [C6,C7] | Event modes should not silently modify competitive rules. |
| MW4 launch references (2026) | Measured rail/class/weapon screens retained; progression, equipment and launch-patch articles give current context. [C8–C11] | Separate announced mechanics from older MW titles; not COD4 (2007). |
| Fortnite v26.30 (2023) | Individual experience lobbies, Homebar and shared Locker/Quests navigation. [F1] | Separate mode identity with familiar global actions. |
| Fortnite pass consolidation (November–December 2024) | XP across experiences progresses passes; Stars/Studs/Festival Points phased out; manual/automatic claim and premium eligibility are separate. [F2] | Shared progression does not require identical mode lobbies. |
| Fortnite C6S2 competitive | Dedicated Compete-tab improvements and competition details. [F3] | Ranked queues, tournaments and temporary experiences are distinct offerings. |
| Apex Season 22 (2024) | Passes per split, 60 levels. The **July 24 update restores the 950 Apex Coin purchase option**, superseding the original cash-only announcement. [A1] | An unedited quotation of the original announcement would give the wrong purchase design. Ranked eligibility and scoring need the current ranked guide. [A2] |
| Halo Infinite | Play/Customize/Community/Shop; Campaign, Multiplayer, Academy, Custom Games, Forge; equipped/current/switchable Operation windows. Premium pass persistence and earned Spartan Points/Exchange differ from Credits/Shop. [H1,H2] | Arena, BTB, ranked and operations are separate filters; a tutorial/Academy is not a competitive queue. |
| Battlefield 2042 Season 6 revisions | 6.0 Redacted; 6.2 air-vehicle impact HUD; 6.3 Year of the Dragon ribbons; 6.4 directional gunner HUD and Arkangel Control return. [B1–B4] | Conquest/Breakthrough are core; Arkangel Control is a returning timed 24v24 rotating-objective/vehicle-purchase event. Portal persistence is hosting behavior, not a rank. |
| CS:GO Broken Fang (2020) | Operation missions award Stars spent on rewards; Premier veto and personal stats. [S1] | Retakes: 3 T vs 4 CT post-plant rounds. Operation rewards are not evidence of a permanently recurring battle pass. |
| CS2 Premier Season 3 (July 2025) | Seasonal rating/medal eligibility, map-pool rotation (Overpass in, Anubis out). [S2] | The news headline “Season Two: Episode One” is not the season number of the new Premier rules in its body. |
| VALORANT progression revision (2023) | Kingdom Credits/Accessory Store for older pass accessories, separate from premium weapon skins. [V1] | Do not conflate earned currency, agent recruitment and cash-priced skin rotations. |
| Overwatch 2 launch (2022), Stadium (2025) | Launch pass/shop/hero-unlock article is historical; Stadium has a separate mode and rank explanation. [O1–O3] | Launch hero-access rules must not be described as current without rechecking. Payload/Hybrid/Control and Stadium are different rule families. |
| Hunt: Showdown 1896 UI repair / 2.4 | Official feedback response restores vertical 10-loadout presentation, loadout comparison, top sub-tabs, owned-skin visibility and fewer redundant steps. [X1,X2] | A visually dramatic redesign can remove important desktop functionality. Keep equipment comparison and direct interaction. |
| Tarkov 0.16 / 0.16.9 | Patch pages located as extraction-system references; exact stash/insurance/trader UI was not visually validated here. [X3,X4] | SALVO's new intel raid has no persistent stash or insurance; do not label it a complete Tarkov/DMZ equivalent. |

## Gears: modes, competitive evolution and expansions

Historical title mode inventory [G1] is a community reference; primary Xbox/Gears sources below verify specific changes. Availability varies by title, DLC, region, playlist retirement and private/public match support.

| Title / phase | Core versus / cooperative systems | Competitive, expansion or seasonal distinction |
| --- | --- | --- |
| Gears of War | Warzone, Execution, Assassination; Annex added later. Cover-centric elimination and ring control. | Core rule families to compare with SALVO's elimination/objective modes; not a claim that today's public queues expose all of them. |
| Gears 2 | Guardian, Wingman, Submission, KOTH alongside elimination; Horde introduces wave survival. | Guardian leader survival controls team respawns; Wingman is paired-team elimination; Submission moves a neutral hostage. |
| Gears 3 | TDM, Capture the Leader, KOTH, Wingman, Execution/Warzone; Horde 2.0 defenses/economy; Beast reverses the PvE role. | RAAM's Shadow is a three-hour-plus campaign expansion with both sides of the conflict, characters/skins [G2]; it is not a seasonal versus playlist. Horde Command/Fenix Rising/Forces of Nature are historical DLC families, but their exact contents were not independently verified in this pass. |
| Judgment | FFA, TDM, Domination, Master at Arms; OverRun class-based attackers destroy cover/generator objectives; Survival is PvE defense. | Lost Relics adds Breakthrough and maps; contemporary report describes limited attacking deliveries versus defending resources [G3,G4]. Do not equate this flag-delivery mode with Battlefield's sector-based Breakthrough. |
| Ultimate Edition | Classic remaster with 19 maps/six competitive modes, updated KOTH, TDM and 2v2. [G5] | Campaign chapter additions are separate from versus rules. |
| Gears 4 | Arms Race, Dodgeball, Guardian, KOTH, TDM and elimination; Horde classes/building. | **Core and Competitive tuning differ**. Escalation/Execution were the Competitive bracket in the 2016 announcement; private matches could choose either tuning [G6]. Monthly map rotation was free in public playlists; Season Pass ownership provided private-map/early-access benefits [G7]. |
| Gears 5 launch / Operation 2 | Horde, Escape, Arcade and versus; Escalation 2.0; Operation 2 adds FFA. [G8,G9] | Escape is a cooperative hive escape, not a persistent extraction economy. |
| Gears 5 Operation 3 | Gridiron: one life, neutral flag, enemy end zone; quarterly operation and Tour changes. [G10] | Suitable inspiration for a future possession/elimination mode; not silently substituted for CTF. |
| Gears 5 Operation 4 | Gears Coins earned through play; store overhaul; Gears Points ranks Bronze→Master and match entry cost. [G11] | Skill rating, earned spending currency and cosmetic reward progression must remain distinguishable. |
| Gears 5 Operation 5 / Hivebusters | Horde/Escape classes decoupled from characters; daily/weekly challenges and new maps. Hivebusters is a separate cooperative campaign expansion. [G12,G13] | Cosmetics should not dictate class power. A story expansion is not a Horde playlist. |
| Gears 5 Operations 7–8 | Operation 7 replaces Ranked with Competitive points leaderboards; adds accessibility/FOV revisions [G14]. Operation 8 documents per-playlist reward thresholds and top-1,000/top-100/top-player rewards [G15]. | Do not describe Operation 4's rank design as the final Gears 5 system. Tour medals and leaderboard rewards are different progression tracks. |
| E-Day published gameplay/multiplayer overview (2026) | Roadie-inspired sprint entry, slide, mantling; Horde Siege classes, Blitz/Siege session formats; 4v4 versus fair starts, TDM Lives, Crucible and Demolition. [G16,G17] | Treat the overview as the announced design where availability is not separately confirmed. Social/Ranked and rotating “Trick or Treat” are separate; no claim of hands-on testing. |

### Mechanics suitable for SALVO

| Mechanic | Source meaning | SALVO decision |
| --- | --- | --- |
| Roadie run | Hunched committed sprint, traditionally unable to fire; camera control evolved between titles. [G18,G16] | Implemented as optional **Cover movement** custom rule: forward sprint lowers height to 1.48 m, accelerates deliberately, adds 8% speed and 0.24 s recovery. Existing first-person camera; not a copied animation. |
| Cover bracing | Cover posture exposes less of the player and supports shooting. | Crouch + ADS + stationary near real cover reduces spread/recoil with the same custom rule. Server geometry validates it. This is not a sticky third-person cover state. |
| Wall bounce / cover cancel | Rapid cover-entry cancellation and movement between surfaces; **not** repeated airborne wall jumping. [G19] E-Day announces a 1.5 m entry-cancel constraint [G16]. | A bounded grounded push-off is implemented: crouch at cover, move away and jump; 1.1 s cooldown, no air-jump reset. Full cover snapping/corner transitions remain open. |
| Mantle / cover slip / SWAT turn | Different contextual cover transitions. [G18] | Existing SALVO mantling, ladders and ledge systems remain; authored corner links and cover-side animations need separate work. |
| Active reload | Second timed reload press can reward timing or punish a miss. [G18] | Implemented as an optional local Zombies rule: a second reload press in the 55–68% window finishes early; a miss adds 0.75 s, with one attempt per reload. Shared multiplayer still needs replicated timing and balance tests. |
| DBNO / revives / executions | Team survival and finishing rules depend on playlist. | Sublevel Five now supplies solo Quick Revive. Shared multiplayer has no DBNO/revive system; future Guardian/Execution rules require explicit win/respawn conditions and animations. |
| Horde economy/classes | Intermission shopping, defenses, roles and waves. | Existing Holdout economy and solo-to-squad support fit; Survival now separates military Holdout from Sublevel Five Zombies; Contagion moved to Standard multiplayer. Holdout now adds four fixed buildable barricade/sentry sites, repairs, rearming and upgrades using original bounded meshes (HOLDOUT-FORTIFICATIONS.md). Free placement and additional classes remain open. |

Guardian leader respawn control, Dodgeball elimination returns and Gridiron possession/endzone play now have authoritative implementations (VERSUS-MODES.md). Wingman paired survival and OverRun asymmetric objectives remain future work. COMPETITOR-COVERAGE-EXPANSION.md records newly verified historical references and source-specific rules. Seasonal candidates should reuse validated mechanics (weapon rotation, infection, wave modifiers), publish clear rules and remain separate from Competitive.

## Coverage gaps

No exhaustive capture of COD 2007–2018, every Battlefield legacy title, Halo 1–5/Reach, Gears 1–3 retail UI layouts, Gears Reloaded, every Fortnite chapter, mobile/console variants, localized spacing, all current shop rotations or every historical Gears event. Seasonal schedules and live shop availability are not inferred from old announcements. UI references are not a substitute for human usability and match-balance testing. The sources below and the retained raw evidence make the inspected scope reviewable.

## Source index

- [C1](https://blog.activision.com/call-of-duty/2019-10/Getting-Started-in-Modern-Warfare-Controls-and-Settings-PC) MW2019 controls/settings/HUD.
- [C2](https://www.callofduty.com/patchnotes/2023/04/Call-of-Duty-Modern-Warfare-II-Warzone-2-Season-03-Patch-Notes) MWII Season 3.
- [C3](https://www.callofduty.com/blog/2024/10/call-of-duty-black-ops-6-road-to-launch-preload-new-ui-intel) October 2024 HQ UI and BO6 menu screenshot.
- [C4](https://www.callofduty.com/uk/en/blog/2024/08/call-of-duty-optimizing-experience-roadmap) Front-end roadmap.
- [C5](https://www.callofduty.com/blog/2024/11/call-of-duty-black-ops-6-season-one-blackcell-bp-bundles-zombies-announcement) BO6 Season 1 pass.
- [C6](https://www.callofduty.com/blog/2025/01/call-of-duty-black-ops-6-warzone-zombies-season-two-maps-modes-announcement) Season 2 HUD/challenges/content.
- [C7](https://www.callofduty.com/patchnotes/2025/01/call-of-duty-black-ops-6-season-02-patch-notes) Season 2 revisions/events.
- [C8](https://www.callofduty.com/blog/2026/08/call-of-duty-modern-warfare-4-next-highlights-multiplayer-gameplay-systems) MW4 multiplayer reference.
- [C9](https://www.callofduty.com/blog/2026/10/call-of-duty-modern-warfare-4-launch-multiplayer-operators-weapons-equipment-create-a-class) MW4 equipment/class reference.
- [C10](https://www.callofduty.com/blog/2026/10/call-of-duty-modern-warfare-4-ready-for-launch-progression-prestige) MW4 progression.
- [C11](https://www.callofduty.com/patchnotes/2026/10/call-of-duty-modern-warfare-4-launch-patch-notes) MW4 launch notes.
- [F1](https://www.fortnite.com/news/introducing-custom-lobbies-for-games-in-fortnite) Fortnite custom lobbies.
- [F2](https://www.fortnite.com/news/coming-soon-progress-your-fortnite-passes-by-playing-any-experience) Cross-experience pass progression.
- [F3](https://www.fortnite.com/news/fortnite-br-c6s2-competitive-details-new-and-improved-compete-tab) Competitive tab.
- [A1](https://www.ea.com/en-gb/inside-ea/news/battle-pass-update) Apex pass announcement and correction.
- [A2](https://help.ea.com/en/articles/apex-legends/ranked/) Apex ranked guide.
- [H1](https://support.halowaypoint.com/hc/en-us/articles/4408368163348) Halo Infinite menu guide.
- [H2](https://support.halowaypoint.com/hc/en-us/articles/4408373413268) Halo pass/progression guide.
- [B1](https://www.ea.com/news/battlefield-2042-update-notes-6-0) Battlefield 6.0.
- [B2](https://www.ea.com/games/battlefield/battlefield-2042/news/battlefield-2042-update-notes-6-2) Battlefield 6.2.
- [B3](https://www.ea.com/games/battlefield/battlefield-2042/news/battlefield-2042-update-notes-6-3-0) Battlefield 6.3.
- [B4](https://www.ea.com/games/battlefield/battlefield-2042/news/battlefield-2042-update-notes-6-4-0) Battlefield 6.4.
- [S1](https://www.counter-strike.net/brokenfang) Broken Fang.
- [S2](https://www.counter-strike.net/newsentry/529852487375519751) CS2 Premier season revision.
- [V1](https://playvalorant.com/en-us/news/game-updates/progression-update-explainer-faq/) VALORANT progression/accessory store.
- [O1](https://overwatch.blizzard.com/en-us/news/23824003/overwatch-2-explained-battle-pass-shop-hero-unlocks-and-more/) OW2 launch model.
- [O2](https://overwatch.blizzard.com/en-us/news/24188046/enter-the-stadium-get-ready-to-battle/) Stadium overview.
- [O3](https://overwatch.blizzard.com/en-us/news/24191425/enter-the-stadium-climbing-the-ranks) Stadium ranks.
- [X1](https://www.huntshowdown.com/news/developer-insight-upcoming-ui-improvements) Hunt UI improvement plan.
- [X2](https://www.huntshowdown.com/releasenotes/en_US/update-24-patch-notes1750257879) Hunt 2.4.
- [X3](https://www.escapefromtarkov.com/news/id/323) Tarkov 0.16 reference.
- [X4](https://www.escapefromtarkov.com/news/id/351) Tarkov 0.16.9 reference.
- [G1](https://gearsofwar.fandom.com/wiki/Multiplayer) Historical mode inventory (community).
- [G2](https://news.xbox.com/en-us/2011/12/13/gears-of-war-3-raams-shadow-game-add-on/) RAAM's Shadow.
- [G3](https://www.gearsofwar.com/en-us/games/gears-of-war-judgment) Judgment/OverRun.
- [G4](https://www.gamespot.com/articles/gears-of-war-judgment-lost-relics-dlc-announced/1100-6408491) Lost Relics/Breakthrough (contemporary secondary report).
- [G5](https://www.gearsofwar.com/en-us/games/gears-of-war-ultimate) Ultimate Edition.
- [G6](https://www.gamespot.com/articles/how-gears-of-war-4-changed-since-the-beta/1100-6442054) Gears 4 tuning (quotes developer announcement).
- [G7](https://news.xbox.com/en-us/2016/12/01/gears-war-4-december-update/) Gears 4 map rotation/lobbies/pass.
- [G8](https://news.xbox.com/en-us/2019/06/09/gears-5-confirms-september-10-launch-date-tech-test-escape-mode) Gears 5 launch/Escape.
- [G9](https://news.xbox.com/en-us/2019/12/11/gears-5-operation-2-free-for-all-available-today-for-all-players/) Operation 2.
- [G10](https://news.xbox.com/en-us/2020/03/31/gears-5-operation-3-gridiron-available-today-for-all-players) Operation 3.
- [G11](https://news.xbox.com/en-us/2020/07/14/gears-operation-4-brothers-in-arms/) Operation 4.
- [G12](https://news.xbox.com/en-us/2020/11/17/gears-5-operation-5/) Operation 5.
- [G13](https://news.xbox.com/en-us/2020/12/08/gears-5-hivebusters-arrives-december-15) Hivebusters.
- [G14](https://www.gamespot.com/articles/gears-5-patch-notes-include-new-accessibility-options-overhauled-competitive-rankings/1100-6491739) Operation 7 (reproduced patch notes; secondary).
- [G15](https://www.gearsofwar.com/en-us/news/operation-8-drop-2-reveal) Operation 8 rewards.
- [G16](https://www.gearsofwar.com/en-us/news/e-day-gameplay-updates/) E-Day movement overview.
- [G17](https://www.gearsofwar.com/en-us/news/multiplayer/) E-Day multiplayer overview.
- [G18](https://strategywiki.org/wiki/Gears_of_War/Controls) Traditional controls/active reload (community).
- [G19](https://dotesports.com/gears-of-war/news/how-to-wall-bounce-in-gears-5) Wall-bounce explanation (secondary).
