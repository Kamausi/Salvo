-- SALVO cloud saves.
--
-- One row per signed-in player holding a snapshot of the game's own
-- browser storage (keys starting "salvo."): progression, loadouts, settings,
-- challenges and records. The game reads and writes it through the Data API
-- with the player's session, so row-level security is the only access control.

create table public.player_saves (
  user_id     uuid primary key references auth.users (id) on delete cascade,
  data        jsonb not null,
  -- Increases by one on every write, so a client can tell whether the cloud
  -- copy changed since it last looked.
  revision    integer not null default 1,
  -- Free-text label of the device that last wrote, e.g. "Chrome on Windows".
  device      text not null default '' check (char_length(device) <= 120),
  game_build  text not null default '' check (char_length(game_build) <= 40),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint player_saves_data_is_object check (jsonb_typeof(data) = 'object'),
  -- The snapshot is a few hundred KB at most; refuse anything far larger.
  constraint player_saves_data_size check (pg_column_size(data) <= 2097152)
);

comment on table public.player_saves is
  'SALVO cloud save: one snapshot of a player''s salvo.* browser storage.';

-- Keep revision and updated_at honest regardless of what the client sends.
create function public.player_saves_touch()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.revision := 1;
    new.created_at := now();
  else
    new.revision := old.revision + 1;
    new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger player_saves_touch
before insert or update on public.player_saves
for each row execute function public.player_saves_touch();

alter table public.player_saves enable row level security;

create policy "Players read their own save"
on public.player_saves for select
to authenticated
using ((select auth.uid()) = user_id);

create policy "Players create their own save"
on public.player_saves for insert
to authenticated
with check ((select auth.uid()) = user_id);

create policy "Players update their own save"
on public.player_saves for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

create policy "Players delete their own save"
on public.player_saves for delete
to authenticated
using ((select auth.uid()) = user_id);

-- Signed-out visitors get nothing; signed-in players only what RLS allows.
revoke all on public.player_saves from anon;
grant select, insert, update, delete on public.player_saves to authenticated;
