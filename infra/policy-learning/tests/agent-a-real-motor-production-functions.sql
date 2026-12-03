-- EXACT SOURCE DEFINITIONS retrieved read-only from production PG on 3 Dec 2026.
-- Only auth.jwt and effective permission are synthetic test-only stubs.
-- This SQL MUST NOT be deployed as a migration; it includes test auth fixtures.
CREATE SCHEMA IF NOT EXISTS auth;
CREATE OR REPLACE FUNCTION auth.jwt() RETURNS jsonb LANGUAGE sql STABLE AS $$ SELECT jsonb_build_object('role',current_setting('request.jwt.claim.role',true)) $$;
CREATE TABLE public.profiles(id uuid primary key,role text,is_active boolean);
INSERT INTO public.profiles values('44444444-4444-4444-8444-444444444444','it_super_user',true);
CREATE OR REPLACE FUNCTION public._effective_privileged_rpc_access(p_actor uuid,p_key text) RETURNS text LANGUAGE sql STABLE AS $$ SELECT CASE WHEN p_actor='44444444-4444-4444-8444-444444444444'::uuid AND p_key IN ('create_policies','view_policies') THEN 'approve' ELSE 'deny' END $$;

-- Real production function: normalize_indian_mobile
CREATE OR REPLACE FUNCTION public.normalize_indian_mobile(p_phone text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
  with normalized as (
    select regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g') as digits
  )
  select case
    when digits ~ '^91[6-9][0-9]{9}$' then right(digits, 10)
    when digits ~ '^0[6-9][0-9]{9}$' then right(digits, 10)
    else digits
  end
  from normalized;
$function$
;

-- Real production function: _onboard_motor_policy_unchecked
CREATE OR REPLACE FUNCTION public._onboard_motor_policy_unchecked(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_customer_id uuid;
  v_vehicle_id uuid;
  v_existing_vehicle public.vehicles%rowtype;
  v_policy_id uuid;
  v_policy_code text;
  v_registration text;
  v_phone text;
  v_name text;
  v_selected_customer uuid;
  v_transfer boolean;
  v_can_transfer boolean;
  v_od numeric := coalesce((p_payload #>> '{premium,od}')::numeric, 0);
  v_tp numeric := coalesce((p_payload #>> '{premium,tp}')::numeric, 0);
  v_cpa numeric := case when coalesce((p_payload #>> '{premium,cpaOpted}')::boolean, false) then coalesce((p_payload #>> '{premium,cpa}')::numeric, 0) else 0 end;
  v_net numeric;
  v_gst numeric;
  v_gross numeric;
  v_od_payin numeric;
  v_tp_payin numeric;
  v_scheme numeric := coalesce((p_payload #>> '{payin,scheme}')::numeric, 0);
  v_total_payin numeric;
  v_tds numeric;
  v_payin_after_tds numeric;
  v_od_payout numeric;
  v_tp_payout numeric;
  v_gross_payout numeric;
  v_retention numeric;
  v_capacity numeric;
  v_unregistered boolean;
  v_chassis text;
  v_engine text;
  v_vehicle_reference text;
  v_registration_snapshot text;
begin
  v_registration := upper(regexp_replace(coalesce(p_payload #>> '{vehicle,registrationNumber}', ''), '[^A-Za-z0-9]', '', 'g'));
  v_unregistered := coalesce(p_payload #>> '{vehicle,registrationMode}', 'registered') = 'unregistered';
  v_chassis := upper(regexp_replace(coalesce(p_payload #>> '{vehicle,chassisNumber}', ''), '[^A-Za-z0-9]', '', 'g'));
  v_engine := upper(regexp_replace(coalesce(p_payload #>> '{vehicle,engineNumber}', ''), '[^A-Za-z0-9]', '', 'g'));
  v_vehicle_reference := case when v_unregistered then 'NEW-' || left(v_chassis, 20) else v_registration end;
  v_registration_snapshot := case when v_unregistered then 'REGISTRATION PENDING' else v_registration end;
  v_phone := public.normalize_indian_mobile(coalesce(p_payload #>> '{customer,phone}', ''));
  v_name := btrim(coalesce(p_payload #>> '{customer,name}', ''));
  v_selected_customer := nullif(p_payload #>> '{resolution,selectedCustomerId}', '')::uuid;
  v_transfer := coalesce((p_payload #>> '{resolution,confirmOwnershipTransfer}')::boolean, false);
  v_can_transfer := coalesce((p_payload #>> '{resolution,canTransferOwnership}')::boolean, false);

  if v_name = '' or v_phone !~ '^[6-9][0-9]{9}$' then
    raise exception 'Insured name and valid 10 digit phone are required.';
  end if;

  if not v_unregistered and v_registration = '' then
    raise exception 'Registration number is required for registered vehicles.';
  end if;

  if v_unregistered and (v_chassis = '' or v_engine = '') then
    raise exception 'Chassis number and engine number are required for unregistered vehicles.';
  end if;

  if v_selected_customer is not null then
    select id into v_customer_id from public.customers where id = v_selected_customer;
    if v_customer_id is null then raise exception 'Selected customer does not exist.'; end if;
    update public.customers set
      phone = v_phone,
      contact_name = v_name,
      address = coalesce(nullif(p_payload #>> '{customer,address}', ''), address),
      city = coalesce(nullif(p_payload #>> '{customer,city}', ''), city),
      district = coalesce(nullif(p_payload #>> '{customer,district}', ''), district),
      state = coalesce(nullif(p_payload #>> '{customer,state}', ''), state),
      pincode = coalesce(nullif(p_payload #>> '{customer,pincode}', ''), pincode),
      source = coalesce(nullif(p_payload #>> '{customer,source}', ''), source),
      updated_at = now()
    where id = v_customer_id;
  else
    insert into public.customers (
      customer_code, customer_type, contact_name, phone, email, address, city, district, state, pincode, country, source, status, created_by, updated_at
    ) values (
      'CUST-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS'),
      coalesce(nullif(p_payload #>> '{customer,type}', ''), 'individual'),
      v_name,
      v_phone,
      nullif(p_payload #>> '{customer,email}', ''),
      nullif(p_payload #>> '{customer,address}', ''),
      nullif(p_payload #>> '{customer,city}', ''),
      nullif(p_payload #>> '{customer,district}', ''),
      nullif(p_payload #>> '{customer,state}', ''),
      nullif(p_payload #>> '{customer,pincode}', ''),
      coalesce(nullif(p_payload #>> '{customer,country}', ''), 'India'),
      nullif(p_payload #>> '{customer,source}', ''),
      'active',
      nullif(p_payload #>> '{meta,requestedBy}', '')::uuid,
      now()
    ) returning id into v_customer_id;
  end if;

  if v_unregistered then
    select * into v_existing_vehicle
    from public.vehicles
    where upper(chassis_no) = v_chassis
    for update;
  else
    select * into v_existing_vehicle
    from public.vehicles
    where vehicle_no_normalized = v_registration
    for update;
  end if;

  if found then
    v_vehicle_id := v_existing_vehicle.id;
    if v_existing_vehicle.customer_id <> v_customer_id then
      if not v_transfer then
        raise exception 'OWNERSHIP_CONFLICT:%:%', v_existing_vehicle.customer_id, v_existing_vehicle.id;
      end if;
      if not v_can_transfer then
        raise exception 'Ownership transfer requires manager or administrator approval.';
      end if;
      insert into public.vehicle_ownership_history(vehicle_id, previous_customer_id, customer_id, change_reason, confirmed_by)
      values (v_vehicle_id, v_existing_vehicle.customer_id, v_customer_id, coalesce(nullif(p_payload #>> '{resolution,transferReason}', ''), 'Policy onboarding ownership confirmation'), nullif(p_payload #>> '{meta,requestedBy}', '')::uuid);
      update public.vehicles set customer_id = v_customer_id where id = v_vehicle_id;
    end if;

    update public.vehicles set
      vehicle_class_code = coalesce(nullif(p_payload #>> '{vehicle,classCode}', ''), vehicle_class_code),
      vehicle_class_description = coalesce(nullif(p_payload #>> '{vehicle,classDescription}', ''), vehicle_class_description),
      vehicle_category = coalesce(nullif(p_payload #>> '{vehicle,category}', ''), vehicle_category),
      vehicle_type = coalesce(nullif(p_payload #>> '{vehicle,classCode}', ''), vehicle_type),
      body_type = coalesce(nullif(p_payload #>> '{vehicle,bodyType}', ''), body_type),
      is_commercial = coalesce(nullif(p_payload #>> '{vehicle,isCommercial}', '')::boolean, is_commercial),
      make = coalesce(nullif(p_payload #>> '{vehicle,make}', ''), make),
      model = coalesce(nullif(p_payload #>> '{vehicle,model}', ''), model),
      fuel_type = coalesce(nullif(p_payload #>> '{vehicle,fuelType}', ''), fuel_type),
      color = coalesce(nullif(p_payload #>> '{vehicle,color}', ''), color),
      manufacture_date = coalesce(nullif(p_payload #>> '{vehicle,manufactureDate}', ''), manufacture_date),
      year = coalesce(nullif(p_payload #>> '{vehicle,manufacturingYear}', '')::integer, year),
      engine_capacity_cc = coalesce(nullif(p_payload #>> '{vehicle,engineCapacity}', '')::numeric, engine_capacity_cc),
      seating_capacity = coalesce(nullif(p_payload #>> '{vehicle,seatingCapacity}', '')::integer, seating_capacity),
      standing_capacity = coalesce(nullif(p_payload #>> '{vehicle,standingCapacity}', '')::integer, standing_capacity),
      sleeper_capacity = coalesce(nullif(p_payload #>> '{vehicle,sleeperCapacity}', '')::integer, sleeper_capacity),
      gvw_kg = coalesce(nullif(p_payload #>> '{vehicle,grossWeight}', '')::numeric, gvw_kg),
      unladen_weight_kg = coalesce(nullif(p_payload #>> '{vehicle,unladenWeight}', '')::numeric, unladen_weight_kg),
      wheel_base_mm = coalesce(nullif(p_payload #>> '{vehicle,wheelBase}', '')::numeric, wheel_base_mm),
      cylinders = coalesce(nullif(p_payload #>> '{vehicle,cylinders}', '')::integer, cylinders),
      chassis_no = coalesce(nullif(upper(p_payload #>> '{vehicle,chassisNumber}'), ''), chassis_no),
      engine_no = coalesce(nullif(upper(p_payload #>> '{vehicle,engineNumber}'), ''), engine_no),
      emission_norm = coalesce(nullif(p_payload #>> '{vehicle,normsType}', ''), emission_norm),
      registration_date = coalesce(nullif(p_payload #>> '{vehicle,registrationDate}', '')::date, registration_date),
      registration_status = coalesce(nullif(p_payload #>> '{vehicle,registrationStatus}', ''), registration_status),
      registration_status_as_on = coalesce(nullif(p_payload #>> '{vehicle,statusAsOn}', '')::date, registration_status_as_on),
      rto_name = coalesce(nullif(p_payload #>> '{vehicle,rtoName}', ''), rto_name),
      rto_state = coalesce(nullif(p_payload #>> '{vehicle,rtoState}', ''), rto_state),
      fitness_expiry_date = coalesce(nullif(p_payload #>> '{vehicle,fitnessExpiryDate}', '')::date, fitness_expiry_date),
      road_tax_expiry_date = coalesce(nullif(p_payload #>> '{vehicle,taxUpto}', '')::date, road_tax_expiry_date),
      puc_no = coalesce(nullif(p_payload #>> '{vehicle,pucNumber}', ''), puc_no),
      puc_expiry_date = coalesce(nullif(p_payload #>> '{vehicle,pucUpto}', '')::date, puc_expiry_date),
      permit_no = coalesce(nullif(p_payload #>> '{vehicle,permitNumber}', ''), permit_no),
      permit_type = coalesce(nullif(p_payload #>> '{vehicle,permitType}', ''), permit_type),
      permit_valid_from = coalesce(nullif(p_payload #>> '{vehicle,permitValidFrom}', '')::date, permit_valid_from),
      local_permit_expiry_date = coalesce(nullif(p_payload #>> '{vehicle,permitValidUpto}', '')::date, local_permit_expiry_date),
      national_permit_no = coalesce(nullif(p_payload #>> '{vehicle,nationalPermitNumber}', ''), national_permit_no),
      national_permit_expiry_date = coalesce(nullif(p_payload #>> '{vehicle,nationalPermitUpto}', '')::date, national_permit_expiry_date),
      financed = coalesce(nullif(p_payload #>> '{vehicle,financed}', '')::boolean, financed),
      financer_name = coalesce(nullif(p_payload #>> '{vehicle,financerName}', ''), financer_name),
      blacklist_status = coalesce(nullif(p_payload #>> '{vehicle,blacklistStatus}', ''), blacklist_status),
      authbridge_verified = coalesce((p_payload #>> '{authbridge,applied}')::boolean, authbridge_verified),
      authbridge_last_verified_at = coalesce(nullif(p_payload #>> '{authbridge,lookedUpAt}', '')::timestamptz, authbridge_last_verified_at),
      authbridge_transaction_id = coalesce(nullif(p_payload #>> '{authbridge,transactionId}', ''), authbridge_transaction_id),
      authbridge_provider_transaction_id = coalesce(nullif(p_payload #>> '{authbridge,providerTransactionId}', ''), authbridge_provider_transaction_id),
      updated_at = now()
    where id = v_vehicle_id;
  else
    insert into public.vehicles (
      customer_id, vehicle_no, vehicle_no_normalized, vehicle_type, vehicle_class_code, vehicle_class_description, vehicle_category, body_type, is_commercial,
      make, model, fuel_type, color, manufacture_date, year, engine_capacity_cc, seating_capacity, standing_capacity, sleeper_capacity, gvw_kg,
      unladen_weight_kg, wheel_base_mm, cylinders, chassis_no, engine_no, emission_norm, registration_date, registration_status,
      registration_status_as_on, rto_name, rto_state, fitness_expiry_date, road_tax_expiry_date, puc_no, puc_expiry_date,
      permit_no, permit_type, permit_valid_from, local_permit_expiry_date, national_permit_no, national_permit_expiry_date,
      financed, financer_name, blacklist_status, authbridge_verified, authbridge_last_verified_at, authbridge_transaction_id,
      authbridge_provider_transaction_id, updated_at
    ) values (
      v_customer_id, v_vehicle_reference, case when v_unregistered then null else v_registration end, p_payload #>> '{vehicle,classCode}', p_payload #>> '{vehicle,classCode}', p_payload #>> '{vehicle,classDescription}', p_payload #>> '{vehicle,category}', nullif(p_payload #>> '{vehicle,bodyType}', ''), nullif(p_payload #>> '{vehicle,isCommercial}', '')::boolean,
      nullif(p_payload #>> '{vehicle,make}', ''), nullif(p_payload #>> '{vehicle,model}', ''), nullif(p_payload #>> '{vehicle,fuelType}', ''), nullif(p_payload #>> '{vehicle,color}', ''), nullif(p_payload #>> '{vehicle,manufactureDate}', ''), nullif(p_payload #>> '{vehicle,manufacturingYear}', '')::integer,
      nullif(p_payload #>> '{vehicle,engineCapacity}', '')::numeric, nullif(p_payload #>> '{vehicle,seatingCapacity}', '')::integer, nullif(p_payload #>> '{vehicle,standingCapacity}', '')::integer, nullif(p_payload #>> '{vehicle,sleeperCapacity}', '')::integer, nullif(p_payload #>> '{vehicle,grossWeight}', '')::numeric,
      nullif(p_payload #>> '{vehicle,unladenWeight}', '')::numeric, nullif(p_payload #>> '{vehicle,wheelBase}', '')::numeric, nullif(p_payload #>> '{vehicle,cylinders}', '')::integer, nullif(upper(p_payload #>> '{vehicle,chassisNumber}'), ''), nullif(upper(p_payload #>> '{vehicle,engineNumber}'), ''), nullif(p_payload #>> '{vehicle,normsType}', ''),
      nullif(p_payload #>> '{vehicle,registrationDate}', '')::date, coalesce(nullif(p_payload #>> '{vehicle,registrationStatus}', ''), case when v_unregistered then 'registration_pending' end), nullif(p_payload #>> '{vehicle,statusAsOn}', '')::date, nullif(p_payload #>> '{vehicle,rtoName}', ''), nullif(p_payload #>> '{vehicle,rtoState}', ''), nullif(p_payload #>> '{vehicle,fitnessExpiryDate}', '')::date, nullif(p_payload #>> '{vehicle,taxUpto}', '')::date, nullif(p_payload #>> '{vehicle,pucNumber}', ''), nullif(p_payload #>> '{vehicle,pucUpto}', '')::date,
      nullif(p_payload #>> '{vehicle,permitNumber}', ''), nullif(p_payload #>> '{vehicle,permitType}', ''), nullif(p_payload #>> '{vehicle,permitValidFrom}', '')::date, nullif(p_payload #>> '{vehicle,permitValidUpto}', '')::date, nullif(p_payload #>> '{vehicle,nationalPermitNumber}', ''), nullif(p_payload #>> '{vehicle,nationalPermitUpto}', '')::date,
      nullif(p_payload #>> '{vehicle,financed}', '')::boolean, nullif(p_payload #>> '{vehicle,financerName}', ''), nullif(p_payload #>> '{vehicle,blacklistStatus}', ''), coalesce((p_payload #>> '{authbridge,applied}')::boolean, false), nullif(p_payload #>> '{authbridge,lookedUpAt}', '')::timestamptz, nullif(p_payload #>> '{authbridge,transactionId}', ''), nullif(p_payload #>> '{authbridge,providerTransactionId}', ''), now()
    ) returning id into v_vehicle_id;
  end if;

  v_policy_code := 'POL-' || to_char(clock_timestamp(), 'YYYYMMDDHH24MISSMS');
  insert into public.policies (
    policy_code, customer_id, vehicle_id, insurance_company_id, policy_no, policy_no_normalized, policy_type,
    insured_declared_value, start_date, end_date, issuance_date, business_line, intermediary_type, intermediary_code,
    lead_source, rm_name, status, remarks, calculation_version, created_by, updated_at
  ) values (
    v_policy_code, v_customer_id, v_vehicle_id, (p_payload #>> '{policy,insuranceCompanyId}')::uuid,
    upper(p_payload #>> '{policy,policyNumber}'), upper(regexp_replace(p_payload #>> '{policy,policyNumber}', '[^A-Za-z0-9]', '', 'g')),
    p_payload #>> '{policy,policyType}', nullif(p_payload #>> '{policy,idv}', '')::numeric,
    (p_payload #>> '{policy,validFrom}')::date, (p_payload #>> '{policy,validUpto}')::date,
    (p_payload #>> '{policy,issuanceDate}')::date, coalesce(nullif(p_payload #>> '{policy,businessLine}', ''), 'Motor'),
    nullif(p_payload #>> '{policy,intermediaryType}', ''), nullif(p_payload #>> '{policy,intermediaryCode}', ''),
    nullif(p_payload #>> '{policy,leadSource}', ''), nullif(p_payload #>> '{policy,rmName}', ''), 'active',
    nullif(p_payload #>> '{policy,remarks}', ''), 'cpa_in_tp_v2', nullif(p_payload #>> '{meta,requestedBy}', '')::uuid, now()
  ) returning id into v_policy_id;

  update public.vehicle_ownership_history set policy_id = v_policy_id where vehicle_id = v_vehicle_id and policy_id is null and confirmed_by = nullif(p_payload #>> '{meta,requestedBy}', '')::uuid;

  insert into public.policy_party_snapshots (
    policy_id, insured_name, phone, address, city, district, state, pincode, registration_number, vehicle_class,
    vehicle_category, make, model, fuel_type, manufacturing_year, capacity_value, chassis_no, engine_no, rto_name, rto_state
  ) values (
    v_policy_id, v_name, v_phone, nullif(p_payload #>> '{customer,address}', ''), nullif(p_payload #>> '{customer,city}', ''),
    nullif(p_payload #>> '{customer,district}', ''), nullif(p_payload #>> '{customer,state}', ''), nullif(p_payload #>> '{customer,pincode}', ''),
    v_registration_snapshot, nullif(p_payload #>> '{vehicle,classDescription}', ''), nullif(p_payload #>> '{vehicle,category}', ''),
    nullif(p_payload #>> '{vehicle,make}', ''), nullif(p_payload #>> '{vehicle,model}', ''), nullif(p_payload #>> '{vehicle,fuelType}', ''),
    nullif(p_payload #>> '{vehicle,manufacturingYear}', '')::integer, nullif(p_payload #>> '{vehicle,capacity}', ''),
    nullif(upper(p_payload #>> '{vehicle,chassisNumber}'), ''), nullif(upper(p_payload #>> '{vehicle,engineNumber}'), ''),
    nullif(p_payload #>> '{vehicle,rtoName}', ''), nullif(p_payload #>> '{vehicle,rtoState}', '')
  );

  v_net := v_od + v_tp + v_cpa;
  v_gst := case when p_payload #>> '{vehicle,classCode}' = 'GCV' then ((v_od + v_cpa) * 0.18) + (v_tp * 0.05) else v_net * 0.18 end;
  v_gross := v_net + v_gst;
  insert into public.policy_premium_details(policy_id, od_premium, tp_premium, cpa_opted, cpa_amount, net_premium, gst_amount, gross_premium, gst_rule, calculation_version)
  values (v_policy_id, v_od, v_tp, coalesce((p_payload #>> '{premium,cpaOpted}')::boolean, false), v_cpa, v_net, v_gst, v_gross,
    case when p_payload #>> '{vehicle,classCode}' = 'GCV' then '18% OD+CPA and 5% TP' else '18% Net' end, 'cpa_in_tp_v2');

  v_od_payin := v_od * coalesce((p_payload #>> '{payin,odPercent}')::numeric, 0) / 100;
  v_tp_payin := (v_tp + v_cpa) * coalesce((p_payload #>> '{payin,tpPercent}')::numeric, 0) / 100;
  v_total_payin := v_od_payin + v_tp_payin + v_scheme;
  v_tds := v_total_payin * 0.10;
  v_payin_after_tds := v_total_payin - v_tds;
  insert into public.policy_payin_details(policy_id, payout_basis, projected_od_percent, projected_od_amount, projected_tp_percent, projected_tp_amount, insurer_scheme_amount, total_projected_payin, tds_percent, tds_amount, payin_after_tds, calculation_version)
  values (v_policy_id, p_payload #>> '{payin,basis}', coalesce((p_payload #>> '{payin,odPercent}')::numeric, 0), v_od_payin, coalesce((p_payload #>> '{payin,tpPercent}')::numeric, 0), v_tp_payin, v_scheme, v_total_payin, 10, v_tds, v_payin_after_tds, 'cpa_in_tp_v2');

  insert into public.policy_payin_bills(policy_id, bill_number, billed_amount, bill_date, status, short_payout_amount)
  values (v_policy_id, nullif(p_payload #>> '{billing,billNumber}', ''), coalesce((p_payload #>> '{billing,billedAmount}')::numeric, 0), nullif(p_payload #>> '{billing,billDate}', '')::date, coalesce(nullif(p_payload #>> '{billing,status}', ''), 'Unbilled'), greatest(v_total_payin - coalesce((p_payload #>> '{billing,billedAmount}')::numeric, 0), 0));

  v_od_payout := v_od * coalesce((p_payload #>> '{payout,odPercent}')::numeric, 0) / 100;
  v_tp_payout := case when p_payload #>> '{payin,basis}' = 'OD' then 0 else (v_tp + v_cpa) * coalesce((p_payload #>> '{payout,tpPercent}')::numeric, 0) / 100 end;
  v_gross_payout := greatest(v_od_payout + v_tp_payout, 0);
  v_retention := v_payin_after_tds - v_gross_payout;
  insert into public.policy_intermediary_payouts(policy_id, intermediary_type, intermediary_code, retention_amount, od_payout_percent, od_payout_amount, tp_payout_percent, tp_payout_amount, gross_payout, status, payout_date, voucher_number, remarks, calculation_version)
  values (v_policy_id, nullif(p_payload #>> '{policy,intermediaryType}', ''), nullif(p_payload #>> '{policy,intermediaryCode}', ''), v_retention, coalesce((p_payload #>> '{payout,odPercent}')::numeric, 0), v_od_payout, coalesce((p_payload #>> '{payout,tpPercent}')::numeric, 0), v_tp_payout, v_gross_payout, coalesce(nullif(p_payload #>> '{payout,status}', ''), 'Pending'), nullif(p_payload #>> '{payout,date}', '')::date, nullif(p_payload #>> '{payout,voucherNumber}', ''), nullif(p_payload #>> '{policy,remarks}', ''), 'cpa_in_tp_v2');

  if coalesce((p_payload #>> '{authbridge,applied}')::boolean, false) then
    insert into public.vehicle_rc_verifications(vehicle_id, policy_id, registration_number, gateway_transaction_id, provider_transaction_id, lookup_status, looked_up_at, applied_to_form, applied_at, requested_by)
    values (v_vehicle_id, v_policy_id, v_registration, nullif(p_payload #>> '{authbridge,transactionId}', ''), nullif(p_payload #>> '{authbridge,providerTransactionId}', ''), 'success', nullif(p_payload #>> '{authbridge,lookedUpAt}', '')::timestamptz, true, now(), nullif(p_payload #>> '{meta,requestedBy}', '')::uuid);
  end if;

  return jsonb_build_object('ok', true, 'policyId', v_policy_id, 'policyCode', v_policy_code, 'customerId', v_customer_id, 'vehicleId', v_vehicle_id, 'status', 'active');
end;
$function$
;

-- Real production function: onboard_motor_policy
CREATE OR REPLACE FUNCTION public.onboard_motor_policy(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_actor uuid;
  v_actor_role text;
  v_access text;
  v_payload jsonb := coalesce(p_payload, '{}'::jsonb);
  v_is_service_role boolean := coalesce(
    auth.jwt() ->> 'role',
    current_setting('request.jwt.claim.role', true),
    ''
  ) = 'service_role';
  v_can_transfer boolean := false;
begin
  if not v_is_service_role then
    raise exception 'Policy onboarding is available only through the trusted server workflow.';
  end if;

  begin
    v_actor := nullif(v_payload #>> '{meta,requestedBy}', '')::uuid;
  exception when invalid_text_representation then
    raise exception 'A valid requestedBy profile is required for trusted policy onboarding.';
  end;

  if v_actor is null then
    raise exception 'A requestedBy profile is required for trusted policy onboarding.';
  end if;

  select profile.role::text
    into v_actor_role
  from public.profiles as profile
  where profile.id = v_actor
    and profile.is_active;

  if v_actor_role is null then
    raise exception 'Active portal profile is required for policy onboarding.';
  end if;

  v_access := public._effective_privileged_rpc_access(v_actor, 'create_policies');
  if v_access not in ('edit', 'approve') then
    -- Preserve the supported legacy permission path used by requirePolicyCreator().
    v_access := public._effective_privileged_rpc_access(v_actor, 'view_policies');
  end if;
  if v_access not in ('edit', 'approve') then
    raise exception 'Profile is not authorized to create policies.';
  end if;

  v_can_transfer := v_actor_role in ('manager', 'admin', 'super_admin', 'it_super_user','it_user');

  v_payload := v_payload || jsonb_build_object(
    'meta', coalesce(v_payload -> 'meta', '{}'::jsonb) || jsonb_build_object(
      'requestedBy', v_actor::text,
      'requestedRole', v_actor_role
    )
  );
  v_payload := v_payload || jsonb_build_object(
    'resolution', coalesce(v_payload -> 'resolution', '{}'::jsonb) || jsonb_build_object(
      'canTransferOwnership', v_can_transfer
    )
  );

  return public._onboard_motor_policy_unchecked(v_payload);
end;
$function$
;

-- Real production function: apply_motor_flat_partner_payout_v1
CREATE OR REPLACE FUNCTION public.apply_motor_flat_partner_payout_v1(p_policy_id uuid, p_payload jsonb)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_basis text := upper(coalesce(p_payload #>> '{payin,basis}', ''));
  v_flat_amount numeric := greatest(0, coalesce(nullif(p_payload #>> '{payout,flatAmount}', '')::numeric, 0));
  v_payin_after_tds numeric := 0;
  v_payout_id uuid;
begin
  select coalesce(payin_after_tds, 0)
    into v_payin_after_tds
  from public.policy_payin_details
  where policy_id = p_policy_id;

  select id
    into v_payout_id
  from public.policy_intermediary_payouts
  where policy_id = p_policy_id
  order by created_at desc
  limit 1;

  if v_payout_id is null then
    return;
  end if;

  if v_basis = 'FLAT' then
    update public.policy_intermediary_payouts
    set
      payout_basis = 'FIXED_AMOUNT',
      partner_payout_percent = null,
      partner_payout_amount = v_flat_amount,
      od_payout_percent = 0,
      tp_payout_percent = 0,
      od_payout_amount = 0,
      tp_payout_amount = 0,
      gross_payout = v_flat_amount,
      retention_amount = v_payin_after_tds - v_flat_amount,
      calculation_version = 'motor_flat_payout_v1',
      updated_at = now()
    where id = v_payout_id;
  else
    update public.policy_intermediary_payouts
    set
      payout_basis = null,
      partner_payout_percent = null,
      partner_payout_amount = null,
      updated_at = now()
    where id = v_payout_id
      and payout_basis = 'FIXED_AMOUNT';
  end if;
end;
$function$
;

-- Real production function: onboard_motor_policy_commercial_status_v2
CREATE OR REPLACE FUNCTION public.onboard_motor_policy_commercial_status_v2(p_payload jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_result jsonb;
  v_policy_id uuid;
  v_payin_provided boolean := coalesce((p_payload #>> '{payin,provided}')::boolean, false);
  v_payout_provided boolean := coalesce((p_payload #>> '{payout,provided}')::boolean, false);
begin
  v_result := public.onboard_motor_policy(p_payload);
  v_policy_id := nullif(v_result ->> 'policyId', '')::uuid;

  if v_policy_id is null then
    raise exception 'Motor policy onboarding did not return a policy id.';
  end if;

  perform public.apply_motor_flat_partner_payout_v1(v_policy_id, p_payload);

  update public.policy_payin_details
  set
    commercial_status = case when v_payin_provided then 'entered' else 'needs_review' end,
    commercial_reviewed_at = null,
    commercial_reviewed_by = null,
    updated_at = now()
  where policy_id = v_policy_id;

  update public.policy_intermediary_payouts
  set
    commercial_status = case when v_payout_provided then 'entered' else 'needs_review' end,
    commercial_reviewed_at = null,
    commercial_reviewed_by = null,
    updated_at = now()
  where id = (
    select id
    from public.policy_intermediary_payouts
    where policy_id = v_policy_id
    order by created_at desc
    limit 1
  );

  return v_result;
end;
$function$
;
