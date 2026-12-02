/**
 * Trusted reviewer identity resolution contract.
 * Only call on the server after obtaining the access token from a protected
 * Operations session. Never accept actorId, profile or canApprove from JSON.
 *
 * The caller must provide a cryptographically verified auth/token adapter
 * and a private DB grant lookup. This file is not an HTTP route and cannot
 * read browser cookies, verify Supabase JWTs or connect to production itself.
 */
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export function createTrustedNativeReviewIdentity({authenticateAccessToken,lookupApprovalGrant}) {
  if(typeof authenticateAccessToken!=="function" || typeof lookupApprovalGrant!=="function")
    throw new Error("trusted_identity_dependencies_required");
  return Object.freeze({
    async resolveActor(session) {
      const token=session?.serverAccessToken;
      if(typeof token!=="string" || token.length<20 || token.length>8192)
        throw new Error("authenticated_operations_session_required");
      const verified=await authenticateAccessToken(token);
      if(!verified || !UUID.test(verified.userId??"") || verified.profileActive!==true ||
        verified.operationsAuthorized!==true || verified.tokenVerified!==true)
        throw new Error("operations_identity_unverified");
      // DB membership independent of a broad Operations role or JWT user_metadata.
      const grant=await lookupApprovalGrant(verified.userId);
      if(!grant || grant.actorId!==verified.userId ||
        grant.canApprove!==true || grant.active!==true ||
        grant.revokedAt!==null || !UUID.test(grant.grantedBy??"") ||
        grant.grantedBy===verified.userId)
        throw new Error("dedicated_learning_approver_grant_missing");
      return Object.freeze({
        id:verified.userId,
        active:true,
        canApproveNativeLearning:true
      });
    }
  });
}
