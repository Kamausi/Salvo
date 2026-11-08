# Season leaderboard

Open **Multiplayer → Competitive → View season leaderboard** after configuring online services. Browse ten players per page, search account names across the selected season, or filter by division. Filtered rows retain their global rank. Your own record shows your global position even below rank 50; **My rank** clears the filters and opens the page containing your account. Players still in current-season placements see their remaining placement matches. The season selector also opens archived ladders; see [RANKED-HISTORY.md](RANKED-HISTORY.md) for preservation, partial legacy data and catalog navigation.

The dialog retains SALVO's olive/charcoal styling, compact statistics and mobile player rows. Large rank numbers fit the rank column. Keyboard focus returns to the opener on close. Requests time out after ten seconds, searches debounce for 300 ms, and newer filters, account/service changes or closing the dialog invalidate older results. Public rankings remain available if the private account-record request fails.

## Ranking rules

Only accounts with at least five ranked matches in the selected season are listed. Currently banned accounts are excluded. Existing ranked SR and progression rules are unchanged. Sort order uses exact stored SR descending, then case-insensitive account name ascending, then account ID. Rounded SR is display-only; two identical displayed SR values can have different underlying ratings. Equal exact ratings have distinct positions, not shared ranks.

Each page response reads counts, ranks and rows from one SQLite snapshot. The current ladder is live: subsequent requests can reflect new match results, bans or season changes. Archived scores are fixed, but current account bans and name tie ordering still affect their public positions. Navigating between pages is not a frozen rank export. Requests past the last page recover to the last available page. Per-playlist ladders remain separate.

## Service contract

- `GET /v1/leaderboard` preserves the old default of at most 50 players. New metadata is additive: `paginationVersion:1`, `total` matching players, `totalPlaced` eligible players, `offset`, `limit`, and `hasMore`.
- `limit=1..50` controls page size; the browser uses 10. `offset` is an unsigned 32-bit row offset. `q` is a trimmed, case-insensitive literal name substring (up to 64 UTF-8 bytes, no control characters); `%` and `_` are not wildcards. `division` accepts the existing seven division names or an empty value.
- `around=me&limit=10` requires the current bearer token and opens the account's page. It cannot be combined with a nonzero offset, name search or division filter. An unplaced account resolves to the first page; the private record explains its placement status.
- `GET /v1/ranked` adds nullable `rank` and `placedPlayers`. The existing soft season reset still applies on current-season account-record reads. Optional `season=N` selects an archive without updating progression; the same season filter applies to public pages and My rank. `GET /v1/leaderboard/seasons` lists available archives.
- Public pages permit 60 requests per IP per minute; private ranked records permit 60 per account per minute. Responses use `Cache-Control: no-store`. Malformed/unknown filters return JSON HTTP 400 errors. No public account IDs or credentials are included.

Migration 13 adds a current-season ranking index without changing existing scores, accounts, friendships or privacy settings. Migration 15 preserves closed-season scores; see RANKED-HISTORY.md for upgrade and rollover behavior. The Rust services binary must be updated to enable these features. Older clients continue receiving their top 50. New clients connected to older services explicitly label the top-50 limit and apply filters/pagination to that available set; services without history support keep a current-season-only view.

## Verification and limits

- `node test_leaderboard.cjs`: versioned page validation, filtered global ranks, bounds, malformed metadata, duplicate rows, legacy responses and filter encoding.
- `cargo test --release --locked`: full-ladder queries, exact-SR ties/division boundaries, literal searches, bans/season/placement eligibility, own position and migration preservation.
- `python3 test_leaderboard_e2e.py`: real authenticated HTTP/SQLite routes, 137-player traversal, filtering below rank 50, live rank changes, season rollover, malformed filters, rate limits and a 10,000-player current-season query fixture.
- `python3 test_leaderboard_browser.py`: both browser builds with real sign-in and service queries, My rank, pagination, filters, old-service fallback, safe text, desktop/mobile bounds, focus, timeouts, malformed private responses and stale results.

The fixture timings are local measurements, not production capacity claims. Page output is bounded; exact global ranks/counts still require work proportional to the eligible season population. No hosted deployment or multi-region performance validation is included. Native match simulation and WASM artifacts remain unchanged.
