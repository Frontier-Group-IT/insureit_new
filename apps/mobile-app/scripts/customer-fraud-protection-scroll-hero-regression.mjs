import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const wrapper = read('components/customer-aware-ui.tsx');
const fraud = read('app/customer/fraud-protection.tsx');
const ui = read('components/ui.tsx');

// The actual customer Screen used through @/components/ui owns the split.
// Keep Fraud Protection out of the fixed first-child slot without changing
// default sticky behavior on unrelated customer routes.
assert.match(wrapper, /if \(normalizedPath === '\/customer\/add-policy' \|\| normalizedPath === '\/customer\/fraud-protection'\) stickyCount = 0;/);
assert.match(wrapper, /let stickyCount = 1;/);
assert.match(wrapper, /else if \(normalizedPath === '\/customer\/vehicles'\) stickyCount = 2;/);
assert.match(wrapper, /else if \(normalizedPath === '\/customer\/policies'\) stickyCount = 2;/);
assert.match(wrapper, /else if \(normalizedPath === '\/customer\/claims'\) stickyCount = 3;/);
assert.match(wrapper, /if \(showTitleHeader \|\| pathname\.startsWith\('\/customer\/legal\/'\)\) return \{ floating, sticky: \[\], body: content \};/);
assert.match(wrapper, /const body = \[\.\.\.content\];/);
assert.match(wrapper, /\{trackSelectorScroll \? <InlineSelectorScrollContext\.Provider value=\{selectorScrollOffset\}>\{split\.body\}<\/InlineSelectorScrollContext\.Provider> : split\.body\}/);
assert.match(wrapper, /const trackSelectorScroll = addPolicyPage \|\| addVehiclePage;/);
assert.match(wrapper, /<VehicleScrollOverlayHost enabled=\{addVehiclePage\}/);
assert.match(wrapper, /<BaseUniversalBottomTabs/);
assert.match(ui, /customerFixedBrandRow: \{ height: 58,/);

assert.match(fraud, /<Screen title="Fraud Protection Centre" showTitleHeader=\{false\}>/);
assert.match(fraud, /<View style=\{styles\.hero\}>/);
assert.match(fraud, /<Text style=\{styles\.heroTitle\}>Stay Protected<\/Text>/);
assert.match(fraud, /<Text style=\{styles\.heading\}>Insurance safety tips<\/Text>/);
for (const name of ['Verify your policy', 'Keep your credentials private', 'Check payment requests', 'Be careful with calls and links', 'Respond to suspected fraud']) {
  assert.ok(fraud.includes(name), 'Preserve tip: ' + name);
}
assert.match(fraud, /reportMode:'fraud'/);
assert.match(fraud, /router\.push\('\/customer\/support'\)/);
assert.match(fraud, /router\.push\('\/customer\/legal\/fraud-detection-policy' as never\)/);
assert.match(fraud, /A support report is not an emergency or police report\./);
console.log('Fraud Protection hero scrolls with full content while fixed nav and actions stay unchanged.');

assert.match(fraud, /<HeroArtwork\/>/);
assert.match(fraud, /<TipArtwork index=\{index\}\/>/);
assert.match(fraud, /backgroundColor:tipColors\[index\]/);
assert.match(fraud, /<View style=\{styles\.cardDivider\}\/>/);
assert.match(fraud, /const tipColors = \['#E2EEFD','#FFF0DF','#E5F5EC','#F0E9FC','#E5F0FB'\]/);
assert.match(fraud, /heroCopy:\{flex:1,minWidth:0/);
assert.match(fraud, /heroArtwork:\{width:'47%'/);
assert.match(fraud, /<ArtworkDefs\/>/);
assert.match(fraud, /Recognise suspicious insurance offers, payment requests and account activity\./);
assert.match(fraud, /This centre provides safety guidance\. It does not automatically verify policies, monitor transactions or block fraudulent activity\./);
console.log('Fraud Protection reference artwork, five pastel cards, original copy, navigation and scrolling contracts passed.');
