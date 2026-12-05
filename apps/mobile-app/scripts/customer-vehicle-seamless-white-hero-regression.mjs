import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const vehicle = readFileSync('apps/mobile-app/app/customer/vehicle-detail.tsx', 'utf8');
const screen = readFileSync('apps/mobile-app/components/ui.tsx', 'utf8');
const activeScreen = readFileSync('apps/mobile-app/components/customer-aware-ui.tsx', 'utf8');
const babel = readFileSync('apps/mobile-app/babel.config.js', 'utf8');
const artwork = readFileSync('apps/mobile-app/components/customer-vehicle-artwork.tsx', 'utf8');

assert.match(vehicle, /showTitleHeader=\{false\} connectCustomerHeader/, 'Hero must start directly below existing fixed customer header');
assert.match(screen, /connectedVehicleHero = connectCustomerHeader && customerHeader && !showTitleHeader/, 'Shared screen must enable connected hero spacing');
assert.match(screen, /profileTopPadding = insets.top \+ \(connectedVehicleHero \? 58/, 'Connected hero starts immediately after 58px header, without extra top spacing');
assert.match(babel, /customer-aware-ui/, 'Mobile bundler must route Screen through actual customer-aware implementation');
assert.match(activeScreen, /connectCustomerHeader = false/, 'Shared customer screen must accept explicit opt-in');
assert.match(activeScreen, /pathname === '\/customer\/vehicle-detail' && connectCustomerHeader && !showTitleHeader/, 'Only Vehicle Details may connect its hero directly to the header');
assert.match(activeScreen, /fixedTopPadding = insets.top \+ \(connectedVehicleHero \? 58 : topPaddingFor\(topSpacing\)\)/, 'Actual iOS customer wrapper must eliminate the extra 32-point gap');
assert.match(activeScreen, /customerFixedBrandRow/, 'Branded header remains unchanged');
assert.match(activeScreen, /<BaseUniversalBottomTabs/, 'Bottom navigation remains unchanged');

assert.match(vehicle, /heroCard: \{ marginTop: 0, marginHorizontal: -14, overflow: 'hidden', borderRadius: 0, marginBottom: 10, backgroundColor: '#FFFFFF' \}/, 'Full-width hero must be white with no separate card container');
assert.match(vehicle, /vehicleNo: \{ flexShrink: 1, color: palette.navy/, 'Registration remains readable on white');
assert.match(vehicle, /vehiclePolicyHelper: \{ color: '#617086'/, 'Make and model use legible dark text');
assert.match(vehicle, /vehicleImageShell: \{ width: '100%', alignItems: 'center', justifyContent: 'center' \}/, 'Image area has no background, border, or rounding');
assert.match(vehicle, /<CustomerVehicleArtwork vehicle=\{vehicle\} fallback=\{vehicleImage\} fitHero style=\{styles.vehicleImage\} \/>/, 'Preserve exact model artwork, aspect fitting, and size');
assert.match(artwork, /resizeMode="contain"/, 'Vehicle image remains fully visible without cropping');
assert.match(vehicle, /compactPolicyAction: \{ minHeight: 30, borderRadius: 10, borderWidth: 1, borderColor: '#CDD8E8'/, 'White Add policy action retains contrast');
assert.match(vehicle, /<Card accessibilityRole="button" onPress=\{\(\) => setAlertsExpanded/, 'Alerts and dues behavior untouched');
assert.match(vehicle, /<Card style=\{styles.detailSection\}>/, 'Vehicle detail card untouched');
assert.match(vehicle, /<Screen[^>]*connectCustomerHeader>\s*<View style=\{styles\.heroTop\}>/, 'Only identity row is the first fixed child');
assert.match(vehicle, /<\/View>\s*<View style=\{styles\.heroCard\}>\s*<View style=\{\[styles\.vehicleImageShell/, 'Image is a separate scrolling child');
assert.match(vehicle, /detailSection: \{ backgroundColor: '#FFFFFF'/, 'Vehicle details card is white');
assert.match(activeScreen, /vehicleDetailPage = pathname === '\/customer\/vehicle-detail'/, 'White background is route scoped');
assert.match(activeScreen, /vehicleDetailPage && localStyles\.whiteSurface/, 'Vehicle detail uses white surfaces');
assert.match(activeScreen, /whiteSurface: \{ backgroundColor: '#FFFFFF' \}/);
assert.match(activeScreen, /!vehicleDetailPage \? <>/, 'Decorative tinted backdrops excluded on this route');
assert.match(activeScreen, /let stickyCount = 1;/, 'Vehicle detail keeps only its first child sticky');
console.log('Customer vehicle seamless white hero source regression passed.');
