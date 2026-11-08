# Holdout squad roles

Holdout's four defender roles are shared native/WASM gameplay rules. Choose a role in the Holdout lobby or, during preparation, in Pause. This closes the basic squad-role gap identified in COMPETITOR-COVERAGE-EXPANSION.md. These are SALVO abilities and tuning; they are not a reproduction of a particular Gears Horde class system.

| Role | Field ability | Passive | Recharge |
| --- | --- | --- | --- |
| Vanguard | Give standing allies 35 armor, capped at 75 | — | 60 s |
| Medic | Heal standing allies 50 HP; stabilize downed allies to at least 10 s remaining | Revive in 2 s with 60% maximum health | 45 s |
| Engineer | Restore 45% maximum health to built fortifications; add 30 sentry rounds | 25% off construction, repair, rearming and upgrades | 45 s |
| Support | Refill both weapon magazines and one lethal/non-stim tactical charge | Resupply depot costs 100 CR | 40 s |

Abilities use the existing field-upgrade control: **X** by default, **D-pad Down**, or the touch field button. Keyboard rebinding is respected. They replace the loadout field upgrade only in Holdout. The compact equipment HUD shows the role, readiness and remaining recharge. The lobby uses the existing olive/charcoal controls and a two-column role selector.

All effects require an active combat wave, a living, non-downed defender on a grounded surface, targets within 8 m and unobstructed sight. Medic stabilization does not revive someone or remove the one-down-per-life limit. Support does not manufacture stims, change weapons or exceed equipment capacity. Engineer cannot reconstruct destroyed fortifications; use the existing purchase point for that. Prices round down to whole credits (337 CR for an Engineer barricade, 712 CR for a sentry).

An attempt with no eligible effect costs no recharge. A successful activation affects every eligible ally/site in range, including the acting defender when applicable. Role changes are rejected during combat or while incapacitated, airborne, traversing, firing, reloading or purchasing. Switching in preparation applies at least 10 s recharge and cancels the old purchase hold. Death, respawn and seat reconnection retain the role, recharge and match-use count. A new match resets them. Recharge follows the existing simulation clock and freezes while dead or while local play is paused; pausing an online client does not pause its server.

Defender bots start as Medic, Engineer and Support in slots 1–3. They evaluate a bounded need check every 30 ticks, staggered by slot. They heal injured teammates, stabilize casualties, resupply low ammunition, rally threatened allies and repair damaged/understocked structures within reach. Their existing movement, shopping and rescue logic remains responsible for reaching positions. No new class skill tree, permanent role level, role matchmaking reservation or authored ability animation is included.

## Authority and replay

- `hold-roles.inc` owns fixed-size role/use arrays and uses the existing per-soldier field cooldown. Roles, use counts and cooldowns are in the Holdout checksum.
- Input kind 3 retains argument 0 for activation; arguments 1–4 request Vanguard through Support. The server checks the argument, phase, posture, range, targets and cooldown. Clients cannot supply damage, healing, prices or target lists.
- Updated clients advertise `holdRoleStateVersion:1`. Holdout welcomes require it and `fortificationStateVersion:1`. Non-Holdout packets do not carry the extension. Mixed-playlist transitions retain negotiated capabilities and reject incompatible clients before seating them in Holdout.
- The H1 extension is **66 bytes**: bytes `72,1`, then sixteen little-endian floats arranged as four `[viewerRelativeSlot, role, cooldownSeconds, uses]` rows. Empty rows are `[-1,0,0,0]`. The browser rejects truncation, non-finite values, out-of-range fields and duplicate seats before applying the snapshot. Abilities are authoritative; the client does not predict their rewards.
- Deterministic server replays reproduce the input requests and all role effects. Scripted presentation captures declare `holdRoleStateVersion:1` and include a bounded 16-float role block per frame. Older captures without the extension remain playable with role data omitted. Deterministic recordings remain tied to the simulation build that created them; keep the previous build to play its older deterministic recordings. Scripts and the interpreter remain backend-only.

## Verification

`test_hold_roles.mjs` runs the same 13 rule cases in native and WASM targets, plus 10,080 combat ticks and 336 checksum comparisons across seven maps/two seeds. It checks selection restrictions, all abilities, occlusion, empty attempts, exact purchase deductions, revival timing, cooldown/death/reconnect retention, reset, bot decisions and viewer-relative exports. Fixture hooks are absent from the shipping binary. `test_hold_roles_protocol.cjs` exercises malformed network and capture data.

`server/test_hold_roles.mjs` drives real input packets against the production native server, checks four selections, the combat lock, armor results, late joins, reconnects, cooldowns and exact WASM replay, then repeats with a backend modifier and presentation capture. `test_hold_roles_browser.py` exercises the shipped standalone/modular builds, keyboard and touch, discounted construction, field repair, healing, role changes and capture seeking. FRONT-END-VERIFICATION.json records the actual completed checks and screenshots. Balance still needs human co-op playtests; headless checks do not establish physical-device performance.

The mobile field button now sits below the killstreak strip, clear of other equipment controls. Browser touch testing exposed overlapping activation targets in the previous layout. The HUD cooldown ring is quantized to avoid rebuilding its markup every simulation tick.
