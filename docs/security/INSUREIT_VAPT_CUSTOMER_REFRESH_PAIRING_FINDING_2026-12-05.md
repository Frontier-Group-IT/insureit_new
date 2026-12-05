# INSUREIT VAPT — Customer session access/refresh token binding gap (2026-12-05)

## Finding: customer session bootstrap does not bind the supplied refresh token to the verified access-token subject

**Status:** Open finding; no customer session route has been modified. **Security release decision:** NO-GO until resolved and independently retested.

### Exact affected application sources

- `apps/web-portal/app/api/customer/auth/session/route.ts`
- `apps/web-portal/app/customer/auth/session/route.ts` (identical alias)
- `apps/web-portal/middleware.ts` (refreshes selected workspace cookie on access-token invalidity)
- `apps/web-portal/app/customer/login/customer-login-form.tsx`
- `apps/web-portal/app/customer/signup/customer-signup-form.tsx`

The two session POST handlers accept independently supplied `access_token` and `refresh_token`. They use `supabase.auth.getUser(access_token)` and validate the active customer profile, then save the **unverified supplied** `refresh_token` as a separate long-lived HttpOnly cookie. The middleware later uses that refresh cookie with `/auth/v1/token?grant_type=refresh_token` and authorizes the identity of its resulting access token. This means a caller with **both** independently valid but different users' credentials may initially establish a session for customer A, but subsequently refresh into customer B. This is a credential-pair confusion / unintended session identity switching risk. The signed-in browser's normal OTP-generated credentials should be paired; this finding concerns malformed/mixed inputs accepted at the server boundary, not proof of an externally exploitable attack without access to credentials.

### Safe proof path in the disconnected Supabase runner

`scripts/security/vapt-local-two-user-storage-http.mjs` now creates two unrelated local GoTrue users A and B; verifies A's access JWT with `/auth/v1/user`, then refreshes B's opaque refresh token and verifies the resulting JWT belongs **to B, not A**. The test retains B's rotated refresh token so ordinary B session tests remain valid. It **does not** submit mixed credentials to a deployed INSUREIT server, upload customer data, or touch production. CI replay evidence must be checked before claiming this new synthetic reproduction passed.

### Remediation requirements (not yet implemented)

1. Validate the refresh credential's actual authenticated user and reject a pair unless it matches the verified access-token user **before** setting any cookies.
2. If validation consumes/rotates a refresh token, persist the newly issued paired tokens, never the spent token. Synchronize the Supabase browser SDK's saved session carefully or redesign login bootstrap to avoid browser/server refresh races; the current UI uses SDK tokens after OTP verification.
3. Deny invalid, expired, mismatched and missing credentials without writing cookies; handle upstream Auth unavailability without bypassing verification.
4. Add route runtime tests that submit A access/B refresh and verify **zero cookie writes**, then add disposable end-to-end tests that authenticate two real local users and verify stable identity after refresh.
5. Regression test both Customer Web session route aliases, login/signup, middleware customer-vs-Operations scope separation, logout, and refreshing an ordinary customer session.

**Scope caveat:** Checking only the JWT subject of the supplied access token does **not** bind the refresh token. Merely comparing client-supplied IDs/claims does not solve the issue; the refresh credential must be validated server-side by the Auth service (or an equivalent authoritative server mechanism).

### Other unresolved VAPT blockers

Real Firebase-issued JWT signature verification, historical Firebase policy/function parity, full production RLS/grant/trigger parity, and app-level end-to-end authorization remain outstanding. This record is a test-only investigation and is not certification.
