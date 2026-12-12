-- Customer-reported injury on broker-managed claims; staff stage details remain authoritative.
alter table public.claims add column if not exists customer_driver_injury jsonb;
alter table public.claims add constraint claims_customer_driver_injury_valid check (
  customer_driver_injury is null or coalesce(
    jsonb_typeof(customer_driver_injury) = 'object'
    and jsonb_typeof(customer_driver_injury->'driver_injured') = 'boolean'
    and jsonb_typeof(customer_driver_injury->'driver_deceased') = 'boolean'
    and case when (customer_driver_injury->>'driver_injured')::boolean then
      jsonb_typeof(customer_driver_injury->'driver_injury_remarks') = 'string'
      and char_length(btrim(customer_driver_injury->>'driver_injury_remarks')) between 1 and 2000
    else
      not (customer_driver_injury->>'driver_deceased')::boolean
      and customer_driver_injury->'driver_injury_remarks' = 'null'::jsonb
    end, false)
);

-- Keep the existing six-argument RPC unchanged for current mobile and web clients.
-- Invoker rights preserve the existing milestone RLS. Failure rolls back the original finalization.
create function public.finalize_self_managed_external_claim_draft_with_injury(
  p_claim_id uuid, p_accident_at timestamptz, p_spot_intimation_at timestamptz,
  p_driver_name text, p_driver_phone text, p_location text, p_driver_injury jsonb
) returns void
language plpgsql security invoker set search_path = ''
as $$
begin
  if auth.uid() is null then raise exception 'Authentication required.'; end if;
  if not coalesce(jsonb_typeof(p_driver_injury) = 'object'
      and jsonb_typeof(p_driver_injury->'driver_injured') = 'boolean'
      and jsonb_typeof(p_driver_injury->'driver_deceased') = 'boolean'
      and case when (p_driver_injury->>'driver_injured')::boolean then
        jsonb_typeof(p_driver_injury->'driver_injury_remarks') = 'string'
        and char_length(btrim(p_driver_injury->>'driver_injury_remarks')) between 1 and 2000
      else not (p_driver_injury->>'driver_deceased')::boolean
        and p_driver_injury->'driver_injury_remarks' = 'null'::jsonb end, false)
  then raise exception 'Invalid driver injury details.'; end if;
  perform public.finalize_self_managed_external_claim_draft(
    p_claim_id,p_accident_at,p_spot_intimation_at,p_driver_name,p_driver_phone,p_location
  );
  update public.claim_milestones
     set details = coalesce(details,'{}'::jsonb) || jsonb_build_object(
       'driver_injured',p_driver_injury->'driver_injured',
       'driver_deceased',p_driver_injury->'driver_deceased',
       'driver_injury_remarks',p_driver_injury->'driver_injury_remarks'
     ), recorded_by = auth.uid(), recorded_by_actor = 'customer'
   where claim_id = p_claim_id and milestone_key = 'spot_intimation';
  if not found then raise exception 'Spot Intimation injury details could not be saved.'; end if;
end;
$$;
revoke all on function public.finalize_self_managed_external_claim_draft_with_injury(uuid,timestamptz,timestamptz,text,text,text,jsonb) from public, anon;
grant execute on function public.finalize_self_managed_external_claim_draft_with_injury(uuid,timestamptz,timestamptz,text,text,text,jsonb) to authenticated;
