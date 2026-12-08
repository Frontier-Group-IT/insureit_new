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
assert.doesNotMatch(register, /Reference not available/);
assert.match(register, /const reference = item\.reference\.trim\(\)/);
assert.match(register, /reference \? <>{referenceLabels\[item.key\].*<b>\{reference\}<\/b><\/> : <b>View Vehicle Details<\/b>/);
assert.match(register, /<strong>\{item\.vehicleNo\}<\/strong>/);
assert.match(register, /item\.key === "insurance_policy" && reference/);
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

// Summary layout: top icon + title + total, bottom icon/count-only urgency badges.
assert.match(register, /className=\{styles\.categoryTop\}/);
assert.match(register, /className=\{styles\.categoryIcon\}/);
assert.match(register, /className=\{styles\.categoryTitle\}/);
assert.match(register, /className=\{styles\.categoryTotal\}>\{counts\.get\(cat\.key\) \?\? 0\}/);
assert.match(register, /className=\{styles\.categoryBadges\}/);
assert.match(register, /className=\{styles\.expiredBadge\}[^\n]*<Image src=\{expiredStatusIcon\} alt="" width=\{22\} height=\{22\} unoptimized\/>\{expiredCounts\.get\(cat\.key\) \?\? 0\}/);
assert.match(register, /className=\{styles\.dueBadge\}[^\n]*<Image src=\{dueStatusIcon\} alt="" width=\{22\} height=\{22\} unoptimized\/>\{dueCounts\.get\(cat\.key\) \?\? 0\}/);
assert.match(register, /item\.status === "expired"/);
assert.match(register, /item\.status === "due"/);
assert.match(register, /aria-label=\{`Expired \$\{expiredCounts\.get\(cat\.key\) \?\? 0\}`\}/);
assert.match(register, /aria-label=\{`Due \$\{dueCounts\.get\(cat\.key\) \?\? 0\}`\}/);
const css = read('../app/customer/(protected)/renewals/renewals-motion.module.css');
assert.match(css, /\.category \{[^\n]*min-height:112px/);
assert.match(css, /\.categories \{[^\n]*repeat\(6,minmax\(0,1fr\)\)/);
assert.match(css, /\.category\[aria-pressed="true"\]/);

assert.match(register, /statusArtwork \? <Image src=\{statusArtwork\}/);
assert.match(css, /\.category \{[^\n]*background:var\(--surface\)/);
assert.match(css, /\.dueBadge \{ color:var\(--due-tone\); background:transparent; \}/);
for (const name of ["due-warning-icon.webp","expired-alert-icon.webp"]) {
  const bytes = readFileSync(new URL("../public/assets/customer-renewals/"+name, import.meta.url));
  assert.equal(bytes.subarray(0,4).toString(),"RIFF");
  assert.equal(bytes.subarray(8,12).toString(),"WEBP");
}

// All summary count backgrounds are transparent, including selected and dark states.
for (const selector of ['.categoryTotal','.categoryBadges','.expiredBadge','.dueBadge']) {
  const rule = css.split('\n').find(line => line.startsWith(selector + ' {'));
  assert.ok(rule?.includes('background:transparent'), selector + ' count background');
}
for (const line of css.split('\n').filter(line => line.includes(' .categoryTotal {') || line.startsWith(':global') && /\.(expiredBadge|dueBadge) \{/.test(line))) assert.ok(line.includes('background:transparent'), line);
assert.ok(css.includes('color:var(--cardAccent); background:transparent'));
assert.ok(css.includes('--tonebg:var(--expired-bg)'));
assert.ok(css.includes('--tonebg:var(--due-bg)'));
assert.ok(css.includes('background:var(--tonebg)'));

// Reuse the exact mobile category artwork, without changing the status artwork.
assert.ok(register.includes('insurance_policy: "/assets/customer-renewals/category-policy.png"'));
assert.deepEqual(readFileSync(new URL("../public/assets/customer-renewals/category-policy.png", import.meta.url)), readFileSync(new URL("../../mobile-app/assets/custom-icons/renewals/policy.png", import.meta.url)));
assert.ok(register.includes('national_permit: "/assets/customer-renewals/category-national-permit.png"'));
assert.deepEqual(readFileSync(new URL("../public/assets/customer-renewals/category-national-permit.png", import.meta.url)), readFileSync(new URL("../../mobile-app/assets/custom-icons/renewals/national-permit.png", import.meta.url)));
assert.ok(register.includes('local_permit: "/assets/customer-renewals/category-local-permit.png"'));
assert.deepEqual(readFileSync(new URL("../public/assets/customer-renewals/category-local-permit.png", import.meta.url)), readFileSync(new URL("../../mobile-app/assets/custom-icons/renewals/local-permit.png", import.meta.url)));
assert.ok(register.includes('road_tax: "/assets/customer-renewals/category-road-tax.png"'));
assert.deepEqual(readFileSync(new URL("../public/assets/customer-renewals/category-road-tax.png", import.meta.url)), readFileSync(new URL("../../mobile-app/assets/custom-icons/renewals/road-tax.png", import.meta.url)));
assert.ok(register.includes('puc: "/assets/customer-renewals/category-puc.png"'));
assert.deepEqual(readFileSync(new URL("../public/assets/customer-renewals/category-puc.png", import.meta.url)), readFileSync(new URL("../../mobile-app/assets/custom-icons/renewals/puc.png", import.meta.url)));
assert.ok(register.includes('fitness: "/assets/customer-renewals/category-fitness.png"'));
assert.deepEqual(readFileSync(new URL("../public/assets/customer-renewals/category-fitness.png", import.meta.url)), readFileSync(new URL("../../mobile-app/assets/custom-icons/renewals/fitness.png", import.meta.url)));
assert.ok(register.includes("src={categoryArtwork[cat.key]}"));
