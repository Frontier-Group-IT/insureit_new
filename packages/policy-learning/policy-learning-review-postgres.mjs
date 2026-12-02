/**
 * Trusted-server PostgreSQL repository adapter. Not mounted in any web route.
 * Caller must supply a private pool; browser credentials are NEVER accepted.
 * Identity and PDF evidence must be verified by separately trusted services.
 */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HASH=/^[a-f0-9]{64}$/;
const REASON=/^[a-z0-9_]{3,100}$/;
const only=rows=>Array.isArray(rows)&&rows.length===1?rows[0]:null;
export function createNativeLearningPostgresRepository(pool) {
  if(!pool || typeof pool.connect!=="function") throw Error("private_pg_pool_required");
  return Object.freeze({
    async lookupApprovalGrant(actorId) {
      if(!UUID.test(actorId??"")) throw Error("invalid_approver_id");
      const db=await pool.connect();
      try {
        const row=only((await db.query({
          text:"select actor_id,can_approve,active,granted_by,revoked_at from policy_learning_private.review_authorizations where actor_id=$1",
          values:[actorId]
        })).rows);
        if(!row) return null;
        return {
          actorId:row.actor_id,canApprove:row.can_approve===true,
          active:row.active===true,grantedBy:row.granted_by,
          revokedAt:row.revoked_at??null
        };
      } finally {db.release();}
    },
    async loadReviewSnapshot({ruleVersionId}) {
      if(!UUID.test(ruleVersionId??"")) throw Error("invalid_rule_version_id");
      const db=await pool.connect();
      try {
        const rule=only((await db.query({
          text:"select rv.id,rv.version,rv.state,rv.content_sha256,rv.proposed_by,rv.signals,rf.family_key,rf.insurer_code,rf.product_code from policy_learning_private.rule_versions rv join policy_learning_private.rule_families rf on rf.id=rv.family_id where rv.id=$1",
          values:[ruleVersionId]
        })).rows);
        if(!rule || !["candidate","under_review"].includes(rule.state))
          throw Error("no_candidate_for_review");
        const cases=(await db.query({
          text:"select ec.case_key,ec.insurer_code,ec.product_code,ec.document_sha256,ec.native_parser_version,ec.verified_by,ec.verified_at,l.case_kind from policy_learning_private.rule_case_links l join policy_learning_private.evidence_cases ec on ec.id=l.evidence_case_id where l.rule_version_id=$1 and l.case_kind in ('positive','negative') and ec.source_identity_verified=true and ec.field_evidence_verified=true",
          values:[ruleVersionId]
        })).rows;
        const run=only((await db.query({
          text:"select id,parser_version,passed,cross_insurer_passed,field_consistency_passed,premium_reconciled,issue_date_verified,identity_guards_passed,holdout_sealed,passed_case_keys from policy_learning_private.regression_runs where rule_version_id=$1 and content_sha256=$2 order by created_at desc,id desc limit 1",
          values:[ruleVersionId,rule.content_sha256]
        })).rows);
        if(!run || !UUID.test(run.id??"") || !HASH.test(rule.content_sha256??"") ||
          !UUID.test(rule.proposed_by??"") || !Array.isArray(rule.signals) ||
          !Array.isArray(cases) || !Array.isArray(run.passed_case_keys) ||
          cases.some(c=>!UUID.test(c.verified_by??"")||c.native_parser_version!==run.parser_version ||
            c.insurer_code!==rule.insurer_code || c.product_code!==rule.product_code))
          throw Error("incomplete_or_mismatched_private_evidence");
        return {
          ruleVersionId,contentSha256:rule.content_sha256,proposedBy:rule.proposed_by,
          candidate:{id:rule.family_key,version:rule.version,status:"candidate",signals:rule.signals},
          trainingCases:cases.map(c=>({
            caseId:c.case_key,documentSha256:c.document_sha256,
            kind:c.case_kind,source:"current_pdf_verified",
            verifiedBy:c.verified_by,verifiedAt:new Date(c.verified_at).toISOString(),
            cohort:"training"
          })),
          regressionRunId:run.id,
          regression:{
            passed:run.passed,crossInsurerPassed:run.cross_insurer_passed,
            canonicalFieldConsistencyPassed:run.field_consistency_passed,
            premiumReconciliationPassed:run.premium_reconciled,
            issueDateRulesPassed:run.issue_date_verified,
            identityGuardsPassed:run.identity_guards_passed,
            blindHoldoutSealed:run.holdout_sealed,
            passedCaseIds:run.passed_case_keys
          }
        };
      } finally {db.release();}
    },
    async commitReviewedApproval({ruleVersionId,contentSha256,reviewerId,
      reasonCode,regressionRunId,requireAtomicRevalidation,activate}) {
      if(!UUID.test(ruleVersionId??"") || !HASH.test(contentSha256??"") ||
        !UUID.test(reviewerId??"") || !UUID.test(regressionRunId??"") ||
        !REASON.test(reasonCode??"") || requireAtomicRevalidation!==true || activate!==false)
        throw Error("invalid_private_review_commit_contract");
      const db=await pool.connect();
      let started=false;
      try {
        await db.query("BEGIN ISOLATION LEVEL SERIALIZABLE");started=true;
        const row=only((await db.query({
          text:"select content_sha256,state from policy_learning_private.rule_versions where id=$1 for update",
          values:[ruleVersionId]
        })).rows);
        if(!row || row.content_sha256!==contentSha256 ||
          !["candidate","under_review"].includes(row.state))
          throw Error("stale_rule_revision");
        const inserted=only((await db.query({
          text:"insert into policy_learning_private.review_decisions (rule_version_id,reviewed_by,decision,reason_code,regression_run_id,candidate_content_sha256) values ($1,$2,'approved',$3,$4,$5) returning id",
          values:[ruleVersionId,reviewerId,reasonCode,regressionRunId,contentSha256]
        })).rows);
        if(!inserted?.id) throw Error("approval_not_inserted");
        // SQL trigger independently verifies proposer separation, unique
        // current PDFs, all source cases, regression flags and holdout.
        await db.query("COMMIT");started=false;
        return {status:"approved",activationPerformed:false};
      } catch(e) {
        if(started) try {await db.query("ROLLBACK");} catch {}
        throw e;
      } finally {db.release();}
    }
  });
}
