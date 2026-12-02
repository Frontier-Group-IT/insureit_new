-- INSUREIT native PDF learning registry: REVIEW-ONLY SCHEMA DRAFT.
-- This file is NOT in supabase/migrations, is NOT executed in production,
-- and deliberately exposes NO API privileges or policies to browser roles.
-- Before migration: run against disposable Postgres/Supabase, test RLS,
-- verify permissions, approval transactions, idempotency, rollback, advisors.
begin;

create schema if not exists policy_learning_private;
revoke all on schema policy_learning_private from public, anon, authenticated, service_role;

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
 case_key text not null unique check (case_key ~ '^[a-z0-9_-]{4,100}$'),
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

-- No browser or API role may read or modify this schema, even if
-- a deployment later grants schema USAGE accidentally.
alter table policy_learning_private.rule_families enable row level security;
alter table policy_learning_private.rule_versions enable row level security;
alter table policy_learning_private.evidence_cases enable row level security;
alter table policy_learning_private.rule_case_links enable row level security;
alter table policy_learning_private.regression_runs enable row level security;
alter table policy_learning_private.review_decisions enable row level security;
alter table policy_learning_private.activation_events enable row level security;
alter table policy_learning_private.shadow_aggregates enable row level security;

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
