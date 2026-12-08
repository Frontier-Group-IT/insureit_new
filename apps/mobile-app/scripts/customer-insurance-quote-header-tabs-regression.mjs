import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync('apps/mobile-app/app/customer/insurance-quote.tsx', 'utf8');
const tabs = readFileSync('apps/mobile-app/components/ui.tsx', 'utf8');
assert.match(page, /<StatusBar style="light" backgroundColor=\{palette\.navy\} \/>/, 'Quote status bar uses the navy header treatment');
assert.match(page, /header: \{ height: 62, paddingHorizontal: 10, backgroundColor: palette\.navy/, 'Quote header is navy');
assert.match(page, /<BrandLogo width=\{142\} inverse \/>/, 'Quote logo remains legible in white on navy');
assert.match(page, /name="chevron-left" size=\{24\} color="#FFFFFF"/, 'Back arrow is white on navy');
assert.match(page, /accessibilityLabel="Back"[^\n]*onPress=\{goBack\}/, 'Back action stays accessible');
assert.match(page, /\{isSignedIn \? <UniversalBottomTabs role="customer" pathname=\{pathname\} bottomInset=\{0\} inFlow \/> : null\}/, 'Authenticated Customer gets the original five-tab navigator only');
assert.match(page, /<SafeAreaView style=\{styles\.safe\} edges=\{\['top', 'bottom'\]\}>/, 'Safe-area insets are retained for iOS and Android');
assert.match(page, /content: \{ flex: 1, backgroundColor: '#F4FAFF' \}/, 'Form stays light beneath dark header');
assert.match(page, /<ScrollView contentContainerStyle=\{styles\.body\}/, 'Quote form remains independently scrollable');
assert.match(tabs, /if \(keyboardVisible\) return null;/, 'Shared tabs hide when keyboard opens');
assert.match(tabs, /bottomTabsInFlow: \{ position: 'relative', flexShrink: 0 \}/, 'Tabs occupy space instead of covering the quote submit button');
assert.match(page, /router\.replace\(isSignedIn \? '\/customer\/home' : source === 'guest_signup' \? '\/signup' : '\/login'\)/, 'Guest and signed-in back routes remain unchanged');
for (const required of ['requestGuestEnquiryOtp', 'verifyGuestEnquiryOtp', 'submitGuestServiceEnquiry', 'submitCustomerServiceEnquiry', 'consentAccepted', 'Get Quote']) {
  assert.ok(page.includes(required), required + ' remains in the quote flow');
}
console.log('Customer Get Insurance Quote header, bottom navigation and guest-flow regression passed.');
