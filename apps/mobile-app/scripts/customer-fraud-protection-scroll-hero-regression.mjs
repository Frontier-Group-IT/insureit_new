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

assert.match(fraud, /<Screen title="Fraud Protection Centre" showTitleHeader=\{false\} topSpacing="customer-register">/);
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
assert.doesNotMatch(fraud, /cardDivider/);
assert.match(fraud, /const tipColors = \['#E2EEFD','#FFF0DF','#E5F5EC','#F0E9FC','#E5F0FB'\]/);
assert.match(fraud, /heroCopy:\{flex:1,minWidth:0/);
assert.match(fraud, /heroArtwork:\{width:'38%'/);
assert.match(fraud, /<ArtworkDefs\/>/);
assert.doesNotMatch(fraud, /Recognise suspicious insurance offers, payment requests and account activity\./);
assert.match(fraud, /<View style=\{styles\.heroHeadingRow\}>\s*<MaterialCommunityIcons name="shield-check-outline" size=\{19\} color="#226DCA"\/>\s*<Text style=\{styles\.heroTitle\}>Stay Protected<\/Text>/);
assert.doesNotMatch(fraud, /styles\.heroBody/);
assert.match(fraud, /This centre provides safety guidance\. It does not automatically verify policies, monitor transactions or block fraudulent activity\./);
console.log('Fraud Protection artwork, five pastel cards, unchanged safety-tip copy, navigation and scrolling contracts passed.');

// Compact page only: keep full body text and natural card heights.
assert.match(fraud, /hero:\{[^\n]*padding:10,minHeight:94/);
assert.match(fraud, /heroHeadingRow:\{flexDirection:'row',alignItems:'center',gap:7\}/);
assert.match(fraud, /heroTitle:\{fontSize:16,lineHeight:20/);
assert.match(fraud, /card:\{[^\n]*borderRadius:12,padding:8,marginBottom:5,minHeight:76/);
assert.match(fraud, /artwork:\{width:'20%',aspectRatio:1,maxWidth:68/);
assert.match(fraud, /body:\{color:'#334155',fontSize:12,lineHeight:16,marginTop:2/);
assert.doesNotMatch(fraud, /numberOfLines|ellipsizeMode|allowFontScaling=\{false\}/);
for (const phrase of ['Confirm authenticity through the insurer’s official channels.', 'even with someone claiming to be from INSUREIT.', 'unexpected QR codes and urgent payment demands.', 'Contact the insurer or INSUREIT through a known official channel.', 'Preserve evidence safely and report the incident through official channels.']) assert.ok(fraud.includes(phrase));
console.log('Fraud Protection compact hero, natural-height cards and complete safety copy passed.');
