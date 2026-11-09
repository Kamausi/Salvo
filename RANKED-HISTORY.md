# Ranked season history

Open **Multiplayer → Competitive → View season leaderboard**, then choose a recorded season. Search, division filters, ten-player pages and **My rank** all stay within that season. **Current** returns to the live ladder. The selector fetches up to 20 past seasons at a time; **Earlier seasons…** and **Recent seasons…** navigate that catalog without changing the displayed ladder.

Archived personal records show the recorded SR, wins and matches. Accounts that never played that season receive an explicit missing-record message. Unfinished placements are labelled as unfinished historical placements. Old services without the catalog endpoint keep the existing current-season experience.

## Preserving results

SQLite migration 15 adds `ranked_seasons` and `ranked_history`. On service startup, before accepting requests or allowing lazy ranked resets, one transaction copies retained older-season records, closes those seasons and records the configured current season. It includes inactive players, unfinished placements and banned accounts with at least one ranked match. Repeating startup does not overwrite archived scores or closure timestamps. A failed archive aborts startup and rolls the transaction back.

Seasons tracked by this implementation have `coverage:"tracked"`. On the first upgrade, surviving older records have `coverage:"retained"` and appear as **Partial**. Results that an earlier service already reset cannot be recovered. A season with no surviving record and no tracked metadata is unavailable; the service does not invent an empty historical ladder for it.

Archived scores, match counts and wins are fixed. Public eligibility still excludes accounts currently banned and requires five placements. Names and exact-rating tie ordering use the current account table, so historical **positions can change** after a ban, expiry or name change. This is a recorded-score archive, not a frozen rank/reward export. Deleting an account also removes its associated archived scores.

The existing live SR soft reset, placements, match awards and penalties are unchanged. Historical reads do not reset or update progression. The shared native/WASM simulation, network protocol and replay build ID remain unchanged.

## Service interface

| Route | Access | Behavior |
| --- | --- | --- |
| `GET /v1/leaderboard/seasons[?before=N]` | Public | `archiveVersion:1`, `currentSeason`, at most 20 descending closed seasons, `hasMore`, and nullable `nextBefore`. Each season includes `season`, `closedAt` and `coverage`. |
| `GET /v1/leaderboard?season=N&limit=10` | Public | The existing ranked page/filter contract for the selected season. Omitting `season` selects the live season. |
| `GET /v1/leaderboard?season=N&around=me&limit=10` | Bearer token | The signed-in account's page in that season. Name/division filters and nonzero offsets cannot be combined with `around`. |
| `GET /v1/ranked?season=N` | Bearer token | The account's archived record, including `recorded`, nullable `rank`, and `placedPlayers`. An absent personal record has `recorded:false`. Omitting `season` preserves the current-season endpoint. |

Archived pages and private records add `archiveVersion:1`, `archived:true`, `historyCoverage` and `closedAt`. Current leaderboard pages add `archived:false`, `historyCoverage:"live"` and `closedAt:null`; existing live private-record fields remain compatible. All responses use `Cache-Control: no-store`.

Season IDs must be integers from 1 through 1,000,000,000. Future, malformed, duplicate and unknown query fields return HTTP 400. A past season without a recorded archive returns HTTP 404. Catalog cursors must be between 1 and the configured current season; a cursor is exclusive. Public page and catalog routes each allow 60 requests per IP per minute; private ranked reads retain 60 requests per account per minute. Ladder output remains bounded to 50 players (10 in the browser). Exact ranks/counts still require work proportional to the eligible season population.

## Operating a season change

Back up SQLite before upgrading. Keep `SALVO_SEASON` at the current value when installing this version. To advance later, finish/drain ranked matches, stop the service, back up the database, increase `SALVO_SEASON`, and restart. Closure time is the successful startup time; there is no automatic calendar rollover. Match reports still use the service's configured season at receipt, so this change does not add cross-season attribution for late reports.

Startup rejects a configured season below the highest known season before accepting requests. Reopening closed records requires restoring the corresponding database backup and configuration together. All processes sharing a database must use the same season; overlapping processes with different season settings are unsupported.

## Verification

- Four Rust history tests cover migration from 14, inactive/unplaced records, partial legacy data, idempotence, rejected rollback, transactional failure and 45-season catalog traversal. The full locked-source release suite passes 46 tests.
- `node test_ranked_history.cjs` checks versioned archive identities, catalog bounds/cursors, legacy compatibility and season-preserving My rank URLs.
- `python3 test_ranked_history_e2e.py` runs real HTTP/SQLite rollover through seasons 7, 8 and 9, compares archived records after live updates/restarts, checks bans, missing records, invalid queries and refused rollback.
- `python3 test_ranked_history_browser.py` checks both browser builds with real sign-in, catalog pagination, archived search/division/My rank, partial records, stale responses, old services and desktop/mobile layouts.
- Existing leaderboard browser/HTTP, signed career-result/reconnect/retry and direct-message persistence tests run against the rebuilt service. See `FRONT-END-VERIFICATION.json` for exact evidence.

Per-playlist ladders, automated season scheduling/rewards, restoration of already lost history and hosted production validation remain separate. Local browser screenshots do not establish physical-device performance or human usability.
