import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const read = (path) => readFileSync(fileURLToPath(new URL(path, root)), "utf8");
const page = read("app/customer/(protected)/vehicles/[id]/page.tsx");
const row = read("app/customer/(protected)/vehicles/[id]/vehicle-insurance-history-row.tsx");
const src = [
  "brand_new_vehicle.png", "e_challan.png", "policy_related.png",
];
for (const name of src) {
  assert(existsSync(fileURLToPath(new URL("public/assets/customer-3d-icons/" + name, root))), "Missing existing 3D artwork: " + name);
  assert(page.includes("/assets/customer-3d-icons/" + name), "Vehicle UI must reuse the existing " + name);
}
for (const heading of ["Vehicle Details", "Specification", "Compliance & Permit", "Insurance History"]) {
  assert(page.includes(heading), "Missing heading: " + heading);
}
assert(!page.includes("vehicle_and_policy.png"), "Right-side header vehicle illustration should be removed");
assert(!page.includes("<details") && !page.includes("<summary") && !page.includes("group-open:"), "Information sections must remain visible without collapse controls");
assert(!page.includes('title: "Ownership"'), "Standalone Ownership card must be removed");
assert.equal((page.match(/vehicle\.registration_date/g)||[]).length,1,"Registration date must appear exactly once");
const identity = page.slice(page.indexOf("const identity ="), page.indexOf("  return ("));
assert(identity.includes('label: "Registration date"') && identity.includes("formatCustomerDate(vehicle.registration_date)"), "Registration date moved into header identity");
assert(!page.includes("ArrowLeft"), "Redundant back arrow should be removed; breadcrumb supplies navigation");
assert(!page.includes("SectionIcon"), "Old circular section icons should be removed");
assert(!page.includes('padStart(2, "0")'), "Section number circles should not be rendered");
assert(!page.includes('>13</span>'), "Hardcoded history count should be removed");
assert(!page.includes('bg-[#F0F0FF]'), "Lavender section headers should be replaced with navy accents");
assert(page.includes('bg-[#EAF1FA]') && page.includes('text-[#17365F]'), "Section headers should use light navy and navy text");
assert(page.includes('loadCustomerHomeArtwork([vehicle])'), "Hero must use account-authorized model-specific vehicle artwork");
assert(page.includes('FittedVehicleArtwork'), "Hero must display fitted image without cropping");
assert(page.includes('w-full overflow-hidden rounded-2xl'), "Hero must take full available content width");
assert(page.includes('h-[180px]') && page.includes('sm:h-[230px]') && page.includes('lg:h-[230px]'), "Compact artwork heights");
assert(page.includes('lg:grid-cols-[minmax(0,45fr)_minmax(0,55fr)]'), "Desktop hero splits artwork left and details right");
assert(page.includes('grid min-w-0 grid-cols-1 gap-1.5'), "Identity details use five individual rows");
assert(page.includes('grid-cols-[auto_minmax(0,2fr)_minmax(0,3fr)]'), "Icon, label and value share each row");
assert(page.includes('break-words text-right text-[12px]'), "Values right aligned without clipping long text");
assert(!page.includes("ArrowRight") && !page.includes("ChevronRight"), "No arrow decorations");
assert(page.includes('grid items-stretch gap-2 lg:grid-cols-[minmax(0,35fr)_minmax(0,65fr)]'), "Equal-height cards with 35/65 desktop width split");
assert(page.includes('flex min-w-0 flex-col rounded-xl'), "Detail cards stretch with natural content height");
assert(page.includes('grid flex-1 auto-rows-fr divide-y'), "Specification fields distribute available card height");
assert(page.includes('grid flex-1 grid-cols-2 auto-rows-fr gap-1 pt-1 sm:grid-cols-3'), "Compliance uses three columns on wider screens, two on mobile");
for (const field of ["vehicle_type","chassis_no","engine_no","fitness_expiry_date","puc_expiry_date","road_tax_expiry_date","national_permit_expiry_date","local_permit_expiry_date"]) assert(page.includes("vehicle."+field),"Retain "+field);
assert(page.includes('object-contain'),"Vehicle artwork proportions preserved");
assert(!page.includes('pathname: "/customer/policies"') && !page.includes('q: vehicleNo'), "View Policy must not open a filtered register");
assert(page.includes("const currentPolicy = policies[0]"), "Use the existing current linked policy");
assert.match(page, /\{currentPolicy \? <Link\s+href=\{policyHref\(currentPolicy\)\}[\s\S]*?<\/Link> : null\}/, "Hide View Policy when no linked policy exists");
assert(page.includes("href={policyHref(policy)}"), "History rows use the same direct detail route");
const hrefExpression = page.match(/const policyHref = [^\n]+\n\s+(`[^\n]+`);/)?.[1];
assert(hrefExpression, "Direct policy href must exist");
const makeHref = new Function("policy", "account", "return " + hrefExpression);
for (const source of ["sibl", "external"]) {
  assert.equal(makeHref({ id: "policy-id", source }, { id: "account-id" }), "/customer/policies/policy-id?account=account-id&source=" + source);
}
assert.equal(makeHref({ id: "a/b", source: "external" }, { id: "a&b" }), "/customer/policies/a%2Fb?account=a%26b&source=external");
const customerData = read("lib/customer-web-data.ts");
assert(customerData.includes("currentCustomerPolicies([...internal, ...external])"), "Keep existing current-policy selection");
assert(customerData.includes("policy.vehicle_id === vehicleId"), "Keep vehicle-specific filtering");
assert(page.includes('View Policy'), "History header must show View Policy");
assert(page.includes('vehicle.chassis_no') && page.includes('vehicle.engine_no'), "Existing specification data retained");
assert(page.includes('policies.map(policy =>'), "Keep history rows and policy records");

assert(page.includes('getStaticInsurerLogo(policy.insurer_name)'), "Insurer logo must resolve using the existing asset map");
assert(page.includes('["Policy No.", "Insurer", "Valid Until", "Source", "Status"]'), "History table must have five columns without Action");
assert(page.includes('source: policy.source') && page.includes('account: account.id'), "Policy navigation must retain source and account scope");
assert(page.includes('customerPolicyTone(policy.end_date)'), "Policy status must keep the original status rules");
assert(page.includes('loadCustomerVehicleDetail(account.id, id)'), "Vehicle loading must retain customer-account authorization");
assert(row.includes('"use client"') && row.includes('role="link"') && row.includes('tabIndex={0}'), "Policy rows must be keyboard accessible");
assert(row.includes('event.key === "Enter"') && row.includes('event.key === " "'), "Keyboard Enter and Space should open a policy");
assert(row.includes('onClick={openPolicy}') && row.includes("router.push(href)"), "Entire row must be clickable");
assert(row.includes('insurerLogo') && row.includes('alt={insurerName}'), "Use insurer logo instead of visible insurer names");
assert(!row.includes('>View →</'), "Old Action link must be removed");

// Customer Vehicle Register: new user-approved grid default with accessible list fallback.
const register = read("app/customer/(protected)/vehicles/customer-vehicles-register.tsx");
const vehiclesPage = read("app/customer/(protected)/vehicles/page.tsx");
const home = read("app/customer/(protected)/home/page.tsx");
for (const source of [home, page]) {
  assert(!source.includes("CustomerVehicleArtwork"), "Existing home/details artwork safeguards must remain");
}
assert(home.includes('<ManufacturerMark make={vehicle.make??""}/>'), "Home preserves manufacturer identification");
assert(page.includes('<ManufacturerMark make={vehicle.make??""}/>'), "Details preserves manufacturer identification");
assert(!page.includes("/assets/customer-3d-icons/my_vehicles.png"), "Details must not use generic artwork");
assert.match(register, /useState<"grid" \| "list">\("grid"\)/, "Grid must be default");
assert.match(register, /localStorage\.setItem\("insureit-vehicle-view", next\)/, "View preference persists");
assert.match(register, /aria-label="List view"/, "Accessible list toggle");
assert.match(register, /aria-label="Grid view"/, "Accessible grid toggle");
assert.match(register, /FittedVehicleArtwork/, "Grid uses fitted model artwork");
assert.match(register, /h-\[155px\]/, "Grid image area is compact");
assert.match(register, /lg:grid-cols-4/, "Four cards on standard desktop widths");
assert.match(register, /v\.imageUrl/, "Vehicle artwork is supplied by verified model mappings");
assert.match(register, /v\.year \|\| "—"/, "Year displayed only if available");
assert.match(register, /<CarFront/, "Generic category fallback is present when model image unavailable");
assert.match(register, /<Bike/, "Two-wheelers use proper fallback");
assert.match(register, /flex shrink-0 flex-col items-end gap-2/, "Year and vehicle type stacked at card bottom right");
assert.doesNotMatch(register, /<ArrowRight|<ChevronRight[^>]*\/>.{0,100}v\.year/s, "Grid cards must not show arrow buttons");
assert.match(register, /"Make & Model", "Type", "Chassis No\.", "Engine No\.", "Policy No\.", "Status"/, "List columns without actions");
assert.doesNotMatch(register, /"Actions"|MoreVertical|<Eye/, "No Actions column or action menu");
assert.match(register, /<td colSpan=\{7\}/, "Empty list row spans seven columns");
assert.match(register, /<ManufacturerMark make=\{v\.make\}\/>/, "List keeps manufacturer logo");
assert.match(register, /title=\{v\.model \|\| undefined\}>\{v\.model \|\| "—"\}/, "Model-only text beside manufacturer logo");
assert.match(register, /role="link" tabIndex=\{0\}/, "List rows are fully focusable");
assert.match(register, /event\.key === "Enter" \|\| event\.key === " "/, "Enter and Space open vehicle details");
assert.match(register, /v\.policies\.map\(p =>/, "All linked policy numbers remain visible");
assert.match(register, /new ResizeObserver\(measure\)/, "List capacity responds to resizing");
assert.match(register, /window\.innerHeight - table\.getBoundingClientRect\(\)\.top/, "List capacity uses viewport");
assert.match(register, /rows\.slice\(range\.start, range\.end\)/, "Both layouts paginate the same filtered data");
assert.match(register, /setStatusFilter\(e\.target\.value\)/, "Existing status filtering remains");
assert.match(register, /onClick=\{\(\) => openVehicle\(v\.id\)\}/, "Vehicle details navigation remains");
assert.match(vehiclesPage, /loadCustomerWebVehicles\(account\.id\)/, "Account-scoped vehicle loader remains");
assert.match(vehiclesPage, /loadCustomerHomeArtwork\(vehicles\)/, "Artwork sourced from existing vehicle image master");
assert.match(vehiclesPage, /imageUrl: artworkById\[vehicle\.id\]/, "Artwork joined by authorized vehicle ID");
assert.match(vehiclesPage, /year: vehicle\.year/, "Model year comes from vehicle record");

assert(page.includes('href={{ pathname: "/customer/vehicles", query: { account: account.id } }}'), "Close must return to the selected account Vehicle Register");
assert(page.includes('aria-label="Close vehicle details and return to Vehicle Register"'), "Close must be accessible");
assert(page.includes('<X aria-hidden="true"'), "Close must use an X icon");
assert(page.includes('customer-vehicle-artwork') && page.includes('rounded-xl bg-white'), "Vehicle image area retains white canvas in light mode");
assert(page.includes('FittedVehicleArtwork'), "Existing vehicle artwork mapping must remain unchanged");
const themeCss = read("app/customer/(protected)/customer-theme.css");
assert.match(themeCss, /\.customer-vehicle-detail \.customer-vehicle-artwork\s*\{\s*background-color: var\(--customer-dark-inset\) !important;/, "Dark vehicle artwork panel matches dark inset surface");
assert.match(themeCss, /\.customer-vehicle-detail \.customer-vehicle-artwork \[role="img"\]:not\(canvas\)\s*\{\s*color: var\(--customer-dark-link\) !important;/, "Fallback icon stays readable");
assert(themeCss.includes('.customer-vehicle-detail .customer-vehicle-close'), "Close contrast must work in dark theme");

assert(page.includes('customer-vehicle-header relative isolate'), "Header needs a scoped white background");
assert(page.includes('rounded-2xl border border-[#D4E4FC] bg-white text-[#142D51]'), "Entire vehicle header must be white");
assert(!page.includes('bg-[linear-gradient(125deg'), "Old blue hero gradient must be removed");
assert(!page.includes('pointer-events-none absolute inset-0 overflow-hidden'), "Decorative hero overlays must be removed");
assert(page.includes('customer-vehicle-compliance-field flex min-w-0 items-center'), "Compliance fields must use the white-field class");
assert(page.includes('border border-[#E1E9F3] bg-white px-2 py-1'), "Compliance field backgrounds must be white with subtle borders");
for (const selector of [
  '.customer-vehicle-detail .customer-vehicle-header',
  '.customer-vehicle-detail section[aria-label="Compliance & Permit"] .customer-vehicle-compliance-field',
  '.customer-vehicle-compliance-field dt',
  '.customer-vehicle-compliance-field dd',
  '.customer-vehicle-compliance-field svg',
]) assert(themeCss.includes(selector), "Dark mode needs explicit readable surfaces: "+selector);

assert(page.includes("customer-vehicle-detail space-y-2"), "Vehicle detail page must opt into scoped dark-contrast rules");
for(const part of [
  'section[aria-label="Specification"] dt',
  'section[aria-label="Compliance & Permit"] dt',
  'section[aria-label="Specification"] dd',
  'section[aria-label="Compliance & Permit"] dd',
  'section table tbody td:first-child',
]) assert(themeCss.includes(part), "Dark customer theme must cover " + part);
assert(themeCss.includes('.customer-compact[data-customer-theme="dark"] .customer-vehicle-detail'), "Dark contrast must be limited to customer Vehicle Details");
assert(!page.includes('dark:bg-'), "Vehicle detail component should not override the light hero through Tailwind dark classes");

console.log("Customer vehicle navy details, dark contrast and reference grid/list register regression passed.");

const detailScope='.customer-compact[data-customer-theme="dark"] .customer-vehicle-detail';
const detailRules=[...themeCss.matchAll(/([^{}]+)\{([^{}]+)\}/g)];
for(const [suffix,property,token] of [
 [".customer-vehicle-header","background-color","surface"],
 [".customer-vehicle-header h1","color","text"],
 [".customer-vehicle-header dl > div","background-color","inset"],
 [".customer-vehicle-compliance-field","background-color","inset"],
 [".customer-vehicle-compliance-field dt","color","muted"],
 [".customer-vehicle-compliance-field dd","color","text"],
 [".customer-vehicle-close","color","text"],
]) assert(detailRules.some(([,selector,body])=>selector.split(",").some(part=>part.trim().includes(detailScope)&&part.trim().endsWith(suffix))&&body.includes(property+": var(--customer-dark-"+token+")")), "Vehicle detail dark palette: "+suffix);
assert(!themeCss.includes("header and compliance inputs use clean white surfaces in both themes"),"Remove conflicting light-only overrides");
