import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(path, 'utf8');
const route = read('apps/web-portal/app/api/partner/vehicle-image/route.ts');
const artwork = read('apps/partner-app/components/partner-vehicle-artwork.tsx');
for (const name of ['partner_app_current_identity', 'partner_app_effective_permissions', 'partner_app_customer_detail', 'partner_app_policy_detail', 'partner_app_claim_detail', 'partner_app_customer_in_scope']) assert.ok(route.includes(name), name);
assert.ok(route.indexOf('createSupabaseAdminClient();') > route.indexOf('data !== true'), 'All scope checks precede admin access');
assert.ok(route.includes('data?.vehicle?.id !== vehicleId'));
assert.ok(route.includes('v.vehicle_id === vehicleId'));
assert.ok(route.includes('query.eq("customer_id", customerId)'));
assert.ok(route.includes('private, no-store') && route.includes('loadVehicleImageCatalog') && route.includes('resolveFamilyArtwork'));
assert.ok(route.includes('fit === "hero" ? 900 : 240'));
assert.ok(artwork.includes('credential?.key === key') && artwork.includes('cacheScopeKey') && artwork.includes('Authorization:') && artwork.includes('resizeMode="contain"'));
for (const [path, kind] of [['customer/[id].tsx','customer'],['policy/[id].tsx','policy'],['claim/[id].tsx','claim'],['claim/select-vehicle.tsx','selector']]) assert.ok(read('apps/partner-app/app/'+path).includes('kind="'+kind+'"'), path);
console.log('Partner vehicle artwork scope and placement contracts passed.');

for (const path of ['customer/[id].tsx', 'policy/[id].tsx', 'claim/[id].tsx']) {
  const screen = read('apps/partner-app/app/' + path);
  assert.ok(screen.includes('<PartnerVehicleArtwork'), 'Vehicle image retained: ' + path);
  assert.ok(!screen.includes('getPartnerManufacturerLogoSource'), 'No separate manufacturer logo: ' + path);
}
assert.ok(read('apps/partner-app/app/policy/[id].tsx').includes('source={PartnerAssets.products.commercialInsurance}'), 'Non-motor icon retained');
