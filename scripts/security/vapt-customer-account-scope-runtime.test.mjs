import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../../apps/web-portal/lib/customer-web-data.ts', import.meta.url), 'utf8');
const begin = source.indexOf('export async function resolveCustomerWebScope(');
const end = source.indexOf('\nexport const loadCustomerWebVehicles', begin);
assert.ok(begin >= 0 && end > begin, 'Customer scope function boundary changed');
const fn = source.slice(begin, end)
  .replace(
    'export async function resolveCustomerWebScope(accountId?: string | null): Promise<CustomerWebScope>',
    'async function resolveCustomerWebScope(accountId)'
  );
assert.ok(fn.startsWith('async function resolveCustomerWebScope('), 'Unexpected scope signature');
assert.doesNotMatch(fn, /\bexport\b|Promise<CustomerWebScope>/);
const make = new Function('getCustomerWebSession', 'notFound', fn + '\nreturn resolveCustomerWebScope;');

const a = { id: 'account-a' };
const b = { id: 'account-b' };
function setup(accounts, primary = 'account-a') {
  let sessions = 0;
  let denied = 0;
  const resolve = make(
    async () => { sessions++; return {accounts, primary_customer_id:primary}; },
    () => { denied++; throw new Error('NEXT_NOT_FOUND'); }
  );
  return { resolve, get sessions(){return sessions}, get denied(){return denied} };
}

test('explicit permitted customer account is selected', async () => {
  const x = setup([a,b]);
  const result = await x.resolve('account-b');
  assert.equal(result.account.id, 'account-b');
  assert.equal(x.sessions, 1);
  assert.equal(x.denied, 0);
});

test('cross-account ID fails closed despite an active session', async () => {
  const x = setup([a]);
  await assert.rejects(x.resolve('account-b'), /NEXT_NOT_FOUND/);
  assert.equal(x.denied, 1);
});

test('default selection chooses only permitted primary account', async () => {
  const x = setup([a,b], 'account-b');
  const result = await x.resolve();
  assert.equal(result.account.id, 'account-b');
});

test('unknown primary falls back only to first permitted account', async () => {
  const x = setup([a,b], 'account-outside');
  const result = await x.resolve();
  assert.equal(result.account.id, 'account-a');
});

test('empty permitted accounts always denies, including requested ID', async () => {
  const x = setup([]);
  await assert.rejects(x.resolve('account-a'), /NEXT_NOT_FOUND/);
  assert.equal(x.denied, 1);
});
