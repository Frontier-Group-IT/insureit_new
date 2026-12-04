-- Agent B NONPRODUCTION durable replay claim.
-- Install and test ONLY in disposable PG16. Never apply to production.
-- A stable SHA key isn't a lock: INSERT...ON CONFLICT in PostgreSQL is.
\set ON_ERROR_STOP on
create schema if not exists agent_b_inactive;
revoke all on schema agent_b_inactive from PUBLIC, anon, authenticated;
create table agent_b_inactive.original_pdf_replays(
  replay_key text primary key check(replay_key ~ '^[0-9a-f]{64}$'),
  intake_number text not null check(intake_number ~ '^PIR-[0-9]{6}-[A-F0-9]{6}$'),
  document_id uuid not null,
  pdf_sha256 text not null check(pdf_sha256 ~ '^[0-9a-f]{64}$'),
  parser_revision text not null check(length(parser_revision) between 1 and 200),
  claim_token uuid not null,
  state text not null default 'claimed' check(state in ('claimed','completed')),
  execution_id bigint unique,
  claimed_at timestamptz not null default clock_timestamp(),
  completed_at timestamptz,
  check((state='claimed' and execution_id is null and completed_at is null)
    or (state='completed' and execution_id>0 and completed_at is not null))
);
revoke all on agent_b_inactive.original_pdf_replays from PUBLIC, anon, authenticated;
grant usage on schema agent_b_inactive to service_role;
grant select,insert,update on agent_b_inactive.original_pdf_replays to service_role;

create function agent_b_inactive.claim_original_pdf_replay(
 p_key text,p_intake text,p_document uuid,p_sha text,p_revision text
) returns table(claimed boolean,token text)
language plpgsql security invoker
set search_path=agent_b_inactive,pg_temp as $$
declare v_token uuid:=gen_random_uuid();
begin
 if p_key !~ '^[0-9a-f]{64}$' or p_sha !~ '^[0-9a-f]{64}$'
   or p_intake !~ '^PIR-[0-9]{6}-[A-F0-9]{6}$'
   or p_revision is null or length(p_revision) not between 1 and 200
 then raise exception using errcode='23514',message='AGENT_B_INVALID_REPLAY_IDENTITY'; end if;
 insert into agent_b_inactive.original_pdf_replays
   (replay_key,intake_number,document_id,pdf_sha256,parser_revision,claim_token)
 values(p_key,p_intake,p_document,p_sha,p_revision,v_token)
 on conflict(replay_key) do nothing;
 if found then
   return query select true,v_token::text;
 else
   return query select false,null::text;
 end if;
end $$;

create function agent_b_inactive.complete_original_pdf_replay(
 p_key text,p_token uuid,p_execution bigint,p_document uuid,p_sha text,p_revision text
) returns boolean
language plpgsql security invoker
set search_path=agent_b_inactive,pg_temp as $$
begin
 if p_execution is null or p_execution<=0 then return false;end if;
 update agent_b_inactive.original_pdf_replays
    set state='completed',execution_id=p_execution,completed_at=clock_timestamp()
  where replay_key=p_key and claim_token=p_token
    and document_id=p_document and pdf_sha256=p_sha
    and parser_revision=p_revision and state='claimed';
 return found;
end $$;

revoke all on function agent_b_inactive.claim_original_pdf_replay(text,text,uuid,text,text)
 from PUBLIC,anon,authenticated;
revoke all on function agent_b_inactive.complete_original_pdf_replay(text,uuid,bigint,uuid,text,text)
 from PUBLIC,anon,authenticated;
grant execute on function agent_b_inactive.claim_original_pdf_replay(text,text,uuid,text,text)
 to service_role;
grant execute on function agent_b_inactive.complete_original_pdf_replay(text,uuid,bigint,uuid,text,text)
 to service_role;

do $$
declare
 k text:=repeat('a',64);
 d uuid:='11111111-1111-4111-8111-111111111111';
 x record;
 y record;
 result boolean;
begin
 select * into x from agent_b_inactive.claim_original_pdf_replay(k,'PIR-261202-EF9191',d,repeat('b',64),'native-v1');
 if x.claimed is distinct from true or x.token is null
 then raise exception 'first original claim not granted'; end if;
 select * into y from agent_b_inactive.claim_original_pdf_replay(k,'PIR-261202-EF9191',d,repeat('b',64),'native-v1');
 if y.claimed is distinct from false or y.token is not null
 then raise exception 'duplicate original claim granted';end if;
 result:=agent_b_inactive.complete_original_pdf_replay(k,gen_random_uuid(),1234,d,repeat('b',64),'native-v1');
 if result is distinct from false then raise exception 'wrong claimant sealed execution';end if;
 result:=agent_b_inactive.complete_original_pdf_replay(k,x.token::uuid,1234,d,repeat('c',64),'native-v1');
 if result is distinct from false then raise exception 'wrong source hash sealed execution';end if;
 result:=agent_b_inactive.complete_original_pdf_replay(k,x.token::uuid,1234,d,repeat('b',64),'native-v1');
 if result is distinct from true then raise exception 'legitimate execution not sealed';end if;
 result:=agent_b_inactive.complete_original_pdf_replay(k,x.token::uuid,1235,d,repeat('b',64),'native-v1');
 if result is distinct from false then raise exception 'sealed execution was overwritten';end if;
 select * into y from agent_b_inactive.claim_original_pdf_replay(k,'PIR-261202-EF9191',d,repeat('b',64),'native-v1');
 if y.claimed is distinct from false then raise exception 'completed original was re-executed';end if;
 select * into y from agent_b_inactive.claim_original_pdf_replay(repeat('c',64),'PIR-261202-EF9191',d,repeat('d',64),'native-v2');
 if y.claimed is distinct from true then raise exception 'new source revision cannot re-run';end if;
 -- Keep an uncertain run claimed: later duplicate must not overtake it.
 select * into x from agent_b_inactive.claim_original_pdf_replay(repeat('c',64),'PIR-261202-EF9191',d,repeat('d',64),'native-v2');
 if x.claimed is distinct from false then raise exception 'uncertain claim was reopened'; end if;
 raise notice 'PASS: atomic durable original PDF claims, duplicate denial, immutable completed execution, uncertain-run hold and revision-scoped new claims';
end $$;

do $$
begin
 if has_function_privilege('authenticated',
 'agent_b_inactive.claim_original_pdf_replay(text,text,uuid,text,text)','EXECUTE')
 or has_function_privilege('anon',
 'agent_b_inactive.claim_original_pdf_replay(text,text,uuid,text,text)','EXECUTE')
 or has_function_privilege('authenticated',
 'agent_b_inactive.complete_original_pdf_replay(text,uuid,bigint,uuid,text,text)','EXECUTE')
 then raise exception 'anonymous/authenticated gained replay control';end if;
 raise notice 'PASS: no public or app-user claim and completion authority';
end $$;
