import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";

const root = process.cwd();
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");
const page = read("app/customer/(protected)/exchange/page.tsx");
const loader = read("lib/customer-web-phase3-data.ts");
const globalError = read("app/error.tsx");

assert.match(page, /await resolveCustomerWebScope\(params\.account\);/, "Customer authorization must remain outside recovery");
assert.match(page, /try\s*\{\s*rows\s*=\s*await loadCustomerExchangeFeed/, "Marketplace failures must be handled locally");
assert.match(page, /catch\s*\(error\)\s*\{\s*feedUnavailable\s*=\s*true/, "Failed feeds must set recovery state");
assert.match(page, /feedUnavailable\s*\?/, "Exchange must render a specific recovery state");
assert.match(page, /<form action="\/customer\/exchange" method="get"[^>]*>/, "Retry must make a full new request on repeated attempts");
assert.match(page, /name="account" value=\{accountId\}/, "Retry must preserve authorized customer account");
assert.match(page, /name="q" value=\{query\}/, "Retry must preserve query filter");
assert.match(page, /name="category" value=\{category\}/, "Retry must preserve category filter");
assert.match(page, /tabHref\("buy"\)/, "Customer Exchange must expose the Buy workspace");
assert.match(page, /tabHref\("sell"\)/, "Customer Exchange must expose the Sell workspace");
assert.match(page, /tabHref\("activity"\)/, "Customer Exchange must expose the Activity workspace");
assert.match(page, /loadCustomerExchangeSellableVehicles/, "Sell workspace must use the customer-scoped Exchange backend");
assert.match(page, /loadCustomerExchangeActivity/, "Activity workspace must use the customer-scoped Exchange backend");
assert.match(loader, /exchangeClient\.rpc\("exchange_marketplace_feed"/, "Exchange must preserve the existing feed RPC");
assert.match(loader, /exchangeClient\.rpc\("exchange_my_sellable_vehicles"/, "Web Exchange Sell must use the same sellable-vehicle RPC as the app");
assert.match(loader, /exchangeClient\.rpc\("exchange_my_activity"/, "Web Exchange Activity must use the same activity RPC as the app");
assert.match(loader, /catch\s*\{[\s\S]*return null;/, "Media signing failure must not hide valid Exchange listings");
assert.match(globalError, /onClick=\{reset\}/, "Existing generic reset must not be removed");
assert.match(globalError, /window\.location\.reload\(\)/, "Existing generic full reload must not be removed");
assert.doesNotMatch(page, /createSupabaseAdminClient|SUPABASE_SERVICE_ROLE_KEY/, "Never bypass Customer authorization");
const sell = read("components/customer-portal/customer-exchange-sell-workspace.tsx");
const artwork = read("components/customer-portal/customer-vehicle-artwork.tsx");
const imageRoute = read("app/api/customer/vehicle-image/route.ts");
assert.match(sell, /<CustomerVehicleArtwork accountId=\{accountId\} vehicleId=\{vehicle\.vehicle_id\}/, "Sell cards must use customer-scoped model artwork");
assert.ok(sell.includes('fallback={<img src={customerExchangeVehicleArt(vehicle.vehicle_type, vehicle.vehicle_category)}'), "Missing model artwork retains category illustration");
assert.ok(sell.includes('model={name + " reference image"}'), "Reference artwork must not be represented as seller photography");
assert.ok(artwork.includes('onError={()=>setFailed(src)}'), "Unavailable artwork must show the fallback");
assert.ok(imageRoute.includes('.eq("customer_id",accountId).eq("id",vehicleId)'), "Artwork lookup must remain scoped to the authorized account and vehicle");
assert.ok(imageRoute.includes("await resolveCustomerWebScope(accountId)") && imageRoute.includes("row.customer_id===accountId"), "Both browser and native paths must verify account membership before reading vehicles");
assert.ok(imageRoute.indexOf("row.customer_id===accountId") < imageRoute.indexOf('await loadVehicleImageCatalog()'), "Native authorization must precede privileged artwork lookup");
assert.ok(imageRoute.includes("resolveFamilyArtwork(vehicle.model"), "Reuse existing model-family resolution");
console.log("Customer Exchange recovery and model artwork regression passed.");

// Uniform responsive Sell card artwork, without cropping or stretching the vehicle.
assert.ok(sell.includes("aspect-video w-full shrink-0"), "Every Sell image uses the same full-width 16:9 frame");
assert.equal((sell.match(/block h-full w-full object-contain/g)||[]).length,2,"Model and fallback artwork share the same uncropped dimensions");
assert.ok(!sell.includes("h-[88px]")&&!sell.includes("object-cover"),"Do not restore small thumbnails or crop vehicles");
assert.ok(sell.includes("auto-rows-fr grid-cols-1 items-stretch"),"Cards retain equal row heights");
assert.equal((sell.match(/mt-auto flex min-h-8/g)||[]).length,2,"Both selling actions align to the card bottom");
assert.ok(sell.includes("absolute right-2 top-2"),"Status stays top right");

assert.ok(artwork.includes("FittedVehicleArtwork"),"All scoped model artwork uses the shared fitted renderer");
