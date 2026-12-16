import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const active = read('components/customer-aware-ui.tsx');
const base = read('components/ui.tsx');
const babel = read('babel.config.js');
const tsconfig = JSON.parse(read('tsconfig.json'));

assert.deepEqual(tsconfig.compilerOptions.paths['@/components/ui'], ['./components/customer-aware-ui']);
assert.ok(babel.includes("'^@/components/ui$': './components/customer-aware-ui'"));
assert.ok(active.includes('const fixedTopPadding = insets.top + (connectedVehicleHero || legalDocumentPage ? 58 : topPaddingFor(topSpacing));'));
assert.ok(active.includes('{ paddingTop: fixedTopPadding }'));
assert.match(base, /customerFixedBrandRow: \{ height: 58,/);

// Exercise the real wrapper's spacing function rather than only its base-component counterpart.
const body = active.match(/function topPaddingFor\(spacing: ScreenProps\['topSpacing'\]\) \{([\s\S]*?)\n\}/);
assert.ok(body, 'Effective spacing function is required');
const resolveSpacing = new Function('spacing', body[1]);
assert.equal(resolveSpacing('customer-register') - 58, 8);
assert.equal(resolveSpacing('default'), 90);
assert.equal(resolveSpacing('compact'), 82);
assert.equal(resolveSpacing('tight'), 76);
assert.equal(resolveSpacing('legacy'), 112);
for (const route of ['policies', 'vehicles', 'claims']) {
  const screen = read('app/customer/' + route + '.tsx');
  assert.ok(screen.includes("from '@/components/ui'"), route + ' must use the effective wrapper');
  assert.equal((screen.match(/topSpacing="customer-register"/g) || []).length, 1, route + ' must opt in exactly once');
}
console.log('Effective Customer register header gap is 8 dp on all three opted-in routes.');

const profile = read('app/customer/profile.tsx');
assert.match(profile, /<Screen title="Profile" showTitleHeader=\{false\} topSpacing="customer-register">/);
assert.match(profile, /hero: \{ minHeight: 122,[^}]*backgroundColor: 'transparent'/);
assert.match(profile, /customerName: \{ color: palette.navy/);
assert.match(profile, /customerId: \{ color: palette.slate/);
assert.match(profile, /avatarStage: \{ width: 118, height: 118/);
assert.match(profile, /verifiedText: \{ color: '#08734E'/);
assert.match(profile, /pendingVerificationText: \{ color: '#875B0E'/);
for (const variant of ['motor-policy', 'life-health-policy', 'policy']) {
  const screen = read('components/customer-' + variant + '-detail-screen.tsx');
  assert.ok(screen.includes("from '@/components/ui'"), variant + ' must use effective wrapper');
  assert.equal((screen.match(/topSpacing="customer-register"/g) || []).length, 1, variant + ' must opt in once');
}
console.log('Profile and all three policy detail variants use compact customer header spacing.');

assert.match(profile, /pageHeading: \{ marginTop: 0, marginBottom: 0,/);
assert.match(profile, /hero: \{ minHeight: 122,[^}]*paddingTop: 0, paddingBottom: 4, backgroundColor: 'transparent'/);
assert.ok(active.includes("const profilePage = normalizeCustomerListPath(pathname) === '/customer/profile';"));
assert.ok(active.includes("if (pathname === '/customer/group/profile') return '/customer/profile';"));
assert.ok(active.includes('{!vehicleDetailPage && !profilePage && !whiteRegisterPage ? <>'));
assert.ok(active.includes('profilePage && localStyles.profileFixedPageArea'));
assert.ok(active.includes('profilePage && localStyles.profileScrollBody'));
assert.match(active, /profileFixedPageArea: \{ paddingBottom: 2 \}/);
assert.match(active, /profileScrollBody: \{ paddingTop: 2 \}/);
console.log('Profile-only flat background and compact identity spacing verified.');

// The KYC status badge belongs to the sticky heading, not the identity body.
const heading = profile.match(/<View style=\{styles\.pageHeading\}>([\s\S]*?)\n      <\/View>/);
assert.ok(heading, 'Profile heading is required');
assert.ok(heading[1].includes('styles.verified'));
assert.ok(heading[1].includes('KYC under review'));
assert.equal((profile.match(/<View style=\{\[styles\.verified, !kycCompleted && styles\.pendingVerification\]\}>/g) || []).length, 1);
assert.match(profile, /verified: \{ alignSelf: 'center', flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: 99/);
console.log('Single KYC status badge aligned in Profile heading.');

const empty = read('components/customer-register-empty-state.tsx');
for (const route of ['policies','vehicles','claims']) {
  const source = read('app/customer/' + route + '.tsx');
  assert.match(source, new RegExp(route + '\\.length === 0 \\? <CustomerRegisterEmptyState kind="' + route + '"'));
  assert.match(source, /No matching /, 'Filtered no-results state remains separate');
}
assert.match(active, /fullRegisterEmpty && localStyles\.fullRegisterEmptyBody/);
assert.match(active, /inFlow=\{addVehiclePage \|\| fullRegisterEmpty\}/);
assert.match(active, /fullRegisterEmptyBody: \{ flexGrow: 1, paddingHorizontal: 0, paddingTop: 0, paddingBottom: 0 \}/);
assert.match(empty, /flex: 1, justifyContent: 'center', alignItems: 'center'/);
assert.doesNotMatch(empty, /Add Policy|Add Vehicle/);
assert.match(empty, /kind === 'claims' && onStartClaim/);
for (const kind of ['policies','vehicles','claims']) assert.ok(empty.includes("require('../assets/register-empty-" + kind + ".png')"));
assert.match(empty, /resizeMode="contain"/);
console.log('Full-height customer register empty states, no duplicate CTAs, and existing filtered results verified.');

assert.ok(active.includes("const whiteRegisterPage = ['/customer/policies', '/customer/vehicles', '/customer/claims'].includes(pathname)"));
assert.equal((active.match(/\(vehicleDetailPage \|\| addPolicyPage \|\| whiteRegisterPage \|\| profilePage\) && localStyles\.whiteSurface/g) || []).length, 3);
assert.ok(active.includes('localStyles.stickyStack, (vehicleDetailPage || whiteRegisterPage || profilePage) && localStyles.whiteSurface'));
assert.match(empty, /section: \{[^\n]*backgroundColor: '#FFFFFF'/);
assert.doesNotMatch(empty, /waveTop|waveBottom|#EEF7FF/);
console.log('White register backgrounds and decoration removal verified.');

// Vehicle search must remain a direct pinned child even when the register is empty.
const vehicles = read('app/customer/vehicles.tsx');
assert.match(vehicles, /<\/Pressable>\s*<\/View>\s*<View style=\{styles\.filterPanel\}>/);
assert.doesNotMatch(vehicles, /\{vehicles\.length\s*\?\s*\(\s*<View style=\{styles\.filterPanel\}>/);
assert.match(vehicles, /<\/View>\s*\{vehicles\.length === 0 \? <CustomerRegisterEmptyState kind="vehicles"/);
assert.match(active, /normalizedPath === '\/customer\/vehicles'\) stickyCount = 2/);
console.log('Vehicle search remains pinned with zero or populated records.');
