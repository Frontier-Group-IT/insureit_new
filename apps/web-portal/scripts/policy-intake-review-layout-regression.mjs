import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const page=readFileSync(new URL("../app/policy-intakes/[id]/page.tsx",import.meta.url),"utf8");
assert.match(page,/bg-gradient-to-br from-\[#071C49\]/);
assert.match(page,/aria-label="Intake overview"/);
assert.match(page,/xl:grid-cols-\[minmax\(0,1fr\)_290px\]/);
assert.match(page,/<details open className="group/);
assert.match(page,/<summary className="flex cursor-pointer/);
for(const [number,title] of [["01","Source & customer"],["02","Vehicle details"],["03","Policy & premium"]]){
 assert.ok(page.includes('<ReviewSection number="'+number+'"'),"Section "+number+" missing");
 assert.ok(page.includes('title="'+title+'"'),"Section title missing: "+title);
}
for(const token of ["<PolicyIntakeDocumentButton","<PolicyIntakeHandoffButton","<PolicyIntakeRejectButton","<PolicyIntakeResponseUpload","loadPolicyIntakeDuplicateMatches","canAccessPolicy","hasEffectiveCapability","requirePolicyIntakeViewer","getPartnerEmployeeIntakeReadScope","PolicyIntakeOcrField","ocr_warnings","data.attention_reason","<Link","statusLabel","ReviewField","confidence","finalizer"]) assert.ok(page.includes(token),"Preserve "+token);
assert.doesNotMatch(page,/\.insert\(|\.update\(|\.delete\(|\.upsert\(/);
console.log("Policy Intake Review reference layout and action guard contracts passed");
