# INSUREIT VAPT — Claim and policy document RLS parity test results (2026-12-04)

## Result: seven selected policy definitions match production metadata

[Successful isolated replay #47405127094](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47405127094) completed with PostgreSQL container cleanup.

- Current 606-migration baseline replay completed, fingerprinted **before** test-only overlays, and remains **0/6** on the original critical policy identities — full production parity **NO-GO**.
- The disposable reconstruction overlay added the private Firebase identity-link table, scoped helper functions, **six core policy identities** and the *seventh* necessary `policies.firebase_customer_policies_select` parent SELECT policy.
- Read-only comparison to production `pg_policies` metadata MD5 verified **7/7 MATCH** after reconstruction. The digest combines permissive/restrictive mode, command, roles, USING predicate and WITH CHECK predicate. This proves exact normalized metadata equality for these seven, **not** entire database or function-body equality.
- All direct/denied claim and policy document checks passed against actual public tables using synthetic accounts and synthetic vehicles/claims/policies.
- The test compared two approved synthetic Firebase identities. Customer A can read own claim, claim document and policy document but not customer B's; the symmetric B assertions passed.
- A deliberately inconsistent `claim_documents` record with B as `customer_id` and A as parent claim was **not visible** to either tested synthetic Firebase identity, despite the existence of other permissive SELECT policies.
- Wrong-phone, unmapped, wrong issuer/audience and empty-claims helper tests passed.

## Identified reconstruction dependency

The initial `policy_documents` access test failed because the disposable overlay lacked the historical `firebase_customer_policies_select` parent-table RLS prerequisite. This was added from production's verified metadata. It is **not** a production migration or an applied production change.

The earlier real-table testing also required ephemeral SELECT/EXECUTE grants found in production but missing from the clean replay. All those grants and all synthetic identities/documents live only inside an explicit `BEGIN`/`ROLLBACK` test transaction.

## Important limitations

The synthetic PostgreSQL tests directly set `request.jwt.claims` using `set_config`. They do **not** verify Firebase cryptographic token signatures, Auth gateway behavior, Storage signed URL enforcement or browser/mobile API routes. Privileged staff and partner cross-branch access are not exercised.

Only **seven** selected RLS policy definitions have been compared. The remaining production-only catalog objects, triggers, function bodies and ACL differences are unresolved, and the historical 606-migration baseline is still not security-equivalent to production. Therefore **full VAPT authorization parity remains NO-GO**; do not merge any reconstructed historical SQL into production migrations.

No customer data, policy files, identity records, tokens or production permissions were copied or changed.
