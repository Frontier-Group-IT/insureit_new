# INSUREIT VAPT — Claim document signed URL and delete path review (2026-12-04)

## Purpose and limits

Read-only review of the existing web-portal routes and corresponding database RPC metadata. The goal is to identify whether application endpoints issue signed Storage URLs or use service-role DELETE **without first checking caller scope**. It does not constitute a runtime penetration test or a guarantee that other routes are safe.

## Reviewed paths

1. `apps/web-portal/app/claim-documents/[id]/open/route.ts`:
   - Obtains the authenticated profile and denies absent profile.
   - Looks up the requested `claim_documents` metadata through an admin client.
   - Allows employees only if both `view_claims` and `canAccessCustomer(profile.id,profile.role,document.customer_id,'view_claims')` succeed, or partners if `canOpenClaimWorkflowResource(document.claim_id)` succeeds.
   - Issues a ten-minute signed URL with admin Storage **only after** one of those branches passes.
   - Remaining review: verify that the claim document's `customer_id` actually belongs to the linked claim and that the staff customer's effective scope is correct for office/team/assigned claim. These cannot be established from route source alone.

2. `apps/web-portal/app/customer/claim-documents/[id]/open/route.ts`:
   - Resolves customer account and claim scope before querying document.
   - Uses customer-session Supabase client and matches `id`, `claim_id` and `customer_id`.
   - Creates the 60-second signed URL only after scoped lookup succeeds.
   - Does **not** create an admin client for this route.

3. `apps/web-portal/lib/claim-workflow-access.ts`:
   - Employee mutation requires `manage_claims` and customer scope before admin mutations.
   - Partner mutation requires an authenticated call to `partner_app_claim_detail` first.
   - Production read-only RPC metadata confirms `partner_app_claim_detail(uuid)` returns **scalar jsonb**, is `SECURITY DEFINER`, checks `partner_app_claim_in_scope`, and raises SQLSTATE `42501` for an out-of-scope claim. No customer records or RPC calls were executed during review.

4. `apps/web-portal/app/customer/(protected)/claims/[id]/stage/[stage]/delete-document-action.ts`:
   - Resolves customer account and claim before opening an admin client.
   - Both customer-delete actions filter by exact document, claim and customer, require pending verification status, and condition the deletion on `verification_status='pending'` to reduce races.
   - Includes stage restrictions and extra storage-path/reference validation. Some shared policy documents are detached without deleting shared bytes.
   - This explains why customer service-action deletion can operate despite an authenticated-only RLS DELETE rule that requires IT Super User: the **admin** path enforces application-level checks instead. This is not evidence that a direct customer JWT DELETE succeeds.

## Newly added static checks

`scripts/security/vapt-claim-route-authorization.test.mjs` checks that authentication, claim/customer scope and document status conditions appear before signed-URL issuance or privileged deletion, and that the partner scoped RPC remains checked. It runs with `node --test` from the VAPT regression CI workflow. **Static source assertions are change detectors, not functional/security proofs** and do not validate all call paths or implementations of helper functions.

## Remaining concerns

- The broad `storage.objects` policy `Portal claim users can read claim document files` is still permissive and not claim-specific; separate narrow permissive policies do not reduce its scope.
- Confirm intended role/branch/claim access and test whether direct authenticated Storage requests (not routed through these web endpoints) permit overly broad object access, **using synthetic accounts and Storage objects on parity-verified staging only**.
- Validate consistency of `claim_documents.customer_id` and the linked `claims.customer_id` for the staff signing route. A stale or mismatched document customer field could affect its current staff scope decision.
- The historical 0/6 critical policy identity gap in clean replay remains an **authorization-parity NO-GO**.

No production rows, Storage objects, URLs, customer sessions or permissions were modified.

## Follow-up hardening committed on PR #5551

**Code fix:** `apps/web-portal/app/claim-documents/[id]/open/route.ts` now reads the document's parent `claims` row through the existing admin client and returns the same generic 404 if the parent claim is missing or its `customer_id` does not match `claim_documents.customer_id`. The staff `canAccessCustomer` check now uses the authoritative parent claim's customer ID, not only the denormalized document field.

- The check executes **before** the staff/partner authorization branches and before any admin Storage `createSignedUrl`.
- A mismatched orphan/corrupt record cannot be signed through this route merely because its document metadata refers to an accessible customer.
- Existing customer-owned and correctly linked documents retain the same authorization decisions. The new parent-row read introduces one additional claim-metadata query per open request.
- `scripts/security/vapt-claim-route-authorization.test.mjs` now asserts the parent claim lookup, consistency guard and authoritative customer permission check occur before signed-URL creation.
- This prevents one inconsistent-data authorization path; **it does not validate production records** nor confirm Storage signed-URL endpoint scope in parity staging.

This correction is code-only on the draft PR. It has **not** been merged or deployed to production.

## Production impact preflight (read-only aggregate)

Before deployment, a read-only aggregate query compared the parent claim `customer_id` with the denormalized `claim_documents.customer_id` across production rows. Result: **72 claim documents, 0 missing parent claims, 0 mismatched customer IDs** at the time of inspection. No customer IDs, claim IDs, document paths, document bytes or personal information were returned. The proposed additional check therefore has **no known existing record blocked** in this snapshot; future or concurrent data changes still require monitoring.
