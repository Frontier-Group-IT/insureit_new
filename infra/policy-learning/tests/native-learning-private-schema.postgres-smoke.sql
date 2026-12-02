-- Run ONLY in disposable PostgreSQL CI after draft schema has been loaded.
-- API roles anon, authenticated, service_role must be created first by CI.
do $$
declare
  tab_count int;
  family_id uuid;
  version_id uuid;
  unapproved_id uuid;
  regression_id uuid;
  contradictory_run_id uuid;
  foreign_product_case_id uuid;
  incomplete_run_id uuid;
  positive_a uuid;
  positive_b uuid;
  negative_a uuid;
  approved_id uuid;
  proposer uuid := '00000000-0000-4000-8000-000000000001';
  reviewer uuid := '00000000-0000-4000-8000-000000000002';
begin
  if has_schema_privilege('anon','policy_learning_private','USAGE')
     or has_schema_privilege('authenticated','policy_learning_private','USAGE')
     or has_schema_privilege('service_role','policy_learning_private','USAGE') then
    raise exception 'API role received private schema USAGE';
  end if;

  select count(*) into tab_count
    from pg_class c
    join pg_namespace n on n.oid=c.relnamespace
   where n.nspname='policy_learning_private'
     and c.relkind='r' and c.relrowsecurity and c.relforcerowsecurity;
  if tab_count<>9 then
    raise exception 'expected 9 forced-RLS tables, got %',tab_count;
  end if;
  if has_table_privilege('anon','policy_learning_private.rule_versions','SELECT')
     or has_table_privilege('authenticated','policy_learning_private.review_decisions','INSERT')
     or has_table_privilege('service_role','policy_learning_private.activation_events','INSERT') then
    raise exception 'API role received private table privilege';
  end if;
  if exists (
    select 1 from pg_policies where schemaname='policy_learning_private'
  ) then raise exception 'private schema must contain no browser policies'; end if;

  insert into policy_learning_private.rule_families
    (family_key,insurer_code,product_code,parser_contract,created_by)
    values('fictional_saod','fictional','saod','native-18',proposer)
    returning id into family_id;

  insert into policy_learning_private.rule_versions
    (family_id,version,state,signals,content_sha256,proposed_by)
    values(family_id,1,'candidate',
      '[{"field":"insurer","op":"equals","value":"Fictional"},{"field":"product","op":"equals","value":"SAOD"},{"field":"text","op":"contains","value":"OWN DAMAGE SCHEDULE"}]'::jsonb,
      repeat('a',64),proposer)
    returning id into version_id;

  insert into policy_learning_private.rule_versions
    (family_id,version,state,signals,content_sha256,proposed_by)
    values(family_id,2,'candidate',
      '[{"field":"insurer","op":"equals","value":"Fictional"},{"field":"product","op":"equals","value":"SAOD"},{"field":"text","op":"contains","value":"PACKAGE SCHEDULE"}]'::jsonb,
      repeat('e',64),proposer)
    returning id into unapproved_id;

  insert into policy_learning_private.evidence_cases
    (case_key,insurer_code,product_code,document_sha256,document_revision,native_parser_id,native_parser_version,
     verified_by,verified_at,source_identity_verified,field_evidence_verified)
    values
    ('sample_positive_a','fictional','saod',repeat('b',64),1,'fictional_native_parser','v1',reviewer,now(),true,true)
    returning id into positive_a;
  insert into policy_learning_private.evidence_cases
    (case_key,insurer_code,product_code,document_sha256,document_revision,native_parser_id,native_parser_version,
     verified_by,verified_at,source_identity_verified,field_evidence_verified)
    values
    ('sample_positive_b','fictional','saod',repeat('c',64),1,'fictional_native_parser','v1',reviewer,now(),true,true)
    returning id into positive_b;
  insert into policy_learning_private.evidence_cases
    (case_key,insurer_code,product_code,document_sha256,document_revision,native_parser_id,native_parser_version,
     verified_by,verified_at,source_identity_verified,field_evidence_verified)
    values
    ('sample_negative_a','fictional','saod',repeat('d',64),1,'fictional_native_parser','v1',reviewer,now(),true,true)
    returning id into negative_a;

  insert into policy_learning_private.rule_case_links(rule_version_id,evidence_case_id,case_kind)
    values(version_id,positive_a,'positive'),(version_id,positive_b,'positive'),
          (version_id,negative_a,'negative');

  insert into policy_learning_private.regression_runs
    (rule_version_id,content_sha256,code_commit_sha,parser_version,passed,
     cross_insurer_passed,field_consistency_passed,premium_reconciled,
     issue_date_verified,identity_guards_passed,holdout_sealed,passed_case_keys)
    values(version_id,repeat('a',64),repeat('f',40),'v1',true,
           true,true,true,true,true,true,
           '["sample_positive_a","sample_positive_b","sample_negative_a"]'::jsonb)
    returning id into regression_id;

  -- An unlisted reviewer cannot approve even a valid source-backed rule.
  begin
    insert into policy_learning_private.review_decisions
      (rule_version_id,reviewed_by,decision,reason_code,regression_run_id,candidate_content_sha256)
      values(version_id,reviewer,'approved','all_gates_passed',regression_id,repeat('a',64));
    raise exception 'unlisted reviewer unexpectedly approved';
  exception when check_violation then
    if sqlerrm <> 'native_learning_reviewer_not_authorized' then raise; end if;
  end;

  -- Authorized reviewer grants must be independent from the actor granted.
  insert into policy_learning_private.review_authorizations
    (actor_id,can_approve,active,granted_by)
    values(reviewer,true,true,proposer);

  -- Approval is not allowed from the original proposer.
  begin
    insert into policy_learning_private.review_decisions
      (rule_version_id,reviewed_by,decision,reason_code,regression_run_id,candidate_content_sha256)
      values(version_id,proposer,'approved','all_gates_passed',regression_id,repeat('a',64));
    raise exception 'proposer approval unexpectedly succeeded';
  exception when check_violation then
    if sqlerrm <> 'proposer_cannot_review' then raise; end if;
  end;

  -- Missing / invalid linked regression must be rejected.
  begin
    insert into policy_learning_private.review_decisions
      (rule_version_id,reviewed_by,decision,reason_code,candidate_content_sha256)
      values(version_id,reviewer,'approved','all_gates_passed',repeat('a',64));
    raise exception 'missing regression unexpectedly succeeded';
  exception when check_violation then
    if sqlerrm <> 'approval_regression_gate_failed' then raise; end if;
  end;

  -- A passing run cannot hide omitted positive/negative source PDFs.
  insert into policy_learning_private.regression_runs
    (rule_version_id,content_sha256,code_commit_sha,parser_version,passed,
     cross_insurer_passed,field_consistency_passed,premium_reconciled,
     issue_date_verified,identity_guards_passed,holdout_sealed,passed_case_keys)
    values(version_id,repeat('a',64),repeat('f',40),'v1',true,
           true,true,true,true,true,true,
           '["sample_positive_a","sample_positive_b"]'::jsonb)
    returning id into incomplete_run_id;
  begin
    insert into policy_learning_private.review_decisions
      (rule_version_id,reviewed_by,decision,reason_code,regression_run_id,candidate_content_sha256)
      values(version_id,reviewer,'approved','all_gates_passed',incomplete_run_id,repeat('a',64));
    raise exception 'incomplete case coverage unexpectedly approved';
  exception when check_violation then
    if sqlerrm <> 'regression_case_coverage_invalid' then raise; end if;
  end;

  -- Only independently reviewed version may be activated.
  begin
    insert into policy_learning_private.activation_events
      (rule_version_id,action,release_commit_sha,actor_id)
      values(unapproved_id,'approved_for_extraction',repeat('f',40),reviewer);
    raise exception 'unapproved activation unexpectedly succeeded';
  exception when check_violation then
    if sqlerrm <> 'cannot_activate_unapproved_rule' then raise; end if;
  end;

  -- A source-backed independent reviewer with matching regression is allowed.
  insert into policy_learning_private.review_decisions
    (rule_version_id,reviewed_by,decision,reason_code,regression_run_id,candidate_content_sha256)
    values(version_id,reviewer,'approved','all_gates_passed',regression_id,repeat('a',64))
    returning id into approved_id;
  insert into policy_learning_private.activation_events
    (rule_version_id,action,release_commit_sha,actor_id)
    values(version_id,'shadow_enabled',repeat('f',40),reviewer);

  -- Approval history must not be mutable.
  begin
    update policy_learning_private.review_decisions set reason_code='tampered' where id=approved_id;
    raise exception 'approval update unexpectedly succeeded';
  exception when check_violation then
    if sqlerrm <> 'policy_learning_record_immutable' then raise; end if;
  end;

  -- A revoked reviewer cannot make a new approval, even if authenticated.
  update policy_learning_private.review_authorizations
     set active=false,revoked_at=now() where actor_id=reviewer;
  begin
    insert into policy_learning_private.review_decisions
      (rule_version_id,reviewed_by,decision,reason_code,regression_run_id,candidate_content_sha256)
      values(unapproved_id,reviewer,'needs_changes','review_required',null,repeat('e',64));
    raise exception 'revoked reviewer unexpectedly acted';
  exception when check_violation then
    if sqlerrm <> 'native_learning_reviewer_not_authorized' then raise; end if;
  end;
  update policy_learning_private.review_authorizations
     set active=true,revoked_at=null where actor_id=reviewer;

  -- Evidence and rules remain immutable after submission.
  begin
    delete from policy_learning_private.evidence_cases where id=positive_a;
    raise exception 'evidence delete unexpectedly succeeded';
  exception when check_violation then
    if sqlerrm <> 'policy_learning_record_immutable' then raise; end if;
  end;

  -- Cannot introduce a conflicting positive vs negative document fingerprint.
  insert into policy_learning_private.evidence_cases
    (case_key,insurer_code,product_code,document_sha256,document_revision,native_parser_id,native_parser_version,
     verified_by,verified_at,source_identity_verified,field_evidence_verified)
    values('same_pdf_new_revision','fictional','saod',repeat('b',64),2,'fictional_native_parser','v1',
           reviewer,now(),true,true)
    returning id into negative_a;
  -- Two source PDFs cannot give contradictory positive/negative labels,
  -- even when different revisions let both evidence records coexist.
  insert into policy_learning_private.rule_case_links(rule_version_id,evidence_case_id,case_kind)
    values(unapproved_id,positive_a,'positive'),
          (unapproved_id,positive_b,'positive'),
          (unapproved_id,negative_a,'negative');
  insert into policy_learning_private.regression_runs
    (rule_version_id,content_sha256,code_commit_sha,parser_version,passed,
     cross_insurer_passed,field_consistency_passed,premium_reconciled,
     issue_date_verified,identity_guards_passed,holdout_sealed,passed_case_keys)
    values(unapproved_id,repeat('e',64),repeat('f',40),'v1',true,
           true,true,true,true,true,true,
           '["sample_positive_a","sample_positive_b","same_pdf_new_revision"]'::jsonb)
    returning id into contradictory_run_id;
  begin
    insert into policy_learning_private.review_decisions
      (rule_version_id,reviewed_by,decision,reason_code,regression_run_id,candidate_content_sha256)
      values(unapproved_id,reviewer,'approved','all_gates_passed',
             contradictory_run_id,repeat('e',64));
    raise exception 'contradictory evidence unexpectedly approved';
  exception when check_violation then
    if sqlerrm <> 'contradictory_positive_negative_pdf_evidence' then raise; end if;
  end;
  -- A verified PDF from another insurer/product cannot approve this rule.
  insert into policy_learning_private.evidence_cases
    (case_key,insurer_code,product_code,document_sha256,document_revision,native_parser_id,native_parser_version,
     verified_by,verified_at,source_identity_verified,field_evidence_verified)
    values('foreign_product_case','fictional','package',repeat('a',64),1,'fictional_native_parser','v1',
           reviewer,now(),true,true)
    returning id into foreign_product_case_id;
  insert into policy_learning_private.rule_case_links(rule_version_id,evidence_case_id,case_kind)
    values(unapproved_id,foreign_product_case_id,'positive');
  begin
    insert into policy_learning_private.review_decisions
      (rule_version_id,reviewed_by,decision,reason_code,regression_run_id,candidate_content_sha256)
      values(unapproved_id,reviewer,'approved','all_gates_passed',contradictory_run_id,repeat('e',64));
    raise exception 'foreign insurer/product evidence unexpectedly approved';
  exception when check_violation then
    if sqlerrm <> 'cross_insurer_or_product_evidence' then raise; end if;
  end;
end;
$$;
