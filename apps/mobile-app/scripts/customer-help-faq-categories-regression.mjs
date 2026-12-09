import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../app/customer/help-faqs.tsx', import.meta.url), 'utf8');
const support = readFileSync(new URL('../app/customer/support.tsx', import.meta.url), 'utf8');
for (const label of ['Popular', 'Policies', 'Vehicles', 'Claims', 'Account']) {
  assert.match(source, new RegExp("'"+label+"'"), 'Missing FAQ category: '+label);
}
for (const id of ['policy-copy','policy-expiry','policy-correction','policy-endorsement','add-vehicle','renewal','claim-track','claim-documents','support-ticket','account-login']) {
  assert.match(source,new RegExp("id: '"+id+"'"),'Missing FAQ answer: '+id);
}
assert.match(source,/normalizedQuery\s*\?/,'Search must filter globally across categories.');
assert.match(source,/category === 'Popular' \? item\.popular : item\.category === category/);
assert.match(source,/key=\{item\.id\}/,'Use stable accordion keys.');
assert.match(source,/setOpen\(expanded \? null : item\.id\)/);
assert.match(source,/accessibilityState=\{\{expanded\}\}/);
assert.match(source,/accessibilityState=\{\{selected: category === item\}\}/);
assert.match(source,/router\.push\('\/customer\/raise-support-ticket'\)/);
assert.match(source,/tel:\+916264911014/,'Retain existing help desk telephone action.');
assert.match(source,/CustomerAnimatedSearchInput/);
assert.match(source,/topSpacing="customer-register"/);
assert.match(source,/<Text style=\{styles\.title\}>Help & FAQs<\/Text>/);
assert.match(support,/category: 'policy'/);
assert.doesNotMatch(source,/will automatically renew|guaranteed claim approval|guaranteed reminder/i);
assert.match(source,/style=\{styles\.categoryScroller\} contentContainerStyle=\{styles\.categoryChips\}/,'FAQ chips must have explicitly bounded horizontal ScrollView');
assert.match(source,/categoryScroller: \{ height: 48, maxHeight: 48, flexGrow: 0, flexShrink: 0/,'FAQ category scroll must not consume vertical page height');
assert.match(source,/categoryChip: \{ height: 38, minHeight: 38/,'Category pills must remain reference-sized');
console.log('Customer FAQ categories, search, compact chips, safe copy, accordion and support contracts passed.');
