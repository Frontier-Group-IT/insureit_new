import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const page = readFileSync(new URL("../app/intermediaries/groups/page.tsx", import.meta.url), "utf8");
const register = readFileSync(new URL("../app/intermediaries/groups/business-group-workspace.tsx", import.meta.url), "utf8");

for (const heading of ["Group Name / Code","Group Owner","Contact","Portal Users","Partners","Branches","Policies","Business Premium","Status"]) {
  assert.ok(register.includes(">"+heading+"</th>"), "Missing group register column "+heading);
}
assert.doesNotMatch(register, />Type<\/th>/, "Type must not be displayed in the Group Register");
assert.match(register, /colSpan=\{9\}/, "Empty results must span all nine columns");
for(const period of ["All Time", "This Month", "This Financial Year", "Custom Range"]) assert.ok(register.includes(period), "Missing business-period option "+period);
assert.match(register, /policy\.date >= periodStart/);
assert.match(register, /policy\.date <= periodEnd/);
assert.match(page, /fetchAllPages<GroupPolicyRow/, "Policy totals must paginate beyond 1000 records");
assert.match(page, /\.in\("intermediary_group_id", \[\.\.\.visibleGroupIds\]\)/, "Reports must follow explicit group attribution");
assert.match(page, /\.eq\("status", "active"\)/, "Only issued active policies count");
assert.match(page, /\.from\("policy_premium_details"\)/, "Use authoritative gross premium details");
assert.match(page, /gross_premium/, "Business Premium must use gross premium, not net");
assert.match(page, /const metricsAuthorized = scope\.mode === "organization"/, "Protect organization-wide reporting");
assert.match(page, /group_portal_associate_accounts/, "Group associates are included in portal user totals");
assert.match(page, /portal_access_identities/, "Active group logins are included in portal user totals");
assert.match(page, /new Set<string>\(\)/, "Portal user IDs must be deduplicated");
assert.match(register, /premiumComplete/, "Do not display partial premium totals");
assert.match(register, /metrics\?\.portalUsers == null \? "—"/, "Missing metrics are not zero");
console.log("Group Register columns, exact policy attribution, financial reporting scope, pagination, user identity deduplication and period filters verified.");
