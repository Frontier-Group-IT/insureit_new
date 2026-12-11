import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const component = readFileSync(new URL("../components/customer-portal/customer-rc-lookup.tsx", import.meta.url), "utf8");
const page = readFileSync(new URL("../app/customer/(protected)/add-vehicle/page.tsx", import.meta.url), "utf8");
const css = readFileSync(new URL("../app/customer/(protected)/add-vehicle/vehicle-onboarding.css", import.meta.url), "utf8");
assert.match(component, /<h1>Vehicle Onboarding<\/h1>/);
for (const removed of ["Add a new vehicle, capture details", "3 Easy Steps", "Faster Onboarding", "vehicle-onboarding-benefits"]) assert.ok(!component.includes(removed), removed);
assert.ok(!css.includes("vehicle-onboarding-benefits"));
assert.ok(css.includes("font-size:clamp(22px,2.2vw,30px)"));
assert.ok(css.includes("padding:2px 16px 0"));
assert.ok(css.includes("grid-row:2;position:relative;text-align:left;min-width:0;align-self:start;padding-top:0"));
assert.ok(css.includes("height:clamp(130px,12vw,158px)"));
assert.ok(css.includes(".customer-add-vehicle-page .vehicle-onboarding-search button{padding-inline:7px;gap:3px;"));
assert.match(component, /type="button" disabled=\{busy\|\|!validRegistration\} onClick=\{\(\)=>void lookup\(\)\}/);
assert.ok(component.includes('if(!account)return search;'));
assert.ok(component.includes('/api/customer/vehicle-image-preview?'));
assert.ok(component.includes('/assets/exchange-vehicles/pcp-car.webp'));
assert.ok(component.includes('role="alert"'));
assert.ok(component.includes('aria-describedby={account?"customer-rc-help":undefined}'));
assert.ok(component.includes('role="status"'));
assert.ok(css.includes("grid-template-columns:1fr"));
assert.ok(!component.includes("vehicle-onboarding-eyebrow"));
assert.ok(!component.includes(">ADD VEHICLE<"));
assert.match(component, /<div className="vehicle-onboarding-title-row">\s*<h1>Vehicle Onboarding<\/h1>\s*<div className="vehicle-onboarding-header-right">/);
assert.ok(css.includes("grid-column:1/-1;grid-row:1;display:flex;align-items:center;justify-content:space-between"));
assert.ok(css.includes("background:transparent;color:#101a2c"));
assert.ok(!css.includes(".vehicle-onboarding-hero:before"));
assert.ok(!css.includes(".vehicle-onboarding-hero:after"));
assert.ok(css.includes(".customer-add-vehicle-page .vehicle-onboarding-search{background:#fff"));
assert.ok(component.includes("bg-[#15364E] px-3 text-[12px] font-semibold text-white"));
assert.ok(!page.includes("account.customer_name"));
assert.ok(!page.includes("vehicle-onboarding-note"));
assert.ok(!page.includes("Add applicable compliance and permit details"));
assert.ok(page.includes('name="account" value={account.id}'));
assert.ok(page.includes("p_customer_id:authorized.id"));
assert.ok(page.includes("create_customer_vehicle_v2"));
assert.ok(!page.includes("vehicle-onboarding-registration-display"), "Remove duplicate registration field from details");
const ownership=page.slice(page.indexOf('id="vehicle-onboarding-section-0"'),page.indexOf('id="vehicle-onboarding-section-1"'));
const specification=page.slice(page.indexOf('id="vehicle-onboarding-section-1"'),page.indexOf('id="vehicle-onboarding-section-2"'));
assert.ok(ownership.includes('name="class" required'), "Vehicle Class must be in Vehicle Ownership");
assert.ok(!specification.includes('name="class"'), "Vehicle Class must not appear twice");
assert.equal((page.match(/name="class"/g)||[]).length,1,"Class keeps one required submitted field");
assert.ok(page.includes('rounded-lg bg-[#071D49] px-5 text-[12px] font-semibold text-white">Save Vehicle'), "Save button uses navy blue");
assert.ok(css.includes("--accent:#74d5cd;--icon-start:#b2efec"));
assert.ok(css.includes("background:#b2efec;color:#125b60"));
assert.ok(css.includes("--accent:#be51ed"));
assert.ok(css.includes("--accent:#4c8bfb"));
assert.ok(css.includes("grid-template-rows:auto auto;align-items:start;column-gap:12px;row-gap:6px"), "hero must place image beside RC lookup, below heading");
assert.ok(css.includes(".vehicle-onboarding-intro{grid-column:1;grid-row:2;min-width:0;position:relative;z-index:1;align-self:start}"), "RC lookup must directly follow heading in left column");
assert.ok(css.includes("height:clamp(130px,12cqw,158px)"), "default artwork region must be compact");
const modelPosition=component.indexOf('<p role="status" className="vehicle-onboarding-model-name">');
const imagePosition=component.indexOf("<img data-default-artwork=");
assert.ok(modelPosition>-1&&imagePosition>modelPosition, "fetched model name must appear in the header, before image");
assert.ok(css.includes(".vehicle-onboarding-model-name{font-size:13px;font-weight:700;line-height:1.35"), "model name must align with the heading and back");
console.log("Customer web Add Vehicle compact hero regression passed");

// The image spans the hero's first two rows, while RC lookup stays below the heading.
// This eliminates the large blank band before the step indicator and three detail cards.
assert.match(css, /\.vehicle-onboarding-art\{grid-column:2;grid-row:2;/);
assert.match(css, /\.vehicle-onboarding-intro\{grid-column:1;grid-row:2;/);
assert.match(css, /\.vehicle-onboarding-back\{position:static;/);
assert.match(css, /\.vehicle-onboarding-steps\{[^\n]*padding:2px 6px/);
assert.match(css, /max-width:650px\)[^\n]*vehicle-onboarding-title-row\{grid-column:1;grid-row:auto/);
assert.match(css, /max-width:650px\)[^\n]*vehicle-onboarding-art\{grid-column:1;grid-row:auto/);
assert.match(css, /\.vehicle-onboarding-cards\{display:grid;grid-template-columns:repeat\(3,minmax\(0,1fr\)\)/);
console.log("Customer web Add Vehicle raised artwork and detail cards regression passed");

// One outer card includes the heading, RC lookup, dynamic vehicle image,
// step indicator, all three editable sections and the form actions.
const outerStart=page.indexOf('<div className="vehicle-onboarding-unified-card">');
const outerEnd=page.indexOf('</CustomerVehicleForm>');
assert.ok(outerStart>page.indexOf('<CustomerVehicleForm action={save}>'));
assert.ok(outerEnd>outerStart);
const inner=page.slice(outerStart,outerEnd);
for (const item of ['<CustomerRcLookup','className="vehicle-onboarding-steps"','className="vehicle-onboarding-cards"','id="vehicle-onboarding-section-0"','id="vehicle-onboarding-section-1"','id="vehicle-onboarding-section-2"','aria-label="Vehicle form actions"']) {
  assert.ok(inner.includes(item), 'Unified card contains '+item);
}
assert.match(inner, /<\/section>\s*<\/div>\s*<section aria-label="Vehicle form actions"/);
assert.match(inner, /<\/section>\s*<\/div>\s*$/);
assert.match(css, /\.vehicle-onboarding-unified-card\{[^}]*border:1px solid #dce5ef/);
assert.match(css, /\.vehicle-onboarding-unified-card \.vehicle-onboarding-card\{[^}]*box-shadow:none/);
assert.ok(!component.includes('fetch("/api/customer/rc-lookup"') || component.includes('credentials:"same-origin"'));
assert.ok(page.includes('create_customer_vehicle_v2'));
console.log("Customer Add Vehicle unified card containment regression passed");

// Reference refinement: Fetch RC only with a complete number; keep retries possible after failed lookups.
assert.match(component, /const validRegistration=\/\^\[A-Z\]/);
assert.ok(component.includes('disabled={busy||!validRegistration}'));
assert.ok(component.includes('setFetched(false)'));
assert.ok(component.includes('setNotice(e instanceof Error?e.message'));
assert.ok(css.includes('.vehicle-onboarding-steps a:after{content:""'), "Each timeline step, including the last, has a line");
assert.ok(!css.includes('a:not(:last-child):after'), "The last step must retain its continuation line");
assert.ok(css.includes('.vehicle-onboarding-unified-card .vehicle-onboarding-steps{padding:8px 6px 10px;border:0;background:transparent'), "Timeline has no background card or border");
assert.ok(component.includes('className="vehicle-onboarding-header-right"'), "Model and Back share the heading row");
console.log("Customer web Add Vehicle RC/button/timeline/header regression passed");

 
// Balanced layout: full-height vehicle image left, same-width RC search above Vehicle Ownership right.
assert.ok(component.includes('className="vehicle-onboarding-body"'), "Vehicle preview and right column share one grid");
assert.ok(component.includes('className="vehicle-onboarding-right"'), "RC Fetch and ownership have a common right column");
assert.ok(component.indexOf('className="vehicle-onboarding-art"') < component.indexOf('className="vehicle-onboarding-right"'), "Vehicle artwork precedes the right-side search and details");
assert.ok(component.includes('{children}'), "The lookup wrapper must render Vehicle Ownership below search");
assert.ok(page.includes('</CustomerRcLookup>'), "Vehicle Ownership is nested under the same RC lookup column");
assert.ok(page.indexOf('id="vehicle-onboarding-section-0"') < page.indexOf('</CustomerRcLookup>'), "Vehicle Ownership remains within the right column");
assert.ok(css.includes('grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px;align-items:stretch'), "Desktop left and right columns are exactly 50/50 and equal height");
assert.ok(css.includes('.vehicle-onboarding-body .vehicle-onboarding-search{max-width:none;width:100%'), "Fetch card matches Vehicle Details width");
assert.ok(css.includes('.vehicle-onboarding-cards .vehicle-onboarding-fields{grid-template-columns:repeat(3,minmax(0,1fr))}'), "Specification and compliance fields use three desktop columns");
assert.ok(css.includes('@container customer-workspace (max-width:760px)'), "Layout stacks on smaller screens");
console.log("Customer Add Vehicle balanced preview layout regression passed");

// All required Add Vehicle labels display a visible red asterisk, without changing required validation.
for (const label of ["Manufacturer","MFG Year","Model","Class"]) {
  assert.ok(page.includes(`>${label} <span aria-hidden="true" className="text-[#DC2626]">*</span>`), "Red required star for "+label);
}
assert.ok(component.includes('Find Vehicle by RC Number <span aria-hidden="true" className="text-[#DC2626]">*</span>'), "Red required star for RC lookup");
assert.ok(component.includes('Registration number <span aria-hidden="true" className="text-[#DC2626]">*</span>'), "Red required star for standalone RC input");
assert.equal((page.match(/required/g)||[]).length >= 4, true, "Mandatory form validation unchanged");
console.log("Customer Add Vehicle red mandatory stars regression passed");

// Vehicle Ownership: 2 + 3 fields, in visual and keyboard order.
const ownershipRows = page.slice(page.indexOf('id="vehicle-onboarding-section-0"'), page.indexOf('</CustomerRcLookup>'));
assert.deepEqual([...ownershipRows.matchAll(/name="([^"]+)"/g)].map(match => match[1]), ["registrationDate","class","make","year","model"]);
assert.ok(css.includes('.vehicle-onboarding-ownership .vehicle-onboarding-fields{grid-template-columns:repeat(6,minmax(0,1fr))}'));
assert.ok(css.includes('.vehicle-onboarding-ownership .vehicle-onboarding-fields>label{grid-column:span 2}'));
assert.ok(css.includes('.vehicle-onboarding-ownership .vehicle-onboarding-fields>label:nth-child(-n+2){grid-column:span 3}'));
assert.ok(css.includes('.vehicle-onboarding-ownership .vehicle-onboarding-fields>label:nth-child(-n+2){grid-column:auto}'));
console.log("Customer Vehicle Ownership two-row layout regression passed");

const dropdown=readFileSync(new URL("../app/customer/(protected)/add-vehicle/vehicle-search-select.tsx",import.meta.url),"utf8");
for(const name of ["class","make","year","fuel"])assert.ok(page.includes('<VehicleSearchSelect name="'+name+'"'));
assert.ok(dropdown.includes("createPortal(")&&dropdown.includes("document.body"));
assert.ok(dropdown.includes('position:"fixed"')&&dropdown.includes("measureViewportDropdown(el,300,200)")&&dropdown.includes("bottom:position.bottom"));
assert.ok(dropdown.includes('el.addEventListener("change",sync)')&&dropdown.includes('el.dispatchEvent(new Event("change",{bubbles:true}))'));
assert.ok(dropdown.includes("preventScroll:true")&&!dropdown.includes("scrollIntoView"));
assert.ok(page.includes("listCustomerVehicleBrands()")&&dropdown.includes("getVehicleBrandLogo"));
assert.ok(css.includes("overscroll-behavior:contain"));
console.log("Customer Add Vehicle searchable floating fields source regression p// Execute the shared placement implementation with mocked viewport geometry.
const source=readFileSync(new URL("../lib/viewport-dropdown.ts",import.meta.url),"utf8");
const body=source.match(/export function measureViewportDropdown\([^]*?\n\}/)?.[0];
assert.ok(body);
const js=body.replace("export function","function").replace("anchor: Element","anchor").replace(": DropdownPosition","");
const run=(rect,viewport,height=800,width=1000,cap=300,min=0)=>new Function("window",js+"\nreturn measureViewportDropdown;")({innerHeight:height,innerWidth:width,visualViewport:viewport})({getBoundingClientRect:()=>rect},cap,min);
assert.deepEqual(run({top:100,bottom:140,left:40,width:220}),{top:145,left:40,width:220,maxHeight:300,upward:false});
assert.deepEqual(run({top:740,bottom:780,left:40,width:220}),{bottom:65,left:40,width:220,maxHeight:300,upward:true});
assert.equal(run({top:180,bottom:220,left:40,width:220},undefined,400).maxHeight,167);
assert.equal(run({top:230,bottom:270,left:40,width:220},undefined,400).upward,true);
assert.equal(run({top:300,bottom:340,left:40,width:220},{offsetTop:200,offsetLeft:0,height:300,width:1000}).maxHeight,147);
assert.equal(run({top:740,bottom:780,left:950,width:220},undefined,800,1000,240).left,772);
assert.equal(run({top:740,bottom:780,left:40,width:220},undefined,800,1000,240).maxHeight,240);
assert.equal(run({top:100,bottom:140,left:0,width:50},{offsetTop:100,offsetLeft:20,height:40,width:100},800,1000,300,200).maxHeight,0);
assert.ok(dropdown.includes("observeDropdownViewport(reposition)"));
assert.ok(source.includes('viewport?.addEventListener("resize", reposition)') && source.includes('viewport?.removeEventListener("scroll", reposition)'));
console.log("Shared customer dropdown viewport geometry regression passed");
