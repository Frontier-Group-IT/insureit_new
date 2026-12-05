# INSUREIT VAPT — Customer session access/refresh token binding gap (2026-12-05)

## Finding: customer session bootstrap does not bind the supplied refresh token to the verified access-token subject

**Status:** Mitigation implemented in draft PR #5551. Mocked runtime, disposable real GoTrue adapter, **real Next.js route HTTP and middleware refresh**, and earlier full portal CI passed. Actual browser SDK state synchronization and concurrent refresh behavior remain outstanding. **Security release decision:** NO-GO until independent end-to-end retesting.

### Exact affected application sources

- `apps/web-portal/app/api/customer/auth/session/route.ts`
- `apps/web-portal/app/customer/auth/session/route.ts` (identical alias)
- `apps/web-portal/middleware.ts` (refreshes selected workspace cookie on access-token invalidity)
- `apps/web-portal/app/customer/login/customer-login-form.tsx`
- `apps/web-portal/app/customer/signup/customer-signup-form.tsx`

The two session POST handlers accept independently supplied `access_token` and `refresh_token`. They use `supabase.auth.getUser(access_token)` and validate the active customer profile, then save the **unverified supplied** `refresh_token` as a separate long-lived HttpOnly cookie. The middleware later uses that refresh cookie with `/auth/v1/token?grant_type=refresh_token` and authorizes the identity of its resulting access token. This means a caller with **both** independently valid but different users' credentials may initially establish a session for customer A, but subsequently refresh into customer B. This is a credential-pair confusion / unintended session identity switching risk. The signed-in browser's normal OTP-generated credentials should be paired; this finding concerns malformed/mixed inputs accepted at the server boundary, not proof of an externally exploitable attack without access to credentials.

### Safe proof path in the disconnected Supabase runner

`scripts/security/vapt-local-two-user-storage-http.mjs` now creates two unrelated local GoTrue users A and B; verifies A's access JWT with `/auth/v1/user`, then refreshes B's opaque refresh token and verifies the resulting JWT belongs **to B, not A**. The test retains B's rotated refresh token so ordinary B session tests remain valid. It **does not** submit mixed credentials to a deployed INSUREIT server, upload customer data, or touch production. The original reproduction passed in [run #47488385767](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47488385767).

### Mitigation implemented on the draft security branch (not deployed)

Both customer session POST endpoints now call Supabase Auth `refreshSession({refresh_token})` using a separate sessionless client **after** checking the original access token and active customer profile. The returned Auth user ID and independently verified rotated access JWT user ID must both match the original user ID; otherwise POST returns 401 and writes **zero** cookies. Auth-service exceptions return 503 without setting cookies.

On success, the endpoint stores only the **rotated access and refresh token pair**, and sends those tokens in the authenticated login response for the existing browser SDK to synchronize via `auth.setSession`. Login and signup clear the customer session cookies if SDK synchronization fails. The two route aliases are asserted byte-for-byte equal.

`scripts/security/vapt-customer-session-route-runtime.test.mjs` exercises mixed A-access/B-refresh identity, failed refresh verification, invalid refresh token, service errors, valid rotated session and cookie clearing using **mocked Supabase Auth dependencies**. `scripts/security/vapt-customer-session-contract.test.mjs` checks login/signup synchronization and server rotation guards. These tests passed in security run [#47488928286](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47488928286).

The patched customer session handler body is now tested against **real local GoTrue HTTP and PostgREST**, using a minimal adapter for Supabase SDK/NextResponse APIs. Two disposable active customer profiles are independently verified; A/A and B/B tokens succeed, A/B mixed credentials and invalid refresh are denied with zero cookies, and rotated access token identities match their owners. Disposable full replay [#47494783717](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47494783717) **passed**, including this integration test. This does **not** execute a deployed Next.js route or actual browser SDK. Complete end-to-end testing must still verify the real route, SDK sync events and refresh races before deployment.

The first real-Auth adapter replay exposed a disposable-only missing `authenticated EXECUTE` permission on `public.can_access_profile(uuid,uuid)` (PostgREST HTTP 403, PostgreSQL 42501). Read-only production catalog verification confirmed `authenticated` has EXECUTE privilege on `public.can_access_profile(uuid,uuid)` and `public.customer_firebase_profile_id()`; the synthetic test fixture now explicitly applies these known permissions locally. Neither production grants nor migrations were modified.

### Further disconnected real-Auth regression evidence

[Replay #47495777666](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47495777666) passed two consecutive customer refresh rotations, forged access-token rejection without consuming the existing valid refresh token, and the isolated customer-cookie logout handler.

[Replay #47496332322](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47496332322) passed the authorization-revalidation test added in commits `3f44a0e` and `987b6cb`: a synthetic customer's `is_active=false` profile and subsequently non-customer `manager` role both prevent Customer Web session bootstrap with zero cookie writes and without consuming a valid refresh credential. Restoring the active customer profile lets the same disposable test account establish a valid rotated session again. The profile changes were applied only to synthetic rows in the disconnected local database and cleaned up.

These pass results validate the **route-handler body through the local HTTP Auth/PostgREST adapter**, not a real Next.js server, browser events, middleware refresh racing, or Firebase-issued JWT signatures.

### First full Next.js route-over-HTTP verification

Disposable replay [#47504131112](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47504131112) passed with `npm ci` installed in the isolated runner and a real Next.js development HTTP server bound to `127.0.0.1:3093`. The test in `scripts/security/vapt-customer-session-next-http.mjs` calls the actual compiled `/api/customer/auth/session` and `/customer/auth/session` routes with two real local GoTrue users and `supabase-js`, proving valid A/A and B/B cookies, malformed/missing/invalid-refresh rejection, cross-user mismatch rejection with no cookies, `Cache-Control: no-store`, and logout cookie clearing. No production or remote credentials are configured. The server's entire process group is terminated after the test.

**Remaining boundary:** This is real Next.js route HTTP in a disposable CI environment, **not** a Playwright browser session. The follow-on real middleware test (commits `ad91f1b` and `066a13d`) **passed** in [disposable replay #47504846408](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47504846408): a valid cookie redirects `/customer/login` to `/customer/home`, while an invalid access cookie paired with a valid refresh cookie is rotated by actual Next.js middleware, reverified against local GoTrue, and issued only in the customer-specific cookie trio without changing identity. A mixed B-access/A-refresh request after middleware rotation is rejected with no cookies. The test server deliberately **omits** `SUPABASE_SERVICE_ROLE_KEY` so the middleware correctly falls back to the local anonymous API key and the verified user's JWT; setting it to an empty string had incorrectly caused a 200 login response in the initial test harness. Production middleware code was not modified.

### Supabase browser SDK state synchronization exercised with actual local Auth

In commit `a2b49a3`, the real Next.js disposable HTTP test now creates an actual `@supabase/supabase-js` client using an isolated browser-style in-memory storage adapter. It passes the verified server-rotated token pair to `auth.setSession` as the Customer Login/Signup UI does, asserts the correct customer ID and stored tokens, executes an explicit `auth.refreshSession()` against real local GoTrue, verifies the next rotated refresh token is persisted, and checks that local `signOut` clears the stored session.

The full disposable run [#47505861952](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47505861952) **passed** the SDK test and earlier real Next.js route/middleware tests. This is real SDK code and local Auth HTTP, but there is **no actual browser engine**, OTP form interaction, page reload/navigation, automatic refresh timer, or concurrent refresh race in this test. Do not claim a complete browser end-to-end or certification pass.

### Open Chromium protected-home redirect finding — not yet passed

A real Chromium Playwright test was introduced using disposable local GoTrue and Next.js in commits `cc2883f`, `05dafa4`, `567af2f`, and `4c6d6f8`. Initial test-runner blockers (Playwright Ubuntu version incompatibility and monorepo npm dependency-resolution collision) were fixed by pinning the disposable runner to Ubuntu 24.04 and installing Playwright separately under `RUNNER_TEMP`. **Chromium does launch** and accepts synthetic Customer Web cookies.

The browser test currently **fails**, not a certification pass. See [replay #47509580471](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47509580471). The authenticated `/customer/login` middleware responds HTTP 307 to `/customer/home`, but browser navigation to `/customer/home` responds HTTP 307 back to `/customer/login`; direct authenticated `/customer/home` HTTP probing returned HTTP 500. Response tracing showed no cookie-clearing `Set-Cookie` header on the home redirect. The exact cause—protected page SSR identity/cookie handling versus disposable page data/runtime dependencies—is unresolved. **Do not interpret the earlier real middleware/API route pass as a full protected page browser test pass.** Credentials are never printed in CI diagnostic output.

Until this failsafe test is green, keep PR #5551 draft, with no deployment or merge; do not loosen `getCustomerWebSession` access checks or use a mock protected page as proof of full home-page authorization.

### Remaining verification requirements

1. Verify true browser lifecycle behavior and UI token synchronization using Playwright or a comparable isolated browser; the actual SDK's `setSession`/refresh/storage behavior now passes in an in-memory adapter but browser events, navigation and refresh races remain untested.
2. Test SDK token synchronization, concurrent refresh, session expiry and refresh-token reuse in an isolated browser/Next.js environment; a passing source contract alone is not sufficient.
3. Deny invalid, expired, mismatched and missing credentials without writing cookies; handle upstream Auth unavailability without bypassing verification.
4. Preserve positive and negative route tests on future changes, and execute a true isolated Next.js/server/browser end-to-end test with two disposable real Auth users.
5. Regression test both Customer Web session route aliases, login/signup, middleware customer-vs-Operations scope separation, logout, and refreshing an ordinary customer session.

**Scope caveat:** Checking only the JWT subject of the supplied access token does **not** bind the refresh token. Merely comparing client-supplied IDs/claims does not solve the issue; the refresh credential must be validated server-side by the Auth service (or an equivalent authoritative server mechanism).

### Other unresolved VAPT blockers

Real Firebase-issued JWT signature verification, historical Firebase policy/function parity, full production RLS/grant/trigger parity, and app-level end-to-end authorization remain outstanding. This record is a test-only investigation and is not certification.
