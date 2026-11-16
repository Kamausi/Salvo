-- Checks for supabase/migrations/*_cloud_saves.sql, run by tools/test_supabase.sh
-- against a plain PostgreSQL after supabase/tests/auth_stub.sql.
-- Any failed check raises an exception, so psql exits non-zero (ON_ERROR_STOP).

\set ON_ERROR_STOP on

insert into auth.users (id) values
  ('00000000-0000-0000-0000-00000000000a'),
  ('00000000-0000-0000-0000-00000000000b');

create function pg_temp.act_as(uid text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', coalesce(uid, ''), false);
$$;

-- A player saves, then updates; revision and timestamps are server-controlled.
set role authenticated;
select pg_temp.act_as('00000000-0000-0000-0000-00000000000a');
insert into public.player_saves (user_id, data, revision, device)
values ('00000000-0000-0000-0000-00000000000a', '{"salvo.prog":"{}"}', 99, 'test');
do $$ begin
  if (select revision from public.player_saves) <> 1 then raise exception 'insert revision not reset'; end if;
end $$;
update public.player_saves set data = '{"salvo.prog":"{\"xp\":5}"}', revision = 50;
do $$ begin
  if (select revision from public.player_saves) <> 2 then raise exception 'update revision not incremented'; end if;
end $$;

-- Another player cannot see, change, or create a row for player A.
select pg_temp.act_as('00000000-0000-0000-0000-00000000000b');
do $$ begin
  if (select count(*) from public.player_saves) <> 0 then raise exception 'B can read A''s save'; end if;
end $$;
update public.player_saves set data = '{}' where user_id = '00000000-0000-0000-0000-00000000000a';
delete from public.player_saves where user_id = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  begin
    insert into public.player_saves (user_id, data) values ('00000000-0000-0000-0000-00000000000a', '{}');
    raise exception 'B inserted a row for A';
  exception when insufficient_privilege then null;
  end;
end $$;
-- Upsert on conflict, as the game sends it, for B's own row.
insert into public.player_saves (user_id, data) values ('00000000-0000-0000-0000-00000000000b', '{}')
on conflict (user_id) do update set data = excluded.data;
insert into public.player_saves (user_id, data) values ('00000000-0000-0000-0000-00000000000b', '{"salvo.fov":"90"}')
on conflict (user_id) do update set data = excluded.data;
do $$ begin
  if (select revision from public.player_saves) <> 2 then raise exception 'upsert revision wrong'; end if;
end $$;

-- Non-object data is refused.
do $$ begin
  begin
    update public.player_saves set data = '[1,2]';
    raise exception 'array data accepted';
  exception when check_violation then null;
  end;
end $$;

-- Signed-out visitors have no access at all.
reset role;
set role anon;
do $$ begin
  begin
    perform 1 from public.player_saves;
    raise exception 'anon can read player_saves';
  exception when insufficient_privilege then null;
  end;
end $$;

-- A's row survived B's attempts unchanged.
reset role;
do $$ begin
  if (select data from public.player_saves where user_id = '00000000-0000-0000-0000-00000000000a')
     <> '{"salvo.prog":"{\"xp\":5}"}'::jsonb then raise exception 'A''s save was changed'; end if;
end $$;

-- Deleting the account removes the save.
delete from auth.users where id = '00000000-0000-0000-0000-00000000000a';
do $$ begin
  if exists (select 1 from public.player_saves where user_id = '00000000-0000-0000-0000-00000000000a')
  then raise exception 'save not removed with account'; end if;
end $$;

\echo 'cloud_saves: all checks passed'
