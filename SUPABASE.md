# Cloud saves with Supabase

SALVO can keep a player's progress in a Supabase project, so it follows them between browsers and devices. The feature is optional. Until a project is configured, the game behaves exactly as before and makes no network requests for it.

## What players get

**Settings → Cloud save** lets a player:

- **Sign in or create an account** with an email and password (Supabase Auth).
- **Upload to cloud:** copy this device's progress to their account. This replaces the previous cloud copy.
- **Download to this device:** replace this device's progress with the cloud copy, then reload the game.
- **Undo download:** restore what the device had before the last download.

A save contains every item the game keeps in browser storage under `salvo.`. That covers:
- progression, credits, unlocks and weapon finishes
- loadouts and classes
- settings and controller profiles
- challenges and challenge history
- career and Zombies records

These device-only items are left out:
- the SALVO services sign-in (`salvo.token`, `salvo.user`)
- server addresses (`salvo.svcUrl`, `salvo.netUrl`)
- the saved Theater replay (`salvo.replay`)

Syncing is manual and the last upload wins; nothing is merged. A player who plays on two devices should download before playing and upload afterwards.

This is separate from SALVO's own online services (the Rust backend for ranked, parties, friends and the leaderboard). Signing in to cloud save does not sign in to those, or the other way round.

## Set it up

### 1. Create a project

Create a project at [supabase.com/dashboard](https://supabase.com/dashboard). Any region works; pick one near your players.

### 2. Create the table

Apply `supabase/migrations/20261116000000_cloud_saves.sql`. Use either of these:

- **Dashboard:** open **SQL Editor**, paste the whole file, and click **Run**.
- **CLI**, from the repository folder:

  ```sh
  npx supabase login
  npx supabase link --project-ref <your-project-ref>   # the ref is in your project's URL
  npx supabase db push
  ```

The migration creates `public.player_saves` (one row per player) with row-level security: a signed-in player can read and write only their own row, and signed-out visitors get nothing. Deleting a user in **Authentication → Users** also deletes their save.

### 3. Check the sign-in settings

Under **Authentication → Sign In / Providers**:

- **Email** must be enabled. It is on by default.
- **Confirm email:** with this on (the default), a new player gets an email and must confirm before signing in, and the game says so. With it off, account creation signs the player in immediately.
- Set the minimum password length to **8**, to match what the game asks for.

Under **Authentication → URL Configuration**, set the **Site URL** to wherever you host the game, for example `https://salvo.example.com`. Confirmation emails link there.

### 4. Connect the game

Find the **Project URL** and the **publishable key** (`sb_publishable_…`) under **Project Settings → API Keys**. Older projects call the publishable key the `anon` key, and either works. Then do one of these:

- **Ship it in the build:** put both values in `src/supabase-config.js`, run `python3 tools/bundle.py`, and commit the rebuilt `index.html`. Every player is then connected to your project.
- **Enter it in the game:** open **Settings → Cloud save** and fill in **Project URL** and **Publishable key**. This is stored on that device only, and it overrides the built-in values.

Never use the **secret** key (`sb_secret_…`) or the legacy `service_role` key. It bypasses row-level security, and anything in the game is public. The game refuses keys that look secret.

### 5. Host the game

Cloud save works from any `https://` address, and from `http://localhost`. Opening `index.html` straight from disk also works in Chrome and Edge. A real host such as GitHub Pages is better for sharing, and confirmation emails need a Site URL to point at.

## Local development

With Docker installed:

```sh
npx supabase start      # local Supabase; prints the API URL (http://127.0.0.1:54321) and keys
npx supabase db reset   # recreate the local database from supabase/migrations
```

Enter the printed API URL and publishable key in **Settings → Cloud save**. `supabase/config.toml` holds the local settings.

## Tests

- `tools/test_supabase.sh` applies the migrations to a plain PostgreSQL and checks the security rules. It verifies that players can't read, change or create each other's saves, that signed-out visitors have no access, that revisions are server-controlled, and that deleting an account deletes its save. It needs `PGURL` pointing at a server where it may create a database and roles. CI runs it on every pull request.
- `tools/test_cloud_save.mjs` drives the real game in Chromium against a local stand-in for Supabase's Auth and Data API. It covers project setup (including refusing a secret key), creating an account, uploading, a wrong password, signing in on a second device, downloading, and undoing the download. It needs Playwright and takes several minutes with software rendering.

## Files

| File | Purpose |
| --- | --- |
| `supabase/config.toml` | Local Supabase settings, from `supabase init` |
| `supabase/migrations/20261116000000_cloud_saves.sql` | The `player_saves` table and its security rules |
| `supabase/tests/` | Database checks, and a stand-in for Supabase's `auth` schema, used by `tools/test_supabase.sh` |
| `src/supabase-config.js` | Built-in project URL and publishable key (empty by default) |
| `src/cloud-save.js` | The client and the **Settings → Cloud save** page. It uses `fetch` against Supabase's REST endpoints, so no client library is bundled; the whole feature adds about 16 KB to `index.html`. |
