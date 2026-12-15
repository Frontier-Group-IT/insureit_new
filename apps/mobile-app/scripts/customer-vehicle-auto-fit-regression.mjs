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
assert.match(shared, /attempt >= 2/, 'Remote image retries must be bounded');
assert.match(shared, /category === 'tractor' \|\| category === 'neutral' \|\| !fallback \? <CustomerVehicleFallbackArtwork/, 'Failed remote artwork restores correct category fallback ahead of legacy caller artwork');
assert.match(shared, /setAttempt\(0\)/, 'New authentication token resets image attempts');
assert.match(shared, /latestToken\.current !== token/, 'Stale auth request callbacks are ignored');
assert.match(shared, /clearTimeout\(timer\.current\)/, 'Pending retry is cancelled on unmount or token change');
assert.match(shared, /getCurrentSession\(\)/, 'Authenticated vehicle image fetching retained');
assert.match(home, /<CustomerVehicleArtwork vehicle=\{vehicle\} style=\{\{ width: 108, height: 76 \}\} \/>/, 'Home uses larger fitted vehicle thumbnails');
const fleetSnapshot = home.slice(home.indexOf('function FleetSnapshot('), home.indexOf('function FleetCoverageRing('));
assert.match(fleetSnapshot, /<Image source=\{fleetSketch\} style=\{styles\.fleetImageHero\} resizeMode="contain" \/>/, 'Fleet Summary always uses the bundled placeholder');
assert.doesNotMatch(fleetSnapshot, /CustomerVehicleArtwork|vehicles\.length\s*===\s*1/, 'Fleet Summary artwork must not depend on a single vehicle');
assert.match(fleetSnapshot, /\{vehicles\.length\}/, 'Fleet count remains dynamic');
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

const marquee = home.slice(home.indexOf('function LegacyVehicleMarquee('), home.indexOf('function IOSVehicleMarquee('));
assert.match(marquee, /<ScrollView[\s\S]*horizontal[\s\S]*nestedScrollEnabled/);
assert.match(marquee, /onScrollBeginDrag=/);
assert.match(marquee, /onScrollEndDrag=/);
assert.match(marquee, /onMomentumScrollBegin=/);
assert.match(marquee, /onMomentumScrollEnd=/);
assert.match(marquee, /onTouchCancel=/);
assert.match(marquee, /Date.now\(\) \+ 3000/);
assert.match(marquee, /!touching.current && !dragging.current && !momentum.current/);
assert.match(marquee, /!looping \|\| !focused \|\| !foreground/);
assert.match(marquee, /!reducedMotion/);
assert.match(marquee, /cancelAnimationFrame\(frame\)/);
assert.match(marquee, /\[0, 1, 2\].map/);
assert.match(home, /vehicles=\{vehicles.slice\(0, 6\)\}/);
assert.ok(!marquee.includes('<Animated.View'));
console.log('Customer Home native manual and idle vehicle carousel contracts passed.');

assert.match(marquee, /elapsed \* 28 \/ 1000/, 'Legacy Android and other platforms retain 28 logical pixels per second');

// Temporary iOS touch recovery: native manual scroll remains available, but
// automatic frame-driven commands are prohibited until physical touch UAT passes.
const ios = home.slice(home.indexOf('function IOSVehicleMarquee('));
assert.match(home, /Platform.OS === 'ios' \? <IOSVehicleMarquee/);
assert.match(ios, /<ScrollView\s+horizontal/);
assert.match(ios, /directionalLockEnabled/);
assert.match(ios, /vehicles\.map\(vehicle => renderCard\(vehicle, vehicle\.id\)\)/);
assert.doesNotMatch(ios, /scrollTo\(|useFrameCallback|requestAnimationFrame|Reanimated/);
console.log('iOS native manual carousel touch-recovery contracts passed.');

const classifierBody = shared.slice(shared.indexOf('  const type =', shared.indexOf('export function customerVehicleArtworkCategory')), shared.indexOf('\n}', shared.indexOf('export function customerVehicleArtworkCategory')));
const classify = new Function('vehicle', classifierBody);
for (const [vehicle, expected] of [
 [{make:'TAFE', model:'7250', vehicle_type:'MISD'}, 'tractor'],
 [{make:'Massey Ferguson', model:'241', vehicle_type:'MISD'}, 'tractor'],
 [{make:'Swaraj', model:'744', vehicle_type:'CPM'}, 'tractor'],
 [{make:'Mahindra', model:'575 DI', vehicle_type:'MISD'}, 'tractor'],
 [{make:'Mahindra', model:'Bolero', vehicle_type:'PCP'}, 'car'],
 [{make:'JCB', model:'3DX', vehicle_type:'MISD'}, 'construction'],
 [{make:'Tata', model:'tractor truck', vehicle_type:'GCV'}, 'truck'],
 [{make:'Unknown', model:'Unknown', vehicle_type:'MISD'}, 'neutral'],
 [{make:'Suzuki', model:'Access 125', vehicle_type:'TWP'}, 'bike'],
 [{vehicle_type:'PCV'}, 'bus'], [{}, 'car']
]) assert.equal(classify(vehicle), expected, JSON.stringify(vehicle));
assert.match(shared, /<SvgXml xml=\{category === 'tractor' \? tractorArtwork : neutralArtwork\}/);
console.log('Customer tractor, construction and neutral fallback classification passed.');
