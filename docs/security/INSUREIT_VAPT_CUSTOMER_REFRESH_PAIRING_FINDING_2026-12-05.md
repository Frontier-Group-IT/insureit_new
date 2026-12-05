# INSUREIT VAPT — Customer session access/refresh token binding gap (2026-12-05)

## Finding: customer session bootstrap does not bind the supplied refresh token to the verified access-token subject

**Status:** Mitigation implemented in draft PR #5551; offline mocked handler tests passed. Real application/SDK and browser refresh lifecycle verification remains pending. **Security release decision:** NO-GO until independently retested.

### Exact affected application sources

- `apps/web-portal/app/api/customer/auth/session/route.ts`
- `apps/web-portal/app/customer/auth/session/route.ts` (identical alias)
- `apps/web-portal/middleware.ts` (refreshes selected workspace cookie on access-token invalidity)
- `apps/web-portal/app/customer/login/customer-login-form.tsx`
- `apps/web-portal/app/customer/signup/customer-signup-form.tsx`

The two session POST handlers accept independently supplied `access_token` and `refresh_token`. They use `supabase.auth.getUser(access_token)` and validate the active customer profile, then save the **unverified supplied** `refresh_token` as a separate long-lived HttpOnly cookie. The middleware later uses that refresh cookie with `/auth/v1/token?grant_type=refresh_token` and authorizes the identity of its resulting access token. This means a caller with **both** independently valid but different users' credentials may initially establish a session for customer A, but subsequently refresh into customer B. This is a credential-pair confusion / unintended session identity switching risk. The signed-in browser's normal OTP-generated credentials should be paired; this finding concerns malformed/mixed inputs accepted at the server boundary, not proof of an externally exploitable attack without access to credentials.

### Safe proof path in the disconnected Supabase runner

`scripts/security/vapt-local-two-user-storage-http.mjs` now creates two unrelated local GoTrue users A and B; verifies A's access JWT with `/auth/v1/user`, then refreshes B's opaque refresh token and verifies the resulting JWT belongs **to B, not A**. The test retains B's rotated refresh token so ordinary B session tests remain valid. It **does not** submit mixed credentials to a deployed INSUREIT server, upload customer data, or touch production. CI replay evidence must be checked before claiming this new synthetic reproduction passed.

### Mitigation implemented on the draft security branch (not deployed)

Both customer session POST endpoints now call Supabase Auth `refreshSession({refresh_token})` using a separate sessionless client **after** checking the original access token and active customer profile. The returned Auth user ID and independently verified rotated access JWT user ID must both match the original user ID; otherwise POST returns 401 and writes **zero** cookies. Auth-service exceptions return 503 without setting cookies.

On success, the endpoint stores only the **rotated access and refresh token pair**, and sends those tokens in the authenticated login response for the existing browser SDK to synchronize via `auth.setSession`. Login and signup clear the customer session cookies if SDK synchronization fails. The two route aliases are asserted byte-for-byte equal.

`scripts/security/vapt-customer-session-route-runtime.test.mjs` exercises mixed A-access/B-refresh identity, failed refresh verification, invalid refresh token, service errors, valid rotated session and cookie clearing using **mocked Supabase Auth dependencies**. `scripts/security/vapt-customer-session-contract.test.mjs` checks login/signup synchronization and server rotation guards. These tests passed in security run [#47488928286](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47488928286).

The earlier disposable A/B mixed-token HTTP reproduction passed in [#47488385767](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47488385767), but the patched Next.js route itself has **not** been exercised against a real HTTP Auth instance. Complete end-to-end testing must verify rotation/SDK event and refresh races before deployment.

### Remaining verification requirements

1. Validate the patched customer session route with real synthetic Supabase Auth credentials, including mismatched A/B tokens, invalid refresh, and normal successful login; CI presently uses mocks for the route.
2. Test SDK token synchronization, concurrent refresh, session expiry and refresh-token reuse in an isolated browser/Next.js environment; a passing source contract alone is not sufficient.
3. Deny invalid, expired, mismatched and missing credentials without writing cookies; handle upstream Auth unavailability without bypassing verification.
4. Preserve negative-route tests on future changes and add true end-to-end application tests using two disposable real Auth users and the Next.js route.
5. Regression test both Customer Web session route aliases, login/signup, middleware customer-vs-Operations scope separation, logout, and refreshing an ordinary customer session.

**Scope caveat:** Checking only the JWT subject of the supplied access token does **not** bind the refresh token. Merely comparing client-supplied IDs/claims does not solve the issue; the refresh credential must be validated server-side by the Auth service (or an equivalent authoritative server mechanism).

### Other unresolved VAPT blockers

Real Firebase-issued JWT signature verification, historical Firebase policy/function parity, full production RLS/grant/trigger parity, and app-level end-to-end authorization remain outstanding. This record is a test-only investigation and is not certification.
