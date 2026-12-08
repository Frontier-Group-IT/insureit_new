import assert from "node:assert/strict";
import fs from "node:fs";
const read = (path) => fs.readFileSync(new URL(path, import.meta.url), "utf8");
const client = read("../app/accounts/accounts-dashboard-client.tsx");
const server = read("../lib/accounts-business-mis.ts");
const action = read("../app/accounts/accounts-snapshot-actions.ts");
assert.match(client, /const MIS_PAGE_SIZE = 50;/);
assert.match(client, /const visibleRows = matches\.slice\(pageStart, pageStart \+ MIS_PAGE_SIZE\)/);
assert.match(client, /visibleRows\.map\(/);
assert.doesNotMatch(client, /matches\.map\(\(\{ row,/);
assert.match(client, /const indexed = useMemo\(\(\) => rows\.map/);
assert.match(client, /buildReconciliationOverview\(snapshot\.rows\)/);
assert.match(client, /MIS_AMOUNT_FORMAT\.format\(value\)/);
assert.match(client, /MIS_DATE_FORMAT\.format\(parsed\)/);
assert.match(client, /refreshInFlight\.current/);
assert.match(client, /fresh\.warnings\.length\) throw/);
assert.doesNotMatch(client, /loadAccountsSnapshotAction|prefetchResult|requestResult/);
const filterHandler = client.slice(client.indexOf("const fetchResult ="), client.indexOf("const refreshReconciliationSnapshot ="));
assert.match(filterHandler, /resolveLocalPeriod/);
assert.doesNotMatch(filterHandler, /Action\(|fetch\(|router\./);
assert.match(server, /fetchAllAccountsPolicies\(null, customerIds\)/);
assert.match(action, /refreshAccountsLocalDatasetAction/);
const page = read("../app/accounts/page.tsx");
assert.doesNotMatch(page, /loadAccountsDashboardSnapshot|loadAccountsLocalDataset/);
assert.match(server, /if \(page\.length < ACCOUNTS_PAGE_SIZE\) break/);
assert.match(server, /getAccessibleCustomerIds\(profile\.id, profile\.role, "view_accounts"\)/);
assert.match(action, /requireCapability\("view_accounts"\)/);
assert.match(action, /canAccessPolicyCommercials\(profile\)/);
console.log("Accounts dashboard bounded rendering, cache safety and full-data contracts passed.");

const localSource = read("../lib/accounts-local-filter.ts");
// Node's native TypeScript stripping is available on the web CI runner.
const { filterAccountsDataset, resolveLocalPeriod } = await import("../lib/accounts-local-filter.ts");
const row = (date, number) => { const cells = Array(32).fill(""); cells[1] = date; cells[12] = number; return cells; };
const dataset = { insurers: [], warnings: [], policies: [
  { date: "2026-11-30", insurerId: "a", row: row("2026-11-29T18:30:00.000Z", "1"), netPremium: 1.004, netPayin: 2.004, payouts: [[3.004, 4.004], [3.004, 4.004]] },
  { date: "2026-11-01", insurerId: "b", row: row("2026-10-31T18:30:00.000Z", "2"), netPremium: 1.004, netPayin: 2.004, payouts: [[3.004, 4.004]] },
  { date: "2026-12-01", insurerId: "a", row: row("2026-11-30T18:30:00.000Z", "3"), netPremium: 10, netPayin: 20, payouts: [] },
]};
const now = new Date("2026-12-07T00:00:00+05:30");
const nov = resolveLocalPeriod("last_month", "", "", "", now);
assert.deepEqual([nov.fromDate, nov.toDate], ["2026-11-01", "2026-11-30"]);
const result = filterAccountsDataset(dataset, nov);
assert.equal(result.policyCount, 2);
assert.equal(result.netPremium, 2.01);
assert.equal(result.projectedNetPayin, 4.01);
assert.equal(result.projectedNetPayout, 9.01);
assert.equal(result.projectedRetention, 12.01);
assert.equal(result.rows[0][12], "2");
assert.equal(filterAccountsDataset(dataset, {...nov, insurerId: "a"}).policyCount, 1);
assert.equal(filterAccountsDataset(dataset, resolveLocalPeriod("mtd", "", "", "", now)).policyCount, 1);
assert.equal(filterAccountsDataset(dataset, resolveLocalPeriod("custom", "2026-11-30", "2026-12-01", "", now)).policyCount, 2);
assert.match(localSource, /policy\.netPayin/);
console.log("Local period, insurer, boundary and unrounded KPI regression passed.");
