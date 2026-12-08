import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync('apps/mobile-app/components/customer-profile-settings.tsx', 'utf8');
const home = readFileSync('apps/mobile-app/app/customer/home.tsx', 'utf8');
const tabs = readFileSync('apps/mobile-app/components/ui.tsx', 'utf8');

assert.match(home, /<UniversalBottomTabs role="customer" pathname="\/customer\/home"/, 'Home provides the existing customer navigation');
const profile = readFileSync('apps/mobile-app/app/customer/profile.tsx', 'utf8');
const legacy = readFileSync('apps/mobile-app/app/customer/settings-app-info.tsx', 'utf8');
assert.match(profile, /<Screen title="Profile"[^>]*>[\s\S]*?<CustomerProfileSettings\s+renderAccountPrivacy=\{\(openFeedback\)\s*=>\s*\([\s\S]*?\)\}\s*\/>[\s\S]*?<\/Screen>/, 'Settings inside shared Profile scroll and navigation');
assert.doesNotMatch(profile, /router\.push\('\/customer\/settings-app-info'\)/, 'No separate settings menu');
assert.match(legacy, /<Redirect href="\/customer\/profile"\s*\/>/, 'Old settings links redirect to Profile');
assert.match(tabs, /<UniversalBottomTabs role=\{tabRole\} pathname=\{pathname\} bottomInset=\{insets.bottom\} customerContext=\{customerContext\}/, 'Profile uses shared account-aware navigation');
assert.doesNotMatch(page, /<UniversalBottomTabs|<SafeAreaView|<ScrollView/, 'Inline settings do not duplicate page shell');
const account = page.indexOf('renderAccountPrivacy(() => void openFeedback())');
const accountSection = profile.match(/<Section title="Account & Privacy"[^>]*>([\s\S]*?)<\/Section>/)?.[1] ?? '';
const privacy = accountSection.indexOf('label="Privacy & Legal Center"');
const feedback = accountSection.indexOf('label="Feedback" onPress={openFeedback}');
const deletion = accountSection.indexOf('label="Request account deletion"');
assert.ok(privacy >= 0 && privacy < feedback && feedback < deletion, 'Feedback follows Privacy and precedes deletion inside the same card');
assert.doesNotMatch(page, /<SectionLabel>ACCOUNT<\/SectionLabel>|<SettingsRow[^>]*title="Feedback"/, 'No separate Account section or duplicate Feedback');
const security = page.indexOf('<SectionLabel>Device Security</SectionLabel>');
const help = page.indexOf('<SectionLabel>Help &amp; Support</SectionLabel>');
const biometric = page.indexOf('title="Biometric re-entry"') >= 0 ? page.indexOf('title="Biometric re-entry"') : page.indexOf('accessibilityLabel="Biometric re-entry"');
const pattern = page.indexOf('Set Pattern Lock');
assert.ok(account >= 0 && account < security && security < biometric && biometric < pattern && pattern < help, 'Compact Settings keeps biometric and pattern together before help');
assert.ok(!page.includes('setSection('), 'Security remains visible directly without subpages');
assert.ok(!page.includes('title="Terms & Conditions"') && !page.includes('title="Privacy Policy"'), 'Previously removed legal entries remain absent');
assert.match(page, /onValueChange=\{\(value\) => void changeBiometricLock\(value\)\}/, 'Biometric toggle preserved');
assert.match(page, /onPress=\{\(\) => void checkForUpdate\(\)\}/, 'Manual OTA check preserved');
assert.match(tabs, /if \(keyboardVisible\) return null/, 'Shared tabs retain keyboard handling');
console.log('Customer Settings navy header and account-aware bottom navigation regression passed.');


const profileForSupport = readFileSync('apps/mobile-app/app/customer/profile.tsx', 'utf8');
const supportMenu = readFileSync('apps/mobile-app/components/customer-help-safety-menu.tsx', 'utf8');
assert.doesNotMatch(profileForSupport, /CustomerHelpSafetyMenu/, 'Profile must not duplicate Help & Support');
assert.match(page, /<CustomerHelpSafetyMenu showCustomerSupport=\{false\} profileTypography\s*\/>/, 'Settings hides only Customer Support');
for (const label of ['Customer Support', 'Help & FAQs', 'Report a Problem', 'Fraud Protection Centre']) assert.ok(supportMenu.includes(label), 'Preserve support action: ' + label);

assert.match(page, /<SectionLabel>Help &amp; Support<\/SectionLabel>\s*<CustomerHelpSafetyMenu showCustomerSupport=\{false\} profileTypography\s*\/>/, 'Single section heading precedes the three direct support rows');
assert.doesNotMatch(supportMenu, /setExpanded|styles\.heading|>Help & Support<|chevron-up/, 'No duplicate collapsible support heading');
assert.match(supportMenu, /visibleItems\.map\(\(item,index\)=>/, 'Visible support actions are directly available');
assert.match(supportMenu, /name=\{item.icon\} size=\{23\} color=\{roleTheme.customer.accent\}/, 'Support glyphs match account row size and color');
assert.match(supportMenu, /icon:\{width:40,height:40,borderRadius:12,alignItems:'center',justifyContent:'center',backgroundColor:'#F1EDFF'\}/, 'Support icons reuse the account lavender tile dimensions and color');
assert.match(page, /rowIcon: \{ width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1EDFF' \}/, 'Account and device security tile reference remains unchanged');
for (const route of ['/customer/support','/customer/help-faqs','/customer/raise-support-ticket','/customer/fraud-protection']) assert.ok(supportMenu.includes(route),'Preserve support destination: '+route);

assert.doesNotMatch(page, /APP INFORMATION|<InfoRow\b/, 'App information card is removed');
assert.match(supportMenu, /showCustomerSupport = true/, 'Other consumers retain support by default');
assert.match(supportMenu, /showCustomerSupport \? items : items\.filter\(item => item\.title !== 'Customer Support'\)/, 'Only Customer Support is filtered');
assert.match(page, /details: \{[^\n]*appVersion, runtimeVersion/, 'Feedback keeps version metadata');

const typography = readFileSync('apps/mobile-app/lib/customer-profile-typography.ts', 'utf8');
assert.match(typography, /customerProfileSectionTypography = \{\s*color: palette\.navy,\s*fontSize: 14,\s*fontWeight: Platform\.OS === 'ios' \? '500' : '900'/, 'Canonical Account heading typography');
assert.match(typography, /customerProfileRowTypography = \{\s*color: palette\.ink,\s*fontSize: 11\.8,\s*fontWeight: Platform\.OS === 'ios' \? '400' : '700'/, 'Canonical Account row typography');
assert.match(profile, /sectionTitle: \{ \.\.\.customerProfileSectionTypography \}/, 'Account heading uses canonical type');
assert.match(profile, /rowLabel: \{ flex: 1, \.\.\.customerProfileRowTypography \}/, 'Account row uses canonical type');
assert.match(page, /sectionLabel: \{[^}]*\.\.\.customerProfileSectionTypography/, 'Settings headings match Account');
assert.match(page, /rowTitle: \{ \.\.\.customerProfileRowTypography \}/, 'Device rows match Account');
assert.match(page, /updateTitle: \{ flex: 1, \.\.\.customerProfileRowTypography \}/, 'Update row matches Account');
assert.match(supportMenu, /profileTypography = false/, 'Other Help menu consumers keep existing typography');
assert.match(supportMenu, /styles\.label, profileTypography && customerProfileRowTypography/, 'Profile Help labels match Account');
assert.match(page, /signOutText: \{ \.\.\.customerProfileRowTypography, color: '#C43838' \}/, 'Sign-out keeps destructive color with matching type');
