# Weapon comparison

In **Loadout**, open a primary weapon, secondary weapon or attachment selection,
then choose **Compare weapons** in the picker. The panel compares the equipped weapon with
a candidate build before you change the class. Both sides include their selected
attachment effects. A different weapon starts without attachments; selecting the
equipped weapon copies its current attachments into the draft.

Choose attachments in the panel or clear the draft's attachments. Primary builds
allow two attachments, or three with Gunfighter; secondary builds allow one.
The draft shows the resulting class cost without removing equipment to fit Pick 10.
Locked weapons and level-locked attachments can be previewed, but cannot be applied.

Damage, Fire rate, Range, Mobility and Control use SALVO's existing relative
0–100 ratings. Their differences are not measured damage, time-to-kill or a
simulation benchmark. The panel reuses the existing weapon silhouettes and
introduces no artwork downloads.

Range and Control change with the existing attachment rating calculations.
Attachment benefit and penalty descriptions also show magazine, reload and spread
effects, which do not change those five ratings. The comparison does not invent
damage or mobility bonuses for those effects.

Browsing, changing the candidate, editing its attachment draft and closing the
panel leave the class, attachments, ownership and credits unchanged. Unlocking
remains in the existing weapon selection interface. **Apply build** checks weapon
ownership, attachment levels and limits, slot eligibility and Pick 10 again before
saving the weapon and attachments together. A refusal applies neither part.
The panel can apply changed attachments to the already-equipped weapon; an
unchanged build needs no save. Ordinary weapon selection still preserves the
attachments when you select the equipped weapon again.

Primary and secondary slots have their normal weapon lists. Overkill expands
the secondary list and excludes the current primary. The comparison is tied to
the class and slot that opened it; a changed class or session cannot apply an
old selection. Keyboard, touch and controller navigation use the existing SALVO
controls. Back/Escape or controller B/Start closes the panel without deploying,
including when the Tactical gameplay controller layout is selected.

This implements the weapon-comparison portion of the Hunt UI pattern already
documented in COMPETITOR-UI-RESEARCH.md. It is not a new retail-menu capture or a
claim of complete loadout-comparison parity. Saved whole-class comparison is documented in CLASS-COMPARISON.md. Live
measured damage/TTK comparison remains separate; analytical range preview is covered below.

Verification is recorded in FRONT-END-VERIFICATION.json and
`verification/weapon-build-compare/`, with the original comparison evidence in
`verification/weapon-compare/`. The focused tests exercise isolated drafts,
ownership/slot/attachment restrictions, atomic class updates, lifecycle cleanup
and desktop/touch layouts in both browser builds. Native simulation, protocol,
services and the isolated Zombies runtime are unchanged.

## Damage at range

Expand **Damage at range** inside the comparison dialog. Select a distance from 0 to 139 metres, body or head hits, and a 100 HP or 30 HP baseline. Both builds update as you browse weapons and draft attachments. This preview never starts a match, spends credits or changes equipment.

The build extracts damage, falloff distances, head multiplier, magazine, reload, ADS duration, sprint-to-fire and nominal RPM from `sim.cpp`. Long barrel and suppressor multiply damage range; extended magazines use the native integer capacity rule; fast magazines apply the native reload multiplier. Perks are excluded. Existing five-bar ratings remain relative ratings and are not converted into damage.

Damage arithmetic follows native Float32 operation order. Hits-to-kill repeatedly subtracts unrounded damage from health; only displayed values are rounded. For single-pellet weapons, **Nominal TTK** is nominal first-hit-to-last-hit time at the listed RPM, assuming every hit lands in the selected zone and all required shots fit in one magazine. A one-hit elimination shows zero: acquisition and firing the first shot are outside that interval. Semi-automatic and burst weapons assume ideal repeated trigger pulls. Actual input timing, fixed-step scheduling, spread, armor, penetration, regeneration, perks and special-mode damage rules can change the result. Reload-dependent timing is not estimated.

The shotgun shows individual pellet damage and pellet count, with no shots-to-kill or TTK estimate. The launcher shows handling only; explosive damage is not represented by its weapon-table damage fields. Crossbow figures follow SALVO's current native hit rules. This is an analytical baseline, separate from the existing measured practice results and from the independent Sublevel Five weapon rules.

Keyboard, touch and the comparison dialog's controller navigation operate the disclosure and inputs. Collapsed controls cannot take controller focus. Closing or changing loadout context discards the temporary range selections with the attachment draft.

Verification: `test_weapon_damage.cjs`, `tests/test_weapon_damage_source.py` and `test_weapon_damage_browser.py`. The native test fixture compiles the existing simulation with floating-point contraction disabled, then exercises actual attachment derivation and hit events. It does not replace the production simulation or server binaries. Current reports are under `verification/weapon-damage/`; prior comparison reports remain historical evidence.
