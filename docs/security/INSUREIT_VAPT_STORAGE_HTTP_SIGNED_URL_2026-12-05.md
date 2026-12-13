# INSUREIT VAPT — Disposable Storage HTTP and signed URL verification (2026-12-05)

## Test implementation

`scripts/security/vapt-local-storage-http.mjs` is a local-only HTTP integration test invoked by `.github/workflows/security-vapt-hash-pinned-replay.yml` after the 606-file migration replay and isolated SQL authorization tests.

The test reads **temporary local Supabase credentials only** from `supabase status -o env` within the GitHub Actions runner. It refuses remote project bindings and refuses any Storage API origin other than `http://127.0.0.1:54321`. It never logs access tokens, signed URLs, file bytes, or generated local keys.

The test creates a unique `vapt-disposable/<uuid>.pdf` containing synthetic PDF-like bytes in the private `claim-documents` Storage bucket through the **local** Storage service, then checks:

1. The bucket is private (not publicly readable).
2. An anonymous/anon-key request cannot directly download the private object.
3. The public object route cannot expose the private object.
4. Anon credentials cannot create a signed private-object URL.
5. The local service-role key can issue a time-limited signed URL.
6. The issued signed URL can download exactly the synthetic file bytes.
7. Modifying the signing token causes a failed download.
8. Local test bytes are deleted even if a test assertion fails.

### Interpretation

An admin-issued signed URL is a short-lived **bearer capability**; after issuance, possession of the URL can grant download regardless of the original caller's identity. Therefore signing endpoints must enforce ownership, claim scope, partner scope and effective permissions **before** issuing URLs.

**Scope restrictions:** This smoke test does not assert that arbitrary Firebase customer A can sign or download customer B's document. The SQL-level two-customer claim/documents/Storage checks previously passed, but live Auth JWT signature verification and Storage API permissions under signed per-customer JWTs remain separate end-to-end gates.

## Evidence

The latest CI URL can be found in the draft PR's branch Actions. A committed test file **is not evidence of success**; confirm the `Exercise local Storage HTTP signed URL with synthetic file bytes` step concluded `success` before marking its assertions complete.

No production Storage buckets, file objects, signing keys, customer accounts or permissions have been changed. The PR remains draft and VAPT production parity remains **NO-GO**.

## Successful end-to-end local HTTP evidence

[GitHub Actions run #47480563593](https://github.com/Frontier-Group-IT/insureit_new/actions/runs/47480563593) successfully completed the **Exercise local Storage HTTP signed URL with synthetic file bytes** step, after a full isolated Supabase migration replay and the existing two-customer SQL tests.

The test confirmed the bucket is private; anonymous authenticated/private and public GET requests are denied; anon credentials cannot sign a private object; local service-role signed URL generation succeeds; an ordinary request using that signed URL retrieves the exact synthetic PDF bytes; and substituting an invalid signing token is denied. The file is deleted through the local Storage API during the test's cleanup. The script never prints the locally generated credentials, URL tokens or synthetic file bytes.

An initial test revision rejected the signed URL's documented Storage-relative `/object/sign/...` path as though it were an absolute root URL; the correction normalizes it to the local `/storage/v1/` prefix and continues to reject any URL outside the local host.

**Limitations remain:** successful admin signing intentionally bypasses RLS and is not evidence of correct authorization before a real application issues the signed URL. The next gate requires two synthetic authenticated *HTTP users*, positive own-file signing, negative cross-customer signing, and application claim/customer scope testing. Existing full production schema, ACL and Auth equivalence remains NO-GO.

No live Supabase API, production Storage object, Auth user or production signing key was used.
