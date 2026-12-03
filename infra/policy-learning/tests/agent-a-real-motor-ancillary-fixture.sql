-- Real Motor engine test scaffolding only, no business-function overrides.
alter table public.policy_intake_documents
 add column created_at timestamptz default now(),add column file_name text default 'synthetic-iffco.pdf',
 add column mime_type text default 'application/pdf',add column file_size bigint default 1024;
alter table public.policy_intake_requests
 add column finalized_by_profile_id uuid,add column finalized_at timestamptz,
 add column attention_reason text;

create table public.policy_intake_ai_canonical_recovery_attempts(
 intake_id uuid,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,
 state text,recovery_reason text,finished_at timestamptz,failure_code text,policy_id uuid);
create table public.policy_intake_ai_icici_od_second_stage_attempts(
 intake_id uuid,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,
 state text,finished_at timestamptz,failure_code text,policy_id uuid);
create table public.policy_intake_ai_icici_od_http502_recovery(
 intake_id uuid,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,state text);
create table public.policy_intake_ai_icici_recovery_attempts(
 intake_id uuid,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,state text,recovery_reason text);
create table public.policy_intake_ai_reconciled_recovery_attempts(
 intake_id uuid,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,state text,recovery_reason text);
create table public.policy_intake_ai_uiic_tractor_recovery_attempts(
 intake_id uuid,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,state text,recovery_reason text);
create table public.policy_intake_ai_icici_uncertain_recovery_attempts(
 intake_id uuid,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,state text,recovery_reason text);
create table public.policy_intake_ai_uiic_haryana_auth_repair_attempts(
 intake_id uuid,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,state text);
create table public.policy_intake_ai_tata_bh_repair_attempts(
 intake_id uuid,operator_profile_id uuid,document_id uuid,extraction_fingerprint text,state text);


