import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

function read(relativePath) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function assert(condition, message) {
  if (!condition) {
    console.error("Customer Web foundation regression failed: " + message);
    process.exitCode = 1;
  }
}

const requiredFiles = [
  "lib/customer-web.ts",
  "app/api/customer/auth/session/route.ts",
  "app/customer/login/customer-login-form.tsx",
  "app/customer/login/page.tsx",
  "app/customer/(protected)/layout.tsx",
  "app/customer/(protected)/page.tsx",
  "app/customer/(protected)/home/page.tsx",
  "components/customer-portal/customer-navigation.tsx",
  "components/customer-portal/customer-phase1.tsx",
  "lib/customer-web-data.ts",
  "app/customer/(protected)/vehicles/page.tsx",
  "app/customer/(protected)/vehicles/[id]/page.tsx",
  "app/customer/(protected)/policies/page.tsx",
  "app/customer/(protected)/policies/[id]/page.tsx",
  "lib/customer-web-phase2-data.ts",
  "app/customer/(protected)/renewals/page.tsx",
  "app/customer/(protected)/claims/page.tsx",
  "app/customer/(protected)/claims/[id]/page.tsx",
  "lib/customer-web-phase3-data.ts",
  "components/customer-portal/customer-service-request-form.tsx",
  "app/customer/services/enquiry/route.ts",
  "app/customer/(protected)/exchange/page.tsx",
  "app/customer/(protected)/exchange/[listingId]/page.tsx",
  "app/customer/(protected)/insurance-quote/page.tsx",
  "app/customer/(protected)/e-challan/page.tsx",
  "app/customer/(protected)/support/page.tsx",
  "app/customer/(protected)/support/[id]/page.tsx",
  "lib/customer-web-phase4-data.ts",
  "components/customer-portal/customer-profile-editor.tsx",
  "components/customer-portal/customer-document-vault.tsx",
  "components/customer-portal/customer-kyc-form.tsx",
  "app/customer/profile/update/route.ts",
  "app/api/customer/documents/route.ts",
  "app/api/customer/documents/open/route.ts",
  "app/customer/kyc/start/route.ts",
  "app/customer/kyc/locations/route.ts",
  "app/customer/kyc/documents/route.ts",
  "app/customer/kyc/submit/route.ts",
  "app/customer/(protected)/profile/page.tsx",
  "app/customer/(protected)/documents/page.tsx",
  "app/customer/(protected)/kyc/page.tsx",
];

for (const file of requiredFiles) {
  assert(fs.existsSync(path.join(root, file)), "missing Customer Web foundation file: " + file);
}

const renewalCards = read("app/customer/(protected)/renewals/customer-renewals-register.tsx");
assert(renewalCards.includes('aria-label="Renewal categories"'), "Renewals retains accessible category selection");
assert(renewalCards.includes('onClick={() => setActiveCategory(cat.key)}'), "Category selection remains interactive");
assert(renewalCards.includes('counts.get(cat.key) ?? 0'), "Categories display dynamic counts including zero");
assert(renewalCards.includes('aria-label="Renewal timeline"'), "Renewals use the approved timeline layout");

const guard = read("lib/customer-web.ts");
assert(guard.includes('profile.role !== "customer"'), "Customer Web guard must explicitly require the customer role");
assert(guard.includes('redirect("/customer/login")'), "missing Customer Web session must return to Customer Login");
assert(guard.includes('from("customer_memberships")'), "Customer Web scope must resolve active customer memberships");
assert(guard.includes('.eq("status", "active")'), "Customer Web memberships must be active");
assert(!guard.includes("@/lib/partner-web"), "Customer Web must not depend on Partner authorization");
assert(!guard.includes("supabase-admin"), "Customer Web must not use service-role/admin helpers");

const sessionRoute = read("app/api/customer/auth/session/route.ts");
assert(sessionRoute.includes('profile.role !== "customer"'), "Customer Web session endpoint must reject non-customer roles");
assert(sessionRoute.includes('customerSessionRoleCookie, "customer"'), "Customer Web session must record only the customer role");
assert(sessionRoute.includes("supabase.auth.getUser(accessToken)"), "Customer Web session must verify the access token server-side through Supabase Auth");
assert(sessionRoute.includes('from("profiles")'), "Customer Web session must verify the authenticated customer profile server-side");
assert(!sessionRoute.includes("getAuthenticatedProfile"), "Customer Web Cloudflare session path must not depend on the shared getClaims-based auth helper");
assert(!sessionRoute.includes("@/lib/partner-web"), "Customer Web session must remain independent from Partner authorization");
assert(!sessionRoute.includes("isAuthorizedProfile"), "Customer Web session must not widen employee/Partner authorization");
assert(!sessionRoute.includes("SUPABASE_SERVICE_ROLE_KEY"), "Customer Web session must not use service-role credentials");

const login = read("app/customer/login/customer-login-form.tsx");
assert(login.includes("shouldCreateUser: false"), "Customer login must not silently create accounts");
assert(login.includes('profile.role !== "customer"'), "Customer login must verify customer role before creating browser session");
assert(login.includes('fetch("/api/customer/auth/session"'), "Customer login must use the isolated Customer Web session API endpoint");
assert(!login.includes('fetch("/auth/session"'), "Customer login must not use the employee/Partner session endpoint");
assert(login.includes("customerSessionErrorMessage"), "Customer login must surface safe Customer-only session diagnostics");

const protectedLayout = read("app/customer/(protected)/layout.tsx");
assert(protectedLayout.includes("await getCustomerWebSession()"), "protected Customer layout must authenticate server-side");

const phaseOneData = read("lib/customer-web-data.ts");
assert(phaseOneData.includes("await getCustomerWebSession()"), "Customer Phase 1 data scope must derive from authenticated Customer Web session");
assert(phaseOneData.includes('.eq("customer_id", customerId)'), "Customer Phase 1 queries must remain customer-id scoped");
assert(phaseOneData.includes('from("external_policies")'), "Customer Policies must include external policy parity");
assert(phaseOneData.includes("currentCustomerPolicies"), "Customer Policies must retain current-policy deduplication");
assert(!phaseOneData.includes("createSupabaseAdminClient"), "Customer Phase 1 must not use admin/service-role data access");
assert(!phaseOneData.includes("@/lib/partner-web"), "Customer Phase 1 must not depend on Partner authorization");

const addVehiclePage = read("app/customer/(protected)/add-vehicle/page.tsx");
assert(!addVehiclePage.includes("RC lookup uses the existing Customer API. Verify fetched details before saving."), "Remove the unnecessary RC lookup helper from Add Vehicle");
assert(addVehiclePage.includes('aria-label="Vehicle form actions"'), "Add Vehicle must have a dedicated action footer");
// The unified card replaces the former standalone bordered footer. Keep the
// form actions inside that card, with a clearly separated footer surface.
const addVehicleCss = read("app/customer/(protected)/add-vehicle/vehicle-onboarding.css");
const unifiedCardStart = addVehiclePage.indexOf('<div className="vehicle-onboarding-unified-card">');
const unifiedCardEnd = addVehiclePage.indexOf('</CustomerVehicleForm>');
const unifiedCardMarkup = addVehiclePage.slice(unifiedCardStart, unifiedCardEnd);
assert(unifiedCardStart !== -1 && unifiedCardEnd > unifiedCardStart, "Add Vehicle must retain its unified bordered card");
assert(unifiedCardMarkup.includes('<section aria-label="Vehicle form actions" className="vehicle-onboarding-actions'), "Add Vehicle actions must stay inside the unified card");
assert(addVehicleCss.includes('.customer-add-vehicle-page .vehicle-onboarding-unified-card{') && addVehicleCss.includes('border:1px solid #dce5ef'), "Add Vehicle unified card must retain its bordered white surface");
assert(addVehicleCss.includes('.customer-add-vehicle-page .vehicle-onboarding-unified-card .vehicle-onboarding-actions{border-top:1px solid #e9eef5'), "Add Vehicle footer must retain a divider inside the unified card");
assert(addVehiclePage.includes('name="account" value={account.id}'), "Preserve the selected Customer account when saving a vehicle");
assert(addVehiclePage.includes('<button type="submit"'), "Preserve vehicle form submission");
assert(addVehiclePage.includes('pathname:"/customer/vehicles"'), "Preserve Cancel navigation to customer vehicles");
const vehiclePage = read("app/customer/(protected)/vehicles/page.tsx");
const vehicleDetailPage = read("app/customer/(protected)/vehicles/[id]/page.tsx");
const policyPage = read("app/customer/(protected)/policies/page.tsx");
const policyDetailPage = read("app/customer/(protected)/policies/[id]/page.tsx");
assert(vehiclePage.includes("resolveCustomerWebScope"), "Customer Vehicles must resolve authorized Customer account scope");
assert(vehicleDetailPage.includes("loadCustomerVehicleDetail(account.id, id)"), "Vehicle Detail must validate the requested vehicle inside Customer scope");
assert(policyPage.includes("resolveCustomerWebScope"), "Customer Policies must resolve authorized Customer account scope");
assert(policyDetailPage.includes("loadCustomerPolicyDetail(account.id, id"), "Policy Detail must validate the requested policy inside Customer scope");
assert(vehicleDetailPage.includes('pathname="/customer/vehicles"'), "Vehicle Detail account switching must return to the scoped Vehicles list");
assert(policyDetailPage.includes('pathname="/customer/policies"'), "Policy Detail account switching must return to the scoped Policies list");


const phaseTwoData = read("lib/customer-web-phase2-data.ts");
const renewalsPage = read("app/customer/(protected)/renewals/page.tsx");
const claimsPage = read("app/customer/(protected)/claims/page.tsx");
const claimDetailPage = read("app/customer/(protected)/claims/[id]/page.tsx");
assert(phaseTwoData.includes("CUSTOMER_RENEWAL_DUE_WINDOW_DAYS = 45"), "Customer Renewals must preserve the 45-day Customer App due window");
assert(phaseTwoData.includes('from("claims").select("*").eq("customer_id", customerId)'), "Customer Claims must remain customer-id scoped");
assert(phaseTwoData.includes('from("claim_milestones")'), "Customer Claims must include claim milestone tracking");
assert(phaseTwoData.includes("projectInternalClaim"), "Customer internal claim journeys must use the shared claim projection");
assert(!phaseTwoData.includes("createSupabaseAdminClient"), "Customer Phase 2 must not use admin/service-role data access");
assert(!phaseTwoData.includes("@/lib/partner-web"), "Customer Phase 2 must not depend on Partner authorization");
assert(!phaseTwoData.includes(".insert("), "Customer Phase 2 data layer must remain read-only");
assert(!phaseTwoData.includes(".update("), "Customer Phase 2 data layer must remain read-only");
assert(!phaseTwoData.includes(".delete("), "Customer Phase 2 data layer must remain read-only");
assert(renewalsPage.includes("resolveCustomerWebScope"), "Customer Renewals must resolve authorized Customer account scope");
assert(claimsPage.includes("resolveCustomerWebScope"), "Customer Claims must resolve authorized Customer account scope");
assert(claimDetailPage.includes("loadCustomerClaimDetail(account.id,id)") || claimDetailPage.includes("loadCustomerClaimDetail(account.id, id)"), "Claim Detail must validate the requested claim inside Customer scope");
const claimStagePage = read("app/customer/(protected)/claims/[id]/stage/[stage]/page.tsx");
assert(claimDetailPage.includes("loadCustomerClaimDetail(account.id,id)") || claimDetailPage.includes("loadCustomerClaimDetail(account.id, id)"), "Claim Detail overview must validate the requested claim within Customer scope");
assert(claimDetailPage.includes("stage/${editStage}") && claimDetailPage.includes('mode:"edit"') && claimDetailPage.includes("externalProjection?.current_stage.key"), "Claim overview must link Edit Claim to the projected current stage in edit mode");
assert(claimStagePage.includes("@insureit/claim-journey"), "Claim Stage must render the shared internal claim journey");
assert(claimStagePage.includes("loadCustomerClaimDetail(account.id,p.id)"), "Claim Stage must validate the requested claim within Customer scope");
assert(!claimsPage.includes("supabase."), "Customer Claims page must use the scoped Customer data layer rather than direct client queries");
assert(!claimDetailPage.includes("supabase."), "Customer Claim Detail must use the scoped Customer data layer rather than direct client queries");


const phaseThreeData = read("lib/customer-web-phase3-data.ts");
const phaseThreeForm = read("components/customer-portal/customer-service-request-form.tsx");
const phaseThreeServiceRoute = read("app/customer/services/enquiry/route.ts");
const exchangePage = read("app/customer/(protected)/exchange/page.tsx");
const exchangeDetailPage = read("app/customer/(protected)/exchange/[listingId]/page.tsx");
const quotePage = read("app/customer/(protected)/insurance-quote/page.tsx");
const challanPage = read("app/customer/(protected)/e-challan/page.tsx");
const supportPage = read("app/customer/(protected)/support/page.tsx");
const supportDetailPage = read("app/customer/(protected)/support/[id]/page.tsx");

assert(phaseThreeData.includes('exchange_marketplace_feed'), "Customer Phase 3 Exchange must use the canonical marketplace feed RPC");
assert(phaseThreeData.includes('exchange_listing_detail'), "Customer Phase 3 Exchange detail must use the canonical listing detail RPC");
assert(phaseThreeData.includes('.eq("customer_id", customerId)'), "Customer Phase 3 support activity must remain customer-id scoped");
assert(!phaseThreeData.includes("createSupabaseAdminClient"), "Customer Phase 3 must not use admin/service-role data access");
assert(!phaseThreeData.includes("@/lib/partner-web"), "Customer Phase 3 must not depend on Partner authorization");
assert(!phaseThreeData.includes("exchange_place_bid"), "Customer Web Phase 3 Exchange must remain browse-only");
assert(!phaseThreeData.includes("exchange_upsert_listing_draft"), "Customer Web Phase 3 Exchange must not expose seller writes");
assert(!phaseThreeData.includes("exchange_toggle_favorite"), "Customer Web Phase 3 Exchange must not expose favorite writes");
assert(phaseThreeServiceRoute.includes("await getCustomerWebSession()"), "Customer service writes must require the authenticated Customer Web session");
assert(phaseThreeServiceRoute.includes("session.accounts.some"), "Customer service writes must verify the requested Customer account belongs to the session");
assert(phaseThreeServiceRoute.includes('.eq("customer_id", customerId)'), "Customer service route must scope referenced vehicles/claims to the authorized Customer");
assert(
  phaseThreeServiceRoute.includes('"service_enquiries"') && phaseThreeServiceRoute.includes(".insert("),
  "Customer Phase 3 services must use the unified service_enquiries workflow",
);
assert(!phaseThreeServiceRoute.includes("SUPABASE_SERVICE_ROLE_KEY"), "Customer Phase 3 service writes must not use service-role credentials");
assert(!phaseThreeServiceRoute.includes("@/lib/partner-web"), "Customer Phase 3 service writes must remain independent from Partner authorization");
assert(phaseThreeForm.includes('fetch("/customer/services/enquiry"'), "Customer Phase 3 forms must use the isolated Customer service endpoint");
assert(exchangePage.includes("resolveCustomerWebScope"), "Customer Exchange must resolve authorized Customer scope");
assert(exchangeDetailPage.includes("loadCustomerExchangeListing"), "Customer Exchange detail must use the Phase 3 scoped data layer");
assert(quotePage.includes("resolveCustomerWebScope"), "Customer Insurance Quote must resolve authorized Customer scope");
assert(challanPage.includes("resolveCustomerWebScope"), "Customer E-Challan must resolve authorized Customer scope");
assert(supportPage.includes("resolveCustomerWebScope"), "Customer Support must resolve authorized Customer scope");
assert(supportDetailPage.includes("loadCustomerServiceActivityDetail(account.id, id)"), "Customer Support detail must validate the request inside Customer scope");

const phaseFourData = read("lib/customer-web-phase4-data.ts");
const profileUpdateRoute = read("app/customer/profile/update/route.ts");
const documentRoute = read("app/api/customer/documents/route.ts");
const documentOpenRoute = read("app/api/customer/documents/open/route.ts");
const kycStartRoute = read("app/customer/kyc/start/route.ts");
const kycLocationRoute = read("app/customer/kyc/locations/route.ts");
const kycDocumentRoute = read("app/customer/kyc/documents/route.ts");
const kycSubmitRoute = read("app/customer/kyc/submit/route.ts");
const profilePage = read("app/customer/(protected)/profile/page.tsx");
const documentsPage = read("app/customer/(protected)/documents/page.tsx");
const kycPage = read("app/customer/(protected)/kyc/page.tsx");
const kycForm = read("components/customer-portal/customer-kyc-form.tsx");

assert(phaseFourData.includes("await getCustomerWebSession()"), "Customer Phase 4 profile data must require the Customer Web session");
assert(phaseFourData.includes('from("customer_documents")'), "Customer Phase 4 must use the existing Customer document vault");
assert(phaseFourData.includes('from("customer_onboarding_applications")'), "Customer Phase 4 must use the existing onboarding application");
assert(!phaseFourData.includes("createSupabaseAdminClient"), "Customer Phase 4 must not use admin/service-role data access");
assert(!phaseFourData.includes("@/lib/partner-web"), "Customer Phase 4 must remain independent from Partner authorization");
assert(profileUpdateRoute.includes("session.accounts.some"), "Customer profile writes must validate authorized Customer account ownership");
assert(profileUpdateRoute.includes('.eq("id", customerId)'), "Customer profile writes must target only the selected Customer account");
assert(!profileUpdateRoute.includes("SUPABASE_SERVICE_ROLE_KEY"), "Customer profile writes must not use service-role credentials");
assert(documentRoute.includes("MAX_FILE_SIZE = 5 * 1024 * 1024"), "Customer document uploads must keep the 5 MB limit");
assert(documentRoute.includes("session.accounts.some"), "Customer document writes must validate authorized Customer account ownership");
assert(documentRoute.includes('.eq("customer_id", customerId)'), "Customer document deletion must remain customer-id scoped");
assert(documentOpenRoute.includes("resolveCustomerWebScope(customerId)"), "Customer document open route must validate Customer account scope");
assert(kycStartRoute.includes("await getCustomerWebSession()"), "Customer KYC start must require Customer session");
assert(kycStartRoute.includes('partner_type: "individual_proprietor"'), "Customer Web KYC must preserve the app's Individual KYC route");
assert(kycLocationRoute.includes("await getCustomerWebSession()"), "Customer KYC PIN lookup must require Customer session");
assert(kycDocumentRoute.includes('.eq("profile_id", session.user.id)'), "KYC document writes must verify application ownership");
assert(kycDocumentRoute.includes("MAX_FILE_SIZE = 5 * 1024 * 1024"), "KYC documents must keep the Customer App 5 MB limit");
assert(kycSubmitRoute.includes('.eq("profile_id", session.user.id)'), "KYC submission must verify application ownership");
assert(kycSubmitRoute.includes('submit_individual_onboarding_application'), "Customer Web must use the canonical Individual KYC submission RPC");
const kycDraftBlock = kycSubmitRoute.slice(
  kycSubmitRoute.indexOf("const draftData = {"),
  kycSubmitRoute.indexOf("const draft = await supabase"),
);
assert(!kycDraftBlock.toLowerCase().includes("aadhaar"), "Customer Web KYC draft must not persist raw Aadhaar");
assert(kycSubmitRoute.includes("p_aadhaar_number: aadhaarNumber"), "Customer Web KYC must pass Aadhaar only to the canonical submission RPC");
assert(kycForm.includes('type="password"'), "Customer Web KYC must mask Aadhaar entry");
assert(profilePage.includes("loadCustomerProfile(account.id)"), "Customer Profile page must remain selected-account scoped");
assert(documentsPage.includes("loadCustomerProfile(account.id)"), "Customer Documents page must remain selected-account scoped");
assert(kycPage.includes("loadCustomerProfile(account.id)"), "Customer KYC page must remain selected-account scoped");

const navigation = read("components/customer-portal/customer-navigation.tsx");
const customerSettings = read("app/customer/(protected)/settings/page.tsx");
assert(navigation.includes('href="/customer/settings"'), "Customer sidebar must offer Settings instead of direct sign out");
assert(customerSettings.includes('fetch("/api/customer/auth/session", { method: "DELETE" })'), "Customer logout in Settings must clear the isolated session API endpoint");
assert(customerSettings.includes("supabase.auth.signOut()"), "Customer logout in Settings must terminate Supabase Auth session");
const appearanceStart = customerSettings.indexOf('<section aria-labelledby="settings-layout-title"');
const appearanceEnd = customerSettings.indexOf("</section>", appearanceStart);
const appearanceSection = customerSettings.slice(appearanceStart, appearanceEnd);
assert(appearanceStart > customerSettings.indexOf("Account Settings") && appearanceEnd < customerSettings.indexOf('aria-labelledby="settings-account-title"'), "Appearance controls must sit between heading and My Account");
assert(appearanceSection.includes("customer-appearance-panel w-full min-w-0") && appearanceSection.includes("customer-appearance-grid") && !appearanceSection.includes("overflow-x-auto"), "Appearance must reflow rather than scroll horizontally");
assert(appearanceSection.includes('name: "Sidebar"') && appearanceSection.includes('name: "Top Menu"') && appearanceSection.includes("customer-theme-section"), "Layout options require visible names and a separate theme section");
assert(appearanceSection.includes("customer-theme-segment") && appearanceSection.includes("rounded-full border") && ["Light", "Dark", "System"].every(name => appearanceSection.includes('name: "' + name + '"')), "Theme options must share one rounded container with visible labels");
assert(appearanceSection.includes("aria-pressed={navigationLayout === value}") && appearanceSection.includes("aria-pressed={theme === value}"), "Appearance controls must expose selected state");
assert(customerSettings.includes("window.localStorage.setItem(customerNavigationPreferenceKey, next)") && customerSettings.includes("window.localStorage.setItem(customerThemeKey, next)"), "Appearance preferences must remain persistent");
assert(customerSettings.includes("new CustomEvent(customerNavigationPreferenceEvent") && customerSettings.includes("new CustomEvent(customerThemeEvent"), "Appearance preferences must continue updating immediately");

assert(!navigation.includes('href="/partner'), "Customer navigation must not expose Partner routes");
assert(!navigation.includes('href="/reports'), "Customer navigation must not expose Operations report routes");
assert(navigation.includes('href="/customer/vehicles"'), "Customer navigation must expose Phase 1 Vehicles");
assert(navigation.includes('href="/customer/policies"'), "Customer navigation must expose Phase 1 Policies");
assert(navigation.includes('href="/customer/renewals"'), "Customer navigation must expose Phase 2 Renewals");
assert(navigation.includes('href="/customer/claims"'), "Customer navigation must expose Phase 2 Claims");
assert(navigation.includes('href="/customer/exchange"'), "Customer navigation must expose Phase 3 Exchange");
assert(navigation.includes('href="/customer/insurance-quote"'), "Customer navigation must expose Phase 3 Insurance Quote");
assert(navigation.includes('href="/customer/e-challan"'), "Customer navigation must expose Phase 3 E-Challan");
assert(navigation.includes('href="/customer/support"'), "Customer navigation must expose Phase 3 Support");
assert(navigation.includes('href="/customer/profile"'), "Customer navigation must expose Phase 4 Profile");
const profileDocuments = read("components/customer-portal/customer-profile-documents.tsx");
assert(!navigation.includes('href="/customer/kyc"'), "Customer sidebar must not expose a separate KYC shortcut");
assert(!navigation.includes('href="/customer/documents"'), "Customer sidebar must not expose a separate Documents shortcut");
assert(profilePage.includes("CustomerProfileDocuments"), "Customer Profile must embed the document vault");
assert(profileDocuments.includes("CustomerDocumentVault"), "Customer Profile documents must reuse the authorized document vault");
const profileVaultControls = read("components/customer-portal/customer-document-vault.tsx");
assert(profileDocuments.includes("profileMode"), "Customer Profile must use the categorized vault mode");
assert(profileVaultControls.includes("useState<number[]>([])"), "Customer Profile document categories must all be collapsed by default");
assert(profileVaultControls.includes("expanded.includes(index)") && profileVaultControls.includes("old.filter(item => item !== index)") && profileVaultControls.includes("[...old, index]"), "Customer Profile categories must expand and collapse independently");
assert(profileVaultControls.includes("aria-expanded={open}") && profileVaultControls.includes("aria-controls={") && profileVaultControls.includes("hidden={!open}"), "Each category must expose its expanded state accessibly and hide collapsed content");
assert(documentsPage.includes("loadCustomerProfile(account.id)"), "Direct Customer Documents route must retain account-scoped access");
assert(kycPage.includes("loadCustomerProfile(account.id)"), "Direct Customer KYC route must retain account-scoped access");

const portalRoutes = read("lib/portal-routes.ts");
const middleware = read("middleware.ts");
assert(portalRoutes.includes('"/customer"'), "Customer Web must participate in protected route session coverage");
assert(middleware.includes('type SessionStatus = "authorized" | "customer" | "forbidden" | "invalid"'), "Customer sessions must remain distinct from employee/Partner authorization");
assert(middleware.includes('profile?.is_active && profile.role === "customer"'), "middleware must recognize only active customer profiles");
assert(middleware.includes('if (check.status !== "customer")'), "Customer routes must reject non-customer sessions");
assert(middleware.includes('if (check.status === "customer") return redirect(request, denialPath("customer_workspace")'), "Customer sessions must remain denied from existing protected employee/Partner routes");
assert(middleware.includes('"/customer/:path*"'), "Customer Web must remain inside middleware session-refresh coverage");
assert(middleware.includes('pathname === "/customer/auth/session"'), "Customer session bootstrap must have an exact-path middleware bypass");
assert(
  middleware.indexOf('pathname === "/customer/auth/session"') < middleware.indexOf("if (isCustomerPortalPath(pathname))"),
  "Customer session bootstrap bypass must run before protected Customer route enforcement",
);

const partnerGuard = read("lib/partner-web.ts");
assert(partnerGuard.includes('profile.role !== "intermediary"'), "Partner authorization must remain intermediary-only");

const sharedAuthConfig = read("lib/auth-config.ts");
assert(!sharedAuthConfig.includes('allowedAdminRoles = ["customer"'), "Customer must not be added to employee admin roles");
assert(sharedAuthConfig.includes('role!==\"customer\"') || read("lib/roles.ts").includes('role!=="customer"'), "Customer must remain excluded from employee portal roles");

const appearanceCss = read("app/customer/(protected)/customer-theme.css");
assert(/\.customer-appearance-grid\s*\{[^}]*grid-template-columns: repeat\(2, minmax\(0, 1fr\)\)/.test(appearanceCss), "Equal width columns");
assert(/\.customer-appearance-panel\s*\{[^}]*container: customer-appearance \/ inline-size/.test(appearanceCss), "Container-based responsiveness");
assert(/\.customer-appearance-section\s*\{[^}]*flex-direction: column/.test(appearanceCss), "Stack headings above options by default");
assert(/@container customer-appearance \(min-width: 980px\)\s*\{\s*\.customer-appearance-section\s*\{[^}]*flex-direction: row/.test(appearanceCss), "Wide panel inline heading");
assert(/@container customer-appearance \(max-width: 599px\)\s*\{\s*\.customer-appearance-grid\s*\{[^}]*grid-template-columns: minmax\(0, 1fr\)/.test(appearanceCss), "Narrow panel single column");
assert(/\.customer-appearance-grid \.customer-appearance-option\s*\{[^}]*flex-direction: row/.test(appearanceCss), "Horizontal icon and label");
assert(/icon: PanelLeft.*icon: PanelTop/.test(appearanceSection), "Appearance icons");
assert(/value: "system".*value: "light".*value: "dark"/.test(appearanceSection), "Theme order");
assert(/<Icon[^>]*\/><span className="customer-option-full-label">/.test(appearanceSection), "Appearance inline icon precedes label");
assert(/<Icon[^>]*\/><span>\{name\}<\/span>/.test(appearanceSection), "Theme inline icon precedes label");
assert(appearanceSection.includes("customer-option-short-label"));
const profileMenuPreferences = read("components/customer-portal/customer-header-actions.tsx");
const popupSidebar = read("components/customer-portal/customer-sidebar-shell.tsx");
assert(profileMenuPreferences.includes("customer-popup-preferences") && profileMenuPreferences.includes("customer-popup-theme-segment"), "Profile menu exposes compact preference controls");
assert(/value: "system".*value: "light".*value: "dark"/.test(profileMenuPreferences), "Popup theme order follows System, Light, Dark");
assert(profileMenuPreferences.includes('aria-label="Navigation layout" className="grid grid-cols-2 gap-2"'), "Popup navigation choices have equal widths");
assert(profileMenuPreferences.includes("aria-pressed={theme === value}") && profileMenuPreferences.includes("aria-pressed={navigationLayout === value}"), "Popup preferences expose selected state");
for (const source of [profileMenuPreferences, customerSettings]) {
  assert(source.includes("window.localStorage.setItem(customerThemeKey, next)") && source.includes("window.localStorage.setItem(customerNavigationPreferenceKey, next)"), "Both preference surfaces persist the same keys");
  assert(source.includes("new CustomEvent(customerThemeEvent") && source.includes("new CustomEvent(customerNavigationPreferenceEvent"), "Both preference surfaces broadcast changes");
  assert(source.includes("window.addEventListener(customerThemeEvent, onTheme)") && source.includes("window.addEventListener(customerNavigationPreferenceEvent, onLayout)") && source.includes('window.addEventListener("storage", onStorage)'), "Both surfaces synchronize immediately");
  assert(source.includes("window.removeEventListener(customerThemeEvent, onTheme)") && source.includes("window.removeEventListener(customerNavigationPreferenceEvent, onLayout)") && source.includes('window.removeEventListener("storage", onStorage)'), "Preference listeners are cleaned up");
}
assert(popupSidebar.includes("new CustomEvent(customerNavigationPreferenceEvent") && popupSidebar.includes('window.addEventListener("storage", onStorage)'), "Header navigation and other tabs synchronize with preferences");
assert(appearanceCss.includes("customer-popup-theme-segment") && appearanceCss.includes('data-customer-theme="dark"] .customer-profile-preference-menu'), "Popup has compact light and dark styling");
const darkSupport = read("app/customer/(protected)/support/page.tsx");
const darkThemeScope = read("components/customer-portal/customer-theme.tsx");
const darkEditor = read("components/customer-portal/customer-profile-editor.tsx");
for (const token of ["surface", "inset", "text", "muted", "accent", "border", "warning-bg", "warning", "success", "danger"]) {
  assert(appearanceCss.includes("--customer-dark-" + token + ":"), "Dark palette token: " + token);
}
for (const selector of ['bg-[#F8FAFF]', 'bg-[#F9FAFF]', 'text-[#29305D]', 'text-[#252B5C]', 'text-[#071D49]', 'border-[#E1E9F7]']) {
  assert(appearanceCss.includes('[class~="' + selector + '"]'), "Missing dark color mapping: " + selector);
}
assert(appearanceCss.includes('input.bg-transparent { background-color: transparent !important'), "Animated search must remain transparent in dark mode");
assert(darkSupport.includes("customer-support-hero") && darkSupport.includes("customer-support-open-status"), "Support banner and open status have scoped dark styles");
assert(darkThemeScope.includes("prefers-color-scheme: dark") && darkThemeScope.includes("customer-theme-portal"), "System theme and portal dialogs use the same palette");
assert(darkEditor.includes("<CustomerThemeScope portal>"), "Profile edit modal inherits Customer theme");
if (!process.exitCode) {
  console.log("Customer Web foundation and Settings responsive appearance regression passed.");
}

// Shared global motion must stay scoped to the protected Customer layout, without remounting forms.
const globalMotion = read("app/customer/(protected)/customer-global-motion.css");
const routeMotion = read("components/customer-portal/customer-route-motion.tsx");
assert(protectedLayout.includes('import "./customer-global-motion.css"') && protectedLayout.includes('<CustomerRouteMotion className="customer-content-container customer-viewport-content w-full">{children}</CustomerRouteMotion>') && routeMotion.includes("className={className}"), "Every protected Customer route must share the motion layer");
assert(routeMotion.includes("usePathname()") && routeMotion.includes("}, [pathname]);"), "Route motion must follow pathname changes rather than form/query changes");
assert(!routeMotion.includes("key={pathname}") && routeMotion.includes("animation.cancel()"), "Route motion must preserve mounted state and cancel old animations");
assert(routeMotion.includes("prefers-reduced-motion: reduce") && globalMotion.includes("prefers-reduced-motion: reduce"), "Global motion must respect reduced motion");
assert(globalMotion.includes(".customer-viewport-main.customer-motion-page-enter { animation: none; }"), "Persistent main must not retain transformed containing block");
assert(navigation.includes("customer-motion-sidebar-indicator") && navigation.includes("ResizeObserver") && navigation.includes('aria-current={homeActive ? "page" : undefined}'), "Sidebar must animate the measured active marker and expose selected route");
assert(navigation.includes("customer-motion-mobile-link") && globalMotion.includes("customer-motion-mobile-link[aria-current"), "Mobile navigation must retain selected-route feedback");
assert(globalMotion.includes("customer-motion-vehicle-art") && globalMotion.includes("(hover: hover) and (pointer: fine)"), "Vehicle motion must be lightweight and pointer-aware");

// Customer experience controls must remain isolated from account data and permissions.
const experience = read("components/customer-portal/customer-experience.tsx");
const experienceSearch = read("app/api/customer/experience-search/route.ts");
assert(protectedLayout.includes("<CustomerExperienceProvider userId={user.id}>"), "Preferences must be scoped to the authenticated customer");
assert(experience.includes("allowedPaths.has(pathname)") && experience.includes("cleanPaths"), "Only allowlisted page paths may be persisted");
assert(experienceSearch.includes("await getCustomerWebSession()") && experienceSearch.includes("session.accounts.find") && experienceSearch.includes("loadCustomerWebVehicles(account.id)") && experienceSearch.includes("private, no-store"), "Search must authenticate and scope records, never cache private results");
assert(experience.includes('controller.abort()') && experience.includes('cache:"no-store"'), "Search cancels stale requests and does not cache responses");

assert(experience.includes('role="alertdialog"') && experience.includes('aria-describedby="customer-experience-error-message"') && experience.includes('errorDialog.current.showModal()') && experience.includes('onClick={()=>errorDialog.current?.close()}>OK'), "Experience errors must use an accessible dismissible modal");
assert(!experience.includes('{error&&<span') && !experience.includes('setSearchError('), "Fullscreen and record-search errors must not be rendered inline");

const addVehicleForm = read("app/customer/(protected)/add-vehicle/customer-vehicle-form.tsx");
assert(addVehicleForm.includes('role="alertdialog"') && addVehicleForm.includes('errorDialog.current.showModal()') && addVehicleForm.includes('errorDialog.current?.close()'), "Vehicle save errors must use a dismissible native modal");
assert(addVehicleForm.includes("Please check the details and try again.") && addVehicleForm.includes("bg-[#4130AE]") && addVehicleForm.includes("bg-[#F7F4EB]"), "Vehicle save popup must match approved compact purple and gold treatment");
assert(!addVehicleForm.includes('role="alert"'), "Remove inline vehicle save error banner");
assert(addVehicleForm.includes("event.preventDefault()") && addVehicleForm.includes("new FormData(event.currentTarget)") && addVehicleForm.includes("startTransition(() => formAction(data))"), "Prevent automatic reset of entered fields on failed save");
assert(addVehicleForm.includes("return { ...await action(previous, data) }"), "Identical repeated save errors must reopen the modal");


const vehicleOnboardingCss = read("app/customer/(protected)/add-vehicle/vehicle-onboarding.css");
const vehicleRc = read("components/customer-portal/customer-rc-lookup.tsx");
const vehiclePreview = read("app/api/customer/vehicle-image-preview/route.ts");
assert(addVehiclePage.includes("vehicle-onboarding-cards") && vehicleOnboardingCss.includes(".vehicle-onboarding-cards .vehicle-onboarding-fields{grid-template-columns:repeat(3,minmax(0,1fr))}"), "Add Vehicle specification and compliance fields use three equal columns");
assert(addVehiclePage.includes("</CustomerRcLookup>") && addVehiclePage.indexOf('id="vehicle-onboarding-section-0"') < addVehiclePage.indexOf("</CustomerRcLookup>"), "Vehicle Ownership stays under the right-side RC Fetch");
assert(vehicleOnboardingCss.includes(".vehicle-onboarding-body .vehicle-onboarding-search{max-width:none;width:100%"), "RC Fetch width matches Vehicle Ownership");
for (const field of ["make","model","year","registrationDate","class","chassis","engine","fuel","capacityGvw","capacityEngine","capacitySeating","fitnessDate","pucDate","roadTaxDate","nationalPermitDate","localPermitDate"]) assert(addVehiclePage.includes('"'+field+'"'), "Existing vehicle field retained: "+field);
assert(addVehiclePage.includes("create_customer_vehicle_v2"), "Preserve canonical vehicle save RPC");
assert(vehicleRc.includes('name="registration"') && !addVehiclePage.includes("vehicle-onboarding-registration-display") && !vehicleRc.includes("vehicle-onboarding-registration-display"), "Single submitted RC registration field without duplicated ownership display");
assert(vehicleRc.includes('fetch("/api/customer/rc-lookup"') && vehicleRc.includes("requestId!==generation.current"), "RC lookup and stale response protection");
assert(vehicleRc.includes("/api/customer/vehicle-image-preview?") && vehicleRc.includes("imageFailed") && vehicleRc.includes("setArtwork(null)"), "Dynamic artwork and reset/fallback");
assert(vehiclePreview.includes("getCustomerServerAccessToken()") && vehiclePreview.includes('auth.profile.role !== "customer"') && vehiclePreview.includes('get_accessible_customer_contexts') && vehiclePreview.includes("row.customer_id === account"), "Cookie and bearer preview retain account authorization");
assert(vehiclePreview.includes("private, no-store"), "Artwork preview remains private");

assert(vehicleRc.includes('data-default-artwork={!artwork||imageFailed}'), "Enlarge only the default artwork, not matched model images");
assert(vehicleOnboardingCss.includes('object-view-box:inset(17% 0 23% 0)') && vehicleOnboardingCss.includes('object-fit:contain'), "Default artwork trims transparent padding without distortion");
assert(vehicleOnboardingCss.includes('gap:6px;align-items:stretch') && vehicleOnboardingCss.includes('.vehicle-onboarding-steps{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;align-items:center;padding:2px 6px}'), "Compact exterior card and progress spacing");
assert(addVehiclePage.includes('customer-add-vehicle-page space-y-1.5') && addVehicleForm.includes('space-y-1.5 disabled:opacity-70'), "Compact page and form section spacing");

assert(vehicleRc.includes("Find Vehicle by RC Number") && vehicleRc.includes('htmlFor="customer-rc-registration"') && vehicleRc.includes('aria-describedby={account?"customer-rc-help":undefined}'), "Highlighted RC lookup retains associated accessible label and help");
assert(vehicleOnboardingCss.includes(".customer-add-vehicle-page .vehicle-onboarding-search{background:#fff;border:1px solid #a4bedd") && vehicleOnboardingCss.includes('.vehicle-onboarding-search input[name="registration"]:focus-visible{outline:2px solid #3478c6') && vehicleOnboardingCss.includes(".vehicle-onboarding-search:focus-within{border-color:#5289ca}"), "RC search has approved white treatment, visible border and keyboard focus");
assert(vehicleRc.includes("bg-[#15364E] px-3 text-[12px] font-semibold text-white"), "Preserve the navy Fetch RC button and white text");
assert(vehicleOnboardingCss.includes('[data-customer-theme="dark"] .customer-add-vehicle-page .vehicle-onboarding-search'), "RC search supports customer dark theme");
assert(vehicleRc.includes('bg-[#15364E]') && vehicleRc.includes('onClick={()=>void lookup()}'), "Preserve navy Fetch RC button and original action");

assert(addVehiclePage.includes('const sections=["Vehicle Specification","Compliance & Permit"]') && addVehiclePage.includes('href={"#vehicle-onboarding-section-"+(i+1)}'), "Two timeline links target the actual specification and compliance sections");
assert(vehicleRc.indexOf('className="vehicle-onboarding-model-name"') > vehicleRc.indexOf('className="vehicle-onboarding-art"') && vehicleRc.indexOf('className="vehicle-onboarding-model-name"') < vehicleRc.indexOf('className="vehicle-onboarding-artwork-frame"'), "Fetched model name appears inside the image panel");
assert(vehicleOnboardingCss.includes('.vehicle-onboarding-intro{align-self:stretch;width:100%}') && vehicleOnboardingCss.includes('.vehicle-onboarding-unified-card .vehicle-onboarding-cards{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}'), "Full width RC lookup and equal desktop detail cards");
assert(vehicleOnboardingCss.includes('grid-template-rows:auto minmax(0,1fr) auto') && vehicleOnboardingCss.includes('position:absolute;inset:0;width:100%;height:100%;min-height:0;max-height:none;object-fit:contain;object-position:center'), "Centered artwork does not force the equal-height row taller");
