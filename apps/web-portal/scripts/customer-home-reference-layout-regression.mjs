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
