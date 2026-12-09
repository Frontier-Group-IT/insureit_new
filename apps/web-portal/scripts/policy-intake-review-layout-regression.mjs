import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const page=readFileSync(new URL("../app/policy-intakes/[id]/page.tsx",import.meta.url),"utf8");
assert.ok(page.includes("bg-gradient-to-r from-[#062D7E]"), "Navy Insurance Record hero present");
assert.match(page,/aria-label="Intake overview"/);
assert.match(page,/lg:grid-cols-\[minmax\(0,1fr\)_290px\]/);
assert.match(page,/<details open className="group/);
assert.match(page,/<summary className="flex cursor-pointer/);
for(const [number,title] of [["01","Source & Customer"],["02","Vehicle Details"],["03","Policy & Premium"]]){
 assert.ok(page.includes('<ReviewSection number="'+number+'"'),"Section "+number+" missing");
 assert.ok(page.includes('title="'+title+'"'),"Section title missing: "+title);
}
for(const token of ["<PolicyIntakeDocumentButton","<PolicyIntakeHandoffButton","<PolicyIntakeRejectButton","<PolicyIntakeResponseUpload","loadPolicyIntakeDuplicateMatches","canAccessPolicy","hasEffectiveCapability","requirePolicyIntakeViewer","getPartnerEmployeeIntakeReadScope","PolicyIntakeOcrField","ocr_warnings","data.attention_reason","<Link","statusLabel","ReviewField","confidence","finalizer"]) assert.ok(page.includes(token),"Preserve "+token);
assert.doesNotMatch(page,/\.insert\(|\.update\(|\.delete\(|\.upsert\(/);
console.log("Policy Intake Review reference layout and action guard contracts passed");

for(const text of ["Insurance Record","Submitted by","Status:","Advance Note:","Lead Source","Intermediary","Review Status","Fetch"]) assert.ok(page.includes(text), "Missing reference detail: "+text);
assert.match(page,/loading=\{data\.ocr_status!=="failed"\}/);
assert.match(page,/min-h-10 items-center justify-center gap-2 rounded-xl bg-\[#EAF2FF\]/);
assert.match(page,/LoaderCircle/);
assert.match(page,/tone="amber"|"amber"/);
assert.match(page,/title=\{value\}/);
console.log("Updated reference: Insurance Record hero, individual summary tiles, status pills and loading placeholders passed");

const documentButton=readFileSync(new URL("../components/policy-intake-document-button.tsx",import.meta.url),"utf8");
assert.match(page,/<PolicyIntakeDocumentButton id=\{data\.id\} fileName=\{data\.file_name\} withHeader \/>/);
assert.match(documentButton,/aria-label="View policy copy"/);
assert.match(documentButton,/onClick=\{open\}/);
assert.match(documentButton,/openPolicyIntakeDocument\(id\)/);
console.log("Policy copy header View is interactive through the existing scoped document-open action");

assert.match(page,/lg:flex-nowrap/);
assert.match(page,/<CalendarDays className="h-4 w-4 shrink-0"/);
assert.match(page,/Submitted by <strong className="font-bold text-white">\{submittedBy\}<\/strong> · <time/);
assert.match(page,/<time dateTime=\{data\.created_at\}>/);
assert.match(page,/toLocaleString\("en-IN",\{timeZone:"Asia\/Kolkata",day:"numeric",month:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",second:"2-digit",hour12:true\}\)/);
assert.doesNotMatch(page,/Submission Date:/,"Header must show submitted-by and full IST datetime, not date only");
assert.doesNotMatch(page,/Status: <span/,"Avoid duplicate workflow status near submitted-by details");
assert.match(page,/ml-auto flex min-w-0 shrink-0 items-center gap-2/);
assert.match(page,/shrink-0 items-center gap-2/);
console.log("Compact single-row Insurance Record header reference verified");

assert.match(page,/data\.status==="in_review"/);
assert.match(page,/<SideMeta label="Policy & Vehicle Details" value=\{data\.ocr_status==="completed"\?"Fetched Policy & Vehicle Details"/);
assert.match(page,/ml-auto flex min-w-0 shrink-0 items-center gap-2/);
assert.match(page,/whitespace-nowrap/);
assert.match(page,/SideMeta label="Policy & Vehicle Details"/);
assert.equal((page.match(/\{automatic \? "View Only" : statusLabel\(data,Boolean\(duplicateMatch\)\)\}/g)||[]).length,1,"Only one right-hand header workflow badge");
assert.doesNotMatch(page,/<span role="status" className=/,"Extraction must not share header with In Review");
console.log("Workflow badge in header; extraction status in Review Status sidebar");


assert.match(page,/xl:whitespace-nowrap/,"Full submitted-by text should occupy one compact desktop header line");
