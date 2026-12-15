import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');
const screen=read('../components/ui.tsx');
const form=read('../app/customer/add-vehicle.tsx');
assert.ok(form.includes("keyboardLayout={activeSelector ? 'stable' : 'aware'}"));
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
const wrapper=read('../components/customer-aware-ui.tsx');
assert.ok(selector.includes('const scrollAnchored = keyboardAwareOverlay && !inline && !floatingBelowField'));
assert.ok(selector.includes('!inline && open && !floatingBelowField && styles.selectButtonHidden'));
assert.ok(selector.includes('floatingBelowField ? popupBottomStart'));
assert.ok(selector.includes('const popupBottomStart = anchor.y + anchor.height + popupGap'));
assert.ok(selector.includes('floatingBelowField ? Math.min(330, availableBelow)'));
assert.ok(selector.includes('!hostedFloating && !inline && !scrollAnchored && (!fixedInput || open) ? <Modal'), 'Hosted Add Vehicle never opens the blocking modal');
assert.ok(selector.includes('nestedScrollEnabled={inline || scrollAnchored || floatingBelowField}'));
assert.ok(selector.includes('if (!floatingBelowField) focusSearchInput()'));
assert.ok(selector.includes('onPress={closeSelector}'));
assert.ok(wrapper.includes("const stableVehicleSelector = pathname === '/customer/add-vehicle' && keyboardLayout === 'stable'"));
assert.ok(wrapper.includes('automaticallyAdjustKeyboardInsets={!stableSelector}'));
assert.ok(form.includes("const makeOpen = activeSelector === 'make'"));
assert.ok(form.includes("const insurerOpen = activeSelector === 'insurer'"));
for (const key of ['year', 'class', 'fuel']) assert.ok(form.includes("open={activeSelector === '" + key + "'}"));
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

// All five Add Vehicle search dropdowns must use the original field for search.
for (const name of ['MakeDropdown', 'SearchInsurer', 'VehicleTypeDropdown', 'YearDropdown', 'FuelDropdown']) {
  const start = form.indexOf('function ' + name + '(');
  assert.ok(start >= 0, name + ' must exist');
  const end = form.indexOf('\nfunction ', start + 9);
  const body = form.slice(start, end < 0 ? undefined : end);
  for (const prop of ['fixedInput', 'anchorSearchAtField', 'keyboardAwareOverlay', 'inlineInput']) {
    assert.ok(body.includes(prop), name + ' must opt into shared keyboard-aware inline search: ' + prop);
  }
}

assert.ok(selector.includes('const hostedFloating = floatingBelowField && vehicleHost !== null'));
assert.ok(selector.includes('popupBottomStart - hostBounds.y'));
assert.ok(selector.includes('hostedBottom - hostedTop - 4'));
assert.ok(selector.includes('hostedAnchorVisible && hostedHeight >= 72'));
assert.ok(selector.includes('publishHosted({ owner: overlayOwner.current, content: hostedMenu, anchor, dismiss: closeSelector })'));
assert.ok(selector.includes('return () => clearHosted(owner)'));
assert.ok(wrapper.includes('const trackSelectorScroll = addPolicyPage || addVehiclePage'));
assert.ok(wrapper.includes('scrollEventThrottle={trackSelectorScroll ? 16 : undefined}'));
assert.ok(wrapper.includes('removeClippedSubviews={addVehiclePage ? false : undefined}'));
assert.ok(wrapper.includes('inFlow={addVehiclePage || fullRegisterEmpty}'));
assert.ok(wrapper.includes('pointerEvents="box-none"'));
assert.ok(wrapper.includes("vehicleOverlayBody: { flex: 1, position: 'relative', overflow: 'hidden' }"));
assert.ok(wrapper.includes('Math.abs(scrollOffset - start.offset) > 2'));
assert.ok(wrapper.includes('current?.owner === owner ? null : current'));
console.log('Add Vehicle non-modal scrolling overlay and bottom navigation boundary contracts passed.');

assert.equal((form.match(/\binlineInput\b/g) ?? []).length, 5);
assert.doesNotMatch(form, /floatingBelowField/);
assert.match(selector, /inline && open \? <TextInput/);
console.log('Add Vehicle single-search selector contracts passed.');
