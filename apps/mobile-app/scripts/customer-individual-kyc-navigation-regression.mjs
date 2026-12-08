import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const page = readFileSync(new URL('../app/customer/kyc/individual.tsx', import.meta.url), 'utf8');
const tabs = readFileSync(new URL('../components/ui.tsx', import.meta.url), 'utf8');
assert.match(page, /<StatusBar style="light" backgroundColor=\{palette\.navy\} \/>/, 'KYC status bar is navy');
assert.match(page, /header: \{ height: 66,[^\n]*justifyContent: 'flex-start'[^\n]*backgroundColor: palette\.navy/, 'Header stays left-aligned on navy');
assert.match(page, /<BrandLogo width=\{145\} inverse \/>/, 'Original INSUREIT logo switches to inverse');
assert.match(page, /accessibilityLabel="Back to profile"[^\n]*router\.replace\('\/customer\/profile'\)/, 'Back action still returns to profile');
assert.match(page, /name="chevron-left" size=\{27\} color="#FFFFFF"/, 'Back arrow is white');
assert.match(page, /<UniversalBottomTabs role="customer" pathname=\{pathname\} bottomInset=\{0\} inFlow \/>/, 'Shared five-tab customer navigator added');
assert.match(page, /<\/KeyboardAvoidingView>\s*<UniversalBottomTabs[^\n]+\/>/, 'Tabs are separate from keyboard avoiding form and fixed submit button');
assert.match(tabs, /if \(keyboardVisible\) return null;/, 'Shared navigator hides during keyboard entry');
assert.match(tabs, /bottomTabsInFlow: \{ position: 'relative', flexShrink: 0 \}/, 'Navigator does not cover fixed Review & Submit');
assert.match(page, /sectionHeader: \{[^\n]*alignItems: 'flex-start', justifyContent: 'flex-start'/, 'Section number and text left align');
assert.match(page, /sectionHeading: \{ flex: 1, alignItems: 'flex-start' \}/, 'Heading and subtitle aligned to left');
for (const item of ['Review & Submit', 'submitIndividualOnboarding', 'saveOnboardingDraft', 'uploadDocument', 'KycStepper', '<SuccessModal', 'aadhaarNumber', 'panNumber']) assert.ok(page.includes(item), item + ' remains available');
console.log('Individual KYC navy header, heading alignment, bottom tabs and submission preservation regression passed.');
