# Source evidence: Shriram Package / Oriental Class D — 30 Nov 2026

Source PDFs were supplied directly in the INSUREIT conversation. **Neither PDF nor customer-specific extract is committed here.**

## Shriram private car — intake PIR-261125-4B0769

- Original PDF SHA-256: `8b19b18ebb08433e4f4cd1b3c02100e9bae441f23561c987df629a4f4def1270`
- The printed `Prop Issue Date` is `N.A.`; the coverage starts 29 Nov 2026. **Neither is proof of issuance.**
- Actual PDF field `Signature1` is `/Sig`, `/SubFilter /ETSI.CAdES.detached`, with `/ByteRange [0,425636,442022,1468]`.
- OpenSSL CMS verification against precisely those ByteRange segments succeeds.
- The signing certificate's organization is `SHRIRAM GENERAL INSURANCE COMPANY LIMITED`.
- Embedded PDF `/M` timestamp: 25 Nov 2026, 16:45:35 IST.
- Authenticated CMS `signingTime` timestamp: 25 Nov 2026, 22:15:35 IST. **The clock times differ by 5h30, but the authenticated India business date agrees (25 Nov 2026).** Never use `/M` alone.
- Supabase intake PIR-261125-4B0769 current file name and size match the uploaded source (1037214 bytes), but a current storage-object SHA-256 comparison has not been performed.
- The isolated signed revision SHA-256 is `b2bcbfb60cffcd707b475b65bae94538cab7ffd458041c5c5d3ca2149fde7d1e`.
- The signed revision ends at byte 443490; the delivered file is 1037214 bytes. Extra trailing data exists after the signed PDF revision. It must not be considered signed. Offline PyMuPDF rendered every current page and signed-revision page identically.
- Issuance **date evidence**: `2026-11-25`; the standalone verifier returns a date, not a booking authorization. Production parser contract and canonical onboarding must independently accept this source before any conversion.

## Oriental Miscellaneous Class D — intake PIR-261128-742512

- Original PDF SHA-256: `7bdf4047a7b5569dc92120a0b44d4293c1d0c48af53fa0d87c9cc9d26fd23925`
- Supabase intake PIR-261128-742512 current file name and size match the uploaded original (921472 bytes), but current storage-object SHA-256 was not independently retrieved.
- Printed layout: `MISCELANEOUS CLASS D VEHICLES PACKAGE POLICY - ZONE C` (keep original spelling for classification).
- PDF has three actual `/Sig` fields that represent the same full-document `/ByteRange`; CMS cryptographic verification passed. All three record 28 Nov 2026, 18:21 IST in both `/M` and authenticated signingTime.
- Printed financial evidence: OD 1,024; TP 7,637; net 8,661; IGST 1,559; gross 10,220; stamp duty 0.50 is printed separately and **must not be added again**.
- IDV 3,65,000; printed GVW 2,760 kg and engine capacity 55 cc are different source fields. **Do not overwrite the printed 55cc with GVW** or guess a manufacturer.
- The versioned source parser supports both label-inline and labels-before-values text order. It returns `ok:false`, `auto_finalize_allowed:false` with an explicit separate CMS-verification hold until a signed-source handoff and canonical motor policy mapper are certified.

## Trust and release boundaries

CMS signature cryptographic integrity was validated without a local root-chain trust assertion. The user's confirmed business rule is that the verified PDF signing **date** is the issuance date; cert trust-chain validation is independent of that business rule.

These helpers are evidence tools, not a production conversion. No policy, customer or vehicle DB writes; no n8n production publication or bulk reprocessing. Use an insurer-specific source mapper and duplicate/idempotency checks before booking. The signed source and current intake document IDs must match when the final integration runs.
