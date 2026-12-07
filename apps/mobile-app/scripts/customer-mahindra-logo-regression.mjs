import fs from 'node:fs';

const catalog = fs.readFileSync(new URL('../lib/catalog-logos.ts', import.meta.url), 'utf8');
const addPolicy = fs.readFileSync(new URL('../app/customer/add-policy.tsx', import.meta.url), 'utf8');
const asset = fs.readFileSync(new URL('../assets/catalog/vehicle-brands/mahindra.png', import.meta.url));
const partnerAsset = fs.readFileSync(new URL('../../partner-app/assets/catalog/vehicle-brands/mahindra.png', import.meta.url));
const policies = fs.readFileSync(new URL('../app/customer/policies.tsx', import.meta.url), 'utf8');

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

for (const alias of ['mahindra', 'mahindraandmahindra', 'mahindraandmahindralimited', 'mahindramahindra']) {
  assert(
    catalog.includes(`${alias}: 'mahindra'`),
    `Missing Mahindra alias mapping: ${alias}`,
  );
}

assert(
  catalog.includes("mahindra: '/assets/vehicle-brands/mahindra.svg'"),
  'Mahindra aliases must resolve to the existing master SVG path.',
);
assert(
  policies.includes("getVehicleBrandSvgAssetPath(vehicle?.make)"),
  'Customer Policies must resolve SVG vehicle-brand assets.',
);
assert(
  policies.includes('<SvgUri'),
  'Customer Policies must render SVG manufacturer logos natively.',
);

assert(asset.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])), 'Bundled Mahindra image must be a PNG.');
assert(asset.equals(partnerAsset), 'Customer Mahindra logo must reuse the existing Partner artwork.');
const nativeMap = catalog.slice(catalog.indexOf('const vehicleBrandLogos:'), catalog.indexOf('const vehicleBrandAliases:'));
assert(nativeMap.includes("mahindra: require('../assets/catalog/vehicle-brands/mahindra.png')"), 'Native logo lookup must contain Mahindra, not only its aliases and SVG.');
assert(addPolicy.includes('logo: getVehicleBrandLogoSource(vehicle.make)'), 'Vehicle dropdown must use the shared native resolver.');
console.log('Customer Mahindra native logo and SVG alias regression checks passed.');
