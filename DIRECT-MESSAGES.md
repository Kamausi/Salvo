# Friend messages

Sign in, open **Friends**, then choose **Messages** beside an accepted friend. Conversations use the existing SALVO dialog styling, with older-history and refresh controls. The latest 200 messages per friendship are saved on the configured services instance, including messages sent while the recipient is offline. Each page contains at most 30 messages. Unread counts appear in Friends and on its lobby button; there are no gameplay HUD pop-ups or message sounds.

**Allow messages with friends** is an account preference, enabled initially. Turning it off prevents sending and receiving new messages while leaving existing history readable. Either participant can disable the conversation. Removing a friend deletes the shared history and both read cursors; accepting a new request starts an empty conversation. Account bans prevent sending. Existing party-chat mutes are specific to party chat; this preference and friendship removal control direct messages.

Every read, send and read acknowledgement authenticates the account and checks the accepted friendship again. Sender identity comes from the authenticated session. Pending requests, unrelated accounts and removed friendships cannot read or send. Text is limited to 240 Unicode characters without control characters and is rendered as plain text. Responses use `Cache-Control: no-store`; the client stores neither drafts nor message history in browser storage. Messages are stored as ordinary SQLite text, accessible to the service operator; this is not end-to-end encryption.

The client polls only while the conversation is open in a visible lobby. It marks the latest fetched message read only when the view is at the bottom. Older-page navigation preserves scroll position, and incoming messages do not scroll a reader away from older history. Read positions are private to each reader and monotonic; they must reference a real message in that conversation. Read receipts are not exposed to the other participant.

Closing, changing account/service, leaving the lobby or leaving the page cancels requests and clears local content. Late replies cannot reopen a conversation. Sends are never automatically retried. If an acknowledgement is lost, refresh before retrying; the unchanged draft retains its random request ID so a manual retry does not insert another copy while the original is in the retained history. Changing the draft or reopening the conversation creates a new request ID. Requests time out after eight seconds.

## Service contract

- `GET /v1/friends` adds `messageVersion: 1`, `allowMessages` and accepted-row `unreadMessages`.
- `GET /v1/friends/messages?target=<account>` returns the latest 30 messages. Use either `before=<id>` for older rows or `after=<id>` for new rows. Cursors are exclusive; messages are ordered by increasing ID. Bounds and the reader's own `readThrough` accompany each page.
- `POST /v1/friends/messages` accepts `{v:1,target,text,nonce}`. A 16–64 character ASCII alphanumeric/underscore/hyphen nonce is scoped to the authenticated sender and retained message. Reusing it for another body or recipient fails.
- `POST /v1/friends/messages/read` accepts `{v:1,target,through}`.
- `POST /v1/friends/messages/preference` accepts `{v:1,allow}`.

Fixed-window budgets per account per minute are 20 send attempts, 90 history reads, 120 read acknowledgements and 10 preference writes. Retention and the existing 100-relationship limit bound conversation storage per account. The limiter is per process, not distributed protection. No attachments, message edits, search, global chat, clans or voice are added.

Migration **14** adds the account preference, message table, pair index and reader cursors. Foreign keys cascade conversation deletion with friendship removal. It preserves existing accounts, friendships and ranked data. Back up the services SQLite database before upgrading; this is a forward schema migration, with no automatic downgrade. Deploy the updated services binary and client together to enable messages. An older service leaves the client's message controls hidden. Match-server, simulation, replay and gameplay protocol binaries are unchanged.

## Verification

Current results and fingerprints are in `FRONT-END-VERIFICATION.json`.

- Rust unit tests: migration from schema 13, account preservation, restart persistence, consent, preferences, bans, private reads, pagination, retention, retry identity, cursor validation and removal.
- `node test_direct_messages.cjs`: Unicode limits, hostile response validation, literal markup, page ordering/merging, retention and duplicate rows.
- `node test_direct_messages_e2e.mjs`: actual authenticated HTTP endpoints, forged sender rejection by derivation, third-party isolation, no-store, nonce scope, restart, preferences, 200-message retention, monotonic reads, removal and rate limiting. A stopped-service SQLite fixture supplies the long history before production pagination and pruning are exercised.
- `python3 test_direct_messages_browser.py`: both clients with real local services, sign-in/send, unread state, history pages, reading while scrolled up, lost-acknowledgement retry, preferences, literal markup, request cancellation, account/service isolation, old-service fallback, friendship revocation and desktop/mobile bounds.

Local verification does not deploy a live service or measure physical-device performance. Human usability checks, message reporting/moderation workflows and multi-replica operation remain separate.
