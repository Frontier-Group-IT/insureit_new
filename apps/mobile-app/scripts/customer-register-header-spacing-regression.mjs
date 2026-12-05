import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const active = read('components/customer-aware-ui.tsx');
const base = read('components/ui.tsx');
const babel = read('babel.config.js');
const tsconfig = JSON.parse(read('tsconfig.json'));

assert.deepEqual(tsconfig.compilerOptions.paths['@/components/ui'], ['./components/customer-aware-ui']);
assert.ok(babel.includes("'^@/components/ui$': './components/customer-aware-ui'"));
assert.ok(active.includes('const fixedTopPadding = insets.top + (connectedVehicleHero || legalDocumentPage ? 58 : topPaddingFor(topSpacing));'));
assert.ok(active.includes('{ paddingTop: fixedTopPadding }'));
assert.match(base, /customerFixedBrandRow: \{ height: 58,/);

// Exercise the real wrapper's spacing function rather than only its base-component counterpart.
const body = active.match(/function topPaddingFor\(spacing: ScreenProps\['topSpacing'\]\) \{([\s\S]*?)\n\}/);
assert.ok(body, 'Effective spacing function is required');
const resolveSpacing = new Function('spacing', body[1]);
assert.equal(resolveSpacing('customer-register') - 58, 8);
assert.equal(resolveSpacing('default'), 90);
assert.equal(resolveSpacing('compact'), 82);
assert.equal(resolveSpacing('tight'), 76);
assert.equal(resolveSpacing('legacy'), 112);
for (const route of ['policies', 'vehicles', 'claims']) {
  const screen = read('app/customer/' + route + '.tsx');
  assert.ok(screen.includes("from '@/components/ui'"), route + ' must use the effective wrapper');
  assert.equal((screen.match(/topSpacing="customer-register"/g) || []).length, 1, route + ' must opt in exactly once');
}
console.log('Effective Customer register header gap is 8 dp on all three opted-in routes.');
