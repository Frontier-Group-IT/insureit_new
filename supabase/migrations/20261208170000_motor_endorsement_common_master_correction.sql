-- Explicit same-identity Motor master correction, within the canonical endorsement transaction.
-- Historical snapshots and legacy policy-local overrides are not bulk rewritten.
create function public.promote_motor_endorsement_masters_v1(p_policy_id uuid,p_actor uuid,p_master jsonb)
returns void language plpgsql security invoker set search_path='' as $$
declare
 p public.policies%rowtype; c public.customers%rowtype; v public.vehicles%rowtype;
 s jsonb:=p_master->'specification'; cls text; cap numeric; reg text; chassis text; engine text; new_phone text;
begin
 if current_user<>'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if not exists(select 1 from public.profiles where id=p_actor and is_active and role in ('it_super_user','it_user','super_admin')) then raise exception 'ENDORSEMENT_MASTER_CORRECTION_DENIED'; end if;
 select * into p from public.policies where id=p_policy_id and business_line='Motor' for update;
 if not found then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
 select * into strict c from public.customers where id=p.customer_id for update;
 select * into strict v from public.vehicles where id=p.vehicle_id for update;
 if jsonb_typeof(s) is distinct from 'object' or not (p_master ? 'phone') then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
 -- Existing canonical validation has already checked identifiers, allowed keys and field formats.
 cls:=s->>'vehicle_class_code'; cap:=nullif(s->>'capacity','')::numeric;
 reg:=upper(regexp_replace(p_master->>'registration','[^A-Za-z0-9]','','g'));
 chassis:=upper(btrim(p_master->>'chassis')); engine:=upper(btrim(p_master->>'engine')); new_phone:=p_master->>'phone';
 if cls='PCV' and cap is distinct from trunc(cap) then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
 -- No implicit ownership transfer or login/account identity change.
 if c.profile_id is not null and new_phone is distinct from c.phone then raise exception 'ENDORSEMENT_ACCOUNT_PHONE_REVIEW_REQUIRED'; end if;
 if new_phone is distinct from c.phone and exists(select 1 from public.customers x where x.id<>c.id and x.phone=new_phone) then raise exception 'ENDORSEMENT_CUSTOMER_IDENTITY_CONFLICT'; end if;
 if exists(select 1 from public.vehicles x where x.id<>v.id and (x.vehicle_no_normalized=reg or upper(regexp_replace(coalesce(x.chassis_no,''),'[^A-Za-z0-9]','','g'))=upper(regexp_replace(chassis,'[^A-Za-z0-9]','','g')) or upper(regexp_replace(coalesce(x.engine_no,''),'[^A-Za-z0-9]','','g'))=upper(regexp_replace(engine,'[^A-Za-z0-9]','','g')))) then raise exception 'ENDORSEMENT_VEHICLE_IDENTITY_CONFLICT'; end if;
 -- Do not silently overwrite another policy's explicit historical identity correction.
 if exists(select 1 from public.policy_endorsed_customer_details x where x.customer_id=c.id and x.policy_id<>p.id)
 or exists(select 1 from public.policy_endorsed_vehicle_details x where x.vehicle_id=v.id and x.policy_id<>p.id) then raise exception 'ENDORSEMENT_LEGACY_MASTER_REVIEW_REQUIRED'; end if;
 update public.customers set contact_name=btrim(p_master->>'name'),address=nullif(btrim(p_master->>'address'),''),phone=new_phone,updated_by=p_actor,updated_at=now() where id=c.id;
 update public.vehicles set vehicle_no=reg,vehicle_no_normalized=reg,chassis_no=chassis,engine_no=engine,
 vehicle_type=cls,vehicle_class_code=cls,make=nullif(s->>'make',''),model=nullif(s->>'model',''),fuel_type=nullif(s->>'fuel_type',''),year=nullif(s->>'year','')::int,
 rto_state=nullif(s->>'rto_state',''),rto_name=nullif(s->>'rto_name',''),
 engine_capacity_cc=case when cls in ('PCP','TWP','MISD') then cap else v.engine_capacity_cc end,
 seating_capacity=case when cls='PCV' then cap::int else v.seating_capacity end,
 gvw_kg=case when cls in ('GCV','CPM') then cap else v.gvw_kg end,updated_at=now() where id=v.id;
 delete from public.policy_endorsed_customer_details where policy_id=p.id;
 delete from public.policy_endorsed_vehicle_details where policy_id=p.id;
end;$$;
revoke all on function public.promote_motor_endorsement_masters_v1(uuid,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.promote_motor_endorsement_masters_v1(uuid,uuid,jsonb) to service_role;
grant delete on public.policy_endorsed_customer_details,public.policy_endorsed_vehicle_details to service_role;
do $patch$
declare d text; anchor constant text:=' v_after:=public.policy_endorsement_snapshot_v1(p.id);';
begin
 select pg_get_functiondef('public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid)'::regprocedure) into strict d;
 if length(d)-length(replace(d,anchor,''))<>length(anchor) then raise exception 'Unexpected canonical endorsement definition'; end if;
 execute replace(d,anchor,$insert$
 if p_payload #>> '{endorsement,masterCorrectionConfirmed}'='true' then
   if p.business_line<>'Motor' or jsonb_typeof(v_conversion)='object' then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
   perform public.promote_motor_endorsement_masters_v1(p.id,p_requester,v_master);
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);$insert$);
end;$patch$;
