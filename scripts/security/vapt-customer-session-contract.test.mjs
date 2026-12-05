import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const base = new URL('../../apps/web-portal/', import.meta.url);
const read = path => readFileSync(new URL(path, base), 'utf8');
const server = read('lib/auth-server.ts');
const customer = read('lib/customer-web.ts');
const scope = read('lib/customer-web-data.ts');
const auth = read('lib/auth.ts');

function ordered(source, gates) {
  let position = 0;
  for (const [name, pattern] of gates) {
    const match = source.slice(position).match(pattern);
    assert.ok(match, 'Missing or out-of-order customer session gate: ' + name);
    position += match.index + match[0].length;
  }
}

test('customer credential reads a separate server-side cookie', () => {
  assert.match(server, /getCustomerServerAccessToken\s*=\s*cache\(async/);
  assert.match(server, /cookieStore\.get\(customerAccessTokenCookie\)\?\.value/);
  assert.match(server, /getServerAccessToken\s*=\s*cache\(async/);
  assert.match(server, /cookieStore\.get\(accessTokenCookie\)\?\.value/);
  assert.match(server, /createCustomerServerSupabaseClient[\s\S]*?createSupabaseWithAccessToken\(await getCustomerServerAccessToken\(\)\)/);
  assert.match(auth, /storageKey: "insureit-customer-web-auth"/);
});

test('customer account resolution requires verified Supabase user and active customer profile', () => {
  ordered(customer, [
    ['customer token', /getCustomerServerAccessToken\(\)/],
    ['missing token reject', /if \(!accessToken\) redirect\("\/customer\/login"\)/],
    ['server auth verification', /supabase\.auth\.getUser\(accessToken\)/],
    ['invalid user reject', /if \(userError \|\| !authUser\)/],
    ['profile bound to verified subject', /\.eq\("id", authUser\.id\)/],
    ['inactive or noncustomer role reject', /if \(profileError \|\| !profile\?\.is_active \|\| profile\.role !== "customer"\)/],
    ['direct accounts filtered to verified profile', /\.eq\("profile_id", user\.id\)/],
    ['active memberships filtered to verified profile', /\.eq\("profile_id", user\.id\)[\s\S]*?\.eq\("status", "active"\)/],
  ]);
});

test('requested account must be in verified session account list', () => {
  ordered(scope, [
    ['server-derived session', /await getCustomerWebSession\(\)/],
    ['selected account from allowed list', /session\.accounts\.find\(\(item\) => item\.id === requested\)/],
    ['deny nonmember account', /if \(!account\) notFound\(\)/],
  ]);
});
