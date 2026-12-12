import fs from "node:fs";
import assert from "node:assert/strict";
const home=fs.readFileSync("app/customer/(protected)/home/page.tsx","utf8");
for(const snippet of [
  "resolveCustomerWebScope(params.account)",
  "loadCustomerWebVehicles(account.id)",
  "loadCustomerWebPolicies(account.id)",
  "loadCustomerClaimListContext(account.id)",
  "CustomerAccountTabs accounts={accounts}",
  "uncoveredVehicles.slice(0, 3)",
  "duePolicies.slice(0, 2)",
  "attentionCount===0",
  "Needs Your Attention",
  "/customer/support",
  "/customer/insurance-quote",
  "/customer/renewals",
  "/customer/exchange",
  "/customer/vehicles/",
  "/customer/policies/",
]) assert.ok(home.includes(snippet), `Customer Home regression: missing ${snippet}`);
assert.ok(home.includes('Good morning, {account.contact_name?.split(" ")[0] || "Customer"}!'), "Personalized greeting remains at the top of Customer Home");
assert.match(home, /<h1 className="text-\[clamp\(24px,2\.5vw,34px\)\] font-bold/, "Reference hero retains responsive personalized greeting");
assert.doesNotMatch(home, /customer-modern-hero|customer-home-hero-image|customer-modern-hero-orb/, "Customer Home must not render the old banner, picture, or gradient overlays");
assert.doesNotMatch(home, /Every vehicle\. Every policy\. Every journey/, "Remove the redundant hero subtitle");
assert.ok(home.indexOf("Good morning,") < home.indexOf('aria-label="Customer quick actions"'), "Greeting stays above Quick Actions");
for (const label of ["My Vehicles","My Policies","My Claims","Needs Your Attention"]) assert.ok(home.includes(label), `Reference section missing: ${label}`);
assert.ok(home.includes("url(/assets/customerdash.jpeg)") && home.includes("bg-cover bg-center bg-no-repeat") && home.includes("min-h-[142px]"), "Welcome hero uses supplied full-width responsive background at existing height");
assert.ok(!home.includes("my-vehicles-reference.png") && !home.includes("#A8EAF1"), "Previous hero artwork is removed");
assert.ok(fs.existsSync("public/assets/customerdash.jpeg"), "Welcome hero background asset exists");
assert.ok(!home.includes("Vehicles added") && !home.includes("Active claims"), "Approved removal of summary cards");
assert.ok(home.includes("loadCustomerHomeArtwork(vehicles.slice(0, 3))") && home.includes("artwork[vehicle.id]"), "Home uses uploaded artwork for scoped vehicles");
assert.ok(home.includes("aria-label=\"Quick actions\"") && home.includes("{attentionCount} items"), "Compact quick actions and attention count retained");
assert.ok(!home.includes("Your next steps"), "Removed Customer Home shortcut card must stay absent: Your next steps");
assert.ok(!home.includes("Everyday services"), "Removed Customer Home shortcut card must stay absent: Everyday services");
assert.ok(!home.includes("Claims progress"), "Removed Customer Home shortcut card must stay absent: Claims progress");
assert.ok(!home.includes("const kpis ="), "Old redundant KPI row should be removed");
assert.ok(!home.includes("label: \"WhatsApp\""), "Do not advertise a WhatsApp action that only opens Support");
assert.ok(!home.includes("label: \"Call\""), "Do not advertise a Call action that only opens Support");
assert.ok(!home.includes("createSupabaseAdminClient"), "No service-role bypass allowed");
console.log("Customer action-first Home regression passed");

assert.ok(home.includes("getStaticInsurerLogo(policy.insurer_name)")&&!home.includes("customerHomeInsurerName"),"Policy rows use logos, not visible insurer names");
assert.ok(home.includes("grid items-stretch gap-4 xl:grid-cols-")&&home.includes('panel+" flex-1"'),"Vehicle and attention sections stretch equally");
assert.ok(home.includes("flex min-h-[190px] flex-1 flex-col items-center justify-center"),"Empty claims fills and centers in the available space using the approved violet card");

const attentionCss=fs.readFileSync("app/customer/(protected)/home/customer-home-attention.css","utf8");
const fitted=fs.readFileSync("components/customer-portal/fitted-vehicle-artwork.tsx","utf8");
assert.ok(home.includes("relative flex h-[130px] w-full min-w-0 items-center justify-center overflow-hidden"),"Vehicle artwork fills the approved vertical image card");
assert.ok(home.includes("absolute right-2 top-2 z-10"),"Vehicle insurance status is overlaid inside the image top-right");
assert.ok(home.includes('className="h-full w-full min-h-0 min-w-0 object-contain"'),"Fitted image remains contained within the vertical artwork region");
assert.equal((fitted.match(/maxWidth:"100%",maxHeight:"100%"/g)||[]).length,2);
assert.ok(home.includes('attentionCount>0?" customer-home-attention-active":""'));
assert.ok(home.includes('attentionCount>0?"customer-home-attention-bell"'));
assert.ok(attentionCss.includes("3s")&&attentionCss.includes("prefers-reduced-motion: reduce"));

// Dark theme Home is scoped and should keep insurer logos visible without changing assets.
const darkStyles=fs.readFileSync("app/customer/(protected)/home/customer-home-attention.css","utf8");
for(const marker of ["customer-home-panel","customer-home-quick","customer-home-quick-link","customer-home-vehicle-card","customer-home-vehicle-art","customer-home-vehicle-details","customer-home-alert-row","customer-home-list-row","customer-home-claim-empty"]){
 assert.ok(home.includes(marker),marker+" markup");
 assert.ok(darkStyles.includes(marker),marker+" styling");
}
assert.ok(darkStyles.includes('.customer-compact[data-customer-theme="dark"] [data-customer-home]'),"No global light-theme overrides");
assert.ok(darkStyles.includes('var(--customer-dark-muted)')&&darkStyles.includes('var(--customer-dark-text)'),"Readable text");
assert.ok(darkStyles.includes('background:#ffffff !important;'),"Logo chip stays white");

// Welcome hero adapts to dark mode; E-Challan retains its separate light artwork.
assert.match(darkStyles, /\[data-customer-theme="dark"\] \[data-customer-home\] \.customer-motion-home-hero h1\s*\{\s*color:var\(--customer-dark-text\) !important;/);
assert.match(darkStyles, /\[data-customer-theme="dark"\] \[data-customer-home\] \.customer-motion-home-hero p\s*\{\s*color:var\(--customer-dark-muted\) !important;/);
const themeCss=fs.readFileSync("app/customer/(protected)/customer-theme.css","utf8");
const challan=fs.readFileSync("app/customer/(protected)/e-challan/page.tsx","utf8");
assert.ok(challan.includes("customer-echallan-hero"),"E-Challan fixed-artwork scope");
for (const [selector,color] of [["h1","#1C244A"],["h1 span","#7540D9"],["p","#505777"]]) {
  assert.ok(themeCss.includes('.customer-compact[data-customer-theme="dark"] .customer-echallan-hero '+selector+' {\n  color:'+color+' !important;'),"E-Challan contrast: "+selector);
}

assert.match(darkStyles, /background-image:linear-gradient\(90deg,[^\n]+url\(\/assets\/customerdash\.jpeg\) !important;/, "Dark welcome artwork retains vehicles under navy gradient");
assert.match(darkStyles, /\.customer-motion-home-hero > div\[aria-hidden="true"\]\s*\{\s*background:none !important;/, "Dark welcome disables white overlay");
assert.ok(themeCss.includes('.customer-motion-home-hero h1 { color:var(--customer-dark-text) !important; }') && themeCss.includes('.customer-motion-home-hero p { color:var(--customer-dark-muted) !important; }'),"Global dark theme must agree with the welcome banner");

// Quick actions: artwork directly on the card, with no separate icon backing.
const quickSection = home.split('<section data-experience-widget="quick"')[1].split("</nav>")[0];
assert.equal((quickSection.match(/art:"[^"]+\.png"/g)||[]).length, 7, "All seven artwork actions retained");
assert.doesNotMatch(quickSection, /tone:|backgroundColor:tone/);
assert.match(quickSection, /customer-home-action-art relative grid h-12 w-12 shrink-0 place-items-center bg-transparent/);
assert.match(quickSection, /width=\{44\} height=\{44\}/);
assert.match(quickSection, /customer-home-renewal-count/);
assert.match(quickSection, /hover:bg-\[#EAF3FF\]/);
assert.match(darkStyles, /\.customer-home-art-action > \.customer-home-action-art\s*\{\s*background:transparent !important;\s*box-shadow:none;/);
assert.doesNotMatch(darkStyles, /\.customer-home-quick-link > span:first-child \{background:/);
