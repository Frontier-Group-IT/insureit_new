import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const s = readFileSync(new URL('../app/customer/home.tsx', import.meta.url), 'utf8');
const ios = s.slice(s.indexOf('function IOSVehicleMarquee('));
assert.match(ios, /<ScrollView\s+horizontal/);
assert.doesNotMatch(ios, /scrollTo\(|useFrameCallback|requestAnimationFrame|Reanimated/);
assert.match(ios, /vehicles\.map\(vehicle => renderCard\(vehicle, vehicle\.id\)\)/);
assert.match(s, /Platform\.OS === 'ios' \? <IOSVehicleMarquee/);
const android = s.slice(s.indexOf('function LegacyVehicleMarquee('), s.indexOf('// iOS touch recovery'));
assert.match(android, /elapsed \* 28 \/ 1000/);
assert.match(android, /onScrollBeginDrag/);
assert.match(s, /<Pressable accessibilityRole="button" accessibilityLabel=\{label\} onPress=\{onPress\}/);
assert.match(s, /<Animated.View pointerEvents="none" style=\{\[styles.actionBadge/);
assert.match(s, /<View pointerEvents="none" style=\{\[styles.quickIcon/);
assert.match(s, /if \(!visible\) return null;\s*return \(\s*<Modal/);
for (const route of ['renewals','start-claim','exchange','insurance-quote','e-challan','vehicles','claims','support','vehicle-detail']) {
  assert.ok(s.includes('/customer/'+route), route);
  assert.ok(readFileSync(new URL('../app/customer/'+route+'.tsx', import.meta.url), 'utf8').length > 0, route);
}
console.log('Customer Home touch isolation and destination contracts passed.');
