-- Automatic adjustments reuse the existing atomic endorsement save and Accounts ledger.
-- The service derives proposed amounts from validated editor inputs, not browser-entered deltas.
begin;
alter table public.policy_endorsement_financial_adjustments add column proposed_financial_details jsonb;
create function public.save_policy_endorsement_with_auto_adjustment_v1(
 p_policy_id uuid,p_intake_id uuid,p_document_id uuid,p_expected_revision timestamptz,
 p_requester uuid,p_payload jsonb,p_auto jsonb,p_approval_id uuid default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 p public.policies%rowtype;
 v_before jsonb; v_booked jsonb; v_delta jsonb:='{}'::jsonb;
 v_protected boolean; v_key text; v_value numeric; v_original numeric; v_proposed numeric; v_change numeric;
 v_has_change boolean:=false; v_result jsonb; v_full jsonb; v_evidence jsonb;
begin
 if current_user<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' or p_payload #>> '{endorsement,confirmed}' is distinct from 'true'
 or jsonb_typeof(p_payload #> '{endorsement,conversion}')='object' or jsonb_typeof(p_auto) is distinct from 'object' then raise exception 'ENDORSEMENT_AUTO_ADJUSTMENT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 perform 1 from public.policy_premium_details where policy_id=p.id for update;
 perform 1 from public.policy_payin_details where policy_id=p.id for update;
 perform 1 from public.policy_intermediary_payouts where policy_id=p.id for update;
 v_before:=public.policy_endorsement_snapshot_v1(p.id);
 if v_before is null then raise exception 'ENDORSEMENT_AUTO_ADJUSTMENT_CHANGED'; end if;
 v_protected:=exists(select 1 from public.accounts_invoice_lines x where x.policy_id=p.id)
 or exists(select 1 from public.partner_payables x where x.policy_id=p.id)
 or exists(select 1 from public.policy_payin_bills x where x.policy_id=p.id)
 or exists(select 1 from public.reconciliation_lines x where x.policy_id=p.id)
 or exists(select 1 from public.accounting_periods x where x.status='Closed' and p.issuance_date between x.period_start and x.period_end)
 or coalesce(v_before #>> '{payin,commercial_status}'='reviewed',false)
 or exists(select 1 from jsonb_array_elements(v_before->'payout') x where coalesce(x->>'status','') not in ('Pending') or x->>'commercial_status'='reviewed' or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null);
 v_booked:=jsonb_build_object(
 'premium',round(coalesce((v_before #>> '{premium,gross_premium}')::numeric,p.premium_amount,0),2),
 'payin',round(coalesce((v_before #>> '{payin,total_projected_payin}')::numeric,0),2),
 'payout',round(case when p.business_line='Motor' then coalesce((v_before #>> '{payout,-1,gross_payout}')::numeric,(v_before #>> '{payout,-1,partner_payout_amount}')::numeric,0)
 else coalesce((v_before #>> '{payout,-1,partner_payout_amount}')::numeric,(v_before #>> '{payout,-1,gross_payout}')::numeric,0) end,2));
 if p_auto->'recorded' is distinct from v_booked or p_auto->'protected' is distinct from to_jsonb(v_protected) then raise exception 'ENDORSEMENT_AUTO_ADJUSTMENT_CHANGED'; end if;
 foreach v_key in array array['premium','payin','payout'] loop
   if jsonb_typeof(p_auto->'calculated'->v_key) is distinct from 'number' or jsonb_typeof(p_auto->'proposed'->v_key) is distinct from 'number' or jsonb_typeof(p_auto->'delta'->v_key) is distinct from 'number' then raise exception 'ENDORSEMENT_AUTO_ADJUSTMENT_REQUIRED'; end if;
   v_original:=round((p_auto->'calculated'->>v_key)::numeric,2);
   v_proposed:=round((p_auto->'proposed'->>v_key)::numeric,2);
   v_value:=(v_booked->>v_key)::numeric;
   if v_original not between 0 and 9999999999.99 or v_proposed not between 0 and 9999999999.99 then raise exception 'ENDORSEMENT_AUTO_ADJUSTMENT_REQUIRED'; end if;
   v_change:=case when v_protected and v_proposed<>v_original then round(v_proposed-v_value,2) else 0 end;
   if v_change is distinct from (p_auto->'delta'->>v_key)::numeric or abs(v_change)>9999999999.99 then raise exception 'ENDORSEMENT_AUTO_ADJUSTMENT_CHANGED'; end if;
   v_delta:=v_delta||jsonb_build_object(v_key,v_change);
   v_has_change:=v_has_change or v_change<>0;
 end loop;
 -- Never double-count previously submitted/posted adjustments against the original booked balance.
 if v_has_change and exists(select 1 from public.policy_endorsement_financial_adjustments a where a.policy_id=p.id and a.status<>'Rejected') then raise exception 'ENDORSEMENT_AUTO_ADJUSTMENT_PREVIOUS'; end if;
 if v_has_change and length(btrim(coalesce(p_auto->>'reason',''))) not between 5 and 2000 then raise exception 'ENDORSEMENT_ADJUSTMENT_REASON_REQUIRED'; end if;
 p_payload:=jsonb_set(p_payload,'{endorsement,adjustment}','null'::jsonb,true);
 if v_protected then
   v_full:=p_payload #> '{endorsement,fullEdit}';
   if jsonb_typeof(v_full)='object' then
     v_evidence:=jsonb_build_object('premium',v_full->'premium','payin',v_full->'payin','payout',v_full->'payout','installmentPremium',v_full #> '{case,premium_amount}');
     if jsonb_typeof(v_full->'case')='object' and v_full #> '{case,premium_amount}' is distinct from v_before #> '{life_health_case,premium_amount}' and not v_has_change then raise exception 'ENDORSEMENT_AUTO_ADJUSTMENT_REQUIRED'; end if;
     v_full:=jsonb_set(v_full,'{policy,premium_amount}',coalesce(to_jsonb(p.premium_amount),'null'::jsonb),true);
     v_full:=jsonb_set(v_full,'{premium}',case when jsonb_typeof(v_before->'premium')='object' then v_before->'premium' else '{}'::jsonb end,true);
     v_full:=v_full-array['payin','payout'];
     if jsonb_typeof(v_full->'case')='object' then v_full:=jsonb_set(v_full,'{case,premium_amount}',coalesce(v_before #> '{life_health_case,premium_amount}','null'::jsonb),true); end if;
     p_payload:=jsonb_set(p_payload,'{endorsement,fullEdit}',v_full,true);
   else
     v_evidence:=jsonb_build_object('premium',p_payload->'premium','payin',p_payload->'payin','payout',p_payload->'payout');
     p_payload:=jsonb_set(p_payload,'{premium}',jsonb_build_object(
      'od',coalesce(v_before #>> '{premium,od_premium}','0'),
      'tp',coalesce(v_before #>> '{premium,tp_premium}','0'),
      'addOnPremium',coalesce(v_before #>> '{premium,add_on_premium}','0'),
      'cpa',coalesce(v_before #>> '{premium,cpa_amount}','0'),
      'cpaOpted',coalesce((v_before #>> '{premium,cpa_opted}')::boolean,false)),true);
   end if;
   if v_has_change then
      p_payload:=jsonb_set(p_payload,'{endorsement,adjustment}',jsonb_build_object(
      'premiumDelta',v_delta->>'premium','payinDelta',v_delta->>'payin','payoutDelta',v_delta->>'payout','reason',btrim(p_auto->>'reason')),true);
   end if;
 end if;
 -- All identity, PDF, source, date, history, accounting and intake protections stay in the canonical RPC.
 v_result:=public.save_policy_endorsement_v1(p_policy_id,p_intake_id,p_document_id,p_expected_revision,p_requester,p_payload,p_approval_id);
 if coalesce((v_result->>'ok')::boolean,false) is not true then raise exception 'ENDORSEMENT_SAVE_NOT_CONFIRMED'; end if;
 if v_has_change then
   update public.policy_endorsement_financial_adjustments set proposed_financial_details=jsonb_build_object('booked',v_booked,'calculatedBefore',p_auto->'calculated','revised',p_auto->'proposed','differences',v_delta,'inputs',v_evidence)
   where policy_id=p.id and status='Pending review' and requested_by=p_requester and proposed_financial_details is null;
   if not found then raise exception 'ENDORSEMENT_SAVE_NOT_CONFIRMED'; end if;
 end if;
 return v_result;
end;$$;
revoke all on function public.save_policy_endorsement_with_auto_adjustment_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.save_policy_endorsement_with_auto_adjustment_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,jsonb,uuid) to service_role;
commit;
