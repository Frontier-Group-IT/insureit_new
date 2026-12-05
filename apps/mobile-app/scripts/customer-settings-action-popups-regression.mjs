import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const screen = readFileSync('apps/mobile-app/app/customer/settings-app-info.tsx', 'utf8');
const popup = readFileSync('apps/mobile-app/components/customer-settings-action-popup.tsx', 'utf8');

assert.match(screen, /<CustomerSettingsActionPopup/, 'Settings must render unified popup');
assert.match(screen, /onPress=\{\(\) => setActionDialog\('language'\)\}/, 'Language action opens informational popup');
assert.match(screen, /onPress=\{\(\) => setActionDialog\('sign-out'\)\}/, 'Logout requests confirmation');
assert.match(screen, /onClose=\{\(\) => setActionDialog\(null\)\}/, 'Cancel and dismiss do not sign out');
assert.match(screen, /onConfirmSignOut=\{\(\) => \{ setActionDialog\(null\); void signOut\(router\); \}\}/, 'Sign out occurs only after confirmation');
assert.match(screen, /if \(error\) throw error;[\s\S]*?setFeedback\(false\);\s*setActionDialog\('feedback-success'\)/, 'Feedback success appears only after successful DB insert');
assert.match(screen, /setFeedbackMessage\('Feedback could not be submitted\. Please try again\.'\)/, 'Feedback failure remains visible');
assert.ok(!screen.includes("Alert.alert('Thank you'"), 'No native feedback success alert');
assert.ok(!screen.includes("Alert.alert('Language'"), 'No native language alert');
assert.ok(!screen.includes("Alert.alert('Sign out?'"), 'No native sign-out alert');
assert.match(popup, /<Modal visible=\{dialog !== null\} transparent animationType="fade" onRequestClose=\{onClose\}>/, 'Back button safely dismisses popup');
assert.match(popup, /maxWidth: 340, borderRadius: 22, backgroundColor: '#FFFFFF'/, 'Popup matches existing white rounded card');
assert.match(popup, /'feedback-success' \| 'language' \| 'sign-out' \| null/, 'Only three approved variants');
assert.match(popup, /isSuccess \? 'Done' : 'Got it'/, 'Single-action dialogs have clear button labels');
assert.match(popup, /onPress=\{onClose\}/, 'Cancel dismisses dialog');
assert.match(popup, /onPress=\{onConfirmSignOut\}/, 'Sign Out action is separately confirmed');
assert.match(screen, /<UniversalBottomTabs role="customer"/, 'Settings navigation remains');
assert.match(screen, /<CustomerPatternPad/, 'Pattern security remains');
console.log('Customer Settings unified feedback, language and sign-out popups regression passed.');
