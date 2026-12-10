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
assert.ok(screen.includes("awareKeyboardLayout && keyboardVisible && !keyboardSelectorSpace && { paddingBottom: 108 }"), 'Preserve ordinary keyboard scroll room for other screens');
assert.ok(screen.includes('keyboardDismissMode={awareKeyboardLayout ? "on-drag" : "none"}'), 'Enable user-controlled keyboard dismissal');
assert.ok(form.includes('Vehicle ownership')&&form.includes('Vehicle specification')&&form.includes('Policy details · Optional'), 'Existing form sections remain intact');
assert.ok(form.includes('onPress={save}')&&form.includes('onFetch={() => void fetchRcDetails()}'), 'Save and RC lookup unchanged');
const selector=read('../components/anchored-search-select.tsx');
assert.ok(selector.includes('const scrollAnchored = keyboardAwareOverlay && !inline'), 'All Add Vehicle selectors use below-field flow positioning');
assert.ok(selector.includes('scrollAnchored && open ? ('), 'Open results must render directly beneath their original input');
assert.ok(selector.includes('<View style={styles.belowFieldResults}>'), 'Search and options stay in one panel');
assert.ok(selector.includes('{searchField}') && selector.includes('{optionList}'), 'Preserve search input and scrollable options');
assert.ok(selector.includes('nestedScrollEnabled={inline || scrollAnchored}'), 'Results scroll independently on small Android and iOS screens');
assert.ok(selector.includes('maxHeight: Math.min(240, Math.max(120, viewport.height * 0.28))'), 'Results use responsive height, not hard-coded top offsets');
assert.ok(selector.includes('!inline && !scrollAnchored && (!fixedInput || open)'), 'Add Vehicle dropdowns must never use absolute-positioned modal');
assert.ok(selector.includes('if (scrollAnchored) { onToggle(); return; }'), 'All selectors open without measuring modal coordinates');
assert.ok(screen.includes('keyboardVisible && keyboardSelectorSpace && { paddingBottom: 290 }'), 'Increase scrollable room only for Add Vehicle selectors');
assert.ok(screen.includes('scrollResponderScrollNativeHandleToKeyboard(handle, 170, true)'), 'Scroll search field upward to reserve results room');
assert.ok(form.includes('keyboardLayout="aware" keyboardSelectorSpace'), 'Add Vehicle alone opts into the enhanced keyboard scroll');
assert.ok(selector.includes('maxHeight: adjustedMenuMaxHeight'), 'Keep legacy modal positioning for other screens');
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
