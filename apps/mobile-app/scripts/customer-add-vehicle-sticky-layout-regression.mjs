import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const screen = readFileSync(new URL('../app/customer/add-vehicle.tsx', import.meta.url), 'utf8');
const sharedScreen = readFileSync(new URL('../components/ui.tsx', import.meta.url), 'utf8');

assert.match(screen, /<Screen title="Add Vehicle"[^>]*whiteContentBackground fixedContentHeader=\{/);
assert.match(screen, /<Text accessibilityRole="header" style=\{styles\.compactTitle\}[^>]*>Add Vehicle<\/Text>/);
assert.match(sharedScreen, /\{hasFixedContentHeader \? <View style=\{\[styles\.fixedContentHeader/);
assert.match(sharedScreen, /\{fixedContentHeader\}<\/View>/);
assert.match(screen, /<Screen title="Add Vehicle"[\s\S]*?}>[\s\S]*?<View style=\{styles\.vehicleHero\}>[\s\S]*?<CustomerVehiclePreviewArtwork/);
assert.match(sharedScreen, /<ScrollView[\s\S]*?\{children\}[\s\S]*?<\/ScrollView>/);
assert.match(screen, /vehicleHero: \{[^\n]*backgroundColor: '#FFFFFF'/);
assert.match(screen, /heroArtwork: \{[^\n]*backgroundColor: '#FFFFFF'/);
assert.match(screen, /stickyPageHeading: \{[^\n]*backgroundColor: '#FFFFFF'/);
assert.match(screen, /showVehiclePreview/);
assert.match(screen, /modelOnly=\{modelOnlyPreview\}/);
assert.match(sharedScreen, /<UniversalBottomTabs role=\{tabRole\}/);

console.log('Customer Add Vehicle sticky title, scrolling artwork and white background contract: PASS');
