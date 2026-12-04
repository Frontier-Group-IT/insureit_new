-- Display-only immutable duplicate match explanation. Does not change booking rules.
-- Written only by the service-side AI queue after a confirmed duplicate CAS.
CREATE TABLE IF NOT EXISTS public.policy_intake_ai_duplicate_match_evidence (
  intake_id uuid PRIMARY KEY REFERENCES public.policy_intake_requests(id),
  document_id uuid NOT NULL REFERENCES public.policy_intake_documents(id),
  normalized_policy_number text NOT NULL CHECK(normalized_policy_number ~ '^[A-Z0-9]{5,100}$'),
  match_kind text NOT NULL CHECK(match_kind IN ('registered_policy','earlier_intake')),
  matched_policy_id uuid NULL REFERENCES public.policies(id),
  matched_intake_id uuid NULL REFERENCES public.policy_intake_requests(id),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_duplicate_match_one_target CHECK (
    (match_kind='registered_policy' AND matched_policy_id IS NOT NULL AND matched_intake_id IS NULL)
    OR (match_kind='earlier_intake' AND matched_intake_id IS NOT NULL AND matched_policy_id IS NULL)
  ),
  CONSTRAINT ai_duplicate_not_self CHECK (matched_intake_id IS NULL OR matched_intake_id<>intake_id)
);
ALTER TABLE public.policy_intake_ai_duplicate_match_evidence ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.policy_intake_ai_duplicate_match_evidence FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT ON public.policy_intake_ai_duplicate_match_evidence TO service_role;
COMMENT ON TABLE public.policy_intake_ai_duplicate_match_evidence IS
  'Read-only original-queue duplicate explanation, recorded after successful duplicate state CAS; no booking or intake status changes.';
