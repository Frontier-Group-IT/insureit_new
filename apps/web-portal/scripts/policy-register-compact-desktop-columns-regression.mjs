import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../app/policies/policy-workspace.tsx", import.meta.url), "utf8");
const start = source.indexOf('<div className="hidden overflow-x-auto md:block">');
const end = source.indexOf('</table>', start);
assert.ok(start !== -1 && end > start, "Desktop Policy Register table is present");
const table = source.slice(start, end);
const head = table.slice(table.indexOf('<thead'), table.indexOf('</thead>'));
const widths = [...head.matchAll(/w-\[(\d+)px\]/g)].map(match => Number(match[1]));
assert.deepEqual(widths,[140,155,180,75,160,115,115,115,138],"Preserve nine columns with approved compact widths");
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

assert.equal(widths.reduce((sum,width)=>sum+width,0),1193,"Keep original combined column width");
assert.match(head,/className="w-\[180px\] px-2 py-2 text-center">\{business === "Life" \|\| business === "Health" \? "Policy No\." : "Risk \/ Asset"\}/);
assert.match(source,/line==="Life" \? <span role="img" aria-label="Life insurance category"/);
assert.ok(source.includes('const LIFE_REGISTER_ARTWORK = "/assets/image%20(6).png";'), "Life icon uses the approved public asset");
const lifeBytes = readFileSync(new URL("../public/assets/image (6).png", import.meta.url));
assert.equal(lifeBytes.subarray(0,8).toString("hex"),"89504e470d0a1a0a","Life artwork is a PNG");
assert.ok(lifeBytes.readUInt32BE(16)>0 && lifeBytes.readUInt32BE(20)>0,"Life artwork has nonzero dimensions");
assert.equal(lifeBytes[25],6,"Life artwork has an RGBA transparency channel");
assert.ok(source.includes('backgroundSize:"contain"'),"Keep Life icon contained in its cell");
console.log("Policy Register centered heading, unchanged width and Life artwork passed");
