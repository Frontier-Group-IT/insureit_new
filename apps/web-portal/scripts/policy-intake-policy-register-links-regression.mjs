import fs from "node:fs";
import assert from "node:assert/strict";

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

const policiesPage = read("app/policies/page.tsx");
assert(policiesPage.includes('hasEffectiveCapability(profile, "review_policy_intakes", "edit")'), "Policy Register reviewer shortcuts must remain permission-gated to Policy Intake reviewers");
assert(policiesPage.includes('hasEffectiveCapability(profile, "view_policy_intakes", "view")'), "Policy Register RM tracking must require Policy Intake view access");
assert(policiesPage.includes('profile.role === "relationship_manager" && canViewPolicyIntakes'), "Only Relationship Managers with Policy Intake view access may receive the owner-scoped shortcut");
assert(policiesPage.includes("getRmPolicyIntakePredicates(profile.id, profile.role)"), "Hierarchy reviewers must use the Policy Intake Queue's authorized scope");
assert(policiesPage.includes("intakeHierarchyScoped && !intakePredicates?.length"), "Empty hierarchy access must not become organization-wide");
assert(policiesPage.includes("includeActionRequired: canReviewPolicyIntakes"), "Only reviewers may see Action Required counts");
assert(policiesPage.includes("loadPolicyIntakeReviewSummary(admin, {"), "Policy Register must pass the authorized scope to intake summary");
assert(policiesPage.includes("proposalScopeFilter: portfolioFilter"), "Proposal quick link must use the same portfolio as the case register");
assert(policiesPage.includes("PolicyIntakePolicyRegisterLinksPortal"), "Policy Register must mount the Policy Intake quick-link portal");

const duplicateDetector = read("lib/policy-intake-duplicate.ts");
assert(duplicateDetector.includes('const lookupNumbers = Array.from(new Set([...normalizedNumbers, ...rawNumbers]))'), "Registered policy search must include original OCR formatting alongside canonical values");
assert(duplicateDetector.includes('.in("policy_no_normalized", lookupNumbers)'), "Look up canonical and legacy formatted normalized policy numbers");
assert(duplicateDetector.includes('.in("policy_no", lookupNumbers)'), "Also search the original registered policy number");
assert(duplicateDetector.includes("normalizePolicyNumber(policy.policy_no_normalized ?? policy.policy_no ?? \"\")"), "Always compare duplicate candidates after canonical normalization");
assert(duplicateDetector.includes("canonicalPolicyResult.error || formattedPolicyResult.error || intakeResult.error"), "Failed duplicate checks must fail closed");

const summary = read("lib/policy-intake-review-summary.ts");
assert(summary.includes("actionRequired: number | null"), "Policy Register summary must support hiding reviewer-only Action Required");
assert(summary.includes("proposalPending: number | null"), "Policy Register summary must expose the Life / Health Case Register pending count");
assert(summary.includes("loadLifeHealthCaseSummary(admin, options.proposalScopeFilter ?? null)"), "Proposal Pending must be loaded from the shared Life / Health case summary");
assert(summary.includes("proposalPending: proposalSummary?.pending ?? null"), "Policy Register Proposal Pending must use the shared case pending count");
assert(summary.includes('query = query.eq("submitted_by_profile_id", options.submittedByProfileId)'), "Owner Policy Intake summaries must be filtered by the submitting profile before counts are calculated");
assert(summary.includes("options.includeActionRequired ?? true"), "Reviewer summaries must retain Action Required by default");
assert(summary.includes("loadPolicyIntakeDuplicateMatches(admin, rows)"), "Policy Register counts must use the same duplicate detector as the Policy Intake queue");
assert(summary.includes('status: "Duplicate"'), "Duplicate intakes must be excluded from actionable Policy Register counts");
assert(summary.includes('row.status === "ready_for_review" || (options.includeNeedsAttention && row.status === "needs_attention") || (row.status === "processing" && row.ocr_status === "failed")'), "Action Required count must support Queue parity for the dashboard while keeping existing Policy Register defaults");
assert(summary.includes('row.status === "in_review"'), "In Review count must match the Policy Intake queue definition");
assert(summary.includes("fetchAllPages<PolicyIntakeSummaryRow"), "Policy Register summary must count every authorized intake page");
assert(!summary.includes(".limit(500)"), "Policy Register summary must not truncate counts to 500 records");
assert(summary.includes("options.intakeOrFilter"), "Summary must honor authorization predicates");

const caseSummary = read("lib/life-health-case-summary.ts");
assert(caseSummary.includes('from("life_health_cases")'), "Shared Proposal counts must come from life_health_cases");
assert(caseSummary.includes('{ count: "exact", head: true }'), "Life / Health case counts must use exact database counts rather than the visible row limit");
assert(caseSummary.includes('.is("final_policy_id", null)'), "Pending proposals must be cases without a final policy");
assert(caseSummary.includes('.not("final_policy_id", "is", null)'), "Issued proposals must be cases with a final policy");

const quickLinks = read("components/policy-intake-policy-register-links.tsx");
assert(quickLinks.includes('.ui-page-stage a[href="/policies/new"]'), "Policy Intake queue must mount beside the Policy Register Add Policy action");
assert(quickLinks.includes("summary.actionRequired !== null"), "RM summaries must not render the reviewer-only Action Required shortcut");
assert(quickLinks.includes('href="/policy-intakes?view=action"'), "Action Required must deep-link to the Policy Intake Action Required view");
assert(quickLinks.includes('href="/policy-intakes?view=in_review"'), "In Review must deep-link to the Policy Intake In Review view");
assert(quickLinks.includes('href="/policies/life-health-cases"'), "Proposal Pending must open the Case Register");
assert(quickLinks.includes('label="Proposal"'), "The left divider heading must be Proposal");
assert(quickLinks.includes('label="Policy Intake" centered'), "Policy Intake heading must be centered between horizontal divider lines");
assert(quickLinks.includes(">Pending</span>"), "The Proposal section must communicate its pending count");
assert(quickLinks.includes("grid-cols-[125px_285px]"), "Proposal and Policy Intake must render as two grouped top-level sections with sufficient label and count width");
assert(quickLinks.includes("grid-rows-[18px_30px]"), "Each grouped section must keep a compact divider-heading row above its metrics");
assert(quickLinks.includes("grid min-w-0 grid-cols-[160px_125px]"), "Action Required and In Review must have individually sized non-overlapping columns beneath Policy Intake");
assert(quickLinks.includes("border-r-2 border-[#AFC3DB]"), "Proposal and Policy Intake must retain a stronger center divider");
assert(quickLinks.includes("function DividerHeading"), "Section headings must be embedded into horizontal divider lines");
assert(quickLinks.includes('centered ? "min-w-0 flex-1" : "w-3 shrink-0"'), "Centered divider headings must use equal flexible rules on both sides");
assert(quickLinks.includes("h-px min-w-0 flex-1 bg-[#D7E2F2]"), "Divider headings must continue the horizontal rule after the label");
assert(quickLinks.includes("items-center justify-center gap-2"), "Policy Intake metrics must be centered inside their equal sub-columns");
assert(quickLinks.includes("const policyIntakePending = (summary.actionRequired ?? 0) + summary.inReview"), "Policy Intake work may remain as a defensive fallback only");
assert(quickLinks.includes("const proposalPending = summary.proposalPending ?? policyIntakePending"), "Proposal Pending must prefer the shared Case Register pending count");
assert(quickLinks.includes("const pendingActive = proposalPending > 0"), "Proposal Pending urgency must be driven by the synchronized proposal count");
assert(!quickLinks.includes("const totalPending = (summary.actionRequired ?? 0) + summary.inReview"), "Proposal Pending must not directly use Policy Intake Action Required plus In Review");
assert(quickLinks.includes('"text-[#C62828]"'), "Proposal Pending and positive Action Required work must use the same red urgency tone");
assert(quickLinks.includes('"text-[#B54708]"'), "Positive In Review work must use a distinct review tone");
assert(quickLinks.includes('"text-[#66758B]"'), "Zero Policy Intake counts must remain visually neutral");
assert(!quickLinks.includes("rounded-2xl border border-[#D7E2F2] bg-[#F6F9FF]"), "Policy Register summary must not render an outer card background");
assert(!quickLinks.includes("bg-[#FFF0F0]"), "Action Required and Proposal counts must not render badge backgrounds");
assert(!quickLinks.includes("bg-[#FFF7E8]"), "In Review counts must not render badge backgrounds");
assert(!quickLinks.includes("ring-inset"), "Policy Register counts must not render inset badge rings");
assert(quickLinks.includes("const active = count > 0"), "Quick-link urgency must be derived from whether the count is positive");
assert(quickLinks.includes('variant === "action"'), "Action Required must keep its dedicated urgency treatment");
assert(!quickLinks.includes("AlertTriangle"), "Action Required must not render a separate status icon");
assert(!quickLinks.includes("Clock3"), "In Review must not render a separate status icon");
assert(!quickLinks.includes("ChevronRight"), "Policy Intake status links must not add chevrons that waste header space");

const queue = read("components/policy-intake-workspace.tsx");
assert(queue.includes("function resolvedPolicyType("), "Queue must resolve legacy intake type from explicit OCR policy evidence");
assert(queue.includes('if (row.ocr_status !== "completed") return null'), "Do not infer policy category from pending OCR");
assert(queue.includes('field(row, "policy_product")'), "Use OCR policy product evidence for historical records");
assert(queue.includes('candidates.length === 1'), "Ambiguous categories must remain unclassified");
assert(queue.includes("policyTypeLabel(resolvedPolicyType(row))"), "Desktop and mobile must show the resolved policy category");
assert(queue.includes(">Type unavailable</p>"), "Unclassified legacy records must not be mislabeled Historical");
assert(!queue.includes('>Historical</p>'), "Remove misleading Historical policy type subtitle");

assert(queue.includes('aria-label="Policy intake status filters"'), "Queue status filters retain accessible group label");
for (const style of ["[&>div]:!border-0", "[&>div]:!bg-transparent", "[&>div]:!rounded-none", "[&>div]:!p-0", "[&>div]:!flex-wrap", "[&>div]:!overflow-visible"]) {
  assert(queue.includes(style), "Status filter group must have no outer border and remain visible: "+style);
}
assert(queue.includes('completed: "bg-white hover:bg-[#FAFCFF]"'), "Completed table rows remain white");
assert(queue.includes('processing: "bg-white hover:bg-[#FAFCFF]"'), "Processing table rows remain white");


assert(!queue.includes('>Policy / Insurer</th>'), "Redundant Policy / Insurer heading must not appear in the intake queue");
assert(queue.includes('>Insurer / Policy</th>'), "Keep the leading Insurer / Policy column");
const tableMarkup = queue.slice(queue.indexOf('<table className="w-full'), queue.indexOf('</table>') + '</table>'.length);
const headingMarkup = tableMarkup.slice(tableMarkup.indexOf('<thead'), tableMarkup.indexOf('</thead>'));
assert.equal((headingMarkup.match(/<th /g) ?? []).length, 10, "Policy Intake queue must retain eight original headers plus Intake Type and Action");
const tableRowMarkup = tableMarkup.slice(tableMarkup.indexOf('<tbody'), tableMarkup.indexOf('</tbody>'));
assert.equal((tableRowMarkup.match(/<td /g) ?? []).length, 10, "Policy Intake queue must have ten data cells aligned with headers");
assert(tableMarkup.includes('min-w-[1190px]'), "Compact queue keeps enough width and scrolling for queued status and Retry Fetch");
assert(headingMarkup.includes('w-[135px] px-2.5 py-2">Detail Status') && headingMarkup.includes('w-[150px] pl-0 pr-2 py-2">Status'), "Status columns use approved 135px Detail Status and 150px single-line Status widths");
assert(headingMarkup.indexOf('>Detail Status</th>') < headingMarkup.indexOf('>Status</th>') && headingMarkup.indexOf('>Status</th>') < headingMarkup.indexOf('>Action</th>'), "Keep Detail Status, Status and Action columns in their original order");
assert(tableRowMarkup.includes('<td className="pl-0 pr-2 py-1.5"><span className="inline-flex shrink-0 whitespace-nowrap motion-safe:transition-transform motion-safe:duration-200 group-hover:translate-x-0.5"><IntakeStatusBadge row={row} /></span></td>'), "Status badge stays in its original cell with reduced left padding");
assert(tableMarkup.includes('flex-nowrap items-center gap-2 whitespace-nowrap'), "Queued status and Retry Fetch must remain side by side");
assert(tableMarkup.includes('>Queued</span>') && tableMarkup.includes('Clock3'), "Queued status retains blue clock icon styling");
assert(tableMarkup.includes('PolicyIntakeOcrRetryButton'), "Authorized Retry Fetch action must remain available");
assert(headingMarkup.includes(">Intake Type</th>") && headingMarkup.includes(">Action</th>"), "Intake Type and Action columns must be present");
assert(tableRowMarkup.includes("intakeTypeLabel(row)") && tableRowMarkup.includes(">View</Link>"), "New columns must display lane and View action");

assert(!queue.includes('row.policy_type?"Policy copy":"Historical"'), "Policy Type table rows must not display a redundant Policy copy subtitle");
assert(queue.includes('row.ocr_status === "completed" ? "Unregistered" : "Fetching…"'), "Fetched vehicles without a registration number display Unregistered");
assert(queue.includes('field(row, "vehicle_registration_number") ||'), "Existing registration numbers remain visible");
assert(/isProposal\(row\)\s*\?\s*"—"\s*:\s*field\(row, "vehicle_registration_number"\)/.test(queue), "Proposal-only rows keep their existing non-vehicle placeholder");
const intakePage = read("app/policy-intakes/page.tsx");
assert(intakePage.includes("type PolicyIntakeSearchParams = { view?: string }"), "Policy Intake route must accept the view query parameter");
assert(intakePage.includes('if (value === "in_review") return "in_review"'), "In Review deep links must be valid for reviewer and owner views");
assert(intakePage.includes('return reviewer ? "action" : "open"') && intakePage.includes('if (value === "open") return "open"'), "Non-reviewers must land on their real open nonduplicate work, not reviewer-only Action Required or historical All Records");
const intakeScope = read("lib/partner-policy-intake-read-access.ts");
assert(intakePage.includes("getPartnerEmployeeIntakeReadScope") && intakeScope.includes("hierarchyIntakeRoles.has(profile.role)"), "Hierarchy roles retain verified reporting-subtree Partner/Branch scope");
assert(/getRmPolicyIntakePredicates\(profileId,\s*profile.role\)/.test(intakeScope), "RM intake scope remains resolved on the server");
assert(intakeScope.includes('return { mode:"submitter",profileId }'), "Non-reviewers remain scoped to their own submissions");
assert(intakePage.includes('page = page.eq("submitted_by_profile_id", submitterFilter)'), "Non-RM own-submitter filtering must be applied to database queries");
assert(intakePage.includes("initialView={initialView}"), "Policy Intake route must pass the deep-linked initial view into the workspace");

const caseRegister = read("app/policies/life-health-cases/page.tsx");
assert(caseRegister.includes('Case register'), "Proposal Pending destination must remain the Case Register");
assert(caseRegister.includes('type CaseFilter = "pending" | "rejected" | "issued" | "all"'), "Case Register must retain its pending default view");
assert(caseRegister.includes("loadLifeHealthCaseSummary(admin, downlineCaseFilter)"), "Case Register tabs must use the same shared exact-count loader as Policy Register Proposal Pending");
assert(caseRegister.includes('lineFilter === "all" && caseSummary ? caseSummary.pending'), "Case Register All-line Pending must prefer the exact shared database count while Life/Health filters use their scoped counts");

const workspace = read("components/policy-intake-workspace.tsx");
assert(workspace.includes("export type PolicyIntakeViewKey"), "Policy Intake view keys must remain explicit and typed");
assert(workspace.includes('useState<ViewKey>(initialView ?? (reviewer ? "action" : "open"))'), "Policy Intake workspace must honor owner In Review deep links while defaulting non-reviewers to nonduplicate open work");
const statusBuckets = read("lib/policy-intake-status-buckets.ts");
assert(workspace.includes('action: bucketCounts.action_required') && statusBuckets.includes('row.status === "ready_for_review"') && statusBuckets.includes('row.status === "needs_attention"') && statusBuckets.includes('row.ocr_status === "failed"'), "Action Required uses the shared full-status definition, excluding derived duplicates");
assert(workspace.includes('inReview: bucketCounts.in_review') && statusBuckets.includes('row.status === "in_review"'), "In Review uses canonical effective classification");


const queueMotion = read("components/policy-intake-queue-motion.module.css");
assert(queueMotion.includes("infinite"), "Queue badges need genuinely continuous motion");
assert(queueMotion.includes("@keyframes queueIndicatorBreathe"), "Queue status dots must animate softly without hover");
assert(queueMotion.includes("animation: queueIndicatorBreathe 3.2s ease-in-out infinite"), "Queue dot opacity animation must be subtle and slow");
assert(!queueMotion.includes("@keyframes queueStatusPulse") && !queueMotion.includes("box-shadow"), "Queue badges must not display pulsing background halos");
assert(queueMotion.includes("@keyframes queueClockTilt"), "Queued clock has a gentle two-degree movement");
assert(queueMotion.includes("@media (prefers-reduced-motion: reduce)"), "Respect system reduced motion");
assert(workspace.includes("queueMotion.badge"), "Queue status badges must use continuous motion");
assert(workspace.includes("queueMotion.queued"), "Queued badge must use continuous motion");
assert(workspace.includes("queueMotion.fetching"), "Fetching detail badge must use continuous motion");
console.log("policy intake policy register links regression: ok");
