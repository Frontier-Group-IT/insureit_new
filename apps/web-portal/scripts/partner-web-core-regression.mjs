import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function assert(condition, message) {
  if (!condition) {
    console.error("Partner web core regression failed: " + message);
    process.exitCode = 1;
  }
}

function walk(relativeDir) {
  const full = path.join(root, relativeDir);
  if (!fs.existsSync(full)) return [];
  const out = [];
  for (const entry of fs.readdirSync(full, { withFileTypes: true })) {
    const rel = path.join(relativeDir, entry.name);
    if (entry.isDirectory()) out.push(...walk(rel));
    else if (/\.(ts|tsx|mjs)$/.test(entry.name)) out.push(rel);
  }
  return out;
}


// Retired Intermediaries Overview must never render, including when navigating
// back from Groups or opening an old /intermediaries bookmark.
const intermediaryRoot = read("app/intermediaries/page.tsx");
assert(intermediaryRoot.includes('redirect('), "legacy Intermediaries root must redirect");
assert(intermediaryRoot.includes('"/intermediaries/partner"'), "Intermediaries root must default to Partner");
assert(!intermediaryRoot.includes("OverviewIntermediaryRegister"), "removed Intermediaries Overview must not render");

// Partner App saves applications before intermediary master materialization.
const operationsRegister = read("app/intermediaries/intermediary-register.tsx");
const operationsClient = read("app/intermediaries/partner-register-client.tsx");
assert(operationsRegister.includes("getAccessibleIntermediaryApplicationIds(profile.id, profile.role)"),
  "Pending mobile Partner applications must use existing application-level access scope");
assert(operationsRegister.includes('mobile_partner_only: true'),
  "Register must discover only unmaterialized mobile Partner applications");
assert(operationsRegister.includes('application.partner_status === "active_partner"'),
  "Active Partner records must not be incorrectly projected as onboarding");
assert(operationsRegister.includes('alreadyLinked.has(application.id)'),
  "Register must not duplicate applications already represented by intermediary master rows");
assert(operationsRegister.includes('isApplicationOnly: true'),
  "Pending application rows must never be mistaken for intermediary master records");
assert(operationsRegister.includes('partnerStatus: "Onboarding"'),
  "Newly submitted Partner App details must appear in the Onboarding filter");
assert(operationsRegister.includes('canCreateLinked: false'),
  "Application-only rows cannot create linked accounts before activation");
assert(operationsClient.includes('!row.isApplicationOnly'),
  "IT Super User permanent delete must exclude application-only display rows");
assert(operationsClient.includes("row.applicationId"),
  "Partner Register rows must preserve the authorized application review link");

const requiredRoutes = [
  "app/partner/page.tsx",
  "app/partner/business/page.tsx",
  "app/partner/customers/page.tsx",
  "app/partner/customers/[id]/page.tsx",
  "app/partner/policies/page.tsx",
  "app/partner/policies/[id]/page.tsx",
  "app/partner/renewals/page.tsx",
  "app/partner/renewals/external/page.tsx",
  "app/partner/claims/page.tsx",
  "app/partner/claims/[id]/page.tsx",
  "app/partner/policy-intakes/page.tsx",
  "app/partner/policy-intakes/new/page.tsx",
  "app/partner/policy-intakes/[id]/page.tsx",
  "app/partner/payout/page.tsx",
  "app/partner/network/page.tsx",
  "app/partner/search/page.tsx",
  "app/partner/activity/page.tsx",
  "app/partner/account/page.tsx",
  "app/partner/account/registration/page.tsx",
  "app/partner/profile/page.tsx",
  "app/partner/support/page.tsx",
];

for (const route of requiredRoutes) {
  assert(fs.existsSync(path.join(root, route)), "missing required Partner route: " + route);
}

const homePage = read("app/partner/page.tsx");
const homeTrend = read("app/partner/partner-business-trend.tsx");
const homeTrendResponsiveFix = read("components/partner-portal/partner-business-trend-responsive-fix.tsx");
assert(homePage.includes('data-partner-home-reference-hero="true"'), "Partner Home must retain the approved reference header treatment");
assert(homePage.includes('bg-white'), "Partner Home header must retain the approved white background");
assert(!homePage.includes('data-partner-home-truck-art="true"'), "Partner Home header must not reintroduce truck artwork");
assert(!homePage.includes('/assets/Custom-Icons/optimized-128/fleet-vehicle.png'), "Partner Home header must not reintroduce the fleet vehicle asset");
assert(homeTrend.includes('data-partner-home-reference-cta="true"'), "Partner Home header must retain the reference-aligned CTA");
assert(homeTrend.includes('bg-[#163968]'), "Partner Home CTA must retain the approved New Intake-style navy treatment");
assert(homeTrend.includes('href="/partner/business"'), "Partner Home header CTA must continue to open My Business");
assert(homePage.includes("Welcome, {name}"), "Partner Home header must keep the dynamic Partner display name");
assert(homeTrend.includes("View My Business"), "Partner Home header must keep the My Business CTA label");
assert(!homePage.includes("Partner Overview"), "Partner Home header must keep the approved compact layout without the Partner Overview eyebrow");
assert(!homePage.includes("Business highlights"), "Partner Home must not render the removed Business highlights section");
assert(homePage.includes("<PartnerBusinessTrend"), "Partner Home must render the dedicated interactive business trend component");
assert(homeTrend.includes('data-partner-business-trend-tooltip="true"'), "Partner Home business trend must expose the period detail tooltip");
assert(homeTrend.includes("Net Premium:"), "Partner Home business trend tooltip must show Net Premium");
assert(homeTrend.includes("Policies:"), "Partner Home business trend tooltip must show Policies");
assert(!homeTrend.includes("<polyline"), "Partner Home business trend must not render the policy connecting line");
assert(homeTrend.includes('data-partner-business-trend-chart="true"'), "Partner Home business trend must expose a stable responsive chart hook");
assert(homeTrend.includes('role="group"'), "Partner Home interactive trend must preserve accessible interactive descendants");
assert(!homeTrend.includes('role="img"'), "Partner Home interactive trend must not hide point controls behind an image role");
assert(homeTrendResponsiveFix.includes('[data-partner-business-trend="interactive"] svg[data-partner-business-trend-chart="true"]'), "Partner Home responsive trend fix must bind to the stable chart hook");
assert(homeTrendResponsiveFix.includes("const SOURCE_PLOT_LEFT = 30;"), "Partner Home responsive trend fix must match the current chart left boundary");
assert(homeTrendResponsiveFix.includes("const SOURCE_PLOT_RIGHT = 570;"), "Partner Home responsive trend fix must match the current chart right boundary");

const guardedSurface = [
  ...walk("app/partner"),
  ...walk("components/partner-portal"),
  "lib/partner-web.ts",
  "lib/partner-external-renewals.ts",
].filter((file, index, files) => files.indexOf(file) === index);

for (const file of guardedSurface) {
  const source = read(file);
  assert(!source.includes("@/lib/supabase-admin"), file + " imports supabase-admin");
  assert(!source.includes("createSupabaseAdminClient"), file + " uses createSupabaseAdminClient");
}

const catchAll = read("app/partner/[...section]/page.tsx");
assert(catchAll.includes("await getPartnerWebSession()"), "unknown Partner routes must authenticate first");
assert(catchAll.includes("notFound()"), "unknown Partner routes must fail closed with notFound");
assert(!catchAll.includes("Construction"), "catch-all must not render a coming-soon placeholder");

const activity = read("app/partner/activity/page.tsx");
assert(!activity.includes('"/partner/learn"'), "activity must not link to an unimplemented Partner Learn route");

const login = read("components/login-form.tsx");
assert(login.includes('verifiedSession.role === "intermediary"'), "login must route intermediary identities using the verified server session role");
assert(login.includes('"/partner"'), "intermediary login must target /partner");

const legacyPortal = read("app/intermediary-portal/page.tsx");
assert(legacyPortal.includes('redirect("/partner/account/registration")'), "legacy intermediary portal must redirect to Partner registration");
assert(!legacyPortal.includes("createSupabaseAdminClient"), "legacy compatibility route must not retain admin reads");

const renewalsPage = read("app/partner/renewals/page.tsx");
assert(renewalsPage.includes("listPartnerWebRenewals"), "renewals page must use backend-filtered renewal pagination");
assert(!renewalsPage.includes("listPartnerWebPolicies"), "renewals page must not paginate generic policies then filter renewal windows locally");
assert(!renewalsPage.includes("visibleRows"), "renewal window filtering must not happen after pagination");

const partnerNavigation = read("components/partner-portal/partner-navigation.tsx");
const partnerMobileNavigation = read("components/partner-portal/partner-mobile-navigation.tsx");
assert(partnerNavigation.includes('href="/partner/renewals/external"'), "Partner navigation must expose the isolated external opportunity workspace");
assert(partnerNavigation.includes("Internal Renewal"), "Partner navigation must expose Internal Renewal");
assert(partnerNavigation.includes("External Renewal"), "Partner navigation must expose External Renewal");
assert(partnerMobileNavigation.includes('href="/partner/renewals/external"'), "Partner mobile navigation must expose the isolated external opportunity workspace");
assert(partnerMobileNavigation.includes("Internal Renewal"), "Partner mobile navigation must expose Internal Renewal");
assert(partnerMobileNavigation.includes("External Renewal"), "Partner mobile navigation must expose External Renewal");

const partnerWeb = read("lib/partner-web.ts");
assert(partnerWeb.includes('supabase.rpc("partner_app_list_renewals"'), "Partner renewal adapter must use scoped renewal RPC");
assert(partnerWeb.includes("policy_service_source: string | null"), "Partner claim rows must expose the canonical claim source");

const insurerLogoResolver = read("lib/insurer-logo.ts");
// Validate the actual decimal formatter in the CI regression path.
const { normalizePolicyMoney } = await import("../lib/policy-money-precision.ts");
assert(normalizePolicyMoney("8179.549999999999") === "8179.55", "Money normalization failed for 8179.549999999999");
assert(normalizePolicyMoney("2607.000000000001") === "2607.00", "Money normalization failed for 2607.000000000001");
assert(normalizePolicyMoney("425") === "425.00", "Money normalization failed for 425");
assert(normalizePolicyMoney("0.005") === "0.01", "Money normalization failed for 0.005");
const policyOnboardingAction = read("lib/policy-onboarding-engine.ts");
assert(policyOnboardingAction.includes('addOnPremium: moneyOrZero(payload.premium.addOnPremium)'), "Policy booking must normalize Add-on Premium before RPC");
assert(policyOnboardingAction.includes('lowerMessage.includes("invalid add-on premium")'), "Policy booking must identify Add-on Premium errors");
const policyOnboardingForm = read("components/policy-unified-form.tsx");
assert(policyOnboardingForm.includes('onBlur={()=>normalizePremiumField("addOnPremium")}'), "Add-on Premium must display normalized currency precision");
const sharedClaimHeader = read("components/spot-survey/spot-survey-workspace-v2.tsx");
assert(sharedClaimHeader.includes('from "@/lib/vehicle-brand-logo"'), "Shared Claim Detail header must use the shared vehicle brand logo resolver");
assert(sharedClaimHeader.includes('label="Vehicle No." title={vehicleNumber}') && sharedClaimHeader.includes('label="Model" title={model} singleLine logo={<ManufacturerLogo name={make} />}'), "Claim Detail must separate Vehicle No. and Model while retaining manufacturer logo");
assert(!sharedClaimHeader.includes('<Info label="Make & Model"'), "Remove the redundant Make & Model column");
assert(!sharedClaimHeader.includes('<Info label="Insurer"'), "Remove the Insurer column from the compact header");
assert(!sharedClaimHeader.includes('<Info label="Claim Status"'), "Remove the Claim Status column from the compact header");
assert(!sharedClaimHeader.includes('<Info label="Spot Intimation Date & Time"'), "Remove the Spot Intimation Date & Time column from the compact header");
assert(!sharedClaimHeader.includes("const vehicleBrandLogos:"), "Shared Claim Detail header must not keep a duplicate vehicle brand logo map");
assert(!sharedClaimHeader.includes("const insurerBrandLogos:"), "Shared Claim Detail header must not keep a duplicate insurer logo map");
assert(sharedClaimHeader.includes('Claim Journey'), "Shared Claim Detail must show the Claim Journey reference title");
assert(sharedClaimHeader.includes('claim-journey-header.module.css'), "Shared Claim Detail must use the scoped navy gradient header");
assert(sharedClaimHeader.includes('href="/claims"'), "Claim Journey header must retain Back navigation");
assert(sharedClaimHeader.includes('label="Vehicle No." title={vehicleNumber}') && sharedClaimHeader.includes('label="Model" title={model} singleLine logo={<ManufacturerLogo name={make} />}'), "Claim Journey must show separate Vehicle No. and Model with manufacturer logo");
assert(sharedClaimHeader.includes('PolicyMeta label="Policy source"'), "Claim Journey must retain the policy metadata strip");
const claimHeaderStyles = read("components/spot-survey/claim-journey-header.module.css");
assert(claimHeaderStyles.includes("linear-gradient(112deg, #052658"), "Claim Journey header must use the navy-blue gradient treatment");
assert(claimHeaderStyles.includes("prefers-reduced-motion"), "Claim Journey effects must respect reduced motion preferences");

const partnerClaimDetailPage = read("app/partner/claims/[id]/page.tsx");
const operationsClaimDetailPage = read("app/claims/[id]/page.tsx");
assert(!partnerClaimDetailPage.includes("mix-blend-screen"), "Partner Claim Detail must not force manufacturer logos through dark-header filters");
assert(!operationsClaimDetailPage.includes("mix-blend-screen"), "Operations Claim Detail must not force manufacturer logos through dark-header filters");
const partnerPolicyDetailPage = read("app/partner/policies/[id]/page.tsx");
assert(partnerPolicyDetailPage.includes("data.activity_history.map"), "Partner Policy detail must render canonical activity_history");
assert(!partnerPolicyDetailPage.includes('id: "policy-status"'), "Partner Policy detail must not render synthetic Policy status activity");
assert(!partnerPolicyDetailPage.includes('id: "policy-period"'), "Partner Policy detail must not render synthetic Policy period activity");
assert(partnerPolicyDetailPage.includes("Created By:"), "Partner Policy detail must show canonical audit actor details");
assert(!partnerPolicyDetailPage.includes("Insurer Pay-in"), "Partner Policy detail must not expose Insurer Pay-in in the Partner UI");
assert(!partnerPolicyDetailPage.includes("PayIn-PayOut"), "Partner Policy detail must not expose the combined PayIn-PayOut heading");
assert(partnerPolicyDetailPage.includes(">Partner Payout</p>"), "Partner Policy detail must retain a Partner Payout section heading");
assert(partnerPolicyDetailPage.includes('title="Partner Payout"'), "Partner Policy detail must retain the Partner Payout action");

const partnerVehicleDetailPage = read("app/partner/vehicles/[id]/page.tsx");
assert(partnerVehicleDetailPage.includes("data.activity_history.map"), "Partner Vehicle detail must render canonical activity_history");
assert(!partnerVehicleDetailPage.includes('id: "vehicle-registration"'), "Partner Vehicle detail must not render synthetic Vehicle registration activity");
assert(!partnerVehicleDetailPage.includes('id: "vehicle-linked-business"'), "Partner Vehicle detail must not render synthetic linked business activity");
assert(partnerVehicleDetailPage.includes("Created By:"), "Partner Vehicle detail must show canonical audit actor details");

const partnerPolicyPage = read("app/partner/policies/page.tsx");
const partnerFleetSummary = read("app/partner/customers/[id]/partner-customer-fleet-summary.tsx");
assert(insurerLogoResolver.includes('/assets/insurers/national-insurance.png'), "shared insurer resolver must expose National Insurance PNG");
assert(insurerLogoResolver.includes('nationalinsurancecompanylimited: "nationalinsurance"'), "National Insurance legal name alias must resolve");
assert(insurerLogoResolver.includes('/assets/insurers/united-india-insurance.png'), "shared insurer resolver must use the new United India PNG asset");
assert(partnerPolicyPage.includes("getInsurerLogo(row.insurer_name)"), "Partner Policy Register must use the shared insurer resolver");
const policyLogoIndex = partnerPolicyPage.indexOf("getInsurerLogo(row.insurer_name)");
const policyProductIndex = partnerPolicyPage.indexOf("{product.main}");
const insurerNameIndex = partnerPolicyPage.indexOf('{row.insurer_name || "Insurer not recorded"}');
assert(policyLogoIndex >= 0 && policyProductIndex >= 0 && policyLogoIndex < policyProductIndex, "Partner Policy Register insurer logo must render before Policy / Product text");
assert(insurerNameIndex > policyProductIndex, "Partner Policy Register Insurer column must remain text-only after the Policy / Product logo");
assert(partnerFleetSummary.includes("getInsurerLogo(policy.insurer_name)"), "Partner Fleet Summary must use the shared insurer resolver");

const partnerBusinessPage = read("app/partner/reports/business/page.tsx");
assert(partnerBusinessPage.includes('from "@/lib/insurer-logo"'), "My Business Top Insurer Contribution must use the shared insurer logo resolver");
assert(partnerBusinessPage.includes("getInsurerLogo(row.name)"), "My Business insurer rows must resolve logo from insurer name");
assert(partnerBusinessPage.includes("<InsurerTable rows={insurerRows} />"), "My Business must render the report-style insurer table");
assert(!partnerBusinessPage.includes('shrink-0 text-[#6D7D96]'), "My Business KPI cards must not render right-side arrows");
assert(partnerBusinessPage.includes('alt={`${row.name} logo`}'), "My Business insurer logos must keep accessible alt text");
assert(!/pay-?in|payin/i.test(partnerBusinessPage), "Partner My Business must not expose pay-in labels or fields");

const partnerActivityPage = read("app/partner/activity/page.tsx");
const partnerActivityTimeline = read("app/partner/activity/activity-timeline-client.tsx");
assert(partnerActivityPage.includes("getPartnerWebClaimDetail"), "Partner Activity must enrich claim rows with insurer context");
assert(partnerActivityTimeline.includes('from "@/lib/insurer-logo"'), "Partner Activity must use the shared insurer logo resolver");
assert(partnerActivityTimeline.includes("getInsurerLogo(insurerName)"), "Partner Activity Type column must resolve insurer logos");
assert(partnerActivityTimeline.includes("Insurance company"), "Partner Activity insurer logo must keep accessible fallback alt text");

const partnerPayoutPage = read("app/partner/payout/page.tsx");
assert(partnerPayoutPage.includes('from "@/lib/insurer-logo"'), "Partner Payout must use the shared insurer logo resolver");
assert(partnerPayoutPage.includes("getPartnerWebPolicyDetail"), "Partner Payout must resolve insurer context from policy detail");
assert(partnerPayoutPage.includes("getInsurerLogo(insurerName)"), "Partner Payout Reference / Customer column must resolve insurer logo");
assert(partnerPayoutPage.includes("Insurance company"), "Partner Payout insurer logo must keep accessible fallback alt text");

const partnerClaimsPage = read("app/partner/claims/page.tsx");
const operationsClaimsWorkspace = read("app/claims/claims-workspace.tsx");
assert(operationsClaimsWorkspace.includes('from "@/lib/insurer-logo"'), "Operations Claims must use the shared insurer logo resolver");
assert(!operationsClaimsWorkspace.includes(">Sr. No.</th>"), "Operations Claims must not render the serial-number column");
assert(operationsClaimsWorkspace.includes("getInsurerLogo(insurerName)"), "Operations Claims Customer / Mobile column must resolve insurer logos");
assert(operationsClaimsWorkspace.includes("Insurance company"), "Operations Claims insurer logo must keep accessible fallback alt text");
assert(/<\/table>\s*\{!visibleRows\.length \? <div className="flex min-h-\[290px\] flex-1 items-center justify-center bg-white"><RegisterEmptyState kind="claims" prominent/.test(operationsClaimsWorkspace), "Operations Claims empty state must fill the table body beneath all ten column headers");
assert((operationsClaimsWorkspace.match(/<th className=/g) || []).length === 10, "Preserve all ten Operations Claims column headers");

const partnerClaimsPortfolio = read("app/partner/claims/claims-portfolio.tsx");
assert(!partnerClaimsPortfolio.includes("Sr. No."), "Partner Claims must not show the Sr. No. column");
assert(partnerClaimsPortfolio.includes('from "@/lib/insurer-logo"'), "Partner Claims must use the shared insurer logo resolver");
assert(partnerClaimsPortfolio.includes("getInsurerLogo(claim.insurerName)"), "Partner Claims Customer / Mobile column must resolve insurer logos from insurerName");
assert(partnerClaimsPortfolio.includes("Insurance company"), "Partner Claims insurer logo must keep an accessible fallback alt");
assert(partnerClaimsPage.includes('row.policy_service_source === "external" ? "external" : "internal"'), "Partner claims must classify only explicit external sources as external");
assert(!partnerClaimsPage.includes('row.policy_service_source === "internal" ? "internal" : "external"'), "Partner claims must not default missing claim source to external");

const partnerClaimSourceMigrationPath = path.resolve(root, "../../supabase/migrations/20260919051359_partner_claim_source_classification.sql");
assert(fs.existsSync(partnerClaimSourceMigrationPath), "Partner claim source classification migration is missing");
if (fs.existsSync(partnerClaimSourceMigrationPath)) {
  const migration = fs.readFileSync(partnerClaimSourceMigrationPath, "utf8");
  assert(migration.includes("cl.policy_service_source::text as policy_service_source"), "Partner claims RPC must return claims.policy_service_source");
  assert(migration.includes("f.policy_service_source"), "Partner claims RPC result must project policy_service_source");
}

const internalRenewalPage = read("app/partner/renewals/page.tsx");
assert(internalRenewalPage.includes('from "@/lib/insurer-logo"'), "Internal Renewal must use the shared insurer logo resolver");
assert(internalRenewalPage.includes("getInsurerLogo(row.insurer_name)"), "Internal Renewal first column must resolve insurer logo from insurer_name");
assert(internalRenewalPage.includes("Insurance company"), "Internal Renewal insurer logo must keep accessible fallback alt text");

const operationsVehicleWorkspace = read("app/vehicles/vehicle-workspace.tsx");
assert(operationsVehicleWorkspace.includes('from "@/lib/vehicle-brand-logo"'), "Operations Vehicle Portfolio must use the shared vehicle brand logo resolver");
assert(operationsVehicleWorkspace.includes("getVehicleBrandLogo(vehicle.make)"), "Operations Vehicle column must resolve manufacturer logo from vehicle.make");
assert(operationsVehicleWorkspace.includes("Vehicle manufacturer"), "Operations Vehicle manufacturer logo must keep accessible fallback alt text");
assert(operationsVehicleWorkspace.includes('max-h-[22px] max-w-[26px]'), "Operations Vehicle manufacturer logos must use the compact Tata-sized footprint");
assert(operationsVehicleWorkspace.includes('pl-[62px] pr-3 text-left">Vehicle</th>'), "Operations Vehicle table Vehicle header must align after manufacturer logo");
assert(operationsVehicleWorkspace.includes('py-2 text-left">Customer</th>'), "Operations Vehicle table Customer header must align with customer values");
assert(operationsVehicleWorkspace.includes('<th className="w-[26%] py-2 pl-[82px] pr-2.5 text-left">Make / model</th>'), "Operations Vehicle table Make / model header must align with values after the artwork track");
assert(operationsVehicleWorkspace.includes('py-2 text-left">Registration</th>'), "Operations Vehicle table Registration header must align with badges");
assert(operationsVehicleWorkspace.includes('py-2 text-left">Next action</th>'), "Operations Vehicle table Next action header must align with values");

const operationsFleetSummary = read("app/customers/[id]/fleet/fleet-summary-client.tsx");
assert(operationsFleetSummary.includes('from "@/lib/vehicle-brand-logo"'), "Operations Customer Fleet Summary must use the shared vehicle brand logo resolver");
assert(operationsFleetSummary.includes("getVehicleBrandLogo(vehicle.make)"), "Operations Customer Fleet Summary must resolve manufacturer logo from vehicle.make");
assert(operationsFleetSummary.includes("Vehicle manufacturer"), "Operations Customer Fleet Summary manufacturer logo must keep accessible fallback alt text");

const externalRenewalPage = read("app/partner/renewals/external/page.tsx");
assert(externalRenewalPage.includes('from "@/lib/vehicle-brand-logo"'), "External Renewal must use the shared vehicle brand logo resolver");
assert(externalRenewalPage.includes("getVehicleBrandLogo(row.vehicle_make)"), "External Renewal Customer / Business column must resolve manufacturer logos from vehicle_make");
assert(externalRenewalPage.includes("Vehicle manufacturer"), "External Renewal manufacturer logo must keep accessible fallback alt text");
assert(externalRenewalPage.includes("listPartnerExternalRenewals"), "external renewal page must use the isolated external renewal adapter");
assert(!externalRenewalPage.includes("listPartnerWebPolicies"), "external renewal page must not use verified INSUREIT policy rows");
assert(!externalRenewalPage.includes("listPartnerWebCustomers"), "external renewal page must not use verified INSUREIT customer rows");

const externalRenewalAdapter = read("lib/partner-external-renewals.ts");
assert(externalRenewalAdapter.includes('supabase.rpc("partner_app_external_renewal_summary"'), "external renewal summary must use its scoped RPC");
assert(externalRenewalAdapter.includes('supabase.rpc("partner_app_list_external_renewals"'), "external renewal list must use its scoped RPC");

const intakeListClient = read("components/partner-portal/partner-policy-intake-list-client.tsx");
assert(intakeListClient.includes('from "@/lib/insurer-logo"'), "Policy Intake Register must use the shared insurer logo resolver");
assert(intakeListClient.includes("getInsurerLogo(insurer)"), "Policy Intake Register must resolve insurer logo for the Intake column");
assert(intakeListClient.includes("Policy intake"), "Policy Intake Register must retain the intake label beside the insurer logo");
assert(intakeListClient.includes("PAGE_SIZE = 25"), "Policy Intake register must use bounded server pagination");
assert(intakeListClient.includes("offset: (page - 1) * PAGE_SIZE"), "Policy Intake register must send page offset to the server");
assert(!intakeListClient.includes("visibleRows"), "Policy Intake register filters must not be computed from one downloaded slice");

const intakeNewClient = read("components/partner-portal/partner-policy-intake-new-client.tsx");
assert(intakeNewClient.includes("getPartnerPolicyIntakeSourcesWeb"), "New Policy Intake must fetch only authorized lead sources");
assert(!intakeNewClient.includes("getPartnerPolicyIntakesWeb"), "New Policy Intake must not download intake history to get lead sources");

const intakeDetailClient = read("components/partner-portal/partner-policy-intake-detail-client.tsx");
assert(intakeDetailClient.includes("getPartnerPolicyIntakeWeb"), "Policy Intake detail must fetch only the requested intake");
assert(!intakeDetailClient.includes("getPartnerPolicyIntakesWeb"), "Policy Intake detail must not load the full intake list");
assert(!intakeDetailClient.includes(".find((item) => item.id === intakeId)"), "Policy Intake detail must not find its record client-side from the full list");

const intakeApi = read("app/api/partner/policy-intakes/route.ts");
assert(intakeApi.includes('searchParams.get("id")'), "Policy Intake API must accept a scoped detail id");
assert(intakeApi.includes('searchParams.get("filter")'), "Policy Intake API must accept server-side pipeline filters");
assert(intakeApi.includes('.range(offset, offset + limit - 1)'), "Policy Intake API must paginate before returning list rows");
assert(intakeApi.includes('view === "sources"'), "Policy Intake API must expose a sources-only view");
assert(intakeApi.includes('function isLegacyPartnerIdentity(identity: PartnerIdentity)'), "Policy Intake must distinguish legacy Partner identities");
assert(intakeApi.includes('return isLegacyPartnerIdentity(identity) ? identity.portal_account_id'), "Policy Intake must retain legacy Partner portal-account ownership filtering");
assert(intakeApi.includes('if (identity.actor_kind === "employee") return identity.profile_id;'), "Policy Intake must retain employee profile ownership filtering");
assert(intakeApi.includes('if (isExplicitPortalIdentity(identity)) return identity.profile_id || identity.auth_user_id;'), "Policy Intake must attribute Group/Branch submissions to their authenticated profile");
assert(intakeApi.includes('submitted_by_profile_id: profileId'), "Policy Intake explicit identities must persist profile ownership");
assert(intakeApi.includes('submitted_by_portal_account_id: legacyPortalAccountId(identity)'), "Policy Intake legacy Partners must persist portal-account ownership");

const registrationPage = read("app/partner/account/registration/page.tsx");
assert(registrationPage.includes("getPartnerWebRegistrationOverview"), "registration page must use scoped Partner registration adapter");
assert(registrationPage.includes("PartnerIcallLauncher"), "registration page must use the Partner iCall launcher");

const icallAction = read("app/partner/account/registration/icall-actions.ts");
assert(icallAction.includes('supabase.rpc("partner_app_training_sso_context")'), "iCall launch must use scoped Partner SSO RPC");
assert(!icallAction.includes("supabase-admin"), "iCall launch must not use service-role/admin reads");

const renewalMigrationPath = path.resolve(root, "../../supabase/migrations/20260903150000_partner_web_renewal_window_pagination.sql");
assert(fs.existsSync(renewalMigrationPath), "Partner renewal pagination migration is missing");
if (fs.existsSync(renewalMigrationPath)) {
  const renewalMigration = fs.readFileSync(renewalMigrationPath, "utf8");
  assert(renewalMigration.includes("partner_app_list_renewals"), "Partner renewal list RPC migration missing");
  assert(renewalMigration.includes("partner_app_commercial_scope"), "Partner renewal RPC must derive authorization from commercial scope");
  assert(renewalMigration.includes("count(*) over() as total_count"), "Partner renewal RPC must count after renewal-window filtering");
}

const externalRenewalMigrationPath = path.resolve(root, "../../supabase/migrations/20260905223000_external_renewal_opportunities.sql");
assert(fs.existsSync(externalRenewalMigrationPath), "external renewal opportunity migration is missing");
if (fs.existsSync(externalRenewalMigrationPath)) {
  const externalMigration = fs.readFileSync(externalRenewalMigrationPath, "utf8");
  assert(externalMigration.includes("external_renewal_import_batches"), "external renewal import batch table is missing");
  assert(externalMigration.includes("external_renewal_opportunities"), "external renewal opportunity table is missing");
  assert(externalMigration.includes("policy_start_date date generated always as (invoice_date) stored"), "external renewal start date must derive from invoice date");
  assert(externalMigration.includes("invoice_date + interval '1 year'"), "external renewal end date must derive by one calendar year");
  assert(externalMigration.includes("foreign key (batch_id, partner_id)"), "external renewal batch/Partner ownership must be database-enforced");
  assert(externalMigration.includes("partner_app_commercial_scope"), "external renewal reads must derive Partner scope from authenticated commercial scope");
  assert(!externalMigration.includes("references public.customers"), "external renewal opportunities must not reference verified customers");
  assert(!externalMigration.includes("references public.vehicles"), "external renewal opportunities must not reference verified vehicles");
  assert(!externalMigration.includes("references public.policies"), "external renewal opportunities must not reference verified policies");
  assert(externalMigration.includes("revoke all on public.external_renewal_opportunities from public, anon, authenticated"), "external renewal tables must not expose direct authenticated reads");
}

const migrationPath = path.resolve(root, "../../supabase/migrations/20260903123000_partner_app_registration_training.sql");
assert(fs.existsSync(migrationPath), "Partner registration/training migration is missing");
if (fs.existsSync(migrationPath)) {
  const migration = fs.readFileSync(migrationPath, "utf8");
  assert(migration.includes("partner_app_registration_overview"), "registration overview RPC migration missing");
  assert(migration.includes("partner_app_training_sso_context"), "training SSO RPC migration missing");
  assert(migration.includes("auth.uid()"), "registration/training RPCs must bind to authenticated identity");
  assert(migration.includes("grant execute on function public.partner_app_registration_overview() to authenticated"), "registration overview authenticated grant missing");
  assert(migration.includes("grant execute on function public.partner_app_training_sso_context() to authenticated"), "training SSO authenticated grant missing");
}

for (const navFile of [
  "components/partner-portal/partner-navigation.tsx",
  "components/partner-portal/partner-mobile-navigation.tsx",
]) {
  const source = read(navFile);
  for (const match of source.matchAll(/href:\s*"([^"]+)"/g)) {
    assert(match[1].startsWith("/partner"), navFile + " exposes non-Partner navigation target: " + match[1]);
  }
}

const visualSurface = [
  ...walk("app/partner"),
  ...walk("components/partner-portal"),
].filter((file, index, files) => files.indexOf(file) === index);

const forbiddenVisualPatterns = [
  ["rounded-[26px]", "old oversized Partner card radius"],
  ["shadow-[0_16px_45px", "old heavy Partner card shadow"],
];
const forbiddenUserFacingCopy = [
  ["Partner-authorized commercial scope", "internal authorization wording"],
  ["authorized Partner scope", "internal authorization wording"],
  ["backend-authorized", "internal backend wording"],
  ["same backend summary contract", "internal backend contract wording"],
  ["same scoped policy portfolio", "internal scope wording"],
  ["Commercial Attribution", "internal attribution wording"],
];

for (const file of visualSurface) {
  const source = read(file);
  for (const [pattern, description] of forbiddenVisualPatterns) {
    assert(!source.includes(pattern), file + " reintroduced " + description + ": " + pattern);
  }
  for (const [pattern, description] of forbiddenUserFacingCopy) {
    assert(!source.includes(pattern), file + " reintroduced " + description + ": " + pattern);
  }
}

const workflowAccess = read("lib/claim-workflow-access.ts");
assert(workflowAccess.includes("partner_app_insert_claim_stage_detail"), "Partner workflow mutations must use the scoped stage-detail RPC");
assert(workflowAccess.includes("if (access.isPartner)"), "Partner workflow stage writes must stay isolated from employee writes");

const partnerWorkflowMigrationPath = path.resolve(root, "../../supabase/migrations/20260919112000_partner_claim_workflow_actor.sql");
assert(fs.existsSync(partnerWorkflowMigrationPath), "Partner claim workflow actor migration is missing");
if (fs.existsSync(partnerWorkflowMigrationPath)) {
  const migration = fs.readFileSync(partnerWorkflowMigrationPath, "utf8");
  assert(migration.includes("partner_app_insert_claim_stage_detail"), "Partner claim workflow insert RPC is missing");
  assert(migration.includes("partner_app_claim_in_scope"), "Partner claim workflow writes must remain claim-scope checked");
  assert(migration.includes("new.created_by is distinct from auth.uid()"), "Claim workflow actor identity check must remain enforced");
}

if (!process.exitCode) {
  console.log("Partner web core regression passed.");
}

// Partner review tabs must attach to the original blue header and split 50/50.
const partnerApplicationReview = read("app/intermediaries/applications/[id]/page.tsx");
assert(partnerApplicationReview.includes('rounded-t-2xl rounded-b-none'), "Partner header must attach flush to the tabs");
assert(partnerApplicationReview.includes('aria-label="Partner review sections" className="!mt-0 grid grid-cols-2'), "Partner tabs must sit flush under the header and use equal columns");
assert(partnerApplicationReview.includes('transition-[background-color,color,box-shadow,transform] duration-200'), "Partner tab hover/selection must transition smoothly");
assert(partnerApplicationReview.includes('hover:bg-[#eef4ff]'), "Partner tab hover must be subtle");
assert(partnerApplicationReview.includes('aria-current={query.tab !== "business" ? "page" : undefined}'), "Profile remains selected by default");
