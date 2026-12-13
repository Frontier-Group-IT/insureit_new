# INSUREIT VAPT — Synthetic two-customer RLS semantics test (2026-12-04)

## Executed proof, not production parity

[GitHub Actions synthetic PostgreSQL run #47386473065](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47386473065) **passed**, including cleanup of its PostgreSQL 16 service container.

This uses deliberately isolated synthetic tables, synthetic identities, a synthetic `vapt_synthetic_authenticated` role, and synthetic claim/document UUIDs. The SQL source is `scripts/security/vapt-synthetic-rls-semantics.sql`, executed only by `.github/workflows/security-vapt-synthetic-rls.yml` against `synthetic_vapt` on a local GitHub Actions service. It does **not** connect to Supabase, use live keys, read tenant data, or modify production.

### Test cases exercised

| Scenario | Expected | Observed |
|---|---|---|
| Customer A reads own document | One own document | PASS |
| Customer A reads customer B's document | No access | PASS |
| Customer B reads own document | One own document | PASS |
| Customer B reads customer A's document | No access | PASS |
| Claimed customer_id mismatches linked claim.customer_id | Not visible to either synthetic customer | PASS |
| Customer A attempts direct DELETE despite permissive ownership policy | RESTRICTIVE role check denies | PASS |
| Customer B attempts DELETE of A's document | No row deleted | PASS |
| Simulated IT Super User deletes its authorized document | Exactly one row deleted | PASS |

The synthetic predicates model only the ownership linkage and PERMISSIVE/RESTRICTIVE composition observed during the **read-only** production metadata review. They **do not reproduce** the real `customer_firebase_can_read_customer` helper, Firebase JWT signature verification, actual `current_app_role` implementation, Supabase Storage object policies, sign-in, or privileged app endpoints.

## Source provenance reviewed during this phase

The recorded historical SQL for these missing migrations was inspected read-only:

- `20261009073353` defines the Firebase profile resolver, an explicit `SECURITY DEFINER` with empty search_path, issuer/audience/role/UID mapping checks.
- `20261009075121` adds `customer_firebase_can_read_customer`, grants authenticated access and creates six scoped SELECT policies.
- `20261009080425` replaces Firebase resolver with canonical customer-phone matching and provides identity-link validation. A replay must account for the **later replacement**, not merely restore the earlier version.
- `20261009123110` adds claim-document and onboarding-document scoped SELECT policies.
- `20261009123504` adds dashboard/financial and policy-document scoped SELECT policies.

Even though these source statements appear to consist principally of function and policy DDL, that observation is **not** a complete independent security review or permission to execute them. They depend on other absent historical objects, release order and verified Firebase identity plumbing. They must be verified against the eight SHA-pinned source statements and executed *only* in a disposable system after explicit safe dependency review.

## Gates remaining

1. Recover and approve historically correct security SQL, without carrying operational DML, tenant identifiers, credentials or production Auth state into a test environment.
2. Reconstruct functions, triggers, buckets and policies in chronological order with checksum validation and collision detection.
3. Match applicable production schema metadata, exact RLS predicates and function grants on the isolated database.
4. Re-run two-customer tests against that actual reconstructed stack (including Firebase JWT handling and Storage signed URL issuance), not only this model.
5. Maintain NO-GO for production-representative VAPT until those assertions pass.

No production database writes, Auth operations, deployment, or PR merge were performed.
