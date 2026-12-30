# Agent D — disposable Windows INSUREIT runtime (draft PR #5474)

**Not deployed, not started on the user's Windows host by this PR, no live database involved.**

This is a real Supabase CLI stack: locally isolated PostgreSQL with the repository's
**full committed migrations**, Supabase Auth, private Storage, a locally authenticated
`it_super_user`, the actual Next.js web portal, and read-only n8n execution inspection.

## Prerequisites and one setup procedure

Windows PowerShell, Docker Desktop running, Node.js 22+, repository checked out at
the **draft PR #5474 branch**, `npm ci` completed, ~8–12 GiB Docker memory and
free local TCP ports 54321–54324 (and CLI shadow 54320).

From INSUREIT repo root:

```powershell
powershell -ExecutionPolicy Bypass -File .\infra\policy-learning\agent-d\Start-Insureit-Isolated.ps1 -NoWeb
```

The launcher:
1. Creates ignored `.agent-d-disposable/workspace/supabase` — a separate
   non-linked CLI project `insureit-agent-d-disposable`, **not** existing
   INSUREIT production or Parts Connect.
2. Copies **the repo's real migrations** into the ignored local workspace, then
   performs an exact, narrowly verified **local-copy-only** compatibility
   correction: historical `202607290007` defines
   `sync_partner_intermediary(uuid) RETURNS void`, whereas
   `202607290009` changes it to `RETURNS uuid`; PostgreSQL 42P13 requires
   a DROP before CREATE. `Prepare-Local-Supabase-Migrations.mjs` patches
   ONLY the local copied 009 file after verifying originals; no tracked
   migration or production DB changes. Then runs `supabase start` to create
   local PostgreSQL/GoTrue Auth/Storage. An incompatible migration is a **hard
   failure**, not permission to substitute a synthetic partial schema.
3. Checks the exact loopback API and PostgreSQL ports and the **exact** Docker
   container `supabase_db_insureit-agent-d-disposable`. No `supabase link`,
   `db push`, `db reset --remote`, or live project operations are used.
4. Applies a local-only random UUID nonce attestation and the isolated candidate
   `atomic-nonmotor-candidate.sql` **only inside that container**.
5. Seeds a new synthetic IT operator in **local Supabase Auth**, creates its
   protected IT profile, and checks an actual local password login. Writes
   `apps/web-portal/.env.local` with loopback keys, instance nonce and scoped
   HTTP token. Does not create insured customer, intermediary, RM or policy
   identities. Never prints secrets.
6. Does not silently replace an existing `.env.local`, does not start active
   n8n workflows and never copies originals out of the ignored private folder.

If setup succeeds, BEFORE starting the real web app, place the authentic
approved original PDF and separately audited private JSON manifest under
`.agent-d-disposable/private`, and export a read-only n8n REST API key
only to the local shell. Once a REAL saved original-binary execution exists:

```powershell
$env:INSUREIT_AGENT_D_N8N_API_KEY = "<read-only-n8n-api-key>"
powershell -ExecutionPolicy Bypass -File .\\infra\\policy-learning\\agent-d\\Configure-Insureit-Isolated-Source.ps1 -IntakeNumber PIR-261202-41FF80 -PrivateManifest .agent-d-disposable\\private\\cpm-source.json -InactiveN8nExecutionId <actual-saved-execution-id>
```

This writes sensitive, independently pinned SHA and n8n execution/key values
**only** into the gitignored local `apps/web-portal/.env.local`. Never
start Next beforehand: the one-attempt caller process cannot mutate a running
server's environment. Stop/restart Next.js whenever those pins change.
After source configuration, launch the real web portal from repo root:

```powershell
npm run dev:web
```

For a clean restart, preserve the private files and run the setup with
`-ResetDisposable` **only against this local named project** after reviewing
the existing `.env.local` guard. Do not run any database-reset command against
a linked project.

## Genuine original PDF intake (never fabricate identity)

A full nonproduction copy of authoritative **current intake/document, queue,
insurer, intermediary, RM and customer records** is still required for the case
being tested. Load only an explicitly authorized, private, minimized **local**
snapshot into `.agent-d-disposable/private/source-snapshot.sql` using
`-PrivateSnapshotSql` in the startup command.

**Do not** copy plaintext live credentials or customer PII into the repo, PR,
logs or CI. The snapshot must preserve real opaque UUIDs, current document
pointers, source identity/consent/phone and duplicate-index semantics. It cannot
claim verified queue lineage unless B/C have actually verified the original
source. A missing customer identity remains a legitimate blocker.

The approved PDF must be saved **privately** in
`.agent-d-disposable/private/`. A private JSON manifest (never committed)
must contain exactly:

```json
{
  "intakeNumber": "PIR-261202-41FF80",
  "intakeId": "<actual-current-intake-uuid>",
  "documentId": "<actual-current-document-uuid>",
  "pdfPath": "original-cpm.pdf",
  "expectedSha256": "<independently-audited-original-PDF-sha256>"
}
```

The `expectedSha256` must be established from **a separate original-source
audit**, not derived by the same staging invocation and then blindly trusted.
The `stage-local-original.mjs` script checks actual file bytes, current local
document metadata, matching intake paths and private Storage hash. It refuses
overwrites unless existing bytes are exactly the same.

## True B/C v2 n8n source contract

Workflow `Oum88IdV3q25yJwW` **must remain inactive**. D does not rename an
uncertified preview node or accept `sourceVerified:true` flags from any
payload. A saved successful **manual, real-original-binary** execution must have:

- Actual `Agent B Original Binary SHA256 (INACTIVE ONLY)` output with matching
  intake UUID, current document UUID, `source_mode=saved_original_binary`
  and hash of the REAL PDF binary.
- Actual `Agent C Collect Real Pages (INACTIVE)` output with individual
  source pages, not a joined-text smoke test.
- Local backend independently re-downloads the current private Storage PDF,
  verifies its out-of-band SHA pin and cryptographic PDF signature, independently
  extracts original pages, compares **every page verbatim**, then reparses both
  through Agent C's native source parser. D computes the canonical
  `sourceFieldDigest` with stable sorted JSON keys and the source-bound
  `extractionFingerprint` from current intake, current document, parser
  revision and page hashes. It never accepts either as a claim from n8n.
- Product parser identities: `agent_c_iffco_cpm_native_pdf_v1` and
  `agent_c_iffco_flexi_native_pdf_v1`; version `insureit-agent-d-original-pdf-v2`,
  revision `agent_c_original_binary_v2` for first verified admission.
- Current `verified` queues must match the exact parser/revision/fingerprint;
  eligible `unsupported` legacy queues may advance only inside the SAME
  protected source-certification and policy/finance/ledger transaction.
  Any PDF change or human draft causes a hard hold.

The inactive n8n source has **not** yet produced matching real CPM/Flexi
executions. Set `INSUREIT_AGENT_D_N8N_API_KEY` in your **private PowerShell
process**, never in repository or GitHub, after creating an n8n API key
for read-only execution and workflow metadata. Keep the saved execution ID.

## One authenticated isolated booking attempt

The local Next.js app must already be listening on `127.0.0.1:3000`; the
existing n8n on `127.0.0.1:5678` remains inactive for this workflow. Then,
from a local PowerShell session with the secret n8n key set:

```powershell
powershell -ExecutionPolicy Bypass -File .\infra\policy-learning\agent-d\Invoke-Insureit-Isolated-Once.ps1 -IntakeNumber PIR-261202-41FF80 -PrivateManifest .agent-d-disposable\private\cpm-source.json -InactiveN8nExecutionId <actual-saved-n8n-execution-number>
```

Do not run this against a mock original PDF. After real source and authorized
identity checks, the existing authenticated endpoint calls one service-role
`certify_and_finalize_agent_d_nonmotor_v1` SQL transaction. The audit checks
source/identity, canonical policy/risk, premium/taxes, pay-in, payout, bill,
private original copy, terminal ledger, queue fingerprint, and intake closure.
Failures do **not** authorize an automatic retry. E independently reviews the
record, negative tamper cases, duplicate locking and rollback.

## Current material blockers

- We cannot run Windows Docker in this chat; the local runtime is implemented
  in scripts but **not actually started**. The CLI's full migration replay may
  reveal schema dependency issues requiring local troubleshooting.
- No authorized raw CPM/Flexi PDF is mounted as bytes in this runtime, and no
  independent current private Storage SHA has yet been verified.
- The existing n8n saved executions have no certified original CPM/Flexi run
  matching the v2 per-page digest and current document. An unverified preview
  does not count.
- CPM has no authoritative original-policy phone source; Flexi's printed
  masked contact suffix conflicts with submitted intake mobile. Current
  protected customer masters do not match. Do not create an invented insured.
- Production INSUREIT and Parts Connect databases, deploys, merges and the
  shared active n8n workflow remain entirely out of scope.
- Marine `26A988` is manual only.

**Completion = an actual authenticated isolated POST and persisted records
verified independently by E, not green fixture tests or source previews.**
