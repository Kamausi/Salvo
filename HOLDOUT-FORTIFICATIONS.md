# Holdout fortifications

Holdout now includes two fixed barricade sites and two sentry sites on each of the seven current maps. They are match equipment, not a map editor. The sites use SALVO's olive/metal materials and compact objective markers; no image or model downloads were added.

Choose **Survival → Holdout**, walk to a **B** or **S** marker and hold **Use** (F by default, controller X, or touch Use). The existing credit wallet and interaction bar show the next action and its price. Purchases take 0.8 seconds. They are available during preparations and combat when the soldier can safely interact. Release Use between purchases; interruption, insufficient funds and occupied build sites spend nothing.

| Action | Barricade | Sentry |
| --- | ---: | ---: |
| Build / rebuild | 450 CR | 950 CR |
| Repair to full health | 100 CR | 150 CR |
| Refill ammunition below half capacity | — | 150 CR |
| Upgrade grade 1 → 2 | 400 CR | 650 CR |
| Upgrade grade 2 → 3 | 750 CR | 1,000 CR |
| Health, grades 1 / 2 / 3 | 750 / 1,050 / 1,350 | 400 / 550 / 700 |
| Ammunition, grades 1 / 2 / 3 | — | 90 / 120 / 150 |

Repairs take priority over rearming, then upgrades. Upgrades refill health and ammunition. The squad shares each emplacement, but the interacting soldier pays. A revision latch prevents two simultaneous users from paying for different actions under the same displayed quote. Destroyed equipment can be rebuilt at grade 1; it does not retain upgrades. Credits and defenses reset next match.

Barricades physically block movement and fire. Enemy bullets and explosions damage them; friendly structural damage is disabled. Destruction reopens the affected navigation cells. Placement requires connected, clear ground, space from depots/other sites and clearance from existing geometry; building also checks for soldiers occupying the footprint. A site is omitted rather than placed unsafely if future map changes leave no valid location.

Sentries acquire visible enemies in a 28 / 32 / 36 metre range. Each shot costs one round and deals 20 / 24 / 28 body damage at 0.21 / 0.18 / 0.15 second intervals. Walls and teammates crossing the muzzle block shots. Sentry kills and damage credits belong to the builder; they do not extend the builder's weapon killstreak or produce first-person weapon recoil/accuracy events. Empty sentries need rearming. Friendly bots shop for defenses during preparations, repair/rearm and upgrade when they can afford it. Hostiles use their existing weapon and visibility logic to shoot visible defenses, including prioritizing them over more distant soldiers.

## Authority and replay

The shared C++ core owns purchases, collision, health, ammunition, targeting and scoring. `hold-fortifications.inc` uses four fixed slots and bounded loops under the existing simulation clock. No asynchronous gameplay tasks or browser script interpreter were added.

The existing protocol-2 mode block (32 floats) and movement block (33 floats) are unchanged. Holdout negotiates `fortificationStateVersion: 1`; each snapshot appends an **F1** block (two header bytes + 48 floats = **194 bytes**, approximately 3.9 KB/s at 20 snapshots/s before framing). The small full block provides an independent baseline on every update. Ordinary matches omit it. Old clients are refused entry to the new Holdout server with an update message because missing collision would invalidate their movement prediction.

The decoder validates the complete packet. The client restores fortification collision before replaying pending movement inputs. Purchases are never speculated locally. Captured server playback records the same state for every frame and supports seeking through construction/destruction. Older captures lacking the extension hide defenses rather than inventing them. Input replays reproduce authoritative state through the native/WASM simulation; gameplay-changing builds retain the existing replay build compatibility check.

## Verification and remaining work

`tests/test_hold_fortifications.cpp` covers 112 production layouts, use cancellation, prices, shared purchases, repair/upgrades/rebuilds, occupancy, collision/navigation, friendly damage, sentry ammunition/line of sight/attribution, hostile targeting, atomic state imports and bot purchases. `test_hold_fortifications.mjs` compares native/WASM checksums over 10,080 ticks across seven maps and two seeds. Protocol tests reject malformed/truncated data and cover optional capture state. Real-server tests exercise ordinary input purchases, late joins, reconnects, collision recovery and exact replay. Browser checks exercise keyboard/touch purchases, repairs, production rendering and captured playback on both delivery targets.

Human economy/difficulty tuning and physical-device performance remain open. There are no build-anywhere tools, movable defenses, player-defined maps, persistent construction inventory, animated construction workers or additional Horde classes. These defenses belong to native Holdout; Sublevel Five Zombies remains its separate local runtime.

## Engineer role

HOLDOUT-ROLES.md adds a 25% price reduction for the Engineer (rounded down to whole credits) and an eight-meter, sight-checked field repair during combat. It restores 45% of maximum health and up to 30 sentry rounds; it cannot rebuild a destroyed site. Existing ownership, collision, upgrades, firing and purchase validation remain authoritative.
