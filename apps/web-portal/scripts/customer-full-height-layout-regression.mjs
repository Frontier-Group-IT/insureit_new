import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = (path) => readFileSync(new URL(path, import.meta.url), "utf8");
const layout = read("../app/customer/(protected)/layout.tsx");
const css = read("../app/customer/(protected)/customer-full-height.css");
const claims = read("../app/customer/(protected)/claims/page.tsx");
const vehicles = read("../app/customer/(protected)/vehicles/customer-vehicles-register.tsx");
const vehiclePage = read("../app/customer/(protected)/vehicles/page.tsx");
const policies = read("../app/customer/(protected)/policies/page.tsx");
const renewalsPage = read("../app/customer/(protected)/renewals/page.tsx");
const renewals = read("../app/customer/(protected)/renewals/customer-renewals-register.tsx");
const pages = [
  "../app/customer/(protected)/home/page.tsx",
  "../app/customer/(protected)/vehicles/page.tsx",
  "../app/customer/(protected)/policies/page.tsx",
  "../app/customer/(protected)/renewals/page.tsx",
  "../app/customer/(protected)/claims/page.tsx",
  "../app/customer/(protected)/exchange/page.tsx",
  "../app/customer/(protected)/insurance-quote/page.tsx",
  "../app/customer/(protected)/e-challan/page.tsx",
  "../app/customer/(protected)/support/page.tsx",
  "../app/customer/(protected)/profile/page.tsx",
  "../app/customer/(protected)/settings/page.tsx",
  "../app/customer/(protected)/claims/[id]/page.tsx",
  "../app/customer/(protected)/vehicles/[id]/page.tsx",
  "../app/customer/(protected)/policies/[id]/page.tsx",
];
for (const path of pages) assert.ok(read(path).length > 0, `Missing Customer Portal page ${path}`);
assert.match(layout, /import "\.\/customer-full-height\.css"/, "Shared page height stylesheet must load for all protected Customer routes");
assert.match(layout, /customer-viewport-main/, "Customer main must fill viewport");
assert.match(layout, /customer-viewport-content/, "Customer page container must stretch");
assert.match(css, /min-height:\s*calc\(100dvh - 66px\)/, "Dynamic viewport height should account for shared header");
assert.match(css, /padding-inline:\s*0\.5%/, "Customer outer horizontal gutter must be 0.5% on all devices");
assert.match(css, /padding-top:\s*0\.5%/, "Customer top gap must be 0.5% beneath header");
assert.match(css, /max-width:\s*none/, "Customer content must use full available workspace width");
assert.match(css, /margin-inline:\s*0/, "Customer content must not add an extra auto margin");
assert.doesNotMatch(layout, /max-w-\[1480px\]|mx-auto/, "Remove the 1480px limit and auto-centering");
assert.doesNotMatch(layout, /\b(?:sm:|lg:)?px-(?:3|5|7)\b|\b(?:sm:|lg:)?pt-(?:3|4|5)\b/, "Remove old breakpoint-specific outer padding");
assert.match(layout, /pb-24 lg:pb-6/, "Keep reserved bottom space for the mobile navigation");

assert.match(css, /\.customer-viewport-content > \*/, "All customer pages should share viewport-height behavior");
assert.doesNotMatch(css, /(?:^|[;{\s])height:\s*(?:100vh|100dvh)/, "Never fix page height: long pages must grow and scroll");
assert.doesNotMatch(css, /overflow:\s*hidden/, "Shared layout must not clip lengthy pages");
for (const [name, source, marker] of [
  ["Claims", claims, "customer-claims-page"],
  ["Vehicles", vehicles, "customer-vehicles-page"],
  ["Policies", policies, "customer-policies-page"],
  ["Renewals", renewals, "customer-renewals-page"],
]) assert.ok(source.includes(marker), `${name} register is missing full-height styling hook`);
assert.match(css, /\.customer-renewals-page > \[aria-label="Renewal timeline"\]\s*\{\s*flex:\s*1 0 auto/, "Timeline consumes spare height");
assert.match(css, /\.customer-renewals-page > \[aria-label="Renewal timeline"\] > \[role="status"\]\s*\{\s*flex:\s*1 0 auto/, "Empty timeline fills spare height");
assert.match(renewalsPage, /flex min-h-0 flex-1 flex-col gap-3/, "Renewals page propagates height through account switcher");
assert.match(renewals, /className=\{styles\.filters\}/, "Renewal filters retain compact layout");
assert.match(renewals, /aria-label="Renewal timeline" className=\{styles\.timeline\}/, "Timeline is the growing results region");
assert.match(css, /\.customer-renewals-page > :not\(\[aria-label="Renewal timeline"\]\)\s*\{\s*flex:\s*0 0 auto/, "Renewal heading and controls must not stretch");
assert.match(css, /\.customer-compact :is\(\.customer-claims-page, \.customer-vehicles-page, \.customer-policies-page, \.customer-renewals-page\)/, "All four register pages use shared viewport-height rules");
assert.match(css, /\.customer-claims-page \.claims-motion-pagination\s*\{\s*margin-top:\s*auto/, "Claims pagination must sit at panel bottom");
assert.match(css, /\.customer-vehicles-page > \.customer-register-panel > footer/, "Vehicle pagination must sit at panel bottom");
assert.match(css, /\.customer-policies-page > \.customer-register-panel > p:last-child/, "Policy summary footer must sit at panel bottom");
assert.match(claims, /filtered\.slice\(\(page - 1\) \* PAGE_SIZE, page \* PAGE_SIZE\)/, "Claim pagination data must remain unchanged");
assert.match(vehiclePage, /flex min-h-0 flex-1 flex-col gap-3/, "Vehicle page wrapper must stretch its register to available viewport height");
assert.match(vehicles, /border-collapse text-center/, "Vehicle register retains centered defaults for other columns");
assert.match(vehicles, /"Policy No\.", "Status"\]/, "Compact list ends with status and has no Actions column");
assert.doesNotMatch(vehicles, /"Actions"|MoreVertical/, "No list action column or menus");
assert.match(vehicles, /role="link" tabIndex=\{0\}/, "Entire list row remains keyboard-clickable");
assert.match(vehicles, /v\.policies\.map\(p =>/, "List view retains every policy number");
assert.match(vehicles, /text-left text-\[11px\]/, "Policy numbers stay left aligned");
assert.match(vehicles, /v\.status === "active" \|\| v\.status === "due"/, "Insurance state derives from existing vehicle policy status");
assert.match(vehicles, /view === "grid"/, "Grid/list display switch is available");
assert.match(vehicles, /Showing \{rows\.length/, "Vehicle pagination data must remain unchanged");
assert.match(policies, /Showing \{sourceFilteredRows\.length\}/, "Policy record counts must remain unchanged");
const profilePage = read("../app/customer/(protected)/profile/page.tsx");
const profileVault = read("../components/customer-portal/customer-profile-documents.tsx");
const vaultControls = read("../components/customer-portal/customer-document-vault.tsx");
assert.match(profilePage, /customer-profile-page flex min-h-0 min-w-0 flex-1 flex-col gap-4/, "Profile page consumes remaining viewport");
assert.match(profilePage, /customer-profile-detail-section relative flex shrink-0/, "Profile summary retains natural height");
assert.match(profileVault, /customer-profile-vault flex min-w-0 flex-1 flex-col/, "Vault consumes remaining space");
assert.match(vaultControls, /customer-profile-vault-content flex-1/, "Vault content grows without fixed height");
const support = read("../app/customer/(protected)/support/page.tsx");
assert.match(support, /customer-support-page flex min-h-0 min-w-0 flex-1 flex-col gap-5/, "Support page fills available viewport");
assert.match(support, /customer-support-activity flex min-w-0 flex-1 flex-col/, "Support panel grows regardless of record count");
assert.match(support, /customer-support-results flex min-w-0 flex-1 flex-col/, "Inner results area fills remaining height");
assert.match(support, /rows\.length \? "grid content-start items-start gap-3 sm:grid-cols-2 xl:grid-cols-4" : "flex flex-1 items-center justify-center"/, "Populated cards retain natural height and empty results center vertically");
assert.match(support, /group flex min-h-\[105px\] flex-col/, "Individual ticket card dimensions remain compact");
assert.match(support, /No matching support requests.*No support requests yet/, "Both empty states remain supported");
assert.match(support, /relative isolate shrink-0 min-h-\[172px\]/, "Support banner retains natural height");
assert.match(support, /section className="shrink-0 space-y-2\.5"/, "Quick Help retains natural height");
console.log("Customer Portal full-height layout regression passed.");

assert.match(css,/\.customer-navigation-content\s*\{[^}]*display:flex;[^}]*min-height:100dvh;/s);
assert.match(css,/\.customer-navigation-content > \.customer-viewport-main\s*\{[^}]*flex:1 0 auto;/s);
assert.match(css,/padding-bottom:0\.5%/);
assert.match(css,/\.claims-reference-grid \{ align-content:start; \}/);
assert.match(css,/\.claims-motion-results,\.claims-motion-empty\)/);
assert.match(css,/\.exchange-premium-listings,\.exchange-premium-activity,\.exchange-sell-v2,\.exchange-viewport-empty\)/);
assert.doesNotMatch(claims,/customer-claims-page[^"]*pb-6/);
assert.match(claims,/Track Claim/);
assert.match(css,/\[data-customer-theme="dark"\] \.customer-claims-page \.claims-motion-results/);

const addVehicle = read("../app/customer/(protected)/add-vehicle/page.tsx");
const homePage = read("../app/customer/(protected)/home/page.tsx");
const onboardingCss = read("../app/customer/(protected)/add-vehicle/vehicle-onboarding.css");
assert.equal((addVehicle.match(/className="vehicle-onboarding-fields"/g)||[]).length,3,"All three onboarding cards retain their own responsive field grids");
assert.match(addVehicle,/className="vehicle-onboarding-cards"/,"Vehicle detail cards use a shared grid");
assert.match(onboardingCss,/\.vehicle-onboarding-cards\{[^}]*grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/,"Desktop workspace uses three equal cards");
assert.match(onboardingCss,/\.vehicle-onboarding-fields\{[^}]*grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/,"Each detail card uses two field columns");
assert.match(onboardingCss,/@container customer-workspace \(max-width:1050px\)\{\.vehicle-onboarding-cards\{grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/,"Medium workspace wraps cards");
assert.match(onboardingCss,/@container customer-workspace \(max-width:650px\)\{[^\n]*\.vehicle-onboarding-cards\{grid-template-columns:minmax\(0,1fr\)/,"Narrow workspace stacks cards");
assert.match(onboardingCss,/@container customer-workspace \(max-width:360px\)\{\.vehicle-onboarding-fields\{grid-template-columns:minmax\(0,1fr\)/,"Very narrow workspace stacks fields");
assert.match(onboardingCss,/\.vehicle-onboarding-card\{[^}]*min-width:0/,"Cards cannot force horizontal overflow");
assert.doesNotMatch(addVehicle,/customer-vehicle-form-grid grid/,"Old full-width five-column grids must not override the new layout");
assert.match(css,/container-name:customer-workspace;/);
assert.match(css,/container-type:inline-size;/);
assert.match(css,/\.customer-viewport-content\s*\{\s*box-sizing:border-box;\s*width:100%;\s*min-width:0;\s*max-width:100%;/);
assert.match(css,/\.customer-add-vehicle-page :is\(form,fieldset,section\)\s*\{\s*min-inline-size:0;/);
for(const width of [600,900,1250]) assert.ok(css.includes("@container customer-workspace (min-width:"+width+"px)"),"Grid adjusts to actual workspace width "+width);
assert.match(css,/padding-inline:max\(6px,0\.5%\)/);
assert.match(homePage,/customer-home-summary-grid grid/);
assert.match(css,/:fullscreen \.customer-compact \[data-customer-home\] > \.customer-home-summary-grid/);

const workspaceCss = read("../app/experience.css");
const operationsShell = read("../components/claim-manager/claim-manager-shell.tsx");
const operationsFrame = read("../components/claim-manager/desktop-sidebar-frame.tsx");
const partnerShell = read("../components/partner-portal/partner-portal-shell.tsx");
assert.match(operationsShell,/operations-workspace-main/);
assert.match(operationsShell,/operations-workspace-content/);
assert.match(operationsFrame,/operations-workspace-frame/);
assert.match(operationsFrame,/lg:pl-16/);
assert.match(operationsFrame,/lg:pl-\[248px\]/);
assert.match(partnerShell,/partner-workspace-frame lg:pl-\[268px\]/);
assert.match(partnerShell,/<FullscreenToggle\s*\/>/);
assert.match(partnerShell,/partner-workspace-content/);
assert.match(workspaceCss,/:root:fullscreen \.partner-workspace-content\s*\{\s*max-width:100%/);
assert.match(workspaceCss,/\.partner-workspace-content \{ max-width:1480px; \}/);
assert.match(workspaceCss,/:root:fullscreen \.partner-page-content\s*\{\s*padding-inline:max\(6px,0\.5%\);\s*padding-block:max\(6px,0\.5%\);/);
assert.doesNotMatch(workspaceCss,/:root:fullscreen[^\n]*\.operations-workspace-main/, "Operations keeps fixed 8px spacing in fullscreen");
assert.match(operationsShell,/operations-workspace-main[^"\n]*p-2 pb-24 md:pb-2/, "Operations spacing is compact while mobile navigation clearance remains");
assert.match(partnerShell,/partnerSession.scope.portal_access_type === "branch"/);
assert.match(partnerShell,/partnerSession.scope.scope_mode === "hierarchy"/);
