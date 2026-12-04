-- Agent B disposable PostgreSQL 16 ONLY. Synthetic Supabase auth shim for
-- loading the REAL committed application schema and onboard_motor_policy function.
-- No remote credentials, no production database.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create schema auth;
create table auth.users (
 id uuid primary key,
 raw_app_meta_data jsonb not null default '{}'::jsonb,
 raw_user_meta_data jsonb not null default '{}'::jsonb
);
create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
create function auth.jwt() returns jsonb language sql stable as $$select '{}'::jsonb$$;
grant usage on schema auth to authenticated,anon,service_role;
grant execute on function auth.uid(),auth.jwt() to authenticated,anon,service_role;

-- Storage API stub tables, just enough for unchanged initial RLS DDL.
-- There is no storage service or uploaded document in this disposable DB.
create schema storage;
create table storage.buckets(
 id text primary key,name text not null,public boolean not null default false,
 file_size_limit bigint,allowed_mime_types text[]
);
create table storage.objects(
 id uuid primary key default gen_random_uuid(),bucket_id text references storage.buckets(id),
 name text not null
);
alter table storage.objects enable row level security;
