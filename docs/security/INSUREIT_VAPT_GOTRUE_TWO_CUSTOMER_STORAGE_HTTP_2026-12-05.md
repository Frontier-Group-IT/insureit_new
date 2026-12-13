# INSUREIT VAPT — Real local Auth sessions vs cross-customer Storage signing (2026-12-05)

## Test added to disposable replay

`scripts/security/vapt-local-two-user-storage-http.mjs` uses the isolated Supabase Auth API to create **two genuinely signed local GoTrue sessions** (temporary users with randomly generated emails/passwords). The synthetic users are created through the local Auth admin endpoint, signed in via local `/auth/v1/token`, and receive actual local Auth JWT access tokens.

Using those tokens, the script checks the **real** local Storage `POST /storage/v1/object/sign/claim-documents/<path>` endpoint for two synthetic private PDF objects. Each object belongs to a different synthetic customer and claim, with randomly generated customer/claim identifiers linked to the signed-in users in the disposable Postgres database.

Intended matrix:

| Caller | Target document | Expected |
| --- | --- | --- |
| Customer A | A's synthetic PDF | Can sign, signed URL downloads exact synthetic bytes |
| Customer A | B's synthetic PDF | Cannot sign |
| Customer B | B's synthetic PDF | Can sign, signed URL downloads exact synthetic bytes |
| Customer B | A's synthetic PDF | Cannot sign |

The setup reproduces only table SELECT and function EXECUTE grants previously confirmed against production catalog metadata, within the disconnected local database. The entire Supabase container is discarded after CI. The test also explicitly deletes synthetic Storage objects and synthetic Auth users.

**Strict boundaries:** no real customer credentials, production keys, production URLs or remote databases; the test checks that API_URL is on local port 54321. No Firebase-issued tokens are tested: GoTrue-issued JWTs are a **different identity path** from the customer Firebase authentication bridge. Results must not be described as Firebase signature verification or application-route authorization. It does, however, test real Storage API signed-URL enforcement with real locally signed session tokens, unlike earlier SQL-only claim manipulation.

The test is triggered by the branch-restricted `.github/workflows/security-vapt-hash-pinned-replay.yml` workflow. Its result remains **pending until the full replay's test step succeeds**; committing the code is not evidence of a pass.

## Next gates

1. Verify this test passes, including positive own-file signing and negative cross-customer signing for both identities.
2. Test real Firebase-signed customer JWTs in a parity-verified local identity gateway, or obtain a locally verifiable emulator that models the Firebase project issuer and JWK trust correctly.
3. Test the web application’s scoped signed-URL routes against synthetic authenticated HTTP requests and verify the authoritative parent claim/customer cross-check.
4. Reconcile remaining policies, grants, function bodies, triggers and Storage bucket gaps before making staging production-parity claims.

**Overall VAPT parity remains NO-GO. No production deployment or merge is implied.**

## Verified results (2026-12-05)

[Full 606-file isolated migration replay #47481506958](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47481506958) **completed SUCCESS**, including local container cleanup. The step `Verify own vs cross-customer Storage signing with two real local Auth sessions` passed.

| Local GoTrue JWT session | Requested private document | Result |
| --- | --- | --- |
| Synthetic customer A | Customer A's PDF | Signed URL issued; exact synthetic bytes downloaded |
| Synthetic customer A | Customer B's PDF | Signing refused |
| Synthetic customer B | Customer B's PDF | Signed URL issued; exact synthetic bytes downloaded |
| Synthetic customer B | Customer A's PDF | Signing refused |

The first fixture attempt was invalid because the existing `public.can_access_customer(uuid)` helper authorizes **active customer memberships**, not merely rows with matching `customers.profile_id`. The corrected fixture now creates approved synthetic memberships and corresponding `claim_documents` rows whose `storage_bucket` and `storage_path` match each uploaded synthetic file. It also cleans up temporary Auth users, file objects and database rows in local-only teardown; all containers are discarded after CI.

The successful run also passed the earlier anonymous private-file denial, signed URL tampering, synthetic Firebase SQL rules, and the seven selected public RLS production metadata-digest comparisons.

**Boundary: local GoTrue-issued JWTs, NOT Firebase-signed JWTs; this does not prove the Firebase issuer/JWK trust chain, production application routes, or all staff/partner scopes.** Full production-to-disposable authorization parity remains NO-GO because other historical functions, grants, triggers and policy definitions are still missing. No production changes or PR merge were made.

## Additional negative security test verified

[Disposable full replay #47481836051](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47481836051) **completed successfully**. The two-user HTTP signing suite now also **modifies customer A's JWT payload to claim customer B's subject ID without re-signing** and attempts to sign B's private claim PDF. Local Storage correctly rejected the tampered JWT. All four genuine customer signing permutations, private URL download, public/anon denial, and the seven selected RLS production metadata comparisons still passed in this same run. The local containers were discarded.

This tests local GoTrue JWT cryptographic integrity at the Storage service boundary. It is **not** evidence of successful Firebase-issued JWT validation, since the Firebase customer identity gateway is a different issuer and trust path. Remaining application-route and production-parity gates stay open.
