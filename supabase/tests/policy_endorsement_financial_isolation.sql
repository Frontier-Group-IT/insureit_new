\set ON_ERROR_STOP on
-- Run after the shared-customer/vehicle fixture in a disposable database.
alter table public.profiles add column role text default 'accounts',add column is_active boolean default true;
insert into public.profiles(id) values('00000000-0000-0000-0000-000000000004');
grant select on public.profiles to service_role;
alter table public.policies add column insurance_company_id uuid,add column intermediary_code text;
update public.policies set insurance_company_id='00000000-0000-0000-0000-000000000099',intermediary_code='TEST-PARTNER';
create table public.policy_endorsements(id uuid primary key);
create table public.accounting_periods(period_start date,period_end date,status text);
insert into public.accounting_periods values(current_date,current_date,'Open'),(current_date-1,current_date-1,'Closed');
grant select,update on public.accounting_periods to service_role;
create table public.accounts_receivable_entries(id uuid primary key default gen_random_uuid(),insurer_id uuid,entry_date date,entry_type text,document_reference text,debit_amount numeric(14,2),credit_amount numeric(14,2),description text,created_by uuid,check((debit_amount>0 and credit_amount=0) or (credit_amount>0 and debit_amount=0)));
grant select,insert on public.accounts_receivable_entries to service_role;
\ir policy_endorsement_financial_fragment.sql
insert into public.policy_endorsements values('00000000-0000-0000-0000-000000000031'),('00000000-0000-0000-0000-000000000032');
insert into public.policy_endorsement_financial_adjustments(id,endorsement_id,policy_id,premium_delta,payin_delta,payout_delta,reason,requested_by) values
('00000000-0000-0000-0000-000000000041','00000000-0000-0000-0000-000000000031','00000000-0000-0000-0000-000000000011',100,20,10,'Additional premium','00000000-0000-0000-0000-000000000003'),
('00000000-0000-0000-0000-000000000042','00000000-0000-0000-0000-000000000032','00000000-0000-0000-0000-000000000011',-100,-20,-10,'Premium refund','00000000-0000-0000-0000-000000000003');
set role service_role;
do $$begin
 begin
 perform public.review_endorsement_financial_adjustment_v1('00000000-0000-0000-0000-000000000041','00000000-0000-0000-0000-000000000003',true,'Self approval');
 raise exception 'Self approval accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_ADJUSTMENT_REVIEW_UNAVAILABLE' then raise; end if; end;
end$$;
select public.review_endorsement_financial_adjustment_v1('00000000-0000-0000-0000-000000000041','00000000-0000-0000-0000-000000000004',true,'Verified note');
select public.review_endorsement_financial_adjustment_v1('00000000-0000-0000-0000-000000000042','00000000-0000-0000-0000-000000000004',true,'Verified refund');
do $$begin
 begin
 perform public.post_endorsement_financial_adjustment_v1('00000000-0000-0000-0000-000000000041','00000000-0000-0000-0000-000000000004',current_date-1,'TEST-CLOSED');
 raise exception 'Closed period accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_ADJUSTMENT_PERIOD_NOT_OPEN' then raise; end if; end;
end$$;
select public.post_endorsement_financial_adjustment_v1('00000000-0000-0000-0000-000000000041','00000000-0000-0000-0000-000000000004',current_date,'TEST-DEBIT');
select public.post_endorsement_financial_adjustment_v1('00000000-0000-0000-0000-000000000042','00000000-0000-0000-0000-000000000004',current_date,'TEST-CREDIT');
select public.settle_endorsement_partner_adjustment_v1('00000000-0000-0000-0000-000000000041','00000000-0000-0000-0000-000000000004',current_date,'TEST-PAYMENT');
select public.settle_endorsement_partner_adjustment_v1('00000000-0000-0000-0000-000000000042','00000000-0000-0000-0000-000000000004',current_date,'TEST-RECOVERY');
do $$begin
 begin
 perform public.settle_endorsement_partner_adjustment_v1('00000000-0000-0000-0000-000000000041','00000000-0000-0000-0000-000000000004',current_date,'TEST-DUP');
 raise exception 'Duplicate settlement accepted';
 exception when unique_violation then null; end;
 begin
 perform public.post_endorsement_financial_adjustment_v1('00000000-0000-0000-0000-000000000041','00000000-0000-0000-0000-000000000004',current_date,'TEST-DUP');
 raise exception 'Duplicate posting accepted';
 exception when raise_exception then if sqlerrm<>'ENDORSEMENT_ADJUSTMENT_POST_UNAVAILABLE' then raise; end if; end;
end$$;
reset role;
do $$begin
 if (select count(*) from public.accounts_receivable_entries where entry_type='Debit Note' and debit_amount=20)<>1 then raise exception 'Debit missing'; end if;
 if (select count(*) from public.accounts_receivable_entries where entry_type='Credit Note' and credit_amount=20)<>1 then raise exception 'Credit missing'; end if;
 if (select count(*) from public.policy_endorsement_adjustment_entries)<>6 then raise exception 'Adjustment ledger mismatch'; end if;
 if (select count(*) from public.policy_endorsement_partner_settlements)<>2 then raise exception 'Settlement count mismatch'; end if;
 if (select sum(amount) from public.policy_endorsement_partner_settlements)<>0 then raise exception 'Settlement balance mismatch'; end if;
 if has_function_privilege('authenticated','public.post_endorsement_financial_adjustment_v1(uuid,uuid,date,text)','execute') then raise exception 'Client can post'; end if;
end$$;
\echo Financial adjustment regression passed.
