import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const base=new URL('../../apps/web-portal/',import.meta.url);
const read=path=>readFileSync(new URL(path,base),'utf8');
const operations=read('app/claim-documents/[id]/open/route.ts');
const customer=read('app/customer/claim-documents/[id]/open/route.ts');
const deletion=read('app/customer/(protected)/claims/[id]/stage/[stage]/delete-document-action.ts');
const workflow=read('lib/claim-workflow-access.ts');

function ordered(s,labels) {
 let index=0;
 for(const [label,pattern] of labels) {
   const rest=s.slice(index),match=rest.match(pattern);
   assert.ok(match,'Missing or out-of-order authorization gate: '+label);
   index+=match.index+match[0].length;
 }
}

test('staff signed URL requires authenticated profile, scoped permission or scoped partner claim',()=>{
 ordered(operations,[
  ['profile',/getAuthenticatedProfile\(accessToken\)/],
  ['deny anonymous',/if \(!profile\?\.id\) return NextResponse\.json\(\{ error: "Access denied\." \}, \{ status: 403 \}\)/],
  ['claim row',/\.from\("claim_documents"\)[\s\S]*?\.eq\("id", id\)/],
  ['parent claim read',/\.from\("claims"\)[\s\S]*?\.eq\("id", document\.claim_id\)/],
  ['fail closed on mismatched parent customer',/parentClaim\.customer_id !== document\.customer_id/],
  ['effective claims capability',/hasEffectiveCapability\(profile, "view_claims"\)/],
  ['staff customer scope',/canAccessCustomer\(profile\.id, profile\.role, parentClaim\.customer_id, "view_claims"\)/],
  ['partner claim scope',/canOpenClaimWorkflowResource\(document\.claim_id\)/],
  ['deny unless either scope',/if \(!employeeAllowed && !partnerAllowed\) \{/],
  ['deny response',/status: 404/],
  ['allowed signing buckets',/new Set\(\["claim-documents", "policy-documents", "customer-documents"\]\)/],
  ['deny unknown bucket or absent path',/if \(!allowedClaimBuckets\.has\(document\.storage_bucket\) \|\| !document\.storage_path\) \{/],
  ['admin signed URL',/\.createSignedUrl\(document\.storage_path, FRESH_SIGNED_URL_SECONDS\)/]
 ]);
 assert.match(operations,/NextResponse\.redirect\(signed\.signedUrl\)/);
 assert.doesNotMatch(operations,/createSignedUrl\(query\./);
 assert.match(operations,/\.from\(document\.storage_bucket\)/);

});

test('partner scope RPC is checked before admin mutation',()=>{
 ordered(workflow,[
  ['profile check',/if \(!profile\?\.id\) throw/],
  ['staff scoped capability',/hasEffectiveCapability\(profile, "manage_claims", "edit"\)/],
  ['staff customer check',/canAccessCustomer\(profile\.id, profile\.role, claim\.customer_id, "manage_claims"\)/],
  ['partner-only branch',/if \(profile\.role === "intermediary"\)/],
  ['authenticated scoped RPC',/scoped\.rpc\("partner_app_claim_detail", \{ p_claim_id: claimId \}\)/],
  ['deny absent partner claim',/if \(partnerClaimError \|\| !partnerClaim\) throw/]
 ]);
});

test('customer signed URL uses customer-session database and three matching keys',()=>{
 ordered(customer,[
  ['resolve account',/resolveCustomerWebScope\(query\.get\("account"\)\)/],
  ['resolve claim',/loadCustomerClaimDetail\(account\.id,claimId\)/],
  ['customer session db',/createCustomerServerSupabaseClient\(\)/],
  ['claim-document match',/\.eq\("id",id\)\.eq\("claim_id",claim\.id\)\.eq\("customer_id",account\.id\)/],
  ['customer bucket allowlist',/new Set\(\["claim-documents","policy-documents","customer-documents"\]\)/],
  ['deny inconsistent document, claim or customer ownership, unsupported bucket, or missing path',/if\(error\|\|!document\|\|document\.id!==id\|\|document\.claim_id!==claim\.id\|\|document\.customer_id!==account\.id\|\|!claimBuckets\.has\(document\.storage_bucket\)\|\|!document\.storage_path\)/],
  ['sign only after checks',/createSignedUrl\(document\.storage_path,60\)/]
 ]);
 assert.doesNotMatch(customer,/createSupabaseAdminClient/);
});

test('admin customer deletion happens after customer claim scope and pending-state checks',()=>{
 for(const functionName of ['deleteCustomerSpotAttachment','deleteCustomerClaimStageDocument']){
  const start=deletion.indexOf('export async function '+functionName);
  assert.ok(start>=0,'Missing '+functionName);
  const next=deletion.indexOf('\nexport async function ',start+1);
  const src=deletion.slice(start,next<0?undefined:next);
  ordered(src,[
   ['scoped account',/resolveCustomerWebScope\(accountId\)/],
   ['scoped claim',/loadCustomerClaimDetail\(account\.id, claimId\)/],
   ['admin client only after authorization',/createSupabaseAdminClient\(\)/],
   ['exact document/claim/customer ownership',/\.eq\("id", documentId\)\.eq\("claim_id", claim\.id\)\.eq\("customer_id", account\.id\)/],
   ['pending document condition',/file\.verification_status !== "pending"/],
   ['conditional DB delete',/\.delete\(\)\.eq\("id", file\.id\)\.eq\("claim_id", claim\.id\)\.eq\("customer_id", account\.id\)/],
   ['race prevention',/\.eq\("document_type", file\.document_type\)\.eq\("verification_status", "pending"\)/]
  ]);
 }
});
