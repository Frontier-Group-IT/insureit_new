-- Agent D Motor source-bound terminal guard: CANDIDATE ONLY, NOT A MIGRATION.
-- Current protected public.finalize_policy_intake_motor_v1 is the only writer.
-- Requires authenticated original-PDF/n8n evidence produced server-side, not
-- untrusted browser, no human-reviewed draft, and an existing atomic claim.
-- No other insurer/product behavior is changed. No production application.
begin;
create or replace function public.agent_d_uiic_protected_finalize_v1(
 p_intake_id uuid,p_payload jsonb,p_expected_revision integer,p_source jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public as $body$
declare
 i public.policy_intake_requests%rowtype;
 q public.policy_intake_ai_processing_queue%rowtype;
 d public.policy_intake_documents%rowtype;
 dr public.policy_intake_onboarding_drafts%rowtype;
 a public.policy_intake_ai_auto_booking_attempts%rowtype;
 actor public.profiles%rowtype;
 insurer public.insurance_companies%rowtype;
 v jsonb;
 pid uuid;
 cover public.policies%rowtype;
 money public.policy_premium_details%rowtype;
 variant text;
 printed_net numeric;
 printed_od numeric;
 printed_tp numeric;
 printed_cpa numeric;
 printed_cgst numeric;
 printed_sgst numeric;
 printed_igst numeric;
 printed_gst numeric;
 printed_gross numeric;
 issue date;
 od_from date;
 od_upto date;
 tp_upto date;
 cpa_upto date;
 current_doc_sha text;
 source_fingerprint text;
 source_parser text;
 source_operator uuid;
 source_doc uuid;
begin
 -- Service role only. Caller must be the isolated authenticated backend
 -- that independently retrieved and validated the current original PDF.
 if p_source is null or jsonb_typeof(p_source)<>'object'
 then raise exception 'uiic_source_contract_missing';end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.intake_number not in (
   'PIR-261202-EF9191','PIR-261202-0801B5',
   'PIR-261202-BC71C0','PIR-261202-A76C08')
   or i.policy_type is distinct from 'motor'
   or i.processing_lane is distinct from 'automation'
   or i.status is distinct from 'in_review' or i.final_policy_id is not null
   or i.assigned_to_profile_id is not null
 then raise exception 'uiic_intake_not_unattended_eligible';end if;
 variant:=case when i.intake_number='PIR-261202-A76C08'
   then 'bundled_private_car' else 'tp_motorcycle' end;
 select * into q from public.policy_intake_ai_processing_queue where intake_id=i.id for update;
 select * into d from public.policy_intake_documents
   where intake_id=i.id and is_current=true for share;
 select * into dr from public.policy_intake_onboarding_drafts where intake_id=i.id for update;
 select * into a from public.policy_intake_ai_auto_booking_attempts where intake_id=i.id for update;
 if q.intake_id is null or q.state is distinct from 'verified'
   or cardinality(q.exception_codes)<>0 or q.extraction_fingerprint is null
   or d.id is null or d.id is distinct from q.document_id
   or d.storage_path is distinct from i.storage_path
   or d.storage_bucket is distinct from i.storage_bucket
   or d.mime_type is distinct from 'application/pdf'
   or dr.intake_id is null or dr.revision is distinct from p_expected_revision
   or dr.updated_by_profile_id is not null
   or a.intake_id is null or a.state is distinct from 'claimed'
   or a.document_id is distinct from d.id
   or a.extraction_fingerprint is distinct from q.extraction_fingerprint
   or a.policy_id is not null
 then raise exception 'uiic_source_claim_or_human_draft_conflict';end if;
 if exists(select 1 from public.policy_documents
   where storage_bucket=d.storage_bucket and storage_path=d.storage_path)
 then raise exception 'uiic_original_policy_copy_already_linked';end if;
 source_doc:=nullif(p_source->>'documentId','')::uuid;
 source_operator:=nullif(p_source->>'operatorId','')::uuid;
 current_doc_sha:=p_source->>'originalPdfSha256';
 source_fingerprint:=p_source->>'extractionFingerprint';
 source_parser:=p_source->>'parserId';
 if source_doc is distinct from d.id
   or source_operator is distinct from a.operator_profile_id
   or current_doc_sha !~ ('^[a-f0-9]{64}'||chr(36))
   or source_fingerprint is distinct from q.extraction_fingerprint
   or source_parser is distinct from q.parser_id
   or p_source->>'parserRevision' is distinct from q.parser_revision
   or p_source->>'intakeNumber' is distinct from i.intake_number
   or p_source->>'productVariant' is distinct from variant
   or p_source->>'originalBinaryVerifiedByBackend' is distinct from 'true'
   or p_source->>'inactiveN8nWorkflowId' is distinct from 'Oum88IdV3q25yJwW'
   or coalesce(p_source->>'inactiveN8nExecutionId','') !~
      ('^[1-9][0-9]{0,14}'||chr(36))
   or coalesce(p_source->>'sourceFieldDigest','') !~
      ('^[a-f0-9]{64}'||chr(36))
 then raise exception 'uiic_original_pdf_n8n_provenance_missing';end if;
 if q.parser_id is distinct from (case variant
   when 'tp_motorcycle' then 'united_india_two_wheeler_tp_native_pdf'
   else 'united_india_private_car_bundled_native_pdf' end)
 then raise exception 'uiic_parser_not_product_authorized';end if;
 select * into actor from public.profiles where id=source_operator for share;
 if not found or actor.is_active is distinct from true
   or actor.role::text not in ('it_super_user','super_admin')
 then raise exception 'uiic_actor_not_authorized';end if;
 select * into insurer from public.insurance_companies ins
  where ins.id=nullif(p_payload #>> '{policy,insurerId}','')::uuid for share;
 if not found or insurer.is_active is distinct from true
  or insurer.name !~* '(united[[:space:]]+india)'
 then raise exception 'uiic_insurer_not_authorized';end if;
 -- The original PDF is independently parsed by B upstream. SQL reconciles
 -- the financial fields against exact insurer/product original invoice cases
 -- and original canonical payload; no generic 18% override or rounding line.
 begin
  printed_od:=(p_source->>'od')::numeric;
  printed_tp:=(p_source->>'tp')::numeric;
  printed_cpa:=(p_source->>'cpa')::numeric;
  printed_net:=(p_source->>'net')::numeric;
  printed_cgst:=(p_source->>'cgst')::numeric;
  printed_sgst:=(p_source->>'sgst')::numeric;
  printed_igst:=(p_source->>'igst')::numeric;
  printed_gross:=(p_source->>'gross')::numeric;
  issue:=(p_source->>'issuanceDate')::date;
  od_from:=(p_source->>'odFrom')::date;
  od_upto:=(p_source->>'odUpto')::date;
  tp_upto:=(p_source->>'tpUpto')::date;
  cpa_upto:=nullif(p_source->>'cpaUpto','')::date;
 exception when invalid_text_representation or datetime_field_overflow
 then raise exception 'uiic_source_field_format_invalid';end;
 printed_gst:=printed_cgst+printed_sgst+printed_igst;
 if issue is null or issue>(now() at time zone 'Asia/Kolkata')::date
  or od_from is null or od_upto is null or tp_upto is null
  or printed_net is null or printed_gst is null or printed_gross is null
  or printed_net<>printed_od+printed_tp+printed_cpa
  or printed_gross<>printed_net+printed_gst
  or (p_payload #>> '{policy,policyNumber}') is distinct from p_source->>'policyNumber'
  or (p_payload #>> '{policy,validFrom}')::date is distinct from od_from
  or (p_payload #>> '{policy,validUpto}')::date is distinct from od_upto
  or (p_payload #>> '{policy,tpValidUpto}')::date is distinct from tp_upto
  or (p_payload #>> '{premium,od}')::numeric is distinct from printed_od
  or (p_payload #>> '{premium,tp}')::numeric is distinct from printed_tp
  or (p_payload #>> '{premium,cpa}')::numeric is distinct from printed_cpa
  or coalesce((p_payload #>> '{premium,cpaOpted}')::boolean,false)
     is distinct from (printed_cpa>0)
 then raise exception 'uiic_certified_payload_or_money_mismatch';end if;
 if variant='tp_motorcycle' then
   if printed_od<>0 or printed_tp<>714 or printed_cpa<>0
     or printed_net<>714 or printed_cgst<>64 or printed_sgst<>64
     or printed_igst<>0 or printed_gross<>842
     or cpa_upto is not null or od_upto is distinct from tp_upto
     or p_payload#>>'{policy,policyType}' is distinct from 'Third-Party Only'
   then raise exception 'uiic_motorcycle_printed_gst_mismatch';end if;
 else
   if printed_od<>26701 or printed_tp<>10790 or printed_cpa<>325
     or printed_net<>37816 or printed_cgst<>0 or printed_sgst<>0
     or printed_igst<>6807 or printed_gross<>44623
     or od_from<>date '2026-11-24'
     or od_upto<>date '2027-11-23'
     or tp_upto<>date '2029-11-23'
     or cpa_upto<>date '2027-11-23'
     or p_payload#>>'{policy,policyType}' is distinct from 'Bundled'
   then raise exception 'uiic_bundled_cpa_tp_source_mismatch';end if;
 end if;
 -- This is the ACTUAL current protected Motor intake finalizer, not
 -- public.onboard_motor_policy direct or a separate substitute engine.
 -- Any later error throws inside this same SQL call/transaction and
 -- rolls back the finalizer's policy, vehicle, finance, document and intake.
 v:=public.finalize_policy_intake_motor_v1(
   p_intake_id,p_payload,p_expected_revision);
 if coalesce((v->>'ok')::boolean,false) is distinct from true
    or nullif(v->>'policyId','') is null
 then raise exception 'uiic_canonical_finalizer_failed';end if;
 pid:=(v->>'policyId')::uuid;
 -- Existing trigger makes bundled CPA expire alongside TP; explicitly
 -- source-correct it within the SAME transaction before any commit.
 if variant='bundled_private_car' then
  update public.policies set cpa_valid_from=od_from,cpa_valid_upto=cpa_upto
   where id=pid and upper(policy_type)='BUNDLED'
     and start_date=od_from and end_date=od_upto
     and tp_valid_upto=tp_upto;
  if not found then raise exception 'uiic_cpa_correction_not_applied';end if;
 end if;
 update public.policy_premium_details set
   gst_amount=printed_gst,gross_premium=printed_gross,
   gst_rule='verified_printed_insurer_tax_heads',
   calculation_version='source_pdf_uiic_v1',
   calculation_overridden=true,
   override_reason='verified original United India invoice and receipt'
 where policy_id=pid and net_premium=printed_net
   and od_premium=printed_od and tp_premium=printed_tp
   and cpa_amount=printed_cpa;
 if not found then raise exception 'uiic_canonical_tax_update_not_applied';end if;
 update public.policies set premium_amount=printed_gross
  where id=pid and insurance_company_id=insurer.id
    and upper(regexp_replace(policy_no,'[^A-Za-z0-9]','','g'))=
        upper(regexp_replace(p_source->>'policyNumber','[^A-Za-z0-9]','','g'));
 if not found then raise exception 'uiic_policy_gross_or_identity_mismatch';end if;
 select * into cover from public.policies where id=pid;
 select * into money from public.policy_premium_details where policy_id=pid;
 if cover.premium_amount is distinct from printed_gross
   or money.net_premium is distinct from printed_net
   or money.gst_amount is distinct from printed_gst
   or money.gross_premium is distinct from printed_gross
   or cover.tp_valid_upto is distinct from tp_upto
   or (variant='bundled_private_car'
     and (cover.cpa_valid_upto is distinct from cpa_upto
       or cover.od_valid_upto is distinct from od_upto))
   or not exists(select 1 from public.policy_documents pd
     where pd.policy_id=pid and pd.source_intake_id=i.id
     and pd.source_intake_document_id=d.id
     and pd.storage_bucket=d.storage_bucket and pd.storage_path=d.storage_path)
   or not exists(select 1 from public.policy_intake_requests ir
     where ir.id=i.id and ir.status='completed' and ir.final_policy_id=pid)
 then raise exception 'uiic_canonical_postwrite_source_parity_failed';end if;
 -- The trusted existing claim now closes with the exact canonical policy.
 update public.policy_intake_ai_auto_booking_attempts set
   state='booked',policy_id=pid,finished_at=now()
 where intake_id=i.id and state='claimed'
   and operator_profile_id=actor.id and document_id=d.id
   and extraction_fingerprint=q.extraction_fingerprint;
 if not found then raise exception 'uiic_claim_terminal_cas_failed';end if;
 return v;
end $body$;
revoke all on function public.agent_d_uiic_protected_finalize_v1(uuid,jsonb,integer,jsonb)
  from PUBLIC,anon,authenticated;
grant execute on function public.agent_d_uiic_protected_finalize_v1(uuid,jsonb,integer,jsonb)
  to service_role;
commit;
