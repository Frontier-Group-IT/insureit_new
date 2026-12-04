-- Enable source-only reassessment of two already isolated United India Motor
-- candidates, using the existing immutable one-use source-rulepack ledger.
-- This is NOT canonical booking authorization. No existing parser is edited.
do $m$
begin
  if to_regclass('public.policy_intake_ai_rulepack_registry') is null
    or to_regclass('public.policy_intake_ai_rulepack_replays') is null
    or to_regprocedure('public.requeue_ai_policy_rulepack_v1(integer)') is null
  then
    raise exception 'uiic_source_candidate_requires_reviewed_rulepack_v1';
  end if;
end;
$m$;
insert into public.policy_intake_ai_rulepack_registry
  (rule_id,rule_revision,prior_error_code,is_enabled)
values
 ('uiic_motorcycle_tp_source_candidate_v1',1,
  'n8n_layout_untrained_uiic_motorcycle_liability',true),
 ('uiic_private_car_bundled_source_candidate_v1',1,
  'n8n_layout_untrained_uiic_private_car_bundled',true)
on conflict (rule_id,rule_revision) do nothing;
