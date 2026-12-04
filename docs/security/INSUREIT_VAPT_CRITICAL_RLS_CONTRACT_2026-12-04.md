# INSUREIT VAPT — Critical Firebase and DELETE RLS contract (2026-12-04)

## Confirmed production metadata (read-only)

The catalog query `scripts/security/vapt-critical-policy-metadata.sql` was executed against INSUREIT production. It returns **table names, RLS flags, policy identity, command, permissive/restrictive mode, and role names only**; no policy expressions, policy/customer/document rows or secrets.

All rows below were verified with **RLS enabled** and `{authenticated}` roles:

| Table | Policy | Command | Mode |
| --- | --- | --- | --- |
| `claim_documents` | `firebase_customer_claim_documents_select` | SELECT | PERMISSIVE |
| `claim_documents` | `staff_delete_reserved_for_it_super_user` | DELETE | RESTRICTIVE |
| `policy_documents` | `firebase_customer_policy_documents_select` | SELECT | PERMISSIVE |
| `policy_documents` | `staff_delete_reserved_for_it_super_user` | DELETE | RESTRICTIVE |
| `claims` | `firebase_customer_claims_select` | SELECT | PERMISSIVE |
| `claim_document_verifications` | `staff_delete_reserved_for_it_super_user` | DELETE | RESTRICTIVE |
| `customers` | `firebase_customer_accounts_select` | SELECT | PERMISSIVE |

Separately, production has **34** `staff_delete_reserved_for_it_super_user` restrictive DELETE policies and **13** `firebase_customer_%` permissive SELECT policies. These were counted by read-only metadata query. The last row above is additional visibility; the critical contract checker enforces the first six rows.

## Implementation

- `scripts/security/vapt-critical-policy-contract.mjs`: fail-closed checker for required policy identities, RLS enabled, authenticated roles, exact command and policy mode.
- `scripts/security/vapt-critical-policy-contract.test.mjs`: positive metadata case and negative tests for missing Firebase policy, missing restrictive guard, permissive-mode substitution, role/RLS alteration and invalid duplicated inventory.
- `.github/workflows/security-vapt-object-identity-parity.yml`: offline tests only. **No production network calls, policy changes, or database writes.**

## Security interpretation

**Production presence does not equal proven isolation.** The permissive SELECT policies may coexist with other policies; their predicates and effective authorization have not yet been independently tested. A restrictive DELETE policy operates alongside permissive DELETE policies, which means leaving it out of synthetic staging may change effective DELETE behavior.

From the hashed object comparison, all six of these production critical policy identities are **missing from the disposable replay**. Therefore **staging authorization parity remains NO-GO**, even though replayed schema creation and the offline contract unit tests succeed.

Repository-wide GitHub code searches on `main` for the exact Firebase and IT Super User policy names returned no matches. This does not establish provenance or prove they cannot exist in other historical branches; obtaining the controlled SQL deployment history is still required. Do **not** add guessed versions of these policies to migrations and do **not** run unreviewed SQL in production.

## Next action

Obtain exact reviewed source/deployment provenance and compare the effective production policy predicates and privileges **privately** with a secure synthetic-only environment. After parity, run negative cross-customer tests for claims, claim documents, policy documents, signed Storage URL issuance, and privileged delete attempts.
