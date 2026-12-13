# INSUREIT VAPT — Customer session route authorization regression (2026-12-05)

## Verified continuation baseline

On commit `abbf302000857fee46e8bbf1fc50bb6cbbf899f8`, the following workflows all passed:
- Disposable 606-migration / priority Firebase reconstruction / real local Supabase Auth + Storage HTTP suite: [run #47486071384](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47486071384).
- Offline security regression: [run #47486074650](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47486074650).
- Full web portal: [run #47486074746](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47486074746).

## New isolated route tests

The Customer Web has **two** session cookie endpoints:

- `app/api/customer/auth/session/route.ts`
- `app/customer/auth/session/route.ts`

`scripts/security/vapt-customer-session-route-runtime.test.mjs` asserts both are identical and executes the route handler with mocked Supabase Auth and profile lookup dependencies. It covers:

1. Invalid JSON payload denial (400).
2. Missing session token denial (400).
3. Missing/invalid authenticated user denial (401).
4. Missing profile denial (401).
5. Inactive customer profile denial (403).
6. Noncustomer profile denial (403).
7. Auth service unavailable denial (503).
8. Valid active customer receives scoped HttpOnly, Secure (production), SameSite=Lax customer cookies.
9. Logout clears all three customer cookie values with zero max age.

All denial cases require **zero cookie writes**. GitHub Actions executes this suite alongside previous customer account-scope checks, customer document signer checks, and historical security contract tests. [Successful offline regression run #47486768038](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47486768038).

## Security boundaries and outstanding verification

- These route tests execute the committed TypeScript handler body with mocked dependencies. They **do not** verify the integrity or revocation of a real Supabase refresh token, prove Next.js middleware/cookie behavior under a real browser, or validate a Firebase-issued JWT signature.
- The earlier full disposable HTTP test used **real locally signed Supabase Auth JWTs** and cross-customer PostgREST / Storage requests; this is an independent layer of evidence, not an end-to-end production application test.
- The customer web session uses Supabase Auth `getUser()`; the separate Firebase identity-link PostgreSQL helper path requires its own real external-token verification tests and completed historical parity assessment.
- Full production catalog/security parity remains **NO-GO**. The missing or divergent policies, functions, grants and triggers still require full reconciliation. Do not claim certification based on these passing controls.
- The two session cookie routes presently verify the access token and customer profile before setting cookies; separately prove refresh-token binding/rotation before calling the complete session lifecycle secure.

**Change boundary:** Only this draft PR and disconnected test runners were modified. No live customers, production database schema, live Storage content, or deployed portal were modified.
