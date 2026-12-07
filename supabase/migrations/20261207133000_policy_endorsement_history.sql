-- Additive, service-only endorsement history. No production data backfill.
begin;
create table public.policy_endorsements (
 id uuid primary key default gen_random_uuid(),
 policy_id uuid not null references public.policies(id) on delete restrict,
 intake_id uuid not null unique references public.policy_intake_requests(id) on delete restrict,
 source_document_id uuid not null unique references public.policy_intake_documents(id) on delete restrict,
 document_id uuid not null unique references public.policy_documents(id) on delete restrict,
 original_document_id uuid not null references public.policy_documents(id) on delete restrict,
 original_file_name text not null,
 file_name text not null,
 before_details jsonb not null,
 after_details jsonb not null,
 processed_by uuid not null references public.profiles(id) on delete restrict,
 created_at timestamptz not null default now()
);
create table public.policy_endorsement_numbers (
 normalized_number text primary key,
 policy_id uuid not null references public.policies(id) on delete restrict
);
alter table public.policy_endorsement_numbers enable row level security;
revoke all on public.policy_endorsement_numbers from public,anon,authenticated,service_role;
grant select,insert on public.policy_endorsement_numbers to service_role;
create function public.guard_endorsement_policy_number_v1() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if nullif(new.policy_no_normalized,'') is not null then
 perform pg_advisory_xact_lock(hashtextextended(new.policy_no_normalized,812));
 if exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=new.policy_no_normalized and a.policy_id<>new.id) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 end if;
 return new;
end;$$;
revoke all on function public.guard_endorsement_policy_number_v1() from public,anon,authenticated;
create trigger guard_endorsement_policy_number before insert or update of policy_no_normalized on public.policies for each row execute function public.guard_endorsement_policy_number_v1();
-- Route verified AI candidates with historical policy numbers to Duplicate.
create function public.guard_ai_endorsement_alias_v1() returns trigger
language plpgsql security definer set search_path='' as $$
declare v_number text;
begin
 if new.state<>'verified' then return new; end if;
 select public.ai_intake_normalized_policy_no_v1(i.ocr_fields,d.draft_payload)
 into v_number from public.policy_intake_requests i
 left join public.policy_intake_onboarding_drafts d on d.intake_id=i.id
 where i.id=new.intake_id and i.final_policy_id is null;
 if nullif(v_number,'') is null then return new; end if;
 perform pg_advisory_xact_lock(hashtextextended(v_number,812));
 if exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_number) then
   new.state:='duplicate';
   new.exception_codes:=array['duplicate_policy']::text[];
   new.last_error_code:=null;
   new.retry_after:=now();
   new.processed_at:=now();
 end if;
 return new;
end;$$;
revoke all on function public.guard_ai_endorsement_alias_v1() from public,anon,authenticated;
create trigger guard_ai_endorsement_alias before insert or update of state on public.policy_intake_ai_processing_queue
for each row execute function public.guard_ai_endorsement_alias_v1();
create index policy_endorsements_policy_idx on public.policy_endorsements(policy_id,created_at,id);
alter table public.policy_endorsements enable row level security;
revoke all on public.policy_endorsements from public,anon,authenticated,service_role;
grant select,insert on public.policy_endorsements to service_role;

-- Policy-local insured identity; never modify the shared customer master.
create table public.policy_endorsed_customer_details (
 policy_id uuid primary key references public.policies(id) on delete restrict,
 customer_id uuid not null references public.customers(id) on delete restrict,
 insured_name text not null check (length(btrim(insured_name)) between 1 and 250),
 insured_address text check (length(insured_address)<=2000),
 updated_by uuid not null references public.profiles(id),
 updated_at timestamptz not null default now()
);
alter table public.policy_endorsed_customer_details enable row level security;
revoke all on public.policy_endorsed_customer_details from public,anon,authenticated,service_role;
grant select,insert,update on public.policy_endorsed_customer_details to service_role;

-- Invoker RPC for Customer: existing policies RLS is the authorization boundary.
-- No table write grant; the nested policy query also enforces current customer linkage.
grant select(policy_id,customer_id,insured_name,insured_address) on public.policy_endorsed_customer_details to authenticated;
create policy endorsed_customer_policy_read on public.policy_endorsed_customer_details for select to authenticated
using (exists(select 1 from public.policies p where p.id=policy_endorsed_customer_details.policy_id and p.customer_id=policy_endorsed_customer_details.customer_id));

create function public.customer_endorsed_insured_details_v1(p_policy_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('insured_name',e.insured_name,'insured_address',e.insured_address)
 from public.policy_endorsed_customer_details e where e.policy_id=p_policy_id;
$$;
revoke all on function public.customer_endorsed_insured_details_v1(uuid) from public,anon;
grant execute on function public.customer_endorsed_insured_details_v1(uuid) to authenticated;

-- Partner scope is checked using the same canonical detail RPC, not service credentials.
create function public.partner_endorsed_insured_details_v1(p_policy_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or public.partner_app_policy_in_scope(p_policy_id) is not true then
  raise exception 'Policy detail is unavailable' using errcode='42501';
 end if;
 return (select jsonb_build_object('insured_name',e.insured_name,'insured_address',e.insured_address)
 from public.policy_endorsed_customer_details e join public.policies p on p.id=e.policy_id and p.customer_id=e.customer_id where e.policy_id=p_policy_id);
end;$$;
revoke all on function public.partner_endorsed_insured_details_v1(uuid) from public,anon;
grant execute on function public.partner_endorsed_insured_details_v1(uuid) to authenticated;

-- Service-only policy-local correction. Caller holds the policy row lock.
create function public.save_endorsed_customer_details_v1(p_policy_id uuid,p_customer_id uuid,p_name text,p_address text,p_actor uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if not exists(select 1 from public.policies p where p.id=p_policy_id and p.customer_id=p_customer_id for update) then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
 insert into public.policy_endorsed_customer_details(policy_id,customer_id,insured_name,insured_address,updated_by)
 values(p_policy_id,p_customer_id,btrim(p_name),nullif(btrim(p_address),''),p_actor)
 on conflict(policy_id) do update set customer_id=excluded.customer_id,insured_name=excluded.insured_name,insured_address=excluded.insured_address,updated_by=excluded.updated_by,updated_at=now();
end;$$;
revoke all on function public.save_endorsed_customer_details_v1(uuid,uuid,text,text,uuid) from public,anon,authenticated;
grant execute on function public.save_endorsed_customer_details_v1(uuid,uuid,text,text,uuid) to service_role;

-- Policy-specific vehicle details preserve the shared physical vehicle identity.
create table public.policy_endorsed_vehicle_details (
 policy_id uuid primary key references public.policies(id) on delete restrict,
 vehicle_id uuid not null references public.vehicles(id) on delete restrict,
 registration text not null check(length(btrim(registration)) between 1 and 30),
 chassis text not null check(length(btrim(chassis)) between 1 and 80),
 engine text not null check(length(btrim(engine)) between 1 and 80),
 updated_by uuid not null references public.profiles(id),
 updated_at timestamptz not null default now()
);
alter table public.policy_endorsed_vehicle_details enable row level security;
revoke all on public.policy_endorsed_vehicle_details from public,anon,authenticated,service_role;
grant select,insert,update on public.policy_endorsed_vehicle_details to service_role;
create function public.save_endorsed_vehicle_details_v1(p_policy_id uuid,p_vehicle_id uuid,p_registration text,p_chassis text,p_engine text,p_actor uuid)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if not exists(select 1 from public.policies p where p.id=p_policy_id and p.vehicle_id=p_vehicle_id for update) then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
 if coalesce(upper(regexp_replace(p_registration,'[^A-Za-z0-9]','','g')),'')='' or coalesce(upper(regexp_replace(p_chassis,'[^A-Za-z0-9]','','g')),'')='' or coalesce(upper(regexp_replace(p_engine,'[^A-Za-z0-9]','','g')),'')='' then raise exception 'ENDORSEMENT_VEHICLE_IDENTITY_REQUIRED'; end if;
 if exists(select 1 from public.vehicles x where x.id<>p_vehicle_id and (
 x.vehicle_no_normalized=upper(regexp_replace(p_registration,'[^A-Za-z0-9]','','g'))
 or upper(regexp_replace(coalesce(x.chassis_no,''),'[^A-Za-z0-9]','','g'))=upper(regexp_replace(p_chassis,'[^A-Za-z0-9]','','g'))
 or upper(regexp_replace(coalesce(x.engine_no,''),'[^A-Za-z0-9]','','g'))=upper(regexp_replace(p_engine,'[^A-Za-z0-9]','','g')))) then raise exception 'ENDORSEMENT_VEHICLE_IDENTITY_CONFLICT'; end if;
 insert into public.policy_endorsed_vehicle_details(policy_id,vehicle_id,registration,chassis,engine,updated_by)
 values(p_policy_id,p_vehicle_id,upper(btrim(p_registration)),upper(btrim(p_chassis)),upper(btrim(p_engine)),p_actor)
 on conflict(policy_id) do update set vehicle_id=excluded.vehicle_id,registration=excluded.registration,chassis=excluded.chassis,engine=excluded.engine,updated_by=excluded.updated_by,updated_at=now();
end;$$;
revoke all on function public.save_endorsed_vehicle_details_v1(uuid,uuid,text,text,text,uuid) from public,anon,authenticated;
grant execute on function public.save_endorsed_vehicle_details_v1(uuid,uuid,text,text,text,uuid) to service_role;

grant select(policy_id,vehicle_id,registration,chassis,engine) on public.policy_endorsed_vehicle_details to authenticated;
create policy endorsed_vehicle_policy_read on public.policy_endorsed_vehicle_details for select to authenticated
using (exists(select 1 from public.policies p where p.id=policy_endorsed_vehicle_details.policy_id and p.vehicle_id=policy_endorsed_vehicle_details.vehicle_id));
create function public.customer_endorsed_vehicle_details_v1(p_policy_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('registration',e.registration,'chassis',e.chassis,'engine',e.engine)
 from public.policy_endorsed_vehicle_details e where e.policy_id=p_policy_id;
$$;
revoke all on function public.customer_endorsed_vehicle_details_v1(uuid) from public,anon;
grant execute on function public.customer_endorsed_vehicle_details_v1(uuid) to authenticated;
create function public.partner_endorsed_vehicle_details_v1(p_policy_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or public.partner_app_policy_in_scope(p_policy_id) is not true then raise exception 'Policy detail is unavailable' using errcode='42501'; end if;
 return (select jsonb_build_object('registration',e.registration,'chassis',e.chassis,'engine',e.engine)
 from public.policy_endorsed_vehicle_details e join public.policies p on p.id=e.policy_id and p.vehicle_id=e.vehicle_id where e.policy_id=p_policy_id);
end;$$;
revoke all on function public.partner_endorsed_vehicle_details_v1(uuid) from public,anon;
grant execute on function public.partner_endorsed_vehicle_details_v1(uuid) to authenticated;

-- Settled endorsements use separate signed adjustments, never rewrite posted cash.
create table public.policy_endorsement_financial_adjustments (
 id uuid primary key default gen_random_uuid(),
 endorsement_id uuid not null unique references public.policy_endorsements(id) on delete restrict,
 policy_id uuid not null references public.policies(id) on delete restrict,
 premium_delta numeric(14,2) not null,
 payin_delta numeric(14,2) not null,
 payout_delta numeric(14,2) not null,
 reason text not null check(length(btrim(reason)) between 5 and 2000),
 status text not null default 'Pending review' check(status in ('Pending review','Approved','Rejected')),
 requested_by uuid not null references public.profiles(id),
 requested_at timestamptz not null default now(),
 reviewed_by uuid references public.profiles(id),
 reviewed_at timestamptz,
 review_note text,
 check(premium_delta<>0 or payin_delta<>0 or payout_delta<>0)
);
alter table public.policy_endorsement_financial_adjustments enable row level security;
revoke all on public.policy_endorsement_financial_adjustments from public,anon,authenticated,service_role;
grant select,insert,update on public.policy_endorsement_financial_adjustments to service_role;
create index policy_endorsement_financial_review_idx on public.policy_endorsement_financial_adjustments(status,requested_at);
create function public.review_endorsement_financial_adjustment_v1(p_id uuid,p_actor uuid,p_approve boolean,p_note text)
returns void language plpgsql security invoker set search_path='' as $$
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_approve is null or length(btrim(coalesce(p_note,''))) not between 5 and 2000 then raise exception 'ENDORSEMENT_ADJUSTMENT_REVIEW_NOTE_REQUIRED'; end if;
 if not exists(select 1 from public.profiles where id=p_actor and role::text in ('accounts','admin','super_admin','it_super_user') and coalesce(is_active,true)) then raise exception 'ENDORSEMENT_ADJUSTMENT_REVIEW_FORBIDDEN'; end if;
 update public.policy_endorsement_financial_adjustments set status=case when p_approve then 'Approved' else 'Rejected' end,reviewed_by=p_actor,reviewed_at=now(),review_note=btrim(p_note)
 where id=p_id and status='Pending review' and requested_by<>p_actor;
 if not found then raise exception 'ENDORSEMENT_ADJUSTMENT_REVIEW_UNAVAILABLE'; end if;
end;$$;
revoke all on function public.review_endorsement_financial_adjustment_v1(uuid,uuid,boolean,text) from public,anon,authenticated;
grant execute on function public.review_endorsement_financial_adjustment_v1(uuid,uuid,boolean,text) to service_role;

-- Separate posted subledger for premium and partner differences. Insurer differences
-- also enter the existing receivable ledger. No cash movement is implied.
alter table public.policy_endorsement_financial_adjustments
 drop constraint policy_endorsement_financial_adjustments_status_check,
 add constraint policy_endorsement_financial_adjustments_status_check check(status in ('Pending review','Approved','Rejected','Posted')),
 add column posted_by uuid references public.profiles(id),
 add column posted_at timestamptz,
 add column posting_date date,
 add column posting_reference text;
create unique index endorsement_adjustment_posting_reference_uidx on public.policy_endorsement_financial_adjustments(upper(posting_reference)) where posting_reference is not null;
create table public.policy_endorsement_adjustment_entries (
 adjustment_id uuid not null references public.policy_endorsement_financial_adjustments(id) on delete restrict,
 component text not null check(component in ('Premium','Insurer pay-in','Partner payout')),
 amount numeric(14,2) not null check(amount<>0),
 entry_date date not null,
 document_reference text not null,
 receivable_entry_id uuid unique references public.accounts_receivable_entries(id) on delete restrict,
 primary key(adjustment_id,component),
 check((component='Insurer pay-in')=(receivable_entry_id is not null))
);
alter table public.policy_endorsement_adjustment_entries enable row level security;
revoke all on public.policy_endorsement_adjustment_entries from public,anon,authenticated,service_role;
grant select,insert on public.policy_endorsement_adjustment_entries to service_role;
-- Settlement of signed partner adjustments is separate from original payable allocations.
create table public.policy_endorsement_partner_settlements (
 adjustment_id uuid primary key references public.policy_endorsement_financial_adjustments(id) on delete restrict,
 intermediary_code text not null,
 amount numeric(14,2) not null check(amount<>0),
 settlement_date date not null,
 settlement_reference text not null,
 settled_by uuid not null references public.profiles(id),
 created_at timestamptz not null default now()
);
create unique index endorsement_partner_settlement_ref_uidx on public.policy_endorsement_partner_settlements(upper(intermediary_code),upper(settlement_reference));
alter table public.policy_endorsement_partner_settlements enable row level security;
revoke all on public.policy_endorsement_partner_settlements from public,anon,authenticated,service_role;
grant select,insert on public.policy_endorsement_partner_settlements to service_role;
alter table public.policy_endorsement_financial_adjustments add column partner_code text;
create function public.settle_endorsement_partner_adjustment_v1(p_id uuid,p_actor uuid,p_date date,p_reference text)
returns void language plpgsql security invoker set search_path='' as $$
declare a public.policy_endorsement_financial_adjustments%rowtype; v_ref text:=btrim(coalesce(p_reference,''));
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if not exists(select 1 from public.profiles where id=p_actor and role::text in ('accounts','admin','super_admin','it_super_user') and coalesce(is_active,true)) then raise exception 'ENDORSEMENT_ADJUSTMENT_POST_FORBIDDEN'; end if;
 select * into a from public.policy_endorsement_financial_adjustments where id=p_id for update;
 if not found or a.status<>'Posted' or a.payout_delta=0 or a.requested_by=p_actor or nullif(a.partner_code,'') is null then raise exception 'ENDORSEMENT_PARTNER_SETTLEMENT_UNAVAILABLE'; end if;
 if p_date is null or p_date<a.posting_date or p_date>current_date or length(v_ref) not between 3 and 120 then raise exception 'ENDORSEMENT_ADJUSTMENT_POST_INPUT'; end if;
 perform 1 from public.accounting_periods where p_date between period_start and period_end for update;
 if not found or exists(select 1 from public.accounting_periods where p_date between period_start and period_end and status not in ('Open','Reopened')) then raise exception 'ENDORSEMENT_ADJUSTMENT_PERIOD_NOT_OPEN'; end if;
 insert into public.policy_endorsement_partner_settlements(adjustment_id,intermediary_code,amount,settlement_date,settlement_reference,settled_by)
 values(a.id,a.partner_code,a.payout_delta,p_date,v_ref,p_actor);
end;$$;
revoke all on function public.settle_endorsement_partner_adjustment_v1(uuid,uuid,date,text) from public,anon,authenticated;
grant execute on function public.settle_endorsement_partner_adjustment_v1(uuid,uuid,date,text) to service_role;

create function public.post_endorsement_financial_adjustment_v1(p_id uuid,p_actor uuid,p_date date,p_reference text)
returns void language plpgsql security invoker set search_path='' as $$
declare a public.policy_endorsement_financial_adjustments%rowtype; v_insurer uuid; v_partner text; v_receivable uuid; v_ref text:=btrim(coalesce(p_reference,''));
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if not exists(select 1 from public.profiles where id=p_actor and role::text in ('accounts','admin','super_admin','it_super_user') and coalesce(is_active,true)) then raise exception 'ENDORSEMENT_ADJUSTMENT_POST_FORBIDDEN'; end if;
 if p_date is null or p_date>current_date or length(v_ref) not between 3 and 120 then raise exception 'ENDORSEMENT_ADJUSTMENT_POST_INPUT'; end if;
 select * into a from public.policy_endorsement_financial_adjustments where id=p_id for update;
 if not found or a.status<>'Approved' or a.requested_by=p_actor then raise exception 'ENDORSEMENT_ADJUSTMENT_POST_UNAVAILABLE'; end if;
 -- Lock period rows against concurrent closing; require an explicitly open period.
 perform 1 from public.accounting_periods where p_date between period_start and period_end for update;
 if not found or exists(select 1 from public.accounting_periods where p_date between period_start and period_end and status not in ('Open','Reopened')) then raise exception 'ENDORSEMENT_ADJUSTMENT_PERIOD_NOT_OPEN'; end if;
 select insurance_company_id,intermediary_code into v_insurer,v_partner from public.policies where id=a.policy_id;
 if a.payout_delta<>0 and nullif(btrim(v_partner),'') is null then raise exception 'ENDORSEMENT_ADJUSTMENT_PARTNER_MISSING'; end if;
 if v_insurer is null then raise exception 'ENDORSEMENT_ADJUSTMENT_INSURER_MISSING'; end if;
 if a.payin_delta<>0 then
   insert into public.accounts_receivable_entries(insurer_id,entry_date,entry_type,document_reference,debit_amount,credit_amount,description,created_by)
   values(v_insurer,p_date,case when a.payin_delta>0 then 'Debit Note' else 'Credit Note' end,v_ref,greatest(a.payin_delta,0),greatest(-a.payin_delta,0),'Policy endorsement adjustment '||a.id::text,p_actor) returning id into v_receivable;
 end if;
 insert into public.policy_endorsement_adjustment_entries(adjustment_id,component,amount,entry_date,document_reference,receivable_entry_id)
 select a.id,x.component,x.amount,p_date,v_ref,case when x.component='Insurer pay-in' then v_receivable else null end
 from (values ('Premium',a.premium_delta),('Insurer pay-in',a.payin_delta),('Partner payout',a.payout_delta)) x(component,amount) where x.amount<>0;
 update public.policy_endorsement_financial_adjustments set status='Posted',posted_by=p_actor,posted_at=now(),posting_date=p_date,posting_reference=v_ref,partner_code=v_partner where id=a.id;
end;$$;
revoke all on function public.post_endorsement_financial_adjustment_v1(uuid,uuid,date,text) from public,anon,authenticated;
grant execute on function public.post_endorsement_financial_adjustment_v1(uuid,uuid,date,text) to service_role;

create function public.policy_endorsement_snapshot_v1(p_policy_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object(
 'policy',to_jsonb(p),
 'customer',jsonb_build_object('contact_name',coalesce(ec.insured_name,c.contact_name),'company_name',c.company_name,'phone',c.phone,'email',c.email,'address',case when ec.policy_id is not null then ec.insured_address else c.address end,'customer_type',c.customer_type),
 'vehicle',to_jsonb(v)||case when ev.policy_id is null then '{}'::jsonb else jsonb_build_object('vehicle_no',ev.registration,'chassis_no',ev.chassis,'engine_no',ev.engine) end,
 'premium',(select to_jsonb(x) from public.policy_premium_details x where x.policy_id=p.id),
 'payin',(select to_jsonb(x) from public.policy_payin_details x where x.policy_id=p.id),
 'payout',(select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at,x.id),'[]'::jsonb) from public.policy_intermediary_payouts x where x.policy_id=p.id))
 from public.policies p join public.customers c on c.id=p.customer_id
 left join public.vehicles v on v.id=p.vehicle_id
 left join public.policy_endorsed_customer_details ec on ec.policy_id=p.id and ec.customer_id=p.customer_id
 left join public.policy_endorsed_vehicle_details ev on ev.policy_id=p.id and ev.vehicle_id=p.vehicle_id where p.id=p_policy_id;
$$;
revoke all on function public.policy_endorsement_snapshot_v1(uuid) from public,anon,authenticated;
grant execute on function public.policy_endorsement_snapshot_v1(uuid) to service_role;

-- Block legacy copy replacement/removal once a document is part of the history.
create function public.protect_endorsed_policy_document_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.policy_endorsements e where e.original_document_id=old.id or e.document_id=old.id) then
   raise exception 'ENDORSEMENT_DOCUMENT_IMMUTABLE';
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end;$$;
revoke all on function public.protect_endorsed_policy_document_v1() from public,anon,authenticated;
grant execute on function public.protect_endorsed_policy_document_v1() to service_role;
create trigger protect_endorsed_policy_document before update or delete on public.policy_documents
for each row execute function public.protect_endorsed_policy_document_v1();

-- Protect object metadata as well as document references. Verify Storage API behavior in isolation.
create function public.protect_endorsement_storage_object_v1()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if exists(select 1 from public.policy_endorsements e
 join public.policy_documents pd on pd.id in (e.original_document_id,e.document_id)
 where pd.storage_bucket=old.bucket_id and pd.storage_path=old.name) then
   raise exception 'ENDORSEMENT_STORAGE_IMMUTABLE';
 end if;
 if tg_op='DELETE' then return old; end if;
 return new;
end;$$;
revoke all on function public.protect_endorsement_storage_object_v1() from public,anon,authenticated;
create trigger protect_endorsement_storage_object before update or delete on storage.objects
for each row execute function public.protect_endorsement_storage_object_v1();

-- Service-side authorization precedes this RPC. Lock policy, source and original
-- document, then preserve the before/after states in the same transaction.
create function public.save_policy_endorsement_v1(
 p_policy_id uuid,p_intake_id uuid,p_document_id uuid,p_expected_revision timestamptz,
 p_requester uuid,p_payload jsonb,p_approval_id uuid default null
) returns jsonb language plpgsql security invoker set search_path='' as $$
declare
 p public.policies%rowtype;
 i public.policy_intake_requests%rowtype;
 d public.policy_intake_documents%rowtype;
 original public.policy_documents%rowtype;
 v_before jsonb; v_after jsonb; v_result jsonb; v_copy uuid;
 v_number text; v_input_number text; v_registration text; v_chassis text;
 v_financial_changed boolean;
 v_settled boolean; v_endorsement_id uuid; v_adjustment jsonb:=p_payload #> '{endorsement,adjustment}';
 v_premium_delta numeric(14,2); v_payin_delta numeric(14,2); v_payout_delta numeric(14,2);
 v_vehicle public.vehicles%rowtype;
 v_customer public.customers%rowtype;
 v_master jsonb:=p_payload #> '{endorsement,master}';
begin
 if current_user <> 'service_role' then raise exception 'SERVICE_ROLE_REQUIRED'; end if;
 if p_requester is null or p_payload is null then raise exception 'ENDORSEMENT_INPUT_REQUIRED'; end if;
 select * into p from public.policies where id=p_policy_id for update;
 if not found or p.business_line is distinct from 'Motor' or p.updated_at is distinct from p_expected_revision then raise exception 'ENDORSEMENT_POLICY_CHANGED'; end if;
 select * into i from public.policy_intake_requests where id=p_intake_id for update;
 if not found or i.policy_type is distinct from 'motor' or i.final_policy_id is not null
 or i.status not in ('processing','ready_for_review','in_review','needs_attention')
 or (i.assigned_to_profile_id is not null and i.assigned_to_profile_id<>p_requester) then raise exception 'ENDORSEMENT_INTAKE_UNAVAILABLE'; end if;
 select * into d from public.policy_intake_documents where id=p_document_id and intake_id=i.id and is_current for update;
 if not found or d.storage_path is distinct from i.storage_path or d.storage_bucket is distinct from i.storage_bucket then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 -- Only already-held AI duplicates/review cases; never compete with an active
 -- automatic booking claim or a verified queue candidate.
 if exists(select 1 from public.policy_intake_ai_auto_booking_attempts a where a.intake_id=i.id)
 or exists(select 1 from public.policy_intake_ai_processing_queue q where q.intake_id=i.id and q.state not in ('duplicate','exception','unsupported','failed')) then raise exception 'ENDORSEMENT_AI_RECONCILIATION_REQUIRED'; end if;
 select * into v_vehicle from public.vehicles where id=p.vehicle_id for update;
 if not found then raise exception 'ENDORSEMENT_VEHICLE_REQUIRED'; end if;
 select * into v_customer from public.customers where id=p.customer_id for update;
 if not found or v_customer.updated_at is distinct from (p_payload #>> '{endorsement,customerRevision}')::timestamptz or v_vehicle.updated_at is distinct from (p_payload #>> '{endorsement,vehicleRevision}')::timestamptz or p_payload #>> '{endorsement,confirmed}' is distinct from 'true' then raise exception 'ENDORSEMENT_MASTER_CHANGED'; end if;
 if v_master is null or length(coalesce(v_master->>'name','')) not between 1 and 250 or length(coalesce(v_master->>'address',''))>2000 or length(coalesce(v_master->>'registration',''))>30 or length(coalesce(v_master->>'chassis',''))>80 or length(coalesce(v_master->>'engine',''))>80 then raise exception 'ENDORSEMENT_MASTER_INVALID'; end if;
 select upper(regexp_replace(coalesce(f->>'value',''),'[^A-Za-z0-9]','','g')) into v_input_number
 from jsonb_array_elements(coalesce(to_jsonb(i.ocr_fields),'[]'::jsonb)) f where f->>'key'='policy_number' limit 1;
 select upper(regexp_replace(coalesce(f->>'value',''),'[^A-Za-z0-9]','','g')) into v_registration
 from jsonb_array_elements(coalesce(to_jsonb(i.ocr_fields),'[]'::jsonb)) f where f->>'key'='vehicle_registration_number' limit 1;
 select upper(regexp_replace(coalesce(f->>'value',''),'[^A-Za-z0-9]','','g')) into v_chassis
 from jsonb_array_elements(coalesce(to_jsonb(i.ocr_fields),'[]'::jsonb)) f where f->>'key'='vehicle_chassis_number' limit 1;
 v_number:=upper(regexp_replace(coalesce(p_payload #>> '{policy,policyNumber}',''),'[^A-Za-z0-9]','','g'));
 if coalesce(v_input_number,'')='' or v_number<>v_input_number
 or (v_input_number is distinct from p.policy_no_normalized and not exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_input_number and a.policy_id=p.id) and not (
 (coalesce(v_registration,'')<>'' and v_registration=upper(regexp_replace(coalesce(v_vehicle.vehicle_no,''),'[^A-Za-z0-9]','','g')))
 or (coalesce(v_chassis,'')<>'' and v_chassis=upper(regexp_replace(coalesce(v_vehicle.chassis_no,''),'[^A-Za-z0-9]','','g'))))) then raise exception 'ENDORSEMENT_RELATIONSHIP_UNVERIFIED'; end if;
 -- Preserve issuer, original coverage dates and financial attribution in this
 -- initial release. Financial, ownership and shared-master changes require
 -- dedicated accounting/identity reconciliation rather than a silent override.
 if p_payload #>> '{policy,insuranceCompanyId}' is distinct from p.insurance_company_id::text
 or p_payload #>> '{policy,validFrom}' is distinct from p.start_date::text
 or p_payload #>> '{policy,validUpto}' is distinct from p.end_date::text
 or p_payload #>> '{policy,issuanceDate}' is distinct from p.issuance_date::text then raise exception 'ENDORSEMENT_COVERAGE_REVIEW_REQUIRED'; end if;
 if exists(select 1 from public.policies x where x.id<>p.id and x.policy_no_normalized=v_number)
 or exists(select 1 from public.policy_endorsements e where e.policy_id<>p.id and upper(regexp_replace(coalesce(e.before_details #>> '{policy,policy_no}',''),'[^A-Za-z0-9]','','g'))=v_number) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 if nullif(p.policy_no_normalized,'') is null then raise exception 'ENDORSEMENT_ORIGINAL_NUMBER_REQUIRED'; end if;
 perform pg_advisory_xact_lock(hashtextextended(least(p.policy_no_normalized,v_number),812));
 perform pg_advisory_xact_lock(hashtextextended(greatest(p.policy_no_normalized,v_number),812));
 if exists(select 1 from public.policies x where x.id<>p.id and x.policy_no_normalized=v_number) or exists(select 1 from public.policy_endorsement_numbers a where a.policy_id<>p.id and a.normalized_number in (p.policy_no_normalized,v_number)) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 insert into public.policy_endorsement_numbers(normalized_number,policy_id) values(p.policy_no_normalized,p.id) on conflict do nothing;
 if exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=p.policy_no_normalized and a.policy_id<>p.id) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 select pd.* into original from public.policy_documents pd where pd.policy_id=p.id and pd.document_type='policy_copy' order by pd.created_at,pd.id limit 1 for update;
 if not found then raise exception 'ENDORSEMENT_ORIGINAL_COPY_REQUIRED'; end if;
 if exists(select 1 from public.policy_documents pd where pd.storage_bucket=d.storage_bucket and pd.storage_path=d.storage_path) then raise exception 'ENDORSEMENT_COPY_ALREADY_LINKED'; end if;
 perform 1 from storage.objects where bucket_id=original.storage_bucket and name=original.storage_path for update;
 if not found then raise exception 'ENDORSEMENT_ORIGINAL_COPY_REQUIRED'; end if;
 perform 1 from storage.objects where bucket_id=d.storage_bucket and name=d.storage_path for update;
 if not found then raise exception 'ENDORSEMENT_DOCUMENT_CHANGED'; end if;
 v_before:=public.policy_endorsement_snapshot_v1(p.id);
 -- Posted/settled policies never enter the canonical financial rewrite path.
 v_settled := exists(select 1 from public.accounts_invoice_lines x where x.policy_id=p.id)
 or exists(select 1 from public.partner_payables x where x.policy_id=p.id)
 or exists(select 1 from public.policy_payin_bills x where x.policy_id=p.id)
 or exists(select 1 from public.reconciliation_lines x where x.policy_id=p.id)
 or exists(select 1 from public.accounting_periods x where x.status='Closed' and p.issuance_date between x.period_start and x.period_end)
 or coalesce(v_before #>> '{payin,commercial_status}'='reviewed',false)
 or exists(select 1 from jsonb_array_elements(v_before->'payout') x where coalesce(x->>'status','') not in ('Pending') or x->>'commercial_status'='reviewed' or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null);
 if v_settled then
   -- Settled mode permits policy number and remarks corrections only; source, cover and financial rows are preserved.
   if p_payload #>> '{policy,intermediaryCode}' is distinct from p.intermediary_code
   or p_payload #>> '{policy,rmName}' is distinct from p.rm_name
   or p_payload #>> '{policy,policyType}' is distinct from p.policy_type
   or coalesce(nullif(p_payload #>> '{policy,idv}','')::numeric,0) is distinct from coalesce(p.insured_declared_value,0)
   then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then
     if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true' then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
     if length(btrim(coalesce(v_adjustment->>'reason',''))) not between 5 and 2000 then raise exception 'ENDORSEMENT_ADJUSTMENT_REASON_REQUIRED'; end if;
     if coalesce(v_adjustment->>'premiumDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payinDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' or coalesce(v_adjustment->>'payoutDelta','') !~ '^-?[0-9]{1,10}([.][0-9]{1,2})?$' then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
     v_premium_delta:=(v_adjustment->>'premiumDelta')::numeric;
     v_payin_delta:=(v_adjustment->>'payinDelta')::numeric;
     v_payout_delta:=(v_adjustment->>'payoutDelta')::numeric;
     if v_premium_delta=0 and v_payin_delta=0 and v_payout_delta=0 then raise exception 'ENDORSEMENT_ADJUSTMENT_INVALID'; end if;
   end if;
   update public.policies set policy_no=p_payload #>> '{policy,policyNumber}',policy_no_normalized=v_number,remarks=p_payload #>> '{policy,remarks}',updated_at=now() where id=p.id;
   v_result:=jsonb_build_object('ok',true,'policyId',p.id,'policyCode',p.policy_code);
 else
   if v_adjustment is not null and v_adjustment <> 'null'::jsonb then raise exception 'ENDORSEMENT_ADJUSTMENT_UNSETTLED'; end if;
 -- Reuse canonical edit validation and date approval; never invoke create/intake booking.
 v_result:=public.save_motor_policy_with_date_approval_v1(p_operation=>'edit',p_payload=>p_payload,p_requester=>p_requester,p_approval_id=>p_approval_id,p_policy_id=>p.id);
 if coalesce((v_result->>'ok')::boolean,false) is not true or (v_result->>'policyId')::uuid is distinct from p.id then raise exception 'ENDORSEMENT_SAVE_NOT_CONFIRMED'; end if;
 end if;
 -- Store insured corrections on this policy only, even if the master is shared.
 if btrim(v_master->>'name') is distinct from coalesce(v_before #>> '{customer,contact_name}','')
 or nullif(btrim(v_master->>'address'),'') is distinct from nullif(v_before #>> '{customer,address}','') then
   perform public.save_endorsed_customer_details_v1(p.id,p.customer_id,v_master->>'name',v_master->>'address',p_requester);
 end if;
 if (v_master->>'registration' is distinct from coalesce(v_before #>> '{vehicle,vehicle_no}','') or v_master->>'chassis' is distinct from coalesce(v_before #>> '{vehicle,chassis_no}','') or v_master->>'engine' is distinct from coalesce(v_before #>> '{vehicle,engine_no}','')) then
   perform public.save_endorsed_vehicle_details_v1(p.id,p.vehicle_id,v_master->>'registration',v_master->>'chassis',v_master->>'engine',p_requester);
 end if;
 v_after:=public.policy_endorsement_snapshot_v1(p.id);
 -- Financial adjustments may update unposted projections only; preserve all posted
 -- accounting, commercial review, payout settlement and original attribution.
 if v_before #>> '{policy,intermediary_code}' is distinct from v_after #>> '{policy,intermediary_code}'
 or v_before #>> '{policy,rm_name}' is distinct from v_after #>> '{policy,rm_name}' then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
 v_financial_changed :=
 (v_before->'premium'-'updated_at'-'created_at') is distinct from (v_after->'premium'-'updated_at'-'created_at')
 or (v_before->'payin'-'updated_at'-'created_at') is distinct from (v_after->'payin'-'updated_at'-'created_at')
 or (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_before->'payout') x) is distinct from (select coalesce(jsonb_agg(x-'updated_at'-'created_at'),'[]'::jsonb) from jsonb_array_elements(v_after->'payout') x);
 if v_financial_changed then
   if p_payload #>> '{endorsement,financialAuthorized}' is distinct from 'true'
   or exists(select 1 from public.accounts_invoice_lines x where x.policy_id=p.id)
   or exists(select 1 from public.partner_payables x where x.policy_id=p.id)
   or exists(select 1 from public.policy_payin_bills x where x.policy_id=p.id)
   or exists(select 1 from public.reconciliation_lines x where x.policy_id=p.id)
   or exists(select 1 from public.accounting_periods x where x.status='Closed' and p.issuance_date between x.period_start and x.period_end)
   or v_before #>> '{payin,commercial_status}'='reviewed'
   or exists(select 1 from jsonb_array_elements(v_before->'payout') x where coalesce(x->>'status','') not in ('Pending') or x->>'commercial_status'='reviewed' or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null)
   or exists(select 1 from jsonb_array_elements(v_after->'payout') x where coalesce(x->>'status','') not in ('Pending') or nullif(x->>'payout_date','') is not null or nullif(x->>'voucher_number','') is not null)
   then raise exception 'ENDORSEMENT_FINANCIAL_REVIEW_REQUIRED'; end if;
   -- The canonical transaction computes revised figures; immutable snapshots
   -- preserve the old and new amounts without creating payment or receipt rows.
 end if;
 insert into public.policy_documents(policy_id,document_type,file_name,storage_bucket,storage_path,mime_type,file_size,uploaded_by,source_intake_id,source_intake_document_id)
 values(p.id,'endorsement_copy',d.file_name,d.storage_bucket,d.storage_path,d.mime_type,d.file_size,p_requester,i.id,d.id) returning id into v_copy;
 insert into public.policy_endorsements(policy_id,intake_id,source_document_id,document_id,original_document_id,original_file_name,file_name,before_details,after_details,processed_by)
 values(p.id,i.id,d.id,v_copy,original.id,original.file_name,d.file_name,v_before,v_after,p_requester) returning id into v_endorsement_id;
 if v_settled and v_premium_delta is not null then
   insert into public.policy_endorsement_financial_adjustments(endorsement_id,policy_id,premium_delta,payin_delta,payout_delta,reason,requested_by)
   values(v_endorsement_id,p.id,v_premium_delta,v_payin_delta,v_payout_delta,btrim(v_adjustment->>'reason'),p_requester);
 end if;
 insert into public.policy_endorsement_numbers(normalized_number,policy_id) values(v_number,p.id) on conflict do nothing;
 if exists(select 1 from public.policy_endorsement_numbers a where a.normalized_number=v_number and a.policy_id<>p.id) then raise exception 'ENDORSEMENT_NUMBER_ALREADY_USED'; end if;
 update public.policy_intake_requests set status='completed',final_policy_id=p.id,finalized_by_profile_id=p_requester,finalized_at=now(),attention_reason=null where id=i.id;
 return v_result;
end;$$;
revoke all on function public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.save_policy_endorsement_v1(uuid,uuid,uuid,timestamptz,uuid,jsonb,uuid) to service_role;
commit;
