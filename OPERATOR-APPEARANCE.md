# Operator appearances

Select an operator in **Loadout → Operator Kit** and catalog camos through the
existing weapon appearance controls. All five kits, including Nightshade, now
travel with the player's online seat. The third-person primary and secondary
weapons use that player's selected catalog finishes across all eleven weapons.
Selections apply when joining a new session; reconnecting restores the accepted
selection for the reserved seat, including its catalog finish in the local
first-person view. The menu operator updates its finish immediately when the
selection changes, without rebuilding the character.

## Presentation and ownership

The server accepts a bounded profile containing a kit, a server-generated
appearance seed and eleven finish IDs. The seed keeps body proportions, skin,
gloves and equipment variations consistent between clients and playback.
Ally/enemy colors still follow the viewer's team. None of these values affects
hitboxes, movement, damage, weapon rules or the simulation checksum.

The renderer uses the existing catalog textures and shared soldier geometry.
Per-instance uniforms select each weapon's coating; the mask excludes skin,
uniforms and equipment. Gold/Prism material properties and the six animated
finish families are supported. Animation follows simulation/network/replay
time and rewinds with Theater. Owned soldier materials are disposed when an
appearance changes; cached geometry and catalog textures remain shared.

Catalog unlock filtering runs in the existing browser progression code. The
server validates IDs and ranges; it does **not** verify ownership of unlocks or
store purchases. Custom Paintshop images (finish 30), stickers, emblems and
charms are not in this network profile. A custom Paintshop finish appears as
Factory to other players. Existing local first-person Paintshop use remains.

## Protocol and lifecycle

`appearanceVersion:1` and `appearance:[kit,seed,finish0,...,finish10]` are additive
hello fields. The 13 entries must be finite integers: kit 0–4, seed uint32 and
finishes 0–29. The server replaces the submitted seed. Its existing QuickJS JSON
parser validates the whole structure under memory and stack limits; profiles
cannot contain asset URLs, image payloads, code or additional words.

Modern welcomes and roster messages include full canonical-slot `appearances`
rows. Clients validate these before applying them and map canonical slots to
their local viewpoint. This metadata does not enlarge the 20 Hz binary gameplay
snapshot. Older clients without the capability use seeded default appearances;
older servers remain usable with local/default presentation, without claiming
cross-client appearance agreement.

A disconnected player's replacement bot retains the accepted appearance during
the 60-second reconnect reservation. A successful resume keeps it even if the
browser's local selection changed. Explicit leave or reservation expiry resets
the slot to its seeded bot appearance and broadcasts a roster update. Connected
players keep their profiles when a playlist moves them to different slots or a
different roster size.

## Killcams and recordings

Live killcam frames retain immutable appearance-row references alongside their
position history. A player leaving or being replaced during the killcam no
longer changes the recorded actor.

New offline replay headers include the local profile. Server recordings include
`appearanceVersion`, `appearanceCount` and a chronological
`appearanceLog:[tick,canonicalSlot,profile][]`, with a full tick-zero baseline.
Both deterministic native replays and backend-script presentation captures
support it, including forward/backward seeking and nonzero viewing slots. The
log is limited to 4,096 entries; admission leaves room for occupied seats to
depart and rejects new admissions at that bound instead of silently dropping
history. The recording parser rejects invalid profiles, counts, slots, ticks
and incomplete baselines.

Older recordings without appearance metadata use seeded defaults. Their true
historical cosmetic selections cannot be recovered. The gameplay WASM and replay
build ID (`1ar51mt`) are unchanged by this pass.

## Verification and remaining scope

- `test_appearance.cjs`: validation, immutable rows, all 32 viewpoint mappings,
  bounded timeline validation, seeks and legacy fallback.
- `server/test_appearance.mjs`: real native server admission, invalid data,
  legacy/late joins, resume, explicit leave, native/WASM replay and scripted
  presentation capture.
- `server/test_appearance_lifecycle.mjs`: real 60-second expiry and connected
  profiles through multiplayer-to-Holdout reseating.
- `test_appearance_browser.py`: two production Chromium clients for each build,
  canonical body/finish agreement, reconnect, historical killcam, both weapon
  bindings/LODs, all 30 catalog materials, animated finish rewind, resource
  disposal and local/native/captured Theater playback.
- `test_nightshade_browser.py`: all eleven weapon grips, idle/movement/reload
  deformation, cuff contact, LOD, selection persistence and disposal.

Desktop 1920×1080 and landscape 844×390 screenshots retain the existing SALVO
layout. These checks use software WebGL; physical-device performance and human
visual/playtesting remain open. No new assets, authored animations, UI panels,
map editor or player scripting were added. Zombies remains its separate local
runtime. Online play still requires a host.
