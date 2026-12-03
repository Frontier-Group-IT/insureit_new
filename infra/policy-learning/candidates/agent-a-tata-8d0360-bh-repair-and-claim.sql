-- CANDIDATE ONLY. No production draft write or original-claim replay authorized.
-- New third-stage claim requires existing second-stage Tata BH review_required/extraction_review.

create table public.policy_intake_ai_tata_8d0360_bh_repairs(
 intake_id uuid primary key references public.policy_intake_requests(id),
 operator_profile_id uuid not null,document_id uuid not null references public.policy_intake_documents(id),
 extraction_fingerprint text not null,source_sha256 text not null,
 previous_revision integer not null,repaired_revision integer not null check(repaired_revision=previous_revision+1),
 original_issuance_date text not null,created_at timestamptz not null default now()
);
create table public.policy_intake_ai_tata_8d0360_bh_recovery(
 intake_id uuid primary key references public.policy_intake_requests(id),
 operator_profile_id uuid not null,document_id uuid not null references public.policy_intake_documents(id),
 extraction_fingerprint text not null,source_sha256 text not null,
 draft_revision integer not null,state text not null default 'claimed' check(state in ('claimed','booked','review_required','uncertain')),
 claimed_at timestamptz not null default now(),policy_id uuid
);
alter table public.policy_intake_ai_tata_8d0360_bh_repairs enable row level security;
alter table public.policy_intake_ai_tata_8d0360_bh_recovery enable row level security;
revoke all on public.policy_intake_ai_tata_8d0360_bh_repairs from public,anon,authenticated;
revoke all on public.policy_intake_ai_tata_8d0360_bh_recovery from public,anon,authenticated;
grant select,insert on public.policy_intake_ai_tata_8d0360_bh_repairs to service_role;
grant select,insert on public.policy_intake_ai_tata_8d0360_bh_recovery to service_role;
grant update on public.policy_intake_ai_tata_8d0360_bh_recovery to service_role;
create function public.repair_ai_tata_8d0360_bh_draft_v1(
 p_actor uuid,p_doc uuid,p_fp text,p_sha text,p_revision integer
) returns integer language plpgsql set search_path to public,pg_catalog as $fn$
declare v_id uuid;v_plate text;v_issue text;v_saved text;v_rev integer;
begin
 if current_user<>'service_role' then raise exception 'service_role_required';end if;
 if p_actor is null or p_fp !~ '^[a-f0-9]{64}$' or p_sha !~ '^[a-f0-9]{64}$' or p_revision<1 then return null;end if;
 select i.id,upper(regexp_replace(
  (select f->>'value' from jsonb_array_elements(i.ocr_fields) f where f->>'key'='vehicle_registration_number'),
   '[^A-Za-z0-9]','','g')),
  (select f->>'value' from jsonb_array_elements(i.ocr_fields) f where f->>'key'='policy_issuance_date'),
  dr.draft_payload->>'issuanceDate'
 into v_id,v_plate,v_issue,v_saved
 from public.policy_intake_requests i
 join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
 join public.policy_intake_documents doc on doc.id=q.document_id and doc.intake_id=i.id
 join public.policy_intake_onboarding_drafts dr on dr.intake_id=i.id
 join public.policy_intake_ai_auto_booking_attempts old on old.intake_id=i.id
 join public.policy_intake_ai_tata_bh_repair_attempts prior on prior.intake_id=i.id
 where i.intake_number='PIR-261201-8D0360'
  and i.status='in_review' and i.policy_type='motor' and i.processing_lane='automation'
  and i.assigned_to_profile_id is null and i.final_policy_id is null
  and q.state='verified' and q.parser_id='tata_aig_private_car_saod_n8n_native_pdf'
  and q.checks_passed=18 and cardinality(q.exception_codes)=0
  and q.document_id=p_doc and q.extraction_fingerprint=p_fp
  and doc.is_current and doc.storage_bucket=i.storage_bucket and doc.storage_path=i.storage_path
  and old.state='review_required' and old.failure_code='canonical_booking_review'
  and old.finished_at is not null and old.policy_id is null and old.operator_profile_id=p_actor
  and old.document_id=p_doc and old.extraction_fingerprint=p_fp
 and prior.state='review_required' and prior.failure_code='extraction_review'
 and prior.finished_at is not null and prior.policy_id is null
 and prior.operator_profile_id=p_actor and prior.document_id=p_doc
 and prior.extraction_fingerprint=p_fp
  and dr.revision=p_revision and dr.draft_payload->>'registrationMode'='registered'
  and nullif(dr.draft_payload->>'registrationNo','') is null
  and (select count(*) from jsonb_array_elements(i.ocr_fields) f where f->>'key'='vehicle_registration_number')=1
  and (select count(*) from jsonb_array_elements(i.ocr_fields) f where f->>'key'='vehicle_registration_status' and f->>'value'='registered')=1
  and not exists(select 1 from public.policy_intake_ai_tata_8d0360_bh_repairs r where r.intake_id=i.id)
  and not exists(select 1 from public.policies p where p.policy_no_normalized=upper(regexp_replace(dr.draft_payload->>'policyNo','[^A-Za-z0-9]','','g')))
  and not exists(select 1 from public.vehicles v where v.vehicle_no_normalized=upper(regexp_replace((select f->>'value' from jsonb_array_elements(i.ocr_fields) f where f->>'key'='vehicle_registration_number'),'[^A-Za-z0-9]','','g')))
 for update of i skip locked;
 if v_id is null or v_issue is null or v_issue<>v_saved then return null;end if;
 if v_plate !~ '^[0-9]{2}BH(?!0000)[0-9]{4}[A-HJ-NP-Z]{1,2}$'
 or substring(v_plate,1,2)::integer<21
 or substring(v_plate,1,2)::integer>(extract(year from now())::integer%100) then return null;end if;
 update public.policy_intake_onboarding_drafts dr
 set draft_payload=jsonb_set(dr.draft_payload,'{registrationNo}',to_jsonb(v_plate)),
 revision=revision+1
 where dr.intake_id=v_id and dr.revision=p_revision and dr.draft_payload->>'issuanceDate'=v_saved
 returning dr.revision into v_rev;
 if v_rev is null then return null;end if;
 insert into public.policy_intake_ai_tata_8d0360_bh_repairs
  (intake_id,operator_profile_id,document_id,extraction_fingerprint,source_sha256,previous_revision,repaired_revision,original_issuance_date)
 values(v_id,p_actor,p_doc,p_fp,p_sha,p_revision,v_rev,v_issue);
 return v_rev;
end;$fn$;
revoke all on function public.repair_ai_tata_8d0360_bh_draft_v1(uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.repair_ai_tata_8d0360_bh_draft_v1(uuid,uuid,text,text,integer) to service_role;
create function public.claim_ai_tata_8d0360_bh_recovery_v1(
 p_actor uuid,p_doc uuid,p_fp text,p_sha text,p_revision integer
) returns uuid language plpgsql set search_path to public,pg_catalog as $fn$
declare v_id uuid;
begin
 if current_user<>'service_role' then raise exception 'service_role_required';end if;
 select i.id into v_id from public.policy_intake_requests i
 join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
 join public.policy_intake_documents doc on doc.id=q.document_id and doc.intake_id=i.id
 join public.policy_intake_onboarding_drafts dr on dr.intake_id=i.id
 join public.policy_intake_ai_auto_booking_attempts old on old.intake_id=i.id
 join public.policy_intake_ai_tata_bh_repair_attempts prior on prior.intake_id=i.id
 join public.policy_intake_ai_tata_8d0360_bh_repairs repair on repair.intake_id=i.id
 where i.intake_number='PIR-261201-8D0360' and i.status='in_review'
 and i.policy_type='motor' and i.processing_lane='automation'
 and i.final_policy_id is null and i.assigned_to_profile_id is null
 and q.state='verified' and q.parser_id='tata_aig_private_car_saod_n8n_native_pdf'
 and q.checks_passed=18 and cardinality(q.exception_codes)=0
 and q.document_id=p_doc and q.extraction_fingerprint=p_fp
 and doc.is_current and doc.storage_bucket=i.storage_bucket and doc.storage_path=i.storage_path
 and old.state='review_required' and old.failure_code='canonical_booking_review'
 and old.operator_profile_id=p_actor and old.document_id=p_doc
 and old.extraction_fingerprint=p_fp and old.policy_id is null
 and prior.state='review_required' and prior.failure_code='extraction_review'
 and prior.finished_at is not null and prior.policy_id is null
 and prior.operator_profile_id=p_actor and prior.document_id=p_doc
 and prior.extraction_fingerprint=p_fp
 and repair.operator_profile_id=p_actor and repair.document_id=p_doc
 and repair.extraction_fingerprint=p_fp and repair.source_sha256=p_sha
 and repair.repaired_revision=p_revision and dr.revision=p_revision
 and dr.draft_payload->>'issuanceDate'=repair.original_issuance_date
 and dr.draft_payload->>'registrationMode'='registered'
 and upper(regexp_replace(dr.draft_payload->>'registrationNo','[^A-Za-z0-9]','','g'))=
     upper(regexp_replace((select f->>'value' from jsonb_array_elements(i.ocr_fields) f
        where f->>'key'='vehicle_registration_number'),'[^A-Za-z0-9]','','g'))
 and not exists(select 1 from public.policies p where p.policy_no_normalized=upper(regexp_replace(dr.draft_payload->>'policyNo','[^A-Za-z0-9]','','g')))
 and not exists(select 1 from public.vehicles v where v.vehicle_no_normalized=upper(regexp_replace(dr.draft_payload->>'registrationNo','[^A-Za-z0-9]','','g')))
 for update of i skip locked;
 if v_id is null then return null;end if;
 insert into public.policy_intake_ai_tata_8d0360_bh_recovery
  (intake_id,operator_profile_id,document_id,extraction_fingerprint,source_sha256,draft_revision)
 values(v_id,p_actor,p_doc,p_fp,p_sha,p_revision)
 on conflict(intake_id) do nothing returning intake_id into v_id;
 return v_id;
end;$fn$;
revoke all on function public.claim_ai_tata_8d0360_bh_recovery_v1(uuid,uuid,text,text,integer) from public,anon,authenticated;
grant execute on function public.claim_ai_tata_8d0360_bh_recovery_v1(uuid,uuid,text,text,integer) to service_role;
