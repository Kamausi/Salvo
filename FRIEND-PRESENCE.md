# Friend activity

Sign in, then open **Online → Friends** in a lobby. At tablet/mobile widths, expand **Online & friends** beneath Squad to reach the same controls. Accepted friends show **In lobby**, **Playing**, **Away**, or **Offline** beneath their names. **Online friends** includes lobby, playing and away states; name filtering and party invitations work on that list. The compact labels use SALVO's existing typography and olive/charcoal palette, with text as well as status dots.

**Show my activity to friends** is an account preference, enabled initially and saved in SQLite. Turning it off immediately makes the account appear Offline to friends, including while other tabs are open. Turning it back on takes effect on the next client report. Pending requests and unrelated accounts never receive activity. The response exposes no last-seen time, map, game mode, server address or location.

Activity is client-reported presentation data. It grants no party access, match access, rewards or progression and does not establish authoritative match participation. Visible menus report lobby; gameplay, paused/results views and Theater report playing; a hidden document reports away. Suspended mobile tabs can become Offline when their reports expire.

## Lifecycle and limits

- Each signed-in browser instance reports at most once per second on state changes and normally every 20 seconds. Anonymous clients make no presence requests.
- Reports expire after 60 seconds or at token expiry, whichever comes first. Invalidated sessions and currently banned accounts are hidden when a friend reads their list. Service restarts clear all transient activity while retaining friendships and preferences.
- Multiple instances aggregate as Playing → In lobby → Away → Offline. Closing or signing out of one instance cannot clear another. An ordered Offline report is attempted on sign-out, service/account change and page exit. Expiry handles crashes and failed exit requests.
- Instance sequences reject older or duplicate reports. Offline records remain until expiry to prevent delayed older heartbeats resurrecting an instance, including across visibility toggles. Reports while hidden retain only Offline ordering records. This is ordering within the 60-second retention window, not an unbounded history.
- The service holds at most 8 unexpired instance records per account and 10,000 total. Offline tombstones count toward those limits, so repeated rapid reloads can temporarily reach capacity. The endpoint permits 120 reports per account per minute; visibility changes permit 10.
- Heartbeat requests time out after 8 seconds, retry after 20/40/60 seconds on transient failure, and stop on authentication failure or an unsupported endpoint. Account/service changes isolate in-flight results. The Friends list refreshes every 15 seconds while open and on return to a visible tab; Refresh is also available.

No activity data or heartbeat instance IDs are written to browser storage. Only the account visibility preference is persistent on the server. Existing friend and party operations remain independent of presence availability.

## Service contract

All routes use the existing bearer authentication and no-store responses.

| Route | Contract |
| --- | --- |
| `POST /v1/presence` | `{v:1, instance, seq, state}`. Instance: 16–48 ASCII letters/digits/hyphens. Sequence: integer 1 through JavaScript's maximum safe integer. State: `lobby`, `playing`, `away`, `offline`. Unknown fields are rejected; identity comes only from the token. Returns `{v:1,ok:true,sharePresence,ttl:60}`. |
| `POST /v1/friends/presence` | `{v:1,share:boolean}` saves the caller's visibility preference. |
| `GET /v1/friends` | Adds `presenceVersion:1`, the caller's `sharePresence`, and `presence` on accepted friend rows only. Existing requests, invitation inbox and party fields remain. |

Migration 12 adds `accounts.share_presence` without resetting accounts, progression, career history or friendships. Deploy the rebuilt Rust service and client together. The fresh services binary was built with Rust 1.88.0 from locked dependencies; native C++/WASM rules and the match protocol are unchanged. This is an in-process presence store: multiple services replicas would need a shared store or sticky routing. No hosted deployment is included.

Older services remain usable: the new client displays **Status unavailable**, hides the visibility control and stops unsupported heartbeat retries. Older clients make no reports, so the new service shows them Offline.

## Verification

- `node test_friend_presence.cjs`: cadence, transitions, single in-flight report, backoff, legacy endpoints, ordered leave, account/service isolation, stale response cancellation and page exit/resume.
- `cargo test --release --locked` in `services/`: expiry, duplicate sequences, capacity, multiple instances, token validity, friend visibility and schema migration, alongside existing service tests.
- `node test_friend_presence_e2e.mjs`: real authenticated HTTP routes, privacy, state aggregation, ordering, opt-out, restart persistence, password recovery revocation, bans, capacity/rate limits and actual 60-second expiry.
- `python3 test_friend_presence_browser.py`: standalone and modular clients with real services; sign-in, all four statuses, online/name filters, saved visibility, deployment/return, backgrounding, exit/resume, sign-out, old-server fallback, compact lobby access, disclosure-key isolation from deploy/ranked shortcuts and desktop/mobile bounds.

Current results and reviewed screenshots are recorded in `FRONT-END-VERIFICATION.json`. Physical mobile background policies and multi-region hosting require separate deployment testing.
