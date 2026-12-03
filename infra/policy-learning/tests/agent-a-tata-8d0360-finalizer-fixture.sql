-- Exact production finalizer loaded separately; only the lower canonical engine is
-- a STRICT SYNTHETIC STUB in this disposable PostgreSQL fixture.
alter table public.policy_intake_documents
 add column created_at timestamptz default now(),add column file_name text default 'synthetic-tata.pdf',
 add column mime_type text default 'application/pdf',add column file_size bigint default 1024;
alter table public.policy_intake_requests
 add column finalized_by_profile_id uuid,add column finalized_at timestamptz,
 add column attention_reason text;
alter table public.policies add column id uuid default '99999999-9999-4999-8999-999999999999'::uuid,
 add column insured_name text,add column chassis_no text;
create unique index on public.policies(policy_no_normalized);
create table public.policy_documents (
 policy_id uuid,document_type text,file_name text,storage_bucket text,storage_path text,
 mime_type text,file_size bigint,uploaded_by uuid,source_intake_id uuid,
 source_intake_document_id uuid,updated_at timestamptz default now(),
 unique(storage_bucket,storage_path)
);
grant select on public.policy_documents to service_role;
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

-- This procedure simulates the last canonical commercial call only for testing
-- the REAL finalizer transaction boundary. A test using this stub is NOT proof
-- that production _onboard_motor_policy_unchecked and commercial payouts work.
create or replace function public.onboard_motor_policy_commercial_status_v2(p_payload jsonb)
 returns jsonb language plpgsql as $synthetic$
declare v_id uuid:='99999999-9999-4999-8999-999999999999';v_insurer text;
begin
 if p_payload #>> '{meta,requestedBy}' <> '44444444-4444-4444-8444-444444444444'
 then raise exception 'synthetic_actor_denied';end if;
 if p_payload #>> '{policy,policyNumber}' <> 'TATA-TEST-001'
 or p_payload #>> '{policy,policyProduct}' <> 'SAOD'
 or p_payload #>> '{vehicle,chassisNumber}' <> 'SYNTH123456789'
 or p_payload #>> '{customer,name}' <> 'Synthetic Customer'
 or p_payload #>> '{vehicle,registrationNumber}' <> '25BH1812T'
 then raise exception 'synthetic_canonical_identity_denied';end if;
 if (p_payload #>> '{policy,odPremium}')::numeric <> 1000
 or (p_payload #>> '{policy,tpPremium}')::numeric <> 0
 or (p_payload #>> '{policy,cpaPremium}')::numeric <> 0
 then raise exception 'synthetic_canonical_financial_denied';end if;
 insert into public.policies(id,policy_no_normalized,insured_name,chassis_no)
 values(v_id,'TATATEST001','Synthetic Customer','SYNTH123456789');
 return jsonb_build_object('ok',true,'policyId',v_id::text);
end;
$synthetic$;
