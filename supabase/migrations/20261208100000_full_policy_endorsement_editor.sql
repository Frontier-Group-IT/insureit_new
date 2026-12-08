-- Full same-line endorsement editor; preserve original transaction and historical snapshots.
begin;
alter table public.policy_endorsed_customer_details add column insured_email text check(insured_email is null or length(insured_email)<=250), add column email_overridden boolean not null default false;
create or replace function public.policy_endorsement_snapshot_v1(p_policy_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'policy',to_jsonb(p),
 'customer',jsonb_build_object('contact_name',coalesce(ec.insured_name,c.contact_name),'company_name',c.company_name,'phone',coalesce(ec.insured_phone,c.phone),'email',case when ec.email_overridden then ec.insured_email else c.email end,'address',case when ec.policy_id is not null then ec.insured_address else c.address end,'customer_type',c.customer_type),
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
 v_full jsonb:=p_payload #> '{endorsement,fullEdit}';
 v_full_mode boolean:=coalesce(jsonb_typeof(v_full)='object',false);
 v_policy_patch public.policies%rowtype;
 v_today date;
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
 if v_full_mode then
   if not v_same_line or v_same->>'fullEditRequired' is distinct from '1' then raise exception 'ENDORSEMENT_FULL_EDIT_INVALID'; end if;
   perform 1 from public.non_motor_policy_details where policy_id=p.id for update;
   perform 1 from public.life_health_policy_details where policy_id=p.id for update;
   perform 1 from public.life_health_cases where final_policy_id=p.id for update;
   perform 1 from public.policy_premium_details where policy_id=p.id for update;
   perform 1 from public.policy_payin_details where policy_id=p.id for update;
   perform 1 from public.policy_intermediary_payouts where policy_id=p.id for update;
 end if;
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
   if v_full_mode then

   if jsonb_typeof(v_full->'policy') is distinct from 'object' or jsonb_typeof(v_full->'details') is distinct from 'object'
   or jsonb_typeof(v_full->'premium') is distinct from 'object'
   or v_full #>> '{policy,business_line}' is distinct from p.business_line
   or v_full #>> '{policy,policy_no}' is distinct from p_payload #>> '{policy,policyNumber}'
   or length(coalesce(v_full->>'email',''))>250
   then raise exception 'ENDORSEMENT_FULL_EDIT_INVALID'; end if;
   select * into v_policy_patch from jsonb_populate_record(null::public.policies,v_full->'policy');
   if v_policy_patch.issuance_date is null or v_policy_patch.start_date is null or (v_policy_patch.end_date is not null and v_policy_patch.end_date<v_policy_patch.start_date)
   or v_policy_patch.premium_amount is null or v_policy_patch.premium_amount<0
   or coalesce(v_policy_patch.insured_declared_value,0)<0 or nullif(v_policy_patch.policy_product,'') is null
   or not exists(select 1 from public.insurance_companies ic where ic.id=v_policy_patch.insurance_company_id and ic.is_active and (case p.business_line when 'Life' then ic.segment::text='life' when 'Health' then ic.segment::text in ('general','health') else ic.segment::text='general' end))
   then raise exception 'ENDORSEMENT_FULL_EDIT_INVALID'; end if;
   v_today:=(now() at time zone 'Asia/Kolkata')::date;
   if date_trunc('month',v_policy_patch.issuance_date)>date_trunc('month',v_today) then raise exception 'ENDORSEMENT_DATE_APPROVAL_REQUIRED'; end if;
   if v_policy_patch.issuance_date is distinct from p.issuance_date and date_trunc('month',v_policy_patch.issuance_date)<date_trunc('month',v_today)
   and not (date_trunc('month',v_policy_patch.issuance_date)=date_trunc('month',v_today)-interval '1 month' and extract(day from v_today)<=15) then
     update public.policy_date_otp_approvals set consumed_at=now(),resulting_policy_id=p.id
       where id=p_approval_id and requester_id=p_requester and operation='edit' and existing_policy_id=p.id and issuance_date=v_policy_patch.issuance_date
       and policy_number=upper(btrim(v_policy_patch.policy_no)) and verified_at is not null and verified_at>=now()-interval '15 minutes' and consumed_at is null;
     if not found then raise exception 'ENDORSEMENT_DATE_APPROVAL_REQUIRED'; end if;
   end if;
   if v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' then
     -- Preserve posted amounts, attribution and coverage; never rewrite commercial rows.
     if (v_before->'policy')->'insurance_company_id' is distinct from to_jsonb(v_policy_patch)->'insurance_company_id'
    or (v_before->'policy')->'policy_type' is distinct from to_jsonb(v_policy_patch)->'policy_type'
    or (v_before->'policy')->'policy_product' is distinct from to_jsonb(v_policy_patch)->'policy_product'
    or (v_before->'policy')->'issuance_date' is distinct from to_jsonb(v_policy_patch)->'issuance_date'
    or (v_before->'policy')->'start_date' is distinct from to_jsonb(v_policy_patch)->'start_date'
    or (v_before->'policy')->'end_date' is distinct from to_jsonb(v_policy_patch)->'end_date'
    or (v_before->'policy')->'premium_amount' is distinct from to_jsonb(v_policy_patch)->'premium_amount'
    or (v_before->'policy')->'insured_declared_value' is distinct from to_jsonb(v_policy_patch)->'insured_declared_value'
    or (v_before->'policy')->'intermediary_type' is distinct from to_jsonb(v_policy_patch)->'intermediary_type'
    or (v_before->'policy')->'intermediary_code' is distinct from to_jsonb(v_policy_patch)->'intermediary_code'
    or (v_before->'policy')->'lead_source' is distinct from to_jsonb(v_policy_patch)->'lead_source'
    or (v_before->'policy')->'rm_name' is distinct from to_jsonb(v_policy_patch)->'rm_name'
    or (v_before->'policy')->'rm_employee_id' is distinct from to_jsonb(v_policy_patch)->'rm_employee_id'
    or (v_before->'policy')->'source_intermediary_id' is distinct from to_jsonb(v_policy_patch)->'source_intermediary_id'
    or (p.business_line='Non Motor' and v_policy_patch.status is distinct from p.status)
    or (p.business_line in ('Life','Health') and v_policy_patch.policy_term is distinct from p.policy_term)
     then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
     if exists(select 1 from jsonb_each(v_full->'premium') e where e.key in ('od_premium','tp_premium','add_on_premium','cpa_opted','cpa_amount','net_premium','gst_amount','gross_premium') and e.value is distinct from coalesce(v_before->'premium'->e.key,'null'::jsonb)) then raise exception 'ENDORSEMENT_POSTED_PREMIUM_EDIT'; end if;
     if jsonb_typeof(v_full->'payin')='object' and exists(select 1 from jsonb_each(v_full->'payin') e where e.key in ('total_projected_payin','insurer_scheme_amount','payin_after_tds') and coalesce((e.value#>>'{}')::numeric,0) is distinct from coalesce((v_before->'payin'->>e.key)::numeric,0)) then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
     if jsonb_typeof(v_full->'payout')='object' and exists(select 1 from jsonb_each(v_full->'payout') e where e.key in ('gross_payout','partner_payout_amount','retention_amount') and coalesce((e.value#>>'{}')::numeric,0) is distinct from coalesce((v_before->'payout'->-1->>e.key)::numeric,0)) then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   else
     update public.policies t set insurance_company_id=r.insurance_company_id,
     policy_type=r.policy_type,
     policy_product=r.policy_product,
     issuance_date=r.issuance_date,
     start_date=r.start_date,
     end_date=r.end_date,
     premium_amount=r.premium_amount,
     insured_declared_value=r.insured_declared_value,
     intermediary_type=r.intermediary_type,
     intermediary_code=r.intermediary_code,
     lead_source=r.lead_source,
     rm_name=r.rm_name,
     rm_employee_id=r.rm_employee_id,
     source_intermediary_id=r.source_intermediary_id
       from jsonb_populate_record(null::public.policies,v_full->'policy') r where t.id=p.id;
     if p.business_line='Non Motor' then
       update public.policies t set status=r.status,calculation_version=r.calculation_version from jsonb_populate_record(null::public.policies,v_full->'policy') r where t.id=p.id;
       update public.policy_premium_details t set od_premium=r.od_premium,
     tp_premium=r.tp_premium,
     add_on_premium=r.add_on_premium,
     cpa_opted=r.cpa_opted,
     cpa_amount=r.cpa_amount,
     net_premium=r.net_premium,
     gst_amount=r.gst_amount,
     gross_premium=r.gross_premium,
     gst_rule=r.gst_rule,
     calculation_version=r.calculation_version,
     calculation_overridden=r.calculation_overridden
     from jsonb_populate_record(null::public.policy_premium_details,v_full->'premium') r where t.policy_id=p.id;
   if not found then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
     else
       update public.policies set policy_term=v_policy_patch.policy_term where id=p.id;
       update public.policy_premium_details t set net_premium=r.net_premium,
     gross_premium=r.gross_premium
     from jsonb_populate_record(null::public.policy_premium_details,v_full->'premium') r where t.policy_id=p.id;
   if not found then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
     end if;
     if jsonb_typeof(v_full->'payin')='object' then
       update public.policy_payin_details t set commercial_basis=r.commercial_basis,
     projected_commission_percent=r.projected_commission_percent,
     projected_commission_amount=r.projected_commission_amount,
     insurer_scheme_amount=r.insurer_scheme_amount,
     total_projected_payin=r.total_projected_payin,
     tds_percent=r.tds_percent,
     tds_amount=r.tds_amount,
     payin_after_tds=r.payin_after_tds,
     calculation_version=r.calculation_version,
     commercial_status=r.commercial_status from jsonb_populate_record(null::public.policy_payin_details,v_full->'payin') r where t.policy_id=p.id;
       if not found then insert into public.policy_payin_details(policy_id,commercial_basis,projected_commission_percent,projected_commission_amount,insurer_scheme_amount,total_projected_payin,tds_percent,tds_amount,payin_after_tds,calculation_version,commercial_status) select p.id,r.commercial_basis,r.projected_commission_percent,r.projected_commission_amount,r.insurer_scheme_amount,r.total_projected_payin,r.tds_percent,r.tds_amount,r.payin_after_tds,r.calculation_version,r.commercial_status from jsonb_populate_record(null::public.policy_payin_details,v_full->'payin') r; end if;
     end if;
     if jsonb_typeof(v_full->'payout')='object' then
       update public.policy_intermediary_payouts t set intermediary_type=r.intermediary_type,
     intermediary_code=r.intermediary_code,
     payout_basis=r.payout_basis,
     partner_payout_percent=r.partner_payout_percent,
     partner_payout_amount=r.partner_payout_amount,
     retention_amount=r.retention_amount,
     gross_payout=r.gross_payout,
     calculation_version=r.calculation_version,
     commercial_status=r.commercial_status from jsonb_populate_record(null::public.policy_intermediary_payouts,v_full->'payout') r where t.id=(select id from public.policy_intermediary_payouts where policy_id=p.id order by created_at desc,id desc limit 1);
       if not found then insert into public.policy_intermediary_payouts(policy_id,status,intermediary_type,intermediary_code,payout_basis,partner_payout_percent,partner_payout_amount,retention_amount,gross_payout,calculation_version,commercial_status) select p.id,'Pending',r.intermediary_type,r.intermediary_code,r.payout_basis,r.partner_payout_percent,r.partner_payout_amount,r.retention_amount,r.gross_payout,r.calculation_version,r.commercial_status from jsonb_populate_record(null::public.policy_intermediary_payouts,v_full->'payout') r; end if;
     end if;
   end if;
   if p.business_line='Non Motor' then
     update public.non_motor_policy_details t set category=r.category,
     risk_title=r.risk_title,
     risk_location=r.risk_location,
     occupancy_type=r.occupancy_type,
     transit_from=r.transit_from,
     transit_to=r.transit_to,
     transit_mode=r.transit_mode,
     nature_of_business=r.nature_of_business,
     liability_type=r.liability_type,
     employee_count=r.employee_count,
     annual_wages=r.annual_wages,
     annual_turnover=r.annual_turnover,
     sum_insured=r.sum_insured,
     deductible=r.deductible,
     proposal_number=r.proposal_number,
     previous_insurer=r.previous_insurer,
     previous_policy_number=r.previous_policy_number,
     previous_claims=r.previous_claims,
     add_ons=r.add_ons,
     warranties=r.warranties,
     special_conditions=r.special_conditions,
     endorsements=r.endorsements,
     remarks=r.remarks,
     risk_details=r.risk_details,
     additional_details=r.additional_details
     from jsonb_populate_record(null::public.non_motor_policy_details,v_full->'details') r where t.policy_id=p.id;
   if not found then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
   else
     if jsonb_typeof(v_full->'case') is distinct from 'object' then raise exception 'ENDORSEMENT_FULL_EDIT_INVALID'; end if;
     if (v_settled or p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true') and exists(select 1 from jsonb_each(v_full->'case') e where e.key in ('premium_amount','premium_paying_term','policy_duration','payment_frequency','product_name','sourcing_date','insurance_company_id','intermediary_id') and e.value is distinct from coalesce(v_before->'life_health_case'->e.key,'null'::jsonb)) then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
     update public.life_health_cases t set sourcing_date=r.sourcing_date,
     insurance_company_id=r.insurance_company_id,
     product_name=r.product_name,
     proposal_number=r.proposal_number,
     premium_paying_term=r.premium_paying_term,
     policy_duration=r.policy_duration,
     payment_frequency=r.payment_frequency,
     payment_mode=r.payment_mode,
     premium_amount=r.premium_amount,
     intermediary_id=r.intermediary_id,
     intermediary_type=r.intermediary_type,
     intermediary_code=r.intermediary_code,
     lead_source=r.lead_source,
     intermediary_mobile=r.intermediary_mobile,
     rm_employee_id=r.rm_employee_id,
     rm_name=r.rm_name,
     rm_code=r.rm_code
     from jsonb_populate_record(null::public.life_health_cases,v_full->'case') r where t.final_policy_id=p.id and t.status='issued' and t.business_line=p.business_line;
   if not found then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
     update public.life_health_policy_details t set proposal_number=r.proposal_number,
     premium_paying_term=r.premium_paying_term,
     policy_duration=r.policy_duration,
     payment_frequency=r.payment_frequency,
     payment_mode=r.payment_mode,
     additional_details=r.additional_details
     from jsonb_populate_record(null::public.life_health_policy_details,v_full->'details') r where t.policy_id=p.id;
   if not found then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
   end if;
   elsif p.business_line='Non Motor' then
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
     if coalesce(v_adjustment->>'premiumDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payinDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payoutDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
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
 if v_full_mode then
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
   update public.policy_endorsed_customer_details set insured_email=nullif(v_full->>'email',''),email_overridden=true where policy_id=p.id;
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
