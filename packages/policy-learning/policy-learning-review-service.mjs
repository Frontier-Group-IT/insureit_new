import {preflightNativeRulePromotion} from "./policy-learning-evidence-gate.mjs";

/**
 * Server-side orchestration CONTRACT. No DB connection, route, or migration
 * shipped here. Dependency implementations must be trusted server-only:
 *  - identity.resolveActor: authenticates a real server session, returns a UUID
 *    and approval-capable authorization from protected membership records;
 *  - repository.loadReviewSnapshot: returns a version-pinned private DB view
 *    of rule, independent source evidence and regression, not client JSON;
 *  - repository.commitReviewedApproval: executes an atomic, independently
 *    revalidated SQL transaction with optimistic version/hash checking.
 *
 * This module cannot authenticate callers, independently inspect PDFs, or
 * turn a preflight result into an approval. It fails closed on every uncertain
 * state. Future routes must not inject untrusted implementations.
 */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const SHA256=/^[a-f0-9]{64}$/;
const REASON=/^[a-z0-9_]{3,100}$/;
const ALLOWED_INPUT=new Set(["ruleVersionId","expectedContentSha256","reasonCode"]);
const deny=(reason)=>Object.freeze({
  status:"review_required",reason,approved:false,activated:false,
  bookingAllowed:false,writeAllowed:false
});
const uuid=x=>typeof x==="string"&&UUID.test(x);
function requireTrustedDependencies(dependencies) {
  if(!dependencies || typeof dependencies!=="object" ||
      typeof dependencies.identity?.resolveActor!=="function" ||
      typeof dependencies.repository?.loadReviewSnapshot!=="function" ||
      typeof dependencies.repository?.commitReviewedApproval!=="function")
    throw new Error("trusted_server_dependencies_required");
}
export function makeNativeReviewService(dependencies) {
  requireTrustedDependencies(dependencies);
  return Object.freeze({
    /**
     * NEVER accept reviewerId, case rows, verdicts or source attestation from
     * request data. Resolve them from authenticated protected server state.
     */
    async requestApproval({session,request}) {
      if(!request || typeof request!=="object" || Array.isArray(request) ||
        Object.keys(request).some(k=>!ALLOWED_INPUT.has(k)) ||
        !uuid(request.ruleVersionId) ||
        typeof request.expectedContentSha256!=="string" ||
        !SHA256.test(request.expectedContentSha256) ||
        !REASON.test(request.reasonCode??""))
        return deny("invalid_or_untrusted_review_request");

      let actor;
      try {actor=await dependencies.identity.resolveActor(session);} catch {
        return deny("reviewer_authentication_failed");
      }
      if(!actor || !uuid(actor.id) || actor.canApproveNativeLearning!==true ||
        actor.active!==true)
        return deny("reviewer_not_authorized");

      let snapshot;
      try {snapshot=await dependencies.repository.loadReviewSnapshot({
        ruleVersionId:request.ruleVersionId
      });} catch {
        return deny("trusted_evidence_unavailable");
      }
      if(!snapshot || snapshot.ruleVersionId!==request.ruleVersionId ||
        snapshot.contentSha256!==request.expectedContentSha256 ||
        !uuid(snapshot.proposedBy) || !Array.isArray(snapshot.trainingCases) ||
        !snapshot.candidate || !snapshot.regression)
        return deny("rule_revision_or_evidence_mismatch");

      // The repository must source cases from private, source-verified records;
      // repeated or model-provided metadata is not independent PDF evidence.
      const verdict=preflightNativeRulePromotion({
        candidate:snapshot.candidate,
        trainingCases:snapshot.trainingCases,
        regression:snapshot.regression,
        requestedBy:snapshot.proposedBy,
        reviewerId:actor.id
      });
      if(verdict.eligibleForHumanReview!==true)
        return deny(verdict.reason);

      try {
        const committed=await dependencies.repository.commitReviewedApproval({
          ruleVersionId:request.ruleVersionId,
          contentSha256:request.expectedContentSha256,
          reviewerId:actor.id,
          reasonCode:request.reasonCode,
          regressionRunId:snapshot.regressionRunId,
          // These are NOT merely advisory. The DB transaction must reread
          // evidence, enforce proposer separation and verify all guards.
          requireAtomicRevalidation:true,
          activate:false
        });
        if(committed?.status!=="approved" || committed?.activationPerformed!==false)
          return deny("approval_transaction_not_confirmed");
      } catch {
        return deny("approval_transaction_failed_or_conflicted");
      }

      // Approval is historical authority only, NOT activation, extraction
      // success, PDF validity for another document, or booking permission.
      return Object.freeze({
        status:"approved_for_future_release_review",
        approved:true,activated:false,bookingAllowed:false,
        writeAllowed:false,ruleVersionId:request.ruleVersionId
      });
    }
  });
}
