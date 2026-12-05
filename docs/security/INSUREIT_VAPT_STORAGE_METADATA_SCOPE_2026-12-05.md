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
