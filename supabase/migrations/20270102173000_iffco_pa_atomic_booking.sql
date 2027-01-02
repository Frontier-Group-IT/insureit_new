-- Atomic PA booking: every insert and intake/ledger transition is one SQL transaction.
-- This function is deliberately not wired to a worker until source-field mapping
-- and original-PDF integration tests are complete.
begin;
create or replace function public.finalize_iffco_pa_auto_booking_v1(
 p_intake_id uuid,p_document_id uuid,p_fingerprint text,
 p_operator_profile_id uuid,p_payload jsonb
) returns jsonb language plpgsql security invoker
set search_path=public,pg_catalog as $$
declare
 i public.policy_intake_requests%rowtype;
 d public.policy_intake_documents%rowtype;
 a public.policy_intake_ai_auto_booking_attempts%rowtype;
 v_customer_id uuid; v_policy_id uuid;
 v_policy_number text; v_phone text; v_name text;
 v_net numeric; v_gst numeric; v_gross numeric; v_sum numeric;
 v_code text; v_source text; v_intermediary text; v_rm text;
begin
 if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type<>'non_motor' or i.processing_lane<>'automation'
   or i.status not in ('ready_for_review','in_review','needs_attention')
   or i.assigned_to_profile_id is not null or i.final_policy_id is not null
 then raise exception 'pa_intake_not_bookable'; end if;
 select * into a from public.policy_intake_ai_auto_booking_attempts
   where intake_id=p_intake_id for update;
 if not found or a.state<>'claimed' or a.operator_profile_id<>p_operator_profile_id
   or a.document_id<>p_document_id or a.extraction_fingerprint<>p_fingerprint
 then raise exception 'pa_claim_mismatch'; end if;
 if not exists (select 1 from public.profiles p where p.id=p_operator_profile_id
   and p.is_active=true and p.role in ('it_super_user','super_admin'))
 then raise exception 'pa_operator_unauthorized'; end if;
 select * into d from public.policy_intake_documents
   where id=p_document_id and intake_id=p_intake_id and is_current=true for update;
 if not found or d.storage_bucket is distinct from i.storage_bucket
   or d.storage_path is distinct from i.storage_path
 then raise exception 'pa_pdf_changed'; end if;
 if not exists(select 1 from public.policy_intake_ai_processing_queue q
   where q.intake_id=p_intake_id and q.document_id=p_document_id
   and q.state='verified' and q.parser_id='iffco_tokio_individual_pa_native_pdf'
   and q.extraction_fingerprint=p_fingerprint and cardinality(q.exception_codes)=0)
 then raise exception 'pa_extraction_not_verified'; end if;
 v_policy_number:=upper(regexp_replace(trim(p_payload->>'policyNumber'),'[[:space:]]+','','g'));
 v_name:=nullif(trim(p_payload->>'insuredName'),'');
 v_phone:=right(regexp_replace(coalesce(i.customer_mobile,''),'[^0-9]','','g'),10);
 v_net:=(p_payload->>'netPremium')::numeric;
 v_gst:=(p_payload->>'gstAmount')::numeric;
 v_gross:=(p_payload->>'grossPremium')::numeric;
 v_sum:=(p_payload->>'sumInsured')::numeric;
 if v_policy_number !~ '^54P[0-9]{5,}$' or v_name is null
   or v_phone !~ '^[6-9][0-9]{9}$' or v_net<0 or v_gst<0
   or v_gross<=0 or v_sum<=0 or abs(v_net+v_gst-v_gross)>0.01
 then raise exception 'pa_verified_fields_invalid'; end if;
 -- Serializes same-policy concurrent requests even when no normalized unique index exists.
 perform pg_advisory_xact_lock(hashtextextended(v_policy_number,0));
 if exists(select 1 from public.policies where policy_no_normalized=v_policy_number or upper(regexp_replace(policy_no,'[[:space:]]+','','g'))=v_policy_number)
 then raise exception 'pa_duplicate_policy'; end if;
 -- SECURITY HOLD: this payload has not yet been cryptographically bound to
 -- source-verified PDF field values. Reject ALL bookings until a trusted
 -- parser-to-payload adapter and its regression tests are implemented.
 raise exception 'pa_verified_payload_binding_not_implemented';
 -- The caller must supply fields verified against the original PDF.
 if nullif(p_payload->>'issuanceDate','') is null
   or nullif(p_payload->>'startDate','') is null
   or nullif(p_payload->>'endDate','') is null
   or nullif(p_payload->>'insurerId','') is null
   or nullif(p_payload->>'productName','') is null
   or (p_payload->>'startDate')::date>(p_payload->>'endDate')::date
 then raise exception 'pa_policy_fields_invalid'; end if;
 if lower(coalesce(i.lead_source_type,'')) not in ('posp','misp','partner')
 then raise exception 'pa_intermediary_type_invalid'; end if;
 v_intermediary:=nullif(trim(i.lead_source_code),'');
 v_source:=nullif(trim(i.lead_source_name),'');
 if v_intermediary is null or v_source is null
   or not exists(select 1 from public.intermediaries m
     where m.intermediary_code=v_intermediary and m.account_status='active'
       and m.associate_profile_id is not null)
 then raise exception 'pa_intermediary_unverified'; end if;
 select p.full_name into v_rm from public.intermediaries m
   join public.profiles p on p.id=m.associate_profile_id and p.is_active=true
   where m.intermediary_code=v_intermediary and m.account_status='active';
 if nullif(trim(v_rm),'') is null then raise exception 'pa_rm_unverified'; end if;
 insert into public.customers(customer_code,company_name,contact_name,phone,
   customer_type,source,creation_channel,created_by)
 values ('CUS-PA-'||replace(gen_random_uuid()::text,'-',''),null,v_name,v_phone,
   'individual',v_source,'policy_onboarding',p_operator_profile_id)
 returning id into v_customer_id;
 v_code:='POL-PA-'||replace(gen_random_uuid()::text,'-','');
 insert into public.policies(customer_id,vehicle_id,insurance_company_id,policy_no,
   policy_no_normalized,policy_code,policy_type,policy_product,business_line,
   issuance_date,start_date,end_date,premium_amount,insured_declared_value,
   status,intermediary_type,intermediary_code,lead_source,rm_name,
   calculation_version,created_by)
 values(v_customer_id,null,(p_payload->>'insurerId')::uuid,v_policy_number,
   v_policy_number,v_code,'Personal Accident',p_payload->>'productName','Non Motor',
   (p_payload->>'issuanceDate')::date,(p_payload->>'startDate')::date,
   (p_payload->>'endDate')::date,v_gross,v_sum,'active',
   case lower(i.lead_source_type) when 'posp' then 'POSP'
     when 'misp' then 'MISP' when 'partner' then 'SIBL / Partner'
     else null end,v_intermediary,v_source,v_rm,'non_motor_commercial_v1',p_operator_profile_id)
 returning id into v_policy_id;
 insert into public.non_motor_policy_details(policy_id,category,sum_insured,
   risk_location,risk_details,additional_details)
 values(v_policy_id,'Personal Accident',v_sum,
   nullif(p_payload->>'riskLocation',''),coalesce(p_payload->'risk','{}'::jsonb),
   coalesce(p_payload->'additional','{}'::jsonb));
 insert into public.policy_premium_details(policy_id,od_premium,tp_premium,
   add_on_premium,cpa_opted,cpa_amount,net_premium,gst_amount,gross_premium,
   gst_rule,calculation_version,calculation_overridden)
 values(v_policy_id,0,0,0,false,0,v_net,v_gst,v_gross,
   'IFFCO Tokio PA verified PDF','non_motor_commercial_v1',false);
 insert into public.policy_payin_details(policy_id,projected_od_percent,
   projected_od_amount,projected_tp_percent,projected_tp_amount,
   insurer_scheme_amount,total_projected_payin,tds_percent,tds_amount,
   payin_after_tds,calculation_version,commercial_status)
 values(v_policy_id,0,0,0,0,0,0,10,0,0,'non_motor_commercial_v1','needs_review');
 insert into public.policy_payin_bills(policy_id,billed_amount,status,short_payout_amount)
 values(v_policy_id,0,'Unbilled',0);
 insert into public.policy_intermediary_payouts(policy_id,intermediary_type,
   intermediary_code,retention_amount,od_payout_percent,od_payout_amount,
   tp_payout_percent,tp_payout_amount,gross_payout,status,
   calculation_version,commercial_status)
 values(v_policy_id,case lower(i.lead_source_type) when 'posp' then 'POSP'
   when 'misp' then 'MISP' else 'SIBL / Partner' end,v_intermediary,
   0,0,0,0,0,0,'Pending','non_motor_commercial_v1','needs_review');
 insert into public.policy_documents(policy_id,document_type,file_name,
   storage_bucket,storage_path,mime_type,file_size,uploaded_by,
   source_intake_id,source_intake_document_id)
 values(v_policy_id,'policy_copy',d.file_name,d.storage_bucket,d.storage_path,
   d.mime_type,d.file_size,p_operator_profile_id,p_intake_id,d.id);
 update public.policy_intake_requests set status='completed',
   final_policy_id=v_policy_id,finalized_by_profile_id=p_operator_profile_id,
   finalized_at=now(),attention_reason=null where id=p_intake_id;
 update public.policy_intake_ai_auto_booking_attempts set state='booked',
   policy_id=v_policy_id,finished_at=now(),failure_code=null
   where intake_id=p_intake_id and state='claimed';
 if not found then raise exception 'pa_ledger_finalization_failed'; end if;
 return jsonb_build_object('ok',true,'policyId',v_policy_id,'policyCode',v_code);
end;
$$;
revoke all on function public.finalize_iffco_pa_auto_booking_v1(uuid,uuid,text,uuid,jsonb)
 from public,anon,authenticated;
grant execute on function public.finalize_iffco_pa_auto_booking_v1(uuid,uuid,text,uuid,jsonb)
 to service_role;
commit;
