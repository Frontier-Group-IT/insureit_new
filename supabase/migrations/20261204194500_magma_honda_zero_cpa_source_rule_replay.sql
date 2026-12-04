-- Versioned source-only replay for the original Magma Honda exact owner-PA
-- declaration. The existing n8n parser is unchanged. The current PDF must
-- independently pass the new original-source certificate and 18-check guard.
-- No manual drafts, terminal booking attempts or other insurers are reset.
do $guard$
begin
 if to_regclass('public.policy_intake_ai_rulepack_registry') is null
   or to_regclass('public.policy_intake_ai_rulepack_replays') is null
   or to_regprocedure('public.requeue_ai_policy_rulepack_v1(integer)') is null
 then raise exception 'magma_honda_replay_requires_rulepack_v1'; end if;
end;
$guard$;
insert into public.policy_intake_ai_rulepack_registry
  (rule_id,rule_revision,prior_error_code,is_enabled)
values ('magma_honda_zero_cpa_declared_v1',1,
        'held_magma_package_or_cpa_conflict',true)
on conflict (rule_id,rule_revision) do nothing;
