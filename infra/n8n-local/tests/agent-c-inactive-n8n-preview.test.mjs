import test from "node:test";
import assert from "node:assert/strict";
import {compileAgentCInactiveN8nCode} from "./agent-c-generate-inactive-code.mjs";
const source=compileAgentCInactiveN8nCode();
const execute=(items)=>new Function("$input",source)({all:()=>items.map(json=>({json}))});
test("self-contained inactive n8n Code body compiles without require/import or network",()=>{
 assert.equal(typeof source,"string");
 assert.ok(source.includes("previewAgentCInactiveOriginal"));
 assert.doesNotMatch(source,/(?:^|\n)\s*import\s+\{/);
 assert.doesNotMatch(source,/fetch\s*\(|http\.request\s*\(|\.from\("policies"\)/);
 assert.doesNotThrow(()=>new Function("$input",source));
});
test("inactive n8n adapter rejects unknown intake and leaks no raw source text",()=>{
 const s="HIGHLY SENSITIVE SYNTHETIC POLICYHOLDER";
 const result=execute([{intakeNumber:"PIR-OUTSIDE",pages:[s]}]);
 assert.equal(result.length,1);
 assert.equal(result[0].json.ok,false);
 assert.equal(result[0].json.autoBookAllowed,false);
 assert.equal(JSON.stringify(result).includes(s),false);
});
test("inactive n8n adapter returns only safe read-only source evidence summary",()=>{
 const raw="IFFCO - TOKIO GENERAL INSURANCE CO. LTD\nContractors Plant and Machinery - Policy Schedule\nInsured's name: SYNTHETIC CUSTOMER\nPolicy No: 12345678";
 const result=execute([{intakeNumber:"PIR-261202-41FF80",pages:[raw]}]);
 assert.equal(result[0].json.intakeNumber,"PIR-261202-41FF80");
 assert.equal(result[0].json.autoBookAllowed,false);
 assert.equal(result[0].json.canonicalBookingTestAllowed,false);
 assert.equal(result[0].json.noProductionWrites,true);
 assert.equal(result[0].json.sourceTextChecksPassed,false);
 assert.equal(JSON.stringify(result).includes("SYNTHETIC CUSTOMER"),false);
});
test("inactive n8n preview keeps Marine manual irrespective of source admission",()=>{
 const result=execute([{intakeNumber:"PIR-261202-26A988",pages:["IFFCO - TOKIO GENERAL INSURANCE CO. LTD\nMarine Inland Specific Voyage Policy Schedule cum Tax Invoice"]}]);
 assert.equal(result[0].json.bookingDisposition,"manual_review_only");
 assert.equal(result[0].json.autoBookAllowed,false);
});
