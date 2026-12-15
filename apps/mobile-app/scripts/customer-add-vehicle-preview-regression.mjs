import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const page = read('../app/customer/add-vehicle.tsx');
const artwork = read('../components/customer-vehicle-preview-artwork.tsx');
const api = read('../../web-portal/app/api/customer/vehicle-image-preview/route.ts');
assert.match(page, /<CustomerVehiclePreviewArtwork account=\{selectedCustomerId\} make=\{make\} model=\{model\} year=\{year\} vehicleType=\{vehicleType\}/);
assert.match(page, /vehicleHero: \{[^\n]*flexDirection: 'row', alignItems: 'flex-start'/);
assert.match(page, /onFetch=\{\(\) => void fetchRcDetails\(\)\}/);
assert.match(page, /onPress=\{save\}/);
assert.match(page, /onPress=\{cancel\}/);
assert.match(page, /Alert.alert\('Discard vehicle details\?'/);
assert.match(page, /setModel\(cleanProviderModel\(details.model, details.manufacturer\)\)/);
assert.match(artwork, /key=\{key\}/);
assert.match(artwork, /getCurrentSession\(\)/);
assert.match(artwork, /Authorization: 'Bearer ' \+ token/);
assert.match(artwork, /clearTimeout\(timer\)/);
assert.match(artwork, /onError=\{fail\}/);
assert.match(artwork, /attempt <= 2/);
assert.match(artwork, /supabase\.auth\.onAuthStateChange/);
assert.match(artwork, /data\.subscription\.unsubscribe\(\)/);
assert.match(artwork, /clearTimeout\(retryTimer\.current\)/);
assert.match(artwork, /latestToken\.current !== token/);
assert.match(artwork, /const showFallback = !loaded \|\| !useRemote/);
assert.match(artwork, /\{showFallback \? <CustomerVehicleFallbackArtwork vehicle=\{fallbackVehicle\}/);
assert.match(page, /logo=\{getVehicleBrandLogoSource\(make\)\}/);
assert.match(page, /logo=\{getInsurerLogoSource\(selectedInsurer\?\.name\)\}/);
assert.match(page, /logo \? <Image source=\{logo\}[^\n]*: <MaterialCommunityIcons/);
assert.match(page, /enabled=\{showVehiclePreview\}/);
assert.match(page, /rcLookupState !== 'loading' && \(!lastFetchedRc \|\| lastFetchedRc === normalizedRc\)/);
assert.match(api, /get_accessible_customer_contexts/);
assert.match(api, /row.customer_id === account/);
assert.match(api, /auth.profile.role !== "customer"/);
assert.match(api, /private, no-store/);
assert.doesNotMatch(artwork, /registrationNumber|vehicleNo/);
console.log('Customer Add Vehicle preview and UI contracts passed.');

const selector = read('../components/anchored-search-select.tsx');
assert.match(page, /keyboardLayout=\{activeSelector \? 'stable' : 'aware'\} topSpacing="customer-register"/, "Add Vehicle keeps layout stable while a dropdown is open");
assert.doesNotMatch(page, />MY VEHICLES<\/Text>/);
assert.match(page, /heroArtwork: \{ flex: 1.08, minWidth: 0, alignItems: 'center'/);
assert.match(page, /compactHeroHeight = Math\.min\(130, Math\.max\(100, Math\.round\(\(windowWidth - 28\) \* 0\.32\)\)\)/);
assert.match(page, /modelHeroHeight = Math\.min\(220, Math\.max\(180, Math\.round\(\(windowWidth - 28\) \* 0\.54\)\)\)/);
assert.match(page, /<Text accessibilityRole="header" style=\{styles\.compactTitle\}>Add Vehicle<\/Text>/);
assert.match(page, /compactTitle: \{[^\n]*fontSize: 18, lineHeight: 22/);
assert.match(page, /modalSub: \{[^\n]*fontSize: 10, lineHeight: 14/);
assert.match(page, /vehicleHero: \{[^\n]*width: '100%'/);
assert.match(page, /vehicleHero: \{[^\n]*backgroundColor: 'transparent'/);
assert.match(page, /vehicleHero: \{[^\n]*paddingTop: 0, paddingBottom: 0, marginBottom: 0/);
assert.match(page, /modelOnlyPreview = Boolean\(lastFetchedRc \|\| \(make.trim\(\) && model.trim\(\)\) \|\| rcLookupState === 'loading'\)/);
assert.match(page, /modelOnly=\{modelOnlyPreview\} loading=\{rcLookupState === 'loading'\}/);
assert.match(artwork, /props.modelOnly === true, props.loading === true/);
assert.match(artwork, /showLoading \? <View/);
assert.match(page, /selectedLogo=\{getVehicleBrandLogoSource\(selectedMake\)\}/);
assert.match(page, /selectedLogo=\{getInsurerLogoSource\(selectedInsurer\?\.name\)\}/);
assert.match(page, /logo: getVehicleBrandLogoSource\(manufacturer\)/);
assert.match(page, /logo: getInsurerLogoSource\(company.name\)/);
assert.match(selector, /selectedLogo\?: ImageSourcePropType \| null/);
assert.match(selector, /selectedLogo \? <Image source=\{selectedLogo\}/);
assert.match(page, /if \(locked\) \{[\s\S]*?••••/);
console.log('Add Vehicle compact banner, model-only preview and optional selector logo contracts passed.');

// Keyboard should close only for successful (including previously fetched) RC lookups.
assert.match(page, /import \{[^\n]*\bKeyboard\b[^\n]*\} from 'react-native'/);
assert.match(page, /if \(lastFetchedRc === normalized && rcLookupState === 'success'\) \{\s*Keyboard\.dismiss\(\);\s*return;\s*\}/);
assert.match(page, /setLastFetchedRc\(normalized\);\s*setRcLookupState\('success'\);\s*Keyboard\.dismiss\(\);/);
const fetchRc = page.slice(page.indexOf('async function fetchRcDetails()'), page.indexOf('function cancel()'));
assert.equal((fetchRc.match(/Keyboard\.dismiss\(\)/g) ?? []).length, 2);
assert.doesNotMatch(fetchRc.slice(fetchRc.indexOf('} catch (error)')), /Keyboard\.dismiss\(\)/);
console.log('Customer Add Vehicle RC success keyboard dismissal regression passed.');

const screen = read('../components/ui.tsx');
assert.match(page, /<Text accessibilityRole="header" style=\{styles\.compactTitle\}>Add Vehicle<\/Text>/);
assert.match(screen, /hasPinnedCustomerTitle = customerHeader && showProfile/);
assert.ok(screen.includes('top: insets.top + 58'));
assert.match(screen, /styles.pinnedCustomerTitleText/);
assert.ok(screen.includes('hasPinnedCustomerTitle && { paddingTop: insets.top + 58 + 52 }'));
assert.ok(screen.includes("whiteContent: { backgroundColor: '#FFFFFF' }"));
const activeScreen = read('../components/customer-aware-ui.tsx');
assert.match(page, /<Screen[^>]*>\s*<View style=\{styles\.stickyPageHeading\}>[\s\S]*?<\/View>[\s\S]*?<View style=\{styles\.vehicleHero\}>/, 'Only heading is first fixed child; artwork follows in scrolling body');
assert.match(page, /heroArtwork: \{[^\n]*backgroundColor: 'transparent'/);
assert.match(page, /stickyPageHeading: \{[^\n]*backgroundColor: 'transparent'/);
assert.match(activeScreen, /let stickyCount = 1;/);
assert.match(activeScreen, /sticky\.push\(body\.shift\(\)!\)/);
assert.match(activeScreen, /<ScrollView[\s\S]*?split\.body/);
assert.match(page, /<View style=\{styles.formCard\}>/);
assert.doesNotMatch(page, /<Card style=\{styles.formCard\}>/);

/* Dynamic frame is based on actual image success, not RC status alone. */
assert.match(page, /frameHeights=\{\{ compact: compactHeroHeight, model: modelHeroHeight \}\}/);
assert.match(page, /<View pointerEvents="none" style=\{styles.heroArtwork\}>/);
assert.match(artwork, /if \(!frameHeights\) return content/);
assert.match(artwork, /height: frameHeight/);
assert.match(artwork, /props.account, props.make.trim\(\), props.model.trim\(\), props.year, props.vehicleType, props.enabled !== false/);
assert.match(artwork, /setLoaded\(false\)/);
assert.match(artwork, /onLoad=\{\(\) => \{ if \(latestToken.current === token && activeAttempt.current === attempt && retryTimer.current === null\) setLoaded\(true\)/);
const expression = artwork.match(/const frameHeight = ([^;]+);/);
assert.ok(expression);
const resolveFrame = new Function('loaded', 'useRemote', 'frameHeights', 'return ' + expression[1]);
for (const [loaded, remote, expected] of [[false,false,120],[false,true,120],[true,false,120],[true,true,200]]) {
  assert.equal(resolveFrame(loaded, remote, {compact:120,model:200}), expected);
}
for (const width of [320, 375, 390, 430, 768]) {
  const compact = Math.min(130, Math.max(100, Math.round((width - 28) * .32)));
  const model = Math.min(220, Math.max(180, Math.round((width - 28) * .54)));
  assert.ok(compact >= 100 && compact <= 130 && model >= 180 && model <= 220 && model > compact);
}
console.log('Add Vehicle compact default and loaded-model height states passed.');

// RC input lives once in the scrolling hero, top-right of the artwork.
const hero = page.slice(page.indexOf('<View style={styles.vehicleHero}>'), page.indexOf('<View style={styles.formCard}>'));
assert.match(hero, /CustomerVehiclePreviewArtwork[\s\S]*?styles.heroRcControls[\s\S]*?<RcLookupField/);
assert.equal((page.match(/<RcLookupField /g) ?? []).length, 1);
assert.match(page, /heroRcControls: \{[^\n]*alignSelf: 'flex-start'/);
assert.match(page, /rcRow: \{ flexDirection: 'column'/);
const rcField = page.slice(page.indexOf('function RcLookupField('), page.indexOf('\nfunction ', page.indexOf('function RcLookupField(') + 10));
assert.match(rcField, />RC Number<\/Text>/);
assert.match(rcField, /accessibilityLabel="RC Number"/);
assert.doesNotMatch(rcField, /card-text-outline|database-search-outline/);
assert.match(rcField, /fetched \? 'Fetched' : 'Fetch'/);
assert.match(rcField, /disabled=\{disabled\} onPress=\{onFetch\}/);
assert.match(page, /rcFetchButton: \{[^\n]*backgroundColor: '#12805C'/);
console.log('Customer Add Vehicle top-right RC hero contract passed.');

// Missing, loading, exhausted retry and disabled/stale previews must not go blank.
const fallbackExpression = artwork.match(/const showFallback = ([^;]+);/);
assert.ok(fallbackExpression);
const fallbackVisible = new Function('loaded', 'useRemote', 'return ' + fallbackExpression[1]);
for (const [loaded, remote, expected] of [[false,false,true],[false,true,true],[true,false,true],[true,true,false]]) assert.equal(fallbackVisible(loaded, remote), expected);
assert.match(artwork, /make: enabled \? make : '', model: enabled \? model : ''/);
console.log('Add Vehicle always-visible fallback and stale-identity guard passed.');
