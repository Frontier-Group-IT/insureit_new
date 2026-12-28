import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const policyReportMigration = await readFile(
  new URL("../../../supabase/migrations/20260831181500_optimize_policy_business_report_enrichment.sql", import.meta.url),
  "utf8",
);
const financeReportMigration = await readFile(
  new URL("../../../supabase/migrations/20260831184000_optimize_finance_report_deferred_enrichment.sql", import.meta.url),
  "utf8",
);
const renewalReportMigration = await readFile(
  new URL("../../../supabase/migrations/20260831190000_optimize_renewal_report_deferred_enrichment.sql", import.meta.url),
  "utf8",
);

for (const file of [
  "../app/policies/commercial-review/commercial-review-client.tsx",
  "../app/reports/(workspace)/page.tsx",
  "../app/accounts/other-recon/page.tsx",
  "../components/reports/report-navigation.tsx",
]) {
  const source = await readFile(new URL(file, import.meta.url), "utf8");
  const links = source.match(/<Link\b[^>]*>/gs) ?? [];
  assert.ok(links.length > 0, `${file}: expected navigation links`);
  for (const link of links) {
    assert.match(
      link,
      /prefetch=\{false\}/,
      `${file}: heavy authenticated navigation must not auto-prefetch`,
    );
  }
}

assert.match(
  policyReportMigration,
  /row_page_base\s+as\s*\(/i,
  "Policy business report should paginate before customer/vehicle/insurer display enrichment.",
);
assert.match(
  policyReportMigration,
  /from\s+row_page_base\s+f\s+join\s+public\.customers/i,
  "Policy business report row enrichment should run only on the paginated register rows.",
);
assert.doesNotMatch(
  policyReportMigration,
  /from\s+public\.policies\s+p[\s\S]*?join\s+public\.customers\s+c\s+on\s+c\.id=p\.customer_id[\s\S]*?where/i,
  "Policy business report base scan should not enrich every policy with customer display data before filtering and pagination.",
);

assert.match(
  financeReportMigration,
  /register_page\s+as\s*\(/i,
  "Finance report should paginate before customer and vehicle display enrichment.",
);
assert.match(
  financeReportMigration,
  /from\s+register_page\s+f\s+join\s+public\.customers/i,
  "Finance report customer enrichment should run only on paginated register rows.",
);
assert.doesNotMatch(
  financeReportMigration,
  /from\s+public\.policies\s+p\s+join\s+public\.customers/i,
  "Finance report base scan should not join every policy to customer display data.",
);
assert.doesNotMatch(
  financeReportMigration,
  /from\s+public\.policies\s+p[\s\S]{0,1200}?left\s+join\s+public\.vehicles/i,
  "Finance report base scan should not join every policy to vehicle display data.",
);

assert.match(
  renewalReportMigration,
  /page_base\s+as\s*\(/i,
  "Renewal report should paginate before customer, vehicle, and risk display enrichment.",
);
assert.match(
  renewalReportMigration,
  /from\s+page_base\s+pb\s+left\s+join\s+public\.customers/i,
  "Renewal report customer enrichment should run only on paginated rows.",
);
assert.doesNotMatch(
  renewalReportMigration,
  /from\s+public\.policies\s+p[\s\S]{0,1200}?left\s+join\s+public\.customers/i,
  "Renewal report base scan should not enrich every policy with customer display data.",
);
assert.doesNotMatch(
  renewalReportMigration,
  /from\s+public\.policies\s+p[\s\S]{0,1200}?left\s+join\s+public\.vehicles/i,
  "Renewal report base scan should not enrich every policy with vehicle display data.",
);

console.log("Commercial/reports prefetch regression passed.");


const managementExport = await readFile(new URL("../app/reports/export/management-pack/route.ts", import.meta.url), "utf8");
const managementLoader = await readFile(new URL("../lib/reports/management-pack.ts", import.meta.url), "utf8");
assert.match(managementExport, /await requireCapability\("view_reports"\)/, "RM exports must require reporting capability");
assert.match(managementExport, /const operationalOnly = !fullCommercialAccess && \(\s*profile\?\.role === "relationship_manager" \|\|/, "RMs receive operational-only exports, not commercial access");
assert.match(managementExport, /\(!fullCommercialAccess && !operationalOnly\)/, "Other restricted roles remain denied");
assert.match(managementExport, /operationalOnly && request\.nextUrl\.searchParams\.has\("snapshot"\)/, "Restricted users cannot export archived snapshots");
assert.match(managementExport,
  /const pack = archived\?\.pack \?\? await loadManagementPack\(profile, \{ month, from, to, business,(?: businessSelection,)? category \}, \{ operationalOnly \}\);/,
  "Live export must use authenticated profile and operational-only loader, and archived path must remain separately guarded");
assert.match(managementExport, /new Set\(\["Business", "Distribution", "Claims", "Renewal snapshot", "Operations snapshot"\]\)/, "Operational CSV sections must exclude Finance and Governance");
assert.match(managementExport, /operationalOnly \? allRows\.filter\(\(\[section\]\) => operationalSections\.has\(section\)\) : allRows/, "Restricted CSV must apply section allowlist");
assert.match(managementLoader, /options\.operationalOnly \? Promise\.resolve\(\{ report: emptyFinanceReport\(\) \}\) : loadFinanceReport\(profile, monthQuery\)/, "Restricted export must never load financial reports");
assert.match(managementLoader, /const canViewGovernance = !options\.operationalOnly && await hasEffectiveCapability/, "Restricted export cannot load governance");
for (const loader of ["loadPolicyBusinessNetReport", "loadDistributionReport", "loadClaimsReport", "loadRenewalReport", "loadOperationsReport"]) {
  assert.ok(managementLoader.includes(loader + "(profile,"), loader + " must use the authenticated report scope");
}
console.log("RM operational management export security regression passed.");
