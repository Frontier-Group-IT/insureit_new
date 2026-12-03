# INSUREIT shared current-original PDF evidence — v2

**Owner:** Agent B; **consumers:** A, C, D, E; **scope:** 17 agent-owned intakes (Marine PIR-261202-26A988 is manual and excluded).
**Source code:** `apps/web-portal/lib/insureit-shared-original-binary-evidence-v2.mjs`
**Inactive producer:** `infra/n8n-local/extensions/agent-b-shared-original-binary-evidence-v2-inactive.js`
**Node, EXACT name:** `Agent D Verified Original Binary Evidence`
**Inactive workflow:** `Oum88IdV3q25yJwW`
**Contract:** `insureit-original-binary-evidence-v2`.

## Why this is a TWO-STAGE contract

The node produces **`verificationLevel: "N8N_BINARY_OBSERVED"`**, never a certificate. It really hashes the original retained n8n binary with native Crypto SHA-256 and computes separate SHA-256 values from the PDF node's individual page text. It includes `intakeNumber`, `intakeId`, `documentId`, `originalPdfSha256`, actual `originalByteLength`, `extractedPageCount`, `pageEvidence`, `inactiveWorkflowId`, derived product-specific `parserId`, and nullable `parserRevision`, `extractionFingerprint`, `sourceFieldDigest` and `storageObject`. The node MUST set `protectedSourceCertified:false`, `autoBookAllowed:false`, `currentStorageBytesVerified:false`.

n8n cannot know its new execution ID during execution. Therefore `n8nExecutionId:null` and `actualExecutionIdOrigin:"PERSISTED_EXECUTION_METADATA"`; the protected server reads **the saved execution's actual `id`**, checks `workflowId===Oum88IdV3q25yJwW`, `mode===manual`, `status===success`, and validates the trigger document UUID and native hash. Never accept a user- or pin-supplied execution ID.

Only the protected, authenticated *independent server* can return `verificationLevel:"SERVER_SOURCE_CERTIFIED"`. It must:
1. Read the one current intake, current `policy_intake_documents` row and queue; refuse previously booked records.
2. Resolve **actual Storage object** UUID, bucket, path, ETag and byte length from an authorized backend; do not assume document ID equals Storage object ID. Read the CURRENT `policy-documents` private object bytes, validate PDF header/size and compute a fresh SHA-256.
3. Fetch the actual persisted inactive n8n execution, not the C preview. Require native binary SHA-256, document/intake UUID, page count and every per-page SHA-256 to match; fail if the current Storage byte SHA differs from n8n.
4. Parse *these same just-downloaded bytes* using the authorized versioned source parser, extract `{fields,premium,sourceRisk}` plus page evidence and source invoice, and compute the canonical digest with the same deterministic serialization as D.
5. Re-read current document, intake, queue (parser ID/revision/fingerprint), Storage object UUID/ETag/size; fail closed on any change.
6. Return `sourceAdmitted:true` **only if** queue state is `verified`, both parser names/revisions equal the protected parser result, and a nonnull 64-hex extraction fingerprint equals the independent parser result. A valid original SHA with an exceptional/unsupported queue is `sourceAdmitted:false`.
7. Even then set `autoBookAllowed:false` until Agent D additionally authorizes the real operator, customer/partner, duplicate/claim, finance, coverage and atomic policy+finance+copy transaction. No client-submitted or C-preview boolean may override these gates.

**Concurrent Agent D update:** D draft PR #5474 has independently advanced its verifier to `insureit-agent-d-original-pdf-v2` and checks saved native n8n SHA plus C individual pages against a current private PDF reparse. Its internal D result type differs from the shared `insureit-original-binary-evidence-v2` observation/certificate. The shared v2 n8n observation MUST NOT impersonate an independently verified D result. Current D native parser identifiers are `agent_c_iffco_cpm_native_pdf_v1` and `agent_c_iffco_flexi_native_pdf_v1`; B node now matches. D must consume the independently server-certified shared v2 object identity and field digest, or publish an equivalent verified adapter. Legacy v1 preview-only evidence is obsolete.

## Exact canonical source-field serialization (D-compatible)

```js
const canon = value => Array.isArray(value) ? value.map(canon)
  : value && typeof value === "object"
    ? Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b))
        .map(([key,v])=>[key,canon(v)]))
    : value;
const sourceFieldDigest = sha256(JSON.stringify(
  canon({ fields, premium, sourceRisk })
));
```

Key order is alphabetical recursively; array order is preserved. Inputs must be JSON data, non-circular, no undefined, non-finite or unsafe numbers; monetary amounts are integer **paise**. The exported function `canonicalSourceFieldDigest` implements this exact D algorithm. Hashing pages, UI placeholders, C preview summaries or a source policy number **cannot** substitute for digesting `{fields,premium,sourceRisk}`. In the current inactive graph, the C preview intentionally suppresses full canonical source fields: the node honestly records `sourceFieldDigest:null`, and the protected independent server must reparse and fill it.

## Field-name adapter C / D / B

| Existing producer | Shared v2 field | Authority |
| --- | --- | --- |
| C `sourceDocumentHint.intakeId` | `intakeId` | Backend current intake row must match |
| C `sourceDocumentHint.documentId` | `documentId` | Backend current document row must match |
| C `n8nOriginalSha256Hint` / B `original_pdf_sha256` | `originalPdfSha256` | Compare CURRENT downloaded bytes independently |
| C `sourcePageCount` | `extractedPageCount` | Actual native PDF extraction text array |
| D v1 `verifiedChecks` | `pageEvidence` and source field check outcomes | Never fabricate check names |
| C `independentParserRevision:null` | `parserRevision` | Protected current source parser/queue |
| C `independentSourceFingerprint:null` | `extractionFingerprint` | Compare independent protected parser to queue |
| D `sourceFieldDigest` | `sourceFieldDigest` | Hash exact canonical `{fields,premium,sourceRisk}` |
| D v1 execution environment variable | `n8nExecutionId` | Saved execution record metadata, never pinData |
| No existing equivalent | `storageObject.id,etag,bucket,path,byteLength` | Privileged current Storage metadata before and after download |

## Real isolated run — 2026-12-03

- **`PIR-261202-EF9191`**: saved active original binary execution `4048`, new inactive v2 node test execution **`4166`**, four actual PDF pages, original binary **124,697 bytes**, original n8n hash **`a109e34995fd26ac19227f50498fac717750c8db7a2c3a5b8a3d7a3818b1196a`**.
- Confirmed node reports matching original source document `bb044cb4-f102-4b8a-be92-14b3a62a5875`, native original binary hash and four individual 64-hex SHA256 page digests. This is **N8N_BINARY_OBSERVED only**, not an independent current Storage hash or canonical booking.
- Earlier genuine inert source extractions: UIIC `A76C08=4159`, `EF9191=4160`, `BC71C0=4161`, `0801B5=4162`; Agent C Sompo `D95E82=4158`. None independently certified against current private Storage at the time of writing.
- CPM `41FF80`, Flexi `9A7F7D`, Oriental `C18AE5` current original binaries still require read-only authenticated retrieval; old Oriental execution references an obsolete document and must be rejected.
- Read-only permissions allow source testing, but no current runtime exposing a server-held Storage token + authoritative object metadata + isolated application/DB was accessible through the connected tools. No live queue, policy, migration, active workflow or deployment changed.

## Required independent negatives

Original PDF byte/ETag replacement; current document UUID or bucket/path swap; stale workflow/execution ID; n8n hash mismatch; joined page text or one-page tamper; parser ID/revision/fingerprint drift; canonical field digest mismatch; unsupported/manual Marine; previously booked intake; concurrent changed object; no authenticated actor/atomic claim; no original certified policy copy. Any failure is a HOLD, never a fabricated signed approval.


## Four actual new v2 binary observations (not Storage-certified)

| Intake | New inactive run | Active original run | Original bytes | Pages | Original binary SHA-256 |
| --- | ---: | ---: | ---: | ---: | --- |
| EF9191 | 4166 | 4048 | 124697 | 4 | a109e34995fd26ac19227f50498fac717750c8db7a2c3a5b8a3d7a3818b1196a |
| A76C08 | 4167 | 4047 | 115629 | 3 | e778b18bacc7572f5981aff3d48dd4fc9b34bc55a09794fd38d88c174d1410ea |
| BC71C0 | 4168 | 4051 | 125145 | 4 | d6695069a505558b61b3a2cb427ace69f1f1d1a12b3bd2d905639ce48e72d641 |
| 0801B5 | 4169 | 4052 | 124832 | 4 | a3409dae6e8943214688cb52c3bdc24a8aaf8e9a79b372be3012c64005eb8626 |

All four are genuine successful inactive workflow runs with the new evidence node and separate page digests. Read-only current intake/document/queue IDs matched before replay. Source hashes have NOT been independently compared with current private Storage bytes; no source certification or booking is claimed.

Source amounts unchanged: UIIC TP INR 714 net + INR 64 CGST + INR 64 SGST = INR 842; bundled INR 37816 net + INR 6807 IGST = INR 44623, OD 1y / TP 3y / CPA 1y.
