-- Restore the earlier Intake's one-time recovery eligibility ONLY after
-- the later Intake has a canonical duplicate marker. This modifies a single
-- exclusion in the existing exact-five claim RPC; all other authorization,
-- document, ledger, booking and current-source checks remain unchanged.
do $claim_drift$
declare v_definition text;
begin
 select pg_get_functiondef(p.oid) into v_definition
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname='claim_ai_auto_booking_icici_od_second_stage_v1';
 if v_definition is null or md5(v_definition)<>'4a71c882af72cc2ec9cefd083955fd2d' then
   raise exception 'icici_od_second_stage_claim_definition_drift';
 end if;
end;
$claim_drift$;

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

CREATE OR REPLACE FUNCTION public.claim_ai_auto_booking_icici_od_second_stage_v1(p_operator_profile_id uuid, p_limit integer DEFAULT 1)
 RETURNS TABLE(intake_id uuid, document_id uuid, extraction_fingerprint text)
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_catalog'
AS $function$
begin
 if current_user <> 'service_role' then raise exception 'service_role_required'; end if;
 if p_operator_profile_id is null or p_limit<>1 then raise exception 'invalid_claim_parameters'; end if;
 return query
 with eligible as (
  select i.id as intake_id,q.document_id,q.extraction_fingerprint
  from public.policy_intake_requests i
  join public.policy_intake_ai_processing_queue q on q.intake_id=i.id
  join public.policy_intake_documents d on d.id=q.document_id and d.intake_id=i.id
    and d.is_current=true and d.storage_bucket=i.storage_bucket and d.storage_path=i.storage_path
  join public.policy_intake_ai_auto_booking_attempts a on a.intake_id=i.id
  join public.policy_intake_ai_canonical_recovery_attempts c on c.intake_id=i.id
  join public.policy_intake_onboarding_drafts draft on draft.intake_id=i.id
  where i.intake_number in (
   'PIR-261202-C5CCC9','PIR-261202-083DC5','PIR-261202-15C491',
   'PIR-261202-62A411','PIR-261202-0FC191'
  )
   and i.processing_lane='automation' and i.policy_type='motor'
   and i.status='in_review' and i.assigned_to_profile_id is null
   and i.final_policy_id is null
   and q.state='verified' and cardinality(q.exception_codes)=0
   and q.parser_id='icici_3005_od_n8n_native_pdf' and q.checks_passed=13
   and q.extraction_fingerprint ~ '^[a-fA-F0-9]{64}$'
   and a.operator_profile_id=p_operator_profile_id
   and a.state='review_required' and a.finished_at is not null
   and a.failure_code='canonical_booking_review' and a.policy_id is null
   and a.document_id=q.document_id and a.extraction_fingerprint=q.extraction_fingerprint
   and c.operator_profile_id=p_operator_profile_id
   and c.state='review_required' and c.finished_at is not null
   and c.failure_code='canonical_booking_review' and c.policy_id is null
   and c.recovery_reason='canonical_claim_authorization_fix'
   and c.document_id=q.document_id and c.extraction_fingerprint=q.extraction_fingerprint
   and draft.revision>=1
   and coalesce(nullif(trim(draft.draft_payload->>'policyNo'),''),'')<>''
   and coalesce(nullif(trim(draft.draft_payload->>'insuredName'),''),'')<>''
   and coalesce(nullif(trim(draft.draft_payload->>'chassisNo'),''),'')<>''
   and coalesce(nullif(trim(draft.draft_payload->>'engineNo'),''),'')<>''
   and not exists (select 1 from public.policies p where p.policy_no_normalized
     =upper(regexp_replace(draft.draft_payload->>'policyNo','[^A-Za-z0-9]','','g')))
   -- Two of the five source-verified intakes can carry the same policy number.
   -- Do not arbitrarily select a winner; the duplicate must be reconciled
   -- before either can get a second-stage authorization.
   and not exists (
     select 1 from public.policy_intake_requests peer
     join public.policy_intake_onboarding_drafts peer_draft on peer_draft.intake_id=peer.id
     where peer.id<>i.id and peer.status not in ('rejected','completed')
       -- A later Intake already marked as a verified duplicate by the shared
       -- AI queue is no longer a competing first-to-book candidate.
       -- Earlier/unclassified same-number Intakes remain blockers.
       and not exists (
         select 1 from public.policy_intake_ai_processing_queue peer_q
         where peer_q.intake_id=peer.id
           and (peer.created_at,peer.id)>(i.created_at,i.id)
           and peer_q.state='duplicate'
           and peer_q.exception_codes @> array['duplicate_policy']::text[]
       )
       and upper(regexp_replace(peer_draft.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))
         =upper(regexp_replace(draft.draft_payload->>'policyNo','[^A-Za-z0-9]','','g'))
   )
   and not exists (select 1 from public.policy_intake_ai_icici_recovery_attempts x where x.intake_id=i.id)
   and not exists (select 1 from public.policy_intake_ai_auto_booking_recovery_attempts x where x.intake_id=i.id)
   and not exists (select 1 from public.policy_intake_ai_stranded_claim_recovery x where x.intake_id=i.id)
   and not exists (select 1 from public.policy_intake_ai_icici_od_second_stage_attempts x where x.intake_id=i.id)
  order by i.created_at,i.id limit p_limit
 ), inserted as (
  insert into public.policy_intake_ai_icici_od_second_stage_attempts as s
    (intake_id,operator_profile_id,document_id,extraction_fingerprint)
  select e.intake_id,p_operator_profile_id,e.document_id,e.extraction_fingerprint from eligible e
  on conflict on constraint policy_intake_ai_icici_od_second_stage_attempts_pkey do nothing
  returning s.intake_id,s.document_id,s.extraction_fingerprint
 )
 select inserted.intake_id,inserted.document_id,inserted.extraction_fingerprint from inserted;
end;
$function$
;
revoke all on function public.claim_ai_auto_booking_icici_od_second_stage_v1(uuid,integer) from public,anon,authenticated;
grant execute on function public.claim_ai_auto_booking_icici_od_second_stage_v1(uuid,integer) to service_role;
