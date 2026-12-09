import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../app/customer/add-vehicle.tsx', import.meta.url), 'utf8');
const shared = readFileSync(new URL('../components/ui.tsx', import.meta.url), 'utf8');

// The title is outside the ScrollView and is below the fixed navy brand row.
assert.ok(page.includes('whiteContentBackground pinnedCustomerTitle="Add Vehicle"'));
assert.ok(!page.includes('fixedContentHeader={'));
assert.ok(shared.includes('hasPinnedCustomerTitle = customerHeader && showProfile'));
assert.ok(shared.includes('top: insets.top + 58'));
assert.ok(shared.includes("position: 'absolute', left: 0, right: 0, zIndex: 21"));
assert.ok(shared.includes('styles.pinnedCustomerTitleText'));
assert.ok(shared.includes('{pinnedCustomerTitle}</Text>'));
assert.ok(shared.includes('hasPinnedCustomerTitle && { paddingTop: insets.top + 58 + 52 }'));
assert.ok(shared.includes('nestedScrollEnabled'));

// The hero and form share the one screen-owned scroll container. A passive View
// replaces the form-wide Pressable to avoid capturing drag gestures.
assert.ok(shared.includes('<ScrollView'));
assert.ok(shared.includes('{children}'));
assert.ok(page.includes('<View style={styles.vehicleHero}>'));
assert.ok(page.includes('<CustomerVehiclePreviewArtwork'));
assert.ok(page.includes('<View style={styles.formCard}>'));
assert.ok(!page.includes('<Card style={styles.formCard}>'));
assert.ok(page.includes('backgroundColor: \'#FFFFFF\''));
assert.ok(page.includes('enabled={showVehiclePreview}'));
assert.ok(page.includes('modelOnly={modelOnlyPreview}'));
assert.ok(shared.includes('<UniversalBottomTabs role={tabRole}'));

console.log('Customer Add Vehicle pinned heading, scrollable image and passive form: PASS');
