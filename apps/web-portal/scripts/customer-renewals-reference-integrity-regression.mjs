import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = relative => readFileSync(new URL(relative, import.meta.url), 'utf8');
const register = read('../app/customer/(protected)/renewals/customer-renewals-register.tsx');
const renewals = read('../lib/customer-web-phase2-data.ts');
const page = read('../app/customer/(protected)/renewals/page.tsx');

// The actual vehicle number remains only in its dedicated vehicle field and link fallback,
// never masquerades as a policy or document reference.
assert.doesNotMatch(register, /Policy \/ Ref\. No\./);
assert.doesNotMatch(register, /<b>\{item\.reference\s*\|\|\s*item\.vehicleNo\}<\/b>/);
assert.match(register, /\{item\.reference\.trim\(\) \|\| "Reference not available"\}/);
assert.match(register, /<strong>\{item\.vehicleNo\}<\/strong>/);
assert.match(register, /item\.key === "insurance_policy" && item\.reference/);
for (const [key, label] of Object.entries({
  insurance_policy: 'Policy No.',
  national_permit: 'National permit ref.',
  local_permit: 'Local permit ref.',
  road_tax: 'Road tax ref.',
  puc: 'PUC certificate no.',
  fitness: 'Fitness certificate no.',
})) {
  assert.ok(register.includes(key + ': "' + label + '"'), 'Missing scoped label for ' + key);
}
// Source contract: only insurance policy currently has a verified document number.
assert.match(renewals, /key: "insurance_policy"[^\n]*meta: \(_vehicle, policy\) => policy\?\.policy_no \?\? null/);
for (const key of ['national_permit', 'local_permit', 'road_tax', 'puc', 'fitness']) {
  const row = renewals.split('\n').find(line => line.includes('key: "' + key + '"'));
  assert.ok(row && !row.includes('meta:'), 'Do not manufacture a ' + key + ' document reference');
}
assert.match(page, /reference: item\.meta \|\| ""/);
console.log('Renewal document references are category-specific, source-backed and never vehicle-number fallbacks.');
