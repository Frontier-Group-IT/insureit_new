import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(path, 'utf8');
const shared = read('apps/mobile-app/components/customer-vehicle-artwork.tsx');
const home = read('apps/mobile-app/app/customer/home.tsx');
const vehicles = read('apps/mobile-app/app/customer/vehicles.tsx');
const detail = read('apps/mobile-app/app/customer/vehicle-detail.tsx');
const api = read('apps/web-portal/app/api/customer/vehicle-image/route.ts');
const web = read('apps/web-portal/components/customer-portal/customer-vehicle-artwork.tsx');
const webFitted = read('apps/web-portal/components/customer-portal/fitted-vehicle-artwork.tsx');
const operations = read('apps/web-portal/components/operations-vehicle-artwork.tsx');

assert.match(shared, /fitHero \? '&fit=hero' : '&fit=thumb'/, 'Mobile thumbnail artwork must request safely fitted images');
assert.match(shared, /resizeMode="contain"/, 'Vehicle artwork must preserve aspect ratio');
assert.match(shared, /if \(useRemote\) setFailed\(key\)/, 'Failed remote artwork must restore the bundled fallback');
assert.match(shared, /getCurrentSession\(\)/, 'Authenticated vehicle image fetching retained');
assert.match(home, /<CustomerVehicleArtwork vehicle=\{vehicle\} style=\{\{ width: 108, height: 76 \}\} \/>/, 'Home uses larger fitted vehicle thumbnails');
assert.match(home, /<CustomerVehicleArtwork vehicle=\{vehicles\[0\]\} style=\{styles.fleetImageHero\} \/>/, 'Single vehicle fleet summary uses fitted artwork');
assert.match(vehicles, /<CustomerVehicleArtwork vehicle=\{vehicle\} fallback=\{vehicleImage\} style=\{styles.truckImage\} \/>/, 'Vehicle Register uses fitted artwork');
assert.match(detail, /<CustomerVehicleArtwork vehicle=\{vehicle\} fallback=\{vehicleImage\} fitHero style=\{styles.vehicleImage\} \/>/, 'Detail page keeps full-resolution fitted hero');
assert.match(api, /params.get\("fit"\)==="hero"\|\|params.get\("fit"\)==="thumb"/, 'Image endpoint safely fits thumbnails and hero images');
assert.match(api, /vehicleArtworkBounds\(/, 'Fitting must derive bounds from original artwork');
assert.match(api, /if\(bounds\)/, 'Uncertain bounds preserve uncropped source');
assert.match(api, /authorization!==null/, 'Image API keeps existing authorization checks');
assert.match(web, /<FittedVehicleArtwork src=\{src\}/, 'Customer web portal continues to fit artwork');
assert.match(webFitted, /vehicleArtworkBounds/, 'Web fitting continues to use shared conservative bounds');
assert.match(operations, /<FittedVehicleArtwork src=\{url\}/, 'Operations tables retain safe image fitting');
console.log('Vehicle-aware auto fit contracts passed across Customer App and web/Operations portals.');
