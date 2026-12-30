-- Local-only. Invoked using psql against 127.0.0.1:54322, NEVER a remote URL.
-- psql -v nonce=<GUID> -f this_file. A self-contained DB challenge prevents
-- a masquerading preview or forwarded production API from being accepted.
\set ON_ERROR_STOP on
begin;
create schema if not exists agent_d_isolated;
revoke all on schema agent_d_isolated from public,anon,authenticated;
create table if not exists agent_d_isolated.instance(
 key text primary key check(key='agent_d_local_cli'),
 nonce uuid not null,
 created_at timestamptz not null default clock_timestamp()
);
revoke all on agent_d_isolated.instance from public,anon,authenticated;
insert into agent_d_isolated.instance(key,nonce)
 values('agent_d_local_cli',:'nonce'::uuid)
 on conflict(key) do update set nonce=excluded.nonce,created_at=clock_timestamp();

create or replace function public.agent_d_local_instance_attested_v1(p_nonce text)
returns boolean language sql stable security definer
set search_path=pg_catalog,agent_d_isolated as $$
 select exists(select 1 from agent_d_isolated.instance i
   where i.key='agent_d_local_cli' and
     p_nonce ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
     and i.nonce::text=p_nonce)
$$;
revoke all on function public.agent_d_local_instance_attested_v1(text)
 from public,anon,authenticated;
grant execute on function public.agent_d_local_instance_attested_v1(text)
 to service_role;
commit;
