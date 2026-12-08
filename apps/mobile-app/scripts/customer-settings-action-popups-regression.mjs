import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const screen = readFileSync('apps/mobile-app/components/customer-profile-settings.tsx', 'utf8');
const tabs = readFileSync('apps/mobile-app/components/ui.tsx', 'utf8');
const popup = readFileSync('apps/mobile-app/components/customer-settings-action-popup.tsx', 'utf8');

assert.match(screen, /<CustomerSettingsActionPopup/, 'Settings must render unified popup');
assert.doesNotMatch(screen, /title="Language"|setActionDialog\('language'\)/, 'Language setting and action are absent');
assert.doesNotMatch(screen, /<SectionLabel>ACCOUNT<\/SectionLabel>|<SettingsRow[^>]*title="Feedback"/, 'No duplicate standalone Account or Feedback row');
assert.match(screen, /renderAccountPrivacy\(\(\) => void openFeedback\(\)\)/, 'Account Feedback uses the existing popup handler');
assert.match(screen, /onPress=\{\(\) => setActionDialog\('sign-out'\)\}/, 'Logout requests confirmation');
assert.match(screen, /onClose=\{\(\) => setActionDialog\(null\)\}/, 'Cancel and dismiss do not sign out');
assert.match(screen, /onConfirmSignOut=\{\(\) => \{ setActionDialog\(null\); void signOut\(router\); \}\}/, 'Sign out occurs only after confirmation');
assert.match(screen, /if \(error\) throw error;[\s\S]*?setFeedback\(false\);\s*setActionDialog\('feedback-success'\)/, 'Feedback success appears only after successful DB insert');
assert.match(screen, /setFeedbackMessage\('Feedback could not be submitted\. Please try again\.'\)/, 'Feedback failure remains visible');
assert.ok(!screen.includes("Alert.alert('Thank you'"), 'No native feedback success alert');
assert.ok(!screen.includes("Alert.alert('Sign out?'"), 'No native sign-out alert');
assert.match(popup, /<Modal visible=\{dialog !== null\} transparent animationType="fade" onRequestClose=\{onClose\}>/, 'Back button safely dismisses popup');
assert.match(popup, /maxWidth: 340, borderRadius: 24, backgroundColor: '#FFFFFF'/, 'Popup matches existing white rounded card');
assert.doesNotMatch(popup, /'language'|supports English only|>Language</, 'Unused language dialog is removed');
assert.match(popup, /'feedback-success' \| 'sign-out' \| null/, 'Only feedback-success and sign-out variants remain');
assert.match(popup, /<Text style=\{styles\.primaryText\}>Done<\/Text>/, 'Feedback-success dialog retains Done button');
assert.match(popup, /onPress=\{onClose\}/, 'Cancel dismisses dialog');
assert.match(popup, /onPress=\{onConfirmSignOut\}/, 'Sign Out action is separately confirmed');
const profile = readFileSync('apps/mobile-app/app/customer/profile.tsx', 'utf8');
const legacy = readFileSync('apps/mobile-app/app/customer/settings-app-info.tsx', 'utf8');
assert.match(profile, /<Screen title="Profile"[^>]*>[\s\S]*?<CustomerProfileSettings\s+renderAccountPrivacy=\{\(openFeedback\)\s*=>\s*\([\s\S]*?\)\}\s*\/>[\s\S]*?<\/Screen>/, 'Settings inside shared Profile scroll and navigation');
assert.doesNotMatch(profile, /router\.push\('\/customer\/settings-app-info'\)/, 'No separate settings menu');
assert.match(legacy, /<Redirect href="\/customer\/profile"\s*\/>/, 'Old settings links redirect to Profile');

assert.match(screen, /<CustomerPatternPad/, 'Pattern security remains');
assert.match(popup, /paddingBottom: 20, alignItems: 'center'/, 'Card retains bottom padding');
assert.match(popup, /fullButton: \{ alignSelf: 'stretch', flexGrow: 0, flexShrink: 0, marginTop: 20 \}/, 'Single button uses intrinsic height');
assert.match(popup, /primaryButton: \{ backgroundColor: '#07327B' \}/, 'Primary color style must not apply row flex');
assert.match(popup, /rowButton: \{ flex: 1 \}/, 'Sign-out row buttons remain equal width');
assert.match(popup, /styles\.button, styles\.primaryButton, styles\.fullButton/, 'Single action uses full button style');
assert.match(popup, /styles\.button, styles\.primaryButton, styles\.rowButton/, 'Sign-out primary action uses row sizing');
assert.match(popup, /styles\.button, styles\.secondaryButton, styles\.rowButton/, 'Sign-out cancel uses row sizing');
for (const label of ['Device Security', 'Help &amp; Support', 'Check for updates', '{updateMessage ?']) assert.ok(screen.includes(label), label + ' stays inline');
assert.match(tabs, /<ScrollView[\s\S]*?\{children\}[\s\S]*?<\/ScrollView>/, 'Shared Screen scrolls inline settings');
assert.doesNotMatch(screen, /<ScrollView|<UniversalBottomTabs/, 'No nested screen or tabs');
assert.match(tabs, /inFlow = false/, 'Other routes retain default overlay behavior');
assert.match(tabs, /inFlow && styles\.bottomTabsInFlow/, 'Opt-in layout is applied');
assert.match(tabs, /bottomTabsInFlow: \{ position: 'relative', flexShrink: 0 \}/, 'Tabs reserve their actual height');
assert.match(tabs, /paddingBottom: Math\.max\(bottomInset, 10\)/, 'Bottom inset preserved');
console.log('Inline Profile feedback and confirmed sign-out regression passed; Language removed.');

const help = readFileSync('apps/mobile-app/components/customer-help-safety-menu.tsx', 'utf8');
assert.match(screen, /<View style=\{styles.card\}>\s*<SectionHeader title="Device Security" iconSource=\{deviceSecurityArtwork\}/, 'Security heading inside card');
assert.match(screen, /<View style=\{styles.card\}>\s*<SectionHeader title="Help &amp; Support" iconSource=\{helpSupportArtwork\} \/>\s*<CustomerHelpSafetyMenu showCustomerSupport=\{false\} profileTypography embedded \/>/, 'Support header and embedded rows in one card');
assert.match(screen, /rowIcon: \{ width: 27, alignItems: 'center' \}/);
assert.match(screen, /updateIcon: \{ width: 27, alignItems: 'center' \}/);
assert.match(screen, /name="fingerprint" size=\{19\}/);
assert.match(screen, /name="update" size=\{19\}/);
assert.match(screen, /securityRow: \{ minHeight: 48/);
assert.match(help, /embedded = false/);
assert.match(help, /size=\{embedded\?19:23\}/);
assert.match(help, /compactIcon:\{width:27,alignItems:'center'\}/);
assert.match(help, /embedded \? styles.embeddedCard : styles.card/);
assert.match(screen, /onValueChange=\{\(value\) => void changeBiometricLock\(value\)\}/);
assert.match(screen, /onPress=\{\(\) => void checkForUpdate\(\)\}/);

assert.match(screen, /<Image source=\{iconSource\} style=\{styles.cardHeaderArtwork\} resizeMode="contain" \/>/);
assert.match(screen, /cardHeaderArtwork: \{ width: 27, height: 27 \}/);
for (const name of ['device-security.png', 'help-support.png']) {
  const bytes = readFileSync('apps/mobile-app/assets/custom-icons/profile/' + name);
  assert.equal(bytes.subarray(0,8).toString('hex'), '89504e470d0a1a0a', name + ' is PNG');
}
assert.deepEqual(readFileSync('apps/mobile-app/assets/custom-icons/profile/help-support.png'), readFileSync('apps/web-portal/public/assets/customer-3d-icons/help_and_support.png'), 'Reuse existing Help artwork unchanged');
