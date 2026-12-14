-- Tight correction to stage-2 Royal Sundaram claim, without changing either
-- terminal ledger or source PDF. A failed precommit booking attempt leaves the
-- queue in a narrowly identified review exception. The worker must first
-- freshly reparse the SAME PDF, restoring verified state/draft before booking.
-- This migration does NOT claim or book anything.
do $rewrite$
declare
 original_body text;
 old_state text := '    and q.state=''verified'' and cardinality(q.exception_codes)=0';
 new_state text := '    and q.state=''exception'' and q.exception_codes=ARRAY[''insured_name_mismatch'']::text[]';
 old_code text := '    and q.last_error_code is null and q.lease_id is null and q.leased_until is null';
 new_code text := '    and q.last_error_code=''bulk_conversion_review_required'' and q.lease_id is null and q.leased_until is null';
begin
 select pg_get_functiondef(p.oid) into original_body
 from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public'
   and p.proname='claim_ai_auto_booking_royal_sundaram_name_recovery_v1'
   and pg_get_function_identity_arguments(p.oid)='p_operator_profile_id uuid, p_limit integer';
 if original_body is null or md5(original_body)<>'490406aeff889846b58fa668be746ee2'
 then raise exception 'royal_sundaram_name_claim_drift'; end if;
 if (length(original_body)-length(replace(original_body,old_state,'')))<>length(old_state)
   or (length(original_body)-length(replace(original_body,old_code,'')))<>length(old_code)
 then raise exception 'royal_sundaram_name_queue_anchor_ambiguous'; end if;
 execute replace(replace(original_body,old_state,new_state),old_code,new_code);
end;
$rewrite$;
