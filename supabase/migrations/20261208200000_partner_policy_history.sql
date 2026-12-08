-- Partner history is explicitly projected; never return raw snapshots or commissions.
create function public.partner_app_policy_history_v1(p_policy_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or public.partner_app_policy_in_scope(p_policy_id) is not true then raise exception 'Policy detail is unavailable' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object(
 'id',e.id,'created_at',e.created_at,'latest_document_id',e.document_id,'document_id',case when e.ordinal=1 then e.original_document_id else e.previous_document_id end,
 'policy_number',e.before_details#>>'{policy,policy_no}',
 'business_line',e.before_details#>>'{policy,business_line}',
 'product',coalesce(e.before_details#>>'{policy,policy_product}',e.before_details#>>'{policy,policy_type}'),
 'start_date',e.before_details#>>'{policy,start_date}','end_date',e.before_details#>>'{policy,end_date}',
 'issuance_date',e.before_details#>>'{policy,issuance_date}',
 'insured_name',e.before_details#>>'{customer,contact_name}',
 'registration',e.before_details#>>'{vehicle,vehicle_no}',
 'make',e.before_details#>>'{vehicle,make}','model',e.before_details#>>'{vehicle,model}','year',e.before_details#>>'{vehicle,year}',
 'insurer_name',ic.name,'idv',e.before_details#>>'{policy,insured_declared_value}',
 'net_premium',e.before_details#>>'{premium,net_premium}','gross_premium',e.before_details#>>'{premium,gross_premium}',
 'od_premium',e.before_details#>>'{premium,od_premium}','tp_premium',e.before_details#>>'{premium,tp_premium}',
 'gst_amount',e.before_details#>>'{premium,gst_amount}','cpa_amount',e.before_details#>>'{premium,cpa_amount}'
 ) order by e.ordinal)
 from (select h.*,row_number() over(order by h.created_at,h.id) ordinal,lag(h.document_id) over(order by h.created_at,h.id) previous_document_id from public.policy_endorsements h where h.policy_id=p_policy_id) e
 left join public.insurance_companies ic on ic.id::text=e.before_details#>>'{policy,insurance_company_id}'),'[]'::jsonb);
end;$$;
revoke all on function public.partner_app_policy_history_v1(uuid) from public,anon,authenticated;
grant execute on function public.partner_app_policy_history_v1(uuid) to authenticated;
