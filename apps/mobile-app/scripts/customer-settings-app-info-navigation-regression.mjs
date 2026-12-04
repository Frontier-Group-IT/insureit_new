import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync('apps/mobile-app/app/customer/settings-app-info.tsx', 'utf8');
const home = readFileSync('apps/mobile-app/app/customer/home.tsx', 'utf8');
const tabs = readFileSync('apps/mobile-app/components/ui.tsx', 'utf8');

assert.match(home, /<UniversalBottomTabs role="customer" pathname="\/customer\/home"/, 'Home provides the existing customer navigation');
assert.match(page, /import \{ UniversalBottomTabs \} from '@\/components\/ui'/, 'Settings must reuse the existing bottom tabs');
assert.match(page, /getSelectedCustomerContext\(\)/, 'Respect selected group/account context');
assert.match(page, /<UniversalBottomTabs role="customer" pathname="\/customer\/settings-app-info" bottomInset=\{insets.bottom\} customerContext=\{selectedContext\} \/>/, 'Settings tabs must use actual pathname, account and safe area');
assert.match(page, /\{contextReady \? <UniversalBottomTabs/, 'Do not show wrong navigation during context loading');
assert.match(page, /<SafeAreaView style=\{styles.safeArea\} edges=\{\['top'\]\}>\s*<View style=\{styles.header\}>/, 'Header stays fixed outside scrolling content');
assert.match(page, /<ScrollView style=\{styles.scroll\}/, 'Content scrolls independently of header and tabs');
assert.match(page, /backgroundColor: palette.navy/, 'Header uses the same navy token as Home');
assert.match(page, /name="arrow-left" size=\{24\} color="#FFFFFF"/, 'Back button remains visible in navy header');
assert.match(page, /name="cog-outline" size=\{24\} color="#FFFFFF"/, 'Settings icon is white');
assert.match(page, /title: \{ marginTop: 2, color: '#FFFFFF'/, 'Title is white');
assert.ok(page.includes("onPress={() => section === 'main' ? router.back() : setSection('main')}"), 'Back returns to main Settings from subsections and exits main Settings');
assert.match(page, /onValueChange=\{\(value\) => void changeBiometricLock\(value\)\}/, 'Biometric toggle preserved');
assert.match(page, /onPress=\{\(\) => void checkForUpdate\(\)\}/, 'Manual OTA check preserved');
assert.match(tabs, /if \(keyboardVisible\) return null/, 'Shared tabs retain keyboard handling');
console.log('Customer Settings navy header and account-aware bottom navigation regression passed.');
