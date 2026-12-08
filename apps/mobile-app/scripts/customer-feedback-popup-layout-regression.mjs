import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const screen = readFileSync('apps/mobile-app/components/customer-profile-settings.tsx', 'utf8');

assert.match(screen, /<Modal visible=\{feedback && biometricLock\.ready && !biometricLock\.locked\}/, 'Biometric lock protection remains');
assert.match(screen, /onRequestClose=\{\(\) => \{ if \(!sending\) setFeedback\(false\); \}\}/, 'Back dismissal blocked while sending');
assert.match(screen, /accessibilityLabel="Close feedback" disabled=\{sending\}/, 'Close blocked while sending');
assert.match(screen, /<Text style=\{styles\.feedbackHeading\}>How was your experience\?<\/Text>/, 'Compact white popup header');
assert.match(screen, /Your feedback helps us improve INSUREIT\./, 'Supportive subtitle');
assert.match(screen, /feedbackChoices:\{flexDirection:'row',gap:10\}/, 'Two-column feedback options');
assert.match(screen, /feedbackChoice:\{flex:1,minWidth:0,minHeight:104/, 'Equal-width choice cards');
assert.match(screen, /borderRadius:24,paddingHorizontal:18/, 'Rounded white compact dialog');
assert.match(screen, /<MaterialCommunityIcons[\s\S]*?name=\{value === 'positive' \? 'heart-outline' : 'emoticon-sad-outline'\}/, 'Illustrations reflect sentiment');
assert.match(screen, /accessibilityLabel=\{value === 'positive' \? 'Love it!' : 'Needs improvement'\}/, 'Options preserve accessible names');
assert.match(screen, /onPress=\{\(\) => void submitFeedback\(value\)\}/, 'Both feedback actions still submit');
assert.match(screen, /if \(sendingRef\.current\) return;/, 'Duplicate taps guarded');
assert.match(screen, /if \(error\) throw error;[\s\S]*?setActionDialog\('feedback-success'\)/, 'Success popup only after DB save');
assert.match(screen, /feedbackMessage \? <Text accessibilityLiveRegion="polite"/, 'Failure stays visible');
assert.match(screen, /accessibilityLabel="Remind me after 7 days"/, 'Reminder preserved');
assert.match(screen, /onPress=\{\(\) => void remindLater\(\)\}/, 'Reminder still schedules existing logic');
assert.match(screen, /Date\.now\(\) \+ 7 \* 86400000/, 'Reminder interval unchanged');
assert.match(screen, /<CustomerSettingsActionPopup/, 'Feedback success and account dialogs retained');
const profile = readFileSync('apps/mobile-app/app/customer/profile.tsx', 'utf8');
const legacy = readFileSync('apps/mobile-app/app/customer/settings-app-info.tsx', 'utf8');
assert.match(profile, /<Screen title="Profile"[^>]*>[\s\S]*?<CustomerProfileSettings\s+renderAccountPrivacy=\{\(openFeedback\)\s*=>\s*\([\s\S]*?\)\}\s*\/>[\s\S]*?<\/Screen>/, 'Settings inside shared Profile scroll and navigation');
assert.doesNotMatch(profile, /router\.push\('\/customer\/settings-app-info'\)/, 'No separate settings menu');
assert.match(legacy, /<Redirect href="\/customer\/profile"\s*\/>/, 'Old settings links redirect to Profile');

assert.ok(!screen.includes("feedbackPill:"), 'Old oversized feedback pills removed');
assert.ok(!screen.includes("feedbackHeader:{backgroundColor:'#0661DF'"), 'Bright blue header removed');
console.log('Customer feedback compact two-choice popup regression passed.');
