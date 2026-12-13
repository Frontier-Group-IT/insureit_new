# INSUREIT VAPT — Claim Storage metadata isolation and policy parity (2026-12-05)

## Changes under draft PR #5551

The disposable two-Firebase-customer test `scripts/security/vapt-disposable-firebase-two-approved-identities.sql` now adds **two synthetic `storage.objects` metadata rows**, each with a synthetic `claim-documents` bucket/customer/claim path, in the same transaction that inserts synthetic users, profiles, customers, claims, and document metadata.

After switching to the isolated `authenticated` role and fabricated JWT claims, it asserts that customer A cannot SELECT customer B's Storage metadata row and vice versa. The transaction ends with **ROLLBACK**; there are no Storage uploads or real file contents. The direct `storage.objects` test uses actual SQL policies available in the clean replay, and will fail if a cross-customer object becomes visible under these fixture identities.

Because different application authentication paths can deliberately use signed URLs and service-role actions, **this test is not evidence that an authorized customer can download a file through the real Storage API**, nor does it prove the correctness of token cryptographic verification, real API signers or staff/partner scopes.

## Read-only production Storage SELECT definition comparison

`scripts/security/vapt-storage-claim-policy-parity.sql` compares hashes of four production `storage.objects` SELECT policies, without returning policy predicate text or object paths:

- `Portal claim users can read claim document files`
- `claim document objects hierarchy read`
- `claim_document_objects_read_accessible_customer`
- `partner scoped claim document preview`

The digest combines policy mode, SQL command, target roles, USING expression and WITH CHECK expression. The comparison is run on the **untouched 606-file baseline** before Firebase overlay reconstruction. A missing/changed policy is reported explicitly; it does **not** silently become a pass. This Storage comparison is a diagnostic gate; the seven selected public-policy comparisons after reconstruction are separately configured to fail CI on any metadata mismatch.

## Security observations and boundaries

Production's `claim-documents` bucket is private, but its `Portal claim users can read claim document files` policy is broadly permissive for users satisfying `is_claim_portal_user()`. Other permissive SELECT policies do not narrow it. Whether that is excessive depends on the intended staff visibility scope (all claims vs. branch/assignment-specific). **This remains a review item, not a confirmed exploit.**

The operations and customer web routes include authorization checks before generating signed URLs, and the draft PR adds parent-claim/customer consistency validation in the staff route. Direct authenticated Storage API access must still be tested with locally issued synthetic signed JWTs, permitted Storage objects, two synthetic customers and a synthetic staff role in a disposable, authorization-parity-verified test environment.

### Evidence control

- No production Auth users, files, signed URLs, Storage objects or customer records were created or read.
- No production SQL, RLS or roles were changed.
- The test script does not run in production or in the main migrations directory.
- Overall full production authorization parity remains **NO-GO**, despite prior seven exact public-policy metadata matches and synthetic table isolation passes.

Latest test results should be checked against the branch CI run before marking these new Storage assertions as passed.

## Executed CI evidence — 2026-12-05

[Run #47479698889](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47479698889) **completed successfully**, including cleanup of its disposable Supabase containers. Verified steps:

- The **606-file isolated replay and reset** completed, and the unchanged baseline fingerprint was captured.
- Four selected `storage.objects` SELECT policy metadata digests matched the read-only production snapshot **4/4** (claim portal user, hierarchy read, accessible customer, partner scoped preview).
- The six original critical policy identities remain absent from the **untouched** baseline; staging full production parity remains NO-GO.
- The test-only Firebase reconstruction and unmapped-claims checks passed.
- Two approved synthetic customer identities successfully passed both public-table claim/policy-document access assertions and the new **cross-customer `storage.objects` metadata visibility denial** assertions.
- All seven selected reconstructed public-table RLS metadata digests matched production **7/7**. The workflow now **fails closed** if any of the seven digest checks do not match or the expected seven rows are absent.
- Test identities, claims, policies, document metadata and ephemeral permission adjustments were rollback-only.

### Test-environment grant reconciliation

The first attempt at a direct Storage RLS query stopped with missing disposable `authenticated` SELECT/EXECUTE permissions (first on `customer_onboarding_applications`). A read-only audit of production grant metadata found these functions/tables permitted in production. Only matching grants were added **inside the rollback-only synthetic transaction** so that global Storage RLS policies can evaluate. No grants were made persistent and no production permissions were changed.

**Do not interpret this as successful signed URL enforcement.** The test did not upload file bytes, invoke Storage HTTP API authorization or test locally signed tokens cryptographically. It is an isolated SQL RLS test using fabricated PostgreSQL JWT claims. A complete end-to-end signed-URL check and full historical schema/ACL reconciliation remain outstanding.
