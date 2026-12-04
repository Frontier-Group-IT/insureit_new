import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync('apps/mobile-app/app/customer/settings-app-info.tsx', 'utf8');
const home = readFileSync('apps/mobile-app/app/customer/home.tsx', 'utf8');
const shared = readFileSync('apps/mobile-app/components/customer-aware-ui.tsx', 'utf8');
const babel = readFileSync('apps/mobile-app/babel.config.js', 'utf8');

assert.match(page, /import \{ Screen \} from '@\/components\/ui'/, 'Settings should use the shared customer Screen');
assert.match(babel, /customer-aware-ui/, 'Shared Screen must resolve to the customer-aware component');
assert.match(page, /<Screen title="Settings & app info" showTitleHeader=\{false\}>/, 'Reuse the branded header and bottom tabs of Vehicle Details');
assert.match(shared, /<BrandLogo width=\{132\} inverse \/>/, 'Shared header displays white logo');
assert.match(shared, /<NotificationBell color="#FFFFFF" \/>/, 'Shared header shows notification bell');
assert.match(shared, /<CustomerAccountSwitcherButton initial=\{profileInitial\} \/>/, 'Shared header shows account avatar');
assert.match(shared, /<BaseUniversalBottomTabs/, 'Shared customer screen owns the bottom navigation');
assert.match(shared, /customerContext=\{customerContext\}/, 'Shared bottom nav preserves account context');
assert.match(home, /<UniversalBottomTabs role="customer"/, 'Home and Settings use the same navigation');
assert.doesNotMatch(page, /<UniversalBottomTabs|<SafeAreaView|<ScrollView/, 'Avoid competing duplicated navigation and nested scrolling');
assert.match(page, /onValueChange=\{\(value\) => void changeBiometricLock\(value\)\}/, 'Biometric toggle preserved');
assert.match(page, /onPress=\{\(\) => void checkForUpdate\(\)\}/, 'Manual OTA check preserved');
console.log('Customer Settings shared branded header and bottom navigation regression passed.');
