-- Synthetic PostgreSQL fixture only. Execute against a disposable empty database.
\set ON_ERROR_STOP on
create role anon;
create role authenticated;
create role service_role bypassrls;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('test.actor',true),'')::uuid$$;
grant usage on schema auth to authenticated;
create table public.customers(id uuid primary key,contact_name text,address text);
create table public.profiles(id uuid primary key);
create table public.policies(id uuid primary key,customer_id uuid not null references public.customers(id));
alter table public.policies enable row level security;
create policy fixture_policy_read on public.policies for select to authenticated using(customer_id=auth.uid());
grant select on public.policies to authenticated;
grant select,update on public.policies to service_role;
create function public.partner_app_policy_in_scope(p_policy_id uuid) returns boolean language sql stable as $$select p_policy_id='00000000-0000-0000-0000-000000000011'::uuid and auth.uid()='00000000-0000-0000-0000-000000000003'::uuid$$;
insert into public.customers values('00000000-0000-0000-0000-000000000001','Original insured','Original address'),('00000000-0000-0000-0000-000000000002','Other customer','Other address');
insert into public.profiles values('00000000-0000-0000-0000-000000000003');
insert into public.policies values('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000012','00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000013','00000000-0000-0000-0000-000000000002');
-- This file is extracted verbatim from the actual feature migration by the CI job.
\ir policy_endorsed_customer_fragment.sql
set role service_role;
select public.save_endorsed_customer_details_v1('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001','Corrected insured','Corrected address','00000000-0000-0000-0000-000000000003');
select public.save_endorsed_customer_details_v1('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000001','Second correction','Second address','00000000-0000-0000-0000-000000000003');
do $$begin
 begin
 perform public.save_endorsed_customer_details_v1('00000000-0000-0000-0000-000000000011','00000000-0000-0000-0000-000000000002','Wrong customer','Wrong address','00000000-0000-0000-0000-000000000003');
 raise exception 'Mismatched customer unexpectedly accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_MASTER_CHANGED' then raise; end if; end;
end$$;
reset role;
do $$begin
 if (select contact_name from public.customers where id='00000000-0000-0000-0000-000000000001') <> 'Original insured' then raise exception 'Shared customer mutated'; end if;
 if (select address from public.customers where id='00000000-0000-0000-0000-000000000001') <> 'Original address' then raise exception 'Shared address mutated'; end if;
 if (select count(*) from public.policy_endorsed_customer_details) <> 1 then raise exception 'Unrelated policy mutated'; end if;
 if (select insured_name from public.policy_endorsed_customer_details) <> 'Second correction' then raise exception 'Second correction not persisted'; end if;
 if has_function_privilege('authenticated','public.save_endorsed_customer_details_v1(uuid,uuid,text,text,uuid)','execute') then raise exception 'Client can write correction'; end if;
end$$;
set role authenticated;
select set_config('test.actor','00000000-0000-0000-0000-000000000001',false);
do $$begin
 if public.customer_endorsed_insured_details_v1('00000000-0000-0000-0000-000000000011')->>'insured_name' is distinct from 'Second correction' then raise exception 'Authorized read missing'; end if;
 if public.customer_endorsed_insured_details_v1('00000000-0000-0000-0000-000000000012') is not null then raise exception 'Sibling policy inherited correction'; end if;
end$$;
select set_config('test.actor','00000000-0000-0000-0000-000000000002',false);
do $$begin
 if public.customer_endorsed_insured_details_v1('00000000-0000-0000-0000-000000000011') is not null then raise exception 'Cross-customer data leaked'; end if;
 begin
 perform public.partner_endorsed_insured_details_v1('00000000-0000-0000-0000-000000000011');
 raise exception 'Unauthorized partner accepted';
 exception when insufficient_privilege then null; end;
end$$;
select set_config('test.actor','00000000-0000-0000-0000-000000000003',false);
do $$begin
 if public.partner_endorsed_insured_details_v1('00000000-0000-0000-0000-000000000011')->>'insured_name' is distinct from 'Second correction' then raise exception 'Partner read missing'; end if;
end$$;
reset role;
\echo Shared-customer isolation regression passed.
