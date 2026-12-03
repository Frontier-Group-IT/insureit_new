# INSUREIT A/B/C/D/E NONPRODUCTION integration candidate

## Branch and pinned authorities

- Base D draft #5474: `9aaefcee8bd1ea2f96a81b4110564dcc4103d8b0` (auth endpoint, Non-Motor atomic cert, local Supabase CLI Auth/Storage web loopback, actual B+C v2 read-only evidence).
- A authoritative consolidated Motor finalizer from #5475 `85c28a2296ce0240d530ef3424c228024759e171`, exact file `infra/policy-learning/candidates/agent-a-iffco-tata-unified-motor-finalizer.sql` copied byte-for-byte, **the only** definition of `finalize_policy_intake_motor_v1`. Do not apply A's incompatible older single-case replacements.
- B #5461 `be6a7c9ff6b83338c0415a62d87f5a2389333809`, exact protected original PDF read-only reader and SHA replay adapter.
- C #5459 `35bb2f8b473d633cc6c2c06372ca44b681be17ef`, exact private Storage bridge, original PDF certifier and evidence mapper. D's native C extractor/enrichment Git blobs match C.
- E #5473 `42a8c5cebba6be55d149a4ec268e77e26b560b1e`, original nonmotor independently authored E2E runner retained for audit. Its cloud-only preflight needs E's local loopback support; Agent D's local `verify-local-canonical.mjs` performs independent persisted read-only checks in the interim.

## Run in exact named disposable Windows container only

1. `Start-Insureit-Isolated.ps1 -NoWeb` installs ALL committed `supabase/migrations`, local nonce, Auth, private Storage, isolated Non-Motor candidate SQL. If any migration fails, STOP (never replace with fixture schema).
2. **Optional Motor install** from this integration branch:
   `Enable-Integrated-Motor-Local.ps1`. It applies A's authoritative function once and then D's distinct source-bound `agent_d_uiic_protected_finalize_v1` wrapper. Does NOT redefine A function, and does not book anything.
3. `npm run dev:web` uses `http://127.0.0.1:54321`, local Auth and service key only. No Vercel preview or production connection.
4. Import **minimized authorized current-source metadata**, stage real original PDF privately with independently audited SHA. B's inactive n8n proof must contain actual B binary SHA node + actual C individual page collector. D reconstructs v2 source digest+fingerprint and verifies original CMS, queue and identity before any protected RPC.
5. A real CPM isolated transaction uses authenticated `POST /api/internal/ai-policy-onboarding/agent-d-nonmotor-isolated`, and must verify one canonical policy/risk, pay-in, payout, bill, private original copy, status completed and terminal attempt ledger. E must independently repeat and verify duplicate/tamper/race forced rollback.
6. Flexi remains HOLD until original's masked contact suffix conflict is resolved through existing protected identity/customer processes. No fabricated customer or silent new policy.

## Explicit blocks, not claimed successes

- No Windows Docker access from this ChatGPT session. Local Supabase CLI and migrations are implemented as scripts but NOT started/validated on Windows.
- Genuine original PDFs and independent current private Storage SHA are not available as raw bytes in this runner; indexed text does not prove binary integrity.
- Inactive n8n `Oum88IdV3q25yJwW` has no certified genuine CPM/Flexi execution yet. D requires persisted SHA/page data from **real** original n8n execution. No preview relabel or active workflow modification.
- Actual protected master identity conflict/no matching CPM and Flexi customer; no automatic customer creation authorization established by verified contact. Existing `/api/partner/customers/create` is permission-/source-scoped, and cannot be called with invented owner/contact data.
- Motor D wrapper not authenticated application-routed or E independently transactional tested; UIIC old n8n 4153–4156 review-only. Sompo tax heads and Oriental Class D master remain unresolved. No general exceptions auto-book.
- Marine `26A988` manual-only.

**Completion remains 0/17 genuine isolated policy-to-ledger proofs.** This branch is a draft integration checkpoint, not release authorization; no production SQL, main merge, deploy, local Windows execution or live policy booked.
