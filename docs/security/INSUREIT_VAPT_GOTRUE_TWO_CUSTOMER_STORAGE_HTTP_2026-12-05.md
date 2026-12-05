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
