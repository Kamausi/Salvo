-- Minimal stand-in for the parts of Supabase that the migrations use, so they
-- can be tested on a plain PostgreSQL: the anon/authenticated roles, an
-- auth.users table and auth.uid() reading the request's JWT subject.
-- Never apply this to a real Supabase project; it already has all of these.

create role anon nologin;
create role authenticated nologin;
create schema auth;
grant usage on schema auth to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;
grant usage on schema public to anon, authenticated;
