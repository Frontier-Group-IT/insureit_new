# INSUREIT VAPT — Claim document Storage scope review (2026-12-04)

**Status: Potential broad staff SELECT scope. Not a confirmed breach or user-data exposure. Production queries were read-only.**

## Production configuration facts

The existing private `claim-documents` bucket has `public=false`. The `storage.objects` table has RLS enabled. Read-only `pg_policies` inspection identified **13 policy predicates referencing this bucket** across SELECT, INSERT, UPDATE and DELETE commands.

A SELECT policy named **`Portal claim users can read claim document files`** has:
- `PERMISSIVE` mode, `{public}` target role and predicate `bucket_id='claim-documents' AND is_claim_portal_user()`.
- No per-document `claim_id`, `customer_id`, or policy document-ownership relationship in that predicate itself.

The `public.is_claim_portal_user()` helper:
- Is `SECURITY DEFINER` and checks `auth.uid()` against an active `public.profiles` staff entry.
- Permits the role names `manager`, `claim_processor`, `admin`, `super_admin`, `it_super_user`, and `it_user`.
- Has `EXECUTE` available to `authenticated`, but **not** to `anon`; the `{public}` policy target by itself does not establish anonymous file access.
- The `storage.objects` SELECT table grant exists for both `anon` and `authenticated`. Grant + policy metadata alone do **not** establish exploitable access.

A separate permissive SELECT policy, `claim_document_objects_read_accessible_customer`, checks a customer UUID prefix on object name and calls `can_access_customer`. Another, `partner scoped claim document preview`, joins against scoped `claim_documents` rows. **Permissive PostgreSQL SELECT policies combine using OR**, so these narrower policies do not automatically constrain the broad claim-portal policy.

## Disposable semantic reproduction

[GitHub Actions run #47386825050](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47386825050) passed tests against *synthetic PostgreSQL 16*:

- `scripts/security/vapt-synthetic-rls-semantics.sql`: customer A/B ownership, mismatched claim-document relationship, restrictive DELETE semantics.
- `scripts/security/vapt-synthetic-storage-policy-or.sql`: a separate tenant-scoped permissive policy does not narrow a broad permissive portal-role policy; simulated manager can see both synthetic objects, while simulated customer remains scoped to one.

This **tests PostgreSQL policy composition only**. It does not reproduce the actual customer Firebase JWT flow, signed URL API issuance, Storage backend behavior, historical function definitions, or production staff permissions.

## VAPT classification

**Potential authorization policy scope gap — requires intended-role access review**. A manager/claim processor may be intentionally authorized to access all claim documents in a centralized portal. If the intended permission model restricts to assigned claims, the broad predicate could be inconsistent with that model. Do not call this a confirmed vulnerability without safe, authorized end-to-end tests and product-owner permission requirements.

## Recommended continuation

1. Confirm expected claim-document visibility by role, office, branch, assigned claim and customer, including whether managers are intentionally global.
2. Verify the real API uses the authenticated RLS path (versus a privileged service-role signing path), and test cross-branch/claim access with **synthetic Storage objects and synthetic staff accounts only in parity-verified disposable staging**.
3. Evaluate whether existing narrower `storage.objects` policies should apply to all portal staff through a shared access helper; prepare a separate, reviewed migration only if actual requirements call for narrower access.
4. Keep staging parity **NO-GO** while the previously documented 0/6 missing critical policies and other catalog differences remain unresolved.

Reproduce the read-only metadata check with `scripts/security/vapt-claim-storage-policy-scope-readonly.sql`.

**No production files, objects, claim records, user accounts, storage permissions or RLS policies were read/written beyond PostgreSQL catalog metadata, and no live endpoint was probed.**
