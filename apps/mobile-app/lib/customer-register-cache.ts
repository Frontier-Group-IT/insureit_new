import { supabase } from './supabase';
import type { CustomerAccountContext } from './customer-context';

// Memory only, never persisted. Exact session and freshly verified operational scope
// are required before reading. Background refresh always uses live RLS.
const TTL_MS = 15000;
const MAX_ENTRIES = 6;
type CacheEntry = { expires: number; value: unknown };
const entries = new Map<string, CacheEntry>();
let generation = 0;
let activeToken: string | null = null;
export function clearCustomerRegisterCache() {
  entries.clear();
  generation++;
}
supabase.auth.onAuthStateChange((_event, session) => {
  const next = session?.access_token ?? null;
  if (next !== activeToken) {
    activeToken = next;
    clearCustomerRegisterCache();
  }
});
export async function customerRegisterScope(token: string, contexts: CustomerAccountContext[]) {
  const { data, error } = await supabase.auth.getSession();
  if (error || data.session?.access_token !== token || !contexts.length) return null;
  if (activeToken !== token) {
    clearCustomerRegisterCache();
    activeToken = token;
  }
  return { token, generation, key: JSON.stringify(contexts.map(c => [c.customer_id, c.membership_id, c.membership_role, c.access_source, c.group_customer_id, c.partner_type])) };
}
type Scope = NonNullable<Awaited<ReturnType<typeof customerRegisterScope>>>;
export function isCustomerRegisterScopeCurrent(scope: Scope) {
  return activeToken === scope.token && generation === scope.generation;
}
export function readCustomerRegister<T>(scope: Scope, screen: string): T | undefined {
  if (!isCustomerRegisterScopeCurrent(scope)) return;
  const key = screen + ':' + scope.key;
  const entry = entries.get(key);
  if (!entry) return;
  if (entry.expires <= Date.now()) { entries.delete(key); return; }
  return entry.value as T;
}
export function writeCustomerRegister<T>(scope: Scope, screen: string, value: T) {
  if (!isCustomerRegisterScopeCurrent(scope)) return;
  const key = screen + ':' + scope.key;
  entries.delete(key);
  entries.set(key, { expires: Date.now() + TTL_MS, value });
  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest === undefined) break;
    entries.delete(oldest);
  }
}
