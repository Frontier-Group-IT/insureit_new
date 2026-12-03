-- Route later Policy Intakes to the existing AI Studio Duplicate section once
-- a verified/parsed policy number repeats an earlier Intake (or a booked policy).
-- No new stored Intake status, no deletion and no OCR/parser changes.
-- Both the older Intake and original/current PDF remain untouched.
-- The queue duplicate state is already understood by AI Studio and is excluded
-- from auto-booking claims.
create or replace function public.ai_intake_normalized_policy_no_v1(
 p_ocr_fields jsonb, p_draft jsonb
) returns text
language plpgsql immutable
set search_path to 'pg_catalog'
as $normalizer$
declare raw_no text;
begin
 if jsonb_typeof(p_ocr_fields)='array' then
   select f->>'value' into raw_no
   from jsonb_array_elements(p_ocr_fields) f
   where f->>'key'='policy_number'
   limit 1;
 end if;
 if nullif(btrim(coalesce(raw_no,'')),'') is null then
   raw_no:=p_draft->>'policyNo';
 end if;
 return regexp_replace(upper(btrim(coalesce(raw_no,''))),'[^A-Z0-9]','','g');
end;
$normalizer$;
revoke all on function public.ai_intake_normalized_policy_no_v1(jsonb,jsonb)
 from public,anon,authenticated;
grant execute on function public.ai_intake_normalized_policy_no_v1(jsonb,jsonb)
 to service_role;

-- Gate the final verified transition with the same registered-policy + first
-- Intake precedence used by the existing duplicate checker.
-- Advisory locking per policy number serializes concurrent verification.
create or replace function public.ai_intake_duplicate_on_verified_v1()
returns trigger language plpgsql security definer
set search_path to 'public','pg_catalog'
as $guard$
declare v_number text; v_created timestamptz; v_intake_id uuid;
begin
 if new.state<>'verified' then return new; end if;
 select i.created_at,i.id,
        public.ai_intake_normalized_policy_no_v1(i.ocr_fields,d.draft_payload)
 into v_created,v_intake_id,v_number
 from public.policy_intake_requests i
 left join public.policy_intake_onboarding_drafts d on d.intake_id=i.id
 where i.id=new.intake_id
   and i.status in ('processing','ready_for_review','in_review','needs_attention');
 if v_intake_id is null or coalesce(v_number,'')='' then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended('ai-policy-duplicate:'||v_number,0));
 if exists(
    select 1 from public.policies p where p.policy_no_normalized=v_number
 ) or exists(
    select 1 from public.policy_intake_requests prior
    left join public.policy_intake_onboarding_drafts prior_d
      on prior_d.intake_id=prior.id
    where (prior.created_at,prior.id)<(v_created,v_intake_id)
      and public.ai_intake_normalized_policy_no_v1(prior.ocr_fields,prior_d.draft_payload)=v_number
 ) then
   new.state:='duplicate';
   new.exception_codes:=array['duplicate_policy']::text[];
   new.last_error_code:=null;
   new.retry_after:=now();
   new.processed_at:=now();
 end if;
 return new;
end;
$guard$;
revoke all on function public.ai_intake_duplicate_on_verified_v1()
 from public,anon,authenticated;
drop trigger if exists ai_intake_duplicate_verified_guard on public.policy_intake_ai_processing_queue;
create trigger ai_intake_duplicate_verified_guard
 before insert or update of state on public.policy_intake_ai_processing_queue
 for each row execute function public.ai_intake_duplicate_on_verified_v1();

-- If an earlier Intake's OCR number arrives AFTER a newer one was already
-- verified (parallel uploads), reconcile only the matching verified rows.
-- Also covers late persisted canonical draft policyNo in OCR-less intakes.
create or replace function public.ai_intake_reconcile_parsed_duplicate_v1()
returns trigger language plpgsql security definer
set search_path to 'public','pg_catalog'
as $reconcile$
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
 update public.policy_intake_ai_processing_queue q
 set state='duplicate',exception_codes=array['duplicate_policy']::text[],
     last_error_code=null,retry_after=now(),processed_at=now(),updated_at=now()
 from public.policy_intake_requests i
 left join public.policy_intake_onboarding_drafts d on d.intake_id=i.id
 where q.intake_id=i.id and q.state='verified'
   and i.status in ('processing','ready_for_review','in_review','needs_attention')
   and public.ai_intake_normalized_policy_no_v1(i.ocr_fields,d.draft_payload)=v_number
   and (
     exists(select 1 from public.policies p where p.policy_no_normalized=v_number)
     or exists(
       select 1 from public.policy_intake_requests prior
       left join public.policy_intake_onboarding_drafts prior_d
         on prior_d.intake_id=prior.id
       where (prior.created_at,prior.id)<(i.created_at,i.id)
         and public.ai_intake_normalized_policy_no_v1(prior.ocr_fields,prior_d.draft_payload)=v_number
     )
   );
 return new;
end;
$reconcile$;
revoke all on function public.ai_intake_reconcile_parsed_duplicate_v1()
 from public,anon,authenticated;
drop trigger if exists ai_intake_ocr_duplicate_reconcile on public.policy_intake_requests;
create trigger ai_intake_ocr_duplicate_reconcile
 after insert or update of ocr_fields on public.policy_intake_requests
 for each row
 when (new.ocr_fields is not null)
 execute function public.ai_intake_reconcile_parsed_duplicate_v1();

drop trigger if exists ai_intake_draft_duplicate_reconcile on public.policy_intake_onboarding_drafts;
create trigger ai_intake_draft_duplicate_reconcile
 after insert or update of draft_payload on public.policy_intake_onboarding_drafts
 for each row
 when (new.draft_payload is not null)
 execute function public.ai_intake_reconcile_parsed_duplicate_v1();

-- One-time repair: newer of the two exact same-policy-number intakes, provided
-- the older remains first, both sources are parsed, no policy was booked and
-- no irreversible second-stage claim exists. Does not alter either Intake row,
-- its original PDF, parser evidence, saved draft or earlier attempt ledger.
do $incident$
declare earlier public.policy_intake_requests%rowtype;
        later public.policy_intake_requests%rowtype;
        v_earlier_number text; v_later_number text;
        v_rows integer;
begin
 select * into earlier from public.policy_intake_requests
 where intake_number='PIR-261202-083DC5';
 select * into later from public.policy_intake_requests
 where intake_number='PIR-261202-C5CCC9';
 if earlier.id is null or later.id is null
   or earlier.created_at>=later.created_at
   or earlier.status<>'in_review' or later.status<>'in_review'
   or earlier.final_policy_id is not null or later.final_policy_id is not null
   or earlier.processing_lane<>'automation' or later.processing_lane<>'automation'
 then raise exception 'duplicate_pair_incident_preflight_failed'; end if;
 select public.ai_intake_normalized_policy_no_v1(earlier.ocr_fields,d.draft_payload)
 into v_earlier_number from public.policy_intake_onboarding_drafts d where d.intake_id=earlier.id;
 select public.ai_intake_normalized_policy_no_v1(later.ocr_fields,d.draft_payload)
 into v_later_number from public.policy_intake_onboarding_drafts d where d.intake_id=later.id;
 if v_earlier_number<>'3005O46348000000B00'
    or v_later_number is distinct from v_earlier_number
    or exists(select 1 from public.policies p where p.policy_no_normalized=v_later_number)
    or exists(select 1 from public.policy_intake_ai_icici_od_second_stage_attempts s
               where s.intake_id in (earlier.id,later.id))
 then raise exception 'duplicate_pair_identity_or_recovery_changed'; end if;
 update public.policy_intake_ai_processing_queue q
 set state='duplicate',exception_codes=array['duplicate_policy']::text[],
     last_error_code=null,retry_after=now(),processed_at=now(),updated_at=now()
 where q.intake_id=later.id and q.state='verified'
   and q.exception_codes='{}'::text[]
   and exists(select 1 from public.policy_intake_ai_processing_queue old
              where old.intake_id=earlier.id and old.state='verified');
 get diagnostics v_rows=row_count;
 if v_rows<>1 then raise exception 'duplicate_pair_queue_not_updated'; end if;
end;
$incident$;
