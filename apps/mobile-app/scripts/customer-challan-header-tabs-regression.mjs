import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../app/customer/e-challan.tsx', import.meta.url), 'utf8');
const tabs = readFileSync(new URL('../components/ui.tsx', import.meta.url), 'utf8');
assert.match(page, /<StatusBar style="light" backgroundColor=\{palette\.navy\} \/>/, 'Challan status bar uses the navy header treatment');
assert.match(page, /header: \{ height: 62, paddingHorizontal: 10, backgroundColor: palette\.navy/, 'Challan header is navy');
assert.match(page, /<BrandLogo width=\{142\} inverse \/>/, 'Challan logo remains legible in white on navy');
assert.match(page, /name="chevron-left" size=\{24\} color="#FFFFFF"/, 'Back arrow is white');
assert.match(page, /accessibilityLabel="Back"[^\n]*onPress=\{goBack\}/, 'Back action stays accessible');
assert.match(page, /\{isSignedIn \? <UniversalBottomTabs role="customer" pathname=\{pathname\} bottomInset=\{0\} inFlow \/> : null\}/, 'Only signed-in customers get shared tabs');
assert.match(page, /<SafeAreaView style=\{styles\.safe\} edges=\{\['top', 'bottom'\]\}>/, 'Safe areas preserved');
assert.match(page, /content: \{ flex: 1, backgroundColor: '#F4FAFF' \}/, 'Quote form stays on original light surface');
assert.match(page, /<ScrollView contentContainerStyle=\{styles\.body\}/, 'Challan form remains scrollable');
assert.match(tabs, /if \(keyboardVisible\) return null;/, 'Tabs hide while keyboard is visible');
assert.match(tabs, /bottomTabsInFlow: \{ position: 'relative', flexShrink: 0 \}/, 'Tabs do not obscure submit button');
assert.match(page, /router\.replace\(isSignedIn \? '\/customer\/home' : source === 'guest_signup' \? '\/signup' : '\/login'\)/, 'Guest and customer back routes are unchanged');
for (const value of ['requestGuestEnquiryOtp', 'verifyGuestEnquiryOtp', 'submitGuestServiceEnquiry', 'submitCustomerServiceEnquiry', 'consentAccepted', 'challanNo', 'Get Challan Assistance']) {
  assert.ok(page.includes(value), value + ' remains in challan flow');
}
console.log('Customer Pay Challan navy header, bottom navigation and guest-flow contracts passed.');
