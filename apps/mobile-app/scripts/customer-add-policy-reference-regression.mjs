import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const s = readFileSync(new URL('../app/customer/add-policy.tsx', import.meta.url), 'utf8');
assert.match(s, /selectedVehicle \? <CustomerVehicleArtwork vehicle=\{selectedVehicle\} fitHero/);
assert.match(s, /defaultPolicyVehicle = require\('\.\.\/\.\.\/assets\/vehicles\/pcp-car.webp'\)/);
assert.match(s, /setSelectedVehicleId\(vehicle.id\)/);
assert.match(s, /setSelectedVehicleId\(routeVehicle.id\)/);
assert.doesNotMatch(s, /Keep your vehicle insured and secure/);
assert.ok(!s.includes('function FormSection'));
assert.match(s, /Policy Validity/);
assert.match(s, /Upload Policy Copy/);
assert.match(s, /policyActionRow: \{ flexDirection: 'row'/);
assert.match(s, /cancelPolicyButton: \{ flex: 1, minHeight: 46/);
assert.match(s, /savePolicyButton: \{ flex: 1, minHeight: 46, borderRadius: 12, backgroundColor: '#071D49'/);
assert.match(s, /accessibilityLabel="Cancel"[\s\S]*?disabled=\{saving\} onPress=\{cancel\}/);
assert.match(s, /accessibilityLabel="Save Policy"[\s\S]*?disabled=\{saving\} onPress=\{save\}/);
assert.match(s, /Alert.alert\('Discard policy details\?'/);
assert.match(s, /router.canGoBack\(\)\) router.back\(\)/);
assert.doesNotMatch(s, /LinearGradient|#C51629/);
assert.match(s, /onPress=\{save\}/);
assert.match(s, /create_customer_external_policy/);
assert.match(s, /blockedVehicleIds.has\(selectedVehicleId\)/);
assert.match(s, /setEndDate\(defaultPolicyEndDate\(value\)\)/);
assert.match(s, /MAX_POLICY_COPY_SIZE_BYTES = 5 \* 1024 \* 1024/);
assert.match(s, /uploadPolicyCopy\(target.customer_id, createdPolicy.id/);
assert.match(s, /hideLeadingIcon/);
assert.equal((s.match(/>₹<\/Text>/g)||[]).length, 1);
console.log('Customer Add Policy reference and dynamic artwork contracts passed.');

const selector = readFileSync(new URL('../components/anchored-search-select.tsx', import.meta.url), 'utf8');
const wrapper = readFileSync(new URL('../components/customer-aware-ui.tsx', import.meta.url), 'utf8');
const config = readFileSync(new URL('../tsconfig.json', import.meta.url), 'utf8');

// Real Customer Screens are routed to customer-aware-ui, not the base ui.tsx.
assert.match(config, /"\.\/components\/customer-aware-ui"/);
assert.match(s, /pinnedCustomerTitle="Add Policy"/);
assert.match(wrapper, /addPolicyPage && pinnedCustomerTitle/);
assert.match(wrapper, /styles?=\{localStyles\.addPolicyPinnedHeading\}/);
assert.match(wrapper, /normalizedPath === '\/customer\/add-policy' \|\| normalizedPath === '\/customer\/fraud-protection'\) stickyCount = 0/);
assert.match(wrapper, /addPolicyPage && localStyles\.addPolicyScrollBody/);
assert.match(s, /policyHero: \{[^\n]*backgroundColor: '#FFFFFF'/);
assert.match(s, /heroArtworkWrap: \{ width: '100%', alignItems: 'center'/);
assert.match(s, /policyHero: \{[^\n]*paddingVertical: 0, marginBottom: 0/);
assert.doesNotMatch(s, /heroSubtitle|heroGlow|heroWave|heroShield/);
assert.match(s, /selectedVehicle \? <CustomerVehicleArtwork vehicle=\{selectedVehicle\} fitHero/);
assert.match(s, /<View style=\{styles\.policyHero\}>[\s\S]*?<View style=\{styles\.formCard\}>/);
console.log('Add Policy fixed heading and scrollable centered artwork contracts passed.');

// All three selectors render their choices in a modal, never expanding the form.
assert.match(s, /getVehicleBrandLogoSource\(selectedVehicle\?\.make\)/);
assert.match(s, /getInsurerLogoSource\(selectedInsurer\?\.name\)/);
assert.match(s, /selectedMeta=\{selectedInsurer\?\.branch_name/);
assert.match(s, /disabled: protection.get\(vehicle.id\)\?\.blocking/);
assert.match(s, /!protection.get\(vehicle.id\)\?\.blocking/);
assert.equal((s.match(/\n\s+fixedInput\n/g)||[]).length, 3);
assert.equal((s.match(/\n\s+inlineInput\n/g)||[]).length, 0);
assert.match(s, /function PolicyTypeDropdown\([\s\S]*?<AnchoredSearchSelect/);
assert.match(s, /options=\{options\.filter\(type =>/);
assert.match(s, /onSelect=\{option => \{ setQuery\(''\); onSelect\(option\.id\); \}\}/);
assert.match(s, /vehicleOpen \|\| insurerOpen \|\| policyTypeOpen \? "stable" : "aware"/);
assert.match(selector, /!inline && !scrollAnchored && \(!fixedInput \|\| open\) \? <Modal/, 'Add Policy retains its existing modal path');
assert.match(selector, /const scrollAnchored = keyboardAwareOverlay && !inline && !floatingBelowField/, 'Legacy keyboard-aware selectors retain their in-form dropdown');
assert.match(selector, /const menuTop = \(fixedInput \|\| anchorSearchAtField\) \? fixedTop/);
assert.match(selector, /fixedBottom - fixedTop - 8/);
assert.match(selector, /disabled=\{option.disabled\}/);
assert.match(wrapper, /const stablePolicySelector = addPolicyPage && keyboardLayout === 'stable'/);
assert.match(wrapper, /Platform\.OS === 'ios' && !stableSelector \? 'padding'/);
assert.ok(wrapper.includes('automaticallyAdjustKeyboardInsets={!stableSelector}'));
assert.match(s, /setInsurerOpen\(false\); setPolicyTypeOpen\(false\); setVehicleOpen/);
assert.match(s, /setVehicleOpen\(false\); setPolicyTypeOpen\(false\); setInsurerOpen/);
assert.match(s, /<View style=\{styles\.validityCard\}>/);
console.log('Add Policy vehicle, insurer and policy type floating modal selector contracts passed.');
assert.match(s, /setVehicleOpen\(false\); setInsurerOpen\(false\); setPolicyTypeOpen\(\(value\) => !value\)/);
console.log('Add Policy dropdowns are mutually exclusive.');

// Add Policy overlays remain at the measured field coordinates, without reflow.
assert.equal((s.match(/\n\s+anchorSearchAtField\n/g) || []).length, 3);
assert.match(selector, /presentationStyle=\{anchorSearchAtField \? 'overFullScreen' : undefined\}/);
assert.match(selector, /anchorAtFieldMenu: \{ borderWidth: 1/);
assert.match(selector, /const fixedTop = Math.max\(0, anchor.y\)/);
assert.match(s, /heroArtwork: \{ width: '100%', height: '100%' \}/);
assert.doesNotMatch(s, /heroArtwork: \{[^\n]*transform/);
// Both date fields share the same centered, transparent calendar instead of a full screen.
assert.match(s, /<PremiumDateField label="Start date \*"/);
assert.match(s, /<PremiumDateField label="End date \*"/);
assert.match(s, /<Modal visible=\{Boolean\(target\)\} transparent animationType="fade" presentationStyle="overFullScreen"/);
assert.match(s, /compactCalendarBackdrop: \{ flex: 1/);
assert.match(s, /onSelect\(formatIsoDate\(day.date\)\)/);
assert.match(s, /setEndDate\(defaultPolicyEndDate\(value\)\)/);
assert.doesNotMatch(s, /presentationStyle="fullScreen"|calendarScreen: /);
console.log('Add Policy fixed-position dropdown, compact date modal and enlarged artwork contracts passed.');

const artwork = readFileSync(new URL('../components/customer-vehicle-artwork.tsx', import.meta.url), 'utf8');
assert.match(s, /compactHeroHeight = Math\.min\(130, Math\.max\(100, Math\.round\(\(windowWidth - 28\) \* 0\.32\)\)\)/);
assert.match(s, /modelHeroHeight = Math\.min\(220, Math\.max\(180, Math\.round\(\(windowWidth - 28\) \* 0\.54\)\)\)/);
assert.match(s, /frameHeights=\{\{ compact: compactHeroHeight, model: modelHeroHeight \}\}/);
assert.match(s, /source=\{defaultPolicyVehicle\} style=\{\[styles.heroArtwork, \{ height: compactHeroHeight \}\]\}/);
assert.match(artwork, /if \(!frameHeights\) return artwork/);
assert.match(artwork, /key=\{key\}/);
assert.match(artwork, /setLoaded\(false\)/);
assert.match(artwork, /onLoad=\{\(\) => \{ if \(useRemote && latestToken.current === token\) setLoaded\(true\)/);
assert.match(artwork, /height: frameHeight/);
const expression = artwork.match(/const frameHeight = ([^;]+);/);
assert.ok(expression);
const resolveFrame = new Function('loaded', 'useRemote', 'frameHeights', 'return ' + expression[1]);
for (const [loaded, remote, expected] of [[false,false,120],[false,true,120],[true,false,120],[true,true,200]]) {
  assert.equal(resolveFrame(loaded, remote, {compact:120,model:200}), expected);
}
console.log('Add Policy compact default, loading, failure and loaded-model frame states passed.');
