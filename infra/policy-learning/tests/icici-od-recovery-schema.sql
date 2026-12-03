-- Disposable PostgreSQL-only fixture, synthetic IDs and metadata.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin;
create table public.policy_intake_requests (
  id uuid primary key, intake_number text not null, created_at timestamptz default now(),
  processing_lane text,policy_type text,status text,
  assigned_to_profile_id uuid,final_policy_id uuid,storage_bucket text,storage_path text
);
create table public.policy_intake_ai_processing_queue (
  intake_id uuid primary key,document_id uuid,extraction_fingerprint text,
  state text,exception_codes text[],parser_id text,checks_passed integer
);
create table public.policy_intake_documents (
  id uuid primary key,intake_id uuid,is_current boolean,storage_bucket text,storage_path text
);
create table public.policy_intake_ai_auto_booking_attempts (
  intake_id uuid primary key,document_id uuid,extraction_fingerprint text,
  operator_profile_id uuid,state text,failure_code text,
  finished_at timestamptz,policy_id uuid
);
create table public.policy_intake_onboarding_drafts (
  intake_id uuid primary key,revision integer,draft_payload jsonb
);
create table public.policy_intake_ai_canonical_recovery_attempts (
  intake_id uuid primary key,operator_profile_id uuid not null,
  document_id uuid not null,extraction_fingerprint text not null,
  recovery_reason text not null default 'canonical_claim_authorization_fix',
  state text not null default 'claimed',
  claimed_at timestamptz not null default now(),finished_at timestamptz,
  policy_id uuid,failure_code text
);
create table public.policy_intake_ai_icici_recovery_attempts (intake_id uuid primary key);
create table public.policy_intake_ai_auto_booking_recovery_attempts (intake_id uuid primary key);
create table public.policy_intake_ai_stranded_claim_recovery (intake_id uuid primary key);
create table public.policies (policy_no_normalized text);
grant usage on schema public to service_role;
grant select,insert on all tables in schema public to service_role;

-- Five allowed intake numbers. Data intentionally synthetic and non-personal.
insert into public.policy_intake_requests
(id,intake_number,processing_lane,policy_type,status,assigned_to_profile_id,
 final_policy_id,storage_bucket,storage_path)
select ('11111111-1111-4111-8111-'||lpad(i::text,12,'0'))::uuid,
   case i when 1 then 'PIR-261202-C5CCC9'
          when 2 then 'PIR-261202-083DC5'
          when 3 then 'PIR-261202-15C491'
          when 4 then 'PIR-261202-62A411'
          else 'PIR-261202-0FC191' end,
 'automation','motor','in_review',null,null,
 'policy-documents','synthetic/'||i::text
from generate_series(1,5) i;
insert into public.policy_intake_ai_processing_queue
(intake_id,document_id,extraction_fingerprint,state,exception_codes,parser_id,checks_passed)
select i.id,('22222222-2222-4222-8222-'||right(i.id::text,12))::uuid,
 repeat('a',64),case when i.intake_number='PIR-261202-083DC5' then 'exception' else 'verified' end,
 array[]::text[],case when i.intake_number='PIR-261202-62A411' then 'icici_3005_n8n_native_pdf' else 'icici_3005_od_n8n_native_pdf' end,13
from public.policy_intake_requests i;
insert into public.policy_intake_documents (id,intake_id,is_current,storage_bucket,storage_path)
select q.document_id,i.id,true,'policy-documents',
 case when i.intake_number='PIR-261202-0FC191' then 'stale/mismatch' else i.storage_path end
from public.policy_intake_requests i
join public.policy_intake_ai_processing_queue q on q.intake_id=i.id;
insert into public.policy_intake_ai_auto_booking_attempts
(intake_id,document_id,extraction_fingerprint,operator_profile_id,state,failure_code,finished_at)
select q.intake_id,q.document_id,q.extraction_fingerprint,
 '33333333-3333-4333-8333-333333333333'::uuid,
 'review_required','canonical_booking_review',now()
from public.policy_intake_ai_processing_queue q;
insert into public.policy_intake_onboarding_drafts(intake_id,revision,draft_payload)
select id,1,jsonb_build_object('policyNo','SYNTHETIC-'||right(id::text,12),
 'insuredName','TEST SUBJECT','chassisNo','TESTCHASSIS','engineNo','TESTENGINE')
from public.policy_intake_requests;
-- One candidate is excluded by a canonical policy-number duplicate.
insert into public.policies(policy_no_normalized)
select upper(regexp_replace(d.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))
from public.policy_intake_onboarding_drafts d
join public.policy_intake_requests i on i.id=d.intake_id
where i.intake_number='PIR-261202-15C491';
