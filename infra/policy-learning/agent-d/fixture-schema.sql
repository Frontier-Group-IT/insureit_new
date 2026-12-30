-- Disposable PostgreSQL only. Schema slice follows canonical migration column names,
-- types, FK/unique constraints and defaults. Actual Non-Motor, intake and
-- attempt migrations are loaded by the CI workflow, not rewritten here.
create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$select null::uuid$$;
create function public.is_operations_role() returns boolean language sql stable as $$select false$$;
create function public.set_updated_at() returns trigger language plpgsql as $$begin new.updated_at=now();return new;end$$;
create table public.profiles(id uuid primary key, role text not null, is_active boolean not null default true);
create table public.customers(id uuid primary key,profile_id uuid, contact_name text not null,company_name text,phone text not null,onboarding_status text not null default 'active');
create table public.insurance_companies(id uuid primary key,name text not null unique,is_active boolean not null default true);
create table public.employees(id uuid primary key,full_name text,department text,employment_status text);
create table public.intermediaries(id uuid primary key,intermediary_type text,intermediary_code text,display_name text,account_status text,associate_employee_id uuid references public.employees);
create table public.policies(
 id uuid primary key default gen_random_uuid(),customer_id uuid not null references public.customers,
 vehicle_id uuid not null,insurance_company_id uuid not null references public.insurance_companies,
 policy_no text not null unique,policy_no_normalized text,policy_type text not null,policy_code text unique,
 start_date date not null,end_date date not null,premium_amount numeric(12,2),insured_declared_value numeric(12,2),
 business_line text not null default 'Motor',issuance_date date,status text default 'active',
 intermediary_type text,intermediary_code text,lead_source text,rm_name text,calculation_version text,created_by uuid references public.profiles);
create unique index policies_insurer_policy_no_uidx on public.policies(insurance_company_id,policy_no_normalized) where policy_no_normalized is not null and policy_no_normalized<>'';
create table public.policy_documents(id uuid primary key default gen_random_uuid(),policy_id uuid not null references public.policies on delete cascade,document_type text not null,file_name text not null,storage_bucket text not null,storage_path text not null,mime_type text,file_size bigint,uploaded_by uuid references public.profiles,unique(storage_bucket,storage_path));
create table public.policy_premium_details(id uuid primary key default gen_random_uuid(),policy_id uuid not null unique references public.policies on delete cascade,od_premium numeric not null default 0,tp_premium numeric not null default 0,cpa_opted boolean not null default false,cpa_amount numeric not null default 0,net_premium numeric not null default 0,gst_amount numeric not null default 0,gross_premium numeric not null default 0,gst_rule text,calculation_version text not null default 'prototype_v1',calculation_overridden boolean not null default false);
create table public.policy_payin_details(id uuid primary key default gen_random_uuid(),policy_id uuid not null unique references public.policies on delete cascade,payout_basis text,projected_od_percent numeric not null default 0,projected_od_amount numeric not null default 0,projected_tp_percent numeric not null default 0,projected_tp_amount numeric not null default 0,insurer_scheme_amount numeric not null default 0,total_projected_payin numeric not null default 0,tds_percent numeric not null default 10,tds_amount numeric not null default 0,payin_after_tds numeric not null default 0,calculation_version text not null default 'prototype_v1',commercial_status text not null default 'needs_review');
create table public.policy_payin_bills(id uuid primary key default gen_random_uuid(),policy_id uuid not null references public.policies on delete cascade,bill_number text,billed_amount numeric not null default 0,bill_date date,status text not null default 'Unbilled',short_payout_amount numeric not null default 0);
create table public.policy_intermediary_payouts(id uuid primary key default gen_random_uuid(),policy_id uuid not null references public.policies on delete cascade,intermediary_type text,intermediary_code text,retention_amount numeric not null default 0,od_payout_percent numeric not null default 0,od_payout_amount numeric not null default 0,tp_payout_percent numeric not null default 0,tp_payout_amount numeric not null default 0,gross_payout numeric not null default 0,status text not null default 'Pending',payout_date date,voucher_number text,calculation_version text not null default 'prototype_v1',commercial_status text not null default 'needs_review');
\ir ../../../supabase/migrations/202608240001_policy_intake_workflow.sql
\ir ../../../supabase/migrations/20260824164500_policy_intake_document_lineage.sql
\ir ../../../supabase/migrations/202608251815_non_motor_policy_onboarding.sql
\ir ../../../supabase/migrations/202608260615_non_motor_commercials.sql
\ir ../../../supabase/migrations/20261005113000_add_policy_type_to_policy_intakes.sql
\ir ../../../supabase/migrations/20261117154000_policy_intake_ai_processing_queue.sql
\ir ../../../supabase/migrations/20261125123144_ai_policy_auto_booking_attempts.sql
alter table public.policy_intake_requests add column processing_lane text not null default 'automation';
create table public.policy_intake_onboarding_drafts(intake_id uuid primary key references public.policy_intake_requests, draft_payload jsonb, revision integer);
\ir atomic-nonmotor-candidate.sql
