-- CANDIDATE ONLY: do not migrate to production without separate release review.
-- This is a once-only claim reservation, NOT a booking/finalizer permission.
create table public.policy_intake_ai_iffco_797e39_recovery (
 intake_id uuid primary key references public.policy_intake_requests(id),
 operator_profile_id uuid not null,
 document_id uuid not null references public.policy_intake_documents(id),
 extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-f0-9]{64}$'),
 source_sha256 text not null check(source_sha256 ~ '^[a-f0-9]{64}$'),
 draft_revision integer not null check(draft_revision >= 1),
 state text not null default 'claimed' check (state in ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz not null default now(), finished_at timestamptz,
 policy_id uuid, failure_code text,
 check ((state='booked' and policy_id is not null) or (state<>'booked' and policy_id is null))
);
alter table public.policy_intake_ai_iffco_797e39_recovery enable row level security;
revoke all on public.policy_intake_ai_iffco_797e39_recovery from public,anon,authenticated;
grant select,insert,update on public.policy_intake_ai_iffco_797e39_recovery to service_role;
create function public.claim_ai_iffco_797e39_recovery_v1(
 p_operator uuid, p_document uuid, p_fingerprint text,p_source_sha256 text,p_revision integer
) returns uuid language plpgsql set search_path to public,pg_catalog as $fn$
declare v_id uuid;
begin
 if current_user<>'service_role' then raise exception 'service_role_required';end if;
 if p_operator is null or p_document is null or p_fingerprint !~ '^[a-f0-9]{64}$'
  or p_source_sha256 !~ '^[a-f0-9]{64}$' or p_revision<1 then return null;end if;
 select i.id into v_id
 from public.policy_intake_requests i
 join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
 join public.policy_intake_documents doc on doc.id=q.document_id and doc.intake_id=i.id
 join public.policy_intake_onboarding_drafts dr on dr.intake_id=i.id
 join public.policy_intake_ai_auto_booking_attempts old on old.intake_id=i.id
 where i.intake_number='PIR-261202-797E39' and i.status='in_review'
 and i.policy_type='motor' and i.processing_lane='automation'
 and i.assigned_to_profile_id is null and i.final_policy_id is null
 and q.state='verified' and q.parser_id='iffco_tokio_cv_native_pdf'
 and q.checks_passed=18 and cardinality(q.exception_codes)=0
 and q.document_id=p_document and q.extraction_fingerprint=p_fingerprint
 and doc.is_current and doc.storage_bucket=i.storage_bucket and doc.storage_path=i.storage_path
 and old.state='review_required' and old.failure_code='commercial_identity_review'
 and old.finished_at is not null and old.policy_id is null
 and old.operator_profile_id=p_operator and old.document_id=p_document
 and old.extraction_fingerprint=p_fingerprint
 and dr.revision=p_revision and dr.draft_payload->>'registrationMode'='unregistered'
 and nullif(dr.draft_payload->>'registrationNo','') is null
 and nullif(dr.draft_payload->>'rtoName','') is null
 and coalesce(dr.draft_payload->>'remarks','') not like '%IFFCO_PROVISIONAL_RTO_FROM_INSURED_ADDRESS:%'
 and coalesce(dr.draft_payload->>'remarks','') not like '%IFFCO_REGISTERED_RTO_FROM_PLATE:%'
 and coalesce(dr.draft_payload->>'remarks','') like '%IFFCO_FUEL_FROM_JCB_MODEL:%'
 and not exists(select 1 from jsonb_array_elements(coalesce(i.ocr_fields,'[]'::jsonb)) f where f->>'key'='vehicle_rto_name')
 and (select count(*) from jsonb_array_elements(coalesce(i.ocr_fields,'[]'::jsonb)) f
      where f->>'key'='vehicle_registration_status' and f->>'value'='registration_pending')=1
 and nullif(dr.draft_payload->>'policyNo','') is not null
 and nullif(dr.draft_payload->>'insuredName','') is not null
 and nullif(dr.draft_payload->>'phoneNo','') is not null
 and nullif(dr.draft_payload->>'chassisNo','') is not null
 and nullif(dr.draft_payload->>'engineNo','') is not null
 and nullif(dr.draft_payload->>'insurerId','') is not null
 and nullif(dr.draft_payload->>'issuanceDate','') is not null
 and nullif(dr.draft_payload->>'validFrom','') is not null
 and nullif(dr.draft_payload->>'validUpto','') is not null
 and dr.draft_payload->>'vehicleClass'='MISD' and dr.draft_payload->>'policyProduct'='Package'
 and coalesce(dr.draft_payload->>'od','') ~ '^[0-9]+([.][0-9]{1,2})?$'
 and coalesce(dr.draft_payload->>'tp','') ~ '^[0-9]+([.][0-9]{1,2})?$'
 and coalesce(dr.draft_payload->>'cpa','') ~ '^[0-9]+([.][0-9]{1,2})?$'
 and not exists(select 1 from public.policies p where p.policy_no_normalized=
  upper(regexp_replace(dr.draft_payload->>'policyNo','[^A-Za-z0-9]','','g')))
 and not exists(select 1 from public.vehicles v where
  upper(regexp_replace(coalesce(v.chassis_no,''),'[^A-Za-z0-9]','','g'))=
  upper(regexp_replace(dr.draft_payload->>'chassisNo','[^A-Za-z0-9]','','g')))
 and not exists(select 1 from public.policy_intake_requests peer
  join public.policy_intake_onboarding_drafts pd on pd.intake_id=peer.id
  where peer.id<>i.id and peer.status not in ('completed','rejected')
  and upper(regexp_replace(pd.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))=
      upper(regexp_replace(dr.draft_payload->>'policyNo','[^A-Za-z0-9]','','g')))
 for update of i skip locked;
 if v_id is null then return null;end if;
 insert into public.policy_intake_ai_iffco_797e39_recovery
   (intake_id,operator_profile_id,document_id,extraction_fingerprint,source_sha256,draft_revision)
 values(v_id,p_operator,p_document,p_fingerprint,p_source_sha256,p_revision)
 on conflict (intake_id) do nothing returning intake_id into v_id;
 return v_id;
end;
$fn$;
revoke all on function public.claim_ai_iffco_797e39_recovery_v1(uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.claim_ai_iffco_797e39_recovery_v1(uuid,uuid,text,text,integer) to service_role;
