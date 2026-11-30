import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import test from "node:test";

const here=path.dirname(fileURLToPath(import.meta.url));
const js=readFileSync(path.resolve(here,"../../../infra/n8n-local/parser-fixtures/shriram-private-car-source-review-code-node.js"),"utf8");
const execute=new Function("$input","$",js);
const source="PRIVATE CAR PACKAGE POLICY - Zone B\nProp Issue Date\nN.A.\n";
function parse(extra=""){return execute({first:()=>({json:{text:source+extra}})},()=>{throw Error("Unexpected n8n dependency")})[0].json;}
test("does not use Prop Issue Date N.A. or coverage/receipt/metadata as policy issue",()=>{
 const r=parse("Receipt Date 27/11/2026\nPolicy Start Date 28/11/2026\nCreationDate 29/11/2026\n");
 assert.equal(r.checks.printed_issuance_date_verified,false);
 assert.equal(r.issuance_verified,false);
 assert.equal(r.fields.some(f=>f.key==="policy_issuance_date"),false);
 assert.equal(r.error_code,"source_issuance_date_unverified");
 assert.equal(r.ok,false);assert.equal(r.auto_finalize_allowed,false);
});
test("accepts explicit and unique PDF-printed Policy Issue Date as evidence only",()=>{
 const x=parse("Policy Issue Date: 28/11/2026\n");
 assert.equal(x.checks.printed_issuance_date_verified,true);
 assert.equal(x.issuance_verified,true);
 assert.equal(x.issue_source,"printed_policy_issue_date");
 assert.equal(x.fields.find(f=>f.key==="policy_issuance_date")?.value,"2026-11-28");
 assert.equal(x.error_code,"source_review_required");
 assert.equal(x.ok,false);assert.equal(x.auto_finalize_allowed,false);
});
test("rejects conflicting printed dates and invalid calendar dates",()=>{
 const conflict=parse("Policy Issue Date: 28/11/2026\nDate of Issue: 29/11/2026\n");
 assert.equal(conflict.checks.printed_issuance_date_verified,false);
 assert.equal(conflict.error_code,"source_issuance_date_conflict");
 assert.equal(conflict.fields.some(f=>f.key==="policy_issuance_date"),false);
 const invalid=parse("Policy Issue Date: 30/02/2026\n");
 assert.equal(invalid.issuance_verified,false);
 assert.equal(invalid.error_code,"source_issuance_date_unverified");
});
test("proposal date alone does not satisfy issuance rule",()=>{
 const x=execute({first:()=>({json:{text:"PRIVATE CAR PACKAGE POLICY - Zone B\nProp Issue Date\n28/11/2026"}})})[0].json;
 assert.equal(x.issuance_verified,false);
 assert.equal(x.fields.some(f=>f.key==="policy_issuance_date"),false);
});
