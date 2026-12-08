-- Add same-line endorsement support; existing Motor and conversion paths retained.
begin;
create or replace function public.save_policy_endorsement_v1(
 p_policy_id uuid,p_intake_id uuid,p_document_id uuid,p_expected_revision timestamptz,
 p_requester uuid,p_payload jsonb,p_approval_id uuid default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 p public.policies%rowtype;
 i public.policy_intake_requests%rowtype;
 d public.policy_intake_documents%rowtype;
 original public.policy_documents%rowtype;
 v_before jsonb; v_after jsonb; v_result jsonb; v_copy uuid;
 v_number text; v_input_number text; v_registration text; v_chassis text;
 v_financial_changed boolean;
 v_settled boolean; v_endorsement_id uuid; v_adjustment jsonb:=p_payload #> '{endorsement,adjustment}';
 v_premium_delta numeric(14,2); v_payin_delta numeric(14,2); v_payout_delta numeric(14,2);
 v_vehicle public.vehicles%rowtype;
 v_customer public.customers%rowtype;
 v_master jsonb:=p_payload #> '{endorsement,master}';
 v_conversion jsonb:=p_payload #> '{endorsement,conversion}';
 v_same jsonb:=p_payload #> '{endorsement,sameLine}';
 v_same_line boolean:=coalesce(jsonb_typeof(v_same)='object',false);
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line not in ('Motor','Non Motor','Life','Health') or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 if v_same_line then
   if p.business_line not in ('Non Motor','Life','Health') or jsonb_typeof(v_conversion)='object'
   or not exists(select 1 from public.profiles pr where pr.id=p_requester and pr.is_active and pr.role in ('it_super_user','it_user','super_admin')) then raise exception 'ENDORSEMENT_SAME_LINE_DENIED'; end if;
 elsif p.business_line in ('Life','Health') then raise exception 'ENDORSEMENT_BUSINESS_LINE_REVIEW_REQUIRED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type not in ('motor','non_motor','life','health') or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 if p.business_line='Motor' then
   select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
   if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 elsif not v_same_line and jsonb_typeof(v_conversion) is distinct from 'object' then raise exception 'ENDORSEMENT_BUSINESS_LINE_REVIEW_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or (p.business_line='Motor' and v_vehicle.updated_at is distinct from nullif(p_payload #>> '{endorsement,vehicleRevision}','')::timestamptz) or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
 if v_master is null or length(coalesce(v_master->>'name','')) not between 1 and 250 or length(coalesce(v_master->>'address',''))>2000 or length(coalesce(v_master->>'registration',''))>30 or length(coalesce(v_master->>'chassis',''))>80 or length(coalesce(v_master->>'engine',''))>80 then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
 select upper(regexp_replace(coalesce(f->>'value',''),'[^A-Za-z0-9]','','g')) into v_input_number
 from jsonb_array_elements(coalesce(to_jsonb(i.ocr_fields),'[]'::jsonb)) f where f->>'key'='policy_number' limit 1;
 select upper(regexp_replace(coalesce(f->>'value',''),'[^A-Za-z0-9]','','g')) into v_registration
 from jsonb_array_elements(coalesce(to_jsonb(i.ocr_fields),'[]'::jsonb)) f where f->>'key'='vehicle_registration_number' limit 1;
 select upper(regexp_replace(coalesce(f->>'value',''),'[^A-Za-z0-9]','','g')) into v_chassis
 from jsonb_array_elements(coalesce(to_jsonb(i.ocr_fields),'[]'::jsonb)) f where f->>'key'='vehicle_chassis_number' limit 1;
 v_number:=upper(regexp_replace(coalesce(p_payload #>> '{policy,policyNumber}',''),'[^A-Za-z0-9]','','g'));
 if coalesce(v_input_number,'')='' or nullif(v_number,'') is null
 or (v_input_number is distinct from p.policy_no_normalized and not exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_input_number and a.policy_id=p.id) and not (
 (coalesce(v_registration,'')<>'' and v_registration=upper(regexp_replace(coalesce(v_vehicle.vehicle_no,''),'[^A-Za-z0-9]','','g')))
 or (coalesce(v_chassis,'')<>'' and v_chassis=upper(regexp_replace(coalesce(v_vehicle.chassis_no,''),'[^A-Za-z0-9]','','g'))))) then raise exception 'ENDORSEMENT_RELATIONSHIP_UNVERIFIED'; end if;
 if v_same_line and (i.policy_type::text is distinct from (case p.business_line when 'Non Motor' then 'non_motor' when 'Life' then 'life' else 'health' end)
 or (v_input_number is distinct from p.policy_no_normalized and not exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_input_number and a.policy_id=p.id))) then raise exception 'ENDORSEMENT_RELATIONSHIP_UNVERIFIED'; end if;
 -- Unposted policy corrections reuse the canonical editor.
 if p_payload #>> '{policy,businessLine}' is distinct from p.business_line then raise exception 'ENDORSEMENT_BUSINESS_LINE_REVIEW_REQUIRED'; end if;
 if exists(select 1 from public.policies x where x.id<>p.id and x.policy_no_normalized=v_number)
 or exists(select 1 from public.policy_endorsements e where e.policy_id<>p.id and upper(regexp_replace(coalesce(e.before_details #>> '{policy,policy_no}',''),'[^A-Za-z0-9]','','g'))=v_number) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 if nullif(p.policy_no_normalized,'') is null then raise exception 'ENDORSEMENT_ORIGINAL_NUMBER_REQUIRED'; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(p.policy_no_normalized,v_number),812));
 perform pg_advisory_xact_lock(hashtextextended(greatest(p.policy_no_normalized,v_number),812));
 if exists(select 1 from public.policies x where x.id<>p.id and x.policy_no_normalized=v_number) or exists(select 1 from public.policy_endorsement_numbers a where a.policy_id<>p.id and a.normalized_number in (p.policy_no_normalized,v_number)) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 insert into public.policy_endorsement_numbers(normalized_number,policy_id) values(p.policy_no_normalized,p.id) on conflict do nothing;
 if exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=p.policy_no_normalized and a.policy_id<>p.id) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 select pd.* into original from public.policy_documents pd where pd.policy_id=p.id and pd.document_type='policy_copy' order by pd.created_at,pd.id limit 1 for update;
 if not found then raise exception 'ENDORSEMENT_ORIGINAL_COPY_REQUIRED'; end if;
 if exists(select 1 from public.policy_documents pd where pd.storage_bucket=d.storage_bucket and pd.storage_path=d.storage_path) then raise exception 'ENDORSEMENT_COPY_ALREADY_LINKED'; end if;
 perform 1 from storage.objects where bucket_id=original.storage_bucket and name=original.storage_path for update;
 if not found then raise exception 'ENDORSEMENT_ORIGINAL_COPY_REQUIRED'; end if;
 perform 1 from storage.objects where bucket_id=d.storage_bucket and name=d.storage_path for update;
 if not found then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 v_before:=public.policy_endorsement_snapshot_v1(p.id);
 -- Posted/settled policies never enter the canonical financial rewrite path.
 v_settled := exists(select 1 from public.accounts_invoice_lines x where x.policy_id=p.id)
 or exists(select 1 from public.partner_payables x where x.policy_id=p.id)
 or exists(select 1 from public.policy_payin_bills x where x.policy_id=p.id)
 or exists(select 1 from public.reconciliation_lines x where x.policy_id=p.id)
 or exists(select 1 from public.accounting_periods x where x.status='Closed' and p.issuance_date between x.period_start and x.period_end)
 or coalesce(v_before #>> '{payin,commercial_status}'='reviewed',false)
 or exists(select 1 from jsonb_array_elements(v_before->'payout') x where coalesce(x->>'status','') not in ('Pending') or x->>'commercial_status'='reviewed' or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null);
 if v_same_line then
   -- All same-line writes occur inside this locked transaction; no ordinary editor calls.
   if length(coalesce(p_payload #>> '{policy,policyNumber}','')) not between 1 and 250
   or length(coalesce(p_payload #>> '{policy,remarks}',''))>2000 then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if p.business_line='Non Motor' then
     if (v_same - array['riskTitle','riskLocation','oldRiskTitle','oldRiskLocation']) <> '{}'::jsonb
     or length(coalesce(v_same->>'riskTitle',''))>250 or length(coalesce(v_same->>'riskLocation',''))>2000 then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
     perform 1 from public.non_motor_policy_details n where n.policy_id=p.id for update;
     if not found then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
     if not exists(select 1 from public.non_motor_policy_details n where n.policy_id=p.id and coalesce(n.risk_title,'')=coalesce(v_same->>'oldRiskTitle','') and coalesce(n.risk_location,'')=coalesce(v_same->>'oldRiskLocation','')) then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
     update public.non_motor_policy_details set risk_title=nullif(btrim(v_same->>'riskTitle'),''),
       risk_location=nullif(btrim(v_same->>'riskLocation'),''),
       risk_details=coalesce(risk_details,'{}'::jsonb)
         || case when coalesce(risk_details,'{}'::jsonb) ? 'riskTitle' then jsonb_build_object('riskTitle',v_same->>'riskTitle') else '{}'::jsonb end
         || case when coalesce(risk_details,'{}'::jsonb) ? 'riskLocation' then jsonb_build_object('riskLocation',v_same->>'riskLocation') else '{}'::jsonb end
     where policy_id=p.id;
   else
     if (v_same - array['paymentMode','oldPaymentMode']) <> '{}'::jsonb or (v_same->>'paymentMode' is distinct from v_same->>'oldPaymentMode' and coalesce(v_same->>'paymentMode','') not in ('Cash','Cheque','NEFT/RTGS','UPI','Credit/Debit Card','Net Banking')) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
     perform 1 from public.life_health_policy_details h join public.life_health_cases c on c.id=h.source_case_id where h.policy_id=p.id and c.final_policy_id=p.id and c.business_line=p.business_line and c.status='issued' for update of h,c;
     if not found then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
     if not exists(select 1 from public.life_health_policy_details h where h.policy_id=p.id and coalesce(h.payment_mode,'')=coalesce(v_same->>'oldPaymentMode','')) then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
     if v_same->>'paymentMode' is distinct from v_same->>'oldPaymentMode' then
       update public.life_health_policy_details set payment_mode=v_same->>'paymentMode' where policy_id=p.id;
       update public.life_health_cases set payment_mode=v_same->>'paymentMode' where final_policy_id=p.id;
     end if;
   end if;
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then
     if not v_settled then raise exception 'ENDORSEMENT_ADJUSTMENT_UNSETTLED'; end if;
     if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
     if length(btrim(coalesce(v_adjustment->>'reason',''))) not between 5 and 2000 then raise exception 'ENDORSEMENT_ADJUSTMENT_REASON_REQUIRED'; end if;
     if coalesce(v_adjustment->>'premiumDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})? or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' or (v_adjustment is not null and v_adjustment<>'null'::jsonb) then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   if v_input_number is distinct from p.policy_no_normalized and not exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_input_number and a.policy_id=p.id) then raise exception 'ENDORSEMENT_RELATIONSHIP_UNVERIFIED'; end if;
   if p_payload #>> '{policy,validFrom}' is distinct from p.start_date::text or p_payload #>> '{policy,validUpto}' is distinct from p.end_date::text or p_payload #>> '{policy,issuanceDate}' is distinct from p.issuance_date::text or p_payload #>> '{policy,intermediaryCode}' is distinct from p.intermediary_code or p_payload #>> '{policy,rmName}' is distinct from p.rm_name then raise exception 'ENDORSEMENT_COVERAGE_REVIEW_REQUIRED'; end if;
   update public.policies set policy_no=p_payload #>> '{policy,policyNumber}',policy_no_normalized=v_number,remarks=p_payload #>> '{policy,remarks}',updated_at=now() where id=p.id;
   v_result:=jsonb_build_object('ok',true,'policyId',p.id,'policyCode',p.policy_code);
 elsif v_settled then
   -- Settled mode permits policy number and remarks corrections only; source, cover and financial rows are preserved.
   if p_payload #>> '{policy,insuranceCompanyId}' is distinct from p.insurance_company_id::text
   or p_payload #>> '{policy,validFrom}' is distinct from p.start_date::text
   or p_payload #>> '{policy,validUpto}' is distinct from p.end_date::text
   or p_payload #>> '{policy,issuanceDate}' is distinct from p.issuance_date::text
   then raise exception 'ENDORSEMENT_COVERAGE_REVIEW_REQUIRED'; end if;
   if p_payload #>> '{policy,intermediaryCode}' is distinct from p.intermediary_code
   or p_payload #>> '{policy,rmName}' is distinct from p.rm_name
   or p_payload #>> '{policy,policyType}' is distinct from p.policy_type
   or coalesce(nullif(p_payload #>> '{policy,idv}','')::numeric,0) is distinct from coalesce(p.insured_declared_value,0)
   then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   -- Do not silently discard normal premium edits on a posted policy.
   -- Signed adjustments are a separate reviewed ledger, not a rewrite.
   if coalesce(nullif(p_payload #>> '{premium,od}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,od_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,tp}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,tp_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,addOnPremium}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,add_on_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,cpa}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,cpa_amount}')::numeric,0)
   or coalesce((p_payload #>> '{premium,cpaOpted}')::boolean,false) is distinct from coalesce((v_before #>> '{premium,cpa_opted}')::boolean,false)
   then raise exception 'ENDORSEMENT_POSTED_PREMIUM_EDIT'; end if;
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then
     if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
     if length(btrim(coalesce(v_adjustment->>'reason',''))) not between 5 and 2000 then raise exception 'ENDORSEMENT_ADJUSTMENT_REASON_REQUIRED'; end if;
     if coalesce(v_adjustment->>'premiumDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payinDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payoutDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
     v_premium_delta:=(v_adjustment->>'premiumDelta')::numeric;
     v_payin_delta:=(v_adjustment->>'payinDelta')::numeric;
     v_payout_delta:=(v_adjustment->>'payoutDelta')::numeric;
     if v_premium_delta=0 and v_payin_delta=0 and v_payout_delta=0 then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
   end if;
   update public.policies set policy_no=p_payload #>> '{policy,policyNumber}',policy_no_normalized=v_number,remarks=p_payload #>> '{policy,remarks}',updated_at=now() where id=p.id;
   v_result:=jsonb_build_object('ok',true,'policyId',p.id,'policyCode',p.policy_code);
 else
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then raise exception 'ENDORSEMENT_ADJUSTMENT_UNSETTLED'; end if;
 -- Reuse canonical edit validation and date approval; never invoke create/intake booking.
 v_result:=public.save_motor_policy_with_date_approval_v1(p_operation=>'edit',p_payload=>p_payload,p_requester=>p_requester,p_approval_id=>p_approval_id,p_policy_id=>p.id);
 if coalesce((v_result->>'ok')::boolean,false) is not true or (v_result->>'policyId')::uuid is distinct from p.id then raise exception 'ENDORSEMENT_SAVE_NOT_CONFIRMED'; end if;
 end if;
 -- Store insured corrections on this policy only, even if the master is shared.
 if btrim(v_master->>'name') is distinct from coalesce(v_before #>> '{customer,contact_name}','')
 or nullif(btrim(v_master->>'address'),'') is distinct from nullif(v_before #>> '{customer,address}','') then
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
 end if;
 if p.business_line='Motor' and jsonb_typeof(v_conversion) is distinct from 'object' and (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if p.business_line='Motor' and jsonb_typeof(v_conversion) is distinct from 'object' and v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 if jsonb_typeof(v_conversion)='object' then
   perform public.convert_motor_endorsement_business_line_v1(p.id,p_requester,v_conversion,p_payload,v_registration,v_chassis);
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 ((v_before->'premium') - array['updated_at','created_at']::text[]) is distinct from ((v_after->'premium') - array['updated_at','created_at']::text[])
 or ((v_before->'payin') - array['updated_at','created_at']::text[]) is distinct from ((v_after->'payin') - array['updated_at','created_at']::text[])
 or (select coalesce(jsonb_agg(x - array['updated_at','created_at']::text[]),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x - array['updated_at','created_at']::text[]),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
 if v_financial_changed then
   if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true'
   or exists(select 1 from public.accounts_invoice_lines x where x.policy_id=p.id)
   or exists(select 1 from public.partner_payables x where x.policy_id=p.id)
   or exists(select 1 from public.policy_payin_bills x where x.policy_id=p.id)
   or exists(select 1 from public.reconciliation_lines x where x.policy_id=p.id)
   or exists(select 1 from public.accounting_periods x where x.status='Closed' and p.issuance_date between x.period_start and x.period_end)
   or v_before #>> '{payin,commercial_status}'='reviewed'
   or exists(select 1 from jsonb_array_elements(v_before->'payout') x where coalesce(x->>'status','') not in ('Pending') or x->>'commercial_status'='reviewed' or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null)
   or exists(select 1 from jsonb_array_elements(v_after->'payout') x where coalesce(x->>'status','') not in ('Pending') or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null)
   then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   -- The canonical transaction computes revised figures; immutable snapshots
   -- preserve the old and new amounts without creating payment or receipt rows.
 end if;
 -- The staged PDF is an optional replacement for the endorsement attachment only.
 if jsonb_typeof(p_payload #> '{endorsement,uploadedCopy}')='object' then
   d.storage_path:=p_payload #>> '{endorsement,uploadedCopy,storagePath}';
   d.storage_bucket:='policy-documents';
   d.file_name:=p_payload #>> '{endorsement,uploadedCopy,fileName}';
   d.file_size:=(p_payload #>> '{endorsement,uploadedCopy,size}')::bigint;
   d.mime_type:='application/pdf';
   if d.storage_path not like 'endorsement-staging/'||p.id::text||'/'||i.id::text||'/'||p_requester::text||'/%' or d.file_size not between 5 and 15728640 then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
   perform 1 from storage.objects where bucket_id=d.storage_bucket and name=d.storage_path for update;
   if not found then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
   if exists(select 1 from public.policy_documents pd where pd.storage_bucket=d.storage_bucket and pd.storage_path=d.storage_path) then raise exception 'ENDORSEMENT_COPY_ALREADY_LINKED'; end if;
 end if;
 insert into public.policy_documents(policy_id,document_type,file_name,storage_bucket,storage_path,mime_type,file_size,uploaded_by,source_intake_id,source_intake_document_id)
 values(p.id,'endorsement_copy',d.file_name,d.storage_bucket,d.storage_path,d.mime_type,d.file_size,p_requester,i.id,d.id) returning id into v_copy;
 insert into public.policy_endorsements(policy_id,intake_id,source_document_id,document_id,original_document_id,original_file_name,file_name,before_details,after_details,processed_by)
 values(p.id,i.id,d.id,v_copy,original.id,original.file_name,d.file_name,v_before,v_after,p_requester) returning id into v_endorsement_id;
 if v_settled and v_premium_delta is not null then
   insert into public.policy_endorsement_financial_adjustments(endorsement_id,policy_id,premium_delta,payin_delta,payout_delta,reason,requested_by)
   values(v_endorsement_id,p.id,v_premium_delta,v_payin_delta,v_payout_delta,btrim(v_adjustment->>'reason'),p_requester);
 end if;
 insert into public.policy_endorsement_numbers(normalized_number,policy_id) values(v_number,p.id) on conflict do nothing;
 if exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_number and a.policy_id<>p.id) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 update public.policy_intake_requests set status='completed',final_policy_id=p.id,finalized_by_profile_id=p_requester,finalized_at=now(),attention_reason=null where id=i.id;
 return v_result;
end;$$;
revoke all on function public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid) to service_role;

 or coalesce(v_adjustment->>'payinDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})? or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' or (v_adjustment is not null and v_adjustment<>'null'::jsonb) then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   if v_input_number is distinct from p.policy_no_normalized and not exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_input_number and a.policy_id=p.id) then raise exception 'ENDORSEMENT_RELATIONSHIP_UNVERIFIED'; end if;
   if p_payload #>> '{policy,validFrom}' is distinct from p.start_date::text or p_payload #>> '{policy,validUpto}' is distinct from p.end_date::text or p_payload #>> '{policy,issuanceDate}' is distinct from p.issuance_date::text or p_payload #>> '{policy,intermediaryCode}' is distinct from p.intermediary_code or p_payload #>> '{policy,rmName}' is distinct from p.rm_name then raise exception 'ENDORSEMENT_COVERAGE_REVIEW_REQUIRED'; end if;
   update public.policies set policy_no=p_payload #>> '{policy,policyNumber}',policy_no_normalized=v_number,remarks=p_payload #>> '{policy,remarks}',updated_at=now() where id=p.id;
   v_result:=jsonb_build_object('ok',true,'policyId',p.id,'policyCode',p.policy_code);
 elsif v_settled then
   -- Settled mode permits policy number and remarks corrections only; source, cover and financial rows are preserved.
   if p_payload #>> '{policy,insuranceCompanyId}' is distinct from p.insurance_company_id::text
   or p_payload #>> '{policy,validFrom}' is distinct from p.start_date::text
   or p_payload #>> '{policy,validUpto}' is distinct from p.end_date::text
   or p_payload #>> '{policy,issuanceDate}' is distinct from p.issuance_date::text
   then raise exception 'ENDORSEMENT_COVERAGE_REVIEW_REQUIRED'; end if;
   if p_payload #>> '{policy,intermediaryCode}' is distinct from p.intermediary_code
   or p_payload #>> '{policy,rmName}' is distinct from p.rm_name
   or p_payload #>> '{policy,policyType}' is distinct from p.policy_type
   or coalesce(nullif(p_payload #>> '{policy,idv}','')::numeric,0) is distinct from coalesce(p.insured_declared_value,0)
   then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   -- Do not silently discard normal premium edits on a posted policy.
   -- Signed adjustments are a separate reviewed ledger, not a rewrite.
   if coalesce(nullif(p_payload #>> '{premium,od}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,od_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,tp}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,tp_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,addOnPremium}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,add_on_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,cpa}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,cpa_amount}')::numeric,0)
   or coalesce((p_payload #>> '{premium,cpaOpted}')::boolean,false) is distinct from coalesce((v_before #>> '{premium,cpa_opted}')::boolean,false)
   then raise exception 'ENDORSEMENT_POSTED_PREMIUM_EDIT'; end if;
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then
     if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
     if length(btrim(coalesce(v_adjustment->>'reason',''))) not between 5 and 2000 then raise exception 'ENDORSEMENT_ADJUSTMENT_REASON_REQUIRED'; end if;
     if coalesce(v_adjustment->>'premiumDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payinDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payoutDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
     v_premium_delta:=(v_adjustment->>'premiumDelta')::numeric;
     v_payin_delta:=(v_adjustment->>'payinDelta')::numeric;
     v_payout_delta:=(v_adjustment->>'payoutDelta')::numeric;
     if v_premium_delta=0 and v_payin_delta=0 and v_payout_delta=0 then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
   end if;
   update public.policies set policy_no=p_payload #>> '{policy,policyNumber}',policy_no_normalized=v_number,remarks=p_payload #>> '{policy,remarks}',updated_at=now() where id=p.id;
   v_result:=jsonb_build_object('ok',true,'policyId',p.id,'policyCode',p.policy_code);
 else
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then raise exception 'ENDORSEMENT_ADJUSTMENT_UNSETTLED'; end if;
 -- Reuse canonical edit validation and date approval; never invoke create/intake booking.
 v_result:=public.save_motor_policy_with_date_approval_v1(p_operation=>'edit',p_payload=>p_payload,p_requester=>p_requester,p_approval_id=>p_approval_id,p_policy_id=>p.id);
 if coalesce((v_result->>'ok')::boolean,false) is not true or (v_result->>'policyId')::uuid is distinct from p.id then raise exception 'ENDORSEMENT_SAVE_NOT_CONFIRMED'; end if;
 end if;
 -- Store insured corrections on this policy only, even if the master is shared.
 if btrim(v_master->>'name') is distinct from coalesce(v_before #>> '{customer,contact_name}','')
 or nullif(btrim(v_master->>'address'),'') is distinct from nullif(v_before #>> '{customer,address}','') then
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
 end if;
 if p.business_line='Motor' and jsonb_typeof(v_conversion) is distinct from 'object' and (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if p.business_line='Motor' and jsonb_typeof(v_conversion) is distinct from 'object' and v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 if jsonb_typeof(v_conversion)='object' then
   perform public.convert_motor_endorsement_business_line_v1(p.id,p_requester,v_conversion,p_payload,v_registration,v_chassis);
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 ((v_before->'premium') - array['updated_at','created_at']::text[]) is distinct from ((v_after->'premium') - array['updated_at','created_at']::text[])
 or ((v_before->'payin') - array['updated_at','created_at']::text[]) is distinct from ((v_after->'payin') - array['updated_at','created_at']::text[])
 or (select coalesce(jsonb_agg(x - array['updated_at','created_at']::text[]),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x - array['updated_at','created_at']::text[]),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
 if v_financial_changed then
   if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true'
   or exists(select 1 from public.accounts_invoice_lines x where x.policy_id=p.id)
   or exists(select 1 from public.partner_payables x where x.policy_id=p.id)
   or exists(select 1 from public.policy_payin_bills x where x.policy_id=p.id)
   or exists(select 1 from public.reconciliation_lines x where x.policy_id=p.id)
   or exists(select 1 from public.accounting_periods x where x.status='Closed' and p.issuance_date between x.period_start and x.period_end)
   or v_before #>> '{payin,commercial_status}'='reviewed'
   or exists(select 1 from jsonb_array_elements(v_before->'payout') x where coalesce(x->>'status','') not in ('Pending') or x->>'commercial_status'='reviewed' or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null)
   or exists(select 1 from jsonb_array_elements(v_after->'payout') x where coalesce(x->>'status','') not in ('Pending') or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null)
   then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   -- The canonical transaction computes revised figures; immutable snapshots
   -- preserve the old and new amounts without creating payment or receipt rows.
 end if;
 -- The staged PDF is an optional replacement for the endorsement attachment only.
 if jsonb_typeof(p_payload #> '{endorsement,uploadedCopy}')='object' then
   d.storage_path:=p_payload #>> '{endorsement,uploadedCopy,storagePath}';
   d.storage_bucket:='policy-documents';
   d.file_name:=p_payload #>> '{endorsement,uploadedCopy,fileName}';
   d.file_size:=(p_payload #>> '{endorsement,uploadedCopy,size}')::bigint;
   d.mime_type:='application/pdf';
   if d.storage_path not like 'endorsement-staging/'||p.id::text||'/'||i.id::text||'/'||p_requester::text||'/%' or d.file_size not between 5 and 15728640 then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
   perform 1 from storage.objects where bucket_id=d.storage_bucket and name=d.storage_path for update;
   if not found then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
   if exists(select 1 from public.policy_documents pd where pd.storage_bucket=d.storage_bucket and pd.storage_path=d.storage_path) then raise exception 'ENDORSEMENT_COPY_ALREADY_LINKED'; end if;
 end if;
 insert into public.policy_documents(policy_id,document_type,file_name,storage_bucket,storage_path,mime_type,file_size,uploaded_by,source_intake_id,source_intake_document_id)
 values(p.id,'endorsement_copy',d.file_name,d.storage_bucket,d.storage_path,d.mime_type,d.file_size,p_requester,i.id,d.id) returning id into v_copy;
 insert into public.policy_endorsements(policy_id,intake_id,source_document_id,document_id,original_document_id,original_file_name,file_name,before_details,after_details,processed_by)
 values(p.id,i.id,d.id,v_copy,original.id,original.file_name,d.file_name,v_before,v_after,p_requester) returning id into v_endorsement_id;
 if v_settled and v_premium_delta is not null then
   insert into public.policy_endorsement_financial_adjustments(endorsement_id,policy_id,premium_delta,payin_delta,payout_delta,reason,requested_by)
   values(v_endorsement_id,p.id,v_premium_delta,v_payin_delta,v_payout_delta,btrim(v_adjustment->>'reason'),p_requester);
 end if;
 insert into public.policy_endorsement_numbers(normalized_number,policy_id) values(v_number,p.id) on conflict do nothing;
 if exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_number and a.policy_id<>p.id) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 update public.policy_intake_requests set status='completed',final_policy_id=p.id,finalized_by_profile_id=p_requester,finalized_at=now(),attention_reason=null where id=i.id;
 return v_result;
end;$$;
revoke all on function public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid) to service_role;

 or coalesce(v_adjustment->>'payoutDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})? or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' or (v_adjustment is not null and v_adjustment<>'null'::jsonb) then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   if v_input_number is distinct from p.policy_no_normalized and not exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_input_number and a.policy_id=p.id) then raise exception 'ENDORSEMENT_RELATIONSHIP_UNVERIFIED'; end if;
   if p_payload #>> '{policy,validFrom}' is distinct from p.start_date::text or p_payload #>> '{policy,validUpto}' is distinct from p.end_date::text or p_payload #>> '{policy,issuanceDate}' is distinct from p.issuance_date::text or p_payload #>> '{policy,intermediaryCode}' is distinct from p.intermediary_code or p_payload #>> '{policy,rmName}' is distinct from p.rm_name then raise exception 'ENDORSEMENT_COVERAGE_REVIEW_REQUIRED'; end if;
   update public.policies set policy_no=p_payload #>> '{policy,policyNumber}',policy_no_normalized=v_number,remarks=p_payload #>> '{policy,remarks}',updated_at=now() where id=p.id;
   v_result:=jsonb_build_object('ok',true,'policyId',p.id,'policyCode',p.policy_code);
 elsif v_settled then
   -- Settled mode permits policy number and remarks corrections only; source, cover and financial rows are preserved.
   if p_payload #>> '{policy,insuranceCompanyId}' is distinct from p.insurance_company_id::text
   or p_payload #>> '{policy,validFrom}' is distinct from p.start_date::text
   or p_payload #>> '{policy,validUpto}' is distinct from p.end_date::text
   or p_payload #>> '{policy,issuanceDate}' is distinct from p.issuance_date::text
   then raise exception 'ENDORSEMENT_COVERAGE_REVIEW_REQUIRED'; end if;
   if p_payload #>> '{policy,intermediaryCode}' is distinct from p.intermediary_code
   or p_payload #>> '{policy,rmName}' is distinct from p.rm_name
   or p_payload #>> '{policy,policyType}' is distinct from p.policy_type
   or coalesce(nullif(p_payload #>> '{policy,idv}','')::numeric,0) is distinct from coalesce(p.insured_declared_value,0)
   then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   -- Do not silently discard normal premium edits on a posted policy.
   -- Signed adjustments are a separate reviewed ledger, not a rewrite.
   if coalesce(nullif(p_payload #>> '{premium,od}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,od_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,tp}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,tp_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,addOnPremium}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,add_on_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,cpa}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,cpa_amount}')::numeric,0)
   or coalesce((p_payload #>> '{premium,cpaOpted}')::boolean,false) is distinct from coalesce((v_before #>> '{premium,cpa_opted}')::boolean,false)
   then raise exception 'ENDORSEMENT_POSTED_PREMIUM_EDIT'; end if;
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then
     if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
     if length(btrim(coalesce(v_adjustment->>'reason',''))) not between 5 and 2000 then raise exception 'ENDORSEMENT_ADJUSTMENT_REASON_REQUIRED'; end if;
     if coalesce(v_adjustment->>'premiumDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payinDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payoutDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
     v_premium_delta:=(v_adjustment->>'premiumDelta')::numeric;
     v_payin_delta:=(v_adjustment->>'payinDelta')::numeric;
     v_payout_delta:=(v_adjustment->>'payoutDelta')::numeric;
     if v_premium_delta=0 and v_payin_delta=0 and v_payout_delta=0 then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
   end if;
   update public.policies set policy_no=p_payload #>> '{policy,policyNumber}',policy_no_normalized=v_number,remarks=p_payload #>> '{policy,remarks}',updated_at=now() where id=p.id;
   v_result:=jsonb_build_object('ok',true,'policyId',p.id,'policyCode',p.policy_code);
 else
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then raise exception 'ENDORSEMENT_ADJUSTMENT_UNSETTLED'; end if;
 -- Reuse canonical edit validation and date approval; never invoke create/intake booking.
 v_result:=public.save_motor_policy_with_date_approval_v1(p_operation=>'edit',p_payload=>p_payload,p_requester=>p_requester,p_approval_id=>p_approval_id,p_policy_id=>p.id);
 if coalesce((v_result->>'ok')::boolean,false) is not true or (v_result->>'policyId')::uuid is distinct from p.id then raise exception 'ENDORSEMENT_SAVE_NOT_CONFIRMED'; end if;
 end if;
 -- Store insured corrections on this policy only, even if the master is shared.
 if btrim(v_master->>'name') is distinct from coalesce(v_before #>> '{customer,contact_name}','')
 or nullif(btrim(v_master->>'address'),'') is distinct from nullif(v_before #>> '{customer,address}','') then
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
 end if;
 if p.business_line='Motor' and jsonb_typeof(v_conversion) is distinct from 'object' and (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if p.business_line='Motor' and jsonb_typeof(v_conversion) is distinct from 'object' and v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 if jsonb_typeof(v_conversion)='object' then
   perform public.convert_motor_endorsement_business_line_v1(p.id,p_requester,v_conversion,p_payload,v_registration,v_chassis);
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 ((v_before->'premium') - array['updated_at','created_at']::text[]) is distinct from ((v_after->'premium') - array['updated_at','created_at']::text[])
 or ((v_before->'payin') - array['updated_at','created_at']::text[]) is distinct from ((v_after->'payin') - array['updated_at','created_at']::text[])
 or (select coalesce(jsonb_agg(x - array['updated_at','created_at']::text[]),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x - array['updated_at','created_at']::text[]),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
 if v_financial_changed then
   if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true'
   or exists(select 1 from public.accounts_invoice_lines x where x.policy_id=p.id)
   or exists(select 1 from public.partner_payables x where x.policy_id=p.id)
   or exists(select 1 from public.policy_payin_bills x where x.policy_id=p.id)
   or exists(select 1 from public.reconciliation_lines x where x.policy_id=p.id)
   or exists(select 1 from public.accounting_periods x where x.status='Closed' and p.issuance_date between x.period_start and x.period_end)
   or v_before #>> '{payin,commercial_status}'='reviewed'
   or exists(select 1 from jsonb_array_elements(v_before->'payout') x where coalesce(x->>'status','') not in ('Pending') or x->>'commercial_status'='reviewed' or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null)
   or exists(select 1 from jsonb_array_elements(v_after->'payout') x where coalesce(x->>'status','') not in ('Pending') or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null)
   then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   -- The canonical transaction computes revised figures; immutable snapshots
   -- preserve the old and new amounts without creating payment or receipt rows.
 end if;
 -- The staged PDF is an optional replacement for the endorsement attachment only.
 if jsonb_typeof(p_payload #> '{endorsement,uploadedCopy}')='object' then
   d.storage_path:=p_payload #>> '{endorsement,uploadedCopy,storagePath}';
   d.storage_bucket:='policy-documents';
   d.file_name:=p_payload #>> '{endorsement,uploadedCopy,fileName}';
   d.file_size:=(p_payload #>> '{endorsement,uploadedCopy,size}')::bigint;
   d.mime_type:='application/pdf';
   if d.storage_path not like 'endorsement-staging/'||p.id::text||'/'||i.id::text||'/'||p_requester::text||'/%' or d.file_size not between 5 and 15728640 then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
   perform 1 from storage.objects where bucket_id=d.storage_bucket and name=d.storage_path for update;
   if not found then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
   if exists(select 1 from public.policy_documents pd where pd.storage_bucket=d.storage_bucket and pd.storage_path=d.storage_path) then raise exception 'ENDORSEMENT_COPY_ALREADY_LINKED'; end if;
 end if;
 insert into public.policy_documents(policy_id,document_type,file_name,storage_bucket,storage_path,mime_type,file_size,uploaded_by,source_intake_id,source_intake_document_id)
 values(p.id,'endorsement_copy',d.file_name,d.storage_bucket,d.storage_path,d.mime_type,d.file_size,p_requester,i.id,d.id) returning id into v_copy;
 insert into public.policy_endorsements(policy_id,intake_id,source_document_id,document_id,original_document_id,original_file_name,file_name,before_details,after_details,processed_by)
 values(p.id,i.id,d.id,v_copy,original.id,original.file_name,d.file_name,v_before,v_after,p_requester) returning id into v_endorsement_id;
 if v_settled and v_premium_delta is not null then
   insert into public.policy_endorsement_financial_adjustments(endorsement_id,policy_id,premium_delta,payin_delta,payout_delta,reason,requested_by)
   values(v_endorsement_id,p.id,v_premium_delta,v_payin_delta,v_payout_delta,btrim(v_adjustment->>'reason'),p_requester);
 end if;
 insert into public.policy_endorsement_numbers(normalized_number,policy_id) values(v_number,p.id) on conflict do nothing;
 if exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_number and a.policy_id<>p.id) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 update public.policy_intake_requests set status='completed',final_policy_id=p.id,finalized_by_profile_id=p_requester,finalized_at=now(),attention_reason=null where id=i.id;
 return v_result;
end;$$;
revoke all on function public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid) to service_role;

 then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
     v_premium_delta:=(v_adjustment->>'premiumDelta')::numeric;
     v_payin_delta:=(v_adjustment->>'payinDelta')::numeric;
     v_payout_delta:=(v_adjustment->>'payoutDelta')::numeric;
     if v_premium_delta=0 and v_payin_delta=0 and v_payout_delta=0 then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
   end if;
   update public.policies set policy_no=btrim(p_payload #>> '{policy,policyNumber}'),policy_no_normalized=v_number,remarks=p_payload #>> '{policy,remarks}',updated_at=now() where id=p.id;
   v_result:=jsonb_build_object('ok',true,'policyId',p.id,'policyCode',p.policy_code);
 elsif jsonb_typeof(v_conversion)='object' then
   if v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' or (v_adjustment is not null and v_adjustment<>'null'::jsonb) then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   if v_input_number is distinct from p.policy_no_normalized and not exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_input_number and a.policy_id=p.id) then raise exception 'ENDORSEMENT_RELATIONSHIP_UNVERIFIED'; end if;
   if p_payload #>> '{policy,validFrom}' is distinct from p.start_date::text or p_payload #>> '{policy,validUpto}' is distinct from p.end_date::text or p_payload #>> '{policy,issuanceDate}' is distinct from p.issuance_date::text or p_payload #>> '{policy,intermediaryCode}' is distinct from p.intermediary_code or p_payload #>> '{policy,rmName}' is distinct from p.rm_name then raise exception 'ENDORSEMENT_COVERAGE_REVIEW_REQUIRED'; end if;
   update public.policies set policy_no=p_payload #>> '{policy,policyNumber}',policy_no_normalized=v_number,remarks=p_payload #>> '{policy,remarks}',updated_at=now() where id=p.id;
   v_result:=jsonb_build_object('ok',true,'policyId',p.id,'policyCode',p.policy_code);
 elsif v_settled then
   -- Settled mode permits policy number and remarks corrections only; source, cover and financial rows are preserved.
   if p_payload #>> '{policy,insuranceCompanyId}' is distinct from p.insurance_company_id::text
   or p_payload #>> '{policy,validFrom}' is distinct from p.start_date::text
   or p_payload #>> '{policy,validUpto}' is distinct from p.end_date::text
   or p_payload #>> '{policy,issuanceDate}' is distinct from p.issuance_date::text
   then raise exception 'ENDORSEMENT_COVERAGE_REVIEW_REQUIRED'; end if;
   if p_payload #>> '{policy,intermediaryCode}' is distinct from p.intermediary_code
   or p_payload #>> '{policy,rmName}' is distinct from p.rm_name
   or p_payload #>> '{policy,policyType}' is distinct from p.policy_type
   or coalesce(nullif(p_payload #>> '{policy,idv}','')::numeric,0) is distinct from coalesce(p.insured_declared_value,0)
   then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   -- Do not silently discard normal premium edits on a posted policy.
   -- Signed adjustments are a separate reviewed ledger, not a rewrite.
   if coalesce(nullif(p_payload #>> '{premium,od}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,od_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,tp}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,tp_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,addOnPremium}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,add_on_premium}')::numeric,0)
   or coalesce(nullif(p_payload #>> '{premium,cpa}','')::numeric,0) is distinct from coalesce((v_before #>> '{premium,cpa_amount}')::numeric,0)
   or coalesce((p_payload #>> '{premium,cpaOpted}')::boolean,false) is distinct from coalesce((v_before #>> '{premium,cpa_opted}')::boolean,false)
   then raise exception 'ENDORSEMENT_POSTED_PREMIUM_EDIT'; end if;
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then
     if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
     if length(btrim(coalesce(v_adjustment->>'reason',''))) not between 5 and 2000 then raise exception 'ENDORSEMENT_ADJUSTMENT_REASON_REQUIRED'; end if;
     if coalesce(v_adjustment->>'premiumDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payinDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payoutDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
     v_premium_delta:=(v_adjustment->>'premiumDelta')::numeric;
     v_payin_delta:=(v_adjustment->>'payinDelta')::numeric;
     v_payout_delta:=(v_adjustment->>'payoutDelta')::numeric;
     if v_premium_delta=0 and v_payin_delta=0 and v_payout_delta=0 then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
   end if;
   update public.policies set policy_no=p_payload #>> '{policy,policyNumber}',policy_no_normalized=v_number,remarks=p_payload #>> '{policy,remarks}',updated_at=now() where id=p.id;
   v_result:=jsonb_build_object('ok',true,'policyId',p.id,'policyCode',p.policy_code);
 else
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then raise exception 'ENDORSEMENT_ADJUSTMENT_UNSETTLED'; end if;
 -- Reuse canonical edit validation and date approval; never invoke create/intake booking.
 v_result:=public.save_motor_policy_with_date_approval_v1(p_operation=>'edit',p_payload=>p_payload,p_requester=>p_requester,p_approval_id=>p_approval_id,p_policy_id=>p.id);
 if coalesce((v_result->>'ok')::boolean,false) is not true or (v_result->>'policyId')::uuid is distinct from p.id then raise exception 'ENDORSEMENT_SAVE_NOT_CONFIRMED'; end if;
 end if;
 -- Store insured corrections on this policy only, even if the master is shared.
 if btrim(v_master->>'name') is distinct from coalesce(v_before #>> '{customer,contact_name}','')
 or nullif(btrim(v_master->>'address'),'') is distinct from nullif(v_before #>> '{customer,address}','') then
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
 end if;
 if p.business_line='Motor' and jsonb_typeof(v_conversion) is distinct from 'object' and (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if p.business_line='Motor' and jsonb_typeof(v_conversion) is distinct from 'object' and v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 if jsonb_typeof(v_conversion)='object' then
   perform public.convert_motor_endorsement_business_line_v1(p.id,p_requester,v_conversion,p_payload,v_registration,v_chassis);
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 ((v_before->'premium') - array['updated_at','created_at']::text[]) is distinct from ((v_after->'premium') - array['updated_at','created_at']::text[])
 or ((v_before->'payin') - array['updated_at','created_at']::text[]) is distinct from ((v_after->'payin') - array['updated_at','created_at']::text[])
 or (select coalesce(jsonb_agg(x - array['updated_at','created_at']::text[]),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x - array['updated_at','created_at']::text[]),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
 if v_financial_changed then
   if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true'
   or exists(select 1 from public.accounts_invoice_lines x where x.policy_id=p.id)
   or exists(select 1 from public.partner_payables x where x.policy_id=p.id)
   or exists(select 1 from public.policy_payin_bills x where x.policy_id=p.id)
   or exists(select 1 from public.reconciliation_lines x where x.policy_id=p.id)
   or exists(select 1 from public.accounting_periods x where x.status='Closed' and p.issuance_date between x.period_start and x.period_end)
   or v_before #>> '{payin,commercial_status}'='reviewed'
   or exists(select 1 from jsonb_array_elements(v_before->'payout') x where coalesce(x->>'status','') not in ('Pending') or x->>'commercial_status'='reviewed' or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null)
   or exists(select 1 from jsonb_array_elements(v_after->'payout') x where coalesce(x->>'status','') not in ('Pending') or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null)
   then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   -- The canonical transaction computes revised figures; immutable snapshots
   -- preserve the old and new amounts without creating payment or receipt rows.
 end if;
 -- The staged PDF is an optional replacement for the endorsement attachment only.
 if jsonb_typeof(p_payload #> '{endorsement,uploadedCopy}')='object' then
   d.storage_path:=p_payload #>> '{endorsement,uploadedCopy,storagePath}';
   d.storage_bucket:='policy-documents';
   d.file_name:=p_payload #>> '{endorsement,uploadedCopy,fileName}';
   d.file_size:=(p_payload #>> '{endorsement,uploadedCopy,size}')::bigint;
   d.mime_type:='application/pdf';
   if d.storage_path not like 'endorsement-staging/'||p.id::text||'/'||i.id::text||'/'||p_requester::text||'/%' or d.file_size not between 5 and 15728640 then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
   perform 1 from storage.objects where bucket_id=d.storage_bucket and name=d.storage_path for update;
   if not found then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
   if exists(select 1 from public.policy_documents pd where pd.storage_bucket=d.storage_bucket and pd.storage_path=d.storage_path) then raise exception 'ENDORSEMENT_COPY_ALREADY_LINKED'; end if;
 end if;
 insert into public.policy_documents(policy_id,document_type,file_name,storage_bucket,storage_path,mime_type,file_size,uploaded_by,source_intake_id,source_intake_document_id)
 values(p.id,'endorsement_copy',d.file_name,d.storage_bucket,d.storage_path,d.mime_type,d.file_size,p_requester,i.id,d.id) returning id into v_copy;
 insert into public.policy_endorsements(policy_id,intake_id,source_document_id,document_id,original_document_id,original_file_name,file_name,before_details,after_details,processed_by)
 values(p.id,i.id,d.id,v_copy,original.id,original.file_name,d.file_name,v_before,v_after,p_requester) returning id into v_endorsement_id;
 if v_settled and v_premium_delta is not null then
   insert into public.policy_endorsement_financial_adjustments(endorsement_id,policy_id,premium_delta,payin_delta,payout_delta,reason,requested_by)
   values(v_endorsement_id,p.id,v_premium_delta,v_payin_delta,v_payout_delta,btrim(v_adjustment->>'reason'),p_requester);
 end if;
 insert into public.policy_endorsement_numbers(normalized_number,policy_id) values(v_number,p.id) on conflict do nothing;
 if exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_number and a.policy_id<>p.id) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 update public.policy_intake_requests set status='completed',final_policy_id=p.id,finalized_by_profile_id=p_requester,finalized_at=now(),attention_reason=null where id=i.id;
 return v_result;
end;$$;
revoke all on function public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid) to service_role;

commit;
