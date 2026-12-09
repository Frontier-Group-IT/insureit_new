import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

const read = p => readFileSync(new URL(p, import.meta.url), "utf8");
const page = read("../app/reports/(workspace)/daily/page.tsx");
const source = read("../lib/reports/daily-self-activity.ts");
const ui = read("../components/reports/daily-self-activity-panel.tsx");
const quickFilters = read("../components/reports/daily-report-quick-filters.tsx");
const headerControls = read("../components/reports/daily-report-header-controls.tsx");

assert.match(page, /const isSelf = query\.scope !== "all"/, "Self is its own reporting mode");
assert.match(page, /loadSelfActivityHistory\(profile\.id/, "The Self report reads only the authenticated profile");
assert.match(page, /day: query\.period === "day" \? query\.date : undefined/, "Self defaults to all history, with opt-in date filter");
assert.match(page, /<DailySelfActivityPanel data=\{selfHistory\}/, "Self renders the category summary");
assert.match(page, /employeeDirectory = await loadDailyReportEmployeeDirectory\(profile\)/, "All tab now lists only authorized employees");
assert.match(page, /assertDailyReportEmployeeAllowed\(chosenPerson, employeeDirectory\)/, "All selected profile is checked before loading history");
assert.match(page, /resolveDailyReportPeriod\(query\)/, "Header period drives report history");
assert.match(page, /from: periodRange\.from, to: periodRange\.to/, "Period range filters actual event sources");

assert.match(source, /\.in\("actor_id",actorIds\)/, "Audit records are scoped to the authenticated actor before reading");
assert.match(source, /\.in\("created_by",actorIds\)/, "Policy and case creations use the employee's actual ID");
assert.match(source, /\.in\("submitted_by_profile_id",actorIds\)/, "Policy intake creation is scoped to the employee");
assert.match(source, /\.in\("finalized_by_profile_id",actorIds\)/, "Intake finalization is scoped to the finalizing employee");
assert.match(source, /\.in\("converted_by",actorIds\)/, "Case conversion is scoped to the converting employee");
// Claims use their own existing actor-attributed records; do not invent audit
// events or credit the claim creator for someone else's update.
for (const [sourceName, actorColumn] of [
  ["Claim creation","created_by"],
  ["Claim stage edits","created_by"],
  ["Claim verification","verified_by"],
  ["Claim status history","changed_by"],
]) {
  assert.ok(source.includes('readDailyHistoryPages("'+sourceName+'"'), sourceName+" is included in source pagination");
  assert.match(source, new RegExp('\\.in\\("'+actorColumn+'",actorIds\\)'), sourceName+" uses authorized employee attribution");
}
assert.match(source, /driver_name/, "Driver edits are read from stored stage details");
assert.match(source, /previous!==driver/, "Changed driver names use stored before/after stage values");
assert.match(source, /Driver name: /, "Changed driver names have a readable field-level audit detail");
assert.match(source, /document_type,is_valid,created_at/, "Document verification reads retained verification outcome");
assert.match(source, /claim-verify:/, "Insurance Copy verification gets a stable unique report row");
assert.match(source, /event.from_status===event.to_status/, "Same-status notes are not duplicated as status changes");
assert.match(source, /row.claimControlNo=claim.claim_no/, "Claim details enrich only visible scoped records");

assert.match(source, /const counts=new Map<string,number>\(\)/, "Summary count is computed from all fetched recorded actions");
assert.match(source, /for\(const a of all\) counts\.set/, "Count is computed before selecting a category/page");
assert.match(source, /const filtered=category\?all\.filter/, "Drilldown includes only the selected category");
assert.match(source, /const partial = sources\.some\(s=>s\.result\.partial\)/, "Hard read caps and source failures mark incomplete counts");
assert.match(source, /if\(options\.day && !window\) throw/, "Malformed dates must not silently fetch all history");
assert.doesNotMatch(source, /\.insert\(|\.update\(|\.upsert\(|\.delete\(|\.rpc\(/, "Self summary is strictly read-only");

assert.match(source, /changed_fields/, "Policy Edit uses recorded changed field names");
assert.match(source, /POLICY_EDIT_FIELD_LABELS/, "Policy Edit labels are allowlisted");
assert.ok(source.includes('row.activity=policyEditFieldNames(change.new_data)'), "Policy Edit activity shows the actual recorded column names");
assert.match(source, /Changed fields not recorded/, "Do not invent missing historical field names");
assert.ok(source.includes('row.detail=undefined'), "Do not expose historical old/new policy values in the activity column");
assert.ok(headerControls.includes("min-h-9 w-fit min-w-[112px] max-w-[calc(100vw-40px)]"), "Employee selector expands to name with a compact 112px minimum");
assert.ok(headerControls.includes("sm:max-w-[320px]"), "Very long employee names have a responsive maximum");
assert.ok(!headerControls.includes("w-[112px] max-w-[36vw]"), "The old fixed narrow width is removed");
assert.ok(headerControls.includes("selected?.full_name"), "Selected authorized employee name is displayed");
assert.ok(headerControls.includes("min-w-0 truncate text-center"), "Overlong names remain safely truncated at the maximum");
assert.match(ui, /My Activity Summary/, "Self default is activity summary, not flat table");
assert.match(ui, /item\.count\.toLocaleString/, "Clickable category rows expose real computed totals");
assert.match(ui, /href=\{linkFor\(\{activity:item\.name,page:"1"\}\)\}/, "Clicking a category selects it");
assert.doesNotMatch(ui, /Back to summary|href=\{linkFor\(\{activity:"",page:"1"\}\)\}/, "Detail header must not display Back to summary control");
assert.match(ui, /\$\{data\.category\} \(\$\{data\.selfName\}\)/, "Detail heading identifies the selected employee without a redundant table column");
assert.match(ui, /isOtherActivity \? \([\s\S]*?<th[^>]*>Employee Name<\/th>/, "Employee Name header appears only in Other Activities");
assert.match(ui, /Historical activity exceeds the safe read limit/, "Caps disclose incomplete counts");
console.log("Self history category totals, click-through details, source attribution and read-only regression passed.");

 
// Execute the actual writer allowlist and report parser together (no database or private values).
const writer=read("../lib/policy-activity.ts");
const fieldStart=writer.indexOf("export const POLICY_EDIT_FIELDS = {");
const fieldEnd=writer.indexOf("} as const;",fieldStart);
const parserStart=source.indexOf("const POLICY_EDIT_FIELD_LABELS =");
const parserEnd=source.indexOf("\nfunction auditChangeDetail(",parserStart);
assert.ok(fieldStart>=0&&fieldEnd>fieldStart&&parserStart>=0&&parserEnd>parserStart);
const isolated=writer.slice(fieldStart,fieldEnd+"} as const;".length).replace("export const","const")+"\n"+source.slice(parserStart,parserEnd)+"\nObject.assign(globalThis,{policyEditFieldNames,POLICY_EDIT_FIELDS});";
const js=ts.transpileModule(isolated,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.None}}).outputText;
const sandbox={};
runInNewContext(js,sandbox,{timeout:1000});
const parse=changed_fields=>sandbox.policyEditFieldNames({changed_fields});
assert.equal(parse(["Policy number changed (values hidden)","Remarks changed (values hidden)"]),"Policy number, Remarks");
assert.equal(parse(["Policy number changed (values hidden)"]),"Policy number");
assert.equal(parse(["Sum insured / IDV: ₹10,000.00 → ₹20,000.00","OD premium: ₹100.00 → ₹200.00","TP premium: ₹300.00 → ₹400.00","Add-on premium: ₹20.00 → ₹50.00","CPA amount: ₹10.00 → ₹30.00","Policy expiry date changed (values hidden)"]),"Sum insured / IDV, OD premium, TP premium, Add-on premium, CPA amount, Policy expiry date");
for(const fields of Object.values(sandbox.POLICY_EDIT_FIELDS)){
  for(const label of Object.values(fields)){
    assert.equal(parse([label+" changed (values hidden)"]),label);
    assert.equal(parse([label+": private old value → private new value"]),label);
    assert.equal(parse([label]),label);
  }
}
assert.equal(parse(["Remarks changed (values hidden)","Remarks","Policy number: PRIVATE → PRIVATE"]),"Remarks, Policy number");
assert.equal(parse(["Unknown private narrative","constructor","__proto__","Premium totals recalculated (source edit not recorded)"]),"Changed fields not recorded");
assert.equal(parse(null),"Changed fields not recorded");
assert.equal(parse([]),"Changed fields not recorded");
assert.equal(sandbox.policyEditFieldNames(null),"Changed fields not recorded");
console.log("Daily Report policy edit label extraction, shared audit coverage, historical compatibility and value privacy passed.");
