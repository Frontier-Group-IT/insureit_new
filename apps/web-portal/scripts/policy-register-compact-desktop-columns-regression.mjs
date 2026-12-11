import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../app/policies/policy-workspace.tsx", import.meta.url), "utf8");
const start = source.indexOf('<div className="hidden overflow-x-auto md:block">');
const end = source.indexOf('</table>', start);
assert.ok(start !== -1 && end > start, "Desktop Policy Register table is present");
const table = source.slice(start, end);
const head = table.slice(table.indexOf('<thead'), table.indexOf('</thead>'));
const widths = [...head.matchAll(/w-\[(\d+)px\]/g)].map(match => Number(match[1]));
assert.deepEqual(widths,[170,165,185,100,145,98,105,105,120],"Preserve nine columns with approved compact widths");
assert.ok(widths.reduce((sum,width)=>sum+width,0)<=1200,"Column widths should fit in common desktop content region");
assert.match(table,/min-w-\[1190px\] table-fixed/,"Keep compact desktop table rather than wide mandatory minimum");
for (const title of ["Policy / Product","Customer","Risk / Asset","Insurer","Validity","Status","Insured Value","Gross Premium","Source"]) {
  assert.ok(head.includes(title),"Preserve column heading "+title);
}
assert.ok(table.includes('<RiskAssetCell policy={policy} />'),"Preserve vehicle imagery and risk details");
assert.ok(table.includes('<InsurerLogoCell insurerName={policy.insurance_companies?.name} />'),"Preserve insurer branding");
assert.ok(table.includes('<PolicyStatus policy={policy} />'),"Preserve status badges");
assert.ok(table.includes('policy.source_name ?? policy.intermediary_type'),"Preserve source display");
assert.ok(source.includes('<RegisterPagination'),"Preserve pagination");
console.log("Policy Register compact 9-column widths and data preservation passed");
