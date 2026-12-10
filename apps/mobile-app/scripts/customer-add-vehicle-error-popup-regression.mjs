import fs from 'node:fs';

const source = fs.readFileSync(new URL('../app/customer/add-vehicle.tsx', import.meta.url), 'utf8');

function expectIncludes(value, label) {
  if (!source.includes(value)) {
    console.error(`Missing ${label}: ${value}`);
    process.exit(1);
  }
}

function expectNotIncludes(value, label) {
  if (source.includes(value)) {
    console.error(`Unexpected ${label}: ${value}`);
    process.exit(1);
  }
}

expectIncludes("showError('Insurer not selected', 'Please select the insurer first to save the policy details.', 'Select Insurer'", 'insurer popup');
expectIncludes('visible={Boolean(errorPopup)}', 'shared error modal');
expectIncludes("errorPopup?.actionLabel ?? 'OK'", 'default popup action');
expectIncludes("showError('Vehicle lookup failed'", 'RC lookup popup');
expectIncludes("showError('Vehicle could not be saved'", 'vehicle save popup');
expectIncludes("showError('Policy could not be saved'", 'policy save popup');
expectIncludes("showError('Policy copy upload failed'", 'policy upload popup');
expectIncludes("showError('Invalid registration number'", 'registration validation popup');
expectNotIncludes('<Message type="error">', 'inline error banner');
expectNotIncludes("setMessage('Search and select the insurer to save policy details.')", 'legacy inline insurer error');

// Add Vehicle must not apply two simultaneous automatic keyboard adjustments on iOS.
const screenSource = fs.readFileSync(new URL('../components/ui.tsx', import.meta.url), 'utf8');
expectIncludes('keyboardLayout="aware" keyboardSelectorSpace topSpacing="customer-register"', 'Add Vehicle uses keyboard-aware scrolling with room for below-field selector results and pinned heading');
if (!screenSource.includes("keyboardLayout = 'automatic'") ||
    !screenSource.includes("const awareKeyboardLayout = keyboardLayout === 'aware'") ||
    !screenSource.includes("!stableKeyboardLayout && !awareKeyboardLayout ? 'padding' : undefined") ||
    !screenSource.includes('automaticallyAdjustKeyboardInsets={!stableKeyboardLayout}') ||
    !screenSource.includes('scrollResponderScrollNativeHandleToKeyboard(handle, 28, true)')) {
  throw new Error('Aware keyboard mode must focus-scroll the field without duplicate iOS padding while preserving default behavior on other screens.');
}
if (!screenSource.includes('keyboardShouldPersistTaps="handled"') ||
    !screenSource.includes('<ScrollView') ||
    !screenSource.includes('styles.fixedBrandRow')) {
  throw new Error('Add Vehicle must remain manually scrollable with its existing fixed Customer header.');
}

console.log('Customer Add Vehicle error popup regression passed.');

// Verify focus-into-view keyboard regression as part of the existing mobile CI gate.
const { execFileSync } = await import('node:child_process');
execFileSync(process.execPath, [new URL('./customer-add-vehicle-keyboard-regression.mjs', import.meta.url).pathname], {stdio:'inherit'});
