import assert from "node:assert/strict";
import {makeNativeReviewService} from "./policy-learning-review-service.mjs";
import {createNativeLearningPostgresRepository} from "./policy-learning-review-postgres.mjs";
import {createTrustedNativeReviewIdentity} from "./policy-learning-review-identity.mjs";
const reviewer="11111111-1111-4111-8111-111111111111";
const proposer="22222222-2222-4222-8222-222222222222";
const ruleVersionId="33333333-3333-4333-8333-333333333333";
const regressionRunId="44444444-4444-4444-8444-444444444444";
const sha="a".repeat(64);
const cases=["positive_a","positive_b","negative_a"].map((key,i)=>({
 case_key:key,insurer_code:"fictional",product_code:"saod",document_sha256:["b","c","d"][i].repeat(64),
 case_kind:i===2?"negative":"positive",native_parser_version:"v1",
 verified_by:reviewer,verified_at:"2026-12-02T09:00:00Z"
}));
let state="ok";
const log=[];
const pool={async connect(){return {
  async query(q){
    const sql=typeof q==="string"?q:q.text;
    log.push({sql,values:q.values??[]});
    if(sql.startsWith("select actor_id,can_approve"))return {rows:[{actor_id:reviewer,can_approve:true,active:true,granted_by:proposer,revoked_at:null}]};
    if(sql.startsWith("select rv.id")) return {rows:[{
      id:ruleVersionId,version:1,state:"candidate",content_sha256:sha,proposed_by:proposer,
      family_key:"fictional_saod",insurer_code:"fictional",product_code:"saod",signals:[
        {field:"insurer",op:"equals",value:"Fictional General Insurance"},
        {field:"product",op:"equals",value:"SAOD"},
        {field:"text",op:"contains",value:"OWN DAMAGE SCHEDULE"}
      ]
    }]};
    if(sql.startsWith("select ec.case_key"))return {rows:state==="foreign_source"?cases.map((x,i)=>i===0?{...x,product_code:"package"}:x):cases};
    if(sql.startsWith("select id,parser_version"))return {rows:[{
      id:regressionRunId,parser_version:"v1",passed:true,
      cross_insurer_passed:true,field_consistency_passed:true,
      premium_reconciled:true,issue_date_verified:true,
      identity_guards_passed:true,holdout_sealed:true,
      passed_case_keys:cases.map(c=>c.case_key)
    }]};
    if(sql.startsWith("select content_sha256,state"))return {rows:[
      {content_sha256:state==="stale"?"f".repeat(64):sha,state:"candidate"}]};
    if(sql.startsWith("insert into policy_learning_private.review_decisions")) {
      if(state==="reject")throw Error("sql_trigger_rejected");
      return {rows:[{id:"55555555-5555-4555-8555-555555555555"}]};
    }
    if(["BEGIN ISOLATION LEVEL SERIALIZABLE","COMMIT","ROLLBACK"].includes(sql))
      return {rows:[]};
    throw Error("unexpected_sql");
  },
  release(){log.push({sql:"RELEASE",values:[]});}
};}};
const repository=createNativeLearningPostgresRepository(pool);
const identity=createTrustedNativeReviewIdentity({
 authenticateAccessToken:async token=>token==="z".repeat(30)?{userId:reviewer,profileActive:true,operationsAuthorized:true,tokenVerified:true}:null,
 lookupApprovalGrant:id=>repository.lookupApprovalGrant(id)
});
const service=makeNativeReviewService({
 identity,
 repository
});
const request={ruleVersionId,expectedContentSha256:sha,reasonCode:"verified_cases"};
let out=await service.requestApproval({session:{serverAccessToken:"z".repeat(30)},request});
assert.equal(out.approved,true);
assert.equal(out.activated,false);
assert.equal(out.bookingAllowed,false);
assert.equal(log.some(x=>x.sql==="COMMIT"),true);
assert.equal(log.some(x=>x.sql.includes("review_authorizations")),true);
assert.equal(log.some(x=>x.sql.includes("activation_events")),false);
const write=log.find(x=>x.sql.startsWith("insert into policy_learning_private.review_decisions"));
assert.deepEqual(write.values,[ruleVersionId,reviewer,"verified_cases",regressionRunId,sha]);
assert.equal(log.every(x=>!x.sql.includes("SECRET CUSTOMER")),true);
const spoof=await service.requestApproval({session:{serverAccessToken:"invalid",role:"super_admin",canApproveNativeLearning:true},request});
assert.equal(spoof.approved,false);
assert.equal(spoof.reason,"reviewer_authentication_failed");
state="foreign_source";log.length=0;
const wrongFamily=await service.requestApproval({session:{serverAccessToken:"z".repeat(30)},request});
assert.equal(wrongFamily.approved,false);
assert.equal(wrongFamily.reason,"trusted_evidence_unavailable");
assert.equal(log.some(x=>x.sql==="COMMIT"),false);
state="stale";log.length=0;
out=await service.requestApproval({session:{serverAccessToken:"z".repeat(30)},request});
assert.equal(out.approved,false);
assert.equal(log.some(x=>x.sql==="ROLLBACK"),true);
assert.equal(log.some(x=>x.sql==="COMMIT"),false);
state="reject";log.length=0;
out=await service.requestApproval({session:{serverAccessToken:"z".repeat(30)},request});
assert.equal(out.approved,false);
assert.equal(log.some(x=>x.sql==="ROLLBACK"),true);
assert.equal(log.some(x=>x.sql==="COMMIT"),false);
assert.equal(out.reason,"approval_transaction_failed_or_conflicted");
await assert.rejects(repository.commitReviewedApproval({
 ruleVersionId,contentSha256:sha,reviewerId:reviewer,
 reasonCode:"verified_cases",regressionRunId,
 requireAtomicRevalidation:false,activate:false
}),/invalid_private_review_commit_contract/);
assert.throws(()=>createNativeLearningPostgresRepository({}),/private_pg_pool_required/);
console.log("native learning server-only PostgreSQL adapter transactions: PASS");
