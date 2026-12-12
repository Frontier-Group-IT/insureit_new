import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = path => readFileSync(resolve(root, path), "utf8");
const base = "app/customer/(protected)/policies/";
const page = read(base + "page.tsx");
const filter = read(base + "policy-status-sliding-filter.tsx");
const source = read(base + "policy-source-filter.tsx");
assert.match(page, /<PolicyStatusDropdown accountId=\{account.id\}/);
assert.match(filter, /\["all", "active", "due", "expired"\]/);
assert.match(filter, /<select/);
assert.match(filter, /aria-label="Filter policy status"/);
assert.match(filter, /value=\{normalized\}/);
assert.match(filter, /\{labels\[index\]\} \{counts\[value\]\}/);
assert.match(filter, /router\.push\(/);
assert.match(filter, /params\.set\("q", query\)/);
assert.match(filter, /params\.set\("source", source\)/);
assert.match(filter, /params\.set\("status", next\)/);
assert.match(filter, /new URLSearchParams\(\{ account: accountId \}\)/);
assert.doesNotMatch(filter, /setTimeout|translateX|grid-cols-4/);
for (const control of [filter, source, page]) assert.match(control, /h-10 w-fit shrink-0/);
console.log("Customer Policy compact status dropdown regression passed");

for (const title of ["No matching policies found", "No policies added yet", "No policies due for renewal", "No active policies", "No expired policies"]) assert.ok(page.includes(title));
assert.match(page, /customer-policy-empty flex min-h-\[280px\] flex-1 flex-col items-center justify-center/);
assert.match(page, /canAddFirstPolicy \? "\/customer\/add-policy" : "\/customer\/policies", query: \{ account: account.id \}/);
assert.match(page, /<RegisterEmptyState kind="policies" compact title=\{emptyState.title\} description=\{emptyState.body\}/);
const shared = read("components/shared/register-empty-state.tsx");
assert.match(shared, /3D%20Blue%20Clipboard%20Inspection%20Icon\.png/);
const art = readFileSync(resolve(root, "public/assets/3D Blue Clipboard Inspection Icon.png"));
assert.equal(art.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
assert.ok(art.length > 2500);

// Desktop policy register matches the Vehicle Register's bordered, compact, grey-blue header.
// Only six policy columns remain: no numbering, vehicle imagery, or Net Premium.
assert.match(page, /hidden overflow-x-auto rounded-xl border border-\[#E2EAF5\] lg:block/);
assert.match(page, /<thead className="bg-\[#F4F7FB\] text-\[11px\] font-semibold uppercase tracking-wide text-\[#7188A8\]">/);
assert.match(page, /\["Policy \/ Product", "Vehicle \/ Asset", "Insurer", "Validity", "Status", "Source"\]/);
assert.doesNotMatch(page, /"Net Premium"/);
assert.doesNotMatch(page, /<CustomerVehicleArtwork|<CarFront/);
assert.doesNotMatch(page, /\{index \+ 1\}/);
assert.doesNotMatch(page, /Verified net premium is not provided by the customer policy API/);
assert.match(page, /<ManufacturerMark make=\{policy\.vehicle_make \|\| ""\}/);
assert.doesNotMatch(page, /CalendarDays|<CalendarDays/, "Validity dates must display without a calendar icon.");
assert.match(page, /<StatusPill tone=\{status\.tone\}>/);
assert.match(page, /policy\.source === "external" \? "External" : "Internal"/);
assert.match(page, /<CustomerPolicyClickableRow key=/);
assert.match(page, /new URLSearchParams\(\{ account: account\.id, source: policy\.source \}\)/);
assert.match(page, /<CustomerPolicyAnimatedSearch accountId=\{account\.id\}/);
assert.match(page, /<PolicySourceFilter accountId=\{account\.id\}/);
assert.match(page, /<div className="divide-y divide-\[#E7EDF5\] lg:hidden">/);


const policyView = read(base + "customer-policy-view.tsx");
assert.match(page, /<CustomerPolicyViewPanel/);
assert.match(page, /<CustomerPolicyViewToggle \/>/);
assert.match(page, /<CustomerPolicyViewContent list=/);
const gridStart = page.indexOf('grid={');
assert.ok(gridStart >= 0);
const grid = page.slice(gridStart);
for (const token of ['sourceFilteredRows.map', 'getStaticInsurerLogo(policy.insurer_name)', 'policy.vehicle_no', 'policy.policy_no', 'formatCustomerDate(policy.start_date)', 'formatCustomerDate(policy.end_date)', 'customerPolicyTone(policy.end_date)', 'account: account.id, source: policy.source', '2xl:grid-cols-4', 'customer-policy-grid-card', 'External', 'Internal']) assert.ok(grid.includes(token), "Grid missing " + token);
assert.ok(grid.indexOf('src={logo}') < grid.indexOf('policy.vehicle_no'), "Insurer logo leads card");
assert.match(policyView, /useState<PolicyView>\("list"\)/);
assert.match(policyView, /localStorage\.getItem\(storageKey\)/);
assert.match(policyView, /localStorage\.setItem\(storageKey, next\)/);
assert.match(policyView, /aria-pressed=\{view === value\}/);
assert.match(policyView, /context\?\.view === "grid" \? grid : list/);
console.log("Customer policy compact grid/list source contract passed");


const policyThemeCss = read("app/customer/(protected)/customer-theme.css");
const gridThemeMarkup = page.slice(page.indexOf("grid={"));
const policyViewThemeMarkup = read(base + "customer-policy-view.tsx");
assert.doesNotMatch(gridThemeMarkup, /\bdark:/, "Policy cards must not follow OS dark mode independently");
assert.doesNotMatch(policyViewThemeMarkup, /\bdark:/, "Policy toggle must follow portal theme");
for (const token of ["customer-policy-grid-card", "customer-policy-grid-primary", "customer-policy-grid-secondary", "customer-policy-grid-divider", "customer-policy-grid-logo", "customer-policy-grid-days", "customer-policy-grid-source"]) {
  assert.ok(gridThemeMarkup.includes(token));
  assert.ok(policyThemeCss.includes(token));
}
assert.ok(policyViewThemeMarkup.includes("customer-policy-view-toggle"));
assert.match(policyThemeCss, /\.customer-compact\[data-customer-theme="dark"\] \.customer-policies-page :is\(\.customer-policy-grid-card,\.customer-policy-view-toggle\)\s*\{\s*background-color: var\(--customer-dark-surface\)/);
assert.match(policyThemeCss, /\.customer-policy-grid-logo\s*\{\s*background-color: #fff !important/);
console.log("Policy Grid explicit Customer theme source contract passed");
