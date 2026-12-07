import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const context = read('lib/customer-context.ts');
const home = read('app/customer/home.tsx');
assert.match(context, /const key = session\.access_token/);
assert.match(context, /current\.data\.session\?\.access_token !== key/);
assert.match(context, /pending\.then\(cleanup, cleanup\)/);
assert.match(context, /contextReads\.delete\(key\)/);
assert.match(context, /getOperationalCustomerContexts[\s\S]*?const contexts = await getAccessibleCustomerContexts\(\);\s*const selected = await resolveSelectedCustomerContext\(contexts\)/);
assert.match(home, /generation === loadGeneration\.current/);
assert.match(home, /const \[nextOnboarding, accountResult, promptDismissed\] = await Promise\.all/);
assert.match(home, /timing\('registers'\)/);
assert.match(home, /timing\('complete'\)/);
assert.match(home, /isValidProfile\(nextProfile\)/);
assert.match(home, /\.eq\('customer_id', nextCustomer\.id\)/);
console.log('Customer loading performance and scope contracts passed.');

assert.match(home, /setLoading\(false\);\s*timing\('primary-visible'\);[\s\S]*?await \(supabase as any\)\.from\('claim_financials'\)/);
assert.match(home, /financialState === 'ready' \? formatClaimAmount\(amount\) : financialState === 'loading' \? 'Loading…' : 'Unavailable'/);
assert.match(home, /if \(vehicleResult.error \|\| policyResult.error \|\| externalPolicyResult.error \|\| claimResult.error \|\| taskResult.error\)/);
assert.match(home, /setFinancialState\('unavailable'\)/);
assert.match(home, /claimIdSet.has\(task.claim_id\)/);

const cache = read('lib/customer-register-cache.ts');
assert.match(cache, /TTL_MS = 15000/);
assert.match(cache, /MAX_ENTRIES = 6/);
assert.match(cache, /data.session\?\.access_token !== token/);
assert.match(cache, /generation === scope.generation/);
assert.match(cache, /entries.clear\(\)/);
for (const page of ['vehicles', 'policies']) {
  const source = read('app/customer/' + page + '.tsx');
  assert.match(source, /getOperationalCustomerContexts\(\)[\s\S]*?customerRegisterScope\(session.access_token, contexts\)[\s\S]*?readCustomerRegister/);
  assert.match(source, /writeCustomerRegister/);
  assert.match(source, /useFocusEffect\(useCallback/);
  assert.match(source, /if \(revalidating\) return/);
}

const vehicleRegister = read('app/customer/vehicles.tsx');
const policyRegister = read('app/customer/policies.tsx');
for (const source of [vehicleRegister, policyRegister, home]) {
  assert.doesNotMatch(source, /from\('(?:vehicles|policies|claims|claim_tasks|insurance_companies)'\)\.select\('\*'\)/);
}
assert.doesNotMatch(vehicleRegister, /from\('claims'\)/);
assert.match(home, /select\('id,current_status'\)/);
assert.match(home, /select\('claim_id,title'\)/);
assert.match(vehicleRegister, /select\('[^']*chassis_no,engine_no'\)/);
assert.match(policyRegister, /select\('id,name'\)/);

const lazy = read('components/customer-lazy-artwork.tsx');
const artwork = read('components/customer-vehicle-artwork.tsx');
const shell = read('components/customer-aware-ui.tsx');
assert.match(lazy, /layout\.y <= viewport\.top \+ viewport\.height \+ 200/);
assert.match(artwork, /if \(!enabled && !fitHero\) return <Image/);
assert.match(shell, /CustomerArtworkViewport\.Provider/);
assert.match(vehicleRegister, /<CustomerLazyArtworkRow key=/);
assert.match(policyRegister, /<CustomerLazyArtworkRow key=/);

assert.match(context, /resolveAccessibleContexts\(session\.user\.id, retries - 1\)/);
assert.match(context, /expectedUserId && session\?\.user\?\.id !== expectedUserId/);
