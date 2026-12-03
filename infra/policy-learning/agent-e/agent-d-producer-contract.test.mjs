import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=readFileSync(new URL('../../../agent-d/apps/web-portal/lib/agent-d-nonmotor-source-producer.ts',import.meta.url),'utf8');
const expected=[
 /agentDNonMotorIsolatedDatabase\(\)/,
 /INSUREIT_AGENT_D_NONMOTOR_CANDIDATE\s*!==\s*"enabled-in-isolated-test"/,
 /requireCapability\("manage_system","approve"\)/,
 /requirePolicyIntakeReviewer\(\)/,
 /requirePolicyIntakeFinalizer\(\)/,
 /requirePolicyCreator\(\)/,
 /q\.state==="verified"/,
 /q\.state==="unsupported"/,
 /!q\.lease_id&&!q\.leased_until/,
 /LEGACY_UNSUPPORTED\.has\(v\)/,
 /q\.exception_codes\?\.length===0/,
 /q\.extraction_fingerprint/,
 /admin\.storage\.from\(d\.storage_bucket\)\.download\(d\.storage_path\)/,
 /createHash\("sha256"\)/,
 /INSUREIT_AGENT_D_ORIGINAL_PDF_SHA_41FF80/,
 /INSUREIT_AGENT_D_ORIGINAL_PDF_SHA_9A7F7D/,
 /extractNativePdfTextPages\(bytes/,
 /parseAgentCCanonicalSourcePages\(pages\)/,
 /verifyAgentDOriginalN8nExecution\(/,
 /document_changed_during_certification/,
 /admin\.rpc\("certify_and_finalize_agent_d_nonmotor_v1",rpcArgs\)/,
];
test('Current Agent D server-only source-to-atomic SQL application security boundaries remain present',()=>{
 for(const re of expected)assert.match(src,re,String(re));
 assert.doesNotMatch(src,/return \{ok:true,policyId:[^}]+\};[\s\S]*admin\.rpc/);
});
test('Current original queue cannot be greenlit by this protected producer',()=>{
 const snap=JSON.parse(readFileSync(new URL('./processing-18.live-snapshot.json',import.meta.url)));
 for(const code of ['41FF80','9A7F7D']){
  const item=snap.records.find(x=>x.intake_number.endsWith(code));
  assert.equal(item.queue_state,'unsupported');
  assert.equal(item.parser_id,null);
  assert.equal(item.has_fingerprint,false);
  assert.equal(item.full_path_booking_verified,false);
 }
});
