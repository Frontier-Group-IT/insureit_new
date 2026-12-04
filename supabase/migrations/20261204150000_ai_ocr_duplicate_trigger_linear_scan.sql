-- Performance-only replacement for OCR duplicate reconciliation trigger.
-- Live Tata 18/18 sync hit SQLSTATE 57014 in the prior correlated nested scan.
-- Same normalized policy identity, order, statuses, registered policy rule,
-- and advisory lock. Each matching source is evaluated once, not per candidate.
-- No replay, delete, booking, bypass or trigger disable.
CREATE OR REPLACE FUNCTION public.ai_intake_reconcile_parsed_duplicate_v1()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_catalog'
AS $function$
declare v_number text;
begin
 if tg_table_name='policy_intake_requests' then
   select public.ai_intake_normalized_policy_no_v1(new.ocr_fields,d.draft_payload)
   into v_number from public.policy_intake_requests i
   left join public.policy_intake_onboarding_drafts d on d.intake_id=i.id
   where i.id=new.id;
 else
   select public.ai_intake_normalized_policy_no_v1(i.ocr_fields,new.draft_payload)
   into v_number from public.policy_intake_requests i where i.id=new.intake_id;
 end if;
 if coalesce(v_number,'')='' then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended('ai-policy-duplicate:'||v_number,0));
 with first_match as materialized (
  -- Compute earliest matching source just once (instead of once for every
  -- verified queue row). No status filter: completed and historical Intakes
  -- still prevent later duplicates, as in the original rule.
  select prior.id,prior.created_at
  from public.policy_intake_requests prior
  left join public.policy_intake_onboarding_drafts prior_d
    on prior_d.intake_id=prior.id
  where public.ai_intake_normalized_policy_no_v1(prior.ocr_fields,prior_d.draft_payload)=v_number
  order by prior.created_at,prior.id
  limit 1
 ), registered_policy as materialized (
  select exists(
    select 1 from public.policies p where p.policy_no_normalized=v_number
  ) as found
 ), verified_candidates as materialized (
  select i.id,i.created_at
  from public.policy_intake_ai_processing_queue q
  join public.policy_intake_requests i on i.id=q.intake_id
  left join public.policy_intake_onboarding_drafts d on d.intake_id=i.id
  where q.state='verified'
    and i.status in ('processing','ready_for_review','in_review','needs_attention')
    and public.ai_intake_normalized_policy_no_v1(i.ocr_fields,d.draft_payload)=v_number
 )
 update public.policy_intake_ai_processing_queue q
 set state='duplicate',exception_codes=array['duplicate_policy']::text[],
     last_error_code=null,retry_after=now(),processed_at=now(),updated_at=now()
 from verified_candidates candidate
 cross join first_match earliest
 cross join registered_policy registered
 where q.intake_id=candidate.id and q.state='verified'
   and (registered.found
        or (earliest.created_at,earliest.id)<(candidate.created_at,candidate.id));
 return new;
end;
$function$

