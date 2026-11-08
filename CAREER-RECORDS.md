# Career records

Open **Career → Mode records & match history** in a native-mode lobby. Account and This device are separate sources, with mode filters, wins/losses/draws, early departures, K/D, time played and selectable match details. The dialog uses SALVO's existing typography, colours and controls; desktop, portrait and landscape layouts are verified.

## Recorded data

All 26 native modes use the same eight contribution counters as the match scoreboard: assists, captures, objective time, leader kills, teammate returns, relay deliveries/stops, rescues, intel and earned credits according to the mode's schema. `match-ui.js` owns the labels and units. Map, score, XP, headshots, connected time and Standard/Competitive/custom/modified context accompany each result.

Signed-in account records come exclusively from the authoritative services. Offline records never upload into account progression. This device retains the latest 50 offline native matches, in pages of 20, and lifetime totals per mode. Practice, Theater and online sessions are excluded from this local ledger. Leaving writes one early-departure record; a completed match cannot be written again on returning to the menu. Elapsed time comes from simulation ticks, so pausing does not accrue play time.

Sublevel Five now has its own device-only run history in this dialog: select **This device → Zombies · Sublevel Five**, or open **Run records** in the Zombies lobby. The latest 50 runs and lifetime difficulty totals include completed rounds, round reached, kills, headshots, points and play time. Completed sessions, overruns, early exits and restarts remain separate. See ZOMBIES-RECORDS.md for lifecycle validation and checks. These results never enter native-mode totals or account progression. Existing older local summaries and personal bests are retained, but cannot reconstruct historical individual matches or missing objective counters.

## Services contract

`GET /v1/career` requires the player's Bearer token. Optional `mode=0..25` filters history; `before=<positive match ID>` requests older rows. The response contains all-mode lifetime `modes`, up to 20 `history` rows and nullable `nextBefore`. Filtering and pagination do not change lifetime totals. The endpoint always resolves ownership from the token, ignores supplied account selectors, uses the service's no-store policy, and limits each account to 60 requests/minute. Invalid query parameters receive JSON HTTP 400. The client clears previous data before requests and rejects responses from a closed dialog or changed credentials/service URL.

`POST /v1/matches` still requires the server HMAC. Modern reports include a stable `resultId` (16–96 characters), `rules`, `modified`, and per-player `outcome` and optional eight-element `contributions`. Supported outcomes are `win`, `loss`, `draw`, `left`; absent outcomes retain legacy `won=true` as win and otherwise become unknown. The normal `won` field remains compatible with existing services consumers.

SQLite migration 11 adds match metadata, nullable per-player timing/headshots/contributions, an account/history index and receipt storage. Existing rows remain available. Missing historical metrics display as **not recorded**, rather than zero. Prior wins are recoverable; legacy non-wins do not prove whether the outcome was loss, draw or an early departure. Historical duplicate awards are not repaired retroactively.

One transaction writes the receipt, result rows, XP, ratings and any ranked leave penalties. Repeating the same normalized report returns the original `matchId` and awards with `duplicate:true`, without writing or awarding again. Reusing an ID with a different report returns HTTP 409. SQL write failure rolls back the entire transaction. Older callers without IDs use a canonical recognized-field digest: field order, whitespace and unknown JSON properties do not create another award. Byte-equivalent legacy reports cannot distinguish two otherwise identical real matches; upgrade match servers to stable IDs.

The existing progression plausibility caps remain: 400 kills/deaths per player, score up to 60 per connected second, and bounded XP. Contributions retain exact integer values up to 16,777,215. This pass does not redesign skill ratings or the public top-50 leaderboard.

## Native report lifecycle

The match server allocates a random identity at each match start and keeps a bounded ledger of up to 128 distinct authenticated participants across the match. It samples each account's counters at join, disconnect and match end. Only deltas while that account controls its seat count. Returning to a slot preserves personal totals, headshots and connected simulation time while excluding the replacement bot's intervening activity. Guests are excluded. Concurrent sessions for the same account are rejected; reconnecting during the results screen remains valid.

The server submits one report including participants who left. Departures retain earned statistics, are marked `left`, and receive no completion bonus. Completed reconnects receive the final result. A transient HTTP failure triggers at most three attempts with the same body/ID, so a lost success response cannot repeat awards. This is bounded in-process retry, not a durable delivery queue: a server crash or prolonged outage can still lose an unconfirmed result.

## Verification

- `cargo test --locked --offline --manifest-path services/Cargo.toml`: migration preservation, atomic rollback, duplicate/conflicting reports, ranked penalties, account isolation, cursor boundaries and unknown metrics, alongside the existing service tests.
- `tests/test_match_records.cpp`: nonzero player deltas, bot-baseline exclusion, reconnects, connected ticks, headshots and the participant bound; also run with ASan/UBSan.
- `node server/test_career_services.mjs`: real HTTP authentication, concurrent retries, SQLite restart, all-mode fixtures, actual native-server disconnect/reconnect/leave, results-screen reconnect, duplicate-session rejection and an intentionally lost successful result response.
- `python3 test_career_browser.py`: standalone and modular builds against that real services fixture, a C++ Gridiron delivery, completed native draw, single-commit persistence, account/device separation, pagination/filtering, legacy metrics, expired/stale account handling, keyboard close/focus and mobile bounds.
- `tests/run_regressions.sh`, `server/test_e2e.mjs`, `server/test_versus_services.mjs` and `server/test_combat_state.mjs`: broader regression coverage, including exact native/WASM replay checks.

Run the service fixture before the browser test; it writes private temporary credentials and SQLite data only to `SALVO_TEST_OUTPUT` (default `../pass-career-records`), outside the source tree. Serve the project on localhost port 8776 or set `SALVO_TEST_URL`. The browser test uses headless Chromium and fixture account statistics; these are not human playtest results. Sanitized reports and screenshots ship under `verification/career-records/`.

The simulation and nine optimized menu images are unchanged. Account history requires the updated services and match server on a reachable host. No production server deployment, seasonal history filter or network Zombies support is claimed.

Control adds zone captures, locked segments and zone-defense eliminations. Demolition adds plants, defuses and detonations. Their IDs (24/25) use the existing signed result transaction and contribution storage; no schema migration.
