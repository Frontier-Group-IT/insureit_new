import type { AccountsDashboardClientSnapshot, AccountsLocalDataset } from "./accounts-business-mis-schema";
import type { AccountsDashboardFilters } from "./accounts-dashboard";

const indiaDate = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" });
const money = (value: number) => Math.round(value * 100) / 100;

export function resolveLocalPeriod(period: AccountsDashboardFilters["period"], from: string, to: string, insurer: string, now = new Date()): AccountsDashboardFilters {
  const today = indiaDate.format(now);
  const first = today.slice(0, 8) + "01";
  if (period === "mtd") { from = first; to = today; }
  if (period === "last_month") {
    to = indiaDate.format(new Date(Date.parse(first + "T00:00:00+05:30") - 86400000));
    from = to.slice(0, 8) + "01";
  }
  return { period, fromDate: from, toDate: to, insurerId: insurer || null };
}

export function filterAccountsDataset(dataset: AccountsLocalDataset, filters: AccountsDashboardFilters): AccountsDashboardClientSnapshot {
  const matches = dataset.policies.filter((policy) =>
    policy.date >= filters.fromDate && policy.date <= filters.toDate &&
    (!filters.insurerId || policy.insurerId === filters.insurerId));
  let netPremium = 0, projectedNetPayin = 0, projectedNetPayout = 0, projectedRetention = 0;
  for (const policy of matches) {
    netPremium += policy.netPremium;
    projectedNetPayin += policy.netPayin;
    for (const [payout, retention] of policy.payouts) {
      projectedNetPayout += payout;
      projectedRetention += retention;
    }
  }
  const rows = matches.map((policy) => policy.row).sort((a, b) =>
    String(a[1] ?? "").localeCompare(String(b[1] ?? "")) || String(a[12] ?? "").localeCompare(String(b[12] ?? "")));
  return {
    rows, insurers: dataset.insurers, policyCount: matches.length,
    netPremium: money(netPremium), projectedNetPayin: money(projectedNetPayin),
    projectedNetPayout: money(projectedNetPayout), projectedRetention: money(projectedRetention),
    warnings: dataset.warnings,
  };
}
