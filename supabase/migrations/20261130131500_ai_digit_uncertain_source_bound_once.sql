-- One incident, one original uploaded source, one immutable recovery claim.
-- The earlier Go Digit attempt remains "uncertain" forever. This source
-- evidence is private service-role data, not a public policy/register view.
create table if not exists public.policy_intake_ai_digit_20261126_source_evidence (
  intake_id uuid primary key references public.policy_intake_requests(id),
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64} text not null check(original_execution_id='2587'),
  parser_id text not null check(parser_id='go_digit_jcb_new_unregistered_native_pdf'),
  checks_passed smallint not null check(checks_passed=18),
  policy_number text not null check(policy_number ~ '^[A-Z0-9]{8,30}$'),
  chassis_number text not null check(chassis_number ~ '^[A-Z0-9]{12,25}$'),
  storage_etag text not null,
  storage_updated_at timestamptz not null,
  source_verified_at timestamptz not null default now()
);
-- The original booking and the current reparse legitimately have different
-- fingerprints. Keep BOTH immutable identities; never re-label one as another.
alter table public.policy_intake_ai_digit_20261126_source_evidence
  add column if not exists original_booking_fingerprint text not null
  check(original_booking_fingerprint ~ '^[a-fA-F0-9]{64}
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=e.original_booking_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.original_booking_fingerprint ~ '^[a-fA-F0-9]{64}
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
),
  original_booking_fingerprint text not null check(original_booking_fingerprint ~ '^[a-fA-F0-9]{64} text not null check(original_execution_id='2587'),
  parser_id text not null check(parser_id='go_digit_jcb_new_unregistered_native_pdf'),
  checks_passed smallint not null check(checks_passed=18),
  policy_number text not null check(policy_number ~ '^[A-Z0-9]{8,30}$'),
  chassis_number text not null check(chassis_number ~ '^[A-Z0-9]{12,25}$'),
  storage_etag text not null,
  storage_updated_at timestamptz not null,
  source_verified_at timestamptz not null default now()
);
alter table public.policy_intake_ai_digit_20261126_source_evidence enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
),
  original_execution_id text not null check(original_execution_id='2587'),
  parser_id text not null check(parser_id='go_digit_jcb_new_unregistered_native_pdf'),
  checks_passed smallint not null check(checks_passed=18),
  policy_number text not null check(policy_number ~ '^[A-Z0-9]{8,30}$'),
  chassis_number text not null check(chassis_number ~ '^[A-Z0-9]{12,25}$'),
  storage_etag text not null,
  storage_updated_at timestamptz not null,
  source_verified_at timestamptz not null default now()
);
alter table public.policy_intake_ai_digit_20261126_source_evidence enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
);
alter table public.policy_intake_ai_digit_20261126_source_evidence enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
),
  original_booking_fingerprint text not null check(original_booking_fingerprint ~ '^[a-fA-F0-9]{64} text not null check(original_execution_id='2587'),
  parser_id text not null check(parser_id='go_digit_jcb_new_unregistered_native_pdf'),
  checks_passed smallint not null check(checks_passed=18),
  policy_number text not null check(policy_number ~ '^[A-Z0-9]{8,30}$'),
  chassis_number text not null check(chassis_number ~ '^[A-Z0-9]{12,25}$'),
  storage_etag text not null,
  storage_updated_at timestamptz not null,
  source_verified_at timestamptz not null default now()
);
alter table public.policy_intake_ai_digit_20261126_source_evidence enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
),
  original_execution_id text not null check(original_execution_id='2587'),
  parser_id text not null check(parser_id='go_digit_jcb_new_unregistered_native_pdf'),
  checks_passed smallint not null check(checks_passed=18),
  policy_number text not null check(policy_number ~ '^[A-Z0-9]{8,30}$'),
  chassis_number text not null check(chassis_number ~ '^[A-Z0-9]{12,25}$'),
  storage_etag text not null,
  storage_updated_at timestamptz not null,
  source_verified_at timestamptz not null default now()
);
alter table public.policy_intake_ai_digit_20261126_source_evidence enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;

      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
),
  original_booking_fingerprint text not null check(original_booking_fingerprint ~ '^[a-fA-F0-9]{64} text not null check(original_execution_id='2587'),
  parser_id text not null check(parser_id='go_digit_jcb_new_unregistered_native_pdf'),
  checks_passed smallint not null check(checks_passed=18),
  policy_number text not null check(policy_number ~ '^[A-Z0-9]{8,30}$'),
  chassis_number text not null check(chassis_number ~ '^[A-Z0-9]{12,25}$'),
  storage_etag text not null,
  storage_updated_at timestamptz not null,
  source_verified_at timestamptz not null default now()
);
alter table public.policy_intake_ai_digit_20261126_source_evidence enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
),
  original_execution_id text not null check(original_execution_id='2587'),
  parser_id text not null check(parser_id='go_digit_jcb_new_unregistered_native_pdf'),
  checks_passed smallint not null check(checks_passed=18),
  policy_number text not null check(policy_number ~ '^[A-Z0-9]{8,30}$'),
  chassis_number text not null check(chassis_number ~ '^[A-Z0-9]{12,25}$'),
  storage_etag text not null,
  storage_updated_at timestamptz not null,
  source_verified_at timestamptz not null default now()
);
alter table public.policy_intake_ai_digit_20261126_source_evidence enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
);
alter table public.policy_intake_ai_digit_20261126_source_evidence enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
),
  original_booking_fingerprint text not null check(original_booking_fingerprint ~ '^[a-fA-F0-9]{64} text not null check(original_execution_id='2587'),
  parser_id text not null check(parser_id='go_digit_jcb_new_unregistered_native_pdf'),
  checks_passed smallint not null check(checks_passed=18),
  policy_number text not null check(policy_number ~ '^[A-Z0-9]{8,30}$'),
  chassis_number text not null check(chassis_number ~ '^[A-Z0-9]{12,25}$'),
  storage_etag text not null,
  storage_updated_at timestamptz not null,
  source_verified_at timestamptz not null default now()
);
alter table public.policy_intake_ai_digit_20261126_source_evidence enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
),
  original_execution_id text not null check(original_execution_id='2587'),
  parser_id text not null check(parser_id='go_digit_jcb_new_unregistered_native_pdf'),
  checks_passed smallint not null check(checks_passed=18),
  policy_number text not null check(policy_number ~ '^[A-Z0-9]{8,30}$'),
  chassis_number text not null check(chassis_number ~ '^[A-Z0-9]{12,25}$'),
  storage_etag text not null,
  storage_updated_at timestamptz not null,
  source_verified_at timestamptz not null default now()
);
alter table public.policy_intake_ai_digit_20261126_source_evidence enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_source_evidence from public, anon, authenticated;
grant select,insert on public.policy_intake_ai_digit_20261126_source_evidence to service_role;

create table if not exists public.policy_intake_ai_digit_20261126_recovery_attempts (
  intake_id uuid primary key references public.policy_intake_requests(id),
  operator_profile_id uuid not null,
  document_id uuid not null references public.policy_intake_documents(id),
  extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'),
  state text not null default 'claimed'
    check(state in ('claimed','booked','review_required','uncertain')),
  claimed_at timestamptz not null default now(),
  finished_at timestamptz,
  policy_id uuid,
  failure_code text
);
alter table public.policy_intake_ai_digit_20261126_recovery_attempts enable row level security;
revoke all on public.policy_intake_ai_digit_20261126_recovery_attempts from public, anon, authenticated;
grant select,insert,update on public.policy_intake_ai_digit_20261126_recovery_attempts to service_role;

create or replace function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(
  p_operator_profile_id uuid,p_limit integer default 1
) returns table(intake_id uuid,document_id uuid,extraction_fingerprint text)
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_operator_profile_id is null or p_limit<>1
  then raise exception 'invalid_claim_parameters'; end if;
  return query
  with eligible as (
    select q.intake_id,q.document_id,q.extraction_fingerprint
    from public.policy_intake_requests i
    join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
    join public.policy_intake_documents d on d.id=q.document_id
      and d.intake_id=i.id and d.is_current=true
      and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
    join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
      and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
    join public.policy_intake_ai_digit_20261126_source_evidence e on e.intake_id=i.id
      and e.document_id=q.document_id and e.extraction_fingerprint=q.extraction_fingerprint
    join storage.objects o on o.bucket_id='policy-documents'
      and o.name=d.storage_path
      and o.metadata->>'eTag'=e.storage_etag
      and o.updated_at=e.storage_updated_at
      and o.updated_at < '2026-11-26 10:12:32.776+00'::timestamptz
    where i.id='6e191de0-7777-4750-b4e4-4a60cb739ca9'::uuid
      and i.intake_number='PIR-261125-E99B5C'
      and i.policy_type='motor' and i.status='processing'
      and i.final_policy_id is null and i.assigned_to_profile_id is null
      and q.state='verified' and cardinality(q.exception_codes)=0
      and q.parser_id='go_digit_jcb_new_unregistered_native_pdf'
      and q.checks_passed=18 and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
      and e.original_execution_id='2587'
      and e.parser_id=q.parser_id and e.checks_passed=18
      and d.file_size=(o.metadata->>'size')::bigint
      and jsonb_array_length(coalesce(i.ocr_fields::jsonb,'[]'::jsonb))=0
      and not exists (
        select 1 from public.policy_intake_onboarding_drafts draft
        where draft.intake_id=i.id
      )
      and a.operator_profile_id=p_operator_profile_id
      and a.state='uncertain' and a.failure_code='conversion_outcome_unknown'
      and a.finished_at is not null and a.policy_id is null
      and not exists (select 1 from public.policies p
        where regexp_replace(upper(coalesce(p.policy_no,'')),'[^A-Z0-9]','','g')
          =e.policy_number)
      and not exists (select 1 from public.vehicles v
        where regexp_replace(upper(coalesce(v.chassis_no,'')),'[^A-Z0-9]','','g')
          =e.chassis_number)
      and not exists (select 1 from public.policy_documents pd
        where pd.source_intake_id=i.id or pd.source_intake_document_id=q.document_id)
      and not exists (select 1 from public.audit_logs log where log.record_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_reconciled_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_canonical_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery prior where prior.intake_id=i.id)
      and not exists (select 1 from public.policy_intake_ai_digit_20261126_recovery_attempts prior where prior.intake_id=i.id)
    limit 1 for update of i skip locked
  ), inserted as (
    insert into public.policy_intake_ai_digit_20261126_recovery_attempts as rec
      (intake_id,operator_profile_id,document_id,extraction_fingerprint)
    select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint
    from eligible e
    on conflict on constraint policy_intake_ai_digit_20261126_recovery_attempts_pkey do nothing
    returning rec.intake_id,rec.document_id,rec.extraction_fingerprint
  )
  select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end $function$;

create or replace function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(
  p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_state text,
  p_policy_id uuid default null,p_failure_code text default null
) returns boolean
language plpgsql
set search_path to 'public','pg_catalog'
as $function$
declare changed integer;
begin
  if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
  if p_state not in ('booked','review_required','uncertain')
  then raise exception 'invalid_attempt_result'; end if;
  if p_state='booked' then
    if p_policy_id is null or p_failure_code is not null
      or not exists(select 1 from public.policies p where p.id=p_policy_id)
    then raise exception 'invalid_booked_result'; end if;
  elsif p_policy_id is not null or p_failure_code is null
    or p_failure_code !~ '^[a-z0-9_]{1,80}$'
  then raise exception 'invalid_review_result'; end if;
  update public.policy_intake_ai_digit_20261126_recovery_attempts rec
    set state=p_state,policy_id=p_policy_id,failure_code=p_failure_code,finished_at=now()
  where rec.intake_id=p_intake_id and rec.document_id=p_document_id
    and rec.extraction_fingerprint=p_fingerprint and rec.state='claimed';
  get diagnostics changed=row_count;
  return changed=1;
end $function$;

revoke all on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer)
 from public,anon,authenticated;
revoke all on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text)
 from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_digit_uncertain_20261126_v1(uuid,integer) to service_role;
grant execute on function public.finish_ai_auto_booking_digit_uncertain_20261126_v1(uuid,uuid,text,text,uuid,text) to service_role;
