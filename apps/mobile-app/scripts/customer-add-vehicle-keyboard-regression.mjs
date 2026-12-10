import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');
const screen=read('../components/ui.tsx');
const form=read('../app/customer/add-vehicle.tsx');
assert.match(form, /keyboardLayout="aware"/, 'Add Vehicle explicitly opts into keyboard-aware scrolling');
assert.doesNotMatch(form, /keyboardLayout="stable"/, 'Add Vehicle no longer uses stable layout that lacks input visibility scrolling');
assert.match(screen, /type ScreenKeyboardLayout = 'automatic' \| 'stable' \| 'aware'/, 'Other screens preserve existing keyboard modes');
assert.ok(screen.includes("TextInput.State.currentlyFocusedInput()"), 'Locate currently focused native input');
assert.ok(screen.includes("findNodeHandle(input as unknown as Parameters<typeof findNodeHandle>[0])"), 'Resolve native input handle');
assert.ok(screen.includes("scrollResponderScrollNativeHandleToKeyboard(handle, 28, true)"), 'Scroll focused input into view');
assert.ok(screen.includes("Keyboard.addListener('keyboardDidShow', bringFocusedInputIntoView)"), 'Respond to fully opened keyboard');
assert.ok(screen.includes("show.remove()"), 'Dispose keyboard listener');
assert.ok(screen.includes("!stableKeyboardLayout && !awareKeyboardLayout ? 'padding' : undefined"), 'No double keyboard avoidance on iOS');
assert.ok(screen.includes("automaticallyAdjustKeyboardInsets={!stableKeyboardLayout}"), 'Native keyboard insets enabled for aware scroll');
assert.ok(screen.includes("awareKeyboardLayout && keyboardVisible && { paddingBottom: 108 }"), 'Add extra bottom scroll room');
assert.ok(screen.includes('keyboardDismissMode={awareKeyboardLayout ? "on-drag" : "none"}'), 'Enable user-controlled keyboard dismissal');
assert.ok(form.includes('Vehicle ownership')&&form.includes('Vehicle specification')&&form.includes('Policy details · Optional'), 'Existing form sections remain intact');
assert.ok(form.includes('onPress={save}')&&form.includes('onFetch={() => void fetchRcDetails()}'), 'Save and RC lookup unchanged');
const selector=read('../components/anchored-search-select.tsx');
assert.ok(selector.includes('const adjustedMenuTop = keyboardAwareOverlay ? anchoredPopupTop : menuTop'), 'Add Vehicle must use measured popup position, not a fixed upward keyboard shift');
assert.ok(selector.includes('const popupBottomStart = anchor.y + anchor.height + popupGap'), 'Dropdown search must start BELOW the original field');
assert.ok(selector.includes('const availableBelow = Math.max(0, overlayBottom - popupBottomStart - 8)'), 'Compute room below above the keyboard');
assert.ok(selector.includes('const availableAbove = Math.max(0, anchor.y - overlayTop - popupGap)'), 'Compute a bounded above-field fallback');
assert.ok(selector.includes('const placeBelow = availableBelow >= 112 || availableBelow >= availableAbove'), 'Prefer below field when there is room for search and result');
assert.ok(selector.includes('const anchoredPopupTop = placeBelow'), 'Flip only if keyboard/viewport genuinely requires it');
assert.ok(selector.includes('const adjustedMenuMaxHeight = keyboardAwareOverlay ? anchoredPopupHeight : menuMaxHeight'), 'Constrain the full popup, not just the result list');
assert.ok(selector.includes("Keyboard.addListener('keyboardWillChangeFrame', update)"), 'Track interactive iOS keyboard transitions');
assert.ok(selector.includes('keyboardTop, viewport.height, viewport.width, scrollOffset, measureAnchor'), 'Remeasure real field after keyboard or viewport change');
assert.ok(selector.includes('if (keyboardAwareOverlay) measureAnchor(); focusSearchInput()'), 'Remeasure on modal presentation before search focus');
assert.ok(!selector.includes('keyboardBoundary - 210'), 'No arbitrary upward shift on keyboard open');
assert.ok(selector.includes('maxHeight: adjustedMenuMaxHeight'));
assert.match(form,/function MakeDropdown[\s\S]*?fixedInput[\s\S]*?anchorSearchAtField[\s\S]*?keyboardAwareOverlay/);
assert.match(form,/function SearchInsurer[\s\S]*?fixedInput[\s\S]*?anchorSearchAtField[\s\S]*?keyboardAwareOverlay/);
assert.ok(form.includes('transparent animationType="fade" presentationStyle="overFullScreen"'));
assert.ok(form.includes('compactCalendarBackdrop: { flex: 1'));
assert.ok(!form.includes('presentationStyle="fullScreen"'));
assert.match(form,/function VehicleTypeDropdown[\s\S]*?fixedInput[\s\S]*?anchorSearchAtField[\s\S]*?keyboardAwareOverlay/);
assert.match(form,/function YearDropdown[\s\S]*?fixedInput[\s\S]*?anchorSearchAtField[\s\S]*?keyboardAwareOverlay/);
assert.match(form,/function FuelDropdown[\s\S]*?fixedInput[\s\S]*?anchorSearchAtField[\s\S]*?keyboardAwareOverlay/);
assert.ok(form.includes('onSelect(option.id)'), 'The original year, class and fuel values are saved unchanged');
assert.ok(form.includes('label: \'Policy validity range\''), 'Policy date range uses the compact popup');
assert.ok(form.includes('onSelectRange={(start, end) =>'), 'Range picker saves both selected dates');
assert.ok(form.includes('setPolicyStartDate(start); setPolicyEndDate(end);'), 'Range selection populates policy validity');
assert.ok(form.includes('Select start date, then end date'), 'Range selection has two-step guidance');
assert.ok(form.includes('compactCalendarInRange:'), 'Chosen range is highlighted');
assert.ok(form.includes('if (!target?.range) { onSelect(value); return; }'), 'Other date fields remain single date');
console.log('Add Vehicle floating dropdown and compact date popup contracts passed.');
console.log('Customer Add Vehicle keyboard-aware scrolling contract passed.');

// All five Add Vehicle search dropdowns must share the corrected popup geometry.
for (const name of ['MakeDropdown', 'SearchInsurer', 'VehicleTypeDropdown', 'YearDropdown', 'FuelDropdown']) {
  const start = form.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' must exist');
  const end = form.indexOf('\nfunction ', start + 9);
  const body = form.slice(start, end < 0 ? undefined : end);
  for (const prop of ['fixedInput', 'anchorSearchAtField', 'keyboardAwareOverlay']) {
    assert.ok(body.includes(prop), name + ' must opt into shared keyboard-aware anchored popup: ' + prop);
  }
}
