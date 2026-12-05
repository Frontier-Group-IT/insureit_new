import fs from "node:fs";
import assert from "node:assert/strict";

const source = fs.readFileSync(new URL("../app/customer/(protected)/home/page.tsx", import.meta.url), "utf8");
assert(source.includes('resolveCustomerWebScope(params.account)'), "Customer account scope must be preserved");
assert(source.includes('loadCustomerWebVehicles(account.id)'), "Use real scoped vehicles");
assert(source.includes('loadCustomerWebPolicies(account.id)'), "Use real scoped policies");
assert(source.includes('loadCustomerClaimListContext(account.id)'), "Use real scoped claims");
assert(source.includes('loadCustomerHomeArtwork(vehicles.slice(0, 3))'), "Keep existing model-based artwork");
assert(source.includes('customer-motion-vehicle-card group flex min-w-0 flex-col'), "Vehicle cards must be vertical");
assert(source.includes('absolute right-2 top-2 z-10'), "Insurance badge must overlay the image top-right");
assert(source.includes('coveredIds.has(vehicle.id)?"✓ Insured":"Not insured"'), "Status must reflect active-policy coverage");
assert(source.includes('data-experience-widget="policies"') && source.includes('data-experience-widget="claims"'), "Use actual policy and claim panels");
assert(source.includes('data-experience-widget="quote"') && source.includes('pathname:"/customer/insurance-quote"'), "Third card must link to customer quote");
assert(source.includes('lg:grid-cols-3'), "Bottom panels form three columns on desktop");
assert(!source.includes("ChevronRight"), "Remove homepage arrow icons");
assert(!source.includes("Ready to list"), "Do not substitute listing readiness for insurance status");
assert(source.includes('currentPolicies = policies.filter'), "Do not invent insurance status");
console.log("Customer Home reference card layout: passed");

// The approved Customer Home cleanup removes only the visual search button, not the Ctrl+K keyboard shortcut.
const attentionCss = fs.readFileSync(new URL("../app/customer/(protected)/home/customer-home-attention.css", import.meta.url),"utf8");
const experienceTools = fs.readFileSync(new URL("../components/customer-portal/customer-experience.tsx", import.meta.url),"utf8");
assert(!source.includes("<CustomerHomePreferences"), "Do not render Customize dashboard at the bottom of Home");
assert(source.includes("<CustomerHomeInsights"), "Keep existing Insurance insights functionality");
assert(source.includes("rounded-xl bg-white p-4 text-center"), "Claims empty state uses a pure white background");
assert(!source.includes("rounded-xl bg-[#F4F1FF]"), "Remove old purple claims background");
assert(attentionCss.includes("background: #ffffff;") && attentionCss.includes("border-color: #e0edf3;"), "Attention panel uses white and neutral border even with active alerts");
assert(attentionCss.includes(".customer-home-attention-bell"), "Preserve attention indicator styling");
assert(!experienceTools.includes('aria-label="Search customer portal"'), "Remove the global header Search button");
assert(experienceTools.includes('e.key.toLowerCase()==="k"'), "Preserve Ctrl+K record search shortcut");
assert(experienceTools.includes('>Fullscreen</button>') || experienceTools.includes(':"Fullscreen"'), "Preserve Fullscreen action");
console.log("Customer Home white panels, hidden customization and search control regressions passed.");

assert(attentionCss.includes("@media (prefers-reduced-motion: no-preference)"), "New Home motion respects reduced motion");
for (const animation of ["home-banner-enter","home-rise","home-light-sweep","home-art-enter","home-badge-enter","home-alert-pulse","home-quote-float"]) {
  assert(attentionCss.includes("@keyframes "+animation), "Missing Home animation: "+animation);
}
assert(attentionCss.includes("@media (hover: hover) and (pointer: fine)"), "Hover motion is restricted to suitable pointers");
assert(attentionCss.includes("home-alert-pulse 2s ease-out 3"), "Alert pulse is finite");
assert(attentionCss.includes("animation-iteration-count: 2"), "Bell motion stops automatically");
assert(attentionCss.includes("home-quote-float 4s ease-in-out 1"), "Quote artwork motion is finite");
console.log("Customer Home premium motion contracts passed.");
