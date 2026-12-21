-- Atomic, audited transition for an issued Life policy and its linked case.
-- Only the server-side service role may call this function.
create or replace function public.reject_issued_life_policy(
  p_policy_id uuid, p_case_id uuid, p_reason text, p_actor_id uuid
) returns boolean language plpgsql security invoker set search_path = public, pg_temp as $$
declare
  v_policy public.policies%rowtype;
  v_case public.life_health_cases%rowtype;
  v_now timestamptz := clock_timestamp();
  v_reason text := btrim(regexp_replace(coalesce(p_reason,''), '[[:space:]]+', ' ', 'g'));
  v_entry text;
  v_remarks text;
begin
  if length(v_reason) = 0 or length(v_reason) > 2000 or p_actor_id is null then
    raise exception 'Invalid rejection reason or actor';
  end if;
  select * into v_policy from public.policies where id=p_policy_id for update;
  if not found or v_policy.business_line <> 'Life' or v_policy.status = 'rejected' then
    raise exception 'Life policy is missing or already rejected';
  end if;
  select * into v_case from public.life_health_cases where id=p_case_id for update;
  if not found or v_case.business_line <> 'Life'
     or v_case.final_policy_id is distinct from p_policy_id or v_case.status <> 'issued' then
    raise exception 'Linked issued Life case is missing or has changed';
  end if;
  v_entry := '[' || to_char(v_now at time zone 'Asia/Kolkata','DD Mon YYYY HH12:MI AM') || '] Issued policy rejected: ' || v_reason;
  v_remarks := concat_ws(chr(10)||chr(10), nullif(btrim(v_case.remarks),''), v_entry);
  if length(v_remarks)>50000 then raise exception 'Case remarks history is full'; end if;
  update public.policies set status='rejected', updated_at=v_now where id=p_policy_id;
  update public.life_health_cases
    set status='rejected', remarks=v_remarks,
        details=coalesce(v_case.details,'{}'::jsonb) || jsonb_build_object('rejection',
          jsonb_build_object('reason',v_reason,'rejected_at',v_now,'rejected_by',p_actor_id,'policy_id',p_policy_id)),
        updated_at=v_now
    where id=p_case_id;
  return true;
end $$;
revoke all on function public.reject_issued_life_policy(uuid,uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.reject_issued_life_policy(uuid,uuid,text,uuid) to service_role;
