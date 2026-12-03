-- Candidate only: exact Tata BH terminal recovery finish without policy booking.
-- Only the actual Motor finalizer is permitted to mark 'booked'.
alter table public.policy_intake_ai_tata_8d0360_bh_recovery
 add column finished_at timestamptz,
 add column failure_code text;
create or replace function public.finish_ai_tata_8d0360_bh_recovery_v1(
 p_intake uuid,p_actor uuid,p_document uuid,p_fingerprint text,
 p_state text,p_failure_code text
) returns boolean language plpgsql
 set search_path to public,pg_catalog as $fn$
declare v_changed integer;
begin
 if current_user<>'service_role' then raise exception 'service_role_required';end if;
 if p_state not in ('review_required','uncertain')
 or p_failure_code !~ '^[a-z0-9_]{1,80}$'
 then raise exception 'invalid_terminal_recovery_result';end if;
 update public.policy_intake_ai_tata_8d0360_bh_recovery x
 set state=p_state,failure_code=p_failure_code,finished_at=now()
 from public.policy_intake_requests i
 where i.id=x.intake_id and x.intake_id=p_intake
   and i.intake_number='PIR-261201-8D0360'
   and i.final_policy_id is null and x.state='claimed'
   and x.operator_profile_id=p_actor and x.document_id=p_document
   and x.extraction_fingerprint=p_fingerprint
   and not exists(select 1 from public.policy_documents d
     where d.source_intake_id=p_intake);
 get diagnostics v_changed=row_count;
 return v_changed=1;
end;
$fn$;
revoke all on function public.finish_ai_tata_8d0360_bh_recovery_v1(uuid,uuid,uuid,text,text,text)
 from public,anon,authenticated;
grant execute on function public.finish_ai_tata_8d0360_bh_recovery_v1(uuid,uuid,uuid,text,text,text)
 to service_role;
