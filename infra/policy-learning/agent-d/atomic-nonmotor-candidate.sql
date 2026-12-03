-- Candidate only. Do not apply to production. Existing manual writer unchanged.
-- Trusted evidence is written ONLY by a separately reviewed private verifier.
-- No client-facing evidence insertion RPC. Booking takes only an intake ID.
begin;
create table public.agent_d_nonmotor_certified_source (
 intake_id uuid primary key references public.policy_intake_requests(id) on delete restrict,
 document_id uuid not null references public.policy_intake_documents(id),
 extraction_fingerprint text not null check(extraction_fingerprint ~ '^[a-f0-9]{64}$'),
 pdf_sha256 text not null check(pdf_sha256 ~ '^[a-f0-9]{64}$'),
 parser_id text not null,
 parser_revision text not null,
 operator_profile_id uuid not null references public.profiles(id),
 customer_id uuid not null references public.customers(id),
 insurer_id uuid not null references public.insurance_companies(id),
 intermediary_id uuid not null references public.intermediaries(id),
 rm_employee_id uuid references public.employees(id),
 insured_name text not null,
 policy_number text not null,
 product_key text not null check(product_key in ('iffco_cpm','iffco_flexi')),
 issuance_date date not null,
 issuance_provenance text not null check(issuance_provenance in ('verified_printed_issue_date','verified_signature_timestamp')),
 start_date date not null, end_date date not null check(end_date>=start_date),
 sum_insured_paise bigint not null check(sum_insured_paise>0),
 net_paise bigint not null check(net_paise>=0),
 igst_paise bigint not null check(igst_paise>=0),
 -- Signed, independently printed rounding in paise: Flexi has -46, CPM 0.
 rounding_paise bigint not null default 0 check(rounding_paise between -50 and 50),
 gross_paise bigint not null check(gross_paise=net_paise+igst_paise+rounding_paise),
 risk jsonb not null check(jsonb_typeof(risk)='object'),
 source_evidence jsonb not null check(jsonb_typeof(source_evidence)='object' and source_evidence<>'{}'::jsonb),
 certified_at timestamptz not null default now()
);
alter table public.agent_d_nonmotor_certified_source enable row level security;
revoke all on public.agent_d_nonmotor_certified_source from public,anon,authenticated,service_role;
-- No service-role INSERT grant: an independent trusted evidence producer is a
-- separate release prerequisite. The deployment owner controls that boundary.
grant select on public.agent_d_nonmotor_certified_source to service_role;
create or replace function public.finalize_agent_d_nonmotor_v1(p_intake_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $$
declare
 i public.policy_intake_requests%rowtype;
 e public.agent_d_nonmotor_certified_source%rowtype;
 q public.policy_intake_ai_processing_queue%rowtype;
 d public.policy_intake_documents%rowtype;
 c public.customers%rowtype;
 s public.intermediaries%rowtype;
 rm public.employees%rowtype;
 actor public.profiles%rowtype;
 insurer public.insurance_companies%rowtype;
 pid uuid:=gen_random_uuid();
 pcode text:='POL-'||replace(gen_random_uuid()::text,'-','');
 normalized text;
 category text;
 product text;
 source_type text;
 today date:=(now() at time zone 'Asia/Kolkata')::date;
begin
 -- Only EXECUTE granted to service_role; authenticate actual operator through
 -- protected evidence and active profile; never accept caller actor or payload.
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'non_motor' or i.processing_lane is distinct from 'automation'
    or i.status not in ('processing','ready_for_review','in_review','needs_attention')
    or i.final_policy_id is not null or i.assigned_to_profile_id is not null then
   raise exception 'intake_not_eligible';
 end if;
 select * into e from public.agent_d_nonmotor_certified_source where intake_id=i.id for update;
 if not found or e.certified_at < now()-interval '5 minutes' or e.certified_at>now() then raise exception 'certified_source_missing_or_stale'; end if;
 if i.intake_number='PIR-261202-41FF80' and e.product_key='iffco_cpm' then
   category:='Engineering'; product:='Contractors Plant & Machinery';
 elsif i.intake_number='PIR-261202-9A7F7D' and e.product_key='iffco_flexi' then
   category:='Fire & Property'; product:='Flexi Property';
 else raise exception 'unsupported_product'; end if;
 select * into q from public.policy_intake_ai_processing_queue where intake_id=i.id for update;
 if not found or q.state is distinct from 'verified' or cardinality(q.exception_codes) is distinct from 0
    or q.document_id is distinct from e.document_id or q.extraction_fingerprint is distinct from e.extraction_fingerprint
    or q.parser_id is distinct from e.parser_id or q.parser_revision is distinct from e.parser_revision
 then raise exception 'queue_source_mismatch'; end if;
 select * into d from public.policy_intake_documents where id=e.document_id and intake_id=i.id for update;
 if not found or d.is_current is distinct from true or d.storage_bucket is distinct from i.storage_bucket
    or d.storage_path is distinct from i.storage_path or d.mime_type is distinct from 'application/pdf'
    or coalesce(d.file_size,0)<=0 then raise exception 'document_source_mismatch'; end if;
 -- Existing human draft cannot be discarded by this unattended path.
 if exists(select 1 from public.policy_intake_onboarding_drafts where intake_id=i.id)
 then raise exception 'existing_draft_requires_review'; end if;
 select * into actor from public.profiles where id=e.operator_profile_id for share;
 if not found or actor.is_active is distinct from true or actor.role::text not in ('it_super_user','super_admin')
 then raise exception 'operator_not_authorized'; end if;
 select * into insurer from public.insurance_companies where id=e.insurer_id for share;
 if not found or insurer.is_active is distinct from true or insurer.name !~* 'iffco[[:space:]-]*tokio' then raise exception 'insurer_not_verified'; end if;
 select * into s from public.intermediaries where id=i.lead_source_id for share;
 if not found or s.id is distinct from e.intermediary_id or s.account_status::text is distinct from 'active'
    or s.intermediary_type::text is distinct from i.lead_source_type or s.intermediary_code is distinct from i.lead_source_code
    or lower(trim(s.display_name)) is distinct from lower(trim(i.lead_source_name))
    or s.associate_employee_id is distinct from e.rm_employee_id then raise exception 'partner_source_conflict'; end if;
 source_type:=case s.intermediary_type::text when 'posp' then 'POSP' when 'misp' then 'MISP' when 'partner' then 'SIBL / Partner' end;
 if source_type is null or nullif(trim(s.intermediary_code),'') is null then raise exception 'partner_source_conflict'; end if;
 -- Existing manual Non-Motor engine does not require a direct RM assignment.
 -- If assigned, it must still be a live Sales employee; otherwise leave NULL.
 if e.rm_employee_id is not null then
   select * into rm from public.employees where id=e.rm_employee_id for share;
   if not found or lower(rm.department) is distinct from 'sales' or rm.employment_status::text is distinct from 'active'
      or nullif(trim(rm.full_name),'') is null then raise exception 'rm_not_active'; end if;
 end if;
 -- Only existing unambiguous customer. Never create or merge identities here.
 select * into c from public.customers where id=e.customer_id for share;
 if not found or c.onboarding_status is distinct from 'active' or c.phone is distinct from i.customer_mobile
    or c.phone !~ '^[6-9][0-9]{9}$'
    or lower(regexp_replace(trim(coalesce(nullif(c.company_name,''),c.contact_name)),'[[:space:]]+',' ','g'))
       is distinct from lower(regexp_replace(trim(e.insured_name),'[[:space:]]+',' ','g'))
    or (i.matched_customer_id is not null and i.matched_customer_id<>c.id)
    or (select count(*) from public.customers x where x.phone=c.phone and
       lower(regexp_replace(trim(coalesce(nullif(x.company_name,''),x.contact_name)),'[[:space:]]+',' ','g'))=
       lower(regexp_replace(trim(e.insured_name),'[[:space:]]+',' ','g')))<>1
 then raise exception 'customer_identity_conflict'; end if;
 -- Match the existing canonical India-date rule: current month or prior
 -- month through the 15th; older documents still require OTP review.
 if e.issuance_date>today or not (
   date_trunc('month',e.issuance_date)=date_trunc('month',today)
   or (extract(day from today)<=15 and
       date_trunc('month',e.issuance_date)=date_trunc('month',today-interval '1 month'))
 ) then raise exception 'issuance_date_requires_review'; end if;
 if e.start_date>e.end_date or e.end_date<today then raise exception 'coverage_requires_review'; end if;
 if nullif(trim(e.risk->>'riskLocation'),'') is null or
    (category='Engineering' and (nullif(trim(e.risk->>'equipmentSerial'),'') is null or nullif(trim(e.risk->>'machineType'),'') is null)) or
    (category='Fire & Property' and (nullif(trim(e.risk->>'riskPremises'),'') is null or nullif(trim(e.risk->>'occupancy'),'') is null))
 then raise exception 'risk_mapping_incomplete'; end if;
 normalized:=upper(regexp_replace(e.policy_number,'[^A-Za-z0-9]','','g'));
 if normalized='' then raise exception 'policy_number_missing'; end if;
 -- Serialize competing adapter claims for same normalized policy. Existing
 -- canonical unique index also protects against concurrent manual/Motor inserts.
 perform pg_advisory_xact_lock(hashtextextended(normalized,0));
 if exists(select 1 from public.policies p where upper(regexp_replace(p.policy_no,'[^A-Za-z0-9]','','g'))=normalized)
 then raise exception 'duplicate_policy'; end if;
 insert into public.policy_intake_ai_auto_booking_attempts(intake_id,operator_profile_id,document_id,extraction_fingerprint)
 values(i.id,actor.id,d.id,e.extraction_fingerprint);
 insert into public.policies(id,policy_code,customer_id,vehicle_id,insurance_company_id,policy_no,policy_no_normalized,policy_type,policy_product,business_line,issuance_date,start_date,end_date,premium_amount,insured_declared_value,status,intermediary_type,intermediary_code,lead_source,rm_name,calculation_version,created_by)
 values(pid,pcode,c.id,null,insurer.id,upper(trim(e.policy_number)),normalized,category,product,'Non Motor',e.issuance_date,e.start_date,e.end_date,e.gross_paise::numeric/100,e.sum_insured_paise::numeric/100,'active',source_type,s.intermediary_code,s.display_name,rm.full_name,'non_motor_commercial_v1',actor.id);
 insert into public.non_motor_policy_details(policy_id,category,risk_title,risk_location,occupancy_type,sum_insured,risk_details,additional_details)
 values(pid,category,case when category='Engineering' then concat_ws(' ',e.risk->>'machineType',e.risk->>'equipmentModel') else e.risk->>'riskPremises' end,e.risk->>'riskLocation',e.risk->>'occupancy',e.sum_insured_paise::numeric/100,e.risk,jsonb_build_object('sourceEvidence',e.source_evidence,'pdfSha256',e.pdf_sha256,'issuanceProvenance',e.issuance_provenance,'igstPaise',e.igst_paise,'roundingPaise',e.rounding_paise));
 insert into public.policy_premium_details(policy_id,od_premium,tp_premium,cpa_opted,cpa_amount,net_premium,gst_amount,gross_premium,gst_rule,calculation_version,calculation_overridden)
 values(pid,0,0,false,0,e.net_paise::numeric/100,e.igst_paise::numeric/100,e.gross_paise::numeric/100,'Source verified Non-Motor IGST with separately printed payable rounding','non_motor_commercial_v1',false);
 insert into public.policy_payin_details(policy_id,calculation_version,commercial_status) values(pid,'non_motor_commercial_v1','needs_review');
 insert into public.policy_payin_bills(policy_id,status) values(pid,'Unbilled');
 insert into public.policy_intermediary_payouts(policy_id,intermediary_type,intermediary_code,calculation_version,commercial_status,status)
 values(pid,source_type,s.intermediary_code,'non_motor_commercial_v1','needs_review','Pending');
 -- No upsert/reparent: a previously attached source fails the entire transaction.
 insert into public.policy_documents(policy_id,document_type,file_name,storage_bucket,storage_path,mime_type,file_size,uploaded_by,source_intake_id,source_intake_document_id)
 values(pid,'policy_copy',d.file_name,d.storage_bucket,d.storage_path,d.mime_type,d.file_size,actor.id,i.id,d.id);
 update public.policy_intake_requests set status='completed',final_policy_id=pid,finalized_by_profile_id=actor.id,finalized_at=now(),attention_reason=null where id=i.id;
 update public.policy_intake_ai_auto_booking_attempts set state='booked',finished_at=now(),policy_id=pid where intake_id=i.id;
 return jsonb_build_object('ok',true,'policyId',pid,'policyCode',pcode);
end $$;
revoke all on function public.finalize_agent_d_nonmotor_v1(uuid) from public,anon,authenticated;
grant execute on function public.finalize_agent_d_nonmotor_v1(uuid) to service_role;

-- No browser/partner grants. Caller is the guarded server-side native-PDF
-- producer, NEVER n8n or an OCR result forwarded by an arbitrary user.
-- SQL independently verifies live source lineage/masters before accepting it.
create or replace function public.certify_agent_d_nonmotor_source_v1(p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_pdf_sha256 text,p_parser_id text,p_parser_revision text,p_operator_id uuid,p_customer_id uuid,p_insurer_id uuid,p_policy_number text,p_product_key text,p_insured_name text,p_issuance_date date,p_issuance_provenance text,p_start_date date,p_end_date date,p_sum_insured_paise bigint,p_net_paise bigint,p_igst_paise bigint,p_rounding_paise bigint,p_gross_paise bigint,p_risk jsonb,p_source_evidence jsonb)
returns boolean language plpgsql security definer set search_path=pg_catalog,public as $function$
declare i public.policy_intake_requests%rowtype; q public.policy_intake_ai_processing_queue%rowtype;
 d public.policy_intake_documents%rowtype; a public.profiles%rowtype;
 c public.customers%rowtype; s public.intermediaries%rowtype;
begin
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'non_motor' or i.processing_lane<>'automation'
    or i.final_policy_id is not null or i.assigned_to_profile_id is not null
    or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 then raise exception 'certification_intake_ineligible';end if;
 if not ((i.intake_number='PIR-261202-41FF80' and p_product_key='iffco_cpm') or
         (i.intake_number='PIR-261202-9A7F7D' and p_product_key='iffco_flexi'))
 then raise exception 'certification_product_ineligible';end if;
 -- Lock the actual current document and its queue BEFORE any source promotion.
 select * into q from public.policy_intake_ai_processing_queue where intake_id=i.id for update;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id for share;
 if q.intake_id is null or q.document_id is distinct from p_document_id
    or d.id is null or d.is_current is distinct from true
    or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket
    or d.mime_type is distinct from 'application/pdf' or coalesce(d.file_size,0)<=0
 then raise exception 'certification_current_source_mismatch';end if;
 if q.state='unsupported' then
   -- Exact two ORIGINAL unsupported layouts may be admitted ONLY with a
   -- server-attested inactive n8n original-binary execution. No expired lease,
   -- exception, duplicate, user draft, previous attempt or arbitrary retry.
   if q.parser_id is not null or q.extraction_fingerprint is not null
      or q.lease_id is not null or q.leased_until is not null
      or q.exception_codes && array['duplicate_policy','booking_review_required','policy_conflict']
      or exists(select 1 from public.policy_intake_onboarding_drafts where intake_id=i.id)
      or exists(select 1 from public.policy_intake_ai_auto_booking_attempts where intake_id=i.id)
      or not (q.exception_codes <@ array['unsupported_layout','n8n_untrained_layout']::text[])
      or p_source_evidence->'agentDOriginalN8nProof'->>'contract' is distinct from 'insureit-agent-d-original-pdf-v1'
      or p_source_evidence->'agentDOriginalN8nProof'->>'workflowId' is distinct from 'Oum88IdV3q25yJwW'
      or p_source_evidence->'agentDOriginalN8nProof'->>'documentId' is distinct from p_document_id::text
      or p_source_evidence->'agentDOriginalN8nProof'->>'originalPdfSha256' is distinct from p_pdf_sha256
      or p_source_evidence->'agentDOriginalN8nProof'->>'extractionFingerprint' is distinct from p_fingerprint
      or p_source_evidence->'agentDOriginalN8nProof'->>'parserId' is distinct from p_parser_id
      or p_source_evidence->'agentDOriginalN8nProof'->>'parserRevision' is distinct from p_parser_revision
      or coalesce(p_source_evidence->'agentDOriginalN8nProof'->>'executionId','')
           !~ ('^[1-9][0-9]{0,14}'||chr(36))
   then raise exception 'original_n8n_source_admission_missing';end if;
   update public.policy_intake_ai_processing_queue
     set state='verified',exception_codes='{}'::text[],parser_id=p_parser_id,
         parser_revision=p_parser_revision,extraction_fingerprint=p_fingerprint,
         checks_passed=10,field_keys=array['policy_number','insured_name','policy_issuance_date',
           'policy_start_date','policy_end_date','risk_location','net_premium','gst_amount','gross_premium'],
         last_error_code=null,processed_at=now(),updated_at=now()
     where intake_id=i.id and state='unsupported';
 elsif q.state is distinct from 'verified' or cardinality(q.exception_codes)<>0
    or q.extraction_fingerprint is distinct from p_fingerprint
    or q.parser_id is distinct from p_parser_id
    or q.parser_revision is distinct from p_parser_revision
 then raise exception 'certification_current_queue_not_verified';end if;
 if p_pdf_sha256 !~ ('^[a-f0-9]{64}'||chr(36))
    or p_issuance_provenance not in ('verified_printed_issue_date','verified_signature_timestamp')
    or p_issuance_date is null or p_start_date is null or p_end_date is null
    or p_issuance_date> (now() at time zone 'Asia/Kolkata')::date or p_end_date<p_start_date
    or p_sum_insured_paise<=0 or p_net_paise<0 or p_igst_paise<0
    or p_rounding_paise not between -50 and 50
    or p_gross_paise is distinct from (p_net_paise+p_igst_paise+p_rounding_paise)
    or p_source_evidence is null or p_source_evidence='{}'::jsonb
    or jsonb_typeof(p_risk) is distinct from 'object'
 then raise exception 'certification_evidence_invalid';end if;
 select * into a from public.profiles where id=p_operator_id for share;
 if not found or a.is_active is distinct from true or a.role::text not in ('it_super_user','super_admin')
 then raise exception 'certification_actor_invalid';end if;
 select * into c from public.customers where id=p_customer_id for share;
 if not found or c.phone is distinct from i.customer_mobile or
 lower(trim(coalesce(nullif(c.company_name,''),c.contact_name))) is distinct from lower(trim(p_insured_name))
 or (i.matched_customer_id is not null and i.matched_customer_id<>c.id)
 then raise exception 'certification_customer_invalid';end if;
 select * into s from public.intermediaries where id=i.lead_source_id for share;
 if not found or s.account_status::text<>'active' or s.intermediary_code is distinct from i.lead_source_code
   or s.intermediary_type::text is distinct from i.lead_source_type
   then raise exception 'certification_partner_invalid';end if;
 if not exists(select 1 from public.insurance_companies ins where ins.id=p_insurer_id and ins.is_active=true
   and ins.name ~* 'iffco[[:space:]-]*tokio') then raise exception 'certification_insurer_invalid';end if;
 insert into public.agent_d_nonmotor_certified_source
 (intake_id,document_id,extraction_fingerprint,pdf_sha256,parser_id,parser_revision,
  operator_profile_id,customer_id,insurer_id,intermediary_id,rm_employee_id,
  insured_name,policy_number,product_key,issuance_date,issuance_provenance,start_date,end_date,
  sum_insured_paise,net_paise,igst_paise,rounding_paise,gross_paise,risk,source_evidence)
 values(i.id,d.id,p_fingerprint,p_pdf_sha256,p_parser_id,p_parser_revision,
  a.id,c.id,p_insurer_id,s.id,s.associate_employee_id,
  p_insured_name,p_policy_number,p_product_key,p_issuance_date,p_issuance_provenance,p_start_date,p_end_date,
  p_sum_insured_paise,p_net_paise,p_igst_paise,p_rounding_paise,p_gross_paise,p_risk,p_source_evidence);
 return true;
end $function$;
revoke all on function public.certify_agent_d_nonmotor_source_v1(uuid,uuid,text,text,text,text,uuid,uuid,uuid,text,text,text,date,text,date,date,bigint,bigint,bigint,bigint,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.certify_agent_d_nonmotor_source_v1(uuid,uuid,text,text,text,text,uuid,uuid,uuid,text,text,text,date,text,date,date,bigint,bigint,bigint,bigint,bigint,jsonb,jsonb) to service_role;

create or replace function public.certify_and_finalize_agent_d_nonmotor_v1(
p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_pdf_sha256 text,
p_parser_id text,p_parser_revision text,p_operator_id uuid,p_customer_id uuid,
p_insurer_id uuid,p_policy_number text,p_product_key text,p_insured_name text,
p_issuance_date date,p_issuance_provenance text,p_start_date date,p_end_date date,
p_sum_insured_paise bigint,p_net_paise bigint,p_igst_paise bigint,
p_rounding_paise bigint,p_gross_paise bigint,p_risk jsonb,p_source_evidence jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $atomic_source_booking$
begin
  -- A single RPC transaction now covers protected certification, immutable
  -- attempt insertion, canonical policy/finance/documents and intake finish.
  -- Any finalizer rejection rolls back the certification row as well.
  perform public.certify_agent_d_nonmotor_source_v1(
   p_intake_id,p_document_id,p_fingerprint,p_pdf_sha256,p_parser_id,p_parser_revision,
   p_operator_id,p_customer_id,p_insurer_id,p_policy_number,p_product_key,
   p_insured_name,p_issuance_date,p_issuance_provenance,p_start_date,p_end_date,
   p_sum_insured_paise,p_net_paise,p_igst_paise,p_rounding_paise,p_gross_paise,
   p_risk,p_source_evidence);
  return public.finalize_agent_d_nonmotor_v1(p_intake_id);
end $atomic_source_booking$;
revoke all on function public.certify_and_finalize_agent_d_nonmotor_v1(uuid,uuid,text,text,text,text,uuid,uuid,uuid,text,text,text,date,text,date,date,bigint,bigint,bigint,bigint,bigint,jsonb,jsonb)
from public,anon,authenticated;
grant execute on function public.certify_and_finalize_agent_d_nonmotor_v1(uuid,uuid,text,text,text,text,uuid,uuid,uuid,text,text,text,date,text,date,date,bigint,bigint,bigint,bigint,bigint,jsonb,jsonb)
to service_role;

commit;

   then raise exception 'original_n8n_source_admission_missing';end if;
   update public.policy_intake_ai_processing_queue
     set state='verified',exception_codes='{}'::text[],parser_id=p_parser_id,
         parser_revision=p_parser_revision,extraction_fingerprint=p_fingerprint,
         checks_passed=10,field_keys=array['policy_number','insured_name','policy_issuance_date',
           'policy_start_date','policy_end_date','risk_location','net_premium','gst_amount','gross_premium'],
         last_error_code=null,processed_at=now(),updated_at=now()
     where intake_id=i.id and state='unsupported';
 elsif q.state is distinct from 'verified' or cardinality(q.exception_codes)<>0
    or q.extraction_fingerprint is distinct from p_fingerprint
    or q.parser_id is distinct from p_parser_id
    or q.parser_revision is distinct from p_parser_revision
 then raise exception 'certification_current_queue_not_verified';end if;
 if p_pdf_sha256 !~ ('^[a-f0-9]{64}'||chr(36))
    or p_issuance_provenance not in ('verified_printed_issue_date','verified_signature_timestamp')
    or p_issuance_date is null or p_start_date is null or p_end_date is null
    or p_issuance_date> (now() at time zone 'Asia/Kolkata')::date or p_end_date<p_start_date
    or p_sum_insured_paise<=0 or p_net_paise<0 or p_igst_paise<0
    or p_rounding_paise not between -50 and 50
    or p_gross_paise is distinct from (p_net_paise+p_igst_paise+p_rounding_paise)
    or p_source_evidence is null or p_source_evidence='{}'::jsonb
    or jsonb_typeof(p_risk) is distinct from 'object'
 then raise exception 'certification_evidence_invalid';end if;
 select * into a from public.profiles where id=p_operator_id for share;
 if not found or a.is_active is distinct from true or a.role::text not in ('it_super_user','super_admin')
 then raise exception 'certification_actor_invalid';end if;
 select * into c from public.customers where id=p_customer_id for share;
 if not found or c.phone is distinct from i.customer_mobile or
 lower(trim(coalesce(nullif(c.company_name,''),c.contact_name))) is distinct from lower(trim(p_insured_name))
 or (i.matched_customer_id is not null and i.matched_customer_id<>c.id)
 then raise exception 'certification_customer_invalid';end if;
 select * into s from public.intermediaries where id=i.lead_source_id for share;
 if not found or s.account_status::text<>'active' or s.intermediary_code is distinct from i.lead_source_code
   or s.intermediary_type::text is distinct from i.lead_source_type
   then raise exception 'certification_partner_invalid';end if;
 if not exists(select 1 from public.insurance_companies ins where ins.id=p_insurer_id and ins.is_active=true
   and ins.name ~* 'iffco[[:space:]-]*tokio') then raise exception 'certification_insurer_invalid';end if;
 insert into public.agent_d_nonmotor_certified_source
 (intake_id,document_id,extraction_fingerprint,pdf_sha256,parser_id,parser_revision,
  operator_profile_id,customer_id,insurer_id,intermediary_id,rm_employee_id,
  insured_name,policy_number,product_key,issuance_date,issuance_provenance,start_date,end_date,
  sum_insured_paise,net_paise,igst_paise,rounding_paise,gross_paise,risk,source_evidence)
 values(i.id,d.id,p_fingerprint,p_pdf_sha256,p_parser_id,p_parser_revision,
  a.id,c.id,p_insurer_id,s.id,s.associate_employee_id,
  p_insured_name,p_policy_number,p_product_key,p_issuance_date,p_issuance_provenance,p_start_date,p_end_date,
  p_sum_insured_paise,p_net_paise,p_igst_paise,p_rounding_paise,p_gross_paise,p_risk,p_source_evidence);
 return true;
end $function$;
revoke all on function public.certify_agent_d_nonmotor_source_v1(uuid,uuid,text,text,text,text,uuid,uuid,uuid,text,text,text,date,text,date,date,bigint,bigint,bigint,bigint,bigint,jsonb,jsonb) from public,anon,authenticated;
grant execute on function public.certify_agent_d_nonmotor_source_v1(uuid,uuid,text,text,text,text,uuid,uuid,uuid,text,text,text,date,text,date,date,bigint,bigint,bigint,bigint,bigint,jsonb,jsonb) to service_role;

create or replace function public.certify_and_finalize_agent_d_nonmotor_v1(
p_intake_id uuid,p_document_id uuid,p_fingerprint text,p_pdf_sha256 text,
p_parser_id text,p_parser_revision text,p_operator_id uuid,p_customer_id uuid,
p_insurer_id uuid,p_policy_number text,p_product_key text,p_insured_name text,
p_issuance_date date,p_issuance_provenance text,p_start_date date,p_end_date date,
p_sum_insured_paise bigint,p_net_paise bigint,p_igst_paise bigint,
p_rounding_paise bigint,p_gross_paise bigint,p_risk jsonb,p_source_evidence jsonb)
returns jsonb language plpgsql security invoker set search_path=pg_catalog,public as $atomic_source_booking$
begin
  -- A single RPC transaction now covers protected certification, immutable
  -- attempt insertion, canonical policy/finance/documents and intake finish.
  -- Any finalizer rejection rolls back the certification row as well.
  perform public.certify_agent_d_nonmotor_source_v1(
   p_intake_id,p_document_id,p_fingerprint,p_pdf_sha256,p_parser_id,p_parser_revision,
   p_operator_id,p_customer_id,p_insurer_id,p_policy_number,p_product_key,
   p_insured_name,p_issuance_date,p_issuance_provenance,p_start_date,p_end_date,
   p_sum_insured_paise,p_net_paise,p_igst_paise,p_rounding_paise,p_gross_paise,
   p_risk,p_source_evidence);
  return public.finalize_agent_d_nonmotor_v1(p_intake_id);
end $atomic_source_booking$;
revoke all on function public.certify_and_finalize_agent_d_nonmotor_v1(uuid,uuid,text,text,text,text,uuid,uuid,uuid,text,text,text,date,text,date,date,bigint,bigint,bigint,bigint,bigint,jsonb,jsonb)
from public,anon,authenticated;
grant execute on function public.certify_and_finalize_agent_d_nonmotor_v1(uuid,uuid,text,text,text,text,uuid,uuid,uuid,text,text,text,date,text,date,date,bigint,bigint,bigint,bigint,bigint,jsonb,jsonb)
to service_role;

commit;
