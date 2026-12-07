-- Extend policy-local endorsement details; original migration is already deployed.
begin;
alter table public.policy_endorsed_customer_details add column insured_phone text check(insured_phone is null or insured_phone ~ '^[0-9]{10}$');
alter table public.policy_endorsed_vehicle_details add column specification jsonb not null default '{}'::jsonb check(jsonb_typeof(specification)='object');
create or replace function public.policy_endorsement_snapshot_v1(p_policy_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'policy',to_jsonb(p),
 'customer',jsonb_build_object('contact_name',coalesce(ec.insured_name,c.contact_name),'company_name',c.company_name,'phone',coalesce(ec.insured_phone,c.phone),'email',c.email,'address',case when ec.policy_id is not null then ec.insured_address else c.address end,'customer_type',c.customer_type),
 'vehicle',to_jsonb(v)||case when ev.policy_id is null then '{}'::jsonb else jsonb_build_object('vehicle_no',ev.registration,'chassis_no',ev.chassis,'engine_no',ev.engine) end || coalesce(ev.specification,'{}'::jsonb),
 'non_motor',(select to_jsonb(x) from public.non_motor_policy_details x where x.policy_id=p.id),
 'life_health',(select to_jsonb(x) from public.life_health_policy_details x where x.policy_id=p.id),
 'life_health_case',(select to_jsonb(x) from public.life_health_cases x where x.final_policy_id=p.id),
 'premium',(select to_jsonb(x) from public.policy_premium_details x where x.policy_id=p.id),
 'payin',(select to_jsonb(x) from public.policy_payin_details x where x.policy_id=p.id),
 'payout',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at,x.id),'[]'::jsonb) from public.policy_intermediary_payouts x where x.policy_id=p.id))
 from public.policies p join public.customers c on c.id=p.customer_id
 left join public.vehicles v on v.id=p.vehicle_id
 left join public.policy_endorsed_customer_details ec on ec.policy_id=p.id and ec.customer_id=p.customer_id
 left join public.policy_endorsed_vehicle_details ev on ev.policy_id=p.id and ev.vehicle_id=p.vehicle_id where p.id=p_policy_id;
$$;
revoke all on function public.policy_endorsement_snapshot_v1(uuid) from public,anon,authenticated;
grant execute on function public.policy_endorsement_snapshot_v1(uuid) to service_role;


-- Reclassification is deliberately separate from ordinary Motor edits. The caller
-- holds the policy/intake locks; the original policy ID and financial history survive.
create function public.convert_motor_endorsement_business_line_v1(p_id uuid,p_actor uuid,p_conversion jsonb)
returns void language plpgsql security invoker set search_path='' as $
declare p public.policies%rowtype; t text:=p_conversion->>'target'; product text:=btrim(coalesce(p_conversion->>'product',''));
 category text:=p_conversion->>'category'; risk jsonb:=p_conversion->'risk'; insurer uuid; v_case uuid;
 net numeric; gst numeric; gross numeric; sum_insured numeric; proposal text; sourcing date; field text;
 v_version text; v_premium public.policy_premium_details%rowtype;
begin
 if current_user <> 'service_role' or p_actor is null then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 select * into p from public.policies where id=p_id for update;
 if not found or p.business_line<>'Motor' or t is null or t not in ('Non Motor','Life','Health') or length(product) not between 1 and 250 then raise exception 'ENDORSEMENT_CONVERSION_INVALID'; end if;
 if exists(select 1 from public.claims where policy_id=p_id) or exists(select 1 from public.non_motor_policy_details where policy_id=p_id) or exists(select 1 from public.life_health_policy_details where policy_id=p_id) or exists(select 1 from public.life_health_cases where final_policy_id=p_id) then raise exception 'ENDORSEMENT_CONVERSION_DEPENDENCIES'; end if;
 if exists(select 1 from public.accounts_invoice_lines where policy_id=p_id) or exists(select 1 from public.partner_payables where policy_id=p_id) or exists(select 1 from public.policy_payin_bills where policy_id=p_id) or exists(select 1 from public.reconciliation_lines where policy_id=p_id) or exists(select 1 from public.accounting_periods where status='Closed' and p.issuance_date between period_start and period_end) then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 -- Posted or reviewed amounts cannot be reclassified. Preserve unposted money;
 -- require a separate correction when any commercial projection has been entered.
 if exists(select 1 from public.policy_payin_details where policy_id=p_id and (coalesce(commercial_status,'') in ('entered','reviewed') or total_projected_payin<>0 or insurer_scheme_amount<>0))
 or exists(select 1 from public.policy_intermediary_payouts where policy_id=p_id and (status<>'Pending' or coalesce(commercial_status,'') in ('entered','reviewed') or gross_payout<>0 or coalesce(partner_payout_amount,0)<>0 or payout_date is not null or voucher_number is not null))
 then raise exception 'ENDORSEMENT_CONVERSION_COMMERCIAL_REVIEW'; end if;
 if coalesce(p_conversion->>'insurerId','') !~ '^[0-9a-fA-F-]{36}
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
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line is distinct from 'Motor' or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'motor' or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
 if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or v_vehicle.updated_at is distinct from (p_payload #>> '{endorsement,vehicleRevision}')::timestamptz or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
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
 if jsonb_typeof(v_conversion)='object' then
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
 if (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 if jsonb_typeof(v_conversion)='object' then
   perform public.convert_motor_endorsement_business_line_v1(p.id,p_requester,v_conversion);
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 (v_before->'premium'-'updated_at'-'created_at') is distinct from (v_after->'premium'-'updated_at'-'created_at')
 or (v_before->'payin'-'updated_at'-'created_at') is distinct from (v_after->'payin'-'updated_at'-'created_at')
 or (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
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
 then raise exception 'ENDORSEMENT_CONVERSION_INVALID'; end if;
 insurer:=(p_conversion->>'insurerId')::uuid;
 if not exists(select 1 from public.insurance_companies where id=insurer and is_active and (case when t='Non Motor' then segment::text='general' when t='Life' then segment::text='life' else segment::text in ('general','health') end)) then raise exception 'ENDORSEMENT_CONVERSION_INSURER'; end if;
 foreach field in array array['net','gst','gross','sumInsured'] loop
   if coalesce(p_conversion->>field,'') !~ '^[0-9]{1,10}([.][0-9]{1,2})?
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
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line is distinct from 'Motor' or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'motor' or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
 if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or v_vehicle.updated_at is distinct from (p_payload #>> '{endorsement,vehicleRevision}')::timestamptz or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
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
 if v_settled then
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
 if (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 (v_before->'premium'-'updated_at'-'created_at') is distinct from (v_after->'premium'-'updated_at'-'created_at')
 or (v_before->'payin'-'updated_at'-'created_at') is distinct from (v_after->'payin'-'updated_at'-'created_at')
 or (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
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
 then raise exception 'ENDORSEMENT_CONVERSION_INVALID'; end if;
 end loop;
 net:=(p_conversion->>'net')::numeric;gst:=(p_conversion->>'gst')::numeric;gross:=(p_conversion->>'gross')::numeric;sum_insured:=(p_conversion->>'sumInsured')::numeric;
 if net+gst<>gross or gross<=0 or sum_insured<=0 then raise exception 'ENDORSEMENT_CONVERSION_PREMIUM'; end if;
 select * into v_premium from public.policy_premium_details where policy_id=p_id for update;
 if not found then raise exception 'ENDORSEMENT_CONVERSION_PREMIUM'; end if;
 -- Target values must be explicit; never derive target coverage from vehicle IDV.
 if t='Non Motor' then
   if category is null or category not in ('Fire & Property','Burglary','Package Policy','Marine','Engineering','Liability','Employee Compensation','Cyber','Contractor Plant & Machinery','Other') or jsonb_typeof(risk) is distinct from 'object' then raise exception 'ENDORSEMENT_CONVERSION_INVALID'; end if;
   foreach field in array (case
     when category in ('Fire & Property','Burglary','Package Policy') then array['riskTitle','riskLocation','occupancyType']
     when category='Marine' then array['cargoDescription','transitFrom','transitTo','transitMode']
     when category='Engineering' then array['projectName','riskLocation']
     when category='Liability' then array['natureOfBusiness','liabilityType']
     when category='Employee Compensation' then array['natureOfBusiness','employeeCount','annualWages']
     when category='Cyber' then array['businessName','natureOfBusiness']
     when category='Contractor Plant & Machinery' then array['cpmMake','cpmModel','cpmFuel','cpmYear','cpmCapacity','cpmChassis','cpmEngine','cpmOd','cpmAddOn']
     else array['riskTitle','riskLocation'] end) loop
      if length(btrim(coalesce(risk->>field,''))) not between 1 and 500 then raise exception 'ENDORSEMENT_CONVERSION_RISK'; end if;
   end loop;
   if category='Employee Compensation' and (coalesce(risk->>'employeeCount','') !~ '^[0-9]{1,9}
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
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line is distinct from 'Motor' or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'motor' or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
 if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or v_vehicle.updated_at is distinct from (p_payload #>> '{endorsement,vehicleRevision}')::timestamptz or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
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
 if v_settled then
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
 if (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 (v_before->'premium'-'updated_at'-'created_at') is distinct from (v_after->'premium'-'updated_at'-'created_at')
 or (v_before->'payin'-'updated_at'-'created_at') is distinct from (v_after->'payin'-'updated_at'-'created_at')
 or (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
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
 or coalesce(risk->>'annualWages','') !~ '^[0-9]{1,12}([.][0-9]{1,2})?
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
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line is distinct from 'Motor' or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'motor' or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
 if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or v_vehicle.updated_at is distinct from (p_payload #>> '{endorsement,vehicleRevision}')::timestamptz or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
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
 if v_settled then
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
 if (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 (v_before->'premium'-'updated_at'-'created_at') is distinct from (v_after->'premium'-'updated_at'-'created_at')
 or (v_before->'payin'-'updated_at'-'created_at') is distinct from (v_after->'payin'-'updated_at'-'created_at')
 or (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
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
) then raise exception 'ENDORSEMENT_CONVERSION_RISK'; end if;
   if category='Marine' and risk->>'transitMode' not in ('Road','Rail','Air','Sea','Multimodal') then raise exception 'ENDORSEMENT_CONVERSION_RISK'; end if;
   if category='Contractor Plant & Machinery' then
     if risk->>'cpmYear' !~ '^[0-9]{4}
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
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line is distinct from 'Motor' or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'motor' or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
 if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or v_vehicle.updated_at is distinct from (p_payload #>> '{endorsement,vehicleRevision}')::timestamptz or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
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
 if v_settled then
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
 if (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 (v_before->'premium'-'updated_at'-'created_at') is distinct from (v_after->'premium'-'updated_at'-'created_at')
 or (v_before->'payin'-'updated_at'-'created_at') is distinct from (v_after->'payin'-'updated_at'-'created_at')
 or (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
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
 or risk->>'cpmOd' !~ '^[0-9]{1,10}([.][0-9]{1,2})?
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
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line is distinct from 'Motor' or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'motor' or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
 if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or v_vehicle.updated_at is distinct from (p_payload #>> '{endorsement,vehicleRevision}')::timestamptz or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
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
 if v_settled then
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
 if (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 (v_before->'premium'-'updated_at'-'created_at') is distinct from (v_after->'premium'-'updated_at'-'created_at')
 or (v_before->'payin'-'updated_at'-'created_at') is distinct from (v_after->'payin'-'updated_at'-'created_at')
 or (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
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
 or risk->>'cpmAddOn' !~ '^[0-9]{1,10}([.][0-9]{1,2})?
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
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line is distinct from 'Motor' or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'motor' or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
 if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or v_vehicle.updated_at is distinct from (p_payload #>> '{endorsement,vehicleRevision}')::timestamptz or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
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
 if v_settled then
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
 if (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 (v_before->'premium'-'updated_at'-'created_at') is distinct from (v_after->'premium'-'updated_at'-'created_at')
 or (v_before->'payin'-'updated_at'-'created_at') is distinct from (v_after->'payin'-'updated_at'-'created_at')
 or (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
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
 then raise exception 'ENDORSEMENT_CONVERSION_RISK'; end if;
     if (risk->>'cpmYear')::int not between extract(year from current_date)::int-100 and extract(year from current_date)::int or (risk->>'cpmOd')::numeric<=0 or (risk->>'cpmOd')::numeric+(risk->>'cpmAddOn')::numeric<>net or round(net*0.18,2)<>gst then raise exception 'ENDORSEMENT_CONVERSION_PREMIUM'; end if;
     risk:=risk||jsonb_build_object('cpmClass','CPM','riskTitle',(risk->>'cpmMake')||' '||(risk->>'cpmModel'));
   end if;
   insert into public.non_motor_policy_details(policy_id,category,risk_title,risk_location,occupancy_type,transit_from,transit_to,transit_mode,nature_of_business,liability_type,employee_count,annual_wages,sum_insured,risk_details)
   values(p_id,category,coalesce(nullif(risk->>'riskTitle',''),nullif(risk->>'cargoDescription',''),nullif(risk->>'projectName',''),nullif(risk->>'businessName','')),nullif(risk->>'riskLocation',''),nullif(risk->>'occupancyType',''),nullif(risk->>'transitFrom',''),nullif(risk->>'transitTo',''),nullif(risk->>'transitMode',''),nullif(risk->>'natureOfBusiness',''),nullif(risk->>'liabilityType',''),case when category='Employee Compensation' then (risk->>'employeeCount')::int end,case when category='Employee Compensation' then (risk->>'annualWages')::numeric end,sum_insured,risk);
   v_version:='non_motor_commercial_v1';
 else
   -- The existing issued-policy page requires an actual issued case and its details.
   proposal:=upper(btrim(coalesce(p_conversion->>'proposal','')));
   if length(proposal) not between 1 and 250 or coalesce(p_conversion->>'sourcingDate','') !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}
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
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line is distinct from 'Motor' or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'motor' or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
 if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or v_vehicle.updated_at is distinct from (p_payload #>> '{endorsement,vehicleRevision}')::timestamptz or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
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
 if v_settled then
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
 if (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 (v_before->'premium'-'updated_at'-'created_at') is distinct from (v_after->'premium'-'updated_at'-'created_at')
 or (v_before->'payin'-'updated_at'-'created_at') is distinct from (v_after->'payin'-'updated_at'-'created_at')
 or (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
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
 or coalesce(p_conversion->>'frequency','') not in ('Monthly','Quarterly','Half Yearly','Annually','One Time') or coalesce(p_conversion->>'paymentMode','') not in ('Cheque','NEFT/RTGS','UPI','Credit/Debit Card','Net Banking') or gst<>0 then raise exception 'ENDORSEMENT_CONVERSION_CASE'; end if;
   sourcing:=(p_conversion->>'sourcingDate')::date;
   if sourcing>p.issuance_date or sourcing>current_date then raise exception 'ENDORSEMENT_CONVERSION_CASE'; end if;
   perform pg_advisory_xact_lock(hashtextextended(insurer::text||':'||proposal,813));
   if exists(select 1 from public.life_health_cases where insurance_company_id=insurer and upper(btrim(proposal_number))=proposal) then raise exception 'ENDORSEMENT_CONVERSION_CASE_EXISTS'; end if;
   insert into public.life_health_cases(case_number,business_line,status,sourcing_date,customer_id,insurance_company_id,product_name,proposal_number,premium_paying_term,policy_duration,payment_frequency,payment_mode,premium_amount,intermediary_id,intermediary_type,intermediary_code,lead_source,rm_employee_id,rm_name,remarks,final_policy_id,converted_at,converted_by,created_by)
   values('LH-END-'||p_id::text,t,'issued',sourcing,p.customer_id,insurer,product,proposal,nullif(p_conversion->>'ppt',''),nullif(p_conversion->>'duration',''),p_conversion->>'frequency',p_conversion->>'paymentMode',gross,p.source_intermediary_id,p.intermediary_type,p.intermediary_code,p.lead_source,p.rm_employee_id,p.rm_name,p.remarks,p_id,now(),p_actor,p_actor) returning id into v_case;
   insert into public.life_health_policy_details(policy_id,source_case_id,proposal_number,premium_paying_term,policy_duration,payment_frequency,payment_mode,additional_details)
   values(p_id,v_case,proposal,nullif(p_conversion->>'ppt',''),nullif(p_conversion->>'duration',''),p_conversion->>'frequency',p_conversion->>'paymentMode',jsonb_build_object('issued_schedule',jsonb_build_object('policy_start_date',p.start_date,'policy_end_maturity_date',p.end_date)));
   v_version:='life_health_case_v2';
 end if;
 update public.policies set business_line=t,vehicle_id=null,insurance_company_id=insurer,policy_type=case when t='Non Motor' then category else t end,policy_product=product,insured_declared_value=sum_insured,premium_amount=gross,tp_valid_upto=null,cpa_valid_upto=null,calculation_version=v_version,updated_at=now() where id=p_id;
 update public.policy_premium_details set od_premium=case when category='Contractor Plant & Machinery' and t='Non Motor' then (risk->>'cpmOd')::numeric else 0 end,tp_premium=0,add_on_premium=case when category='Contractor Plant & Machinery' and t='Non Motor' then (risk->>'cpmAddOn')::numeric else 0 end,cpa_opted=false,cpa_amount=0,net_premium=net,gst_amount=gst,gross_premium=gross,gst_rule=case when t='Non Motor' and category='Contractor Plant & Machinery' then 'CPM 18% GST' when t='Non Motor' then 'Manual Non-Motor entry' else 'Life/Health premium captured as payable premium' end,calculation_version=v_version,calculation_overridden=false,override_reason=null where policy_id=p_id;
 update public.policy_payin_details set payout_basis=null,projected_od_percent=0,projected_od_amount=0,projected_tp_percent=0,projected_tp_amount=0,commercial_basis=null,projected_commission_percent=null,projected_commission_amount=null,calculation_version=v_version,commercial_status='needs_review' where policy_id=p_id;
 update public.policy_intermediary_payouts set payout_basis=null,od_payout_percent=0,od_payout_amount=0,tp_payout_percent=0,tp_payout_amount=0,partner_payout_percent=null,partner_payout_amount=null,calculation_version=v_version,commercial_status='needs_review' where policy_id=p_id;
end;$;
revoke all on function public.convert_motor_endorsement_business_line_v1(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.convert_motor_endorsement_business_line_v1(uuid,uuid,jsonb) to service_role;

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
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line is distinct from 'Motor' or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'motor' or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
 if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or v_vehicle.updated_at is distinct from (p_payload #>> '{endorsement,vehicleRevision}')::timestamptz or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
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
 if v_settled then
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
 if (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 if v_master ? 'phone' then
   if coalesce(v_master->>'phone','') !~ '^[0-9]{10}$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_phone=v_master->>'phone' where policy_id=p.id;
 end if;
 if v_master ? 'specification' then
   if jsonb_typeof(v_master->'specification') <> 'object' or (v_master->'specification' - array['vehicle_class_code','make','model','fuel_type','year','rto_state','rto_name','capacity']) <> '{}'::jsonb then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if exists(select 1 from jsonb_each(v_master->'specification') x where jsonb_typeof(x.value)<>'string' or length(x.value #>> '{}')>250) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   if coalesce(v_master #>> '{specification,vehicle_class_code}','') not in ('PCP','TWP','GCV','PCV','CPM','MISD') or coalesce(v_master #>> '{specification,year}','') !~ '^([0-9]{4})?$' or coalesce(v_master #>> '{specification,capacity}','') !~ '^([0-9]+([.][0-9]+)?)?$' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
   update public.policy_endorsed_vehicle_details set specification=v_master->'specification' where policy_id=p.id;
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if (v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}')
 and (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 (v_before->'premium'-'updated_at'-'created_at') is distinct from (v_after->'premium'-'updated_at'-'created_at')
 or (v_before->'payin'-'updated_at'-'created_at') is distinct from (v_after->'payin'-'updated_at'-'created_at')
 or (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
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
