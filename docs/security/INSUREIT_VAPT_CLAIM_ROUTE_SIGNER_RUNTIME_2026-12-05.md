# INSUREIT VAPT — Operations claim-document signed URL route regression (2026-12-05)

## What changed

The operations document-open handler `apps/web-portal/app/claim-documents/[id]/open/route.ts` already checks the authenticated profile, parent claim/customer consistency, effective `view_claims` permission, and either staff customer scope or partner claim-workflow scope before creating a signed URL with the **admin Storage client**.

A new **fail-closed bucket allowlist** now additionally rejects a `claim_documents.storage_bucket` value outside:

- `claim-documents`
- `policy-documents`
- `customer-documents`

The route also rejects an empty Storage path before signing, returning a generic HTTP 404. This prevents a corrupted or manipulated claim-document metadata row from using this privileged signer against an unrelated bucket. A read-only production aggregate verified all **72 current claim document metadata rows** use these three buckets (**66**, **5**, and **1** respectively); the allowlist deliberately preserves the two legitimate legacy bucket types.

## Executable unit-level authorization matrix

New `scripts/security/vapt-claim-open-runtime.test.mjs` executes the **actual committed GET handler body** using isolated mocked dependencies and verifies 12 scenarios:

1. Anonymous profile rejected before privileged lookup.
2. Missing document rejected without issuing any signed URL.
3. Orphan parent claim rejected.
4. Parent/document customer mismatch rejected.
5. Staff missing `view_claims` capability rejected.
6. Staff without customer scope rejected.
7. Intermediary without claim-workflow scope rejected.
8. Unauthorized Storage bucket rejected even when staff permissions pass.
9. Empty Storage path rejected.
10. Authorized employee signs a claim PDF for 600 seconds.
11. Authorized intermediary signs only after positive claim scope.
12. Authorized staff can still open legacy `policy-documents` and `customer-documents` claim records.

The test checks signer call count: **all denied scenarios must produce zero admin Storage signing calls**.

## CI regression repair and verified result

The old offline parity workflow was malformed in one trigger path and **did not actually execute** `scripts/security/vapt-claim-route-authorization.test.mjs`, despite previously listing it as a trigger. The workflow `.github/workflows/security-vapt-object-identity-parity.yml` was corrected to invoke both the static route-contract test and the new executable handler matrix.

[GitHub Actions run #47483147366](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47483147366) **completed successfully: 31 tests, 31 passed, 0 failed**. The offline suite also covers historic SQL source digest checks, catalog metadata comparisons and restrictive DELETE policy contract checks.

The actual browser/API route has **not** been driven against a parity-verified live local Next.js web server in this test. The dependencies are mocked, so failures in authentication middleware, real `canAccessCustomer` function behavior, proxy/cookie handling and Firebase-signed claims are outside the executed scope. Earlier local Supabase GoTrue/Storage HTTP tests remain separate.

## Deployment boundary

Changes remain in draft PR #5551 only; no production data, policies, claim files or permission grants were modified. Full production-parity VAPT assessment remains **NO-GO** until the historical missing catalog objects and live Firebase and application-level access paths are reconciled.

## Customer document-open handler runtime matrix

Added `scripts/security/vapt-customer-claim-open-runtime.test.mjs`, with eight additional tests of the **actual customer-facing GET handler body** under isolated mocked session, customer scope, claim scope, document query, and Storage signer dependencies. These ensure:

- Missing `claim` parameter, failed customer scope, or failed claim scope blocks access before the document database lookup and signing.
- Missing document, missing Storage path, or document query error blocks signing.
- Failed customer-session Storage signing returns denial rather than redirect.
- Authorized requests must apply exact `id`, `claim_id`, and `customer_id` query filters before the short-lived customer-session signed URL is issued.

The offline parity workflow now executes **both** the operations and customer route runtime matrices, as well as the route source-order contract tests. [GitHub Actions run #47483263841](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47483263841) completed successfully: **39 tests, 39 passed, zero failed**.

These mocked tests are not equivalent to a live HTTP test against Next.js authentication cookies, Firebase tokens, middleware and the actual API. They form an automated route regression guard while those wider application and identity-path tests remain outstanding. Production data and policy grants remain untouched.
