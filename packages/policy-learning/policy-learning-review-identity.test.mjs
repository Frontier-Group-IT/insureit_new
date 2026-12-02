import assert from "node:assert/strict";
import {createTrustedNativeReviewIdentity} from "./policy-learning-review-identity.mjs";
const actorId="11111111-1111-4111-8111-111111111111";
const granterId="22222222-2222-4222-8222-222222222222";
let verified={userId:actorId,profileActive:true,operationsAuthorized:true,tokenVerified:true};
let grant={actorId,canApprove:true,active:true,revokedAt:null,grantedBy:granterId};
let tokenCalls=0,grantCalls=0;
const identity=createTrustedNativeReviewIdentity({
 authenticateAccessToken:async token=>{tokenCalls++;assert.equal(token,"z".repeat(30));return verified;},
 lookupApprovalGrant:async id=>{grantCalls++;assert.equal(id,actorId);return grant;}
});
const session={serverAccessToken:"z".repeat(30),actorId:"33333333-3333-4333-8333-333333333333",
  profile:{role:"super_admin",canApproveNativeLearning:true}};
assert.deepEqual(await identity.resolveActor(session),{
 id:actorId,active:true,canApproveNativeLearning:true
});
assert.equal(tokenCalls,1);assert.equal(grantCalls,1);
async function denied() {await assert.rejects(identity.resolveActor(session));}
verified={...verified,tokenVerified:false};
grantCalls=0;await denied();assert.equal(grantCalls,0);
verified={userId:actorId,profileActive:true,operationsAuthorized:true,tokenVerified:true};
grant={...grant,active:false};await denied();
grant={...grant,active:true,revokedAt:"2026-12-02"};await denied();
grant={...grant,revokedAt:null,canApprove:false};await denied();
grant={...grant,canApprove:true,grantedBy:actorId};await denied();
grant={...grant,grantedBy:granterId,actorId:granterId};await denied();
await assert.rejects(identity.resolveActor({serverAccessToken:"too-short"}));
assert.throws(()=>createTrustedNativeReviewIdentity({}),/trusted_identity_dependencies_required/);
console.log("native private reviewer identity separation and spoofing protection: PASS");
