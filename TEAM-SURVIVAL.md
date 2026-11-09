# Downed teammates and revives

Holdout defenders (15), Extraction defenders (20), Guardian (21), Dodgeball (22) and Gridiron (23) now share native/WASM down-but-not-out rules. These are SALVO rules informed by the team-survival gap in COMPETITOR-COVERAGE-EXPANSION.md; the timings below are not claims about every Gears or Call of Duty release. Standard multiplayer keeps these modes outside ranked. Solo Battle Royale and the separately integrated Sublevel Five Zombies keep their existing rules.

## Playing

- A first lethal enemy body shot downs you when an upright teammate remains. You have **35 downed health**, **18 seconds** to be rescued, and a **0.65 m/s prone crawl**. You cannot shoot, reload, use equipment, heal, board vehicles or collect objectives while downed.
- A teammate holds the existing **Use** control within **2 m** for **3 uninterrupted seconds**. The actual map must allow sight and a walking line between both players, at a similar height. Releasing Use, moving, jumping, sprinting, firing, reloading, switching weapons, using equipment or taking damage interrupts the rescue. Damage to the casualty also interrupts it. A second helper cannot accelerate the hold or inherit another helper's progress.
- A successful rescue restores **40% maximum health**, gives **75 score** to the helper and grants no damage immunity. Each life allows one down; a second lethal hit eliminates you. Respawning resets this allowance. Holdout also resets it at a new wave and recovers remaining casualties during the preparation transition.
- Headshots, melee, explosions/streak damage, self-damage, damage of at least 200 after mode/armor modifiers, being in a vehicle, hardcore, and having no upright teammate bypass the down. Solo players therefore retain ordinary deaths. Enemies can finish a casualty with further damage; no cinematic execution is added.
- Downs award no kill, death or elimination ticket. A finisher gets the kill; if the timer expires, credit goes to the original attacker. Existing assist rules still apply. A squad with no upright teammate is eliminated immediately, except while an already-earned Dodgeball return is pending.

The existing interaction bar shows the hold or remaining bleedout time. Nearby friendly casualties have a small `+` marker and a minimap marker. No enemy casualty marker is revealed through walls. Downed players use the existing prone rig; helpers kneel and lower their weapons. This is procedural presentation, not a new authored medical or execution animation. First-person weapons and the crosshair hide while incapacitated or actively reviving. Keyboard, controller and touch share Use.

In Holdout, the Medic role changes its own rescue to **2 seconds / 60% maximum health**. The progress bar uses the actual helper’s duration. Its Triage ability can stabilize a casualty to at least 10 seconds remaining but cannot revive them. All other modes and roles keep the timings above. See HOLDOUT-ROLES.md.

## Mode interactions

| Mode | Behavior |
| --- | --- |
| Guardian | A downed leader still permits ordinary teammate respawns. Only elimination removes that protection. A team with no upright player and no eligible rescue loses the round. |
| Dodgeball | A down grants no return. An elimination returns the oldest eligible teammate as before. Already scheduled returns keep a downed teammate eligible until that return arrives or the bleed timer expires. |
| Gridiron | Going down immediately drops the relay and cancels endzone progress. Casualties cannot pick it up or score. |
| Holdout | Only defenders can be downed. Rescue takes precedence over nearby depots. Downed players cannot buy or receive health from resupply. Existing wave and reinforcement rules remain. |
| Extraction | Only defenders can be downed. A casualty counts as a surviving squad member but cannot satisfy the exit hold. Rescue takes precedence over caches; the squad must recover its teammate before extracting together. |

Bots select the nearest eligible casualty within 28 m, using existing navigation. A nearby visible standing enemy within 12 m takes priority. A closer bot under threat does not block another safe rescuer. One bot claims a casualty at a time, and a human already holding a valid revive takes priority. These rules are bounded heuristics, not proof of human-level rescue judgment or competitive balance.

## Interface and replay

`team-survival.inc` owns all rules. `team-survival-ui.js` only presents authoritative state. Entity flag bit 17 (`131072`) indicates a down; bit 18 (`262144`) indicates an active revive. The 40-float self block uses fields 24/28/29 for revive fraction, viewer-relative target plus one, and remaining bleedout seconds, only in supported non-hardcore modes. Mode-event subtypes 45/46 carry down/revive notifications with viewer-relative player indices. The existing 24-float entity, 33-float movement and 30-float weapon layouts stay intact, as do protocol 2 and weapon schema 1.

The client restores incapacitation flags before replaying pending movement/weapon inputs. Combat intent cancels a predicted revive; downed clients cannot predict shots or switch weapons. The dedicated server still decides damage, progress, rescue and elimination. The simulation checksum covers down and revive state. This changes the replay build ID; use the matching client/server build for native re-simulation. Captured presentation playback remains separate.

## Verification and remaining work

`test_team_survival.mjs` compiles the same test-only fixture for native and WASM, compares checksums, and verifies that fixture damage hooks are absent from shipped `sim.wasm`. It covers interrupted holds, walls, height, no double awards, finisher assists, class/reconnect survival, solo/hardcore exclusions, objective interactions, bot rescues on all seven maps, view remapping and prediction lockout. The browser test creates downs with actual weapon inputs in the shipped builds and exercises outgoing/incoming rescues on desktop and touch layouts. Existing versus/co-op parity, native rules, server replays and regression checks are rerun for this build; see FRONT-END-VERIFICATION.json for the final evidence and limitations.

Full sticky cover, corner transitions, authored wall-bounce animations, cinematic executions, replicated active reload, additional seasonal variants, production hosting and human balance/playtesting remain open. No player scripting or map-building interface is added.
