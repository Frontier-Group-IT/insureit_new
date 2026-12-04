-- Agent B source-bound Motor integration candidate, DISPOSABLE PG16 ONLY.
-- This test uses fabricated source attestations + synthetic policy payloads:
-- it is NOT an authenticated original-PDF booking or production migration.
-- Source attestations must be written ONLY by the authenticated PDF verifier.
-- The actual on-board Motor SQL + finance/coverage corrections run in ONE
-- transaction under a row lock; no invalid interim policy can commit.
\set ON_ERROR_STOP on
create table agent_b_inactive.uiic_verified_pdf_contracts(
 id uuid primary key default gen_random_uuid(),
 intake_number text not null unique,
 source_document_id uuid not null,
 source_pdf_sha256 text not null check(source_pdf_sha256 ~ '^[a-f0-9]{64}$'),
 parser_revision text not null,
 policy_no text not null unique,
 variant text not null check(variant in ('tp_motorcycle','bundled_private_car')),
 od numeric not null, tp numeric not null, cpa numeric not null,
 net numeric not null, cgst numeric not null, sgst numeric not null,
 igst numeric not null, gross numeric not null,
 od_from date not null, od_upto date not null,
 tp_upto date not null, cpa_upto date,
 source_evidence_checked boolean not null default false,
 state text not null default 'verified' check(state in ('verified','consumed')),
 canonical_policy_id uuid unique references public.policies(id),
 check(net=od+tp+cpa),
 check(gross=net+cgst+sgst+igst),
 check(
 (variant='tp_motorcycle' and od=0 and cpa=0 and
   net=714 and tp=714 and cgst=64 and sgst=64 and igst=0
   and gross=842 and cpa_upto is null and tp_upto=od_upto)
 or
 (variant='bundled_private_car' and od=26701 and tp=10790 and
   cpa=325 and net=37816 and cgst=0 and sgst=0 and
   igst=6807 and gross=44623 and cpa_upto=od_upto
   and tp_upto>od_upto)
 )
);
revoke all on agent_b_inactive.uiic_verified_pdf_contracts from PUBLIC,anon,authenticated;
grant select,insert,update on agent_b_inactive.uiic_verified_pdf_contracts to service_role;

create table agent_b_inactive.uiic_policy_tax_head_proofs(
 policy_id uuid primary key references public.policies(id),
 contract_id uuid not null unique references agent_b_inactive.uiic_verified_pdf_contracts(id),
 cgst numeric not null,sgst numeric not null,igst numeric not null,
 tax_amount numeric not null,gross numeric not null,
 check(cgst+sgst+igst=tax_amount)
);
revoke all on agent_b_inactive.uiic_policy_tax_head_proofs from PUBLIC,anon,authenticated;
grant select,insert on agent_b_inactive.uiic_policy_tax_head_proofs to service_role;

create function agent_b_inactive.onboard_verified_uiic_motor(
 p_contract_id uuid,p_payload jsonb
) returns jsonb language plpgsql security invoker
set search_path=public,agent_b_inactive,pg_temp as $$
declare s agent_b_inactive.uiic_verified_pdf_contracts%rowtype;
 v jsonb;
 pid uuid;
 p record;
 d record;
begin
 select * into s from agent_b_inactive.uiic_verified_pdf_contracts
  where id=p_contract_id for update;
 if not found or s.state<>'verified' or s.source_evidence_checked is distinct from true
   or length(s.source_pdf_sha256)<>64 or s.parser_revision is null
 then raise exception using errcode='23514',message='UIIC_ORIGINAL_PDF_SOURCE_NOT_ATTESTED';end if;
 if (p_payload#>>'{policy,policyNumber}') is distinct from s.policy_no
   or (p_payload#>>'{policy,validFrom}')::date is distinct from s.od_from
   or (p_payload#>>'{policy,validUpto}')::date is distinct from s.od_upto
   or (p_payload#>>'{policy,tpValidUpto}')::date is distinct from s.tp_upto
   or (p_payload#>>'{premium,od}')::numeric is distinct from s.od
   or (p_payload#>>'{premium,tp}')::numeric is distinct from s.tp
   or (p_payload#>>'{premium,cpa}')::numeric is distinct from s.cpa
   or ((p_payload#>>'{premium,cpaOpted}')::boolean) is distinct from (s.cpa>0)
   or (s.variant='tp_motorcycle' and
     (p_payload#>>'{policy,policyType}')<>'Third-Party Only')
   or (s.variant='bundled_private_car' and
     (p_payload#>>'{policy,policyType}')<>'Bundled')
 then raise exception using errcode='23514',message='UIIC_CERTIFIED_SOURCE_PAYLOAD_MISMATCH';end if;
 -- Actual repository public.onboard_motor_policy inserts policy, vehicle,
 -- premium, party snapshots and other canonical relations in this transaction.
 v:=public.onboard_motor_policy(p_payload);
 if v->>'ok' is distinct from 'true' or nullif(v->>'policyId','') is null
 then raise exception using errcode='23514',message='UIIC_CANONICAL_BOOKING_REFUSED';end if;
 pid:=(v->>'policyId')::uuid;
 if s.variant='bundled_private_car' then
  update public.policies
    set cpa_valid_from=s.od_from,cpa_valid_upto=s.cpa_upto
  where id=pid and start_date=s.od_from and end_date=s.od_upto
    and tp_valid_upto=s.tp_upto and upper(policy_type)='BUNDLED';
  if not found then raise exception using errcode='23514',message='UIIC_CPA_ATOMIC_UPDATE_NOT_APPLIED';end if;
 end if;
 -- A real canonical financial UPDATE, in the same transaction as policy
 -- creation. No fabricated 52-paise rounding or global GST formula changes.
 update public.policy_premium_details
    set gst_amount=s.cgst+s.sgst+s.igst,
        gross_premium=s.gross,
        gst_rule='verified_printed_insurer_tax_heads',
        calculation_version='source_pdf_uiic_v1',
        calculation_overridden=true,
        override_reason='current verified original PDF printed insurer tax heads'
 where policy_id=pid and od_premium=s.od and tp_premium=s.tp
   and cpa_amount=s.cpa and net_premium=s.net;
 if not found then raise exception using errcode='23514',message='UIIC_CANONICAL_PREMIUM_COMPONENTS_MISMATCH';end if;
 insert into agent_b_inactive.uiic_policy_tax_head_proofs
  (policy_id,contract_id,cgst,sgst,igst,tax_amount,gross)
 values(pid,s.id,s.cgst,s.sgst,s.igst,s.cgst+s.sgst+s.igst,s.gross);
 select start_date,end_date,tp_valid_upto,cpa_valid_upto into p
 from public.policies where id=pid;
 select od_premium,tp_premium,cpa_amount,net_premium,gst_amount,
  gross_premium into d from public.policy_premium_details where policy_id=pid;
 if not found or p.start_date is distinct from s.od_from
   or p.end_date is distinct from s.od_upto
   or (s.variant='bundled_private_car' and
      (p.tp_valid_upto is distinct from s.tp_upto
       or p.cpa_valid_upto is distinct from s.cpa_upto))
   or d.od_premium is distinct from s.od
   or d.tp_premium is distinct from s.tp
   or d.cpa_amount is distinct from s.cpa
   or d.net_premium is distinct from s.net
   or d.gst_amount is distinct from s.cgst+s.sgst+s.igst
   or d.gross_premium is distinct from s.gross
 then raise exception using errcode='23514',message='UIIC_POST_WRITE_COVERAGE_OR_TAX_MISMATCH';end if;
 update agent_b_inactive.uiic_verified_pdf_contracts
   set state='consumed',canonical_policy_id=pid where id=s.id and state='verified';
 if not found then raise exception using errcode='23514',message='UIIC_ATTESTATION_CONSUMPTION_FAILED';end if;
 return v;
end $$;
revoke all on function agent_b_inactive.onboard_verified_uiic_motor(uuid,jsonb)
 from PUBLIC,anon,authenticated;
grant execute on function agent_b_inactive.onboard_verified_uiic_motor(uuid,jsonb) to service_role;

-- Synthetic contract/policy identities; the 3 original intake numbers are
-- used ONLY for scoped fixture classification and never production booking.
do $$
declare i integer; cid uuid; sid uuid; payload jsonb; r jsonb; p record; d record;
 source_number text;
 begin
 for i in 7..10 loop
  cid:=('11111111-1111-4111-8111-'||lpad(i::text,12,'0'))::uuid;
  insert into public.customers
   (id,customer_code,contact_name,phone,customer_type,status)
  values(cid,'TEST-ATOMIC-'||i,'SYNTHETIC PDF INSURED '||i,
    '90000000'||lpad(i::text,2,'0'),'individual','active');
  if i<10 then
    payload:=public.agent_b_synthetic_booking_payload(i);
    source_number:=case i when 7 then 'PIR-261202-EF9191'
      when 8 then 'PIR-261202-0801B5'
      else 'PIR-261202-BC71C0' end;
  else
    payload:=public.agent_b_synthetic_booking_payload(6);
    source_number:='PIR-261202-A76C08';
    payload:=jsonb_set(payload,'{resolution,selectedCustomerId}',to_jsonb(cid::text));
    payload:=jsonb_set(payload,'{customer,name}',to_jsonb('SYNTHETIC INSURED 10'::text));
    payload:=jsonb_set(payload,'{customer,phone}',to_jsonb('9000000010'::text));
    payload:=jsonb_set(payload,'{vehicle,chassisNumber}',to_jsonb('SYNTHCHASSIS000010'::text));
    payload:=jsonb_set(payload,'{vehicle,engineNumber}',to_jsonb('SYNTHENGINE000010'::text));
    payload:=jsonb_set(payload,'{policy,policyNumber}',to_jsonb('2230003126P100000010'::text));
  end if;
  insert into agent_b_inactive.uiic_verified_pdf_contracts(
   intake_number,source_document_id,source_pdf_sha256,parser_revision,
   policy_no,variant,od,tp,cpa,net,cgst,sgst,igst,gross,
   od_from,od_upto,tp_upto,cpa_upto,source_evidence_checked
  )values(
   source_number,gen_random_uuid(),repeat('a',64),'synthetic_pdf_test_v1',
   payload#>>'{policy,policyNumber}',
   case when i=10 then 'bundled_private_car' else 'tp_motorcycle' end,
   case when i=10 then 26701 else 0 end,
   case when i=10 then 10790 else 714 end,
   case when i=10 then 325 else 0 end,
   case when i=10 then 37816 else 714 end,
   case when i=10 then 0 else 64 end,
   case when i=10 then 0 else 64 end,
   case when i=10 then 6807 else 0 end,
   case when i=10 then 44623 else 842 end,
   date '2026-11-24',date '2027-11-23',
   case when i=10 then date '2029-11-23' else date '2027-11-23' end,
   case when i=10 then date '2027-11-23' else null end,true
  )returning id into sid;
  -- Attempted payload mutation is blocked before canonical INSERT.
  begin
   perform agent_b_inactive.onboard_verified_uiic_motor(sid,
    jsonb_set(payload,'{premium,tp}','999'::jsonb));
   raise exception 'tampered insurer premium unexpectedly booked';
  exception when check_violation then
   if sqlerrm<>'UIIC_CERTIFIED_SOURCE_PAYLOAD_MISMATCH' then raise;end if;
  end;
  if exists(select 1 from public.policies where policy_no=payload#>>'{policy,policyNumber}')
   then raise exception 'source mismatch left canonical policy';end if;
  r:=agent_b_inactive.onboard_verified_uiic_motor(sid,payload);
  select start_date,end_date,tp_valid_upto,cpa_valid_upto into p
    from public.policies where id=(r->>'policyId')::uuid;
  select od_premium,tp_premium,cpa_amount,net_premium,gst_amount,gross_premium
    into d from public.policy_premium_details where policy_id=(r->>'policyId')::uuid;
  if not found or d.net_premium<>(case when i=10 then 37816 else 714 end)
    or d.gst_amount<>(case when i=10 then 6807 else 128 end)
    or d.gross_premium<>(case when i=10 then 44623 else 842 end)
    or (i=10 and (p.cpa_valid_upto<>date '2027-11-23'
      or p.tp_valid_upto<>date '2029-11-23'))
    then raise exception 'source-exact insurer final canonical values mismatch';end if;
  if (select count(*) from agent_b_inactive.uiic_policy_tax_head_proofs
     where policy_id=(r->>'policyId')::uuid and
       (cgst<>(case when i=10 then 0 else 64 end)
       or sgst<>(case when i=10 then 0 else 64 end)
       or igst<>(case when i=10 then 6807 else 0 end)
       or tax_amount<>(case when i=10 then 6807 else 128 end)))<>0
    then raise exception 'named source tax heads corrupted';end if;
  if (select state from agent_b_inactive.uiic_verified_pdf_contracts where id=sid)<>'consumed'
  then raise exception 'source attestation not consumed';end if;
  begin
   perform agent_b_inactive.onboard_verified_uiic_motor(sid,payload);
   raise exception 'duplicate source was booked';
  exception when check_violation then
   if sqlerrm<>'UIIC_ORIGINAL_PDF_SOURCE_NOT_ATTESTED' then raise;end if;
  end;
  raise notice 'PASS: actual SQL atomic source-backed policy+premium+tax heads+cover transaction for synthetic case %',i;
 end loop;
 if (select count(*) from agent_b_inactive.uiic_policy_tax_head_proofs)<>4
 then raise exception 'missing source tax head records';end if;
end $$;

do $$
begin
 if has_function_privilege('anon','agent_b_inactive.onboard_verified_uiic_motor(uuid,jsonb)','EXECUTE')
 or has_function_privilege('authenticated','agent_b_inactive.onboard_verified_uiic_motor(uuid,jsonb)','EXECUTE')
 then raise exception 'unprivileged source-booking RPC grant';end if;
 raise notice 'PASS: no direct anon/authenticated source-booking execute';
end $$;
