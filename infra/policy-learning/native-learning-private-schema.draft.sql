-- INSUREIT native PDF learning registry: REVIEW-ONLY SCHEMA DRAFT.
-- This file is NOT in supabase/migrations, is NOT executed in production,
-- and deliberately exposes NO API privileges or policies to browser roles.
-- Before migration: run against disposable Postgres/Supabase, test RLS,
-- verify permissions, approval transactions, idempotency, rollback, advisors.
begin;

create schema if not exists policy_learning_private;
revoke all on schema policy_learning_private from public, anon, authenticated, service_role;

-- Privileged grants are managed only via audited, separate identity administration.
-- A normal Operations profile or broad admin role does not imply approval rights.
create table if not exists policy_learning_private.review_authorizations (
 actor_id uuid primary key,
 can_approve boolean not null default false,
 active boolean not null default false,
 granted_by uuid not null check (granted_by <> actor_id),
 granted_at timestamptz not null default now(),
 revoked_at timestamptz,
 check (revoked_at is null or active = false)
);

create table if not exists policy_learning_private.rule_families (
 id uuid primary key default gen_random_uuid(),
 family_key text not null unique check (family_key ~ '^[a-z0-9_]{4,100}$'),
 insurer_code text not null check (insurer_code ~ '^[a-z0-9_]{2,80}$'),
 product_code text not null check (product_code ~ '^[a-z0-9_]{2,80}$'),
 parser_contract text not null check (parser_contract ~ '^[a-zA-Z0-9._-]{1,80}$'),
 created_by uuid not null,
 created_at timestamptz not null default now(),
 unique (insurer_code, product_code, family_key)
);

create table if not exists policy_learning_private.rule_versions (
 id uuid primary key default gen_random_uuid(),
 family_id uuid not null references policy_learning_private.rule_families(id) on delete restrict,
 version integer not null check (version >= 1),
 state text not null default 'candidate'
   check (state in ('candidate','under_review','approved','retired','rejected')),
 signals jsonb not null check (jsonb_typeof(signals)='array' and jsonb_array_length(signals) between 3 and 10),
 content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
 proposed_by uuid not null,
 proposed_at timestamptz not null default now(),
 unique(family_id,version), unique(family_id,content_sha256),
 unique(id,family_id)
);

create table if not exists policy_learning_private.evidence_cases (
 id uuid primary key default gen_random_uuid(),
 case_key text not null unique check (case_key ~ '^[a-z0-9_-]{4,100}
 document_sha256 text not null check (document_sha256 ~ '^[a-f0-9]{64}$'),
 document_revision integer not null check (document_revision >= 1),
 native_parser_id text not null check (native_parser_id ~ '^[a-z][a-z0-9_]{3,119}$'),
 native_parser_version text not null check (native_parser_version ~ '^[a-zA-Z0-9._-]{1,80}$'),
 verified_by uuid not null,
 verified_at timestamptz not null,
 source_identity_verified boolean not null check (source_identity_verified),
 field_evidence_verified boolean not null check (field_evidence_verified),
 created_at timestamptz not null default now(),
 unique(document_sha256,document_revision,native_parser_id,native_parser_version)
);

create table if not exists policy_learning_private.rule_case_links (
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 evidence_case_id uuid not null references policy_learning_private.evidence_cases(id) on delete restrict,
 case_kind text not null check (case_kind in ('positive','negative','blind_holdout')),
 attached_at timestamptz not null default now(),
 primary key(rule_version_id,evidence_case_id)
);

create table if not exists policy_learning_private.regression_runs (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
 code_commit_sha text not null check (code_commit_sha ~ '^[a-f0-9]{40}$'),
 parser_version text not null check (parser_version ~ '^[a-zA-Z0-9._-]{1,80}$'),
 passed boolean not null,
 cross_insurer_passed boolean not null,
 field_consistency_passed boolean not null,
 premium_reconciled boolean not null,
 issue_date_verified boolean not null,
 identity_guards_passed boolean not null,
 holdout_sealed boolean not null,
 passed_case_keys jsonb not null check (jsonb_typeof(passed_case_keys)='array' and jsonb_array_length(passed_case_keys) between 1 and 100),
 counts jsonb not null default '{}'::jsonb check (jsonb_typeof(counts)='object'),
 created_at timestamptz not null default now()
);

create table if not exists policy_learning_private.review_decisions (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 reviewed_by uuid not null,
 decision text not null check (decision in ('approved','rejected','needs_changes')),
 reason_code text not null check (reason_code ~ '^[a-z0-9_]{3,100}$'),
 regression_run_id uuid references policy_learning_private.regression_runs(id) on delete restrict,
 candidate_content_sha256 text not null check (candidate_content_sha256 ~ '^[a-f0-9]{64}$'),
 decided_at timestamptz not null default now()
);

create table if not exists policy_learning_private.activation_events (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 action text not null check (action in ('shadow_enabled','approved_for_extraction','paused','retired','rolled_back')),
 release_commit_sha text not null check (release_commit_sha ~ '^[a-f0-9]{40}$'),
 actor_id uuid not null,
 event_at timestamptz not null default now()
);

create table if not exists policy_learning_private.shadow_aggregates (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid references policy_learning_private.rule_versions(id) on delete restrict,
 bucket_start timestamptz not null,
 parser_family text not null check (parser_family ~ '^[a-z0-9_]{3,120}$'),
 outcome text not null check (outcome in ('same','divergent','unmatched','source_unverified')),
 observation_count integer not null check (observation_count >= 0),
 unique(rule_version_id,bucket_start,parser_family,outcome)
);


-- Event and evidence records are append-only even if a future privileged
-- runtime accidentally receives table UPDATE/DELETE grants.
-- SECURITY INVOKER: these triggers do not acquire creator privileges.
create function policy_learning_private.reject_record_mutation()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
begin
  raise exception 'policy_learning_record_immutable' using errcode = '23514';
end;
$$;

create trigger policy_learning_rule_version_immutable
before update or delete on policy_learning_private.rule_versions
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_case_immutable
before update or delete on policy_learning_private.evidence_cases
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_case_link_immutable
before update or delete on policy_learning_private.rule_case_links
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_regression_immutable
before update or delete on policy_learning_private.regression_runs
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_review_immutable
before update or delete on policy_learning_private.review_decisions
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_activation_immutable
before update or delete on policy_learning_private.activation_events
for each row execute function policy_learning_private.reject_record_mutation();

-- Privilege-separated review guard. Does NOT establish PDF authenticity or
-- source authority; trusted server must still verify current original PDFs
-- and reviewer identity. Count only *distinct, verifier-attested* source PDFs.
create function policy_learning_private.enforce_review_approval()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
declare
  proposed_by_id uuid;
  expected_content_hash text;
  candidate_state text;
  expected_insurer_code text;
  expected_product_code text;
  run_record record;
  positive_documents integer;
  negative_documents integer;
begin
  select rv.proposed_by, rv.content_sha256, rv.state, rf.insurer_code, rf.product_code
    into proposed_by_id, expected_content_hash, candidate_state, expected_insurer_code, expected_product_code
    from policy_learning_private.rule_versions rv
    join policy_learning_private.rule_families rf on rf.id=rv.family_id
   where rv.id = new.rule_version_id;

  if proposed_by_id is null then
    raise exception 'rule_version_missing' using errcode = '23503';
  end if;
  if new.reviewed_by = proposed_by_id then
    raise exception 'proposer_cannot_review' using errcode = '23514';
  end if;
  if not exists (
     select 1 from policy_learning_private.review_authorizations a
     where a.actor_id = new.reviewed_by and a.can_approve = true
       and a.active = true and a.revoked_at is null
  ) then
    raise exception 'native_learning_reviewer_not_authorized' using errcode = '23514';
  end if;
  if new.candidate_content_sha256 <> expected_content_hash then
    raise exception 'candidate_content_hash_mismatch' using errcode = '23514';
  end if;

  if new.decision = 'approved' then
    if candidate_state not in ('candidate','under_review') then
      raise exception 'rule_version_not_reviewable' using errcode = '23514';
    end if;
    select r.rule_version_id, r.content_sha256, r.passed,
           r.cross_insurer_passed, r.field_consistency_passed,
           r.premium_reconciled, r.issue_date_verified,
           r.identity_guards_passed, r.holdout_sealed,
           r.passed_case_keys
      into run_record
      from policy_learning_private.regression_runs r
     where r.id = new.regression_run_id;

    if not found or run_record.rule_version_id <> new.rule_version_id
       or run_record.content_sha256 <> expected_content_hash
       or not (run_record.passed and run_record.cross_insurer_passed
           and run_record.field_consistency_passed
           and run_record.premium_reconciled
           and run_record.issue_date_verified
           and run_record.identity_guards_passed
           and run_record.holdout_sealed)
    then
      raise exception 'approval_regression_gate_failed' using errcode = '23514';
    end if;

    select count(distinct ec.document_sha256)
      into positive_documents
      from policy_learning_private.rule_case_links l
      join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
     where l.rule_version_id = new.rule_version_id
       and l.case_kind = 'positive'
       and ec.source_identity_verified and ec.field_evidence_verified;

    select count(distinct ec.document_sha256)
      into negative_documents
      from policy_learning_private.rule_case_links l
      join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
     where l.rule_version_id = new.rule_version_id
       and l.case_kind = 'negative'
       and ec.source_identity_verified and ec.field_evidence_verified;

    -- Insurer/product codes are source-certified metadata, never inferred
    -- from the candidate's free-text signals or another insurer's PDF.
    if exists (
      select 1 from policy_learning_private.rule_case_links l
      join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
      where l.rule_version_id = new.rule_version_id
        and (ec.insurer_code <> expected_insurer_code
          or ec.product_code <> expected_product_code)
    ) then
      raise exception 'cross_insurer_or_product_evidence' using errcode = '23514';
    end if;
    -- The regression must explicitly cover every linked training source,
    -- and cannot claim the sealed blind holdout as training evidence.
    if exists (
       select 1 from policy_learning_private.rule_case_links l
       join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
       where l.rule_version_id = new.rule_version_id
         and ((l.case_kind in ('positive','negative')
               and not (run_record.passed_case_keys ? ec.case_key))
              or (l.case_kind='blind_holdout'
                  and run_record.passed_case_keys ? ec.case_key))
    ) or exists (
       select 1 from jsonb_array_elements_text(run_record.passed_case_keys) k(case_key)
       group by k.case_key having count(*) > 1
    ) then
      raise exception 'regression_case_coverage_invalid' using errcode = '23514';
    end if;
    if positive_documents < 2 or negative_documents < 1 then
      raise exception 'insufficient_distinct_source_pdf_evidence' using errcode = '23514';
    end if;
    -- A PDF cannot simultaneously serve as positive and negative truth.
    if exists (
      select 1
        from policy_learning_private.rule_case_links p
        join policy_learning_private.evidence_cases ep on ep.id = p.evidence_case_id
        join policy_learning_private.rule_case_links n
          on n.rule_version_id = p.rule_version_id and n.case_kind = 'negative'
        join policy_learning_private.evidence_cases en
          on en.id = n.evidence_case_id
       where p.rule_version_id = new.rule_version_id
         and p.case_kind = 'positive'
         and ep.document_sha256 = en.document_sha256
    ) then
      raise exception 'contradictory_positive_negative_pdf_evidence' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger policy_learning_review_evidence_guard
before insert on policy_learning_private.review_decisions
for each row execute function policy_learning_private.enforce_review_approval();

-- One approved review per immutable rule revision.
create unique index policy_learning_only_one_approved_review
  on policy_learning_private.review_decisions(rule_version_id)
  where decision = 'approved';

-- No activation can reference an unapproved version; rollback must also
-- point to a previously reviewed/approved rule revision.
create function policy_learning_private.enforce_approved_activation()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
begin
  if new.action in ('approved_for_extraction','rolled_back','shadow_enabled')
     and not exists (
       select 1
         from policy_learning_private.review_decisions d
        where d.rule_version_id = new.rule_version_id
          and d.decision = 'approved'
     ) then
    raise exception 'cannot_activate_unapproved_rule' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger policy_learning_activation_requires_review
before insert on policy_learning_private.activation_events
for each row execute function policy_learning_private.enforce_approved_activation();

-- Explicitly revoke PUBLIC function execution defaults, not just table grants.
revoke all on all functions in schema policy_learning_private
  from public, anon, authenticated, service_role;

-- No browser or API role may read or modify this schema, even if
-- a deployment later grants schema USAGE accidentally.
alter table policy_learning_private.review_authorizations enable row level security;
alter table policy_learning_private.rule_families enable row level security;
alter table policy_learning_private.rule_versions enable row level security;
alter table policy_learning_private.evidence_cases enable row level security;
alter table policy_learning_private.rule_case_links enable row level security;
alter table policy_learning_private.regression_runs enable row level security;
alter table policy_learning_private.review_decisions enable row level security;
alter table policy_learning_private.activation_events enable row level security;
alter table policy_learning_private.shadow_aggregates enable row level security;

alter table policy_learning_private.review_authorizations force row level security;
alter table policy_learning_private.rule_families force row level security;
alter table policy_learning_private.rule_versions force row level security;
alter table policy_learning_private.evidence_cases force row level security;
alter table policy_learning_private.rule_case_links force row level security;
alter table policy_learning_private.regression_runs force row level security;
alter table policy_learning_private.review_decisions force row level security;
alter table policy_learning_private.activation_events force row level security;
alter table policy_learning_private.shadow_aggregates force row level security;

revoke all on all tables in schema policy_learning_private from public, anon, authenticated, service_role;
revoke all on all sequences in schema policy_learning_private from public, anon, authenticated, service_role;

-- No RLS policies and no privileged write functions are added deliberately:
-- independent, server-authorized approval API is a separate gated milestone.
commit;
),
 insurer_code text not null check (insurer_code ~ '^[a-z0-9_]{2,80}
 document_sha256 text not null check (document_sha256 ~ '^[a-f0-9]{64}$'),
 document_revision integer not null check (document_revision >= 1),
 native_parser_id text not null check (native_parser_id ~ '^[a-z][a-z0-9_]{3,119}$'),
 native_parser_version text not null check (native_parser_version ~ '^[a-zA-Z0-9._-]{1,80}$'),
 verified_by uuid not null,
 verified_at timestamptz not null,
 source_identity_verified boolean not null check (source_identity_verified),
 field_evidence_verified boolean not null check (field_evidence_verified),
 created_at timestamptz not null default now(),
 unique(document_sha256,document_revision,native_parser_id,native_parser_version)
);

create table if not exists policy_learning_private.rule_case_links (
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 evidence_case_id uuid not null references policy_learning_private.evidence_cases(id) on delete restrict,
 case_kind text not null check (case_kind in ('positive','negative','blind_holdout')),
 attached_at timestamptz not null default now(),
 primary key(rule_version_id,evidence_case_id)
);

create table if not exists policy_learning_private.regression_runs (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
 code_commit_sha text not null check (code_commit_sha ~ '^[a-f0-9]{40}$'),
 parser_version text not null check (parser_version ~ '^[a-zA-Z0-9._-]{1,80}$'),
 passed boolean not null,
 cross_insurer_passed boolean not null,
 field_consistency_passed boolean not null,
 premium_reconciled boolean not null,
 issue_date_verified boolean not null,
 identity_guards_passed boolean not null,
 holdout_sealed boolean not null,
 passed_case_keys jsonb not null check (jsonb_typeof(passed_case_keys)='array' and jsonb_array_length(passed_case_keys) between 1 and 100),
 counts jsonb not null default '{}'::jsonb check (jsonb_typeof(counts)='object'),
 created_at timestamptz not null default now()
);

create table if not exists policy_learning_private.review_decisions (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 reviewed_by uuid not null,
 decision text not null check (decision in ('approved','rejected','needs_changes')),
 reason_code text not null check (reason_code ~ '^[a-z0-9_]{3,100}$'),
 regression_run_id uuid references policy_learning_private.regression_runs(id) on delete restrict,
 candidate_content_sha256 text not null check (candidate_content_sha256 ~ '^[a-f0-9]{64}$'),
 decided_at timestamptz not null default now()
);

create table if not exists policy_learning_private.activation_events (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 action text not null check (action in ('shadow_enabled','approved_for_extraction','paused','retired','rolled_back')),
 release_commit_sha text not null check (release_commit_sha ~ '^[a-f0-9]{40}$'),
 actor_id uuid not null,
 event_at timestamptz not null default now()
);

create table if not exists policy_learning_private.shadow_aggregates (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid references policy_learning_private.rule_versions(id) on delete restrict,
 bucket_start timestamptz not null,
 parser_family text not null check (parser_family ~ '^[a-z0-9_]{3,120}$'),
 outcome text not null check (outcome in ('same','divergent','unmatched','source_unverified')),
 observation_count integer not null check (observation_count >= 0),
 unique(rule_version_id,bucket_start,parser_family,outcome)
);


-- Event and evidence records are append-only even if a future privileged
-- runtime accidentally receives table UPDATE/DELETE grants.
-- SECURITY INVOKER: these triggers do not acquire creator privileges.
create function policy_learning_private.reject_record_mutation()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
begin
  raise exception 'policy_learning_record_immutable' using errcode = '23514';
end;
$$;

create trigger policy_learning_rule_version_immutable
before update or delete on policy_learning_private.rule_versions
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_case_immutable
before update or delete on policy_learning_private.evidence_cases
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_case_link_immutable
before update or delete on policy_learning_private.rule_case_links
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_regression_immutable
before update or delete on policy_learning_private.regression_runs
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_review_immutable
before update or delete on policy_learning_private.review_decisions
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_activation_immutable
before update or delete on policy_learning_private.activation_events
for each row execute function policy_learning_private.reject_record_mutation();

-- Privilege-separated review guard. Does NOT establish PDF authenticity or
-- source authority; trusted server must still verify current original PDFs
-- and reviewer identity. Count only *distinct, verifier-attested* source PDFs.
create function policy_learning_private.enforce_review_approval()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
declare
  proposed_by_id uuid;
  expected_content_hash text;
  candidate_state text;
  run_record record;
  positive_documents integer;
  negative_documents integer;
begin
  select rv.proposed_by, rv.content_sha256, rv.state
    into proposed_by_id, expected_content_hash, candidate_state
    from policy_learning_private.rule_versions rv
   where rv.id = new.rule_version_id;

  if proposed_by_id is null then
    raise exception 'rule_version_missing' using errcode = '23503';
  end if;
  if new.reviewed_by = proposed_by_id then
    raise exception 'proposer_cannot_review' using errcode = '23514';
  end if;
  if not exists (
     select 1 from policy_learning_private.review_authorizations a
     where a.actor_id = new.reviewed_by and a.can_approve = true
       and a.active = true and a.revoked_at is null
  ) then
    raise exception 'native_learning_reviewer_not_authorized' using errcode = '23514';
  end if;
  if new.candidate_content_sha256 <> expected_content_hash then
    raise exception 'candidate_content_hash_mismatch' using errcode = '23514';
  end if;

  if new.decision = 'approved' then
    if candidate_state not in ('candidate','under_review') then
      raise exception 'rule_version_not_reviewable' using errcode = '23514';
    end if;
    select r.rule_version_id, r.content_sha256, r.passed,
           r.cross_insurer_passed, r.field_consistency_passed,
           r.premium_reconciled, r.issue_date_verified,
           r.identity_guards_passed, r.holdout_sealed,
           r.passed_case_keys
      into run_record
      from policy_learning_private.regression_runs r
     where r.id = new.regression_run_id;

    if not found or run_record.rule_version_id <> new.rule_version_id
       or run_record.content_sha256 <> expected_content_hash
       or not (run_record.passed and run_record.cross_insurer_passed
           and run_record.field_consistency_passed
           and run_record.premium_reconciled
           and run_record.issue_date_verified
           and run_record.identity_guards_passed
           and run_record.holdout_sealed)
    then
      raise exception 'approval_regression_gate_failed' using errcode = '23514';
    end if;

    select count(distinct ec.document_sha256)
      into positive_documents
      from policy_learning_private.rule_case_links l
      join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
     where l.rule_version_id = new.rule_version_id
       and l.case_kind = 'positive'
       and ec.source_identity_verified and ec.field_evidence_verified;

    select count(distinct ec.document_sha256)
      into negative_documents
      from policy_learning_private.rule_case_links l
      join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
     where l.rule_version_id = new.rule_version_id
       and l.case_kind = 'negative'
       and ec.source_identity_verified and ec.field_evidence_verified;

    -- The regression must explicitly cover every linked training source,
    -- and cannot claim the sealed blind holdout as training evidence.
    if exists (
       select 1 from policy_learning_private.rule_case_links l
       join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
       where l.rule_version_id = new.rule_version_id
         and ((l.case_kind in ('positive','negative')
               and not (run_record.passed_case_keys ? ec.case_key))
              or (l.case_kind='blind_holdout'
                  and run_record.passed_case_keys ? ec.case_key))
    ) or exists (
       select 1 from jsonb_array_elements_text(run_record.passed_case_keys) k(case_key)
       group by k.case_key having count(*) > 1
    ) then
      raise exception 'regression_case_coverage_invalid' using errcode = '23514';
    end if;
    if positive_documents < 2 or negative_documents < 1 then
      raise exception 'insufficient_distinct_source_pdf_evidence' using errcode = '23514';
    end if;
    -- A PDF cannot simultaneously serve as positive and negative truth.
    if exists (
      select 1
        from policy_learning_private.rule_case_links p
        join policy_learning_private.evidence_cases ep on ep.id = p.evidence_case_id
        join policy_learning_private.rule_case_links n
          on n.rule_version_id = p.rule_version_id and n.case_kind = 'negative'
        join policy_learning_private.evidence_cases en
          on en.id = n.evidence_case_id
       where p.rule_version_id = new.rule_version_id
         and p.case_kind = 'positive'
         and ep.document_sha256 = en.document_sha256
    ) then
      raise exception 'contradictory_positive_negative_pdf_evidence' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger policy_learning_review_evidence_guard
before insert on policy_learning_private.review_decisions
for each row execute function policy_learning_private.enforce_review_approval();

-- One approved review per immutable rule revision.
create unique index policy_learning_only_one_approved_review
  on policy_learning_private.review_decisions(rule_version_id)
  where decision = 'approved';

-- No activation can reference an unapproved version; rollback must also
-- point to a previously reviewed/approved rule revision.
create function policy_learning_private.enforce_approved_activation()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
begin
  if new.action in ('approved_for_extraction','rolled_back','shadow_enabled')
     and not exists (
       select 1
         from policy_learning_private.review_decisions d
        where d.rule_version_id = new.rule_version_id
          and d.decision = 'approved'
     ) then
    raise exception 'cannot_activate_unapproved_rule' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger policy_learning_activation_requires_review
before insert on policy_learning_private.activation_events
for each row execute function policy_learning_private.enforce_approved_activation();

-- Explicitly revoke PUBLIC function execution defaults, not just table grants.
revoke all on all functions in schema policy_learning_private
  from public, anon, authenticated, service_role;

-- No browser or API role may read or modify this schema, even if
-- a deployment later grants schema USAGE accidentally.
alter table policy_learning_private.review_authorizations enable row level security;
alter table policy_learning_private.rule_families enable row level security;
alter table policy_learning_private.rule_versions enable row level security;
alter table policy_learning_private.evidence_cases enable row level security;
alter table policy_learning_private.rule_case_links enable row level security;
alter table policy_learning_private.regression_runs enable row level security;
alter table policy_learning_private.review_decisions enable row level security;
alter table policy_learning_private.activation_events enable row level security;
alter table policy_learning_private.shadow_aggregates enable row level security;

alter table policy_learning_private.review_authorizations force row level security;
alter table policy_learning_private.rule_families force row level security;
alter table policy_learning_private.rule_versions force row level security;
alter table policy_learning_private.evidence_cases force row level security;
alter table policy_learning_private.rule_case_links force row level security;
alter table policy_learning_private.regression_runs force row level security;
alter table policy_learning_private.review_decisions force row level security;
alter table policy_learning_private.activation_events force row level security;
alter table policy_learning_private.shadow_aggregates force row level security;

revoke all on all tables in schema policy_learning_private from public, anon, authenticated, service_role;
revoke all on all sequences in schema policy_learning_private from public, anon, authenticated, service_role;

-- No RLS policies and no privileged write functions are added deliberately:
-- independent, server-authorized approval API is a separate gated milestone.
commit;
),
 product_code text not null check (product_code ~ '^[a-z0-9_]{2,80}
 document_sha256 text not null check (document_sha256 ~ '^[a-f0-9]{64}$'),
 document_revision integer not null check (document_revision >= 1),
 native_parser_id text not null check (native_parser_id ~ '^[a-z][a-z0-9_]{3,119}$'),
 native_parser_version text not null check (native_parser_version ~ '^[a-zA-Z0-9._-]{1,80}$'),
 verified_by uuid not null,
 verified_at timestamptz not null,
 source_identity_verified boolean not null check (source_identity_verified),
 field_evidence_verified boolean not null check (field_evidence_verified),
 created_at timestamptz not null default now(),
 unique(document_sha256,document_revision,native_parser_id,native_parser_version)
);

create table if not exists policy_learning_private.rule_case_links (
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 evidence_case_id uuid not null references policy_learning_private.evidence_cases(id) on delete restrict,
 case_kind text not null check (case_kind in ('positive','negative','blind_holdout')),
 attached_at timestamptz not null default now(),
 primary key(rule_version_id,evidence_case_id)
);

create table if not exists policy_learning_private.regression_runs (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
 code_commit_sha text not null check (code_commit_sha ~ '^[a-f0-9]{40}$'),
 parser_version text not null check (parser_version ~ '^[a-zA-Z0-9._-]{1,80}$'),
 passed boolean not null,
 cross_insurer_passed boolean not null,
 field_consistency_passed boolean not null,
 premium_reconciled boolean not null,
 issue_date_verified boolean not null,
 identity_guards_passed boolean not null,
 holdout_sealed boolean not null,
 passed_case_keys jsonb not null check (jsonb_typeof(passed_case_keys)='array' and jsonb_array_length(passed_case_keys) between 1 and 100),
 counts jsonb not null default '{}'::jsonb check (jsonb_typeof(counts)='object'),
 created_at timestamptz not null default now()
);

create table if not exists policy_learning_private.review_decisions (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 reviewed_by uuid not null,
 decision text not null check (decision in ('approved','rejected','needs_changes')),
 reason_code text not null check (reason_code ~ '^[a-z0-9_]{3,100}$'),
 regression_run_id uuid references policy_learning_private.regression_runs(id) on delete restrict,
 candidate_content_sha256 text not null check (candidate_content_sha256 ~ '^[a-f0-9]{64}$'),
 decided_at timestamptz not null default now()
);

create table if not exists policy_learning_private.activation_events (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 action text not null check (action in ('shadow_enabled','approved_for_extraction','paused','retired','rolled_back')),
 release_commit_sha text not null check (release_commit_sha ~ '^[a-f0-9]{40}$'),
 actor_id uuid not null,
 event_at timestamptz not null default now()
);

create table if not exists policy_learning_private.shadow_aggregates (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid references policy_learning_private.rule_versions(id) on delete restrict,
 bucket_start timestamptz not null,
 parser_family text not null check (parser_family ~ '^[a-z0-9_]{3,120}$'),
 outcome text not null check (outcome in ('same','divergent','unmatched','source_unverified')),
 observation_count integer not null check (observation_count >= 0),
 unique(rule_version_id,bucket_start,parser_family,outcome)
);


-- Event and evidence records are append-only even if a future privileged
-- runtime accidentally receives table UPDATE/DELETE grants.
-- SECURITY INVOKER: these triggers do not acquire creator privileges.
create function policy_learning_private.reject_record_mutation()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
begin
  raise exception 'policy_learning_record_immutable' using errcode = '23514';
end;
$$;

create trigger policy_learning_rule_version_immutable
before update or delete on policy_learning_private.rule_versions
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_case_immutable
before update or delete on policy_learning_private.evidence_cases
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_case_link_immutable
before update or delete on policy_learning_private.rule_case_links
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_regression_immutable
before update or delete on policy_learning_private.regression_runs
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_review_immutable
before update or delete on policy_learning_private.review_decisions
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_activation_immutable
before update or delete on policy_learning_private.activation_events
for each row execute function policy_learning_private.reject_record_mutation();

-- Privilege-separated review guard. Does NOT establish PDF authenticity or
-- source authority; trusted server must still verify current original PDFs
-- and reviewer identity. Count only *distinct, verifier-attested* source PDFs.
create function policy_learning_private.enforce_review_approval()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
declare
  proposed_by_id uuid;
  expected_content_hash text;
  candidate_state text;
  run_record record;
  positive_documents integer;
  negative_documents integer;
begin
  select rv.proposed_by, rv.content_sha256, rv.state
    into proposed_by_id, expected_content_hash, candidate_state
    from policy_learning_private.rule_versions rv
   where rv.id = new.rule_version_id;

  if proposed_by_id is null then
    raise exception 'rule_version_missing' using errcode = '23503';
  end if;
  if new.reviewed_by = proposed_by_id then
    raise exception 'proposer_cannot_review' using errcode = '23514';
  end if;
  if not exists (
     select 1 from policy_learning_private.review_authorizations a
     where a.actor_id = new.reviewed_by and a.can_approve = true
       and a.active = true and a.revoked_at is null
  ) then
    raise exception 'native_learning_reviewer_not_authorized' using errcode = '23514';
  end if;
  if new.candidate_content_sha256 <> expected_content_hash then
    raise exception 'candidate_content_hash_mismatch' using errcode = '23514';
  end if;

  if new.decision = 'approved' then
    if candidate_state not in ('candidate','under_review') then
      raise exception 'rule_version_not_reviewable' using errcode = '23514';
    end if;
    select r.rule_version_id, r.content_sha256, r.passed,
           r.cross_insurer_passed, r.field_consistency_passed,
           r.premium_reconciled, r.issue_date_verified,
           r.identity_guards_passed, r.holdout_sealed,
           r.passed_case_keys
      into run_record
      from policy_learning_private.regression_runs r
     where r.id = new.regression_run_id;

    if not found or run_record.rule_version_id <> new.rule_version_id
       or run_record.content_sha256 <> expected_content_hash
       or not (run_record.passed and run_record.cross_insurer_passed
           and run_record.field_consistency_passed
           and run_record.premium_reconciled
           and run_record.issue_date_verified
           and run_record.identity_guards_passed
           and run_record.holdout_sealed)
    then
      raise exception 'approval_regression_gate_failed' using errcode = '23514';
    end if;

    select count(distinct ec.document_sha256)
      into positive_documents
      from policy_learning_private.rule_case_links l
      join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
     where l.rule_version_id = new.rule_version_id
       and l.case_kind = 'positive'
       and ec.source_identity_verified and ec.field_evidence_verified;

    select count(distinct ec.document_sha256)
      into negative_documents
      from policy_learning_private.rule_case_links l
      join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
     where l.rule_version_id = new.rule_version_id
       and l.case_kind = 'negative'
       and ec.source_identity_verified and ec.field_evidence_verified;

    -- The regression must explicitly cover every linked training source,
    -- and cannot claim the sealed blind holdout as training evidence.
    if exists (
       select 1 from policy_learning_private.rule_case_links l
       join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
       where l.rule_version_id = new.rule_version_id
         and ((l.case_kind in ('positive','negative')
               and not (run_record.passed_case_keys ? ec.case_key))
              or (l.case_kind='blind_holdout'
                  and run_record.passed_case_keys ? ec.case_key))
    ) or exists (
       select 1 from jsonb_array_elements_text(run_record.passed_case_keys) k(case_key)
       group by k.case_key having count(*) > 1
    ) then
      raise exception 'regression_case_coverage_invalid' using errcode = '23514';
    end if;
    if positive_documents < 2 or negative_documents < 1 then
      raise exception 'insufficient_distinct_source_pdf_evidence' using errcode = '23514';
    end if;
    -- A PDF cannot simultaneously serve as positive and negative truth.
    if exists (
      select 1
        from policy_learning_private.rule_case_links p
        join policy_learning_private.evidence_cases ep on ep.id = p.evidence_case_id
        join policy_learning_private.rule_case_links n
          on n.rule_version_id = p.rule_version_id and n.case_kind = 'negative'
        join policy_learning_private.evidence_cases en
          on en.id = n.evidence_case_id
       where p.rule_version_id = new.rule_version_id
         and p.case_kind = 'positive'
         and ep.document_sha256 = en.document_sha256
    ) then
      raise exception 'contradictory_positive_negative_pdf_evidence' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger policy_learning_review_evidence_guard
before insert on policy_learning_private.review_decisions
for each row execute function policy_learning_private.enforce_review_approval();

-- One approved review per immutable rule revision.
create unique index policy_learning_only_one_approved_review
  on policy_learning_private.review_decisions(rule_version_id)
  where decision = 'approved';

-- No activation can reference an unapproved version; rollback must also
-- point to a previously reviewed/approved rule revision.
create function policy_learning_private.enforce_approved_activation()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
begin
  if new.action in ('approved_for_extraction','rolled_back','shadow_enabled')
     and not exists (
       select 1
         from policy_learning_private.review_decisions d
        where d.rule_version_id = new.rule_version_id
          and d.decision = 'approved'
     ) then
    raise exception 'cannot_activate_unapproved_rule' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger policy_learning_activation_requires_review
before insert on policy_learning_private.activation_events
for each row execute function policy_learning_private.enforce_approved_activation();

-- Explicitly revoke PUBLIC function execution defaults, not just table grants.
revoke all on all functions in schema policy_learning_private
  from public, anon, authenticated, service_role;

-- No browser or API role may read or modify this schema, even if
-- a deployment later grants schema USAGE accidentally.
alter table policy_learning_private.review_authorizations enable row level security;
alter table policy_learning_private.rule_families enable row level security;
alter table policy_learning_private.rule_versions enable row level security;
alter table policy_learning_private.evidence_cases enable row level security;
alter table policy_learning_private.rule_case_links enable row level security;
alter table policy_learning_private.regression_runs enable row level security;
alter table policy_learning_private.review_decisions enable row level security;
alter table policy_learning_private.activation_events enable row level security;
alter table policy_learning_private.shadow_aggregates enable row level security;

alter table policy_learning_private.review_authorizations force row level security;
alter table policy_learning_private.rule_families force row level security;
alter table policy_learning_private.rule_versions force row level security;
alter table policy_learning_private.evidence_cases force row level security;
alter table policy_learning_private.rule_case_links force row level security;
alter table policy_learning_private.regression_runs force row level security;
alter table policy_learning_private.review_decisions force row level security;
alter table policy_learning_private.activation_events force row level security;
alter table policy_learning_private.shadow_aggregates force row level security;

revoke all on all tables in schema policy_learning_private from public, anon, authenticated, service_role;
revoke all on all sequences in schema policy_learning_private from public, anon, authenticated, service_role;

-- No RLS policies and no privileged write functions are added deliberately:
-- independent, server-authorized approval API is a separate gated milestone.
commit;
),
 document_sha256 text not null check (document_sha256 ~ '^[a-f0-9]{64}$'),
 document_revision integer not null check (document_revision >= 1),
 native_parser_id text not null check (native_parser_id ~ '^[a-z][a-z0-9_]{3,119}$'),
 native_parser_version text not null check (native_parser_version ~ '^[a-zA-Z0-9._-]{1,80}$'),
 verified_by uuid not null,
 verified_at timestamptz not null,
 source_identity_verified boolean not null check (source_identity_verified),
 field_evidence_verified boolean not null check (field_evidence_verified),
 created_at timestamptz not null default now(),
 unique(document_sha256,document_revision,native_parser_id,native_parser_version)
);

create table if not exists policy_learning_private.rule_case_links (
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 evidence_case_id uuid not null references policy_learning_private.evidence_cases(id) on delete restrict,
 case_kind text not null check (case_kind in ('positive','negative','blind_holdout')),
 attached_at timestamptz not null default now(),
 primary key(rule_version_id,evidence_case_id)
);

create table if not exists policy_learning_private.regression_runs (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 content_sha256 text not null check (content_sha256 ~ '^[a-f0-9]{64}$'),
 code_commit_sha text not null check (code_commit_sha ~ '^[a-f0-9]{40}$'),
 parser_version text not null check (parser_version ~ '^[a-zA-Z0-9._-]{1,80}$'),
 passed boolean not null,
 cross_insurer_passed boolean not null,
 field_consistency_passed boolean not null,
 premium_reconciled boolean not null,
 issue_date_verified boolean not null,
 identity_guards_passed boolean not null,
 holdout_sealed boolean not null,
 passed_case_keys jsonb not null check (jsonb_typeof(passed_case_keys)='array' and jsonb_array_length(passed_case_keys) between 1 and 100),
 counts jsonb not null default '{}'::jsonb check (jsonb_typeof(counts)='object'),
 created_at timestamptz not null default now()
);

create table if not exists policy_learning_private.review_decisions (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 reviewed_by uuid not null,
 decision text not null check (decision in ('approved','rejected','needs_changes')),
 reason_code text not null check (reason_code ~ '^[a-z0-9_]{3,100}$'),
 regression_run_id uuid references policy_learning_private.regression_runs(id) on delete restrict,
 candidate_content_sha256 text not null check (candidate_content_sha256 ~ '^[a-f0-9]{64}$'),
 decided_at timestamptz not null default now()
);

create table if not exists policy_learning_private.activation_events (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid not null references policy_learning_private.rule_versions(id) on delete restrict,
 action text not null check (action in ('shadow_enabled','approved_for_extraction','paused','retired','rolled_back')),
 release_commit_sha text not null check (release_commit_sha ~ '^[a-f0-9]{40}$'),
 actor_id uuid not null,
 event_at timestamptz not null default now()
);

create table if not exists policy_learning_private.shadow_aggregates (
 id uuid primary key default gen_random_uuid(),
 rule_version_id uuid references policy_learning_private.rule_versions(id) on delete restrict,
 bucket_start timestamptz not null,
 parser_family text not null check (parser_family ~ '^[a-z0-9_]{3,120}$'),
 outcome text not null check (outcome in ('same','divergent','unmatched','source_unverified')),
 observation_count integer not null check (observation_count >= 0),
 unique(rule_version_id,bucket_start,parser_family,outcome)
);


-- Event and evidence records are append-only even if a future privileged
-- runtime accidentally receives table UPDATE/DELETE grants.
-- SECURITY INVOKER: these triggers do not acquire creator privileges.
create function policy_learning_private.reject_record_mutation()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
begin
  raise exception 'policy_learning_record_immutable' using errcode = '23514';
end;
$$;

create trigger policy_learning_rule_version_immutable
before update or delete on policy_learning_private.rule_versions
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_case_immutable
before update or delete on policy_learning_private.evidence_cases
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_case_link_immutable
before update or delete on policy_learning_private.rule_case_links
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_regression_immutable
before update or delete on policy_learning_private.regression_runs
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_review_immutable
before update or delete on policy_learning_private.review_decisions
for each row execute function policy_learning_private.reject_record_mutation();

create trigger policy_learning_activation_immutable
before update or delete on policy_learning_private.activation_events
for each row execute function policy_learning_private.reject_record_mutation();

-- Privilege-separated review guard. Does NOT establish PDF authenticity or
-- source authority; trusted server must still verify current original PDFs
-- and reviewer identity. Count only *distinct, verifier-attested* source PDFs.
create function policy_learning_private.enforce_review_approval()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
declare
  proposed_by_id uuid;
  expected_content_hash text;
  candidate_state text;
  run_record record;
  positive_documents integer;
  negative_documents integer;
begin
  select rv.proposed_by, rv.content_sha256, rv.state
    into proposed_by_id, expected_content_hash, candidate_state
    from policy_learning_private.rule_versions rv
   where rv.id = new.rule_version_id;

  if proposed_by_id is null then
    raise exception 'rule_version_missing' using errcode = '23503';
  end if;
  if new.reviewed_by = proposed_by_id then
    raise exception 'proposer_cannot_review' using errcode = '23514';
  end if;
  if not exists (
     select 1 from policy_learning_private.review_authorizations a
     where a.actor_id = new.reviewed_by and a.can_approve = true
       and a.active = true and a.revoked_at is null
  ) then
    raise exception 'native_learning_reviewer_not_authorized' using errcode = '23514';
  end if;
  if new.candidate_content_sha256 <> expected_content_hash then
    raise exception 'candidate_content_hash_mismatch' using errcode = '23514';
  end if;

  if new.decision = 'approved' then
    if candidate_state not in ('candidate','under_review') then
      raise exception 'rule_version_not_reviewable' using errcode = '23514';
    end if;
    select r.rule_version_id, r.content_sha256, r.passed,
           r.cross_insurer_passed, r.field_consistency_passed,
           r.premium_reconciled, r.issue_date_verified,
           r.identity_guards_passed, r.holdout_sealed,
           r.passed_case_keys
      into run_record
      from policy_learning_private.regression_runs r
     where r.id = new.regression_run_id;

    if not found or run_record.rule_version_id <> new.rule_version_id
       or run_record.content_sha256 <> expected_content_hash
       or not (run_record.passed and run_record.cross_insurer_passed
           and run_record.field_consistency_passed
           and run_record.premium_reconciled
           and run_record.issue_date_verified
           and run_record.identity_guards_passed
           and run_record.holdout_sealed)
    then
      raise exception 'approval_regression_gate_failed' using errcode = '23514';
    end if;

    select count(distinct ec.document_sha256)
      into positive_documents
      from policy_learning_private.rule_case_links l
      join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
     where l.rule_version_id = new.rule_version_id
       and l.case_kind = 'positive'
       and ec.source_identity_verified and ec.field_evidence_verified;

    select count(distinct ec.document_sha256)
      into negative_documents
      from policy_learning_private.rule_case_links l
      join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
     where l.rule_version_id = new.rule_version_id
       and l.case_kind = 'negative'
       and ec.source_identity_verified and ec.field_evidence_verified;

    -- The regression must explicitly cover every linked training source,
    -- and cannot claim the sealed blind holdout as training evidence.
    if exists (
       select 1 from policy_learning_private.rule_case_links l
       join policy_learning_private.evidence_cases ec on ec.id = l.evidence_case_id
       where l.rule_version_id = new.rule_version_id
         and ((l.case_kind in ('positive','negative')
               and not (run_record.passed_case_keys ? ec.case_key))
              or (l.case_kind='blind_holdout'
                  and run_record.passed_case_keys ? ec.case_key))
    ) or exists (
       select 1 from jsonb_array_elements_text(run_record.passed_case_keys) k(case_key)
       group by k.case_key having count(*) > 1
    ) then
      raise exception 'regression_case_coverage_invalid' using errcode = '23514';
    end if;
    if positive_documents < 2 or negative_documents < 1 then
      raise exception 'insufficient_distinct_source_pdf_evidence' using errcode = '23514';
    end if;
    -- A PDF cannot simultaneously serve as positive and negative truth.
    if exists (
      select 1
        from policy_learning_private.rule_case_links p
        join policy_learning_private.evidence_cases ep on ep.id = p.evidence_case_id
        join policy_learning_private.rule_case_links n
          on n.rule_version_id = p.rule_version_id and n.case_kind = 'negative'
        join policy_learning_private.evidence_cases en
          on en.id = n.evidence_case_id
       where p.rule_version_id = new.rule_version_id
         and p.case_kind = 'positive'
         and ep.document_sha256 = en.document_sha256
    ) then
      raise exception 'contradictory_positive_negative_pdf_evidence' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;

create trigger policy_learning_review_evidence_guard
before insert on policy_learning_private.review_decisions
for each row execute function policy_learning_private.enforce_review_approval();

-- One approved review per immutable rule revision.
create unique index policy_learning_only_one_approved_review
  on policy_learning_private.review_decisions(rule_version_id)
  where decision = 'approved';

-- No activation can reference an unapproved version; rollback must also
-- point to a previously reviewed/approved rule revision.
create function policy_learning_private.enforce_approved_activation()
returns trigger
language plpgsql
security invoker
set search_path = pg_catalog, policy_learning_private
as $$
begin
  if new.action in ('approved_for_extraction','rolled_back','shadow_enabled')
     and not exists (
       select 1
         from policy_learning_private.review_decisions d
        where d.rule_version_id = new.rule_version_id
          and d.decision = 'approved'
     ) then
    raise exception 'cannot_activate_unapproved_rule' using errcode = '23514';
  end if;
  return new;
end;
$$;

create trigger policy_learning_activation_requires_review
before insert on policy_learning_private.activation_events
for each row execute function policy_learning_private.enforce_approved_activation();

-- Explicitly revoke PUBLIC function execution defaults, not just table grants.
revoke all on all functions in schema policy_learning_private
  from public, anon, authenticated, service_role;

-- No browser or API role may read or modify this schema, even if
-- a deployment later grants schema USAGE accidentally.
alter table policy_learning_private.review_authorizations enable row level security;
alter table policy_learning_private.rule_families enable row level security;
alter table policy_learning_private.rule_versions enable row level security;
alter table policy_learning_private.evidence_cases enable row level security;
alter table policy_learning_private.rule_case_links enable row level security;
alter table policy_learning_private.regression_runs enable row level security;
alter table policy_learning_private.review_decisions enable row level security;
alter table policy_learning_private.activation_events enable row level security;
alter table policy_learning_private.shadow_aggregates enable row level security;

alter table policy_learning_private.review_authorizations force row level security;
alter table policy_learning_private.rule_families force row level security;
alter table policy_learning_private.rule_versions force row level security;
alter table policy_learning_private.evidence_cases force row level security;
alter table policy_learning_private.rule_case_links force row level security;
alter table policy_learning_private.regression_runs force row level security;
alter table policy_learning_private.review_decisions force row level security;
alter table policy_learning_private.activation_events force row level security;
alter table policy_learning_private.shadow_aggregates force row level security;

revoke all on all tables in schema policy_learning_private from public, anon, authenticated, service_role;
revoke all on all sequences in schema policy_learning_private from public, anon, authenticated, service_role;

-- No RLS policies and no privileged write functions are added deliberately:
-- independent, server-authorized approval API is a separate gated milestone.
commit;
